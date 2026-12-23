import { smooth } from "./lumenShapes";

/** Contas do alimento no "Por dentro": cores do prato, mastigação e o vai e vem dos pedaços entre as paredes. */

/** Pão, cenoura, folha, arroz e tomate: as cores com que a comida entra na boca. */
export const plate = ["#e2b26a", "#e8873a", "#7fae48", "#f3e8cf", "#d0483a"];

/** Anda de -1 a 1 em linha reta e volta: uma batida a cada meia volta de `x`. */
const shuttle = (x: number) => 4 * Math.abs(x - Math.floor(x + 0.5)) - 1;
/** Caminho de um pedaço solto: segue reto, bate na parede (distância 1 do centro) e muda de rumo. */
export function bounce(time: number, seed: number): [number, number] {
  const x = shuttle(time * (0.13 + 0.09 * seed) + seed * 7.3),
    y = shuttle(time * (0.11 + 0.1 * ((seed * 3.7) % 1)) + seed * 3.1);
  // O quadrado em que ele anda vira o círculo da luz do tubo.
  return [x * Math.sqrt(1 - (y * y) / 2), y * Math.sqrt(1 - (x * x) / 2)];
}

/** Mandíbula na mastigação: `shut` vai de 0 (aberta) a 1 (dentes encostados) e `side` é o desvio para o lado. */
export function chewAt(time: number) {
  const turn = time * 0.95,
    p = turn - Math.floor(turn);
  const shut = smooth(p / 0.32) * (1 - smooth((p - 0.5) / 0.42));
  // Mastiga um tempo de cada lado.
  const side = Math.floor(turn / 4) % 2 ? -1 : 1;
  return { shut, side: side * Math.sin(Math.PI * Math.min(1, p / 0.5)) ** 2 };
}

/** Engolir com a câmera parada, para ver de novo: aberto, fecha, espera e abre. */
export const swallowLoop = (time: number) => {
  const p = time % 4.8;
  return p > 1.9 && p < 3.9;
};
