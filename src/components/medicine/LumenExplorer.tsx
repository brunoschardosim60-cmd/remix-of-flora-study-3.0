import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, ChevronDown, ChevronUp, Crosshair, Droplets, FastForward, Gauge, HeartPulse, Pause, Play, Tag, Utensils, Waves, Wind } from "lucide-react";
import { medicalSources } from "@/lib/medicineData";
import { cardiac, lumenHref, lumenRoutes, placeAt, prepareRoute, pumpOf, routeIds, travelOf, type RouteId } from "./lumenRoutes";
import { journeyHref, journeyIds, journeys, legRoute, type JourneyId, type JourneyNote } from "./lumenJourneys";
import { lumenScene, type LumenFrame } from "./lumenScene";
import { useStops } from "./useStops";
import "./lumen.css";

/** Fase do ciclo cardíaco para o rótulo do botão. */
function phaseName(beat: number) {
  if (beat < cardiac.atrial[1]) return "Sístole atrial";
  if (beat < cardiac.ventricular[1]) return "Sístole ventricular";
  return "Diástole";
}

type Engine = ReturnType<typeof lumenScene>;
/** Um trajeto na tela. Na troca, o novo entra por cima do anterior, que só sai depois. */
type Shot = { key: number; route: RouteId; start?: string | number | null; reverse: boolean };

const paces = [1, 2, 0.5];
const resting: LumenFrame = { s: 0, length: 1, stop: 1, breath: 0, beat: 0, swallow: 0, reverse: false, floor: 0, labels: [] };

function LumenLayer({ shot, onReady, onFrame, onFail }: { shot: Shot; onReady: (shot: Shot, engine: Engine) => void; onFrame: (key: number, frame: LumenFrame) => void; onFail: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let engine: Engine | undefined;
    try {
      engine = lumenScene(canvas.current!, lumenRoutes[shot.route], (frame) => onFrame(shot.key, frame), shot.start, { reverse: shot.reverse });
      onReady(shot, engine);
    } catch {
      onFail();
    }
    return () => engine?.dispose();
    // Cada camada vale por um trajeto só: outro trajeto é outra camada.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <canvas ref={canvas} aria-label={"Vista endoscópica: " + lumenRoutes[shot.route].title} />;
}

function Notes({ notes }: { notes: JourneyNote[] }) {
  return (
    <>
      {notes.map((t) => (
        <p key={t.text}>
          {t.text}{" "}
          {medicalSources[t.sourceId] && (
            <a href={medicalSources[t.sourceId].url} target="_blank" rel="noreferrer">
              Fonte ↗
            </a>
          )}
        </p>
      ))}
    </>
  );
}

/** Endoscopia virtual: percorre por dentro vias aéreas, coração, vias urinárias, biliares e o líquor, com a função ligada. */
export function LumenExplorer({
  route: id,
  start,
  reverse = false,
  journey,
  onRoute,
}: {
  route: RouteId;
  /** Trecho inicial, pelo id da região (por exemplo, "traqueia"), ou "regiao:fração". */
  start?: string | null;
  /** Percorre o trajeto do fim para o começo (a urina saindo do rim, o ar voltando). */
  reverse?: boolean;
  /** Etapa de uma viagem completa; `via` é o caminho escolhido onde há mais de um. */
  journey?: { id: JourneyId; leg: number; via?: string };
  onRoute: (id: RouteId, from?: string) => void;
}) {
  const navigate = useNavigate();
  const route = lumenRoutes[id];
  const pump = pumpOf(route);
  const trip = journey ? journeys[journey.id] : undefined;
  const legIndex = journey?.leg ?? 0;
  const leg = trip?.legs[legIndex];
  const nextLeg = trip?.legs[legIndex + 1];

  // Lugar exato onde o próximo trajeto começa, quando a troca acontece no meio do caminho.
  const landing = useRef<string | number>();
  const serial = useRef(0);
  const wanted = `${id}|${reverse}|${legIndex}`;
  const shown = useRef(wanted);
  const [shots, setShots] = useState<Shot[]>(() => [{ key: 0, route: id, start, reverse }]);
  const [live, setLive] = useState<{ key: number; engine: Engine }>();
  const [frame, setFrame] = useState<LumenFrame>({ ...resting, reverse });
  const [playing, setPlaying] = useState(!!journey);
  // Na viagem a deglutição já começa ligada.
  const startsOn = pump === "breath" || pump === "beat" || pump === "steady" || (pump === "swallow" && !!journey);
  const [working, setWorking] = useState(startsOn);
  const [slow, setSlow] = useState(true);
  const [names, setNames] = useState(true);
  const [pace, setPace] = useState(1);
  const [stops, setStops] = useStops();
  const [caption, setCaption] = useState<{ notes: JourneyNote[]; key: number }>();
  const [failed, setFailed] = useState(false);
  // No celular o cartão começa recolhido para não cobrir a cena; um toque abre o texto.
  const [reading, setReading] = useState(() => window.innerWidth >= 760);
  const [scrub, setScrub] = useState<number>();

  // Outro trajeto: entra uma camada nova por cima, e a antiga sai quando a passagem termina.
  useEffect(() => {
    if (shown.current === wanted) return;
    shown.current = wanted;
    const key = ++serial.current;
    setShots((all) => [...all.slice(-1), { key, route: id, start: landing.current ?? start, reverse }]);
    landing.current = undefined;
    setWorking(startsOn);
    setScrub(undefined);
    const timer = window.setTimeout(() => setShots((all) => all.filter((shot) => shot.key >= key)), 1300);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wanted]);
  const last = shots[shots.length - 1];
  const newest = last.key;
  const newestRef = useRef(newest);
  newestRef.current = newest;
  const onReady = useCallback((shot: Shot, engine: Engine) => {
    if (shot.key < newestRef.current) return;
    setLive({ key: shot.key, engine });
    // O texto já nasce no lugar certo, sem esperar o primeiro quadro da cena nova.
    const P = engine.prepared;
    const { from, floor } = travelOf(P, shot.start, shot.reverse);
    setFrame({ ...resting, s: from, length: P.length, stop: P.stop, floor, reverse: shot.reverse });
  }, []);
  const onFrame = useCallback((key: number, next: LumenFrame) => {
    if (key === newestRef.current) setFrame(next);
  }, []);
  const onFail = useCallback(() => setFailed(true), []);
  // No instante da troca a camada nova ainda não existe: a geometria antiga não serve ao trajeto novo.
  const engine = live?.key === newest && last.route === id && last.reverse === reverse ? live.engine : undefined;

  useEffect(() => engine?.work(working), [engine, working]);
  useEffect(() => engine?.slow(slow), [engine, slow]);
  useEffect(() => engine?.names(names), [engine, names]);
  useEffect(() => engine?.pace(pace), [engine, pace]);
  useEffect(() => engine?.play(playing), [engine, playing]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement | null)?.closest("input:not([type=checkbox]), select, textarea")) return;
      if (e.key === "ArrowUp" || e.key === "w") engine?.step(0.35);
      else if (e.key === "ArrowDown" || e.key === "s") engine?.step(-0.35);
      else if (e.key === " " && !(e.target as HTMLElement | null)?.closest("button, a, input")) {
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
  const positions = useMemo(() => (P ? route.stations.map((st) => P.sAt(...st.at)) : []), [P, route]);
  // O quadro só vale quando já é do trajeto na tela.
  const ready = !!P && frame.length === P.length && frame.reverse === reverse;
  const finalStation = route.stations.length - 1;
  const current = P ? Math.min(finalStation, positions.reduce((best, at, i) => (at <= frame.s + 0.8 ? i : best), 0)) : reverse ? finalStation : 0;
  const station = route.stations[current];
  const source = medicalSources[station.sourceId];
  const title = (reverse && station.back?.title) || station.title;
  const text = (reverse && station.back?.text) || station.text;
  const done = ready && (reverse ? frame.s <= frame.floor + 0.06 : frame.s >= frame.stop - 0.06);
  const nearEnd = ready && (reverse ? frame.s <= frame.floor + 0.4 : frame.s >= frame.stop - 0.35);

  const goLeg = useCallback((index: number, via = journey?.via) => navigate(journeyHref(journey!.id, index, via), { replace: true }), [journey, navigate]);

  // Fim do trajeto: na viagem, o caminho continua sozinho na próxima etapa.
  useEffect(() => {
    if (!playing || !done) return;
    if (nextLeg && leg && !stops) {
      setCaption({ notes: leg.then, key: legIndex });
      goLeg(legIndex + 1);
    } else setPlaying(false);
  }, [done, goLeg, leg, legIndex, nextLeg, playing, stops]);
  useEffect(() => {
    if (!caption) return;
    const timer = window.setTimeout(() => setCaption(undefined), 11000);
    return () => window.clearTimeout(timer);
  }, [caption]);
  // Com a caixinha marcada, a câmera para a cada explicação nova e espera.
  const explained = useRef("");
  const here = `${newest}:${current}`;
  useEffect(() => {
    if (!ready || explained.current === here) return;
    explained.current = here;
    if (stops && playing) {
      setPlaying(false);
      setReading(true);
    }
  }, [here, playing, ready, stops]);
  const keepStops = (on: boolean) => {
    setStops(on);
    if (!on) setPlaying(true);
  };

  /** Troca de caminho sem sair do lugar: nariz ou boca, brônquio direito ou esquerdo. */
  const switchTo = (next: RouteId) => {
    const place = P && placeAt(P, frame.s);
    const known = place && lumenRoutes[next].regions.some((r) => r.id === place.split(":")[0]);
    landing.current = known ? place : undefined;
    if (journey) goLeg(legIndex, next);
    else onRoute(next);
  };
  const choices = !ready || !P ? [] : (route.switches ?? []).filter((w) => !(w.forward && reverse) && frame.s >= (w.from ? P.sAt(...w.from) : 0) && frame.s <= P.sAt(...w.until));

  // A barra da viagem é uma só: cada etapa ocupa o tamanho do seu trecho.
  const tour = useMemo(() => {
    if (!trip) return undefined;
    let offset = 0;
    return trip.legs.map((l) => {
      const at = legRoute(l, journey?.via);
      const { from, to } = travelOf(prepareRoute(lumenRoutes[at], 0.2), l.from, l.reverse);
      const part = { route: at, reverse: !!l.reverse, from, to, offset, size: Math.abs(to - from) };
      offset += part.size;
      return part;
    });
  }, [trip, journey?.via]);
  const whole = tour ? tour[tour.length - 1].offset + tour[tour.length - 1].size : frame.stop;
  const part = tour?.[legIndex];
  const progress = part ? part.offset + Math.min(part.size, Math.max(0, reverse ? part.from - frame.s : frame.s - part.from)) : Math.min(frame.s, frame.stop);
  const locate = (value: number) => {
    const index = tour!.findIndex((t, i) => value <= t.offset + t.size || i === tour!.length - 1);
    const t = tour![index];
    return { index, s: t.reverse ? t.from - (value - t.offset) : t.from + (value - t.offset) };
  };
  const drag = (value: number) => {
    setPlaying(false);
    if (!tour) return engine?.seek(value);
    const to = locate(value);
    if (to.index === legIndex) engine?.seek(to.s);
    setScrub(value);
  };
  const drop = () => {
    if (scrub === undefined || !tour) return;
    const to = locate(scrub);
    if (to.index !== legIndex) {
      landing.current = to.s;
      goLeg(to.index);
    }
    setScrub(undefined);
  };

  // Regiões curtas ficam com o traço e o nome no toque; o rótulo só aparece se couber.
  const ticks = (() => {
    if (!P) return [];
    // Largura aproximada da trilha e do nome anterior, em porcentagem da trilha.
    const track = Math.max(200, window.innerWidth - 640);
    let free = -1;
    const marks = tour
      ? tour.map((t, i) => ({ name: lumenRoutes[t.route].short + (t.reverse ? " · volta" : ""), at: t.offset, go: () => goLeg(i), now: i === legIndex }))
      : route.regions
          .map((r) => ({ name: r.name, at: P.spans[r.id]?.[0] ?? 0 }))
          .filter((t) => t.at <= frame.stop)
          .map((t) => ({ ...t, go: () => engine?.seek(t.at + 0.15), now: false }));
    return marks.map((t) => {
      const pct = (t.at / whole) * 100;
      const label = pct >= free;
      if (label) free = pct + ((t.name.length * 6 + 14) / track) * 100;
      return { ...t, pct, label };
    });
  })();
  // Afasta nomes que cairiam um sobre o outro.
  const labels = (() => {
    const placed: LumenFrame["labels"] = [];
    for (const l of [...frame.labels].sort((a, b) => a.y - b.y)) {
      let y = l.y;
      for (const p of placed) {
        const room = p.sign || l.sign ? 46 : 22;
        if (Math.abs(p.x - l.x) < 150 && Math.abs(p.y - y) < room) y = p.y + room;
      }
      placed.push({ ...l, y });
    }
    return placed;
  })();
  const map = useMemo(() => {
    const pick = (p: { x: number; y: number; z: number }) => (route.view === "sagittal" ? [p.z, -p.y] : [p.x, -p.y]);
    const pts = (P?.rings ?? []).filter((_, i) => i % 6 === 0).map((r) => pick(r.eye));
    if (!pts.length) pts.push([0, 0]);
    const xs = pts.map((p) => p[0]),
      ys = pts.map((p) => p[1]);
    // Caixa com tamanho mínimo: trajetos curtos aparecem curtos, e o traço mantém a espessura.
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2,
      cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    const half = Math.max(8, (Math.max(...xs) - Math.min(...xs)) / 2 + 1.5, ((Math.max(...ys) - Math.min(...ys)) / 2 + 1.5) * 0.8);
    return { pick, pts, box: [cx - half, cy - half * 1.25, cx + half, cy + half * 1.25] };
  }, [P, route]);
  const spot = P ? P.rings[Math.min(P.rings.length - 1, Math.max(0, Math.round(frame.s / P.step)))].eye : null;
  const dot = spot ? map.pick(spot) : null;

  const listed = route.listed ?? id;
  const waiting = stops && !playing && ready && !nearEnd;

  return (
    <div className="lx">
      <header className="lx-top">
        <button className="lx-back" onClick={() => navigate("/medicina/anatomia/3d")}>
          <ArrowLeft /> Atlas
        </button>
        <div className="lx-brand">
          Flora <em>Por dentro</em>
        </div>
        <select
          aria-label="Trajeto"
          value={journey ? "viagem:" + journey.id : listed}
          onChange={(e) => {
            const v = e.target.value;
            if (v.startsWith("viagem:")) navigate(journeyHref(v.slice(7) as JourneyId));
            else if (journey) navigate(lumenHref(v as RouteId));
            else onRoute(v as RouteId);
          }}
        >
          <optgroup label="Viagens completas">
            {journeyIds.map((j) => (
              <option key={j} value={"viagem:" + j}>
                {journeys[j].short}
              </option>
            ))}
          </optgroup>
          <optgroup label="Trajetos">
            {routeIds
              .filter((r) => (lumenRoutes[r].listed ?? r) === r)
              .map((r) => (
                <option key={r} value={r}>
                  {lumenRoutes[r].short}
                </option>
              ))}
          </optgroup>
        </select>
        <span className="lx-hint">Arraste para olhar em volta · role ou use ↑ ↓ para avançar</span>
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
          <small>{route.regions.find((r) => P && frame.s >= (P.spans[r.id]?.[0] ?? 0) && frame.s < (P.spans[r.id]?.[1] ?? 0))?.name ?? route.short}</small>
          <h2>
            <button aria-expanded={reading} onClick={() => setReading(!reading)}>
              {title}
              <ChevronDown />
            </button>
          </h2>
          <p>{text}</p>
          {/* O "observe" descreve a cena no sentido original do trajeto; na volta ele sai. */}
          {!reverse && (
            <p className="lx-observe">
              <b>Observe</b> {station.observe}
            </p>
          )}
          {source && (
            <a href={source.url} target="_blank" rel="noreferrer">
              {source.organization} · {source.title} ↗
            </a>
          )}
          {waiting && (
            <button className="lx-go" onClick={() => setPlaying(true)}>
              Continuar <ArrowRight />
            </button>
          )}
        </article>

        <svg className="lx-map" viewBox={`${map.box[0]} ${map.box[1]} ${map.box[2] - map.box[0]} ${map.box[3] - map.box[1]}`} aria-label="Posição no trajeto">
          <polyline points={map.pts.map((p) => p.join(",")).join(" ")} />
          {dot && <circle cx={dot[0]} cy={dot[1]} r={0.7} />}
          <text x={map.box[0] + 0.4} y={map.box[3] - 0.5}>
            {route.view === "sagittal" ? "vista lateral" : "vista frontal"}
          </text>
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
          {caption && !(nearEnd && !playing) && (
            <div className="lx-caption" role="status" key={caption.key}>
              <Notes notes={caption.notes} />
            </div>
          )}
          {!nearEnd &&
            choices.map((w) => (
              <div className="lx-switch" role="group" aria-label={w.label} key={w.label}>
                <span>{w.label}</span>
                {w.options.map((o) => (
                  <button key={o.route} aria-pressed={o.route === id} onClick={() => o.route !== id && switchTo(o.route)}>
                    {o.label}
                  </button>
                ))}
              </div>
            ))}
          {nearEnd && !playing && trip && leg && (
            <div className="lx-next lx-trip">
              {!nextLeg && <b>Fim da viagem</b>}
              <Notes notes={leg.then} />
              {nextLeg ? (
                <button
                  className="lx-exit"
                  onClick={() => {
                    goLeg(legIndex + 1);
                    setPlaying(true);
                  }}
                >
                  Continuar
                </button>
              ) : (
                <button
                  className="lx-exit"
                  onClick={() => {
                    goLeg(0);
                    setPlaying(true);
                  }}
                >
                  Recomeçar a viagem
                </button>
              )}
              {(leg.variants?.length ?? 0) === 1 && (
                <button
                  onClick={() => {
                    landing.current = undefined;
                    goLeg(legIndex, id === leg.route ? leg.variants![0] : undefined);
                    setPlaying(true);
                  }}
                >
                  Ver também: {lumenRoutes[id === leg.route ? leg.variants![0] : leg.route].short}
                </button>
              )}
            </div>
          )}
          {nearEnd && !playing && !trip && (route.next || route.exits) && (
            <div className="lx-next">
              <b>{route.branches || route.mode === "air" ? "Escolha o caminho" : "Fim do trajeto"}</b>
              {route.next?.map((n) => (
                <button key={n.route} onClick={() => onRoute(n.route, n.from)}>
                  {n.label}
                </button>
              ))}
              {route.exits?.map((x) => (
                <button key={x.href} className="lx-exit" onClick={() => navigate(x.href)}>
                  {x.label}
                </button>
              ))}
            </div>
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
            aria-label={trip ? "Posição na viagem" : "Posição no trajeto"}
            min={0}
            max={whole}
            step={0.01}
            value={scrub ?? progress}
            onChange={(e) => drag(Number(e.target.value))}
            onPointerUp={drop}
            onKeyUp={drop}
            onBlur={drop}
          />
          <div className="lx-ticks">
            {ticks.map((t, i) => (
              <button key={t.name + i} title={t.name} aria-label={"Ir para " + t.name} aria-current={t.now ? "step" : undefined} style={{ left: `${t.pct}%` }} onClick={t.go}>
                {t.label ? t.name : ""}
              </button>
            ))}
          </div>
        </div>
        {route.magnified ? (
          <span className="lx-cm" title="As medidas deste trajeto não estão em escala">
            {route.scaleNote ?? "fora de escala"}
          </span>
        ) : (
          <span className="lx-cm">{frame.s.toFixed(1)} cm</span>
        )}
        <label className="lx-stops" title="Desmarcado: vai direto, com as explicações passando. Marcado: para em cada uma até você continuar.">
          <input type="checkbox" checked={stops} onChange={(e) => keepStops(e.target.checked)} />
          Parar nas explicações
        </label>
        <button aria-label={`Velocidade da viagem: ${pace}×`} title="Velocidade da viagem" onClick={() => setPace(paces[(paces.indexOf(pace) + 1) % paces.length])}>
          <FastForward /> {String(pace).replace(".", ",")}×
        </button>
        <button aria-pressed={working} onClick={() => setWorking(!working)}>
          {pump === "breath" ? <Wind /> : pump === "beat" ? <HeartPulse /> : pump === "meal" || pump === "swallow" ? <Utensils /> : pump === "steady" ? <Waves /> : <Droplets />}
          {pump === "breath"
            ? working
              ? frame.breath > 0.5
                ? "Inspiração"
                : "Expiração"
              : "Respirar"
            : pump === "beat"
              ? working
                ? phaseName(frame.beat)
                : "Parado"
              : pump === "meal"
                ? working
                  ? "Refeição"
                  : "Jejum"
                : pump === "swallow"
                  ? working
                    ? frame.swallow > 0.3
                      ? "Engolindo · respiração pausada"
                      : "Entre deglutições"
                    : "Engolir"
                : pump === "steady"
                  ? working
                    ? route.regions.some((r) => r.features?.some((f) => f.kind === "peristalsis"))
                      ? "Peristaltismo"
                      : route.mode === "chyme" || route.mode === "feces"
                        ? "Motilidade"
                        : "Fluxo"
                    : "Parado"
                  : working
                    ? "Micção"
                    : "Repouso"}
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
      <p className="lx-note">Modelo procedural feito com medidas de referência das fontes citadas. Não reproduz o exame de um paciente.</p>
    </div>
  );
}
