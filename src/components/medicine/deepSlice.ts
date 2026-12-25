import * as T from "three";
import { Kit, circle, curve, cutTube, mix, slab, tube, vary, type Item, type Look, type P2, type P3 } from "./deepKit";

/** Desenho na face cortada: tudo o que é plano e fica virado para +X, no plano `x`. Os pontos são [y, z]. */
const facing = (g: T.BufferGeometry) => {
  const n = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < n.length; i += 3) n[i] = 1;
  return g.setAttribute("normal", new T.BufferAttribute(n, 3));
};
/** Figura cheia, com furos se precisar. */
export function sheet(outline: P2[], x = 0, holes: P2[][] = []) {
  const v = (p: P2) => new T.Vector2(p[0], p[1]), s = new T.Shape(outline.map(v));
  s.holes = holes.map((h) => new T.Path(h.map(v)));
  const g = new T.ShapeGeometry(s, 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, x, p.getX(i), p.getY(i));
  g.deleteAttribute("uv");
  return facing(g);
}
/** Faixa entre duas linhas com o mesmo número de pontos: `a` em cima, `b` embaixo. */
export function band(a: P2[], b: P2[], x = 0) {
  const pos: number[] = [], index: number[] = [];
  a.forEach((p, i) => { pos.push(x, p[0], p[1], x, b[i][0], b[i][1]); if (i) { const k = i * 2; index.push(k - 2, k - 1, k + 1, k - 2, k + 1, k); } });
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  return facing(g);
}
/** Direção para dentro do tecido em cada ponto da linha (à direita de quem anda por ela). */
export const inward = (path: P2[], i: number): P2 => {
  const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
};
export const offset = (path: P2[], d: number | ((p: P2, i: number) => number)): P2[] =>
  path.map((p, i) => { const n = inward(path, i), k = typeof d === "number" ? d : d(p, i); return [p[0] + n[0] * k, p[1] + n[1] * k]; });
/** Contorno redondo com um pouco de onda. */
export const round = (c: P2, r: number, n = 22, wob = 0, seed = 1, flat = 1): P2[] =>
  Array.from({ length: n }, (_, k) => { const a = (k / n) * Math.PI * 2, q = r * (1 + wob * Math.sin(a * 3 + seed) + wob * 0.6 * Math.cos(a * 5 + seed * 2)); return [c[0] + Math.cos(a) * q, c[1] + Math.sin(a) * q * flat]; });
/** Pontos igualmente espaçados ao longo de uma linha: posição, direção para dentro e distância andada. */
export function walk(path: P2[], step: number, see: (p: P2, n: P2, s: number) => void) {
  let left = step / 2, gone = 0;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (!l) continue;
    const n: P2 = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
    while (left <= l) { see([mix(a[0], b[0], left / l), mix(a[1], b[1], left / l)], n, gone + left); left += step; }
    left -= l;
    gone += l;
  }
}

export type Depth = (x: number, y: number) => number;
/** Camadas de um bloco: a parte de trás fica; a da frente é a tampa que se abre. */
export function layers(kit: Kit, lid: T.Object3D, W = 9, X0 = -13, X1 = 13, ny = 150, face = 0, dz = 0) {
  return (name: string, lo: Depth, hi: Depth, color: string, look: Look, only?: "tampa" | "bloco", fine = false) => {
    // Com `dz`, a face do corte é dividida também na altura, para poder ser curvada.
    const m = kit.matter(color, look), tall = dz ? Math.max(1, Math.ceil((hi(face, 0) - lo(face, 0)) / dz)) : 1, make = (x0: number, x1: number, parent: T.Object3D) => kit.add(name, slab((u, v, w) => { const x = mix(x0, x1, u), y = mix(-W, W, v); return [x, y, mix(lo(x, y), hi(x, y), w)]; }, (parent === kit.root && only === "bloco") || fine ? 24 : 8, only === "bloco" || fine ? ny : Math.round(ny * 0.6), tall), m, parent);
    if (only !== "tampa") make(X0, face, kit.root);
    if (only !== "bloco") make(0.001, X1, lid);
    return m;
  };
}
/** Vasos cortados na face: a parede redonda e o sangue no meio. */
export function vessels(kit: Kit, list: { at: P2; r: number; vein?: boolean; back?: P3[] }[], x = 0.012, names: [red: string, blue: string] = ["Artéria", "Veia"]) {
  const red: { g: T.BufferGeometry; c?: T.Color | string }[] = [], blue: typeof red = [];
  for (const { at, r, vein, back } of list) {
    const c = cutTube([...(back ?? [[-0.5, at[0] + r, at[1]], [-0.2, at[0], at[1]]] as P3[]), [x, at[0], at[1]]], r, 14);
    (vein ? blue : red).push({ g: c.wall }, { g: c.blood, c: vein ? "#6a1c3a" : "#8a1a1e" });
  }
  if (red.length) kit.joined(names[0], red, kit.matter("#d8463d", { gloss: 0.4, soft: 0.45, grain: 6 }));
  if (blue.length) kit.joined(names[1], blue, kit.matter("#6b4788", { gloss: 0.4, soft: 0.45, grain: 6 }));
}
/** Feixes finos de colágeno espalhados na face, dentro de uma região. */
export function wool(kit: Kit, name: string, count: number, spot: () => P2 | null, { long = 0.3, thin = 0.01, color = "#f7ddd0", swirl = 1.4, x = 0.004 } = {}) {
  const parts: { g: T.BufferGeometry; c: T.Color }[] = [], rnd = kit.rnd;
  for (let i = 0; i < count; i++) {
    const p = spot();
    if (!p) continue;
    const a = (rnd() - 0.5) * swirl, l = long * (0.5 + rnd()), [y, z] = p;
    parts.push({ g: tube(curve([[x - thin, y - Math.cos(a) * l, z - Math.sin(a) * l], [x, y, z + l * 0.12 * (rnd() - 0.5)], [x - thin, y + Math.cos(a) * l, z + Math.sin(a) * l]], 7), thin * (0.5 + rnd() * 0.8), 5, { cap: 0 }), c: vary("#ffffff", 0.18, rnd) });
  }
  if (parts.length) kit.joined(name, parts, kit.matter(color, { soft: 0.6, grain: 9 }));
}
/** Glândulas em cacho, meio enterradas na face, com o ducto que sobe. */
export function glands(kit: Kit, name: string, centers: { at: P2; size: number; to?: P2 }[], color = "#c98fb0", r = 0.055) {
  const rnd = kit.rnd, sacs: Item[] = [], holes: Item[] = [], ducts: { g: T.BufferGeometry }[] = [];
  for (const { at, size, to } of centers) {
    for (let i = 0; i < Math.round((size / r) ** 2 * 1.5); i++) {
      const a = i * 2.39996, q = Math.sqrt((i + 0.5) / ((size / r) ** 2 * 1.5)) * size, y = at[0] + Math.cos(a) * q * 1.3, z = at[1] + Math.sin(a) * q * 0.8, k = r * (0.85 + rnd() * 0.35);
      sacs.push({ p: [-k * 0.45, y, z], s: k, c: vary("#ffffff", 0.22, rnd) });
      holes.push({ p: [k * 0.5, y, z], s: [k * 0.08, k * 0.2, k * 0.2] });
    }
    if (to) ducts.push({ g: tube(curve([[0.01, at[0], at[1]], [0.012, mix(at[0], to[0], 0.4) + size * 0.2, mix(at[1], to[1], 0.5)], [0.008, to[0], to[1]]], 24), r * 0.42, 8, { cap: 0 }) });
  }
  if (!sacs.length) return;
  kit.many(name, new T.SphereGeometry(1, 16, 12), kit.matter(color, { pebble: [r * 0.36, 0.7, 0.3], soft: 0.5, grain: 9, tone: 0.1 }), sacs);
  kit.many(name, new T.SphereGeometry(1, 9, 7), kit.matter("#5e2b46", { soft: 0.3 }), holes);
  if (ducts.length) kit.joined("Ducto da glândula", ducts, kit.matter("#e5b9ae", { soft: 0.6, grain: 9, gloss: 0.2 }));
}
export { circle };
