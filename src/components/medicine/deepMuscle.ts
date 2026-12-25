import * as T from "three";
import { Kit, blob, circle, curve, honeycomb, mix, redCell, smooth, strand, surface, tube, vary, type Item, type Look, type P2, type P3 } from "./deepKit";

/** Contração em ciclo: 0 relaxado, 1 encurtado. */
export const squeeze = (t: number) => {
  const f = (t / 5) % 1;
  return f < 0.35 ? smooth(f / 0.35) : f < 0.5 ? 1 : f < 0.9 ? 1 - smooth((f - 0.5) / 0.4) : 0;
};

/** Corte que se abre: some com o que passa da linha `x`. A linha é a da peça: nos órgãos ocos, a cena inteira vem virada. */
export function opening(kit: Kit, group: T.Group, from: number, to = 0) {
  const plane = new T.Plane(new T.Vector3(-1, 0, 0), from);
  group.traverse((o) => {
    if (o instanceof T.Mesh) (o.material as T.Material).clippingPlanes = [plane];
  });
  kit.lids.push((k) => {
    group.updateWorldMatrix(true, false);
    plane.setComponents(-1, 0, 0, mix(from, to, k)).applyMatrix4(group.matrixWorld);
    group.visible = k < 0.995;
  });
}

const TAU = Math.PI * 2;
/** Posições ao longo de X: um passo geral e alguns pontos a mais onde a forma muda depressa. */
export const grid = (x0: number, x1: number, n: number, extra: number[] = []) => [...Array.from({ length: n + 1 }, (_, i) => mix(x0, x1, i / n)), ...extra.filter((x) => x > x0 && x < x1)].sort((a, b) => a - b);
/** Um fio comprido ao longo de X: por onde passa, a grossura e, se for aberto, que parte da volta existe (0 é a frente, +Z, e cresce para +Y). */
export type Thread = { at: (x: number) => P2; r: number | ((x: number) => number); xs: number[]; sides?: number; c?: T.Color; arc?: P2; tint?: (x: number) => T.Color };
/** Muitos fios compridos numa malha só, sem pontas à vista: bem mais leve do que juntar tubos. */
export function threads(list: Thread[]) {
  let points = 0, faces = 0;
  for (const { xs, sides = 8 } of list) { points += xs.length * (sides + 1); faces += (xs.length - 1) * sides * 2; }
  const pos = new Float32Array(points * 3), nor = new Float32Array(points * 3), col = new Float32Array(points * 3), index = new Uint32Array(faces * 3), white = new T.Color("#ffffff");
  let v = 0, f = 0;
  for (const { at, r, xs, sides = 8, c = white, arc = [0, TAU], tint } of list) {
    const n = xs.length, mid = xs.map(at), size = xs.map((x) => (typeof r === "number" ? r : r(x)));
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), d = xs[b] - xs[a] || 1, dy = (mid[b][0] - mid[a][0]) / d, dz = (mid[b][1] - mid[a][1]) / d, dr = (size[b] - size[a]) / d, q = tint ? tint(xs[i]) : c;
      for (let k = 0; k <= sides; k++, v++) {
        const w = mix(arc[0], arc[1], k / sides), s = Math.sin(w), o = Math.cos(w), nx = -(dr + dy * s + dz * o), l = 1 / Math.hypot(nx, 1), j = v * 3;
        pos[j] = xs[i]; pos[j + 1] = mid[i][0] + s * size[i]; pos[j + 2] = mid[i][1] + o * size[i];
        nor[j] = nx * l; nor[j + 1] = s * l; nor[j + 2] = o * l;
        col[j] = q.r; col[j + 1] = q.g; col[j + 2] = q.b;
        if (i && k) { const p = v - sides - 1; index[f++] = p - 1; index[f++] = v; index[f++] = p; index[f++] = p - 1; index[f++] = v - 1; index[f++] = v; }
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(pos, 3));
  g.setAttribute("normal", new T.BufferAttribute(nor, 3));
  g.setAttribute("color", new T.BufferAttribute(col, 3));
  g.setIndex(new T.BufferAttribute(index, 1));
  return g;
}
/** Janela de cantos redondos na frente de um tubo: o meio, metade do comprimento e metade da abertura (em ângulo). `turn` é para que lado ela olha. */
export type Hatch = { mid: number; half: number; wide: number; turn?: number; soft?: number };
/** Luva ao longo de X com uma janela. `at` dá o ponto no ângulo `a`, a `out` da face de fora. `wall` é a luva, `lip` a beirada, `plug` o pedaço tirado e `edge` a linha do corte. */
export function sleeve(at: (x: number, a: number, out: number) => P3, x0: number, x1: number, { mid, half, wide, turn = 0, soft = 0.6 }: Hatch, thick: number, { around = 44, along = 60, ends = 20, lip = thick * 0.6 } = {}) {
  const spot = (t: number) => mid - half * Math.cos(Math.PI * t), open = (t: number) => wide * Math.max(0, Math.sin(Math.PI * t)) ** soft;
  const ring = (a: number, b: number, out: number, n: number) => surface(n, around, (u, v) => at(mix(a, b, u), turn + Math.PI + v * TAU, out));
  const middle = (out: number) => surface(along, around, (u, v) => { const h = open(u); return at(spot(u), turn + mix(h, TAU - h, v), out); });
  const edge = (t: number): P2 => { const k = t < 0.5 ? t * 2 : 2 - t * 2; return [spot(k), turn + (t < 0.5 ? 1 : -1) * open(k)]; };
  return {
    wall: [middle(0), middle(-thick), ring(x0, mid - half, 0, ends), ring(mid + half, x1, 0, ends), ring(mid - half * 1.5, mid - half, -thick, 3), ring(mid + half, mid + half * 1.5, -thick, 3)], edge,
    lip: tube(Array.from({ length: 96 }, (_, i) => { const [x, a] = edge(i / 96); return at(x, a, -thick / 2); }), lip, 7, { closed: true }),
    plug: surface(along, 26, (u, v) => { const h = open(u); return at(spot(u), turn + mix(-h, h, v), 0); }),
  };
}

// ---- Medidas do músculo, em µm. O feixe, a fibra e a miofibrila usam as mesmas contas: a mesma peça tem o mesmo tamanho nas cenas vizinhas.
/** Raio da fibra, quanto dela passa na frente da chegada, distância entre fibras, raio da miofibrila, sarcômero e onde fica a sua linha do meio. */
const FIBRE = 47, LIFT = 16, APART = 100, FIBRIL = 0.61, SARC = 2.2, MID = -0.46;
/** Faixas claras e escuras do sarcômero. `unit` é quantos µm tem uma unidade da cena. */
const stripes = (unit: number, dark: number): [number, number, number] => [SARC / unit, (SARC / 2 - MID) / unit, dark];
/** Sorteio que dá sempre o mesmo número para o mesmo lugar: a vizinhança se repete de uma cena para a outra. */
export const toss = (i: number, j: number, q: number) => { const v = Math.sin(i * 127.1 + j * 311.7 + q * 74.7 + 3.1) * 43758.5453; return v - Math.floor(v); };
type Cable = { y: number; z: number; r: number; row: number; side: number };
/** As fibras em volta da chegada, em camadas: a 0 é a da chegada, as negativas ficam na frente dela. */
export function cables(from: number, to: number, wide: number) {
  const list: Cable[] = [];
  for (let row = from; row < to; row++) for (let side = -wide; side <= wide; side++) {
    const own = !row && !side;
    list.push({ y: own ? 0 : (side + (Math.abs(row) % 2) * 0.5 + (toss(side, row, 1) - 0.5) * 0.08) * APART, z: LIFT - FIBRE - row * 87 + (own ? 0 : (toss(side, row, 2) - 0.5) * 9), r: own ? FIBRE : 44 + 4.5 * toss(side, row, 3), row, side });
  }
  return list;
}
/** Ondinha da fibra de colágeno em repouso, em µm: ela estica como uma mola antes de fazer força. */
export const crimp = (x: number) => 3 * (Math.cos((x * TAU) / 110) - 1);
/** Fibroblastos em fila nos vãos entre as fibras do tendão, em µm. */
export const tenders = () => Array.from({ length: 220 }, (_, i): P3 => [mix(-200, 860, (Math.floor(i / 8) + 0.4 * toss(i, 0, 12)) / 28), ((i % 8) - 3.5) * 100, LIFT - FIBRE + 21]);
/** Núcleos da fibra da chegada: distância ao longo dela e lado (0 é a frente). */
const CORES: P2[] = [[-66, 0.34], [-96, -0.3], [103, 0.5], [-54, 1.08], [34, 1.1], [66, -1.0], [-135, 0.2], [142, -0.2], [8, 0.87]];
/** Fiapos ondulados deitados numa superfície. `spot` sorteia o lugar; `turn` é quanto a direção foge de X. */
export function strays(kit: Kit, count: number, spot: () => P2 | null, lay: (x: number, y: number) => number, { long = 1, thin = 0.01, turn = 1, steps = 22 } = {}) {
  const out: { g: T.BufferGeometry; c: T.Color }[] = [], rnd = kit.rnd;
  for (let i = 0; i < count; i++) {
    const p = spot();
    if (!p) continue;
    const a = (rnd() - 0.5) * 2 * turn, l = long * (0.5 + rnd()), w = rnd() * TAU, b = l * (0.02 + 0.05 * rnd()), r = thin * (0.6 + 0.8 * rnd()), up = r * (0.4 + 1.4 * rnd());
    out.push({ g: tube(Array.from({ length: steps + 1 }, (_, n): P3 => { const k = n / steps, q = (k - 0.5) * l, m = b * Math.sin(k * 8 + w), x = p[0] + q * Math.cos(a) - m * Math.sin(a), y = p[1] + q * Math.sin(a) + m * Math.cos(a); return [x, y, lay(x, y) + up]; }), (q) => r * Math.min(1, 0.15 + 3.4 * Math.sqrt(q * (1 - q))), 5, { cap: 0 }), c: vary("#ffffff", 0.16, rnd) });
  }
  return out;
}

/** Tecido: fascículos compridos, deitados lado a lado. Um deles tem a capa aberta e mostra as fibras. Com `tendao`, são os feixes de colágeno. Unidade: 1 mm. */
export function fasciculo(kind: "musculo" | "tendao" = "musculo") {
  const cord = kind === "tendao", kit = new Kit(cord ? 41 : 11), rnd = kit.rnd, k = 1e-3, F = 0.56, axis = LIFT * k + 0.3 - F, lid = new T.Group(), hatch: Hatch = { mid: 0.06, half: 0.82, wide: 1.03, soft: 0.36 };
  kit.unit = 1e-3;
  kit.haze = 5;
  kit.back = cord ? "#5a4a3c" : "#40181a";
  kit.root.add(lid);
  const bundle = cord ? "Feixe de colágeno" : "Fascículo", unit = cord ? "Fibra de colágeno" : "Fibra muscular", wrap = cord ? "Capa do feixe" : "Perimísio";
  // Os feixes atravessam a cena de fora a fora. A capa de cada um é fina: as fibras aparecem marcadas por baixo.
  const film: Look = cord ? { grain: 4, tone: 0.06, bump: 0.22, rough: 0.55, soft: 0.45, lines: ["x", 0.05, 0.16], bands: [0.32, 0, 0.07] } : { grain: 5, tone: 0.16, bump: 0.3, rough: 0.6, soft: 0.4, lines: ["x", 0.1, 0.36] }, shade = cord ? "#e6dac6" : "#bb6558";
  const lanes: P3[] = [];
  for (let i = -6; i <= 6; i++) { const y = i * 1.17; if (i) lanes.push([y + 0.05 * (rnd() - 0.5), axis - 0.05 - 0.014 * y * y, kit.between(0.54, 0.585)]); lanes.push([y + 0.585, axis - 0.98 - 0.014 * y * y, 0.58]); }
  kit.add(bundle, threads(lanes.map(([y, z, r], i): Thread => ({ at: (x) => [y + 0.045 * (Math.sin(x * 0.55 + i * 1.7) - Math.sin(i * 1.7)), z + 0.03 * Math.sin(x * 0.42 + i * 2.3)], r: (x) => r * (1 + 0.025 * Math.sin(x * 1.3 + i)), xs: grid(-14, 14, 44), sides: 30, arc: [-2.3, 2.3], c: vary("#ffffff", 0.14, rnd) }))), kit.matter(shade, film));
  const { wall, lip, plug } = sleeve((x, a, out) => { const r = F + out + 0.006 * Math.sin(a * 4 + x * 1.1); return [x, Math.sin(a) * r, axis + Math.cos(a) * r]; }, -14, 14, hatch, 0.016, { around: 60, along: 70, ends: 26 });
  kit.joined(wrap, [...wall.map((g) => ({ g })), { g: lip, c: cord ? "#fffaf0" : "#ffd6c8" }], kit.matter(shade, { ...film, both: true }));
  kit.add(wrap, plug, kit.matter(shade, { ...film, both: true }), lid);
  opening(kit, lid, hatch.mid + hatch.half + 0.05, hatch.mid - hatch.half - 0.3);
  // As fibras: as de cima terminam em degraus, para mostrar quantas cabem num feixe. As do fundo seguem de ponta a ponta.
  const list = cables(-3, 2, 6).filter((w) => Math.hypot(w.y * k, w.z * k - axis) + w.r * k < F - 0.016), wave = (x: number) => (cord ? crimp(x / k) * k : 0);
  const meat = cord ? kit.matter("#f0eadf", { grain: 14, tone: 0.05, bump: 0.2, rough: 0.4, soft: 0.5, gloss: 0.25, dots: [0.004, 0.2], lines: ["x", 0.012, 0.13] }) : kit.matter("#a9473e", { grain: 16, tone: 0.16, bump: 0.25, rough: 0.5, soft: 0.4, dots: [0.0052, 0.45], lines: ["x", 0.024, 0.22], bands: stripes(1000, 0.34) });
  kit.add(unit, threads(list.filter((w) => w.row >= 0).map((w): Thread => ({ at: (x) => [w.y * k, w.z * k + wave(x)], r: w.r * k, xs: grid(-1.2, 1.3, cord ? 100 : 12), sides: cord ? 12 : 18, arc: [-2.1, 2.1], c: w.row || w.side ? vary("#ffffff", 0.22, rnd) : undefined }))), meat);
  const tip = (w: Cable) => (cord ? -0.19 : -0.03) + w.row * 0.185 - 0.08 * toss(w.side, w.row, 5), above = list.filter((w) => w.row < 0);
  kit.joined(unit, above.map((w) => ({ g: strand({ at: [w.y * k, w.z * k], r: Array.from({ length: 26 }, (_, i) => w.r * k * (1 + 0.035 * Math.cos((i / 26) * TAU * 3 + w.side) + 0.02 * Math.cos((i / 26) * TAU * 2 + w.row))) }, -1.2, tip(w), { dome: 0.16, steps: 3 }), c: vary("#ffffff", 0.22, rnd) })), meat);
  // Entre as fibras: capilares finos, ligados uns aos outros, e fiapos de colágeno.
  const seat = (LIFT - FIBRE) * k, top = (x: number, y: number) => { const q = y - Math.round(y / 0.1) * 0.1; return seat + Math.sqrt(Math.max(0, 0.047 ** 2 - q * q)); };
  const pipes: Thread[] = [];
  for (let i = -4; i < 4; i++) if (!cord || i % 3 === 0) pipes.push({ at: (x) => [(i + 0.5) * 0.1 + 0.005 * Math.sin(x * 9 + i * 2), seat + 0.027 + 0.005 * Math.sin(x * 7 + i)], r: 0.0042, xs: grid(-1.15, 1.25, 60), sides: 7, c: new T.Color(i % 3 ? "#ffffff" : "#c9b4ff") });
  kit.add("Capilar", threads(pipes), kit.matter("#d8302c", { grain: 40, gloss: 0.4, soft: 0.5 }));
  if (!cord) kit.joined("Capilar", Array.from({ length: 13 }, (_, i) => { const y = ((i * 3) % 7) - 3, x = mix(-0.2, 0.82, i / 12); return { g: tube(Array.from({ length: 15 }, (_, n): P3 => { const a = mix(-1.25, 1.25, n / 14); return [x + 0.045 * (n / 14) + 0.006 * Math.sin(n * 0.8 + i), y * 0.1 + Math.sin(a) * 0.0525, seat + Math.cos(a) * 0.0525]; }), 0.0036, 6) }; }).filter((_, i) => ((i * 3) % 7) - 3), kit.matter("#d8302c", { grain: 40, gloss: 0.4, soft: 0.5 }));
  const inside = (): P2 => [kit.between(-0.15, 0.86), kit.between(-0.43, 0.43)];
  // No tendão os fiapos correm quase todos com as fibras, finos e claros: grossos e cruzados, de perto pareciam riscos borrados.
  const fibrils = strays(kit, cord ? 110 : 150, inside, top, cord ? { long: 0.2, thin: 0.0006, turn: 0.16, steps: 14 } : { long: 0.24, thin: 0.0009, turn: 0.45, steps: 14 }), sheath = fibrils.map(({ g }): P3 => { const p = g.attributes.position, i = Math.floor(p.count / 2); return [p.getX(i), p.getY(i), p.getZ(i)]; }), fat: P3[] = [];
  kit.joined(cord ? wrap : "Endomísio", fibrils, kit.matter(cord ? "#fffaf0" : "#f3dccf", { soft: cord ? 0.25 : 0.5 }));
  if (cord) {
    // Fibroblastos achatados, em fila entre as cordas.
    kit.many("Fibroblasto", blob([0.02, 0.0036, 0.003], 0.1, 3, 10, 6), kit.matter("#7a5aa8", { soft: 0.6 }), tenders().map(([x, y, z]) => ({ p: [x * k, y * k, z * k] as P3 })));
  } else {
    const oval = (x: number, w: Cable, a: number): Item => ({ p: [x, w.y * k + Math.sin(a) * w.r * k, w.z * k + Math.cos(a) * w.r * k], spin: -a });
    kit.many("Núcleo da fibra", new T.SphereGeometry(1, 10, 7).scale(0.0075, 0.0029, 0.0014), kit.matter("#6b4aa8", { soft: 0.6 }), list.filter((w) => w.row <= 0).flatMap((w) => w.row || w.side ? Array.from({ length: 11 }, (_, i) => oval(w.row ? tip(w) - 0.03 - i * 0.05 : mix(-0.3, 0.9, (i + rnd()) / 11), w, kit.between(-1.2, 1.2))) : CORES.map(([x, a]) => oval(x * k, w, a))));
  }
  // Nos vãos entre os feixes passam os vasos, o nervo e a gordura.
  const lead = (name: string, y: number, z: number, r: number, color: string) => kit.add(name, threads([{ at: (x) => [y + 0.02 * Math.sin(x * 1.1 + y * 9), z + 0.012 * Math.sin(x * 1.7)], r, xs: grid(-14, 14, 120), sides: 16 }]), kit.matter(color, { grain: 9, gloss: 0.35, rough: 0.45, soft: 0.4 }));
  lead("Arteríola", 0.585, -0.02, 0.055, "#d2372f");
  lead("Vênula", 0.6, 0.115, 0.066, "#6d2a45");
  // O nervo é um feixe de fios: de perto se veem as linhas deles.
  kit.add("Nervo", threads([0, 1, 2, 3, 4, 5, 6].map((i): Thread => { const a = (i / 6) * TAU, d = i ? 0.031 : 0; return { at: (x) => [0.49 + 0.02 * Math.sin(x * 1.1 + 4.3) + d * Math.cos(a + x * 0.25), 0.182 + 0.012 * Math.sin(x * 1.7) + d * Math.sin(a + x * 0.25)], r: 0.0185, xs: grid(-14, 14, 120), sides: 9, c: vary("#ffffff", 0.12, rnd) }; })), kit.matter("#e9cd83", { grain: 12, gloss: 0.25, rough: 0.5, soft: 0.5, tone: 0.1 }));
  const over = (x: number, y: number, z: number, r: number, from: number, to: number) => ({ g: tube(Array.from({ length: 24 }, (_, n): P3 => { const q = n / 23, a = mix(from, to, q); return [x + 0.22 * q + 0.03 * Math.sin(q * 7), y + Math.sin(a) * r, z + Math.cos(a) * r]; }), (q) => 0.013 * (1 - 0.6 * q), 7) });
  const [ly, lz, lr] = lanes.find(([y]) => Math.abs(y - 1.17) < 0.1)!;
  kit.joined("Arteríola", [over(-0.25, ly, lz, lr + 0.012, -1.15, 0.3), over(0.75, ly, lz, lr + 0.012, -1.15, 0.5), over(-1.35, ly, lz, lr + 0.012, -1.15, 0.2), over(-1.2, 0, axis, F + 0.012, 1.0, -0.6), over(1.0, 0, axis, F + 0.012, 1.0, -0.3), over(-2.3, 0, axis, F + 0.012, 1.0, -0.6)], kit.matter("#cf3a35", { gloss: 0.3, soft: 0.45 }));
  kit.joined("Gordura", Array.from({ length: 26 }, (_, i) => { const s = kit.between(0.05, 0.085), p: P3 = [mix(-5, 5, (i + rnd() * 0.8) / 26), -0.585 + 0.05 * (rnd() - 0.5), 0]; fat.push([p[0], p[1] + s * 0.3, p[2] + s * 0.9]); return { g: blob([s * 1.5, s, s], 0.1, i, 16, 11).translate(...p), c: vary("#ffffff", 0.12, rnd) }; }), kit.matter("#efc96a", { pebble: [0.055, 0.9, 0.3], soft: 0.5, gloss: 0.25, tone: 0.08, grain: 6 }));
  const crest = (_: number, y: number) => Math.max(...lanes.map(([a, z, r]) => z + Math.sqrt(Math.max(0, r * r - (y - a) ** 2))), axis + Math.sqrt(Math.max(0, F * F - y * y)));
  kit.joined("Perimísio", strays(kit, 260, () => { const x = kit.between(-4, 4), y = kit.between(-2.6, 2.6); return Math.abs(y) < 0.56 && x > -1.35 && x < 1.45 ? null : [x, y]; }, crest, { long: 1.1, thin: 0.0032, turn: 0.4 }), kit.matter(cord ? "#fbf4e8" : "#f0cdbf", { soft: 0.5, grain: 8 }));
  const second = list.find((w) => !w.row && w.side === -2)!;
  kit.mark(unit, 0.3, second.y * k, second.z * k + second.r * k);
  kit.mark(bundle, -0.25, 0.86, crest(0, 0.86));
  // A capa e o vasinho dela, inteiros, logo ao lado da janela.
  kit.mark(wrap, 1.0, Math.sin(-0.4) * F, axis + Math.cos(-0.4) * F);
  const vein = pipes[cord ? pipes.length - 1 : 2]; kit.mark("Capilar", 0.42, vein.at(0.42)[0], seat + 0.034);
  const nerve = -0.3; kit.mark("Nervo", nerve, 0.49 + 0.02 * Math.sin(nerve * 1.1 + 4.3), 0.182 + 0.05);
  const bow = 1.0 + 0.11 + 0.03 * Math.sin(3.5), lift = F + 0.024; kit.mark("Arteríola", bow, Math.sin(0.35) * lift, axis + Math.cos(0.35) * lift);
  if (!cord) {
    const [film0] = [...sheath].sort((a, b) => Math.hypot(a[0] - 0.5, a[1] + 0.12) - Math.hypot(b[0] - 0.5, b[1] + 0.12));
    kit.mark("Endomísio", ...film0);
    const [lump] = [...fat].sort((a, b) => Math.abs(a[0] - 0.25) - Math.abs(b[0] - 0.25));
    kit.mark("Gordura", ...lump);
  }
  return kit;
}
/** Luva solta em volta de um contorno, aberta nas duas pontas. */
export function loose(o: { at: P2; r: number[] }, gap: number, x0: number, x1: number, ragged = 0.05, sway = 0, seed = 1) {
  const n = o.r.length;
  return surface(14, n * 2, (u, v) => {
    const k = v * n, a = v * Math.PI * 2, i = Math.floor(k) % n, r = mix(o.r[i], o.r[(i + 1) % n], k - Math.floor(k)) + gap;
    const end = x1 + ragged * (Math.sin(a * 3 + o.at[0] * 9) + 0.6 * Math.sin(a * 7 + 1));
    const x = mix(x0, end, u ** 0.6);
    return [x, o.at[0] + Math.cos(a) * r + sway * Math.sin(x * 0.7 + seed), o.at[1] + Math.sin(a) * r + sway * Math.cos(x * 0.53 + seed * 2.1)];
  });
}

/** Célula: uma fibra muscular comprida, aberta de um lado: por dentro ela é só miofibrila. Unidade: 10 µm. */
export function fibra() {
  const kit = new Kit(23), rnd = kit.rnd, k = 0.1, R = FIBRE * k, zc = (LIFT - FIBRE) * k, thick = 0.2, step = 0.128, r = FIBRIL * k, lid = new T.Group(), hatch: Hatch = { mid: 1.8, half: 5.4, wide: 0.78, soft: 0.34 };
  kit.unit = 1e-5;
  kit.haze = 26;
  kit.back = "#401816";
  kit.root.add(lid);
  // Membrana da fibra: por baixo dela aparecem as listras das miofibrilas.
  const skin: Look = { grain: 2.2, tone: 0.1, bump: 0.16, rough: 0.46, soft: 0.45, gloss: 0.12, bands: stripes(10, 0.36), lines: ["x", step, 0.2] }, red = "#b75449";
  const at = (x: number, a: number, out: number): P3 => { const q = R + out + 0.05 * Math.sin(a * 3 + x * 0.5) + 0.03 * Math.sin(a * 5 - x * 0.8); return [x, Math.sin(a) * q, zc + Math.cos(a) * q]; };
  const { wall, lip, plug } = sleeve(at, -45, 45, hatch, thick, { around: 64, along: 72, ends: 26, lip: 0.07 });
  kit.joined("Sarcolema", [...wall.map((g) => ({ g })), { g: lip, c: "#ffd9cd" }], kit.matter(red, { ...skin, both: true }));
  kit.add("Sarcolema", plug, kit.matter(red, { ...skin, both: true }), lid);
  opening(kit, lid, hatch.mid + hatch.half + 0.1, hatch.mid - hatch.half - 0.6);
  // Miofibrilas: as do fundo correm de ponta a ponta; as de cima terminam em degraus e mostram o corte.
  const rod = kit.matter("#bd574c", { grain: 9, tone: 0.12, bump: 0.12, rough: 0.46, soft: 0.45, bands: stripes(10, 0.55), dots: [0.0125, 0.3] }), bed = (y: number) => -0.022 - 0.022 * y * y, long: Thread[] = [], steps: { g: T.BufferGeometry; c: T.Color }[] = [], ends: P3[] = [];
  for (let j = 0; j < 2; j++) for (let i = -29; i <= 29; i++) { const y = (i + j * 0.5) * step, z = bed(y) - j * 0.111, own = !i && !j; if (Math.abs(y) < 3.75) long.push({ at: (x) => [y + (own ? 0 : 0.012 * Math.sin(x * 0.7 + i)), z], r, xs: grid(-2.2, 7.9, 12), sides: 9, arc: [-2.2, 2.2], c: own ? undefined : vary("#ffffff", 0.22, rnd) }); }
  for (let l = 1; l < 14; l++) for (let i = -27; i <= 27; i++) {
    const y = (i + (l % 2) * 0.5) * step, z = bed(y) + l * 0.111;
    if (Math.hypot(y, z - zc) > R - thick - r) continue;
    const x = -1.2 - 1.9 * (l / 12) ** 0.8 + 0.17 * Math.sin(y * 2.1 + l * 0.8) + 0.14 * (rnd() - 0.5);
    steps.push({ g: strand(circle(r, 7, [y, z]), -4.3, x, { dome: 0.3, steps: 2 }), c: vary("#ffffff", 0.22, rnd) });
    ends.push([x, y, z]);
  }
  kit.add("Miofibrila", threads(long), rod);
  kit.joined("Miofibrila", steps, rod);
  // Mitocôndrias nos vãos: são elas que dão a energia.
  const pills: Item[] = [];
  for (let i = 0; i < 190; i++) { const y = (Math.floor(kit.between(-26, 26)) + 0.5) * step, x = kit.between(-0.9, 6.9); if (Math.hypot(x, y * 2) > 0.7) pills.push({ p: [x, y, bed(y) + 0.036], s: [0.11 + rnd() * 0.12, 0.036, 0.036], c: vary("#ffffff", 0.24, rnd) }); }
  for (let i = 0; i < 110; i++) { const [x, y, z] = ends[Math.floor(rnd() * ends.length)]; pills.push({ p: [x - 0.1 - 0.1 * rnd(), y + step / 2, z + 0.036], s: [0.1 + rnd() * 0.06, 0.034, 0.034], c: vary("#ffffff", 0.24, rnd) }); }
  kit.many("Mitocôndria", blob([1, 1, 1], 0.05, 2, 9, 6), kit.matter("#e59a3f", { grain: 14, soft: 0.6 }), pills);
  // Retículo sarcoplasmático: a rede que abraça cada miofibrila e guarda o cálcio.
  const net: { g: T.BufferGeometry }[] = [], q = r + 0.012, mid = MID * k;
  for (let i = 5; i < 14; i++) {
    const y = i * step, z = bed(y), from = 1.0 + 0.3 * toss(i, 0, 1), to = 5.4 + 0.5 * toss(i, 0, 2), hoop = (x: number, a: number): P3 => [x, y + Math.sin(a) * q, z + Math.cos(a) * q];
    for (let n = Math.ceil((from - mid) / (SARC * k)); mid + n * SARC * k < to; n++) for (const s of [-0.08, 0.08]) net.push({ g: tube(Array.from({ length: 7 }, (_, j) => hoop(mid + n * SARC * k + s, mix(-1.45, 1.45, j / 6))), 0.0105, 4) });
    for (const a of [-1.0, -0.35, 0.35, 1.0]) net.push({ g: tube(Array.from({ length: 50 }, (_, j) => { const x = mix(from, to, j / 49); return hoop(x, a + 0.17 * Math.sin(x * 14 + a * 5)); }), 0.0075, 4) });
  }
  kit.joined("Retículo sarcoplasmático", net, kit.matter("#8fc4dd", { soft: 0.7, grain: 6 }));
  // Fibras vizinhas, compridas como esta, e os núcleos logo abaixo da membrana.
  const others = cables(0, 3, 4).filter((w) => w.row || w.side), cores: Item[] = CORES.map(([x, a]) => ({ p: at(x * k, a, -0.02), spin: -a }));
  kit.add("Fibra muscular", threads(others.map((w): Thread => ({ at: () => [w.y * k, w.z * k], r: (x) => w.r * k + 0.05 * Math.sin(x * 0.5 + w.side), xs: grid(-45, 45, 18), sides: 30, arc: [-2.2, 2.2], c: vary("#ffffff", 0.16, rnd) }))), kit.matter(red, skin));
  for (const w of others) if (!w.row) for (let i = 0; i < 7; i++) { const a = kit.between(-1.1, 1.1); cores.push({ p: [mix(-22, 22, (i + rnd()) / 7), w.y * k + Math.sin(a) * w.r * k, w.z * k + Math.cos(a) * w.r * k], spin: -a }); }
  kit.many("Sarcolema", new T.SphereGeometry(1, 14, 8).scale(1.15, 0.42, 0.2), kit.matter("#cf7a6c", { alpha: 0.46, soft: 0.8 }), cores).renderOrder = 2;
  kit.many("Núcleo da fibra", new T.SphereGeometry(1, 12, 8).scale(0.75, 0.29, 0.15), kit.matter("#6b4aa8", { grain: 5, tone: 0.3, bump: 0.3, soft: 0.6 }), cores);
  // Capilares deitados na fibra, com as hemácias em fila.
  const crest = (y: number, up = 0) => zc + Math.sqrt(Math.max(0, (R + up) ** 2 - y * y));
  const lanes = [[-4.5, -4.35, -4.0, -4.1, -4.5], [4.75, 4.6, 4.45, 4.6, 4.8]].map((ys) => curve(ys.map((y, i): P3 => [[-45, -12, 0, 11, 45][i], y, crest(y, 0.5)]), 110));
  kit.joined("Capilar", lanes.map((g) => ({ g: tube(g, 0.44, 16, { cap: 0 }) })), kit.matter("#f0a49a", { alpha: 0.36, soft: 1, both: true, rough: 0.3, gloss: 0.4, grain: 3 })).renderOrder = 4;
  lanes.forEach((lane, i) => kit.stream("Hemácia", redCell(0.36, 13, 6), kit.matter("#c5222b", { grain: 3, soft: 0.5, gloss: 0.35 }), lane, 36, 0.011 + i * 0.002, { spread: 0.03, loose: 0.1 }));
  // Endomísio: fios finos de colágeno por cima da membrana.
  kit.joined("Endomísio", strays(kit, 170, () => { const x = kit.between(-16, 18), y = kit.between(-3.2, 3.2); return x > -5.6 && x < 9.4 ? null : [x, y]; }, (_, y) => crest(y), { long: 3, thin: 0.018, turn: 0.55, steps: 15 }), kit.matter("#f1d6c9", { soft: 0.5, grain: 5 }));
  // Cada nome cai em cima da sua peça e dentro da primeira vista: a miofibrila longe das mitocôndrias, a membrana e o núcleo na beirada da janela.
  const away = (x: number) => Math.min(...pills.map(({ p }) => Math.hypot(p[0] - x, (p[1] - 0) * 3))), clear = Array.from({ length: 25 }, (_, i) => 0.6 + i * 0.1).sort((a, b) => away(b) - away(a))[0];
  const power = pills.map(({ p }) => p as P3).sort((a, b) => Math.hypot(a[0] - 2, a[1] + 1.7) - Math.hypot(b[0] - 2, b[1] + 1.7))[0];
  kit.mark("Miofibrila", clear, 0, r - 0.022);
  kit.mark("Sarcolema", ...at(-2.3, 0.88, 0.02));
  kit.mark("Núcleo da fibra", ...at(1, 0.88, 0.13));
  kit.mark("Mitocôndria", power[0], power[1], power[2] + 0.03);
  kit.mark("Retículo sarcoplasmático", 3.4, 8 * step, bed(8 * step) + 0.07);
  kit.mark("Capilar", 1.2, -4.02, crest(4.02, 0.94));
  return kit;
}

/** Dentro da célula: o sarcômero de uma miofibrila, deslizando. Unidade: 100 nm. */
export function sarcomero() {
  const kit = new Kit(31);
  kit.unit = 1e-7;
  kit.haze = 30;
  kit.back = "#33171c";
  const rnd = kit.rnd, R = FIBRIL * 10, cz = -2.2, step = 0.46, M = MID * 10, lid = new T.Group();
  kit.root.add(lid);
  // A frente se abre na chegada: só ficam os filamentos de trás do corte.
  const thick = honeycomb(R, R, step, 0, rnd).map(([y, z]) => [y, z - 0.23] as P2).filter(([y, z]) => { const d = Math.hypot(y, z - cz); return d < R && z <= 0.05 && (z > -1.7 || (y > 0 && d > R - 0.9)); });
  const thin: P2[] = [];
  for (const [y, z] of thick) thin.push([y, z + step * 0.577], [y + step / 2, z + step * 0.289]);
  const slim = thin.filter(([, z]) => z <= 0.12);
  // A miofibrila segue para fora da tela, um sarcômero atrás do outro. Quando encurta, cada peça anda conforme a distância até o meio: `n` conta meios sarcômeros.
  const moving: [T.Group, number][] = [], link = (n: number) => { const g = new T.Group(); kit.root.add(g); moving.push([g, n]); return g; };
  const thickGeo = strand(circle(0.082, 7), -8, 8, { dome: 1.6 }), plain = strand(circle(0.082, 5), -8, 8, { dome: 0.8, steps: 1 }), thickMat = kit.matter("#7b4fae", { soft: 0.55, grain: 7, tone: 0.18, rough: 0.4 });
  const headGeo = new T.SphereGeometry(1, 6, 4), farGeo = new T.OctahedronGeometry(1), headMat = kit.matter("#b98be6", { soft: 0.6, grain: 3 }), lineGeo = new T.CylinderGeometry(0.03, 0.03, step, 5), lineMat = kit.matter("#cfb8ee", { soft: 0.5 });
  for (let n = -4; n <= 4; n += 2) {
    const g = link(n), x0 = M + n * 11, heads: Item[] = [];
    kit.many("Miosina · filamento grosso", n ? plain : thickGeo, thickMat, thick.map(([y, z]) => ({ p: [x0, y, z] })), g);
    if (Math.abs(n) > 2) continue;
    kit.many("Linha M", lineGeo, lineMat, thick.map(([y, z]) => ({ p: [x0, y, z + step * 0.29] })), g);
    // Cabeças da miosina, só nas primeiras camadas.
    for (const [y, z] of thick) if (z >= -0.36) for (let k = 0; k < 74; k++) {
      const x = x0 + (k < 37 ? -1.1 - k * 0.187 : 1.1 + (k - 37) * 0.187), a = k * 2.094 + (k % 3) * 0.35;
      heads.push({ p: [x, y + Math.cos(a) * 0.115, z + Math.sin(a) * 0.115], x: [k < 37 ? 0.7 : -0.7, Math.cos(a), Math.sin(a)], s: [0.075, 0.036, 0.036] });
    }
    kit.many("Cabeça da miosina", n ? farGeo : headGeo, headMat, heads, g);
  }
  // Discos Z: neles se prendem os filamentos finos dos dois lados.
  const thinGeo = strand(circle(0.04, 5), 0, 10, { dome: 1 }), slimGeo = strand(circle(0.04, 4), 0, 10, { dome: 0, steps: 1 }), thinMat = kit.matter("#ef9a4b", { soft: 0.6, grain: 9, tone: 0.2 });
  const disc = surface(8, 40, (u, v) => {
    const a = v * Math.PI * 2, r = R * u, zig = 0.13 * Math.sin(a * 24) * u;
    return [zig, Math.cos(a) * r, Math.min(0.1, Math.sin(a) * r + cz)];
  });
  const plate = kit.matter("#e8d38a", { both: true, soft: 0.5, grain: 4, tone: 0.3, bump: 0.4 }), spring = kit.matter("#8fd6c2", { soft: 0.6 });
  let right = kit.root as T.Object3D;
  for (let n = -3; n <= 3; n += 2) {
    const g = link(n), z0 = M + n * 11;
    if (n === 1) right = g;
    kit.add("Disco Z", disc, plate, g).position.x = z0;
    for (const sign of [1, -1]) {
      kit.many("Actina · filamento fino", Math.abs(n) === 1 ? thinGeo : slimGeo, thinMat, slim.map(([y, z]) => ({ p: [z0, y, z], x: [sign, 0, 0] })), g);
      // Molas de titina entre o disco Z e o filamento grosso.
      if (Math.abs(n) === 1) kit.joined("Titina", thick.filter(([, z]) => z > -0.36).map(([y, z]) => ({ g: tube(Array.from({ length: 34 }, (_, k): P3 => [z0 + sign * k * 0.097, y + 0.035 * Math.cos(k * 1.4), z + 0.035 * Math.sin(k * 1.4)]), 0.012, 3) })), spring, g);
    }
  }
  // Mais no fundo os filamentos se repetem: uma parede escura fecha o vão.
  kit.add("Miofibrila", surface(4, 10, (u, v) => { const y = mix(5.6, -5.6, v); return [mix(-75, 70, u), y, -2.3 - 0.02 * y * y]; }), kit.matter("#4a2440", { grain: 2, tone: 0.2, rough: 0.9, soft: 0.2, lines: ["x", 0.23, 0.5], both: true }));
  // Fechada, ela é igual às vizinhas: um cordão listrado.
  const cord: Look = { bands: stripes(0.1, 0.5), grain: 1.5, tone: 0.16, bump: 0.2, soft: 0.4, rough: 0.5, lines: ["x", 0.34, 0.26] };
  kit.add("Miofibrila", surface(8, 40, (u, v) => { const a = mix(1.32, -1.32, v); return [mix(-75, 70, u), Math.sin(a) * (R + 0.12), cz + Math.cos(a) * (R + 0.12)]; }), kit.matter("#bd574c", { ...cord, both: true }), lid);
  opening(kit, lid, 48, -60);
  const beside: P2[] = [[12.8, -2.5], [-12.8, -2.5], [25.6, -3.6], [-25.6, -3.6], [6.4, -13.3], [-6.4, -13.3], [19.2, -13.6], [-19.2, -13.6], [32, -14], [-32, -14], [0, -24.4], [12.8, -24.4], [-12.8, -24.4], [25.6, -24.6], [-25.6, -24.6]];
  kit.add("Miofibrila", threads(beside.map(([y, z], i): Thread => ({ at: (x) => [y + 0.12 * Math.sin(x * 0.07 + i), z], r: R, xs: grid(-110, 110, 18), sides: 36, arc: [-2.6, 2.6], c: vary("#ffffff", 0.18, rnd) }))), kit.matter("#bd574c", cord));
  // Bolsas de cálcio (retículo) e mitocôndrias nos vãos entre as miofibrilas.
  const wrap: { g: T.BufferGeometry }[] = [];
  for (let i = 0; i < 26; i++) {
    const a = 0.25 + (i / 25) * (Math.PI - 0.5), y = Math.cos(a) * (R + 0.35), z = cz + Math.sin(a) * (R + 0.35);
    if (z > 0.5) continue;
    wrap.push({ g: tube(Array.from({ length: 150 }, (_, k): P3 => [-42 + k * 0.56, y + 0.22 * Math.sin(k * 0.9 + i * 2), z + 0.2 * Math.cos(k * 0.8 + i)]), 0.14, 6) });
  }
  kit.joined("Retículo sarcoplasmático", wrap, kit.matter("#7fb8d6", { soft: 0.6, grain: 2 }));
  kit.many("Mitocôndria", blob([1, 1, 1], 0.06, 5, 20, 14), kit.matter("#dc8f3c", { grain: 0.8, tone: 0.25, bump: 0.3, soft: 0.5 }), [{ p: [-15, 6.9, 1.6], s: [6.5, 1.5, 1.4] }, { p: [9, 7.0, 1.5], s: [6, 1.4, 1.4] }, { p: [3, -6.9, 1.6], s: [7, 1.5, 1.4] }, { p: [-24, -7, 1.6], s: [6, 1.4, 1.4] }, { p: [30, 6.9, 1.6], s: [7, 1.5, 1.4] }]);
  kit.ticks.push((t) => { const d = squeeze(t) * 2; for (const [g, n] of moving) g.position.x = -n * d; });
  kit.pin("Actina · filamento fino", right, 5.4, 1.2, 0.1);
  kit.mark("Miosina · filamento grosso", -2.6, 0.9, 0.12);
  kit.pin("Disco Z", right, M + 11, -2.6, 0.12);
  kit.mark("Linha M", M, -1.6, 0.1);
  kit.pin("Titina", right, 5.6, -1.1, 0.12);
  kit.mark("Retículo sarcoplasmático", -9, 6.1, -0.8);
  kit.mark("Mitocôndria", 7, 7, 2.9);
  kit.mark("Miofibrila", -8, -12.8, 3.6);
  return kit;
}

/** Hélice de actina: cada bolinha é uma proteína. Unidade: 1 nm. */
export function actin(from: number, to: number, y: number, z: number, phase = 0): Item[] {
  const out: Item[] = [];
  for (let i = Math.ceil(from / 2.75); i * 2.75 <= to; i++) {
    const a = i * ((-166.7 * Math.PI) / 180) + phase;
    out.push({ p: [i * 2.75, y + Math.cos(a) * 1.9, z + Math.sin(a) * 1.9], spin: a });
  }
  return out;
}
export const groove = (from: number, to: number, y: number, z: number, turn: number, r = 3.3): P3[] =>
  Array.from({ length: Math.ceil((to - from) / 1.5) + 1 }, (_, i) => {
    const x = from + i * 1.5, a = (x / 2.75) * ((-166.7 * Math.PI) / 180 + Math.PI) + turn;
    return [x, y + Math.cos(a) * r, z + Math.sin(a) * r];
  });

/** Molécula: a cabeça da miosina puxa a actina. Unidade: 1 nm.
 *  No músculo liso não há troponina: o cálcio liga na calmodulina, e é ela que manda armar a miosina. */
export function actinaMiosina(smoothMuscle = false) {
  const kit = new Kit(41);
  kit.unit = 1e-9;
  kit.haze = 60;
  kit.back = "#3b2b40";
  const rnd = kit.rnd, base = -17.5;
  const rope = new T.Group();
  kit.root.add(rope);
  const ball = blob([2.65, 2.75, 2.65], 0.13, 3, 24, 18);
  const orange = kit.matter("#ef9447", { grain: 0.9, tone: 0.2, bump: 0.45, soft: 0.5, rough: 0.45 });
  const beads = actin(-95, 95, 2.4, 0, 1.2);
  kit.many("Actina", ball, orange, beads.map((i) => ({ ...i, c: vary("#ffffff", 0.22, rnd) })), rope);
  const teal = kit.matter("#4cc0ae", { grain: 0.8, soft: 0.6, bump: 0.2 });
  for (const s of [0, Math.PI]) kit.add("Tropomiosina", tube(groove(-95, 95, 2.4, 0, 0.35 + s), 0.95, 8), teal, rope);
  const tn: Item[] = [], ca: Item[] = [];
  for (const s of [0, Math.PI]) for (let k = -2; k <= 2; k++) {
    const g = groove(k * 38.5 + 8, k * 38.5 + 9, 2.4, 0, 0.35 + s, 4.7)[0];
    tn.push({ p: g });
    ca.push({ p: [g[0] + 1.6, g[1] + 0.9, g[2] + 1.9] });
  }
  const lime = kit.matter("#7df06d", { glow: 0.35, soft: 0.6 }), ion = new T.SphereGeometry(0.62, 16, 12), bells: T.Group[] = [];
  if (!smoothMuscle) {
    kit.many("Troponina", blob([3.1, 1.7, 1.8], 0.2, 8), kit.matter("#f2d060", { grain: 0.9, soft: 0.5, bump: 0.35 }), tn, rope);
    kit.many("Cálcio", ion, lime, ca, rope);
  } else {
    // Calmodulina: dois lobos ligados por uma ponte, cada lobo com dois cálcios.
    const yolk = kit.matter("#f2d060", { grain: 0.9, soft: 0.5, bump: 0.3 });
    for (const [x, y, z, a] of [[-7.5, -9.5, 7.5, 0.5], [26, -7, 6.5, -0.4], [-36, -11, 7, 0.9], [44, -12, -5, 0.2], [-22, 13, -6, 1.2]]) {
      const g = new T.Group();
      g.position.set(x, y, z);
      g.rotation.z = a;
      kit.root.add(g);
      kit.joined("Calmodulina", [{ g: blob([1.35, 1.15, 1.1], 0.16, 4, 20, 14).translate(-2.1, 0, 0) }, { g: blob([1.35, 1.15, 1.1], 0.16, 7, 20, 14).translate(2.1, 0, 0) }, { g: tube([[-1.4, 0, 0], [0, 0.18, 0], [1.4, 0, 0]], 0.42, 8) }], yolk, g);
      kit.many("Cálcio", ion, lime, ([[-2.9, 0.6, 0.8], [-1.5, -0.7, 0.95], [1.5, 0.7, 0.95], [2.9, -0.6, 0.8]] as P3[]).map((p) => ({ p, s: 0.72 })), g);
      bells.push(g);
    }
  }
  // Filamento grosso: feixe de caudas enroladas.
  const purple = kit.matter("#7a4cb3", { grain: 0.6, tone: 0.2, bump: 0.35, soft: 0.5 });
  const tails: { g: T.BufferGeometry }[] = [];
  for (let i = 0; i < 16; i++) {
    const a0 = (i / 16) * Math.PI * 2;
    tails.push({ g: tube(Array.from({ length: 70 }, (_, k): P3 => { const x = -100 + k * 2.9, a = a0 + x * 0.018; return [x, base - 5 + Math.cos(a) * 5.4, Math.sin(a) * 5.4]; }), 1.25, 7) });
  }
  kit.joined("Miosina", tails, purple);
  // Em volta há muitos outros fios. Cortado de través, o conjunto é uma colmeia: cada fio fino fica entre três grossos.
  const side = 22.5, far: { g: T.BufferGeometry; c: T.Color }[] = [], bold: { g: T.BufferGeometry; c: T.Color }[] = [], beans: Item[] = [], heads: Item[] = [];
  for (let i = -5; i <= 5; i++) for (let j = -6; j <= 0; j++) for (const [shift, fat] of [[-side, true], [0, false], [side, false]] as [number, boolean][]) {
    const odd = Math.abs(j) % 2, stir = smoothMuscle ? 7 : 0, y = shift + i * side * 3 + odd * side * 1.5 + (j ? stir * (rnd() - 0.5) : 0), z = j * side * 0.866 + (j ? stir * (rnd() - 0.5) : 0);
    // Os dois da frente já estão desenhados; e nada fica no caminho deles.
    if (!j && y > -30 && y < 3) continue;
    if (y > 62 - z * 0.3 || y < -78 + z * 0.9) continue;
    const dim = new T.Color("#ffffff").multiplyScalar(mix(0.8, 0.42, Math.min(1, -z / 100))), turn = rnd() * 6.283, x0 = -230, x1 = 110;
    if (fat) {
      const yy = y + (j ? 0 : base - 5 + side);
      bold.push({ g: tube([[x0, yy, z], [-60, yy, z], [x1, yy, z]], 6.4, 14, { cap: 0 }), c: dim });
      for (let x = -150; x < 100; x += 14.3) for (let k = 0; k < 3; k++) { const a = turn + x * 0.073 + k * 2.094; heads.push({ p: [x, yy + Math.cos(a) * 11, z + Math.sin(a) * 11], x: [1, Math.cos(a) * 0.5, Math.sin(a) * 0.5], c: dim }); }
    } else if (z > -26) for (const b of actin(-100, 100, y, z, turn)) beans.push({ ...b, c: dim });
    else for (const s of [0, Math.PI]) far.push({ g: tube(Array.from({ length: 60 }, (_, k): P3 => { const x = mix(x0, x1, k / 59), a = turn + s + (x / 38.5) * Math.PI; return [x, y + Math.cos(a) * 2.3, z + Math.sin(a) * 2.3]; }), 2.5, 5, { cap: 0 }), c: dim });
  }
  const round = (w: number, h: number) => blob([2.65, 2.75, 2.65], 0.13, 3, w, h);
  kit.many("Actina", round(7, 5), orange, beans);
  kit.joined("Actina", far, orange);
  kit.joined("Miosina", bold, kit.matter("#7a4cb3", { grain: 0.6, tone: 0.2, bump: 0.35, soft: 0.5, lines: ["y", 1.6, 0.5] }));
  kit.many("Cabeça da miosina", blob([4.6, 2.6, 2.4], 0.16, 6, 8, 6), kit.matter("#b487e6", { grain: 0.9, bump: 0.45, soft: 0.55 }), heads);
  // Cabeças: braço e domínio motor. Cada uma está num momento do ciclo.
  const motor = blob([4.9, 2.7, 2.5], 0.16, 6, 26, 18), arm = tube([[0, 0, 0], [0, 7.6, 0]], 0.95, 9);
  const lilac = kit.matter("#b487e6", { grain: 0.9, bump: 0.45, soft: 0.55 });
  const pinkArm = kit.matter("#8f63c9", { grain: 0.9, soft: 0.5 });
  const atp = kit.matter("#ffd84f", { glow: 0.55 });
  const list = [-57, -43, -28.6, -14.3, 0, 14.3, 28.6, 43, 57].map((x, i) => {
    const g = new T.Group(), swing = new T.Group(), head = new T.Group();
    g.position.set(x - 4.5, base + 0.2, 0);
    kit.root.add(g);
    g.add(swing);
    kit.add("Braço da miosina", arm, pinkArm, swing);
    head.position.set(0, 7.6, 0);
    swing.add(head);
    const m = kit.add("Cabeça da miosina", motor, lilac, head);
    m.position.set(2.4, 2.6, 0);
    m.rotation.z = 0.5;
    // O fosfato colado na cabeça é o que a deixa pronta para puxar.
    if (smoothMuscle) kit.many("Fosfato", new T.SphereGeometry(0.6, 14, 10), kit.matter("#ff8f3a", { glow: 0.3 }), [{ p: [-0.4, 0.2, 1.5] }, { p: [0.25, 0.75, 1.55], s: 0.6 }, { p: [-1, 0.75, 1.5], s: 0.6 }], head);
    const fuel = new T.Group();
    kit.many("ATP", new T.SphereGeometry(0.42, 10, 8), atp, [[0, 0, 0], [0.62, 0.18, 0], [1.2, -0.05, 0.1], [-0.75, 0.2, 0], [-1.3, -0.1, 0.1]].map((p) => ({ p: p as P3 })), fuel);
    head.add(fuel);
    return { g, swing, head, fuel, i };
  });
  kit.ticks.push((t) => {
    for (const { swing, head, fuel, i } of list) {
      // 0 a 0,3: solta e se arma; 0,3 a 0,45: prende; 0,45 a 0,8: puxa; 0,8 a 1: ATP chega e solta.
      const f = (t * 0.16 + (i === 4 ? 0 : i * 0.37)) % 1;
      const pull = f < 0.3 ? 1 - smooth(f / 0.3) : f < 0.45 ? 0 : f < 0.8 ? smooth((f - 0.45) / 0.35) : 1;
      const off = f < 0.3 ? smooth(1 - Math.abs(f - 0.12) / 0.18) : f > 0.86 ? smooth((f - 0.86) / 0.14) * 0.6 : 0;
      swing.rotation.z = mix(-0.55, 0.55, pull);
      head.rotation.z = -swing.rotation.z;
      swing.position.y = -off * 1.7;
      const near = f > 0.78 ? smooth((f - 0.78) / 0.12) : f < 0.32 ? 1 : 0;
      fuel.visible = near > 0.02 || f < 0.45;
      fuel.position.set(mix(9, 1.2, near), mix(-6, 2.8, near), 2.6);
    }
    rope.position.x = -((t * 0.9) % 38.5) + 19;
    bells.forEach((g, i) => { g.rotation.y = 0.5 * Math.sin(t * 0.7 + i); g.position.z += 0.004 * Math.sin(t * 1.1 + i * 2); });
  });
  // O fio fino anda: os nomes dele vão junto. Dos dois sulcos, aponta para o que está na frente.
  const front = (x: number, r?: number) => [0, Math.PI].map((s) => groove(x, x + 1, 2.4, 0, 0.35 + s, r)[0]).sort((a, b) => b[2] - a[2])[0];
  const thread = front(-9), guard = tn.map((i) => i.p).filter((p) => Math.abs(p[0]) < 24).sort((a, b) => b[2] - a[2])[0];
  const bead = beads.map((i) => i.p).filter((p) => Math.abs(p[0] - 6) < 9).sort((a, b) => b[2] - a[2])[0];
  kit.pin("Actina", rope, bead[0], bead[1] + 0.6, bead[2] + 2.4);
  kit.pin("Cabeça da miosina", list[4].head, 2.4, 3.4, 2.1);
  kit.pin("Tropomiosina", rope, thread[0], thread[1], thread[2] + 0.8);
  if (smoothMuscle) kit.pin("Calmodulina", bells[0], -2.1, 0.6, 0.8);
  else kit.pin("Troponina", rope, guard[0] - 1.6, guard[1], guard[2] + 1.6);
  kit.mark("Miosina", -24, -21, 5);
  kit.pin("ATP", list[4].fuel, 0.6, 0.2, 0.4);
  if (smoothMuscle) { kit.pin("Cálcio", bells[0], 2.9, -0.6, 1.1); kit.pin("Fosfato", list[4].head, -0.4, 0.2, 2); }
  else kit.pin("Cálcio", rope, guard[0] + 1.6, guard[1] + 0.9, guard[2] + 2.5);
  return kit;
}
