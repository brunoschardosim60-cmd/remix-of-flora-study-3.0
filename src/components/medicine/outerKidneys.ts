import { Vector3 } from "three";

/** Os rins vistos por fora: que peças entram no passeio, como cada uma se chama e em que segmento cai cada ponto da superfície. */
export const kidneyPart = /^kidney[.][lr]$/i;
export const glandPart = /^suprarenal gland[.][lr]$/i;
export const urinePart = /^(renal pelvis|ureter)[.][lr]$/i;
export const bladderPart = /^urinary bladder$/i;
export const renalArtery = /^((left|right) renal artery|(anterior|posterior) branch of renal artery[.][lr])$/i;
export const renalVein = /^(left|right) renal vein$/i;
export const trunkPart = /^(abdominal aorta|inferior vena cava [(]abdominal part[)])$/i;
export const iliacPart = /^(common|external) iliac artery[.][lr]$/i;
export const backMuscle = /^(psoas major|quadratus lumborum muscle)[.][lr]$/i;
export const backBone = /^(vertebra (T(9|1[0-2])|L[1-5])|(tenth|eleventh|twelfth) rib[.][lr])$/i;
export const frontPart = /^(liver|duodenum|stomach|spleen|pancreas|ascending colon|transverse colon|descending colon)$/i;

const left = (raw: string) => /^left\b|[.]l$/i.test(raw);
export function kidneyName(raw: string): string | undefined {
  const side = left(raw), f = side ? "esquerda" : "direita", m = side ? "esquerdo" : "direito";
  if (kidneyPart.test(raw)) return "Rim " + m;
  if (glandPart.test(raw)) return "Suprarrenal " + f;
  if (/^renal pelvis/i.test(raw)) return "Pelve renal";
  if (/^ureter/i.test(raw)) return "Ureter " + m;
  if (bladderPart.test(raw)) return "Bexiga";
  if (renalArtery.test(raw)) return "Artéria renal " + f;
  if (renalVein.test(raw)) return "Veia renal " + f;
  if (/^abdominal aorta$/i.test(raw)) return "Aorta abdominal";
  if (/^inferior vena cava/i.test(raw)) return "Veia cava inferior";
  if (iliacPart.test(raw)) return "Artérias ilíacas";
}

export const renalSegments = [
  { name: "Segmento superior", color: "#e3b04b", text: "A ponta de cima do rim, na frente e atrás." },
  { name: "Segmento anterior superior", color: "#d9707a", text: "A metade de cima da face da frente." },
  { name: "Segmento anterior inferior", color: "#5fae7d", text: "A metade de baixo da face da frente." },
  { name: "Segmento inferior", color: "#6f97d6", text: "A ponta de baixo do rim, na frente e atrás." },
  { name: "Segmento posterior", color: "#9b7bd0", text: "A face de trás, entre as duas pontas." },
];

type P = { x: number; y: number; z: number };
/** Os eixos do rim, tirados da própria forma: o comprido (para cima) e o fino (para a frente). */
export function kidneyFrame(points: P[]) {
  const middle = points.reduce<Vector3>((sum, p) => sum.add(new Vector3(p.x, p.y, p.z)), new Vector3()).divideScalar(points.length), v = new Vector3();
  const spread = (d: Vector3) => points.reduce((sum, p) => sum + v.copy(p as Vector3).sub(middle).dot(d) ** 2, 0);
  const turned = (d: Vector3) => { const out = new Vector3(); for (const p of points) { v.copy(p as Vector3).sub(middle); out.addScaledVector(v, v.dot(d)); } return out; };
  const up = new Vector3(0, 1, 0);
  for (let i = 0; i < 40; i++) up.copy(turned(up)).normalize();
  // O eixo fino é o de menor espalhamento, à volta do comprido.
  const side = new Vector3(0, 0, 1).cross(up).normalize(), flat = up.clone().cross(side).normalize(), d = new Vector3();
  let front = flat.clone(), least = Infinity;
  for (let k = 0; k < 90; k++) { const a = (k / 90) * Math.PI, s = spread(d.copy(flat).multiplyScalar(Math.cos(a)).addScaledVector(side, Math.sin(a))); if (s < least) { least = s; front = d.clone(); } }
  if (front.z < 0) front.negate();
  const reach = (axis: Vector3) => points.reduce((far, p) => Math.max(far, Math.abs(v.copy(p as Vector3).sub(middle).dot(axis))), 0);
  return { middle, up, front, long: reach(up), thick: reach(front) };
}
/** Distância de um ponto até cada segmento, negativa dentro dele: a menor diz o dono, e a borda é onde as duas menores empatam. */
export function segmentGaps(frame: ReturnType<typeof kidneyFrame>, p: P): number[] {
  const v = new Vector3(p.x, p.y, p.z).sub(frame.middle), wave = Math.sin(v.x * 210 + v.z * 160) * 0.0011 + Math.sin(v.y * 190) * 0.0009;
  const up = v.dot(frame.up) + wave, front = v.dot(frame.front) + wave;
  // A divisa entre a frente e as costas fica um pouco para trás da borda de fora.
  const top = up - frame.long * 0.56, low = -up - frame.long * 0.5, back = -front - frame.thick * 0.14, half = up - frame.long * 0.03;
  return [-top, Math.max(top, back, -half), Math.max(low, back, half), -low, Math.max(top, low, -back)];
}
