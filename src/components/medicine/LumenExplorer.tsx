import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, ChevronDown, ChevronUp, Crosshair, FastForward, Gauge, HeartPulse, Pause, Play, RotateCcw, Tag, Utensils, Waves, Wind } from "lucide-react";
import { medicalSources } from "@/lib/medicineData";
import { cardiac, listedIds, lumenRoutes, placeAt, pumpAt, startAt, type RouteId } from "./lumenRoutes";
import { lumenScene, type LumenFrame } from "./lumenScene";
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
const resting: LumenFrame = { s: 0, length: 1, stop: 1, back: false, done: false, air: 0, beat: 0, labels: [] };
const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function LumenLayer({ shot, onReady, onFrame, onFail }: { shot: Shot; onReady: (shot: Shot, engine: Engine) => void; onFrame: (key: number, frame: LumenFrame) => void; onFail: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let engine: Engine | undefined;
    try {
      engine = lumenScene(canvas.current!, lumenRoutes[shot.route], (frame) => onFrame(shot.key, frame), shot.start, { back: shot.back });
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
  const serial = useRef(0);
  const shown = useRef(id);
  const [shots, setShots] = useState<Shot[]>(() => [{ key: 0, route: id, start, back: false }]);
  const [live, setLive] = useState<{ key: number; engine: Engine }>();
  const [frame, setFrame] = useState<LumenFrame>(resting);
  const [playing, setPlaying] = useState(() => !still());
  const [working, setWorking] = useState(route.pump !== "meal");
  const [slow, setSlow] = useState(true);
  const [names, setNames] = useState(true);
  const [pace, setPace] = useState(1);
  const [failed, setFailed] = useState(false);
  // No celular o cartão começa recolhido para não cobrir a cena; um toque abre o texto.
  const [reading, setReading] = useState(() => window.innerWidth >= 760);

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
  // No instante da troca a camada nova ainda não existe: a geometria antiga não serve ao caminho novo.
  const engine = live?.key === newest && last.route === id ? live.engine : undefined;

  useEffect(() => engine?.work(working), [engine, working]);
  useEffect(() => engine?.slow(slow), [engine, slow]);
  useEffect(() => engine?.names(names), [engine, names]);
  useEffect(() => engine?.pace(pace), [engine, pace]);
  useEffect(() => engine?.play(playing), [engine, playing]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const at = e.target as HTMLElement | null;
      if (at?.closest("input, select, textarea")) return;
      if (e.key === "ArrowUp" || e.key === "w") engine?.step(0.35);
      else if (e.key === "ArrowDown" || e.key === "s") engine?.step(-0.35);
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

  const P = engine?.prepared;
  // O quadro só vale quando já é do caminho na tela.
  const ready = !!P && frame.length === P.length;
  const done = ready && frame.done;
  useEffect(() => {
    if (done) setPlaying(false);
  }, [done]);

  const positions = useMemo(() => (P ? route.stations.map((st) => P.sAt(...st.at)) : []), [P, route]);
  // Na volta, quem chega a um trecho já lê o texto dele ao entrar.
  const station = route.stations[P ? positions.reduce((best, at, i) => (at <= frame.s + (frame.back ? 0.2 : 0.8) ? i : best), 0) : 0];
  const title = (frame.back && station.back?.title) || station.title;
  const text = (frame.back && station.back?.text) || station.text;
  const source = medicalSources[(frame.back && station.back?.sourceId) || station.sourceId];
  const region = route.regions.find((r) => P?.spans[r.id] && frame.s >= P.spans[r.id][0] && frame.s < P.spans[r.id][1]) ?? route.regions[0];
  const pump = pumpAt(route, region);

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
    // Largura aproximada da trilha e do nome anterior, em porcentagem da trilha: o nome só aparece se couber.
    const track = Math.max(200, window.innerWidth - 520);
    let free = -1;
    const marks = route.regions
      .map((r) => ({ name: r.name, at: P.spans[r.id]?.[0] ?? 0, id: r.id }))
      .filter((t) => t.at <= frame.stop && !t.id.endsWith("-divisao"))
      .map((t) => ({ ...t, now: t.id === region.id && !frame.back, go: () => go(t.at + 0.15) }));
    if (route.roundTrip) marks.push({ name: "Volta", at: frame.stop, id: "volta", now: frame.back, go: () => go(frame.stop + 0.1) });
    return marks.map((t) => {
      const pct = (t.at / whole) * 100,
        wide = ((t.name.length * 6 + 14) / track) * 100,
        label = pct >= free && pct + wide <= 102;
      if (label) free = pct + wide;
      return { ...t, pct, label };
    });
  })();
  // Afasta nomes que cairiam um sobre o outro.
  const labels = (() => {
    const placed: LumenFrame["labels"] = [];
    for (const l of [...frame.labels].sort((a, b) => a.y - b.y)) {
      let y = l.y;
      for (const p of placed) {
        const signs = p.sign || l.sign,
          room = signs ? 58 : 22;
        if (Math.abs(p.x - l.x) < (signs ? 230 : 150) && Math.abs(p.y - y) < room) y = p.y + room;
      }
      placed.push({ ...l, y });
    }
    return placed;
  })();
  // Mapa: o corpo visto de frente e um pouco de lado, para as curvas para trás também aparecerem.
  const map = useMemo(() => {
    const flat = (p: { x: number; y: number; z: number }) => [p.x + 0.45 * p.z, -p.y] as const;
    const pts = (P?.rings ?? []).filter((_, i) => i % 6 === 0).map((r) => flat(r.eye));
    if (!pts.length) pts.push([0, 0]);
    const xs = pts.map((p) => p[0]),
      ys = pts.map((p) => p[1]);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2,
      cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    // Caixa com tamanho mínimo: caminhos curtos aparecem curtos.
    const half = Math.max(8, (Math.max(...xs) - Math.min(...xs)) / 2 + 1.5, ((Math.max(...ys) - Math.min(...ys)) / 2 + 1.5) * 0.8);
    return { flat, pts, half, box: [cx - half, cy - half * 1.25, half * 2, half * 2.5].join(" ") };
  }, [P]);
  const here = P ? Math.min(P.rings.length - 1, Math.max(0, Math.round(frame.s / P.step))) : 0;
  const dot = P ? map.flat(P.rings[here].eye) : null;
  const line = (pts: (readonly [number, number])[]) => pts.map((p) => p.join(",")).join(" ");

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
        <span className="lx-hint">Vai sozinho · arraste para olhar em volta · role para andar</span>
      </header>

      <div className="lx-stage" onWheelCapture={() => setPlaying(false)}>
        {shots.map((shot, i) => (
          <div key={shot.key} className="lx-shot" data-first={shot.key === 0} style={{ zIndex: i }}>
            <LumenLayer shot={shot} onReady={onReady} onFrame={onFrame} onFail={onFail} />
          </div>
        ))}
        {failed && <p className="lx-fail">Não foi possível iniciar a visualização 3D neste navegador.</p>}
        <div className="lx-labels" aria-hidden="true">
          {labels.map((l, i) => (
            <span key={l.name + i} className={[l.x > window.innerWidth * 0.6 && !l.sign ? "flip" : "", l.sign ? "sign" : ""].join(" ").trim() || undefined} style={{ left: l.sign ? `clamp(var(--half), ${l.x}px, calc(100% - var(--half)))` : l.x, top: l.y }}>
              {l.name}
              {l.sign && <small>{l.sign}</small>}
            </span>
          ))}
        </div>

        <article className="lx-card" aria-live="polite" data-open={reading}>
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
              <b>Observe</b> {station.observe}
            </p>
          )}
          {source && (
            <a href={source.url} target="_blank" rel="noreferrer">
              {source.organization} · {source.title} ↗
            </a>
          )}
        </article>

        <svg className="lx-map" viewBox={map.box} aria-label="Onde você está no caminho" style={{ strokeWidth: map.half * 0.055 }}>
          <polyline points={line(map.pts)} />
          <polyline className="lx-done" points={line(map.pts.slice(0, Math.floor(here / 6) + 1))} />
          {dot && <circle cx={dot[0]} cy={dot[1]} r={map.half * 0.07} />}
        </svg>

        <div className="lx-move">
          <button
            aria-label="Avançar"
            onClick={() => {
              setPlaying(false);
              engine?.step(0.6);
            }}
          >
            <ChevronUp />
          </button>
          <button
            aria-label="Recuar"
            onClick={() => {
              setPlaying(false);
              engine?.step(-0.6);
            }}
          >
            <ChevronDown />
          </button>
          <button aria-label="Olhar para a frente" onClick={() => engine?.center()}>
            <Crosshair />
          </button>
        </div>

        <div className="lx-foot">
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
          {done && (
            <button className="lx-again" onClick={() => setPlaying(true)}>
              <RotateCcw /> Recomeçar
            </button>
          )}
        </div>
      </div>

      <footer className="lx-bar">
        <button className="lx-play" aria-label={playing ? "Pausar" : "Percorrer"} onClick={() => setPlaying(!playing)}>
          {playing ? <Pause /> : <Play />}
        </button>
        <div className="lx-track">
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
              <button key={t.id} title={t.name} aria-label={"Ir para " + t.name} aria-current={t.now ? "step" : undefined} style={{ left: `${t.pct}%` }} onClick={t.go}>
                {t.label ? t.name : ""}
              </button>
            ))}
          </div>
        </div>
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
        <button aria-pressed={names} onClick={() => setNames(!names)}>
          <Tag /> Nomes
        </button>
      </footer>
      <p className="lx-note">Modelo feito com medidas de referência das fontes citadas. Não reproduz o exame de um paciente.</p>
    </div>
  );
}
