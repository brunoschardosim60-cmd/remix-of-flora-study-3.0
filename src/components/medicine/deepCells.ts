import * as T from "three";
import { Kit, blob, column, curve, honeycomb, join, loft, mix, packed, redCell, slab, smooth, strand, tube, vary, type Item, type P2, type P3 } from "./deepKit";
import { wool } from "./deepSlice";

/** Revestimentos de uma camada só, vistos no corte. A luz do órgão fica em cima. Unidade: 10 µm. */
export type Lining = "absortiva" | "colo" | "ciliada" | "vesicula" | "ducto" | "estereo" | "ependima" | "plexo" | "mesotelio" | "secretora" | "tuba" | "endometrio" | "endocervice" | "amnio";
type Spec = { h: number; w: number; top: "escova" | "cilios" | "estereo" | "liso"; name: string; cup?: number; mixed?: boolean; tone: string; inside?: string; nucleus?: number; dense?: boolean;
  /** A segunda célula do forro, quando não é a caliciforme. */
  other?: string;
  /** Bolsinhas que enchem a ponta das células: nome, cor e quantas. */
  load?: [name: string, color: string, count: number];
  /** Forro sem vaso por baixo. */
  dry?: boolean };
const specs: Record<Lining, Spec> = {
  absortiva: { h: 2.8, w: 0.78, top: "escova", name: "Enterócito", cup: 0.1, tone: "#e08f8c" },
  colo: { h: 2.6, w: 0.8, top: "escova", name: "Enterócito", cup: 0.36, tone: "#e29a92" },
  ciliada: { h: 4.0, w: 0.8, top: "cilios", name: "Célula ciliada", cup: 0.17, mixed: true, tone: "#e79a96" },
  vesicula: { h: 3.0, w: 0.72, top: "escova", name: "Célula da vesícula", tone: "#d9ab72" },
  ducto: { h: 2.0, w: 0.86, top: "liso", name: "Célula do ducto", cup: 0.07, tone: "#e3b27e" },
  estereo: { h: 3.6, w: 0.8, top: "estereo", name: "Célula com franja", mixed: true, tone: "#dc9a9f" },
  ependima: { h: 1.15, w: 1.0, top: "cilios", name: "Célula ependimária", tone: "#c39ac2" },
  plexo: { h: 1.3, w: 1.15, top: "escova", name: "Célula do plexo", tone: "#cf98b4", dense: true },
  mesotelio: { h: 0.16, w: 2.6, top: "liso", name: "Célula do mesotélio", tone: "#eab3a4" },
  tuba: { h: 2.7, w: 0.84, top: "cilios", name: "Célula ciliada", cup: 0.4, other: "Célula secretora", tone: "#e79a96" },
  endometrio: { h: 2.6, w: 0.8, top: "liso", name: "Célula do endométrio", load: ["Grão de secreção", "#f3dfae", 16], tone: "#dd8d94" },
  endocervice: { h: 3.5, w: 0.76, top: "liso", name: "Célula de muco", nucleus: 0.87, load: ["Muco", "#dcecf8", 70], tone: "#dcb0bd" },
  amnio: { h: 1.3, w: 1.15, top: "liso", name: "Célula do âmnio", nucleus: 0.5, dry: true, tone: "#e6b3a4" },
  secretora: { h: 2.4, w: 0.85, top: "liso", name: "Célula secretora", tone: "#dfa07e" },
};

/**
 * Muitas peças pequenas e iguais, em três capítulos: `0` as que a câmera encosta (capricho), `1` as que se veem na parada, `2` as de longe.
 * Assim o tablet só gasta desenho onde o olho chega.
 */
export function ranked(kit: Kit, name: string, shape: (rank: 0 | 1 | 2) => T.BufferGeometry, m: T.Material, items: Item[]) {
  const far = (i: Item) => { const d = Math.hypot(i.p[0], i.p[1], i.p[2]); return d < 1.5 ? 0 : d < 5 ? 1 : 2; };
  for (const rank of [0, 1, 2] as const) { const list = items.filter((i) => far(i) === rank); if (list.length) kit.many(name, shape(rank), m, list); }
}
/** Metade de bolinha, virada para quem olha o corte: as costas ficam dentro do tecido e não aparecem. */
export const dome = (w: number, h: number) => new T.SphereGeometry(1, w, h, Math.PI / 2, Math.PI);
/** A mesma metade em seis triângulos, para as que ficam com poucos pontos de tela. */
export const button = () => { const g = new T.ConeGeometry(1, 1, 6, 1, true).translate(0, 0.5, 0).rotateZ(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) g.attributes.normal.setXYZ(i, p.getX(i), p.getY(i), p.getZ(i)); return g; };
/** Núcleo com nucléolo, no corte. */
export function nuclei(kit: Kit, items: Item[], color = "#6a4aa6") {
  // Os que não estão virados para lado nenhum são desenhados pela metade da frente.
  const plain = items.every((i) => !i.x && !i.spin);
  ranked(kit, "Núcleo da célula", (rank) => (rank && plain ? dome([0, 8, 5][rank], [0, 9, 5][rank]) : new T.SphereGeometry(1, [16, 12, 8][rank], [11, 8, 6][rank])), kit.matter(color, { grain: 4, tone: 0.3, bump: 0.3, soft: 0.6 }), items);
  ranked(kit, "Nucléolo", (rank) => (rank ? dome(rank === 1 ? 4 : 3, rank === 1 ? 4 : 3) : new T.SphereGeometry(1, 9, 7)), kit.matter("#3f2470", { soft: 0.4 }), items.map((i) => ({ p: [i.p[0] + (Array.isArray(i.s) ? Math.min(...i.s) : (i.s ?? 1)) * 0.82, i.p[1] + 0.05, i.p[2] + 0.06], s: 0.055 })));
}
/** Mitocôndrias no corte. */
export const mitos = (kit: Kit, items: Item[]) => ranked(kit, "Mitocôndria", (rank) => new T.CapsuleGeometry(0.5, 1.4, [4, 2, 1][rank], [9, 5, 4][rank]).rotateZ(Math.PI / 2), kit.matter("#dc8f3c", { grain: 9, tone: 0.2, soft: 0.5, lines: ["y", 0.05, 0.4] }), items);
/** A superfície do epitélio segue para o fundo, até sair da tela: de longe, um mosaico simples. */
const far = (kit: Kit, name: string, tone: string, size: number, X0: number) => kit.add(name, slab((u, v, q) => [mix(-60, X0 + 0.3, u), mix(-34, 34, v), mix(-3, -0.06, q)]), kit.matter(tone, { pebble: [size, 0.8, 0.4], grain: 2, tone: 0.1, soft: 0.6, rough: 0.4, gloss: 0.25 }));
/** Chão do epitélio: membrana basal, tecido frouxo e um capilar com sangue passando. */
export function ground(kit: Kit, z: number, W: number, X0: number, { depth = 34, flesh = "#e9b5a8", at = -1.35, wave = (_y: number): number => 0, brain = false, dry = false } = {}) {
  // No cérebro o que fica embaixo é tecido nervoso: sem membrana basal nem colágeno, só os braços dos astrócitos.
  const top = brain ? 0 : 0.09;
  if (!brain) kit.add("Membrana basal", slab((u, v, w) => { const y = mix(-W, W, v); return [mix(X0, 0.03, u), y, z + wave(y) - 0.09 * w]; }, 1, 90, 1), kit.matter("#f3e3b8", { soft: 0.7 }));
  kit.add(brain ? "Tecido do cérebro" : "Tecido conjuntivo", slab((u, v, w) => { const y = mix(-W - 17, W + 6, v); return [mix(X0, -0.1, u), y, mix(z - depth, z + wave(y) - top, w)]; }, 1, 120, 1), kit.matter(flesh, { grain: 1.6, tone: 0.16, bump: 0.3, soft: 0.5, lines: ["y", 0.4, 0.22] }));
  wool(kit, brain ? "Braço do astrócito" : "Colágeno", 330, () => { const deep = kit.rnd() ** 1.4 * 20, y = kit.between(-W - deep * 0.6, W); return [y, z + wave(y) - 0.5 - deep]; }, { long: 1.7, thin: brain ? 0.09 : 0.11, color: brain ? "#a9c4d8" : "#f6d3c6", swirl: 1.5, x: 0.05 });
  const lane = curve([[0.1, -W - 2, z + at - 0.5], [0.3, -4.5, z + at - 0.15], [0.32, -1, z + at], [0.34, 3, z + at - 0.12], [0.2, W, z + at - 0.7], [0, W + 4, z + at - 1.4]], 70);
  if (!dry) {
    kit.add("Capilar", tube(lane, 0.46, 14, { cap: 0 }), kit.matter("#f0a093", { alpha: 0.4, soft: 1, both: true, gloss: 0.4 })).renderOrder = 3;
    kit.stream("Hemácia", redCell(0.37, 14, 7), kit.matter("#cb2530", { soft: 0.5, gloss: 0.35 }), lane, 34, 0.03, { spread: 0.05, loose: 0.12 });
    kit.mark("Capilar", 0.75, 2.2, z + at);
  }
  // Fibroblasto: a célula que fabrica o colágeno.
  if (!brain) kit.joined("Fibroblasto", [{ g: tube(curve([[0.1, 3.2, z + at - 2.2], [0.2, 4.6, z + at - 1.9], [0.1, 6.2, z + at - 2.3]], 18), (k) => 0.05 + 0.26 * Math.sin(k * Math.PI) ** 2, 9) }], kit.matter("#c78fa6", { soft: 0.6, grain: 3 }));
  if (!brain) kit.mark("Membrana basal", 0.04, 1.35, z - 0.05);
  else kit.mark("Tecido do cérebro", 0, 0.4, z - 3.2);
}

/** Topo de uma célula visto de cima: a borda arredondada e o lado, sem o fundo, que ninguém vê. */
const tile = (o: { at: P2; r: number[] }, z0: number, z1: number, round: number, top: number) => {
  const mean = o.r.reduce((a, b) => a + b, 0) / o.r.length, ring = (z: number, s: number) => o.r.map((r, i): P3 => { const a = (i / o.r.length) * Math.PI * 2; return [o.at[0] + Math.cos(a) * r * s, o.at[1] + Math.sin(a) * r * s, z]; });
  return loft([ring(z0, 1), ...[1.57, 0.9, 0.35].map((a) => ring(z1 - round * (1 - Math.cos(a)) + top * Math.cos(a) * mean, (mean - round + round * Math.sin(a)) / mean))], false);
};
/** Tufo de cílios de uma célula, de altura 1 (o balanço vem do material). A ponta afina no fim. */
const tuft = (rnd: () => number, count: number, half: number, thin: number, sides: number, steps: number, wild = 0) => join(Array.from({ length: count }, (_, i) => {
  const a = i * 2.39996, r = Math.sqrt((i + 0.5) / count) * half, x = Math.cos(a) * r, y = Math.sin(a) * r, l = 0.86 + rnd() * 0.16, bx = (rnd() - 0.5) * wild, by = (rnd() - 0.5) * wild;
  const at = Array.from({ length: steps + 1 }, (_, k) => (k === steps ? 1 : (k / (steps - 1)) * 0.93));
  return { g: tube(at.map((f): P3 => [x + bx * f * f, y + by * f * f, f * l]), (k) => thin * (k > 0.99 ? 0.45 : 1), sides, { cap: 0 }) };
}));

export function epitelio(kind: Lining = "absortiva") {
  const s = specs[kind], kit = new Kit(307 + kind.length * 3), rnd = kit.rnd, W = 15, X0 = -13, flat = kind === "mesotelio";
  kit.unit = 1e-5;
  kit.haze = 17;
  kit.back = kind === "ependima" ? "#6a6070" : "#86574e";
  const { h, w } = s, wet = { grain: 3.4, tone: 0.09, bump: 0.18, rough: 0.38, soft: 0.6, gloss: 0.28 };
  // Fileira cortada: a borda entre duas células é a mesma linha para as duas.
  const edge: number[] = [-w * 0.52], kinds: ("cup" | "cell" | "base")[] = [];
  for (let y = w * 0.5; y < W; y += w * (0.88 + rnd() * 0.24)) edge.push(y);
  for (let y = -w * 0.52 - w * (0.9 + rnd() * 0.2); y > -W; y -= w * (0.88 + rnd() * 0.24)) edge.unshift(y);
  const wall = (y: number, z: number) => y + (flat ? 0.4 * z : 0.05 * Math.sin(z * 2.6 + y * 3) + 0.03 * Math.sin(z * 5.1 + y));
  const cells: { g: T.BufferGeometry; c: T.Color }[] = [], cups: typeof cells = [], beads: Item[] = [], cores: Item[] = [], power: Item[] = [], small: typeof cells = [], lines: { g: T.BufferGeometry }[] = [], home = edge.findIndex((e, i) => e <= 0 && edge[i + 1] > 0);
  for (let i = 0; i + 1 < edge.length; i++) {
    const a = edge[i], b = edge[i + 1], mid = (a + b) / 2, width = b - a, cup = i !== home && rnd() < (s.cup ?? 0) && kinds[i - 1] !== "cup", bulge = flat ? 0 : 0.05 + rnd() * 0.04, depth = 0.7 + rnd() * 0.3;
    kinds.push(cup ? "cup" : "cell");
    const g = slab((u, v, q) => { const z = -h * (1 - q), y = mix(wall(a, z) + 0.014, wall(b, z) - 0.014, v), dome = flat ? 0.16 * Math.exp(-(((v - 0.5) / 0.16) ** 2)) * q : bulge * (1 - (2 * v - 1) ** 2) * q * (i === home ? 0 : 1); return [mix(-depth, 0, u), y, z + dome]; }, 1, flat ? 16 : 5, flat ? 1 : 14);
    (cup ? cups : cells).push({ g, c: vary("#ffffff", 0.13, rnd) });
    const nz = -h * (flat ? 0.4 : s.nucleus ?? (s.mixed ? 0.5 + rnd() * 0.22 : 0.68 + rnd() * 0.07));
    cores.push({ p: [flat ? 0.015 : 0.03, mid, cup && !s.other ? -h * 0.86 : nz + (flat ? 0.08 : 0)], x: flat ? [0, 1, 0] : [0, 0, 1], s: flat ? [0.3, 0.09, 0.09] : cup && !s.other ? [0.18, 0.17, width * 0.3] : [Math.min(0.42, h * 0.2), 0.2, Math.min(0.27, width * 0.34)], c: vary("#ffffff", 0.2, rnd) });
    const load = s.load?.[2] ?? 0;
    for (let k = 0; k < (cup && s.other ? 12 : load); k++) { const f = rnd() ** (load > 40 ? 0.8 : 1.6); beads.push({ p: [0.02, mid + (rnd() - 0.5) * width * 0.74, -h * (0.05 + (load > 40 ? 0.66 : 0.4) * f)], s: load > 40 ? 0.075 + rnd() * 0.035 : 0.045 + rnd() * 0.025, c: vary("#ffffff", 0.1, rnd) }); }
    if (cup && !s.other) for (let k = 0; k < 34; k++) { const f = Math.sqrt(rnd()), t = rnd(); beads.push({ p: [0.02, mid + (t - 0.5) * width * 0.86 * (0.55 + 0.45 * f), -h * 0.62 * (1 - f)], s: 0.085 + rnd() * 0.035, c: vary("#ffffff", 0.1, rnd) }); }
    else if (!flat) for (let k = 0; k < (s.dense ? 22 : load > 40 ? 3 : 9); k++) { const z = -h * (load > 40 ? 0.74 + rnd() * 0.2 : 0.08 + rnd() * 0.88); if (Math.abs(z - nz) > 0.4) power.push({ p: [0.02, mid + (rnd() - 0.5) * width * 0.66, z], x: [0, (rnd() - 0.5) * 0.7, 1], s: 0.075 }); }
    // Células baixas, que ainda não chegam à superfície.
    if (s.mixed && i !== home && rnd() < 0.6) { small.push({ g: strand({ at: [b, -h + 0.42], r: Array.from({ length: 16 }, (_, k) => { const q = (k / 16) * Math.PI * 2; return 0.36 + 0.16 * Math.max(0, Math.sin(q)) - 0.02 * Math.cos(q * 3); }) }, -0.6, 0.02, { dome: 0.06 }), c: vary("#ffffff", 0.14, rnd) }); cores.push({ p: [0.07, b, -h + 0.42], x: [0, 0, 1], s: [0.2, 0.12, 0.19] }); }
    if (!flat) lines.push({ g: tube([[0.004, wall(b, -0.12), -0.12], [0.01, wall(b, -0.3), -0.3]], 0.024, 5) });
  }
  kit.joined(s.name, cells, kit.matter(s.tone, wet));
  if (cups.length) kit.joined(s.other ?? "Célula caliciforme", cups, kit.matter(s.other ? "#c78ba8" : "#c7d3e8", { ...wet, gloss: 0.4 }));
  if (beads.length) kit.many(s.load?.[0] ?? (s.other ? "Grão de secreção" : "Muco"), dome(6, 6), kit.matter(s.load?.[1] ?? (s.other ? "#f3dfae" : "#dcecf8"), { soft: 0.8, gloss: 0.5, tone: 0.04 }), beads);
  if (small.length) kit.joined("Célula basal", small, kit.matter("#c97f94", wet));
  nuclei(kit, cores);
  if (power.length) mitos(kit, power);
  // Junções: a costura que fecha o espaço entre as células, perto da superfície.
  if (lines.length) kit.joined("Junção entre células", lines, kit.matter("#8a3550", { soft: 0.4 }));

  // Atrás do corte, a superfície vista de cima: um mosaico de células.
  const tops = packed(honeycomb(W - 1, -X0 / 2 - 0.6, w * (flat ? 0.95 : 1), 0.4, rnd).map(([y, x]) => [x + X0 / 2 - 0.6, y] as P2), w * 0.9, { n: 11, gap: 0.016, soft: 1 }), plain: typeof cells = [], mucous: typeof cells = [], heads: { x: number; y: number }[] = [];
  for (const o of tops) {
    if (o.at[0] > -0.75) continue;
    const cup = rnd() < (s.cup ?? 0);
    (cup ? mucous : plain).push({ g: tile(o, flat ? -0.16 : -0.7, flat ? 0 : 0.03, flat ? 0.03 : 0.09, cup ? 0.3 : flat ? 0.05 : 0.1), c: vary("#ffffff", 0.15, rnd) });
    if (!cup) heads.push({ x: o.at[0], y: o.at[1] });
  }
  kit.joined(s.name, plain, kit.matter(s.tone, wet));
  if (mucous.length) kit.joined(s.other ?? "Muco", mucous, kit.matter(s.other ? "#c78ba8" : "#d3e2f2", { ...wet, gloss: 0.6, pebble: [0.09, 0.4, 0.15] }));

  // ---- o que fica em cima da célula
  if (s.top === "escova") {
    // Microvilosidades: na célula da chegada, uma por uma; nas outras, uma escova.
    const rods: Item[] = [], y0 = edge[home] + 0.04, y1 = edge[home + 1] - 0.04;
    for (const [y, x] of honeycomb(0.52, 0.22, 0.0135, 0.12, rnd)) { const xx = x - 0.225; if (y > y0 && y < y1 && xx < 0.002) rods.push({ p: [xx, y, 0.0], s: [1, 1, 0.92 + rnd() * 0.12] }); }
    kit.many("Microvilosidade", tube([[0, 0, 0], [0, 0, 0.097], [0, 0, 0.102], [0, 0, 0.105]], (k) => 0.0052 * [1, 1, 0.78, 0.35][Math.round(k * 3)], 6, { cap: 0 }), kit.matter("#f3b9a4", { soft: 0.7, gloss: 0.3, tone: 0.03 }), rods);
    const brush = kit.matter("#efaf9c", { soft: 0.75, grain: 9, tone: 0.08, bump: 0.1, lines: ["z", 0.018, 0.4] }), rows: typeof cells = [];
    for (let i = 0; i + 1 < edge.length; i++) if (kinds[i] !== "cup" && i !== home) rows.push({ g: slab((u, v, q) => [mix(-0.7, 0, u), mix(edge[i] + 0.03, edge[i + 1] - 0.03, v), 0.03 + 0.05 * (1 - (2 * v - 1) ** 2) + q * (0.1 + 0.012 * Math.sin(v * 60 + i))], 1, 24, 1), c: vary("#ffffff", 0.06, rnd) });
    kit.joined("Microvilosidade", rows, brush);
    kit.joined("Microvilosidade", tops.filter((o) => heads.some((q) => q.x === o.at[0] && q.y === o.at[1])).map((o) => ({ g: tile(o, 0.02, 0.17, 0.04, 0.1), c: vary("#ffffff", 0.1, rnd) })), brush);
    kit.mark("Microvilosidade", 0, y0 + 0.12, 0.06);
  } else if (s.top !== "liso") {
    const still = s.top === "estereo", len = still ? 1.35 : 0.62, near: Item[] = [], far: Item[] = [], last: Item[] = [], coat = (sway: number) => kit.matter(still ? "#efc0ae" : "#f6d8c4", { soft: 0.8, gloss: 0.3, tone: 0.04, grain: 4, sway: still ? undefined : [sway, 7.5, 0.9] });
    for (let i = 0; i + 1 < edge.length; i++) if (kinds[i] !== "cup") for (const x of [-0.24, -0.62]) (Math.abs(edge[i]) < 4.5 ? near : far).push({ p: [x, (edge[i] + edge[i + 1]) / 2, 0.02], s: [1, 1, len] });
    for (const q of heads) (q.x > -1.7 && Math.abs(q.y) < 3.4 ? near : q.x > -5 && Math.abs(q.y) < 6.5 ? far : last).push({ p: [q.x, q.y, 0.04], spin: 0, s: [1, 1, len] });
    kit.many(still ? "Estereocílio" : "Cílio", tuft(rnd, still ? 30 : 28, w * 0.42, still ? 0.02 : 0.0135, 4, 5, still ? 0.34 : 0.05), coat(0.62), near);
    kit.many(still ? "Estereocílio" : "Cílio", tuft(rnd, 14, w * 0.42, still ? 0.03 : 0.022, 3, 3, still ? 0.34 : 0.05), coat(0.62), far);
    if (last.length) kit.many(still ? "Estereocílio" : "Cílio", tuft(rnd, 9, w * 0.42, still ? 0.042 : 0.032, 3, 2, still ? 0.34 : 0.05), coat(0.62), last);
    kit.mark(still ? "Estereocílio" : "Cílio", -0.2, (edge[home + 1] + edge[home]) / 2 + 0.1, len * 0.7);
    if (kind === "ciliada") {
      // O muco prende a poeira e a esteira de cílios o empurra.
      kit.add("Camada de muco", slab((u, v, q) => { const x = mix(X0, -0.6, u), y = mix(-W, W, v); return [x, y, 0.78 + 0.05 * Math.sin(x * 1.3 + y) + q * (0.16 + 0.05 * Math.sin(y * 1.7 + x))]; }, 20, 50, 1), kit.matter("#cfe6e4", { alpha: 0.26, soft: 1, gloss: 0.9, rough: 0.12 })).renderOrder = 4;
      kit.stream("Poeira presa no muco", blob([0.12, 0.1, 0.09], 0.3, 4, 10, 8), kit.matter("#6d5a48", { grain: 9, rough: 0.8 }), [[-2.6, -W, 0.98], [-2.6, 0, 1], [-2.6, W, 0.98]], 16, 0.02, { spread: 1.9 });
    }
  }
  if (kind === "endocervice") {
    kit.add("Muco do colo", slab((u, v, q) => { const x = mix(X0, -0.5, u), y = mix(-W, W, v); return [x, y, 0.2 + q * (1.5 + 0.3 * Math.sin(y * 0.8 + x * 0.5))]; }, 20, 50, 1), kit.matter("#d5e8ea", { alpha: 0.22, soft: 1, gloss: 0.9, rough: 0.1 })).renderOrder = 4;
    kit.mark("Muco do colo", -0.5, -2.2, 1.1);
  }
  if (!flat) {
    // Complexo de Golgi acima do núcleo da célula da chegada.
    const c: P2 = [(edge[home] + edge[home + 1]) / 2, -h * (s.mixed ? 0.3 : 0.4)];
    if (h > 1.9) { kit.joined("Complexo de Golgi", Array.from({ length: 5 }, (_, i) => ({ g: tube(curve([[0.012, c[0] - 0.15, c[1] + i * 0.036 - 0.03], [0.022, c[0], c[1] + i * 0.036 + 0.03], [0.012, c[0] + 0.15, c[1] + i * 0.036 - 0.02]], 10), 0.013, 6) })), kit.matter("#f0c94f", { soft: 0.6 })); kit.mark("Complexo de Golgi", 0.03, c[0], c[1] + 0.07); }
    kit.mark("Junção entre células", 0.02, wall(edge[home + 1], -0.2), -0.2);
    kit.mark("Mitocôndria", 0.05, power[Math.floor(power.length / 2)].p[1], power[Math.floor(power.length / 2)].p[2]);
  }
  far(kit, s.name, s.tone, w, X0);
  ground(kit, -h - 0.02, W, X0, kind === "ependima" ? { flesh: "#c9a9b4", brain: true } : { dry: s.dry });
  kit.mark(s.name, 0.02, (edge[home] + edge[home + 1]) / 2 - 0.1, flat ? -0.05 : -h * 0.52);
  const core = cores.reduce((a, b) => (Math.abs(b.p[1] - 1.6) < Math.abs(a.p[1] - 1.6) ? b : a));
  kit.mark("Núcleo da célula", 0.2, core.p[1], core.p[2]);
  const cupAt = edge.findIndex((_, i) => kinds[i] === "cup" && edge[i] > -3.4 && edge[i] < 3.4);
  if (cupAt >= 0) kit.mark(s.other ?? "Célula caliciforme", 0.06, (edge[cupAt] + edge[cupAt + 1]) / 2, -h * 0.25);
  if (small.length) { const q = cores.filter((c) => c.s && Array.isArray(c.s) && c.s[0] === 0.2).reduce((a, b) => (Math.abs(b.p[1] + 1.2) < Math.abs(a.p[1] + 1.2) ? b : a)); kit.mark("Célula basal", 0.2, q.p[1], q.p[2] + 0.1); }
  return kit;
}

/** Revestimentos de muitas camadas: o que aguenta atrito e o que estica. Unidade: 10 µm. */
export function camadas(kind: "escamoso" | "urotelio" = "escamoso") {
  const kit = new Kit(331 + kind.length), rnd = kit.rnd, stretch = kind === "urotelio", W = 15, X0 = -13;
  kit.unit = 1e-5;
  kit.haze = 17;
  kit.back = "#86574e";
  // Cada fileira: altura da célula, largura, e se é a de cima (0), do meio (1) ou a do fundo (2).
  const rows: [number, number, number][] = stretch ? [[1.7, 3.4, 0], [1.15, 1.35, 1], [1.1, 1.2, 1], [1.05, 1.1, 1], [0.95, 0.9, 2]]
    : [[0.26, 3.8, 0], [0.28, 3.6, 0], [0.32, 3.3, 0], [0.4, 2.9, 0], [0.55, 2.4, 1], [0.7, 2.0, 1], [0.85, 1.7, 1], [0.95, 1.5, 1], [1.0, 1.35, 1], [1.15, 0.95, 2]];
  const depth = rows.reduce((a, [h]) => a + h, 0), wave = (y: number, z: number) => (stretch ? 0 : 0.9 * Math.cos(y * 0.52 + 0.3) * smooth(-z / depth) ** 1.6);
  const seeds: P2[] = [], sort: number[] = [];
  let z = 0;
  // Fileiras de apoio acima e abaixo só para fechar a borda das células.
  for (let y = -W; y < W; y += rows[0][1]) { seeds.push([y, rows[0][0] * 0.5]); sort.push(9); }
  rows.forEach(([h, w, k], r) => { for (let y = r === 0 ? -w * 4 : -W + rnd() * w; y < W; y += w * (r === 0 ? 1 : 0.9 + rnd() * 0.2)) { seeds.push([y + (r % 2 ? w * 0.3 : 0), z - h / 2 + (r ? (rnd() - 0.5) * h * 0.2 : 0)]); sort.push(k); } z -= h; });
  for (let y = -W; y < W; y += 0.95) { seeds.push([y, z - 0.5]); sort.push(9); }
  const names = stretch ? ["Célula de cobertura", "Célula intermediária", "Célula basal"] : ["Célula achatada", "Célula do meio", "Célula basal"], tones = stretch ? ["#e39a86", "#dc8f92", "#c8788c"] : ["#e7a59a", "#dc8f95", "#bd6b82"], lists: { g: T.BufferGeometry; c: T.Color }[][] = [[], [], []], cores: Item[] = [], pins: Item[] = [], sugar: Item[] = [];
  packed(seeds, stretch ? 2.4 : 2.6, { n: 18, gap: 0.03, soft: 1 }).forEach((o, i) => {
    const k = sort[i];
    if (k > 2 || (k === 0 && !stretch)) return;
    const [y, zz] = o.at, cut = kit.between(-0.12, 0.04) * (i === 4 ? 0 : 1), g = strand(o, stretch && !k ? -1.1 : -0.9, cut, { dome: 0.05 }), p = g.attributes.position;
    for (let q = 0; q < p.count; q++) { const yy = p.getY(q), z0 = p.getZ(q), up = stretch && !k ? 0.42 * Math.max(0, 1 - ((yy - y) / 1.75) ** 2) * smooth((z0 + 1.2) / 1.1) : 0; p.setZ(q, z0 + wave(yy, z0) + up); }
    g.computeVertexNormals();
    lists[k].push({ g, c: vary("#ffffff", 0.14, rnd) });
    const flat = o.r[0] > 1 && !stretch && k === 0, dz = wave(y, zz);
    for (const d of stretch && !k ? [-0.42, 0.42] : [0]) cores.push({ p: [cut + 0.04, y + d, zz + dz + (stretch && !k ? 0.15 : 0)], x: [0, 1, 0], s: flat ? [0.3, 0.09, 0.09] : k === 2 ? [0.24, 0.2, 0.36] : [0.33, 0.22, 0.27], c: vary("#ffffff", 0.2, rnd) });
    if (k > 0 || !stretch) o.r.forEach((r, q) => { if (q % 3 === 0 && Math.abs(y) < 9) { const a = (q / o.r.length) * Math.PI * 2, yy = y + Math.cos(a) * r, z0 = zz + Math.sin(a) * r; if (z0 < -0.08) pins.push({ p: [cut + 0.02, yy, z0 + wave(yy, z0)], x: [0, Math.cos(a), Math.sin(a)], s: [0.08, 0.03, 0.03] }); } });
    if (!stretch && k < 2) for (let q = 0; q < 8; q++) { const a = rnd() * 6.28, r = 0.35 + rnd() * 0.5; sugar.push({ p: [cut + 0.03, y + Math.cos(a) * r * o.r[0], zz + dz + Math.sin(a) * r * (o.r[4] ?? 0.2) * 0.8], s: 0.03 + rnd() * 0.02 }); }
  });
  // As de cima são lâminas finas, empilhadas como telhas.
  if (!stretch) {
    let zt = 0;
    rows.forEach(([h, w, k], r) => {
      if (k === 0) for (let i = -Math.ceil(W / w); i <= Math.ceil(W / w); i++) {
        const c = i * w + (r % 2 ? w * 0.5 : 0) + (r ? (rnd() - 0.5) * 0.3 : 0), z0 = zt, cut = r || i ? kit.between(-0.14, 0.03) : 0, hump = 0.5 + rnd() * 0.3;
        lists[0].push({ g: slab((u, v, q) => { const a = v * 2 - 1, y = c + a * w * 0.52, mid = z0 - h / 2; return [mix(-1.1, cut, u), y, mid + (q - 0.5) * (h - 0.025) * (1 - 0.75 * a ** 6) + hump * 0.09 * Math.exp(-((a / 0.22) ** 2)) * (q - 0.2) + wave(y, z0)]; }, 1, 16, 1), c: vary("#ffffff", 0.14, rnd) });
        cores.push({ p: [cut + 0.02, c, z0 - h / 2 + wave(c, z0) + 0.01], x: [0, 1, 0], s: [0.34, 0.07, h * 0.24], c: vary("#ffffff", 0.2, rnd) });
        for (let q = 0; q < 3 && r; q++) pins.push({ p: [cut + 0.015, c + (q - 1) * w * 0.3, z0 + wave(c, z0)], x: [0, 0, 1], s: [0.05, 0.03, 0.05] });
      }
      zt -= h;
    });
  }
  // Fundo: as células de trás, para não abrir um vão entre o corte e a superfície.
  kit.add(names[1], slab((u, v, q) => { const y = mix(-W, W, v); return [mix(X0, -0.85, u), y, mix(-depth + wave(y, -depth), stretch ? -0.9 : -0.2, q)]; }, 1, 60, 1), kit.matter(tones[1], { pebble: [1.25, 0.8, 0.35], soft: 0.5, grain: 2 }));
  lists.forEach((l, k) => kit.joined(names[k], l, kit.matter(tones[k], { grain: 2.6, tone: 0.1, bump: 0.18, rough: 0.4, soft: 0.6, gloss: 0.25 })));
  nuclei(kit, cores);
  kit.many("Desmossomo", new T.CylinderGeometry(1, 1, 2, 6).rotateZ(Math.PI / 2), kit.matter("#f6dfae", { soft: 0.6 }), pins);
  if (sugar.length) kit.many("Glicogênio", new T.SphereGeometry(1, 7, 5), kit.matter("#f4cf86", { soft: 0.6 }), sugar);
  // Vista de cima: as células da última camada, encostadas como ladrilhos.
  const w = rows[0][1], tops = packed(honeycomb(W - 1, -X0 / 2, w * 0.98, 0.35, rnd).map(([y, x]) => [x + X0 / 2 - 0.4, y] as P2), w * 0.85, { n: 16, gap: stretch ? 0.03 : 0.012, soft: stretch ? 2 : 0 }), tiles: { g: T.BufferGeometry; c: T.Color }[] = [], bumps: Item[] = [];
  for (const o of tops) {
    if (o.at[0] > (stretch ? -1.9 : -1.2)) continue;
    tiles.push({ g: column(o, stretch ? -1.2 : -0.24, stretch ? 0 : 0.0 + rnd() * 0.05, { round: stretch ? 0.55 : 0.02, top: stretch ? 0.16 : 0.02, steps: 1 }), c: vary("#ffffff", 0.13, rnd) });
    if (!stretch) bumps.push({ p: [o.at[0], o.at[1], 0.03], x: [1, 0.4, 0], s: [0.32, 0.26, 0.07] });
  }
  kit.joined(names[0], tiles, kit.matter(tones[0], { grain: 2.4, tone: 0.1, bump: 0.16, rough: 0.32, soft: 0.6, gloss: 0.5 }));
  if (bumps.length) kit.many("Núcleo da célula", new T.SphereGeometry(1, 14, 8), kit.matter("#9a6fa8", { soft: 0.7, gloss: 0.4 }), bumps);
  far(kit, names[0], tones[0], stretch ? 3.4 : 3.8, X0);
  ground(kit, -depth - 0.06, W, X0, { wave: (y) => wave(y, -depth), at: -1.9 });
  const pick = (k: number, y: number): P3 => { const i = seeds.findIndex((q, n) => sort[n] === k && Math.abs(q[0] - y) < (k ? 0.9 : 1.9)); return [0.02, seeds[i][0] + 0.25, seeds[i][1] + wave(seeds[i][0], seeds[i][1])]; };
  kit.mark(names[0], 0.03, 0.5, stretch ? -0.35 : -0.12);
  kit.mark(names[1], ...pick(1, 1.6));
  kit.mark(names[2], ...pick(2, 0.4));
  const c = cores.reduce((a, b) => (Math.hypot(b.p[1] + 1.5, b.p[2] + depth * 0.5) < Math.hypot(a.p[1] + 1.5, a.p[2] + depth * 0.5) ? b : a)), d = pins.reduce((a, b) => (Math.hypot(b.p[1] - 2.6, b.p[2] + depth * 0.45) < Math.hypot(a.p[1] - 2.6, a.p[2] + depth * 0.45) ? b : a));
  kit.mark("Núcleo da célula", 0.3, c.p[1], c.p[2]);
  kit.mark("Desmossomo", 0.1, d.p[1], d.p[2]);
  return kit;
}
