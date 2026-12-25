import { useEffect, useLayoutEffect, useRef, useState, type MutableRefObject } from "react";
import { ChevronLeft, ChevronRight, Loader2, Microscope, Pause, Play, Tags, X } from "lucide-react";
import { medicalSources } from "@/lib/medicineData";
import type { createAtlas } from "./atlasRenderer";
import type { DeepTarget } from "./DeepZoom";
import { feeders, type Block, type Feeder } from "./outerHeart";
import { outerStage, type OuterStage, type Picked } from "./outerStage";
import { feederTint, outerTours, readingTime, type Filter, type OuterOrgan } from "./outerSteps";
import "./outer-tour.css";

const filters: Record<OuterOrgan, [Filter, string][]> = {
  heart: [["tudo", "Tudo"], ["vasos", "Só os vasos"], ["arterias", "Artérias"], ["veias", "Veias"]],
  lungs: [["tudo", "Tudo"], ["ar", "Brônquios"], ["vasos", "Vasos"], ["arterias", "Artérias"], ["veias", "Veias"]],
  kidneys: [["tudo", "Tudo"], ["vasos", "Só os vasos"], ["arterias", "Artérias"], ["veias", "Veias"], ["urina", "Caminho da urina"]],
};
/** Onde o entupimento começa: o ponto mais alto em que a placa das três artérias fica à vista. */
const midway = 0.36;
function Source({ id }: { id?: string }) {
  const source = id ? medicalSources[id as keyof typeof medicalSources] : undefined;
  return source ? <a href={source.url} target="_blank" rel="noreferrer">{source.organization} · {source.title}</a> : null;
}

export function OuterTour({ atlas, canvas, organ, loaded, start, away, handle, onStep, onAtom, onExit, links, other }: {
  atlas: ReturnType<typeof createAtlas>;
  canvas: HTMLCanvasElement;
  organ: OuterOrgan;
  /** Quantas peças do modelo já chegaram: a vista confere de novo a cada arquivo. */
  loaded: number;
  start: string | null;
  /** O zoom até o átomo está na frente: o órgão continua montado, e o passeio espera a volta. */
  away: boolean;
  /** Devolve a câmera ao passo. */
  handle: MutableRefObject<(() => void) | undefined>;
  onStep: (id: string) => void;
  onAtom: (target: DeepTarget) => void;
  onExit: () => void;
  /** Outras formas de estudar o mesmo órgão. */
  links: { label: string; go: () => void }[];
  /** O passeio do próximo órgão. */
  other: { label: string; go: () => void };
}) {
  const { steps, words, title } = outerTours[organ];
  const host = useRef<HTMLDivElement>(null), card = useRef<HTMLElement>(null), chips = useRef<HTMLDivElement>(null), rail = useRef<HTMLDivElement>(null);
  const stage = useRef<OuterStage>();
  const [at, setAt] = useState(() => Math.max(0, steps.findIndex((s) => s.id === start)));
  const [ready, setReady] = useState({ organ: false, vessels: false });
  const [filter, setFilter] = useState<Filter>("tudo");
  const [fat, setFat] = useState(true);
  const [names, setNames] = useState(true);
  const [picked, setPicked] = useState<Picked>();
  const [feeder, setFeeder] = useState<Feeder | null>(null);
  const [block, setBlock] = useState<Block | null>(null);
  const [playing, setPlaying] = useState(false);
  const step = steps[at], calls = useRef({ onExit, onStep, away });
  calls.current = { onExit, onStep, away };
  handle.current = () => stage.current?.go(step, 1.15);

  // Antes da medida do espaço livre, que já precisa do palco montado.
  useLayoutEffect(() => {
    const made = outerStage(atlas, canvas, host.current!, organ, {
      ready: (whole, vessels) => setReady({ organ: whole, vessels }),
      choose: (next) => { setPicked(next); if (next) setPlaying(false); },
      block: setBlock,
    });
    stage.current = made;
    if (import.meta.env.DEV) (window as unknown as { outer: OuterStage }).outer = made;
    return () => { made.dispose(); stage.current = undefined; };
  }, [atlas, canvas, organ]);
  useEffect(() => { stage.current?.sync(); }, [loaded]);

  // O desenho fica no meio do espaço livre, e os nomes não passam por baixo do cartão nem dos botões de cima.
  const returning = useRef(false);
  useLayoutEffect(() => {
    if (away) { returning.current = true; return; }
    const fit = () => {
      const w = canvas.clientWidth, h = canvas.clientHeight, box = canvas.getBoundingClientRect(), small = w < 760;
      const taken = [card.current, chips.current].flatMap((el) => { const r = el?.getBoundingClientRect(); return r?.width ? [{ x: r.left - box.left - 6, y: r.top - box.top - 6, w: r.width + 12, h: r.height + 12 }] : []; });
      const side = card.current?.getBoundingClientRect();
      // No tablet em pé o cartão fica embaixo, de lado a lado, e o órgão usa a largura toda em cima dele.
      const below = !!side && side.width > w * 0.8, top = below && !small ? (chips.current?.getBoundingClientRect().bottom ?? box.top) - box.top : small ? 48 : 0;
      atlas.inset(0, small || below || !side ? 0 : box.right - side.left, small ? h * 0.4 : below ? box.bottom - side.top : 0, top, returning.current ? 420 : 0);
      returning.current = below;
      stage.current?.room({ left: 8, top: 8, right: w - 8, bottom: h - 8 }, taken);
    };
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(canvas);
    if (card.current) watch.observe(card.current);
    return () => { watch.disconnect(); atlas.inset(0, 0, 0, 0, 420); };
  }, [atlas, canvas, organ, away]);
  useEffect(() => { stage.current?.rest(away); if (away) { setPlaying(false); stage.current?.choose(); } }, [away, organ]);

  useEffect(() => {
    stage.current?.go(step, 1.15);
    setFilter(step.filter ?? "tudo"); setFat(step.fat !== false); setPicked(undefined); setFeeder(null); setBlock(null);
    calls.current.onStep(step.id);
    card.current?.scrollTo?.({ top: 0 });
    const list = rail.current, now = list?.children[at] as HTMLElement | undefined;
    if (list && now) list.scrollTo?.({ left: now.offsetLeft - (list.clientWidth - now.offsetWidth) / 2, behavior: "smooth" });
  }, [at, organ]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { stage.current?.names(names); }, [names, organ]);

  // Entupimento: começa pela interventricular anterior, a artéria que leva mais sangue.
  const range = block ? stage.current?.range(block.artery) : undefined;
  useEffect(() => {
    if (step.tool !== "entupir" || !ready.organ) { stage.current?.block(null); return; }
    const lane = stage.current?.range("anterior");
    if (!block && lane) setBlock({ artery: "anterior", at: lane.from + (lane.to - lane.from) * midway });
    else stage.current?.block(block);
  }, [step, ready.organ, block]);
  function clog(artery: Feeder) {
    const lane = stage.current?.range(artery);
    if (!lane) return;
    const next = { artery, at: lane.from + (lane.to - lane.from) * midway };
    setBlock(next); stage.current?.block(next, true);
  }

  // Passear: cada passo fica o tempo de ler o cartão.
  useEffect(() => {
    if (!playing) return;
    if (at === steps.length - 1) { setPlaying(false); return; }
    const timer = window.setTimeout(() => setAt(at + 1), readingTime(step));
    return () => clearTimeout(timer);
  }, [playing, at, steps, step]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (calls.current.away || e.altKey || e.ctrlKey || e.metaKey || (e.target as HTMLElement).closest?.("input,select,textarea")) return;
      if (e.key === "ArrowRight" || e.key === "PageDown") setAt((n) => Math.min(steps.length - 1, n + 1));
      else if (e.key === "ArrowLeft" || e.key === "PageUp") setAt((n) => Math.max(0, n - 1));
      else if (e.key === "Escape") calls.current.onExit();
      else return;
      setPlaying(false);
      e.preventDefault();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [steps.length]);
  const jump = (to: number) => { setPlaying(false); setAt(Math.min(steps.length - 1, Math.max(0, to))); };

  const area = feeder ? feederTint[feeder].area : undefined, name = picked?.name ?? area, word = name ? words[name] : undefined, part = picked?.part;
  const vesselsLate = organ === "lungs" && ready.organ && !ready.vessels && (["vasos", "arterias", "veias"].includes(filter) || step.open === "livro");
  return <>
    <div className="dz-view ot-view" ref={host} data-away={away || undefined}>
      <div className="dz-picks ot-chips" ref={chips} role="group" aria-label="O que mostrar">
        {filters[organ].map(([id, label]) => <button key={id} aria-pressed={filter === id} onClick={() => { setFilter(id); stage.current?.filter(id); }}>{label}</button>)}
        {organ === "heart" && <button className="ot-fat" aria-pressed={fat} onClick={() => { setFat(!fat); stage.current?.fat(!fat); }}><i />Gordura</button>}
      </div>
      <section className="dz-card ot-card" data-tool={word ? undefined : step.tool} ref={card} aria-live="polite">
        {word ? <>
          <div className="dz-line"><small>O que é</small><button aria-label="Fechar explicação" onClick={() => { if (picked) stage.current?.choose(); if (feeder) { setFeeder(null); stage.current?.feed(null); } }}><X /></button></div>
          <h2>{name}</h2>
          <p>{word.text}</p>
          {part && part.title !== name && <p className="ot-piece">Peça tocada: {part.title}</p>}
          <Source id={word.source} />
          {part && <button className="dz-go ot-atom" onClick={() => onAtom({ id: part.id })}><Microscope />Ver de perto, até o átomo<ChevronRight /></button>}
        </> : <>
          <div className="dz-line"><small>{title} por fora · {at + 1} de {steps.length}</small><button className="ot-other" onClick={other.go}>{other.label}<ChevronRight /></button></div>
          <h2>{step.title}</h2>
          <p>{step.text}</p>
          <p className="dz-look"><b>Repare:</b> {step.look}</p>
        </>}
        {step.tool === "territorios" && <div className="dz-picks">{feeders.map((f) => <button key={f} aria-pressed={feeder === f} onClick={() => {
          const next = feeder === f ? null : f;
          if (picked) stage.current?.choose();
          setFeeder(next); stage.current?.feed(next);
        }}><i style={{ background: feederTint[f].color }} />{feederTint[f].name}</button>)}</div>}
        {step.tool === "gordura" && !word && <button className="ot-switch" onClick={() => { setFat(!fat); stage.current?.fat(!fat); }}>{fat ? "Tirar a gordura" : "Devolver a gordura"}</button>}
        {step.tool === "entupir" && !word && <div className="ot-block">
          <small>Qual artéria entupiu</small>
          <div className="dz-picks">{feeders.map((f) => <button key={f} aria-pressed={block?.artery === f} onClick={() => clog(f)}><i style={{ background: feederTint[f].color }} />{feederTint[f].name}</button>)}</div>
          {block && range && <label>Em que ponto
            <input type="range" min={0} max={100} step={1} value={Math.round(((block.at - range.from) / (range.to - range.from)) * 100)}
              onChange={(e) => { const next = { artery: block.artery, at: range.from + ((range.to - range.from) * Number(e.target.value)) / 100 }; setBlock(next); stage.current?.block(next, true); }} />
            <span><em>começo</em><em>ponta</em></span></label>}
          <p>{block && range && block.at < range.trunk ? "Aqui ainda é o tronco: os dois ramos da coronária esquerda ficam sem sangue." : "A parte escura é o músculo sem sangue. Quanto mais perto do começo, maior ela fica."}</p>
        </div>}
        {!word && <><Source id={step.source} /><Source id={step.second} /></>}
        {!word && <div className="ot-more"><small>Mais do mesmo órgão</small>{links.map((l) => <button key={l.label} onClick={l.go}>{l.label}<ChevronRight /></button>)}</div>}
      </section>
      {(!ready.organ || vesselsLate) && <div className="dz-status" role="status"><Loader2 />{ready.organ ? "Trazendo os vasos do pulmão" : "Preparando " + { heart: "os vasos do coração", lungs: "os lobos do pulmão", kidneys: "os rins" }[organ]}</div>}
    </div>
    {!away && <div className="ia-bottom ot-bar">
      <button className="dz-step" aria-label="Passo anterior" disabled={at === 0} onClick={() => jump(at - 1)}><ChevronLeft /></button>
      <div className="ot-rail" ref={rail} role="group" aria-label={"Passos: " + title + " por fora"}>
        {steps.map((s, i) => <button key={s.id} aria-current={i === at ? "step" : undefined} data-seen={i < at || undefined} onClick={() => jump(i)}><b>{i + 1}</b>{s.short}</button>)}
      </div>
      <button className="dz-step" aria-label="Próximo passo" disabled={at === steps.length - 1} onClick={() => jump(at + 1)}><ChevronRight /></button>
      <button className="dz-play" onClick={() => { if (!playing && at === steps.length - 1) setAt(0); setPlaying(!playing); }}>{playing ? <Pause /> : <Play />}<span>{playing ? "Pausar" : "Passear"}</span></button>
      <button className="dz-tags" aria-pressed={names} aria-label="Mostrar nomes" title="Nomes" onClick={() => setNames(!names)}><Tags /></button>
      <button className="dz-exit" onClick={onExit}><X /><span>Voltar ao corpo</span></button>
    </div>}
  </>;
}
