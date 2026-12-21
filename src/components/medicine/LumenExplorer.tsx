import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, ChevronDown, ChevronUp, Crosshair, Droplets, Gauge, HeartPulse, Pause, Play, Tag, Utensils, Waves, Wind } from "lucide-react";
import { medicalSources } from "@/lib/medicineData";
import { cardiac, lumenHref, lumenRoutes, pumpOf, routeIds, type RouteId } from "./lumenRoutes";
import { journeyHref, journeyIds, journeys, type JourneyId } from "./lumenJourneys";
import { lumenScene, type LumenFrame } from "./lumenScene";
import "./lumen.css";

/** Fase do ciclo cardíaco para o rótulo do botão. */
function phaseName(beat: number) {
  if (beat < cardiac.atrial[1]) return "Sístole atrial";
  if (beat < cardiac.ventricular[1]) return "Sístole ventricular";
  return "Diástole";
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
  /** Etapa de uma viagem completa. */
  journey?: { id: JourneyId; leg: number; alt: boolean };
  onRoute: (id: RouteId, from?: string) => void;
}) {
  const navigate = useNavigate();
  const route = lumenRoutes[id];
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<ReturnType<typeof lumenScene> | null>(null);
  const [frame, setFrame] = useState<LumenFrame>({ s: 0, length: 1, stop: 1, breath: 0, beat: 0, swallow: 0, reverse, floor: 0, labels: [] });
  const [playing, setPlaying] = useState(false);
  const pump = pumpOf(route);
  // Na viagem a deglutição já começa ligada.
  const startsOn = pump === "breath" || pump === "beat" || pump === "steady" || (pump === "swallow" && !!journey);
  const [working, setWorking] = useState(startsOn);
  const [slow, setSlow] = useState(true);
  const [names, setNames] = useState(true);
  const [failed, setFailed] = useState(false);
  // No celular o cartão começa recolhido para não cobrir a cena; um toque abre o texto.
  const [reading, setReading] = useState(() => window.innerWidth >= 760);

  useEffect(() => {
    // Na viagem cada etapa já começa andando.
    setPlaying(!!journey);
    setWorking(startsOn);
    try {
      engine.current = lumenScene(canvas.current!, route, setFrame, start, { reverse });
    } catch {
      setFailed(true);
    }
    return () => {
      engine.current?.dispose();
      engine.current = null;
    };
    // O trecho inicial só vale na abertura do trajeto.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route]);
  useEffect(() => engine.current?.work(working), [working, route]);
  useEffect(() => engine.current?.slow(slow), [slow, route]);
  useEffect(() => engine.current?.names(names), [names]);
  useEffect(() => engine.current?.play(playing), [playing]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement | null)?.closest("input, select, textarea")) return;
      if (e.key === "ArrowUp" || e.key === "w") engine.current?.step(0.35);
      else if (e.key === "ArrowDown" || e.key === "s") engine.current?.step(-0.35);
      else if (e.key === " ") setPlaying((p) => !p);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  useEffect(() => {
    if (playing && (reverse ? frame.s <= frame.floor + 0.05 : frame.s >= frame.stop - 0.05)) setPlaying(false);
  }, [frame, playing, reverse]);

  const P = engine.current?.prepared;
  const positions = useMemo(
    () => (P ? route.stations.map((st) => P.sAt(...st.at)) : []),
    [P, route],
  );
  const current = positions.reduce((best, at, i) => (at <= frame.s + 0.8 ? i : best), 0);
  const station = route.stations[current];
  const source = medicalSources[station.sourceId];
  const atEnd = reverse ? frame.s <= frame.floor + 0.4 : frame.s >= frame.stop - 0.35;
  const trip = journey ? journeys[journey.id] : undefined;
  const leg = trip && journey ? trip.legs[journey.leg] : undefined;
  const nextLeg = trip && journey ? trip.legs[journey.leg + 1] : undefined;
  const goLeg = (index: number, alt = false) => navigate(journeyHref(journey!.id, index, alt), { replace: true });
  // Regiões curtas ficam com o traço e o nome no toque; o rótulo só aparece se couber.
  const ticks = (() => {
    if (!P) return [];
    // Largura aproximada da trilha e do nome anterior, em porcentagem da trilha.
    const track = Math.max(200, window.innerWidth - 400);
    let free = -1;
    return route.regions
      .map((r) => ({ name: r.name, at: P.spans[r.id]?.[0] ?? 0 }))
      .filter((t) => t.at <= frame.stop)
      .map((t) => {
        const pct = (t.at / frame.stop) * 100;
        const label = pct >= free;
        if (label) free = pct + ((t.name.length * 6 + 14) / track) * 100;
        return { ...t, pct, label };
      });
  })();
  // Afasta nomes que cairiam um sobre o outro.
  const labels = (() => {
    const placed: { name: string; x: number; y: number }[] = [];
    for (const l of [...frame.labels].sort((a, b) => a.y - b.y)) {
      let y = l.y;
      for (const p of placed) if (Math.abs(p.x - l.x) < 150 && Math.abs(p.y - y) < 22) y = p.y + 22;
      placed.push({ ...l, y });
    }
    return placed;
  })();
  const map = useMemo(() => {
    const pick = (p: [number, number, number]) => (route.view === "sagittal" ? [p[2], -p[1]] : [p[0], -p[1]]);
    const pts = route.knots.map((k) => pick(k.p));
    const xs = pts.map((p) => p[0]),
      ys = pts.map((p) => p[1]);
    // Caixa com tamanho mínimo: trajetos curtos aparecem curtos, e o traço mantém a espessura.
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2,
      cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    const half = Math.max(8, (Math.max(...xs) - Math.min(...xs)) / 2 + 1.5, ((Math.max(...ys) - Math.min(...ys)) / 2 + 1.5) * 0.8);
    const box = [cx - half, cy - half * 1.25, cx + half, cy + half * 1.25];
    return { pick, pts, box };
  }, [route]);
  const here = P ? P.rings[Math.min(P.rings.length - 1, Math.round(frame.s / P.step))].c : null;
  const dot = here ? map.pick([here.x, here.y, here.z]) : null;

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
          value={journey ? "viagem:" + journey.id : id}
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
            {routeIds.map((r) => (
              <option key={r} value={r}>
                {lumenRoutes[r].short}
              </option>
            ))}
          </optgroup>
        </select>
        <span className="lx-hint">Arraste para olhar em volta · role ou use ↑ ↓ para avançar</span>
      </header>

      <div className="lx-stage">
        {trip && journey && (
          <nav className="lx-steps" aria-label={trip.title}>
            <b>{trip.short}</b>
            {trip.legs.map((l, i) => (
              <button key={i} aria-current={i === journey.leg ? "step" : undefined} data-done={i < journey.leg} onClick={() => goLeg(i)}>
                {i + 1}. {lumenRoutes[i === journey.leg && journey.alt && l.alt ? l.alt : l.route].short}
                {l.reverse ? " ↩" : ""}
              </button>
            ))}
          </nav>
        )}
        <canvas ref={canvas} aria-label={"Vista endoscópica: " + route.title} />
        {failed && <p className="lx-fail">Não foi possível iniciar a visualização 3D neste navegador.</p>}
        <div className="lx-labels" aria-hidden="true">
          {labels.map((l) => (
            <span key={l.name} className={l.x > window.innerWidth * 0.6 ? "flip" : undefined} style={{ left: l.x, top: l.y }}>
              {l.name}
            </span>
          ))}
        </div>

        <article className="lx-card" aria-live="polite" data-open={reading}>
          <small>
            {route.regions.find((r) => P && frame.s >= (P.spans[r.id]?.[0] ?? 0) && frame.s < (P.spans[r.id]?.[1] ?? 0))?.name ??
              route.short}
          </small>
          <h2>
            <button aria-expanded={reading} onClick={() => setReading(!reading)}>
              {reverse && station.back?.title ? station.back.title : station.title}
              <ChevronDown />
            </button>
          </h2>
          <p>{reverse && station.back?.text ? station.back.text : station.text}</p>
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
        </article>

        <svg className="lx-map" viewBox={`${map.box[0]} ${map.box[1]} ${map.box[2] - map.box[0]} ${map.box[3] - map.box[1]}`} aria-label="Posição no trajeto">
          <polyline points={map.pts.map((p) => p.join(",")).join(" ")} />
          {dot && <circle cx={dot[0]} cy={dot[1]} r={0.7} />}
          <text x={map.box[0] + 0.4} y={map.box[3] - 0.5}>
            {route.view === "sagittal" ? "vista lateral" : "vista frontal"}
          </text>
        </svg>

        <div className="lx-move">
          <button aria-label="Avançar" onClick={() => engine.current?.step(0.6)}>
            <ChevronUp />
          </button>
          <button aria-label="Recuar" onClick={() => engine.current?.step(-0.6)}>
            <ChevronDown />
          </button>
          <button aria-label="Olhar para a frente" onClick={() => engine.current?.center()}>
            <Crosshair />
          </button>
        </div>

        {atEnd && trip && journey && leg && (
          <div className="lx-next lx-trip">
            <b>{nextLeg ? `Etapa ${journey.leg + 1} de ${trip.legs.length}` : "Fim da viagem"}</b>
            {leg.then.map((t) => (
              <p key={t.text}>
                {t.text}{" "}
                {medicalSources[t.sourceId] && (
                  <a href={medicalSources[t.sourceId].url} target="_blank" rel="noreferrer">
                    Fonte ↗
                  </a>
                )}
              </p>
            ))}
            {nextLeg ? (
              <>
                <button className="lx-exit" onClick={() => goLeg(journey.leg + 1)}>
                  Continuar: {lumenRoutes[nextLeg.route].short}
                  {nextLeg.reverse ? " (voltando)" : ""}
                </button>
                {nextLeg.alt && <button onClick={() => goLeg(journey.leg + 1, true)}>Ou: {lumenRoutes[nextLeg.alt].short}</button>}
              </>
            ) : (
              <button className="lx-exit" onClick={() => goLeg(0)}>
                Recomeçar a viagem
              </button>
            )}
            <button onClick={() => navigate(lumenHref(id))}>
              Sair da viagem
            </button>
          </div>
        )}
        {atEnd && !trip && (route.next || route.exits) && (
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

      <footer className="lx-bar">
        <button className="lx-play" aria-label={playing ? "Pausar" : "Percorrer"} onClick={() => setPlaying(!playing)}>
          {playing ? <Pause /> : <Play />}
        </button>
        <div className="lx-track">
          <input
            type="range"
            aria-label="Posição no trajeto"
            min={0}
            max={frame.stop}
            step={0.01}
            value={Math.min(frame.s, frame.stop)}
            onChange={(e) => {
              setPlaying(false);
              engine.current?.seek(Number(e.target.value));
            }}
          />
          <div className="lx-ticks">
            {ticks.map((t) => (
              <button
                key={t.name}
                title={t.name}
                aria-label={"Ir para " + t.name}
                style={{ left: `${t.pct}%` }}
                onClick={() => engine.current?.seek(t.at + 0.15)}
              >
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
      <p className="lx-note">
        Modelo procedural feito com medidas de referência das fontes citadas. Não reproduz o exame de um paciente.
      </p>
    </div>
  );
}
