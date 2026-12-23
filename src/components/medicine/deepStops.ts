/** Cada unidade da régua, no corpo, aproxima 40 vezes. Zero é a superfície da peça. */
const step = Math.log(40);
export const last = 6;
/** Paradas dentro da peça: tecido, célula, estrutura, molécula, átomos e átomo por dentro.
 *  Cada cena pode escolher a sua (`at`, de 0 a 1 dentro da escala): onde ela aparece melhor. */
export const haltsOf = (steps?: { at?: number }[]) => [0.5, 0.2, 0.2, 0.2, 0.2, 1].map((k, i) => i + (steps?.[i]?.at ?? k));
/** Altura de tela usada enquanto nenhuma peça foi escolhida. */
export const plainFirst = 12e-3;
/** Posição na régua para uma altura de tela (em metros), e o contrário. `first` é a altura na superfície da peça. */
export const rule = (height: number, first: number) => -Math.log(height / first) / step;
export const bodyHeight = (p: number, first: number) => first * Math.exp(-p * step);
/** Corpo inteiro, tronco e bem perto da peça. */
export const floorAt = (first: number) => rule(2.05, first);
export const trunkAt = (first: number) => rule(0.95, first);
export const nearAt = (first: number) => Math.min(-0.12, rule(0.13, first));
/** Nome curto e lugar de cada parada no trilho. */
export const levels = ["Corpo", "Tecido", "Célula", "Estrutura", "Molécula", "Átomos", "Átomo por dentro"] as const;
