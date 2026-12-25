import { useEffect, useRef } from "react";
import { trace, waves } from "./heartBeat";
import type { MotionClock } from "./motionClock";

const W = 400, H = 60, X = (t: number) => t * W, Y = (t: number) => 44 - trace(t) * 36;
const line = (a: number, b: number) => {
  const n = Math.ceil((b - a) * 700);
  return Array.from({ length: n + 1 }, (_, i) => { const t = a + ((b - a) * i) / n; return (i ? "L" : "M") + X(t).toFixed(1) + " " + Y(t).toFixed(1); }).join("");
};
const whole = line(0, 1), parts = waves.map((w) => line(w.from, w.to));

/** Traçado didático de uma batida, embaixo do texto da etapa. O ponto anda junto com o coração; a onda da etapa fica acesa. */
export function EcgStrip({ clock, step }: { clock: MotionClock; step: number }) {
  const dot = useRef<SVGCircleElement>(null);
  useEffect(() => {
    const go = (t: number) => { dot.current?.setAttribute("cx", X(t).toFixed(1)); dot.current?.setAttribute("cy", Y(t).toFixed(1)); };
    go(clock.now());
    return clock.listen(go);
  }, [clock]);
  const wave = waves.find((w) => w.step === step);
  return (
    <div className="mv-ecg" role="group" aria-label="Traçado didático do coração">
      <div>
      <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
        {[1, 2, 3].map((k) => <line key={k} x1={(k * W) / 4} x2={(k * W) / 4} y1="0" y2={H} />)}
        <path d={whole} />
        {waves.map((w, k) => <path key={w.id} d={parts[k]} data-now={w === wave} />)}
        <circle ref={dot} r="4" cx={X(clock.now())} cy={Y(clock.now())} />
      </svg>
      {/* As letras ficam fora do desenho, que encolhe com a tela: assim continuam legíveis. */}
      {waves.map((w) => <i key={w.id} aria-hidden="true" data-wave={w.id} data-now={w === wave} style={{ left: `${(((w.from + w.to) / 2) * 100).toFixed(1)}%` }}>{w.id}</i>)}
      </div>
      <p>
        <span>{wave ? <><b>{wave.id === "QRS" ? "Complexo QRS" : "Onda " + wave.id}:</b> {wave.tells}.</> : <><b>Linha reta:</b> nenhuma onda nova até a próxima P.</>}</span>
        <small>Traçado didático, não serve para diagnóstico.</small>
      </p>
    </div>
  );
}
