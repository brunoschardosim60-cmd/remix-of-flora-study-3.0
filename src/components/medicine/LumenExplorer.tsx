import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Apple, ArrowLeft, ChevronDown, ChevronUp, Droplets, FastForward, Gauge, HeartPulse, Pause, Play, RotateCcw, Tag, Undo2, Utensils, Volume2, VolumeX, Waves, Wind, X } from "lucide-react";
import { medicalSources } from "@/lib/medicineData";
import { cardiac, listedIds, lumenRoutes, placeAt, pumpAt, startAt, type RouteId } from "./lumenRoutes";
import { flowOf } from "./lumenNames";
import { lumenScene, type LumenFrame, type LumenPick } from "./lumenScene";
import { aboutOf } from "./lumenAbout";
import { LumenMap } from "./LumenMap";
import "./lumen.css";

/** Fase do ciclo cardíaco para o rótulo do botão. */
function phaseName(beat: number) {
  if (beat < cardiac.atrial[1]) return "Sístole atrial";
  if (beat < cardiac.ventricular[1]) return "Sístole ventricular";
  return "Diástole";
}

type Engine = ReturnType<typeof lumenScene>;
/** Um caminho na tela. Ao trocar de ramo, o novo entra por cima do anterior, que só sai depois. */
type Shot = { key: number; route: RouteId; start?: string | null; back: boolean };

const paces = [1, 2, 0.5];
const resting: LumenFrame = { s: 0, length: 1, stop: 1, back: false, done: false, air: 0, beat: 0, labels: [], behind: false };
const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

type Box = { left: number; top: number; right: number; bottom: number };

let measureCtx: CanvasRenderingContext2D | null | undefined;
function textWidth(text: string, font: string) {
  if (typeof document === "undefined") return text.length * 7;
  if (measureCtx === undefined) {
    try {
      measureCtx = document.createElement("canvas").getContext("2d");
    } catch {
      measureCtx = null;
    }
  }
  if (!measureCtx) return text.length * 7;
  measureCtx.font = font;
  return Math.ceil(measureCtx.measureText(text).width);
}

function useCoarsePointer() {
  const [coarse, setCoarse] = useState(
    () => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches,
  );
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(pointer: coarse)");
    const update = () => setCoarse(mq.matches);
    mq.addEventListener?.("change", update);
    return () => mq.removeEventListener?.("change", update);
  }, []);
  return coarse;
}

function LumenLayer({ shot, onReady, onFrame, onPick, onFail }: { shot: Shot; onReady: (shot: Shot, engine: Engine) => void; onFrame: (key: number, frame: LumenFrame) => void; onPick: (pick?: LumenPick) => void; onFail: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let engine: Engine | undefined;
    try {
      engine = lumenScene(canvas.current!, lumenRoutes[shot.route], (frame) => onFrame(shot.key, frame), shot.start, { back: shot.back, onPick });
      onReady(shot, engine);
    } catch {
      onFail();
    }
    return () => engine?.dispose();
    // Cada camada vale por um caminho só: outro caminho é outra camada.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <canvas ref={canvas} aria-label={"Vista endoscópica: " + lumenRoutes[shot.route].title} />;
}

/**
 * Por dentro: a câmera entra no corpo e segue sozinha, sem trocar de cena, até o fim do caminho.
 * Na respiração ela dá meia-volta no alvéolo e volta para fora.
 */
export function LumenExplorer({ route: id, start, onRoute }: { route: RouteId; /** Trecho inicial: "traqueia" ou "traqueia:0.5". */ start?: string | null; onRoute: (id: RouteId, from?: string) => void }) {
  const navigate = useNavigate();
  const route = lumenRoutes[id];

  // Lugar exato onde o outro ramo começa, quando a troca acontece no meio do caminho.
  const landing = useRef<{ start?: string; back: boolean }>();
  const trackBox = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const layoutRef = useRef<{ w: number; h: number; obstacles: Box[] }>({ w: 0, h: 0, obstacles: [] });
  const serial = useRef(0);
  const shown = useRef(id);
  const coarse = useCoarsePointer();
  const [shots, setShots] = useState<Shot[]>(() => [{ key: 0, route: id, start, back: false }]);
  const [live, setLive] = useState<{ key: number; engine: Engine }>();
  const [frame, setFrame] = useState<LumenFrame>(resting);
  const [playing, setPlaying] = useState(() => !still());
  const [working, setWorking] = useState(route.pump !== "meal");
  const [slow, setSlow] = useState(true);
  const [names, setNames] = useState(true);
  const [pace, setPace] = useState(1);
  /** Só o líquido, sem os pedaços do alimento na frente. */
  const [liquid, setLiquid] = useState(false);
  const [sound, setSound] = useState(false);
  /** Bexiga cheia, com a câmera dentro da urina. */
  const [full, setFull] = useState(false);
  const [failed, setFailed] = useState(false);
  /** O que a pessoa tocou, e se a viagem estava andando antes. */
  const [picked, setPicked] = useState<LumenPick>();
  const resume = useRef(false);
  // No celular e no tablet em pé o cartão começa recolhido para mostrar mais da cena; um toque abre o texto.
  const [reading, setReading] = useState(() => window.innerWidth >= 960 && window.innerWidth >= window.innerHeight);
  const [hintDismissed, setHintDismissed] = useState(false);
  const [winWidth, setWinWidth] = useState(() => window.innerWidth);
  const [trackWidth, setTrackWidth] = useState(0);
  const [, setLayoutTick] = useState(0);

  useEffect(() => {
    const onResize = () => setWinWidth(window.innerWidth);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    const el = trackBox.current;
    if (!el) return;
    const update = () => setTrackWidth(el.clientWidth);
    update();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (shown.current === id) return;
    shown.current = id;
    const key = ++serial.current,
      from = landing.current;
    landing.current = undefined;
    setShots((all) => [...all.slice(-1), { key, route: id, start: from ? from.start : start, back: !!from?.back }]);
    setWorking(lumenRoutes[id].pump !== "meal");
    if (!from && !still()) setPlaying(true);
    const timer = window.setTimeout(() => setShots((all) => all.filter((shot) => shot.key >= key)), 1300);
    return () => window.clearTimeout(timer);
  }, [id, start]);
  const last = shots[shots.length - 1];
  const newest = last.key;
  const newestRef = useRef(newest);
  newestRef.current = newest;
  const onReady = useCallback((shot: Shot, engine: Engine) => {
    if (shot.key < newestRef.current) return;
    setLive({ key: shot.key, engine });
    // O texto já nasce no lugar certo, sem esperar o primeiro quadro da cena nova.
    const P = engine.prepared;
    setFrame({ ...resting, s: startAt(P, shot.start), length: P.length, stop: P.stop, back: shot.back });
  }, []);
  const onFrame = useCallback((key: number, next: LumenFrame) => {
    if (key === newestRef.current) setFrame(next);
  }, []);
  const onFail = useCallback(() => setFailed(true), []);
  const moving = useRef(playing);
  moving.current = playing;
  /** Tocar em algo para a viagem e explica o que é. */
  const onPick = useCallback((pick?: LumenPick) => {
    if (!pick) return;
    setPicked((before) => {
      if (!before) resume.current = moving.current;
      return pick;
    });
    setPlaying(false);
  }, []);
  // No instante da troca a camada nova ainda não existe: a geometria antiga não serve ao caminho novo.
  const engine = live?.key === newest && last.route === id ? live.engine : undefined;

  useEffect(() => engine?.work(working), [engine, working]);
  useEffect(() => engine?.slow(slow), [engine, slow]);
  useEffect(() => engine?.names(names), [engine, names]);
  useEffect(() => engine?.pace(pace), [engine, pace]);
  useEffect(() => engine?.liquid(liquid), [engine, liquid]);
  useEffect(() => engine?.sound(sound), [engine, sound]);
  useEffect(() => engine?.fill(full), [engine, full]);
  useEffect(() => engine?.play(playing), [engine, playing]);
  // Seguiu viagem ou trocou de caminho: a explicação sai da frente.
  useEffect(() => {
    if (!playing && engine) return;
    engine?.unpick();
    setPicked(undefined);
  }, [playing, engine]);
  const close = () => {
    engine?.unpick();
    setPicked(undefined);
    if (resume.current) setPlaying(true);
  };
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const at = e.target as HTMLElement | null;
      if (at?.closest("input, select, textarea")) return;
      if (e.key === "ArrowUp" || e.key === "w") engine?.step(0.35);
      else if (e.key === "ArrowDown" || e.key === "s") engine?.step(-0.35);
      else if (e.key === "Escape") return closeRef.current();
      else if (e.key === " " && !at?.closest("button, a")) {
        setPlaying((p) => !p);
        e.preventDefault();
        return;
      } else return;
      setPlaying(false);
      e.preventDefault();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [engine]);

  const closeRef = useRef(close);
  closeRef.current = close;
  const P = engine?.prepared;
  // O quadro só vale quando já é do caminho na tela.
  const ready = !!P && frame.length === P.length;
  const done = ready && frame.done;
  useEffect(() => {
    if (done) setPlaying(false);
  }, [done]);

  const positions = useMemo(() => (P ? route.stations.map((st) => P.sAt(...st.at)) : []), [P, route]);
  // Na volta, quem chega a um trecho já lê o texto dele ao entrar.
  const station = route.stations[P ? positions.reduce((best, at, i) => (at <= frame.s + (frame.back ? 0.2 : (route.stations[i].lead ?? 0.8)) ? i : best), 0) : 0];
  const title = (frame.back && station.back?.title) || station.title;
  const text = (frame.back && station.back?.text) || station.text;
  const source = medicalSources[(frame.back && station.back?.sourceId) || station.sourceId];
  const region = route.regions.find((r) => P?.spans[r.id] && frame.s >= P.spans[r.id][0] && frame.s < P.spans[r.id][1]) ?? route.regions[0];
  const pump = pumpAt(route, region);
  const food = !!region.cargo && !region.cargo.clear;
  const flow = flowOf(route, region);
  const about = picked && aboutOf(route, picked);
  const aboutSource = about && medicalSources[about.about.sourceId];

  const hintText = coarse
    ? "Toque para saber o que é · Arraste para olhar em volta"
    : "Toque para saber o que é · Arraste para olhar em volta · Role para andar";
  const hintInBar = winWidth >= 1020;

  // Mede o palco e os painéis (cartão, mapa, botões) para nenhuma etiqueta cair por cima deles.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const measure = () => {
      const sr = stage.getBoundingClientRect();
      const nodes = stage.querySelectorAll<HTMLElement>(".lx-card:not([hidden]), .lx-map, .lx-move, .lx-again, .lx-stage-hint");
      const obstacles: Box[] = [];
      nodes.forEach((node) => {
        const r = node.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) {
          obstacles.push({
            left: r.left - sr.left,
            top: r.top - sr.top,
            right: r.right - sr.left,
            bottom: r.bottom - sr.top,
          });
        }
      });
      layoutRef.current = { w: sr.width, h: sr.height, obstacles };
      setLayoutTick((n) => n + 1);
    };
    const raf = requestAnimationFrame(measure);
    if (typeof ResizeObserver === "undefined") return () => cancelAnimationFrame(raf);
    const ro = new ResizeObserver(measure);
    ro.observe(stage);
    stage.querySelectorAll<HTMLElement>(".lx-card, .lx-map, .lx-move").forEach((n) => ro.observe(n));
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [reading, about, ready, done, hintDismissed, hintInBar, region.id, id]);

  /** Troca de ramo sem sair do lugar: nariz ou boca, pulmão, lobo, uretra. */
  const switchTo = (next: RouteId) => {
    const place = P && placeAt(P, frame.s);
    const known = place && lumenRoutes[next].regions.some((r) => r.id === place.split(":")[0]);
    landing.current = { start: known ? place : undefined, back: frame.back };
    onRoute(next);
  };
  const choice = !ready || !P ? undefined : (route.switches ?? []).find((w) => !(w.forward && frame.back) && frame.s >= (w.from ? P.sAt(...w.from) : 0) && frame.s <= P.sAt(...w.until));

  // Uma barra só, do começo ao fim. Na ida e volta, a metade da direita é a volta.
  const whole = frame.stop * (route.roundTrip ? 2 : 1);
  const progress = frame.back ? whole - frame.s : Math.min(frame.s, frame.stop);
  const go = (value: number) => (value > frame.stop ? engine?.seek(whole - value, true) : engine?.seek(value, false));
  const ticks = (() => {
    if (!P) return [];
    const track = Math.max(160, trackWidth || trackBox.current?.clientWidth || winWidth - 96);
    const marks = route.regions
      .map((r) => ({ name: r.name, at: P.spans[r.id]?.[0] ?? 0, id: r.id }))
      .filter((t) => t.at <= frame.stop && !t.id.endsWith("-divisao"))
      .map((t) => ({ ...t, now: t.id === region.id && !frame.back, go: () => go(t.at + 0.15) }));
    if (route.roundTrip) marks.push({ name: "Volta", at: frame.stop, id: "volta", now: frame.back, go: () => go(frame.stop + 0.1) });

    const font = "500 12px system-ui, sans-serif";
    const gap = 14;
    const items = marks.map((t) => {
      const pct = (t.at / whole) * 100;
      const x = (pct / 100) * track;
      const w = textWidth(t.name, font) + 12;
      return { ...t, pct, x, w, label: false, alignEnd: false, leftPx: x };
    });

    const occupied: [number, number][] = [];
    const fits = (a: number, b: number) => occupied.every(([oa, ob]) => b + gap <= oa || a - gap >= ob);

    const active =
      items.find((t) => t.now) ??
      items.reduce<typeof items[number] | undefined>((best, t) => (t.at <= frame.s ? t : best), items[0]);
    if (active) {
      active.label = true;
      if (active.x + active.w > track) {
        active.alignEnd = true;
        active.leftPx = Math.max(0, track - active.w);
      }
      occupied.push([active.leftPx, active.leftPx + active.w]);
    }

    for (const t of items) {
      if (t === active) continue;
      if (t.x >= 0 && t.x + t.w <= track && fits(t.x, t.x + t.w)) {
        t.label = true;
        occupied.push([t.x, t.x + t.w]);
      }
    }
    return items;
  })();

  // Afasta etiquetas que se encostariam ou cairiam sobre o cartão, o mapa ou os botões, mantendo o pontinho no lugar.
  const labels = (() => {
    const { w: measuredW, h: measuredH, obstacles } = layoutRef.current;
    const W = measuredW || winWidth;
    const H = measuredH || window.innerHeight - 180;
    const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
    type Placed = LumenFrame["labels"][number] & {
      anchorX: number;
      anchorY: number;
      boxLeft: number;
      boxTop: number;
      boxW: number;
      boxH: number;
      flip: boolean;
      moved: boolean;
    };
    const placed: Placed[] = [];
    const hits = (a: Box, b: Box, pad: number) =>
      a.left < b.right + pad && a.right > b.left - pad && a.top < b.bottom + pad && a.bottom > b.top - pad;
    const isClear = (left: number, top: number, bw: number, bh: number) => {
      if (left < 8 || left + bw > W - 8 || top < 8 || top + bh > H - 8) return false;
      const cand: Box = { left, top, right: left + bw, bottom: top + bh };
      for (const o of obstacles) if (hits(cand, o, 10)) return false;
      for (const p of placed)
        if (hits(cand, { left: p.boxLeft, top: p.boxTop, right: p.boxLeft + p.boxW, bottom: p.boxTop + p.boxH }, 8)) return false;
      return true;
    };

    for (const l of [...frame.labels].sort((a, b) => a.y - b.y)) {
      const flip = !l.sign && l.x > W * 0.6;
      const boxW = l.sign
        ? Math.min(220, Math.max(150, W * 0.44))
        : Math.min(textWidth(l.name, "500 13px system-ui, sans-serif") + 28, W - 20);
      const boxH = l.sign ? 54 : 28;
      const baseLeft = l.sign
        ? clamp(l.x - boxW / 2, 10, Math.max(10, W - boxW - 10))
        : flip
          ? clamp(l.x + 6 - boxW, 10, Math.max(10, W - boxW - 10))
          : clamp(l.x - 6, 10, Math.max(10, W - boxW - 10));
      const baseTop = clamp(l.y - boxH / 2, 10, Math.max(10, H - boxH - 10));

      let bestLeft = baseLeft;
      let bestTop = baseTop;
      let found = isClear(baseLeft, baseTop, boxW, boxH);

      if (!found) {
        for (let step = 8; step <= 220; step += 8) {
          if (isClear(baseLeft, baseTop + step, boxW, boxH)) {
            bestTop = baseTop + step;
            found = true;
            break;
          }
          if (isClear(baseLeft, baseTop - step, boxW, boxH)) {
            bestTop = baseTop - step;
            found = true;
            break;
          }
        }
      }

      if (!found) {
        const xCandidates: number[] = [];
        for (const o of obstacles) {
          xCandidates.push(clamp(o.right + 12, 10, Math.max(10, W - boxW - 10)));
          xCandidates.push(clamp(o.left - boxW - 12, 10, Math.max(10, W - boxW - 10)));
        }
        let bestDist = Infinity;
        for (const cx of xCandidates) {
          for (let step = 0; step <= 140; step += 12) {
            for (const dy of step === 0 ? [0] : [step, -step]) {
              const cy = baseTop + dy;
              if (!isClear(cx, cy, boxW, boxH)) continue;
              const d = Math.hypot(cx + boxW / 2 - l.x, cy + boxH / 2 - l.y);
              if (d < bestDist && d <= 240) {
                bestDist = d;
                bestLeft = cx;
                bestTop = cy;
                found = true;
              }
            }
          }
        }
      }

      if (!found) continue;
      const dotX = flip ? bestLeft + boxW - 6 : bestLeft + 6;
      const dotY = bestTop + boxH / 2;
      const moved = !l.sign && Math.hypot(dotX - l.x, dotY - l.y) > 5;
      placed.push({ ...l, anchorX: l.x, anchorY: l.y, boxLeft: bestLeft, boxTop: bestTop, boxW, boxH, flip, moved });
    }
    return placed;
  })();
  return (
    <div className="lx">
      <header className="lx-top">
        <button className="lx-back" onClick={() => navigate("/medicina/anatomia/3d")}>
          <ArrowLeft /> Atlas
        </button>
        <div className="lx-brand">
          Flora <em>Por dentro</em>
        </div>
        <select aria-label="Caminho" value={route.listed ?? id} onChange={(e) => onRoute(e.target.value as RouteId)}>
          {listedIds.map((r) => (
            <option key={r} value={r}>
              {lumenRoutes[r].short}
            </option>
          ))}
        </select>
        {hintInBar && <span className="lx-hint">{hintText}</span>}
      </header>

      <div
        className="lx-stage"
        ref={stageRef}
        onWheelCapture={() => setPlaying(false)}
        onPointerDownCapture={() => {
          if (!hintDismissed) setHintDismissed(true);
        }}
      >
        {shots.map((shot, i) => (
          <div key={shot.key} className="lx-shot" data-first={shot.key === 0} style={{ zIndex: i }}>
            <LumenLayer shot={shot} onReady={onReady} onFrame={onFrame} onPick={onPick} onFail={onFail} />
          </div>
        ))}
        {failed && <p className="lx-fail">Não foi possível iniciar a visualização 3D neste navegador.</p>}
        {frame.pin && about && <i className="lx-pin" style={{ left: frame.pin.x, top: frame.pin.y }} />}
        <div className="lx-labels">
          <svg className="lx-leaders" aria-hidden="true">
            {labels
              .filter((l) => l.moved)
              .map((l, i) => {
                const tx = Math.max(l.boxLeft + 8, Math.min(l.anchorX, l.boxLeft + l.boxW - 8));
                const ty = l.boxTop + l.boxH / 2;
                return (
                  <g key={l.name + i} className={l.soft ? "soft" : undefined}>
                    <line x1={l.anchorX} y1={l.anchorY} x2={tx} y2={ty} />
                    <circle cx={l.anchorX} cy={l.anchorY} r="3.5" />
                  </g>
                );
              })}
          </svg>
          {labels.map((l, i) => (
            <button
              key={l.name + i}
              aria-label={"O que é: " + l.name}
              onClick={() => onPick(engine?.choose(l.name))}
              className={[l.flip ? "flip" : "", l.moved ? "moved" : "", l.sign ? "sign" : "", l.soft ? "soft" : "", picked?.name === l.name ? "on" : ""].join(" ").trim() || undefined}
              style={{ left: l.boxLeft, top: l.boxTop }}
            >
              {l.name}
              {l.sign && <small>{l.sign}</small>}
            </button>
          ))}
        </div>

        {!hintInBar && !hintDismissed && !picked && !done && !(winWidth <= 760 && reading) && (
          <div className="lx-stage-hint" aria-live="polite">
            {hintText}
          </div>
        )}

        {about && (
          <article className="lx-card lx-about" aria-live="polite" data-open="true">
            <small>
              Você tocou em <i>· {region.name}</i>
            </small>
            <h2>
              {about.name}
              <button aria-label="Fechar a explicação" onClick={close}>
                <X />
              </button>
            </h2>
            <dl>
              <dt>O que é</dt>
              <dd>{about.about.is}</dd>
              <dt>Para que serve</dt>
              <dd>{about.about.does}</dd>
              {about.about.keep && (
                <>
                  <dt className="keep">Guarde isto</dt>
                  <dd>{about.about.keep}</dd>
                </>
              )}
            </dl>
            {aboutSource && (
              <a href={aboutSource.url} target="_blank" rel="noreferrer">
                {aboutSource.organization} · {aboutSource.title} ↗
              </a>
            )}
          </article>
        )}
        <article className="lx-card" hidden={!!about} aria-live={about ? "off" : "polite"} data-open={reading}>
          <small>
            {region.name}
            {region.scale && <i> · {region.scale}</i>}
          </small>
          <h2>
            <button aria-expanded={reading} onClick={() => setReading(!reading)}>
              {title}
              <ChevronDown />
            </button>
          </h2>
          <p>{text}</p>
          {/* O "observe" descreve a cena de quem entra; na volta ele sai. */}
          {!frame.back && (
            <p className="lx-observe">
              <b>Observe</b> {full && region.id === "bexiga" ? "Cheia, a bexiga guarda de 500 a 600 mL. A parede estica, as pregas se alisam e ela cresce para cima. A câmera está dentro da urina." : station.observe}
            </p>
          )}
          <button className="lx-flow" aria-label={"O que passa aqui: " + flow.name} onClick={() => onPick({ name: flow.name, region: region.id })}>
            <i style={{ background: flow.color }} /> Passa aqui: <b>{flow.name}</b>
          </button>
          {source && (
            <a href={source.url} target="_blank" rel="noreferrer">
              {source.organization} · {source.title} ↗
            </a>
          )}
        </article>

        {ready && P && <LumenMap id={id} route={route} prepared={P} s={frame.s} go={go} />}

        <div className="lx-move">
          <button
            aria-label="Avançar"
            onClick={() => {
              setPlaying(false);
              engine?.step(0.6);
            }}
          >
            <ChevronUp />
            <span>Avançar</span>
          </button>
          <button
            aria-label="Recuar"
            onClick={() => {
              setPlaying(false);
              engine?.step(-0.6);
            }}
          >
            <ChevronDown />
            <span>Recuar</span>
          </button>
          <button aria-label={frame.behind ? "Olhar para a frente" : "Olhar para trás"} aria-pressed={frame.behind} onClick={() => engine?.turn(!frame.behind)}>
            <Undo2 />
            <span>{frame.behind ? "Olhar à frente" : "Olhar para trás"}</span>
          </button>
        </div>

        {done && (
          <div className="lx-foot">
            <button className="lx-again" onClick={() => setPlaying(true)}>
              <RotateCcw /> Recomeçar
            </button>
          </div>
        )}
      </div>

      <footer className="lx-bar">
        <div className="lx-timeline">
          <button className="lx-play" aria-label={playing ? "Pausar" : "Percorrer"} onClick={() => setPlaying(!playing)}>
            {playing ? <Pause /> : <Play />}
          </button>
          <div className="lx-track" ref={trackBox}>
            <input
              type="range"
              aria-label="Posição no caminho"
              min={0}
              max={whole}
              step={0.01}
              value={progress}
              onChange={(e) => {
                setPlaying(false);
                go(Number(e.target.value));
              }}
            />
            <div className="lx-ticks">
              {ticks.map((t) => (
                <button
                  key={t.id}
                  className={t.alignEnd ? "end" : undefined}
                  title={t.name}
                  aria-label={"Ir para " + t.name}
                  aria-current={t.now ? "step" : undefined}
                  style={t.alignEnd ? { left: `${t.leftPx}px` } : { left: `${t.pct}%` }}
                  onClick={t.go}
                >
                  {t.label ? t.name : ""}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="lx-controls">
          <button aria-label={`Velocidade da viagem: ${pace}×`} title="Velocidade da viagem" onClick={() => setPace(paces[(paces.indexOf(pace) + 1) % paces.length])}>
            <FastForward /> {String(pace).replace(".", ",")}×
          </button>
          <button aria-pressed={working} title={working ? "Parar o movimento do corpo" : "Ligar o movimento do corpo"} onClick={() => setWorking(!working)}>
            {pump === "breath" ? <Wind /> : pump === "beat" ? <HeartPulse /> : pump === "meal" ? <Utensils /> : <Waves />}
            {pump === "meal" ? (working ? "Refeição" : "Jejum") : !working ? "Parado" : pump === "breath" ? (frame.air >= 0 ? "Inspiração" : "Expiração") : pump === "beat" ? phaseName(frame.beat) : "Em movimento"}
          </button>
          {pump === "beat" && (
            <button aria-pressed={slow} title="Câmera lenta do batimento" onClick={() => setSlow(!slow)}>
              <Gauge /> {slow ? "Lento" : "Real"}
            </button>
          )}
          {region.id === "bexiga" && (
            <button aria-pressed={full} title={full ? "Voltar a ter pouca urina" : "Encher a bexiga de urina"} onClick={() => setFull(!full)}>
              <Droplets /> {full ? "Bexiga cheia" : "Encher a bexiga"}
            </button>
          )}
          {food && (
            <button aria-pressed={liquid} title={liquid ? "Mostrar de novo os pedaços do alimento" : "Esconder os pedaços e ver só o líquido"} onClick={() => setLiquid(!liquid)}>
              {liquid ? <Droplets /> : <Apple />} {liquid ? "Só líquido" : "Com pedaços"}
            </button>
          )}
          <button aria-pressed={sound} title={sound ? "Desligar o som" : "Ouvir a respiração, o coração, a mastigação e o intestino"} onClick={() => setSound(!sound)}>
            {sound ? <Volume2 /> : <VolumeX />} Som
          </button>
          <button aria-pressed={names} onClick={() => setNames(!names)}>
            <Tag /> Nomes
          </button>
          {choice && !done && (
            <div className="lx-switch" role="group" aria-label={choice.label}>
              <span>{choice.label}</span>
              {choice.options.map((o) => {
                const on = o.on ?? o.route === id;
                return (
                  <button key={o.label} aria-pressed={on} onClick={() => !on && switchTo(o.route)}>
                    {o.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </footer>
      <p className="lx-note">Modelo feito com medidas de referência das fontes citadas. Não reproduz o exame de um paciente.</p>
    </div>
  );
}
