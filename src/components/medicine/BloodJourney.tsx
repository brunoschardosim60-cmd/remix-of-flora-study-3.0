import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ArrowLeft, ChevronLeft, ChevronRight, Pause, Play, RotateCcw, Focus, Plus, Minus } from "lucide-react";
import { destinations, lessons, stops, type Destination, type Lesson } from "./journeyData";
import { journeyScene } from "./journeyScene";
// Base visual das telas de processo (cabeçalho, cena, linha do tempo e guia).
import "./systemsExplorer.css";
import "./livingViewport.css";
import "./bloodJourney.css";

export function BloodJourney() {
  const [params, change] = useSearchParams();
  const start = params.get("destino") ?? "left",
    initial = params.get("processo") ?? "translation";
  const [dest, setDest] = useState<Destination>(
    Object.prototype.hasOwnProperty.call(destinations, start) ? (start as Destination) : "left",
  );
  const [lesson, setLesson] = useState<Lesson>(
    Object.prototype.hasOwnProperty.call(lessons, initial) ? (initial as Lesson) : "translation",
  );
  const [position, move] = useState(() => Math.max(0, Math.min(9, Number(params.get("etapa")) || 0)));
  const [phase, seek] = useState(0.06),
    [speed, pace] = useState(1),
    [travel, go] = useState(false);
  const [active, run] = useState(() => !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [names, show] = useState(true),
    [status, report] = useState("Preparando a circulação…");
  const [pick, inspect] = useState<{ title?: string; detail?: string }>();
  const [angle, turn] = useState(0),
    [tilt, lift] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null),
    pin = useRef<HTMLSpanElement>(null),
    map = useRef<HTMLCanvasElement>(null),
    engine = useRef<ReturnType<typeof journeyScene>>();
  const pointers = useRef(new Map<number, { x: number; y: number }>()),
    dragged = useRef(false);
  const route = stops(dest, lesson),
    step = position >= 8.6 ? 9 : position >= 7.5 ? 8 : position >= 6.87 ? 7 : Math.floor(position);
  const micro = step === 9,
    segment = Math.min(3, Math.floor(phase * 4)),
    study = lessons[lesson];
  function reset() {
    turn(0);
    lift(0);
    inspect(undefined);
  }
  function jump(n: number) {
    go(false);
    move(Math.max(0, Math.min(9, n)));
    reset();
    seek(0.025);
  }
  function zoom(n: number) {
    go(false);
    inspect(undefined);
    move((p) => Math.max(0, Math.min(9, p + n)));
  }
  useEffect(() => {
    try {
      engine.current = journeyScene(canvas.current!, pin.current!, map.current!, report);
    } catch {
      report("WebGL indisponível. Recarregue a página.");
    }
    const el = canvas.current!;
    function wheel(e: WheelEvent) {
      e.preventDefault();
      zoom(-Math.sign(e.deltaY) * Math.min(0.22, Math.abs(e.deltaY) * 0.002));
    }
    el.addEventListener("wheel", wheel, { passive: false });
    return () => {
      el.removeEventListener("wheel", wheel);
      engine.current?.dispose();
    };
  }, []);
  useEffect(
    () => engine.current?.update({ dest, lesson, position, phase, angle, tilt }),
    [dest, lesson, position, phase, angle, tilt],
  );
  useEffect(() => {
    if (status || (!active && !travel)) return;
    let last = performance.now();
    const id = setInterval(() => {
      const now = performance.now(),
        dt = Math.min(0.15, (now - last) / 1000) * speed;
      last = now;
      if (active) seek((t) => (t + dt / (micro ? 10 : 5)) % 1);
      if (travel) move((p) => Math.min(9, p + dt / 4.5));
    }, 40);
    return () => clearInterval(id);
  }, [travel, active, status, speed, micro]);
  useEffect(() => {
    if (position >= 9 && travel) {
      go(false);
      seek(0);
    }
  }, [position, travel]);
  function distance() {
    const [a, b] = Array.from(pointers.current.values());
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  }
  const caption =
    step === 0
      ? "Veia cava inferior"
      : step < 7
        ? "Hemácia"
        : step === 7
          ? route[7][0]
          : step === 8
            ? "Ribossomos"
            : lesson === "translation"
              ? ["Sítio A", "Cadeia", "Sítio P", "Sítio E"][segment]
              : lesson === "bacteria"
                ? ["Bacilo", "Fagossomo", "Fagolisossomo", "Digestão"][segment]
                : segment === 1
                  ? "Anticorpo"
                  : "Vírus";
  return (
    <div className="sx-explorer bj">
      <header>
        <button onClick={() => change({ sistema: "heart" })}>
          <ArrowLeft />
          Circulação
        </button>
        <h1>
          Viagem <em>pelo sangue</em>
        </h1>
        <nav>
          <label>
            Destino{" "}
            <select
              aria-label="Órgão de destino"
              value={dest}
              onChange={(e) => {
                setDest(e.target.value as Destination);
                jump(0);
              }}
            >
              {Object.entries(destinations).map(([k, v]) => (
                <option value={k} key={k}>
                  {v[0]}
                </option>
              ))}
            </select>
          </label>
          <button
            onClick={() =>
              change({
                lab:
                  step < 8
                    ? "blood"
                    : step === 8
                      ? "cell"
                      : lesson === "bacteria"
                        ? "bacillus"
                        : lesson === "virus"
                          ? "virus"
                          : "ribosome",
              })
            }
          >
            Estudar peça
          </button>
        </nav>
      </header>
      <main>
        <section className="lv-panel">
          <b>Trajeto da hemácia</b>
          <div className="bj-stops">
            {route.map(([name], i) => (
              <button key={i} aria-pressed={step === i} onClick={() => jump(i)}>
                <span>{String(i + 1).padStart(2, "0")}</span>
                {name}
              </button>
            ))}
          </div>
          <small>
            A câmera percorre o interior de um vaso reconstruído entre referências anatômicas. A espessura, a
            velocidade e as mudanças de escala são ilustrativas.
          </small>
        </section>
        <section className="sx-main">
          <div className="sx-caption">
            <b>
              {step === 0
                ? "Mapa corporal"
                : step < 7
                  ? position < 3.55
                    ? "Sangue menos oxigenado"
                    : "Sangue mais oxigenado"
                  : step === 7
                    ? "Órgão de destino"
                    : step === 8
                      ? "Escala celular"
                      : "Processo ampliado"}
            </b>
            <h2>{route[step][0]}</h2>
            <div className="lv-tabs">
              {Object.entries(lessons).map(([id, l]) => (
                <button
                  key={id}
                  aria-pressed={micro && id === lesson}
                  onClick={() => {
                    setLesson(id as Lesson);
                    jump(9);
                    run(true);
                  }}
                >
                  {l.title}
                </button>
              ))}
            </div>
          </div>
          <div className="sx-space">
            <button
              className="bj-map"
              hidden={position < 0.99 || !!status}
              onClick={() => jump(0)}
              aria-label="Localizar no corpo e voltar ao início"
            >
              <canvas width={188} height={240} ref={map} />
            </button>
            <canvas
              aria-label="Percurso tridimensional do sangue"
              ref={canvas}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                dragged.current = pointers.current.size > 0;
                pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
              }}
              onPointerMove={(e) => {
                const m = pointers.current,
                  old = m.get(e.pointerId);
                if (!old) return;
                const before = distance(),
                  dx = e.clientX - old.x,
                  dy = e.clientY - old.y;
                if (!dragged.current && Math.hypot(dx, dy) < 3) return;
                dragged.current = true;
                m.set(e.pointerId, { x: e.clientX, y: e.clientY });
                if (m.size === 2) {
                  zoom((distance() - before) * 0.012);
                  return;
                }
                turn((a) => a - dx * 0.009);
                lift((a) => Math.max(-1.3, Math.min(1.3, a + dy * 0.009)));
              }}
              onPointerCancel={(e) => pointers.current.delete(e.pointerId)}
              onPointerUp={(e) => {
                pointers.current.delete(e.pointerId);
                if (!dragged.current && step >= 8) {
                  const p = engine.current?.pick(e.clientX, e.clientY);
                  inspect(p);
                  if (p?.title) {
                    run(false);
                    go(false);
                  }
                }
              }}
            />
            <span ref={pin} className="bj-pin" hidden={!names || !!status}>
              {caption}
            </span>
            {status && <span className="sx-name">{status}</span>}
            <div className="lv-zoom">
              <button aria-label="Aproximar" onClick={() => zoom(0.25)}>
                <Plus />
              </button>
              <button aria-label="Afastar" onClick={() => zoom(-0.25)}>
                <Minus />
              </button>
              <button aria-label="Centralizar" onClick={reset}>
                <Focus />
              </button>
            </div>
            <div className="bj-actions">
              <button aria-pressed={names} onClick={() => show(!names)}>
                {names ? "Ocultar nomes" : "Mostrar nomes"}
              </button>
              <button
                onClick={() => {
                  if (active) go(false);
                  run(!active);
                }}
              >
                {active ? "Pausar animação" : "Animar"}
              </button>
            </div>
          </div>
          <div className="sx-controls">
            <div className="sx-transport">
              <button
                aria-label="Etapa anterior"
                disabled={position === 0}
                onClick={() => jump(Math.ceil(position) - 1)}
              >
                <ChevronLeft />
              </button>
              <button
                className="sx-play"
                aria-label={travel ? "Pausar viagem" : "Iniciar viagem"}
                onClick={() => {
                  if (position >= 9) jump(0);
                  go(!travel);
                  run(true);
                  reset();
                }}
              >
                {travel ? <Pause /> : <Play />}
              </button>
              <button
                aria-label="Próxima etapa"
                disabled={position === 9}
                onClick={() => jump(Math.floor(position) + 1)}
              >
                <ChevronRight />
              </button>
              <input
                aria-label="Percurso e zoom"
                type="range"
                min={0}
                max={9}
                step={0.01}
                value={position}
                onChange={(e) => jump(+e.target.value)}
              />
              <select aria-label="Velocidade" value={speed} onChange={(e) => pace(+e.target.value)}>
                {[0.5, 1, 2].map((n) => (
                  <option key={n} value={n}>
                    {n}×
                  </option>
                ))}
              </select>
            </div>
            <div className="bj-caption">
              <span>Role ou faça pinça para avançar</span>
              <span>{step + 1} / 10</span>
            </div>
          </div>
        </section>
        <section className="sx-guide">
          <b>{micro ? "Em movimento" : "Observe o percurso"}</b>
          <article aria-live="polite">
            <h3>{micro ? study.parts[segment] : route[step][0]}</h3>
            <p>{micro ? study.text[segment] : route[step][1]}</p>
          </article>
          {micro ? (
            <>
              {study.parts.map((part, i) => (
                <button
                  className="sx-step"
                  key={part}
                  aria-pressed={i === segment}
                  onClick={() => {
                    go(false);
                    run(false);
                    seek((i + 0.55) / 4);
                    inspect(undefined);
                  }}
                >
                  <span>0{i + 1}</span>
                  {part}
                </button>
              ))}
              <input
                type="range"
                min={0}
                max={0.999}
                step={0.001}
                aria-label="Tempo do processo"
                value={phase}
                onChange={(e) => {
                  go(false);
                  run(false);
                  seek(+e.target.value);
                  inspect(undefined);
                }}
              />
            </>
          ) : (
            <button className="sx-step" onClick={() => jump(step + 1)}>
              {step === 0 ? "Entrar na veia" : step === 7 ? "Ampliar até a célula" : "Avançar"} <ChevronRight />
            </button>
          )}
          {step >= 8 && (
            <div className="bj-info">
              <strong>{pick?.title || "Identifique as partes"}</strong>
              <p>{pick?.detail || "Toque na estrutura para pausar e identificar. Arraste para girar."}</p>
            </div>
          )}
          <button onClick={() => jump(0)}>
            <RotateCcw />
            Voltar ao corpo
          </button>
          <a
            href={
              micro
                ? study.url
                : "https://openstax.org/books/anatomy-and-physiology/pages/20-5-circulatory-pathways"
            }
            target="_blank"
            rel="noreferrer"
          >
            Referência · OpenStax ↗
          </a>
        </section>
      </main>
      <footer>
        <span>Flora · Circulação e microscopia</span>
        <a href="/medicine/models/ATTRIBUTION.md" target="_blank" rel="noreferrer">
          Z-Anatomy e Vayu ↗
        </a>
        <a href="/medicine/models/FLORA-HRA.md" target="_blank" rel="noreferrer">
          Human Reference Atlas ↗
        </a>
      </footer>
    </div>
  );
}
