import { ramp } from "./schemeKit";

/**
 * Uma batida ao longo da linha do tempo (0 a 1, um quarto por etapa): quem aperta, que valvas abrem e onde fica cada onda do traçado.
 * A ordem segue CV Physiology (Klabunde), fases do ciclo cardíaco: a onda P vem antes de os átrios apertarem, a contração
 * isovolumétrica começa com o QRS e a onda T aparece durante a ejeção, que vai ficando mais lenta. O significado de cada onda segue o Merck Manual.
 */
export type Wave = { id: "P" | "QRS" | "T"; from: number; to: number; step: number; tells: string };
export const waves: Wave[] = [
  { id: "P", from: 0.12, to: 0.19, step: 0, tells: "os átrios se ativam" },
  { id: "QRS", from: 0.244, to: 0.288, step: 1, tells: "os ventrículos se ativam" },
  { id: "T", from: 0.59, to: 0.73, step: 2, tells: "os ventrículos voltam ao repouso" },
];
/** Quando os átrios começam a apertar, um pouco depois do começo da onda P. */
export const atrialStart = 0.135;
/** Aperto dos átrios, de 0 a 1. */
export const atrial = (t: number) => ramp(atrialStart, 0.22, t) * (1 - ramp(0.25, 0.4, t));
/** Quanto os ventrículos encolheram: só mudam na ejeção e no enchimento. Nas duas etapas isovolumétricas o volume fica parado. */
export const emptied = (t: number) => (t < 0.25 ? 1 - 0.8 * ramp(0, 0.14, t) - 0.2 * ramp(atrialStart, 0.245, t) : ramp(0.51, 0.73, t));
/** Força da parede dos ventrículos, com o volume parado ou não. */
export const tension = (t: number) => ramp(0.252, 0.34, t) * (1 - ramp(0.7, 0.86, t));
/** Abertura das valvas de entrada (tricúspide e mitral) e das de saída (pulmonar e aórtica). */
export const inletOpen = (t: number) => (t < 0.5 ? ramp(-0.004, 0.02, t) * (1 - ramp(0.245, 0.27, t)) : ramp(0.996, 1.02, t));
export const outletOpen = (t: number) => ramp(0.498, 0.525, t) * (1 - ramp(0.725, 0.75, t));

const bump = (t: number, at: number, wide: number) => Math.exp(-(((t - at) / wide) ** 2));
/** Altura do traçado didático, de cerca de -0,25 a 1. */
export const trace = (t: number) => 0.17 * bump(t, 0.155, 0.014) - 0.12 * bump(t, 0.2545, 0.0045) + bump(t, 0.2645, 0.0052) - 0.24 * bump(t, 0.275, 0.005) + 0.3 * bump(t, 0.66, 0.026);
export const waveAt = (t: number) => waves.find((w) => t >= w.from && t <= w.to);
