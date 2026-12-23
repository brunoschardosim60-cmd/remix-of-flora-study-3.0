import { zoomLevels, type ZoomLevel } from "./zoomPath";

export const scaleIndex = (step: ZoomLevel) => zoomLevels.findIndex(({ id }) => id === step);
export const lastScale = zoomLevels.length - 1;
export const limitScale = (value: number) => Math.max(0, Math.min(lastScale, value));

// O relógio não acumula tempo enquanto decodificamos uma peça. Um quadro lento
// nunca deve saltar uma escala. No sentido inverso todas as peças já estão prontas.
export function advanceScale(position: number, target: number, loaded: number, dt: number, tour: boolean) {
  const delta = Math.min(limitScale(target), loaded) - position;
  if (Math.abs(delta) < .0005) return position + delta;
  const speed = tour ? .37 : 1.32;
  const step = Math.min(speed * dt, Math.abs(delta) * (1 - Math.exp(-10 * dt)), tour ? .08 : .115);
  return position + Math.sign(delta) * step;
}

export function scalePair(position: number) {
  const value = limitScale(position);
  const from = Math.min(lastScale - 1, Math.floor(value));
  const t = value - from;
  return { from, to: from + 1, t, blend: t * t * (3 - 2 * t) };
}
