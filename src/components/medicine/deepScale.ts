/** Unidades de tamanho, da maior para a menor, e como explicar as que não se veem a olho nu. */
const units: [metres: number, name: string, said: string][] = [
  [1, "m", ""], [1e-2, "cm", ""], [1e-3, "mm", ""],
  [1e-6, "µm", "1 µm é 1 mm dividido por mil"],
  [1e-9, "nm", "1 nm é 1 mm dividido por 1 milhão"],
  [1e-12, "pm", "1 pm é 1 mm dividido por 1 bilhão"],
];
const unitOf = (metres: number) => units.find(([v]) => metres >= v * 0.9995) ?? units[units.length - 1];
const digits = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: n < 10 ? 1 : 0 });
/** Tamanho em palavras: 0,00012 m vira "120 µm". */
export const sizeText = (metres: number) => { const [v, name] = unitOf(metres); return digits(metres / v) + " " + name; };
/** Só a ordem de grandeza: 624 µm vira "0,6 mm". */
export function roughSize(metres: number) {
  const ten = 10 ** Math.floor(Math.log10(metres)), n = Math.round(metres / ten) * ten;
  for (const [from, v, name] of [[0.01, 1e-2, "cm"], [1e-4, 1e-3, "mm"], [2e-7, 1e-6, "µm"], [2e-10, 1e-9, "nm"]] as [number, number, string][]) if (n >= from * 0.9995) return digits(n / v) + " " + name;
  return sizeText(n);
}
/** Régua que cabe em `most` pixels, sempre com 1, 2 ou 5 na frente. */
export function rulerFor(height: number, screen: number, most = 130) {
  const top = (height / screen) * most, ten = 10 ** Math.floor(Math.log10(top) + 1e-9), lead = top / ten, metres = ten * (lead >= 5 ? 5 : lead >= 2 ? 2 : 1);
  return { metres, width: (metres / height) * screen, text: sizeText(metres), said: unitOf(metres)[2] };
}
/** Quantas vezes a tela aumenta o que mostra. Um pixel de página vale 1/96 de polegada; por isso é "cerca de". */
export function enlarged(height: number, screen: number) {
  const times = (screen * 0.0254) / 96 / height;
  if (times < 1.5) return "";
  const ten = 10 ** Math.floor(Math.log10(times)), n = Math.round(times / ten) * ten;
  const say = n >= 1e9 ? [n / 1e9, "bilhão de", "bilhões de"] : n >= 1e6 ? [n / 1e6, "milhão de", "milhões de"] : n >= 1e3 ? [n / 1e3, "mil", "mil"] : [n, "", ""];
  const [count, one, many] = say as [number, string, string];
  return `Aumento de cerca de ${[digits(count), count < 2 ? one : many].filter(Boolean).join(" ")} vezes`;
}
/** Lugar no trilho (0 a 1) de uma posição da régua. As sete paradas ficam no meio de cada sétimo. */
const seats = [0, 0.5, 1.5, 2.5, 3.5, 4.5, 5.5, 6.5];
export function railAt(p: number, body: number, floor: number, halts: number[]) {
  const at = [floor, body, ...halts];
  if (p <= floor) return 0;
  for (let i = 1; i < at.length; i++) if (p <= at[i]) return (seats[i - 1] + ((seats[i] - seats[i - 1]) * (p - at[i - 1])) / Math.max(1e-6, at[i] - at[i - 1])) / 7;
  return 6.5 / 7;
}
/** O contrário: de um lugar do trilho para a posição na régua. */
export function railTo(x: number, body: number, floor: number, halts: number[]) {
  const at = [floor, body, ...halts], s = x * 7;
  if (s <= 0) return floor;
  for (let i = 1; i < at.length; i++) if (s <= seats[i]) return at[i - 1] + ((at[i] - at[i - 1]) * (s - seats[i - 1])) / (seats[i] - seats[i - 1]);
  return at[at.length - 1];
}
