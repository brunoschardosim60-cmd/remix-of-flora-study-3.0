import { useEffect, useMemo, useRef, useState } from "react";
import { signalSample, matchCycles } from "./signals";
import "./immersive.css";
type RecordResult = (e: { id: string; label: string; correct: boolean }) => void;
const names = ["Bulhas cardíacas", "Pulso", "Respiração"];
export function SignalLab({ record,initialMode=0,initialRound=0 }: { record?: RecordResult;initialMode?:number;initialRound?:number }) {
  const [mode, M] = useState(initialMode),
    [round, R] = useState(initialRound);
  return (
    <section className="flora-scope" id="signal-lab">
      <div className="scope-tag">Semiologia · Monitor de treino / 10 s</div>
      <h2>Reconheça o ciclo</h2>
      <div className="scope-row">
        {names.map((n, i) => (
          <button
            key={n}
            aria-pressed={i === mode}
            onClick={() => {
              M(i);
              R(0);
            }}
          >
            {n}
          </button>
        ))}
      </div>
      <Trace key={mode + "-" + round} {...{ mode, round, record }} next={() => R(round + 1)} />
      <p>
        Simulação sintética. Extrapolar 10 s é um exercício matemático. Para um pulso irregular, conte um
        minuto completo.{" "}
        <a target="_blank" rel="noreferrer" href="https://www.ncbi.nlm.nih.gov/sites/books/NBK599391/">
          Técnica de avaliação ↗
        </a>{" "}
        ·{" "}
        <a
          target="_blank"
          rel="noreferrer"
          href="https://www.ncbi.nlm.nih.gov/sites/books/NBK333/?report=reader"
        >
          Bulhas ↗
        </a>
      </p>
    </section>
  );
}
function Trace({
  mode,
  round,
  next,
  record,
}: {
  mode: number;
  round: number;
  next: () => void;
  record?: RecordResult;
}) {
  const { count, irregular, targets, tolerance, gap, wave } = useMemo(
    () => signalSample(mode, round),
    [mode, round],
  );
  const line = useMemo(
    () =>
      Array.from({ length: 6000 }, (_, i) => i / 6 + "," + (155 - wave(i / 600) * (mode ? 116 : 92))).join(
        " ",
      ),
    [wave, mode],
  );
  const [marks, A] = useState<number[]>([]),
    [rhythm, B] = useState<boolean>(),
    [done, D] = useState(false),
    [playing, P] = useState(false),
    [slow, S] = useState(false),
    [mute, U] = useState(false);
  const [blind, hide] = useState(false);
  const time = useRef(0),
    cursor = useRef<HTMLDivElement>(null),
    audio = useRef<AudioContext>(),
    stop = useRef(() => {});
  useEffect(
    () => () => {
      stop.current();
      void audio.current?.close();
    },
    [],
  );
  function seek(t: number) {
    time.current = t;
    if (cursor.current) cursor.current.style.left = t * 10 + "%";
  }
  function play() {
    if (playing) {
      stop.current();
      P(false);
      return;
    }
    if (time.current >= 10) seek(0);
    const offset = time.current,
      speed = slow ? 0.5 : 1;
    let src: AudioBufferSourceNode | undefined;
    if (!mode)
      try {
        const ctx = (audio.current ??= new AudioContext());
        void ctx.resume().catch(() => U(true));
        const buf = ctx.createBuffer(1, 160000, 16000),
          data = buf.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = wave(i / 16000) * 0.35;
        src = ctx.createBufferSource();
        src.buffer = buf;
        src.playbackRate.value = speed;
        src.connect(ctx.destination);
        src.start(0, offset);
      } catch {
        U(true);
      }
    let id = 0;
    const start = performance.now();
    function tick() {
      seek(Math.min(10, offset + ((performance.now() - start) * speed) / 1000));
      if (time.current < 10) id = requestAnimationFrame(tick);
      else P(false);
    }
    stop.current = () => {
      cancelAnimationFrame(id);
      src?.stop();
    };
    P(true);
    tick();
  }
  function mark(t: number) {
    if (done) return;
    A((prev) =>
      prev.some((x) => Math.abs(x - t) < 0.1) ? prev.filter((x) => Math.abs(x - t) >= 0.1) : [...prev, t],
    );
  }
  const hits = matchCycles(targets, marks, tolerance);
  const correct = hits === count && marks.length === count && (mode !== 1 || rhythm === irregular);
  return (
    <div className="scope-grid">
      <div className="scope-col">
        <div
          className="scope-screen"
          style={{ cursor: "crosshair" }}
          onClick={(e) => {
            const box = e.currentTarget.getBoundingClientRect();
            mark(((e.clientX - box.left) * 10) / box.width);
          }}
        >
          <svg
            style={{ display: "block", width: "100%", height: 236 }}
            viewBox="0 0 1000 260"
            preserveAspectRatio="none"
            aria-label="Traçado de dez segundos"
          >
            {Array.from({ length: 51 }, (_, i) => (
              <path key={i} stroke={i % 5 ? "#163236" : "#335052"} d={"M" + i * 20 + " 0v260"} />
            ))}
            <polyline
              visibility={blind && !done ? "hidden" : "visible"}
              points={line}
              fill="none"
              stroke="#96e8cf"
              strokeWidth="1.7"
              vectorEffect="non-scaling-stroke"
            />
            {marks.map((x) => (
              <path key={x} d={"M" + x * 100 + " 12v200"} stroke="#ffb195" strokeWidth={4} />
            ))}
            {done &&
              targets.map((x) => (
                <g key={x}>
                  <path d={"M" + x * 100 + " 18v24"} stroke="white" strokeWidth="7" />
                  {!mode && <path d={"M" + (x + gap) * 100 + " 18v14"} stroke="#ce9aff" strokeWidth="6" />}
                </g>
              ))}
          </svg>
          <div
            ref={cursor}
            style={{
              position: "absolute",
              inset: "0 auto 0 0",
              width: 2,
              background: "white",
              boxShadow: "0 0 9px white",
            }}
          />
          <div
            style={{
              position: "absolute",
              bottom: 5,
              width: "100%",
              display: "flex",
              justifyContent: "space-between",
              fontSize: 11,
            }}
          >
            {[0, 2, 4, 6, 8, 10].map((x) => (
              <span key={x}>{x}s</span>
            ))}
          </div>
        </div>
        <div className="scope-row">
          <button className="scope-main" onClick={play}>
            {playing ? "Pausar" : mode ? "Reproduzir" : "Ouvir bulhas"}
          </button>
          {!mode && !done && (
            <button aria-pressed={blind} onClick={() => hide(!blind)}>
              {blind ? "Ver traçado" : "Só áudio"}
            </button>
          )}
          <button disabled={playing} onClick={() => seek(0)}>
            Rebobinar
          </button>
          <button disabled={playing} aria-pressed={slow} onClick={() => S(!slow)}>
            ½ velocidade
          </button>
          <button disabled={done} onClick={() => mark(time.current)}>
            Marcar agora
          </button>
        </div>
        {mute && <p>Áudio indisponível. Use o traçado.</p>}
      </div>
      <div className="scope-col">
        <strong>
          Amostra {(round % 4) + 1} de 4 · {marks.length} {marks.length === 1 ? "marca" : "marcas"}
        </strong>
        <p>
          {
            [
              "B1 inicia a sístole ventricular. Conte o par B1 e B2 como um ciclo. Marque só o primeiro som.",
              "Marque cada subida principal e compare os intervalos entre elas.",
              "Uma inspiração e uma expiração formam um ciclo. Marque cada pico.",
            ][mode]
          }{" "}
          Toque no gráfico para marcar ou remover.
        </p>
        {mode === 1 && (
          <div className="scope-row">
            {["Regular", "Irregular"].map((s, i) => (
              <button key={s} disabled={done} aria-pressed={rhythm === !!i} onClick={() => B(!!i)}>
                {s}
              </button>
            ))}
          </div>
        )}
        {done ? (
          <>
            <div className="scope-note" role="status">
              <strong>{correct ? "Contagem correta" : "Confira suas marcas"}</strong>
              <p>
                {hits} de {count} ciclos marcados na posição esperada. {count} ciclos × 6 = {count * 6}{" "}
                {mode === 2 ? "irpm" : "bpm"}.{" "}
                {mode === 1 ? (irregular ? "Intervalos desiguais." : "Intervalos iguais.") : ""} Em branco,{" "}
                {["B1. Em lilás, B2.", "subida de cada onda.", "pico de cada ciclo."][mode]}
              </p>
            </div>
            <button onClick={next}>Próxima amostra</button>
          </>
        ) : (
          <div className="scope-row">
            <button onClick={() => A([])}>Limpar</button>
            <button
              className="scope-main"
              disabled={!marks.length || (mode === 1 && rhythm === undefined)}
              onClick={() => {
                D(true);
                record?.({ id: "semiology:signal-" + mode + "-" + (round % 4), label: names[mode], correct });
              }}
            >
              Conferir {marks.length * 6} {mode === 2 ? "irpm" : "bpm"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
