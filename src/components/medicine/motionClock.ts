import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { advance, phaseOf, untilHold } from "./motionSteps";

const smooth = (u: number) => u * u * (3 - 2 * u);
const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export type MotionClock = {
  /** Momento atual, de 0 a 1. */
  now: () => number;
  /** Chama `listener` a cada quadro com o momento novo; devolve como parar de ouvir. */
  listen: (listener: (t: number) => void) => () => void;
};

/**
 * Relógio do modo em movimento. Anda a cada quadro da tela, fora do estado do React: quem precisa do
 * tempo exato escuta o relógio, e a tela inteira só é refeita quando a etapa muda.
 */
export function useMotionClock({ active, seconds, speed, stops }: { active: boolean; seconds: number; speed: number; stops: boolean }) {
  const at = useRef(0.04);
  const rate = useRef(0);
  const glide = useRef<{ from: number; to: number; u: number } | null>(null);
  const listeners = useRef(new Set<(t: number) => void>());
  const [phase, setPhase] = useState(0);
  const [running, run] = useState(() => !still());
  const [moves, move] = useState(0);

  const put = useCallback((t: number) => {
    at.current = t;
    setPhase(phaseOf(t));
    listeners.current.forEach((listener) => listener(t));
  }, []);
  /** Vai direto a um momento (a mão na linha do tempo). */
  const seek = useCallback(
    (t: number) => {
      glide.current = null;
      rate.current = 0;
      put(t);
    },
    [put],
  );
  /** Desliza até um momento, para a troca de etapa ser vista em vez de saltar. */
  const slide = useCallback(
    (t: number) => {
      if (still()) return seek(t);
      rate.current = 0;
      glide.current = { from: at.current, to: t, u: 0 };
      move((n) => n + 1);
    },
    [seek],
  );

  useEffect(() => {
    if (!active || (!running && !glide.current && !rate.current)) return;
    let id = 0;
    let before = performance.now();
    const frame = (now: number) => {
      const dt = Math.min(0.1, Math.max(0, now - before) / 1000);
      before = now;
      const g = glide.current;
      if (g) {
        g.u = Math.min(1, g.u + dt / 0.8);
        if (g.u >= 1) glide.current = null;
        put(g.from + (g.to - g.from) * smooth(g.u));
      } else {
        // Arranca e para com suavidade, também ao chegar numa parada.
        const want = running ? Math.min(speed / seconds, stops ? untilHold(at.current) * 2.5 + 0.004 : Infinity) : 0;
        rate.current += (want - rate.current) * (1 - Math.exp(-dt * 7));
        if (!running && rate.current < 0.001) {
          rate.current = 0;
          return;
        }
        const step = advance(at.current, rate.current * dt, stops && running);
        put(step.t);
        if (step.held) {
          rate.current = 0;
          run(false);
          return;
        }
      }
      id = requestAnimationFrame(frame);
    };
    id = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(id);
  }, [active, running, speed, seconds, stops, moves, put]);

  const clock = useMemo<MotionClock>(
    () => ({
      now: () => at.current,
      listen: (listener) => {
        listeners.current.add(listener);
        return () => void listeners.current.delete(listener);
      },
    }),
    [],
  );
  return { clock, phase, running, run, seek, slide };
}
