import { Matrix4, Triangle, Vector3 } from "three";
import { treeOf } from "./outerTree";
import { mm, pause, tubeOf, type Shape } from "./outerHeart";

export const lobePart = /lobe of (left|right) lung$/i;
export const airPart = /^trachea$|\bbronch/i;
export const lungArtery = /^(pulmonary trunk|bifurcation of pulmonary trunk|(left|right) pulmonary artery)$|\bartery of (left|right) lung$/i;
export const lungVein = /^(left|right) (superior|inferior) pulmonary vein$|\bvein of (left|right) lung$/i;

/**
 * Um pedaço do pulmão com brônquio e artéria próprios. O número (S1 a S10) é o do uso médico;
 * no esquerdo, alguns se juntam num só (Kenhub, segmentos broncopulmonares).
 */
export type Segment = { name: string; lobe: RegExp; tube: RegExp; color: string; text: string };
const rs = /^superior lobe of right/i, rm = /^middle lobe of right/i, ri = /^inferior lobe of right/i, ls = /^superior lobe of left/i, li = /^inferior lobe of left/i;
export const segments: Segment[] = [
  { name: "S1 apical", lobe: rs, tube: /^apical segmental bronchus of right/i, color: "#e3b04b", text: "Fica na ponta do lobo superior direito." },
  { name: "S2 posterior", lobe: rs, tube: /^posterior segmental bronchus of right/i, color: "#58a9a5", text: "Fica atrás, no lobo superior direito." },
  { name: "S3 anterior direito", lobe: rs, tube: /^anterior segmental bronchus of right/i, color: "#d9707a", text: "Fica na frente do lobo superior direito." },
  { name: "S4 lateral", lobe: rm, tube: /^lateral segmental bronchus of right/i, color: "#7fae55", text: "É a parte de fora do lobo médio." },
  { name: "S5 medial", lobe: rm, tube: /^medial segmental bronchus of right/i, color: "#a878cc", text: "É a parte do lobo médio mais perto do coração." },
  { name: "S6 superior direito", lobe: ri, tube: /^superior segmental bronchus of right/i, color: "#5a92d8", text: "É a parte de cima do lobo inferior direito." },
  { name: "S7 basal medial", lobe: ri, tube: /^medial basal segmental bronchus of right/i, color: "#e2874a", text: "Fica na base do lobo inferior direito, abaixo do hilo, na face voltada para o meio do peito." },
  { name: "S8 basal anterior", lobe: ri, tube: /^anterior basal segmental bronchus of right/i, color: "#54b06c", text: "Fica na base do lobo inferior direito, virado para a frente." },
  { name: "S9 basal lateral direito", lobe: ri, tube: /^lateral basal segmental bronchus of right/i, color: "#c65f9c", text: "Fica na base do lobo inferior direito, do lado de fora." },
  { name: "S10 basal posterior direito", lobe: ri, tube: /^posterior basal segmental bronchus of right/i, color: "#c9b25a", text: "Fica na base do lobo inferior direito, atrás." },
  { name: "S1+2 apicoposterior", lobe: ls, tube: /^apicoposterior segmental bronchus of left/i, color: "#e3b04b", text: "No pulmão esquerdo, o apical e o posterior formam um segmento só." },
  { name: "S3 anterior esquerdo", lobe: ls, tube: /^anterior segmental bronchus of left/i, color: "#d9707a", text: "Fica na frente do lobo superior esquerdo." },
  { name: "S4 lingular superior", lobe: ls, tube: /^superior lingular segmental bronchus/i, color: "#7fae55", text: "É a parte de cima da língula." },
  { name: "S5 lingular inferior", lobe: ls, tube: /^inferior lingular segmental bronchus/i, color: "#a878cc", text: "É a parte de baixo da língula." },
  { name: "S6 superior esquerdo", lobe: li, tube: /^superior segmental bronchus of left/i, color: "#5a92d8", text: "É a parte de cima do lobo inferior esquerdo." },
  { name: "S7+8 basal anteromedial", lobe: li, tube: /anteromedial basal segmental bronchus of left|^(anterior|medial) basal segmental bronchus of left/i, color: "#54b06c", text: "No pulmão esquerdo, o basal anterior e o medial formam um segmento só." },
  { name: "S9 basal lateral esquerdo", lobe: li, tube: /^lateral basal segmental bronchus of left/i, color: "#c65f9c", text: "Fica na base do lobo inferior esquerdo, do lado de fora." },
  { name: "S10 basal posterior esquerdo", lobe: li, tube: /^posterior basal segmental bronchus of left/i, color: "#c9b25a", text: "Fica na base do lobo inferior esquerdo, atrás." },
];
/** Os segmentos de um lobo, pela ordem da lista (no máximo cinco). */
export const segmentsOf = (raw: string) => segments.map((s, i) => ({ s, i })).filter(({ s }) => s.lobe.test(raw)).map(({ i }) => i);

/** O nome do passeio para cada peça do pulmão e dos vasos dele. */
export function lungName(raw: string): string | undefined {
  if (/^trachea$/i.test(raw)) return "Traqueia";
  if (/^right main bronchus$/i.test(raw)) return "Brônquio principal direito";
  if (/^left main bronchus$/i.test(raw)) return "Brônquio principal esquerdo";
  if (/^intermediate bronchus/i.test(raw)) return "Brônquio intermediário";
  if (/lobar bronchus/i.test(raw)) return "Brônquios lobares";
  if (/segmental bronchus/i.test(raw)) return "Brônquios segmentares";
  if (/^superior lobe of right/i.test(raw)) return "Lobo superior direito";
  if (/^middle lobe of right/i.test(raw)) return "Lobo médio";
  if (/^inferior lobe of right/i.test(raw)) return "Lobo inferior direito";
  if (/^superior lobe of left/i.test(raw)) return "Lobo superior esquerdo";
  if (/^inferior lobe of left/i.test(raw)) return "Lobo inferior esquerdo";
  if (/pulmonary trunk/i.test(raw)) return "Tronco pulmonar";
  const side = /^right /i.test(raw) ? "direita" : "esquerda";
  if (/ pulmonary artery$/i.test(raw)) return "Artéria pulmonar " + side;
  if (/ pulmonary vein$/i.test(raw)) return `Veias pulmonares ${side}s`;
  if (lungArtery.test(raw)) return "Ramos da artéria pulmonar";
  if (lungVein.test(raw)) return "Veias do pulmão";
  if (/^left atrium$/i.test(raw)) return "Átrio esquerdo";
  if (/^pleura$/i.test(raw)) return "Pleura";
  return undefined;
}

export type LungFacts = {
  /** Por peça, na ordem recebida: distância desde a raiz (traqueia, tronco pulmonar ou átrio esquerdo), nos vasos e brônquios. */
  along: (Float32Array | null)[];
  /** Em cada lobo, a distância de cada ponto até o brônquio de cada segmento dele (cinco lugares por ponto). */
  lobes: { piece: number; near: Float32Array; /** Distância de cada ponto até o lobo vizinho, em metros, até 6 mm: é por aí que passa a fissura. */ gap: Float32Array }[];
};

const reach = 0.006;
/** Quanto falta, em cada ponto da peça, para encostar na parede das vizinhas. */
export function gapTo(own: Shape, others: Shape[]) {
  // Números inteiros no lugar de textos para achar o vizinho: a mesma conta, muito mais rápida no celular.
  const cell = (n: number) => Math.floor(n / reach), keyOf = (x: number, y: number, z: number) => ((x + 512) * 1024 + (y + 512)) * 1024 + (z + 512);
  const place = new Matrix4().fromArray(own.matrix), at = new Vector3(), spot = new Vector3(), n = own.position.length / 3;
  // Só interessam os triângulos perto de algum ponto da peça.
  const points = new Float32Array(n * 3), wanted = new Set<number>();
  for (let i = 0; i < n; i++) {
    at.fromArray(own.position, i * 3).applyMatrix4(place).toArray(points, i * 3);
    const cx = cell(at.x), cy = cell(at.y), cz = cell(at.z);
    if (wanted.has(-1 - keyOf(cx, cy, cz))) continue;
    wanted.add(-1 - keyOf(cx, cy, cz));
    for (let x = cx - 1; x <= cx + 1; x++) for (let y = cy - 1; y <= cy + 1; y++) for (let z = cz - 1; z <= cz + 1; z++) wanted.add(keyOf(x, y, z));
  }
  const grid = new Map<number, number[]>(), triangles: Triangle[] = [], seen: number[] = [];
  for (const { position, index, matrix } of others) {
    const there = new Matrix4().fromArray(matrix), count = position.length / 3, moved = new Float64Array(count * 3);
    for (let i = 0; i < count; i++) at.fromArray(position, i * 3).applyMatrix4(there).toArray(moved, i * 3);
    for (let k = 0; k < (index?.length ?? count); k += 3) {
      const a = 3 * (index ? index[k] : k), b = 3 * (index ? index[k + 1] : k + 1), c = 3 * (index ? index[k + 2] : k + 2);
      const low = [0, 1, 2].map((d) => cell(Math.min(moved[a + d], moved[b + d], moved[c + d]))), high = [0, 1, 2].map((d) => cell(Math.max(moved[a + d], moved[b + d], moved[c + d])));
      let id = -1;
      for (let x = low[0]; x <= high[0]; x++) for (let y = low[1]; y <= high[1]; y++) for (let z = low[2]; z <= high[2]; z++) {
        const key = keyOf(x, y, z);
        if (!wanted.has(key)) continue;
        if (id < 0) { id = triangles.length; seen.push(-1); triangles.push(new Triangle(new Vector3().fromArray(moved, a), new Vector3().fromArray(moved, b), new Vector3().fromArray(moved, c))); }
        const list = grid.get(key);
        if (list) list.push(id); else grid.set(key, [id]);
      }
    }
  }
  const gap = new Float32Array(n).fill(reach);
  for (let i = 0; i < n; i++) {
    at.fromArray(points, i * 3);
    const cx = cell(at.x), cy = cell(at.y), cz = cell(at.z);
    let least = reach * reach;
    for (let x = cx - 1; x <= cx + 1; x++) for (let y = cy - 1; y <= cy + 1; y++) for (let z = cz - 1; z <= cz + 1; z++) {
      const list = grid.get(keyOf(x, y, z));
      if (list) for (const id of list) {
        if (seen[id] === i) continue;
        seen[id] = i;
        const d = triangles[id].closestPointToPoint(at, spot).distanceToSquared(at);
        if (d < least) least = d;
      }
    }
    gap[i] = Math.sqrt(least);
  }
  return gap;
}

/** Lê as árvores do pulmão e divide cada lobo pelo brônquio segmentar mais próximo. */
export async function lungFacts(shapes: Shape[]): Promise<LungFacts> {
  const along: LungFacts["along"] = shapes.map(() => null);
  const read = (re: RegExp, root: Vector3) => {
    const own = shapes.map((_, i) => i).filter((i) => re.test(shapes[i].raw));
    if (!own.length) return null;
    const tree = treeOf(own.map((i) => tubeOf(shapes[i])), root);
    own.forEach((i, m) => { along[i] = tree.along[m].map((a) => (Number.isFinite(a) ? a : 0)); });
    return { own, tree };
  };
  const air = read(airPart, mm(0, 160, 10));
  await pause();
  read(lungArtery, mm(27, 25, 52));
  await pause();
  // O átrio esquerdo entra na conta porque é nele que as quatro veias se encontram.
  read(new RegExp(lungVein.source + "|^left atrium$", "i"), mm(14, 4, -20));
  await pause();
  const lobes: LungFacts["lobes"] = [], v = new Vector3();
  for (let piece = 0; piece < shapes.length; piece++) {
    const { raw, position, matrix } = shapes[piece];
    if (!lobePart.test(raw) || !air) continue;
    const place = new Matrix4().fromArray(matrix), n = position.length / 3, near = new Float32Array(n * 5).fill(9);
    segmentsOf(raw).forEach((id, k) => {
      const cuts = Float64Array.from(air.tree.sections.filter((s) => segments[id].tube.test(shapes[air.own[s.mesh]].raw)).flatMap(({ p }) => [p.x, p.y, p.z]));
      for (let i = 0; i < n; i++) {
        v.fromArray(position, i * 3).applyMatrix4(place);
        let least = 81;
        for (let c = 0; c < cuts.length; c += 3) {
          const x = cuts[c] - v.x, y = cuts[c + 1] - v.y, z = cuts[c + 2] - v.z, d = x * x + y * y + z * z;
          if (d < least) least = d;
        }
        near[i * 5 + k] = Math.sqrt(least);
      }
    });
    await pause();
    const side = /left lung/i.test(raw), gap = gapTo(shapes[piece], shapes.filter((s, i) => i !== piece && lobePart.test(s.raw) && /left lung/i.test(s.raw) === side));
    lobes.push({ piece, near, gap });
    await pause();
  }
  return { along, lobes };
}

/**
 * O que passa pelo hilo, cortado logo na saída do pulmão: centro e direção tirados dos tubos do modelo, em milímetros.
 * No modelo eles seguem até o coração; aqui entram pontas limpas, como numa peça de anatomia.
 */
export type Stub = { side: "r" | "l"; kind: "ar" | "arteria" | "veia"; name: string; at: [number, number, number]; out: [number, number, number]; r: number };
export const hilum: Stub[] = [
  { side: "r", kind: "ar", name: "Brônquio principal direito", at: [-18, 55, -17], out: [0.78, 0.6, 0.12], r: 6.6 },
  { side: "r", kind: "arteria", name: "Artéria pulmonar direita", at: [-27, 35, 1], out: [0.98, 0.18, 0.05], r: 8.2 },
  { side: "r", kind: "veia", name: "Veias pulmonares direitas", at: [-29, 17, -8], out: [0.95, -0.28, -0.1], r: 5.4 },
  { side: "r", kind: "veia", name: "Veias pulmonares direitas", at: [-21, -5, -25], out: [1, 0, 0.05], r: 5.2 },
  { side: "l", kind: "ar", name: "Brônquio principal esquerdo", at: [37, 31, -18], out: [-0.82, 0.56, 0.1], r: 6.4 },
  { side: "l", kind: "arteria", name: "Artéria pulmonar esquerda", at: [41, 47, -13], out: [-0.92, 0.22, 0.32], r: 7.8 },
  { side: "l", kind: "veia", name: "Veias pulmonares esquerdas", at: [43, 17, -7], out: [-0.98, -0.1, 0.1], r: 5.4 },
  { side: "l", kind: "veia", name: "Veias pulmonares esquerdas", at: [42, -6, -22], out: [-1, 0, 0.05], r: 5.2 },
];

/** Para onde cada lobo vai quando eles se separam, em milímetros. */
export const apartOf = (raw: string): [number, number, number] =>
  rs.test(raw) ? [-6, 24, 4] : rm.test(raw) ? [-14, -6, 26] : ri.test(raw) ? [-10, -22, -16] : ls.test(raw) ? [10, 16, 16] : li.test(raw) ? [10, -20, -14] : [0, 0, 0];
