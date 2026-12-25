import { useEffect, useLayoutEffect, useRef, useState, type MutableRefObject } from "react";
import { ChevronRight, Loader2, Minus, Pause, Play, Plus, Tags, X } from "lucide-react";
import { medicalSources } from "@/lib/medicineData";
import { isCover, layers, type LayerId, type Part, type Stack } from "./atlasLayers";
import type { createAtlas } from "./atlasRenderer";
import { deepFlight, type DeepFlight, type DeepReport } from "./deepFlight";
import { enlarged, railAt, railTo, roughSize, rulerFor } from "./deepScale";
import { heightAt } from "./deepStage";
import { floorAt, haltsOf, levels, nearAt, plainFirst } from "./deepStops";
import { deepWords } from "./deepWords";
import "./deep-zoom.css";

/** Pedido de ir a uma peça. O nome serve quando a peça ainda não carregou. */
export type DeepTarget = { layer?: LayerId; raw?: string; id?: string; level?: number; play?: boolean };
/** Bons lugares para começar: um de cada tipo de tecido. */
export const examples: { label: string; layer: LayerId; raw: string }[] = [
  { label: "Peitoral maior", layer: "muscular", raw: "Sternocostal head of pectoralis major muscle.r" },
  { label: "Cartilagem costal", layer: "skeletal", raw: "Costal cartilage of fifth rib.r" },
  { label: "Costela", layer: "skeletal", raw: "Fifth rib.r" },
  { label: "Artéria intercostal", layer: "vascular", raw: "Posterior intercostal arteries.r" },
  { label: "Veia safena magna", layer: "vascular", raw: "Great saphenous vein.r" },
  { label: "Pele do peito", layer: "surface", raw: "Pectoral region.r" },
  { label: "Coração", layer: "vascular", raw: "Left ventricle" },
  { label: "Nervo mediano", layer: "nervous", raw: "Median nerve.r" },
  { label: "Cérebro", layer: "nervous", raw: "Precentral gyrus.r" },
];
const nothing: DeepReport = { level: 0, waiting: false, failed: false, playing: false, empty: false, end: false, start: true, close: 0, trail: [] };

/**
 * O zoom até o átomo, ligado o tempo todo no boneco. `quiet`: a tela do atlas está na frente e daqui só aparece o nome da peça
 * de que a pessoa se aproxima. Ao chegar nela, entram o cartão e o trilho de escalas.
 */
export function DeepZoom({ atlas, canvas, parts, target, quiet, guided, handle, stack, show, uncover, toggle, onClose, onZoom, onLevel, onExit }: {
  atlas: ReturnType<typeof createAtlas>;
  canvas: HTMLCanvasElement;
  parts: Part[];
  target: DeepTarget | null;
  quiet: boolean;
  /** Aberto pelo botão: mostra por onde começar. */
  guided: boolean;
  /** Para os botões + e − do atlas. */
  handle: MutableRefObject<DeepFlight | undefined>;
  stack: Stack;
  /** Deixa à vista a camada da peça escolhida. */
  show: (layer: LayerId) => void;
  /** Mostra fáscias, pleura e omentos, que começam escondidos. */
  uncover: () => void;
  /** Troca o que está à vista: só esta camada. */
  toggle: (layer: LayerId) => void;
  /** 0 longe, 1 chegando numa peça, 2 na porta dela ou dentro. */
  onClose: (close: 0 | 1 | 2) => void;
  /** Altura da tela, em metros, a cada passo do zoom feito com a mão. */
  onZoom: (height: number) => void;
  onLevel: (level: number, part?: Part) => void;
  onExit: () => void;
}) {
  const host = useRef<HTMLDivElement>(null), card = useRef<HTMLElement>(null), rail = useRef<HTMLDivElement>(null);
  const path = useRef<HTMLElement>(null), sign = useRef<HTMLDivElement>(null), ruler = useRef<HTMLDivElement>(null), rulerText = useRef<HTMLSpanElement>(null), rulerNote = useRef<HTMLElement>(null);
  const flight = useRef<DeepFlight>();
  const [now, setNow] = useState<DeepReport>(nothing);
  const [{ name, door }, setName] = useState<{ name?: string; door?: boolean }>({});
  const [names, setNames] = useState(true);
  const [finding, setFinding] = useState<string>();
  const halts = haltsOf(now.route?.steps), track = useRef({ first: plainFirst, halts }), calls = useRef({ onExit, onClose, onZoom, quiet }), said = useRef("");
  track.current = { first: now.route?.marks[0] ?? plainFirst, halts };
  calls.current = { onExit, onClose, onZoom, quiet };

  useEffect(() => {
    const made = deepFlight(atlas, canvas, host.current!, {
      change: setNow,
      name: (name, door) => setName({ name, door }),
      zoom: (height) => calls.current.onZoom(height),
      // Trilho e régua mudam a cada quadro: direto na página, sem refazer a tela.
      frame(p, height) {
        if (calls.current.quiet) return;
        rail.current?.style.setProperty("--at", (railAt(p, nearAt(track.current.first), floorAt(track.current.first), track.current.halts) * 100).toFixed(2) + "%");
        const box = canvas.clientHeight, r = rulerFor(height, box, canvas.clientWidth < 700 ? 84 : 130), note = [enlarged(height, box), r.said].filter(Boolean).join(" · ");
        if (ruler.current) ruler.current.style.width = r.width.toFixed(1) + "px";
        if (said.current !== r.text + note) {
          said.current = r.text + note;
          if (rulerText.current) rulerText.current.textContent = r.text;
          if (rulerNote.current) rulerNote.current.textContent = note;
        }
      },
    }, calls.current.quiet);
    flight.current = handle.current = made;
    if (import.meta.env.DEV) (window as unknown as { deep: DeepFlight }).deep = made;
    return () => { made.dispose(); flight.current = handle.current = undefined; calls.current.onClose(0); };
  }, [atlas, canvas, handle]);
  useLayoutEffect(() => { said.current = ""; flight.current?.calm(quiet); }, [quiet]);

  // Espaço livre: os nomes não passam por baixo do cartão, e o desenho fica no meio do que sobra.
  useLayoutEffect(() => {
    if (quiet) return;
    let fresh = true;
    const fit = () => {
      const w = canvas.clientWidth, h = canvas.clientHeight, box = canvas.getBoundingClientRect(), small = w < 760;
      const over = [card, path, sign].map((o) => o.current?.getBoundingClientRect()).filter((r) => r?.width) as DOMRect[];
      // Ao entrar, a imagem desliza até o lugar novo, em vez de pular.
      atlas.inset(0, small ? 0 : 340, small ? 150 : 0, 0, fresh ? 420 : 0);
      fresh = false;
      flight.current?.room({ left: 8, top: 8, right: w - 8, bottom: h - 8 }, over.map((r) => ({ x: r.left - box.left - 6, y: r.top - box.top - 6, w: r.width + 12, h: r.height + 12 })));
    };
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(canvas);
    for (const o of [card, path, sign]) if (o.current) watch.observe(o.current);
    return () => { watch.disconnect(); atlas.inset(0, 0, 0, 0, 420); };
  }, [atlas, canvas, quiet]);

  useEffect(() => { flight.current?.names(names); }, [names]);
  useEffect(() => { onLevel(now.level, now.part); }, [now.level, now.part]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { calls.current.onClose(now.close); }, [now.close]);

  // O caminho cresce para a direita. Quando não cabe, os passos do meio viram "…": antes ele rolava e cortava a primeira letra.
  const trail = now.trail.join(" › "), steps = now.trail.length;
  const [fold, setFold] = useState({ of: "", n: 0 }), folded = fold.of === trail ? fold.n : 0;
  useLayoutEffect(() => {
    const el = path.current;
    if (!el || el.hidden) return;
    if (el.scrollWidth > el.clientWidth + 1 && folded < steps - 1) setFold({ of: trail, n: folded + 1 });
    else el.scrollTo({ left: 9e3 });
  }, [trail, steps, folded, now.level]);
  useEffect(() => {
    const again = () => setFold({ of: "", n: 0 });
    window.addEventListener("resize", again);
    return () => window.removeEventListener("resize", again);
  }, []);
  /** Em que passo fica o "…", e quais somem. Só no aperto maior o nome da peça também entra nele. */
  const dots = folded ? Math.min(folded, steps - 2) : -1, away = (i: number) => i < dots && (i > 0 || folded > steps - 2);

  // Vai até a peça pedida assim que o arquivo dela chega e a camada aparece.
  const known = useRef(parts);
  known.current = parts;
  function travel(to: DeepTarget, label?: string) {
    if (to.layer) show(to.layer);
    if (!to.id && !to.raw) { if (to.play) flight.current?.play(); return () => {}; }
    let tries = 0, timer = 0;
    setFinding(label ?? "peça");
    const attempt = () => {
      const part = to.id ? known.current.find((p) => p.id === to.id) : known.current.find((p) => p.raw === to.raw && (!to.layer || p.layer === to.layer));
      if (part && isCover(part.raw)) uncover();
      if (part && flight.current?.fly(part.id, to.level)) { setFinding(undefined); if (to.play) flight.current.play(); return; }
      if (tries++ < 240) timer = window.setTimeout(attempt, 80); else setFinding(undefined);
    };
    timer = window.setTimeout(attempt, 60);
    return () => { clearTimeout(timer); setFinding(undefined); };
  }
  const stop = useRef<() => void>(() => {});
  const send = (to: DeepTarget, label?: string) => { stop.current(); stop.current = travel(to, label); };
  useEffect(() => { if (target) send(target); return () => stop.current(); }, [target]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || (e.target as HTMLElement).closest?.("input,select,textarea")) return;
      const small = calls.current.quiet;
      if (["+", "="].includes(e.key)) { if (small) flight.current?.nudge(1); else flight.current?.next(1); }
      else if (e.key === "-") { if (small) flight.current?.nudge(-1); else flight.current?.next(-1); }
      else if (small) return;
      else if (["ArrowUp", "PageDown"].includes(e.key)) flight.current?.next(1);
      else if (["ArrowDown", "PageUp"].includes(e.key)) flight.current?.next(-1);
      else if (e.key === "Escape") { if (open.current) flight.current?.choose(); else calls.current.onExit(); }
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);

  // Arrastar a bolinha do trilho leva a qualquer altura entre as paradas.
  const sliding = useRef(false);
  function slide(e: React.PointerEvent<HTMLDivElement>) {
    const box = e.currentTarget.getBoundingClientRect(), { first, halts: at } = track.current;
    if (!sliding.current && e.clientY - box.top > 22) return;
    if (!sliding.current) { sliding.current = true; e.currentTarget.setPointerCapture(e.pointerId); }
    flight.current?.seek(railTo((e.clientX - box.left) / box.width, nearAt(first), floorAt(first), at));
  }
  const { level, part, route, step, ahead } = now, word = name ? deepWords[name] : undefined, open = useRef(false), busy = now.waiting || now.failed || !!finding || now.empty;
  open.current = !!word;
  const source = medicalSources[(word ? word[1] : step?.source ?? "") as keyof typeof medicalSources];
  return <>
    <div className="dz-view" ref={host} data-level={level} data-quiet={quiet || undefined}>
      {quiet ? now.close === 1 && part && <div className="dz-near" role="status"><b>{part.title.split(" · ")[0]}</b><span>Continue aproximando para entrar</span></div> : <>
      <section className="dz-card" ref={card} aria-live="polite">
        {word ? <>
          <div className="dz-line"><small>O que é</small><button aria-label="Fechar explicação" onClick={() => flight.current?.choose()}><X /></button></div>
          <h2>{name}</h2>
          <p>{word[0]}</p>
          {door && <button className="dz-go" onClick={() => flight.current?.into()}>Entrar aqui <ChevronRight /></button>}
        </> : level > 0 && step ? <>
          <small>{levels[level]} · {part?.title.split(" · ")[0]}</small>
          <h2>{step.title}</h2>
          <p>{step.text}</p>
          <p className="dz-look"><b>Repare:</b> {step.look}</p>
        </> : part ? <>
          <small>{route?.tissue}</small>
          <h2>{part.title}</h2>
          <p>Continue aproximando: você entra nesta peça e vai até o átomo.</p>
          <button className="dz-go" onClick={() => flight.current?.go(1)}>Entrar <ChevronRight /></button>
        </> : <>
          <small>Zoom até o átomo</small>
          <h2>Escolha onde entrar</h2>
          <p>Aponte para qualquer parte do corpo e role a roda do mouse. No celular, toque na parte e abra dois dedos.</p>
        </>}
        {source && (word || level > 0) && <a href={source.url} target="_blank" rel="noreferrer">{source.organization} · {source.title}</a>}
        {guided && level === 0 && <div className="dz-picks">{examples.map((e) =>
          <button key={e.raw} aria-pressed={part?.raw === e.raw} onClick={() => send(e, e.label)}>{e.label}</button>)}</div>}
        {guided && level === 0 && <><small className="dz-over">O que deixar à vista</small>
          <div className="dz-picks">{layers.map((l) =>
            <button key={l.id} aria-pressed={!!stack[l.id]} onClick={() => toggle(l.id)}><i style={{ background: l.tint }} />{l.label}</button>)}</div></>}
      </section>
      <nav className="dz-trail" ref={path} hidden={level < 1} aria-label="Caminho até aqui">
        {now.trail.map((t, i) => away(i) ? null : <button key={i} aria-current={i === level ? "location" : undefined} aria-label={i === dots ? t : undefined} title={i === dots ? t : undefined} onClick={() => flight.current?.go(i)}><span>{i === dots ? "…" : t}</span></button>)}
      </nav>
      <div className="dz-ruler" aria-hidden="true"><i ref={ruler} /><span ref={rulerText} /><small ref={rulerNote} /></div>
      <div className="dz-ahead" ref={sign} hidden={!ahead || busy} aria-live="polite"><small>{ahead?.going ? "Entrando em" : "A seguir"}</small><b>{ahead?.name}</b></div>
      {busy && <div className="dz-status" role="status">
        {now.failed ? <>Esta escala não abriu.<button onClick={() => flight.current?.retry()}>Tentar de novo</button></>
          : now.waiting ? <><Loader2 />{ahead ? `Preparando: ${ahead.name}` : "Montando a próxima escala"}</>
          : finding ? <><Loader2 />Indo até: {finding}</>
          : <>Aponte para uma parte do corpo para entrar nela</>}
      </div>}
      </>}
    </div>
    {!quiet && <div className="ia-bottom dz-bar">
      <button className="dz-step" aria-label="Afastar" disabled={now.start} onClick={() => flight.current?.next(-1)}><Minus /></button>
      <div className="dz-rail" ref={rail} onPointerDown={slide} onPointerMove={(e) => { if (e.buttons && sliding.current) slide(e); }} onPointerUp={() => { sliding.current = false; }}>
        <i /><b />
        {levels.map((l, i) => <button key={l} aria-current={i === level ? "step" : undefined} onClick={() => flight.current?.go(i)}>
          <span>{l}</span><small>{i === 0 ? "metros" : route ? roughSize(heightAt(route.marks, halts[i - 1])) : ""}</small></button>)}
      </div>
      <button className="dz-step" aria-label="Aproximar" disabled={now.end} onClick={() => flight.current?.next(1)}><Plus /></button>
      <button className="dz-play" onClick={() => flight.current?.play()}>{now.playing ? <Pause /> : <Play />}<span>{now.playing ? "Pausar" : "Percorrer"}</span></button>
      <button className="dz-tags" aria-pressed={names} aria-label="Mostrar nomes" title="Nomes" onClick={() => setNames(!names)}><Tags /></button>
      <button className="dz-exit" onClick={onExit}><X /><span>Sair do zoom</span></button>
    </div>}
  </>;
}
