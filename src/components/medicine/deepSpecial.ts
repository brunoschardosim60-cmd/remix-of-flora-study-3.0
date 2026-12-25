import * as T from "three";
import { deepSide } from "./deepBend";
import { mitos, nuclei } from "./deepCells";
import { Kit, blob, curve, honeycomb, mix, packed, slab, smooth, strand, surface, tube, vary, type Item, type P2, type P3 } from "./deepKit";
import { vesselLane } from "./deepOrgans";
import { band, round, sheet, wool } from "./deepSlice";

/** Células especiais: olho, dente, pelo, gânglio e articulação. Unidade: 10 µm. */
type Part = { g: T.BufferGeometry; c?: T.Color | string };
const start = (seed: number, back = "#170f14") => { const kit = new Kit(seed); kit.unit = 1e-5; kit.haze = 17; kit.back = back; return kit; };
const wet = { grain: 2.6, tone: 0.1, bump: 0.18, rough: 0.4, soft: 0.6, gloss: 0.25 };
const dots = (kit: Kit, name: string, items: Item[], color: string, look = {}, detail: [number, number] = [9, 7]) => (items.length ? kit.crowd(name, (fine) => new T.SphereGeometry(1, fine ? detail[0] : Math.max(5, Math.round(detail[0] * 0.6)), fine ? detail[1] : Math.max(4, Math.round(detail[1] * 0.6))), kit.matter(color, { soft: 0.6, gloss: 0.25, tone: 0.06, ...look }), items) : undefined);

/** Cristalino: fibras de seis lados, transparentes, sem núcleo. */
export function fibrasCristalino() {
  const kit = start(701, "#59604f"), rnd = kit.rnd, { bend } = deepSide(-2.5, -11, 7), A = 0.98, B = 0.4, fibres: Part[] = [], knobs: Item[] = [], rims: Part[] = [];
  const hex = (y: number, z: number, k = 1): P2[] => [[-A * 0.62, 0], [-A * 0.4, B], [A * 0.4, B], [A * 0.62, 0], [A * 0.4, -B], [-A * 0.4, -B]].map(([a, b]) => [y + a * k, z + b * k]);
  for (let c = -13; c <= 13; c++) for (let r = -14; r <= 6; r++) {
    const y = c * A * 1.04, z = r * B * 2.06 + (c % 2 ? B * 1.03 : 0) - B * 0.45, cut = !c && !r ? 0 : kit.between(-0.18, 0.05), o = hex(y, z, 0.985), phase = c * 0.7;
    // Fibra comprida que acompanha a curva do cristalino.
    fibres.push({ g: slab((u, v, q) => { const x = mix(-16, cut, u), i = v * 6, a = Math.floor(i) % 6, b = (a + 1) % 6, f = i % 1, s = 0.02 + 0.98 * q; return [x, mix(y, mix(o[a][0], o[b][0], f), s) + 0.05 * Math.sin(x * 2.3 + phase), mix(z, mix(o[a][1], o[b][1], f), s) - 0.006 * x * x + 0.02 * Math.sin(x * 1.7 + r)]; }, r > 4 ? 10 : 5, 6, 1), c: vary("#ffffff", 0.08, rnd) });
    if (Math.abs(y) < 7 && Math.abs(z) < 9) { rims.push({ g: band([...o, o[0]], [...hex(y, z, 0.93), hex(y, z, 0.93)[0]], cut + 0.006) }); for (const [a, b, n] of [[0, 1, 2], [2, 3, 2], [1, 2, 3]]) for (let k = 0; k < n; k++) { const f = (k + 0.5) / n; knobs.push({ p: [cut - 0.01, mix(o[a][0], o[b][0], f), mix(o[a][1], o[b][1], f)], s: 0.045 }); } }
  }
  const glass = kit.matter("#e6f0dd", { alpha: 0.86, soft: 1, gloss: 0.9, rough: 0.12, grain: 0.8, tone: 0.05, bump: 0.05 });
  kit.joined("Fibra do cristalino", fibres, glass);
  kit.joined("Membrana da célula", rims, kit.matter("#c98fa6", { both: true, soft: 0.7 }));
  dots(kit, "Membrana da célula", knobs, "#d8a3b6", {}, [6, 4]);
  kit.mark("Fibra do cristalino", 0.02, 0.15, -0.1);
  kit.mark("Membrana da célula", 0.01, -0.45, B * 0.5 - B * 0.45);
  bend(kit);
  return kit;
}

/** Um dos fios que seguram o cristalino: um feixe de fiozinhos. Corre em Z, do músculo (+Z) até a lente (−Z). */
export function fibraZonular() {
  const kit = start(977, "#5b6a72"), rnd = kit.rnd, inside: Part[] = [], rope = (dx: number, dy: number, end: number, r: number, sides: number) => tube(Array.from({ length: 18 }, (_, k): P3 => {
    const z = mix(-36, end, k / 17), a = 0.05 * z;
    return [-1 + Math.cos(a) * dx - Math.sin(a) * dy, Math.sin(a) * dx + Math.cos(a) * dy, z];
  }), r, sides, { cap: 0.35 });
  for (const [dx, dy] of honeycomb(1, 1, 0.215, 0.18, rnd)) {
    if (Math.hypot(dx, dy) > 0.9 || Math.hypot(dx - 0.89, dy) < 0.2) continue;
    inside.push({ g: rope(dx, dy, kit.between(0.9, 2.3), 0.108, 10), c: vary("#ffffff", 0.14, rnd) });
  }
  inside.push({ g: rope(0.89, 0, 11, 0.108, 22) });
  kit.joined("Feixe de microfibrilas", inside, kit.matter("#dfe9ee", { soft: 0.75, gloss: 0.4, rough: 0.3, grain: 3, tone: 0.06, lines: ["z", 0.022, 0.2] }));
  // Os fios vizinhos, inteiros.
  const others: Part[] = [];
  for (let i = 0; i < 15; i++) { const x = -3.6 - rnd() * 11, y = (i % 2 ? 1 : -1) * (0.6 + rnd() * 8.5), s = kit.between(-0.09, 0.09), q = kit.between(-0.07, 0.07); others.push({ g: tube([[x - 52 * s, y - 52 * q, -52], [x, y, 0], [x + 24 * s, y + 24 * q, 24]], kit.between(0.55, 1.2), 22, { cap: 0 }), c: vary("#ffffff", 0.08, rnd) }); }
  // Mais ao fundo, a mesma cortina de fios, já sem detalhe.
  for (let i = 0; i < 70; i++) { const x = -13 - rnd() * 14, y = kit.between(-26, 24), s = kit.between(-0.08, 0.08), q = kit.between(-0.06, 0.06); others.push({ g: tube([[x - 60 * s, y - 60 * q, -60], [x, y, 0], [x + 34 * s, y + 34 * q, 34]], kit.between(0.6, 1.3), 9, { cap: 0 }), c: vary("#ffffff", 0.08, rnd) }); }
  kit.joined("Fibra zonular", others, kit.matter("#cfdde4", { soft: 0.75, gloss: 0.35, rough: 0.35, grain: 2, tone: 0.07, bump: 0.2, lines: ["z", 0.12, 0.28] }));
  kit.mark("Feixe de microfibrilas", 0, 0, 0); kit.mark("Fibra zonular", -0.42, 0.8, -1.5);
  return kit;
}

/** Retina: cones e bastonetes, com a ponta que capta a luz virada para o fundo do olho. */
export function fotorreceptores() {
  const kit = start(709, "#5a2b28"), rnd = kit.rnd, W = 9, rods: Part[] = [], inner: Part[] = [], cones: Part[] = [], coneIn: Part[] = [], cores: Item[] = [], power: Item[] = [], stalks: Part[] = [], discs: Item[] = [], black: Item[] = [], cells: Part[] = [], base: Item[] = [], fringe: Part[] = [];
  const seats = honeycomb(W, 2.2, 0.37, 0.22, rnd).map(([y, x]) => [y, x - 2.05] as P2).filter((p) => p[1] < 0.02 && p[1] > -2.05);
  // A chegada é na ponta de um bastonete cortado ao meio.
  const own: P2 = [0, 0];
  for (const [y, x] of [own, ...seats.filter((p) => Math.hypot(...p) > 0.4)]) {
    const home = !y && !x, cone = !home && rnd() < 0.09, front = x > -0.4, r = cone ? 0.17 : 0.105, top = 1.35, tip = cone ? -0.4 : -1.35, mid = top + 0.25, high = mid + 2.6, seat = high + 0.6 + (Math.round((y + x) * 7) % 5) * 0.62;
    if (home) {
      // Metade do bastonete, com a pilha de discos à mostra.
      rods.push({ g: surface(20, 12, (u, v) => { const a = Math.PI * (0.5 + v), z = mix(tip, top, u), k = Math.min(1, Math.sqrt(Math.max(0, 1 - ((tip + 0.1 - z) / 0.1) ** 2 * (z < tip + 0.1 ? 1 : 0)))); return [Math.cos(a) * r * k, Math.sin(a) * r * k, z]; }) });
      for (let z = tip + 0.05; z < top - 0.03; z += 0.03) discs.push({ p: [0, 0, z], s: [1, 1, 1] });
    } else (cone ? cones : rods).push({ g: tube([[x, y, tip], [x, y, mix(tip, top, 0.5)], [x, y, top]], cone ? (k) => mix(0.05, r, smooth(k * 1.2)) : r, front ? 11 : 6, { cap: front ? 0.6 : 0 }), c: vary("#ffffff", 0.1, rnd) });
    stalks.push({ g: tube([[x, y, top - 0.02], [x, y, mid + 0.04]], 0.035, 6) });
    const g = tube([[x, y, mid], [x, y, mid + 0.5], [x, y, mix(mid, high, 0.7)], [x, y, high]], cone ? (k) => 0.13 + 0.16 * Math.sin(Math.min(1, k * 1.1) * Math.PI) : (k) => 0.1 + 0.035 * Math.sin(k * Math.PI), front ? 11 : 6, { cap: front ? 0.8 : 0 });
    (cone ? coneIn : inner).push({ g, c: vary("#ffffff", 0.12, rnd) });
    if (x > -0.4) for (let k = 0; k < 6; k++) power.push({ p: [x + 0.06, y + (rnd() - 0.5) * 0.1, mid + 0.35 + rnd() * 1.1], x: [0, 0.2 * (rnd() - 0.5), 1], s: 0.05 });
    stalks.push({ g: tube(curve([[x, y, high], [x + 0.02, y + 0.05 * Math.sin(y * 9), mix(high, 7.6, 0.5)], [x, y, 7.6]], front ? 9 : 5), 0.03, front ? 5 : 3, { cap: 0 }) });
    cores.push({ p: [x, y, seat], s: [0.26, 0.26, 0.34], c: vary("#ffffff", 0.16, rnd) });
    base.push({ p: [x, y, 7.7], s: [0.12, 0.12, 0.17] });
  }
  kit.joined("Bastonete", rods, kit.matter("#e59a8c", { both: true, soft: 0.6, gloss: 0.3, bands: undefined, lines: ["z", 0.06, 0.05] }));
  kit.many("Discos do bastonete", new T.CylinderGeometry(0.095, 0.095, 0.014, 20).rotateX(Math.PI / 2), kit.matter("#d9586e", { soft: 0.6, gloss: 0.3 }), discs);
  if (cones.length) { kit.joined("Cone", cones, kit.matter("#8fb8ea", { soft: 0.6, gloss: 0.3 })); kit.joined("Cone", coneIn, kit.matter("#a7c6ee", { soft: 0.6, gloss: 0.25 })); }
  kit.joined("Corpo do fotorreceptor", inner, kit.matter("#efc1a6", { soft: 0.6, gloss: 0.25 }));
  kit.joined("Corpo do fotorreceptor", stalks, kit.matter("#efd0b4", { soft: 0.6 }));
  nuclei(kit, cores);
  mitos(kit, power);
  dots(kit, "Contato com o próximo neurônio", base, "#f0cf7a");
  // Epitélio pigmentado: absorve a luz que sobra e recicla as pontas gastas.
  for (const o of packed(honeycomb(W, 4.5, 1.4, 0.15, rnd).map(([y, x]) => [y, x - 4.2] as P2).filter((p) => p[1] < 0.5), 0.9, { n: 12, gap: 0.03, soft: 5 })) {
    const pts = (k: number, z: number) => o.r.map((r, i): P3 => { const a = (i / o.r.length) * 6.2832; return [Math.min(0, o.at[1] + Math.sin(a) * r * k), o.at[0] + Math.cos(a) * r * k, z]; }), lo = pts(0.99, -2.75), hi = pts(0.99, -1.62), n = lo.length;
    cells.push({ g: slab((u, v, q) => { const i = v * n, a = Math.floor(i) % n, b = (a + 1) % n, f = i % 1, p = [0, 1, 2].map((k) => mix(mix(lo[a][k], lo[b][k], f), mix(hi[a][k], hi[b][k], f), u)); return [mix(Math.min(0, o.at[1]), p[0], 0.02 + 0.98 * q), mix(o.at[0], p[1], 0.02 + 0.98 * q), p[2]]; }, 1, n, 1), c: vary("#ffffff", 0.12, rnd) });
    if (o.at[1] > -1.6) for (let k = 0; k < 60; k++) black.push({ p: [Math.min(0.02, o.at[1] + 0.7 - rnd() * 0.75), o.at[0] + (rnd() - 0.5) * 1.15, -2.2 + rnd() * 0.56], x: [rnd() - 0.5, rnd() - 0.5, 1], s: [0.075, 0.035, 0.035] });
    if (o.at[1] > -2.6) for (let k = 0; k < 9; k++) { const y = o.at[0] + (rnd() - 0.5) * 1.2, x = Math.min(-0.05, o.at[1] + (rnd() - 0.5) * 1.2); fringe.push({ g: tube([[x, y, -1.64], [x, y + 0.03, -1.3], [x, y - 0.02, -0.95 - rnd() * 0.3]], 0.022, 5) }); }
  }
  kit.joined("Epitélio pigmentado", cells, kit.matter("#8a5a48", wet));
  dots(kit, "Grão de melanina", black, "#1f120e", { gloss: 0.4 }, [6, 4]);
  // Atrás dos que se veem há muitos outros iguais: aqui, só a cor deles.
  for (const [z0, z1, c] of [[-1.62, 1.5, "#a8655c"], [1.5, 4.6, "#b48c78"], [4.6, 7.85, "#8f7f9c"]] as [number, number, string][]) kit.add("Corpo do fotorreceptor", slab((u, v, q) => [mix(-9, -2.2, u), mix(-W * 2, W * 2, v), mix(z0, z1, q)]), kit.matter(c, { grain: 1.5, tone: 0.2, bump: 0.5, soft: 0.5, pebble: [0.35, 0.9, 0.5] }));
  kit.joined("Epitélio pigmentado", fringe, kit.matter("#a5735c", { soft: 0.6 }));
  // A coroide tem uns 2 a 3 décimos de milímetro: aqui ela segue para fora da tela, com vasos cada vez mais largos.
  kit.add("Coroide", slab((u, v, q) => [mix(-9, -0.05, u), mix(-44, 44, v), mix(-60, -2.9, q)]), kit.matter("#9a463f", { grain: 1.6, tone: 0.18, bump: 0.35, soft: 0.45 }));
  vesselLane(kit, [[-0.1, -14, -3.7], [-0.05, 0, -3.65], [-0.1, 14, -3.8]], 0.55, { count: 34 });
  for (const [z, r, n] of [[-6.4, 0.95, 26], [-10.6, 1.5, 28], [-17, 2.2, 28]] as P3[]) vesselLane(kit, [[-0.4, -26, z + 0.4], [-0.2, -8, z - 0.5], [-0.25, 7, z + 0.5], [-0.4, 26, z - 0.3]], r, { count: n, speed: 0.012, name: z < -8 ? "Veia" : "Arteríola", dark: z < -8 });
  kit.add("Camada de contatos", slab((u, v, q) => [mix(-9, -0.05, u), mix(-W, W, v), mix(7.85, 9.4, q)]), kit.matter("#ecd9cd", { grain: 3, tone: 0.14, bump: 0.3, soft: 0.6 }));
  // A luz chega por cima e atravessa tudo antes de ser captada.
  kit.stream("Luz", new T.SphereGeometry(0.05, 8, 6), kit.matter("#fff6b0", { glow: 1, soft: 1 }), [[0.35, 0, 10], [0.3, 0, 3], [0.22, 0, -0.6]], 14, 0.22, { spread: 0.7 });
  kit.mark("Discos do bastonete", 0.1, 0, -0.1); kit.mark("Bastonete", 0.1, seats[0] ? 0.38 : 0, 0.7); kit.mark("Corpo do fotorreceptor", 0.12, 0, 2.6); kit.mark("Epitélio pigmentado", 0.02, 0.5, -2.5); kit.mark("Grão de melanina", 0.05, -0.4, -1.9); kit.mark("Coroide", 0.0, -1.4, -4.6); kit.mark("Contato com o próximo neurônio", 0.1, 0.1, 7.7);
  const near = seats.filter((p) => p[1] > -0.5).sort((a, b) => Math.abs(a[0]) - Math.abs(b[0]))[1];
  if (near) kit.marks[1].p = [near[1] + 0.1, near[0], 0.5];
  return kit;
}

/** Esmalte do dente: prismas de cristal, lado a lado, da dentina até perto da superfície. */
export function prismas() {
  const kit = start(719, "#6d675a"), rnd = kit.rnd, { bend } = deepSide(-2.5, -11, 7), rods: Part[] = [], rims: Part[] = [], step = 0.52, up = 3.4;
  const wave = (z: number, k: number) => 0.26 * Math.sin(z * 0.34 + k * 0.28);
  const seeds = honeycomb(9, 7, step, 0.06, rnd).map(([y, x]) => [y, x - 6.6] as P2), h = seeds.filter((p) => p[1] > -0.5).reduce((a, b) => (Math.hypot(...b) < Math.hypot(...a) ? b : a)), [dy] = h;
  packed(seeds, 0.34, { n: 8, gap: 0.03, soft: 6 }).forEach((o, i) => {
    const [y0, x0] = [o.at[0] - dy, o.at[1]], n = o.r.length;
    if (x0 > 0.2) return;
    const front = x0 > -step * 0.75, row = Math.round(x0 / step), nz = front ? 22 : 4;
    rods.push({ g: slab((u, v, q) => { const j = v * n, a = Math.floor(j) % n, b = (a + 1) % n, f = j % 1, t0 = (a / n) * 6.2832, t1 = (b / n) * 6.2832, z = mix(-12, up + 0.05 * Math.sin(i * 7), u), x = x0 + mix(Math.sin(t0) * o.r[a], Math.sin(t1) * o.r[b], f) * (0.02 + 0.98 * q), y = y0 + mix(Math.cos(t0) * o.r[a], Math.cos(t1) * o.r[b], f) * (0.02 + 0.98 * q); return [Math.min(front ? 0 : 9, x + 0.04 * Math.sin(z + i)), y + wave(z, row), z]; }, nz, n, 1), c: vary("#ffffff", 0.07, rnd) });
    if (front && Math.abs(y0) < 5) for (const s of [-1, 1]) rims.push({ g: tube(Array.from({ length: 50 }, (_, k): P3 => { const z = mix(-12, up, k / 49); return [0.006, y0 + s * step * 0.485 + wave(z, row), z]; }), 0.016, 5, { cap: 0 }) });
  });
  kit.joined("Prisma do esmalte", rods, kit.matter("#efe9da", { grain: 3, tone: 0.06, bump: 0.1, rough: 0.2, gloss: 0.7, soft: 0.6, lines: ["y", 0.035, 0.3] }));
  kit.joined("Bainha do prisma", rims, kit.matter("#c9a66a", { soft: 0.6 }));
  kit.mark("Prisma do esmalte", 0.02, 0.02, 0.4); kit.mark("Bainha do prisma", 0.02, step * 0.485 + wave(-0.7, 0), -0.7);
  bend(kit);
  return kit;
}

/** Um fio de cabelo cortado: capa em telhas, córtex com queratina e o miolo. */
export function cabelo() {
  const kit = start(727, "#3a271c"), rnd = kit.rnd, R = 4.0, zc = -2.1, cells: Part[] = [], plates: Part[] = [], pith: Part[] = [], grains: Item[] = [], air: Item[] = [], seeds = honeycomb(R, R, 0.5, 0.5, rnd).filter((p) => Math.hypot(...p) < R * 0.9 && Math.hypot(...p) > R * 0.2).map(([y, z]) => [y, z + zc] as P2), h = seeds.reduce((a, b) => (Math.hypot(...b) < Math.hypot(...a) ? b : a));
  h[0] = 0; h[1] = 0;
  packed(seeds, 0.42, { n: 14, gap: 0.018, soft: 3 }).forEach((o) => {
    const home = !o.at[0] && !o.at[1], cut = home ? 0 : kit.between(-0.12, 0.05), m = o.r.reduce((a, b) => a + b, 0) / o.r.length;
    cells.push({ g: strand(o, -16, cut, { dome: 0.06, steps: 10, sway: 0.03 }), c: vary("#ffffff", 0.2, rnd) });
    for (let k = 0; k < (home ? 3 : 5); k++) { const a = rnd() * 6.28, q = (0.45 + 0.4 * rnd()) * m; grains.push({ p: [cut + 0.02, o.at[0] + Math.cos(a) * q, o.at[1] + Math.sin(a) * q], x: [1, 0.2, 0], s: [0.05, 0.032, 0.032] }); }
  });
  // Cutícula: escamas finas sobrepostas, com a ponta virada para a ponta do pelo.
  for (let l = 0; l < 6; l++) for (let j = 0; j < 9; j++) { const x1 = 0.02 - j * 2.1 - l * 0.35 + (l ? 0 : 0), a0 = l * 0.9 + j * 0.4, r0 = R * 0.915 + l * 0.055; plates.push({ g: slab((u, v, q) => { const a = a0 + v * 6.2832, x = Math.min(0.02, mix(x1 - 2.6, x1 + 0.12 * Math.sin(a * 5 + l), u)), r = r0 + u * 0.045 + (q - 0.5) * 0.045; return [x, Math.cos(a) * r, zc + Math.sin(a) * r]; }, 3, 80, 1), c: vary("#ffffff", 0.12, rnd) }); }
  kit.joined("Células do córtex", cells, kit.matter("#a8744a", { ...wet, grain: 5, lines: ["y", 0.05, 0.25] }));
  kit.joined("Cutícula do pelo", plates, kit.matter("#dcb488", { soft: 0.6, gloss: 0.6, rough: 0.28, grain: 3 }));
  // O fio não está sozinho: em volta há outros, lado a lado, cortados um pouco mais atrás.
  const lock: Part[] = [], side = 2 * R + 1.4;
  for (let j = -7; j <= 2; j++) for (let i = -5; i <= 4; i++) {
    if (!i && !j) continue;
    const y = (i + (Math.abs(j) % 2) * 0.5) * side + kit.between(-0.5, 0.5), z = zc + j * side * 0.87 + kit.between(-0.5, 0.5), end = -1.5 - rnd() * 3, r = R * kit.between(0.92, 1.05), turn = kit.between(-0.03, 0.03);
    lock.push({ g: surface(22, 20, (u, v) => { const k = u * 11, x = mix(-44, end, u), a = -v * 6.2832, scale = 1 + 0.02 * (Math.floor(k) + 1 - k); return [x, y + (x - end) * turn + Math.cos(a) * r * scale, z + Math.sin(a) * r * scale]; }), c: vary("#ffffff", 0.16, rnd) }, { g: sheet(Array.from({ length: 24 }, (_, k): P2 => [y + Math.cos((k / 24) * 6.2832) * r, z + Math.sin((k / 24) * 6.2832) * r]), end - 0.01), c: vary("#ffffff", 0.1, rnd) });
  }
  kit.joined("Cutícula do pelo", lock, kit.matter("#a9764c", { both: true, soft: 0.5, gloss: 0.5, rough: 0.34, grain: 2, lines: ["x", 0.9, 0.35] }));
  pith.push({ g: tube([[-16, 0, zc], [-0.02, 0, zc]], R * 0.2, 24, { cap: 0.1 }) });
  kit.joined("Medula do pelo", pith, kit.matter("#5a3824", { soft: 0.4, grain: 3, tone: 0.3, bump: 0.5, pebble: [0.24, 1, 0.5] }));
  for (let k = 0; k < 16; k++) { const a = rnd() * 6.28, q = Math.sqrt(rnd()) * R * 0.15; air.push({ p: [0.0, Math.cos(a) * q, zc + Math.sin(a) * q], s: 0.07 + rnd() * 0.06 }); }
  dots(kit, "Medula do pelo", air, "#24130c");
  dots(kit, "Grão de melanina", grains, "#2b1710", {}, [6, 4]);
  kit.mark("Células do córtex", 0.03, 0.05, 0.05); kit.mark("Cutícula do pelo", 0.04, 0.35, zc + R * 1.03); kit.mark("Medula do pelo", 0.05, 0.1, zc); kit.mark("Grão de melanina", 0.06, grains[8].p[1], grains[8].p[2]);
  const g = grains.filter((q) => Math.hypot(q.p[1], q.p[2]) > 0.6).reduce((a, b) => (Math.hypot(b.p[1] + 0.8, b.p[2] - 0.5) < Math.hypot(a.p[1] + 0.8, a.p[2] - 0.5) ? b : a));
  kit.marks[3].p = [0.06, g.p[1], g.p[2]];
  return kit;
}

/** Gânglio: corpos grandes de neurônios, cada um cercado de células de apoio. */
export function neuronioGanglio() {
  const kit = start(733, "#6a4640"), rnd = kit.rnd, { bend } = deepSide(-5, -15, 10), bodies: Part[] = [], grains: Item[] = [], cores: Item[] = [], dotsIn: Item[] = [], coat: Part[] = [], coatCore: Item[] = [], wires: Part[] = [], power: Item[] = [];
  const seats: [number, number, number][] = [[0.9, -0.95, 2.35], [6.4, -0.2, 2.1], [-4.7, 0.9, 2.2], [3.6, 4.4, 2.0], [-2.1, 5.5, 1.8], [-3.2, -5.2, 2.2], [3.9, -5.6, 2.1], [9.6, 4.2, 1.9], [-8.4, -3.6, 1.8], [8.4, -5.2, 1.7], [-8, 5.4, 1.9], [-0.6, -10.4, 2.1], [6.2, -10.8, 1.9], [-7.4, -9.6, 1.9], [-3.6, -14.8, 1.8], [3, -15.6, 2]];
  seats.forEach(([y, z, r], i) => {
    const x = i ? kit.between(-0.6, 0) : 0, o = { at: [y, z] as P2, r: round([0, 0], r, 30, 0.035, i + 1).map((p) => Math.hypot(...p)) };
    bodies.push({ g: surface(16, 36, (u, v) => { const a = u * Math.PI * 0.5, t = v * Math.PI * 2, k = Math.cos(a), q = o.r[Math.round(v * 29) % 30]; return [x - Math.sin(a) * r, y + Math.cos(t) * q * k, z + Math.sin(t) * q * k]; }), c: vary("#ffffff", 0.08, rnd) }, { g: sheet(o.r.map((q, k): P2 => { const t = (k / 30) * 6.2832; return [y + Math.cos(t) * q, z + Math.sin(t) * q]; }), x), c: vary("#ffffff", 0.08, rnd) });
    const cy = y + (i ? 0.2 : 0.75), cz = z + (i ? 0.1 : -0.35);
    cores.push({ p: [x + 0.02, cy, cz], s: [0.55, r * 0.34, r * 0.34] });
    dotsIn.push({ p: [x + 0.5, cy + 0.08, cz + 0.1], s: 0.2 });
    // Grumos de Nissl: retículo cheio de ribossomos.
    for (let k = 0; k < (i ? 60 : 130); k++) { const a = rnd() * 6.28, q = Math.sqrt(rnd()) * r * 0.9, p: P3 = [x + 0.02, y + Math.cos(a) * q, z + Math.sin(a) * q]; if (Math.hypot(p[1] - cy, p[2] - cz) > r * 0.4 && (i || Math.hypot(p[1], p[2]) > 0.3)) grains.push({ p, x: [0, rnd() - 0.5, rnd() - 0.5], s: [0.17, 0.075, 0.075], c: vary("#ffffff", 0.2, rnd) }); }
    if (!i) grains.push({ p: [0.0, 0, 0], x: [0, 1, 0.3], s: [0.26, 0.05, 0.13] });
    for (let k = 0; k < 40; k++) { const a = rnd() * 6.28, q = Math.sqrt(rnd()) * r * 0.9, p: P3 = [x + 0.02, y + Math.cos(a) * q, z + Math.sin(a) * q]; if (Math.hypot(p[1] - cy, p[2] - cz) > r * 0.4 && Math.hypot(p[1], p[2]) > 0.35) power.push({ p, x: [0, rnd() - 0.5, rnd() - 0.5], s: 0.07 }); }
    for (let k = 0; k < 7; k++) { const a = (k / 7) * 6.28 + i, w = 0.42; coat.push({ g: slab((u, v, q) => { const t = a + (v - 0.5) * 2 * w, rr = r * 1.045 + q * 0.27 * Math.sqrt(Math.max(0.02, 1 - (2 * v - 1) ** 2)); return [x + mix(-0.9, 0.02, u), y + Math.cos(t) * rr, z + Math.sin(t) * rr]; }, 1, 12, 1), c: vary("#ffffff", 0.12, rnd) }); coatCore.push({ p: [x + 0.05, y + Math.cos(a) * r * 1.1, z + Math.sin(a) * r * 1.1], x: [0, -Math.sin(a), Math.cos(a)], s: [0.32, 0.1, 0.12] }); }
    wires.push({ g: tube(curve([[x - 0.5, y - r * 0.6, z + r * 0.6], [x - 0.3, y - r * 1.1, z + r * 1.0], [x - 0.6, y - r * 1.5, z + r * 1.6], [x - 1.2, y - r * 2.4, z + r * 1.9]], 24), 0.2, 9) });
  });
  for (let i = 0; i < 26; i++) { const z = kit.between(-15, 9), x = -1.6 - rnd() * 2; wires.push({ g: tube(curve([[x, -14, z], [x + 0.3, -5, z + 0.8 * Math.sin(i)], [x, 4, z + 0.7 * Math.cos(i * 2)], [x + 0.2, 14, z]], 30), 0.2 + rnd() * 0.12, 9), c: vary("#ffffff", 0.14, rnd) }); }
  kit.joined("Corpo do neurônio", bodies, kit.matter("#eab377", { ...wet, both: true }));
  dots(kit, "Grumo de Nissl", grains, "#8d6bc0");
  nuclei(kit, cores, "#b9a3e4");
  dots(kit, "Nucléolo", dotsIn, "#5d3d9c");
  mitos(kit, power);
  kit.joined("Célula satélite", coat, kit.matter("#9cc7b4", { soft: 0.65, grain: 3 }));
  nuclei(kit, coatCore);
  kit.joined("Axônio", wires, kit.matter("#f0d991", { soft: 0.6, grain: 3 }));
  kit.add("Tecido conjuntivo", slab((u, v, q) => [mix(-6, -2.6, u), mix(-24, 20, v), mix(-26, 14, q)], 1, 1, 24), kit.matter("#e0aa9c", { grain: 1.4, tone: 0.14, bump: 0.3, soft: 0.5 }));
  wool(kit, "Colágeno", 150, () => { const p: P2 = [kit.between(-13, 13), kit.between(-17, 9)]; return seats.every(([y, z, r]) => Math.hypot(p[0] - y, p[1] - z) > r * 1.3) ? p : null; }, { long: 0.9, thin: 0.05, color: "#f6dccb", x: -0.8 });
  vesselLane(kit, [[-0.6, -15, -2.4], [-0.5, -5.4, -2.2], [-0.4, -1.9, -2.9], [-0.4, 0.6, -4.0], [-0.5, 6.3, -3.1], [-0.6, 15, -2.2]], 0.42, { count: 36 });
  kit.mark("Corpo do neurônio", 0.02, 0.4, 0.75); kit.mark("Grumo de Nissl", 0.1, 0, 0); kit.mark("Nucléolo", 0.7, seats[0][0] + 0.83, seats[0][1] - 0.25); kit.mark("Célula satélite", 0.05, seats[0][0] - 2.0, seats[0][1] - 1.5); kit.mark("Axônio", -0.2, 0.9 - 2.35 * 1.1, -0.95 + 2.35); kit.mark("Capilar", 0, 0.6, -4.0);
  const s = coatCore.filter((_, k) => k < 7).sort((a, b) => a.p[1] + a.p[2] - b.p[1] - b.p[2])[0];
  kit.marks[3].p = [0.08, s.p[1], s.p[2]];
  bend(kit);
  return kit;
}

/** Membrana sinovial: células redondas que fabricam o líquido da articulação. */
export function sinoviocitos() {
  const kit = start(739, "#66503a"), rnd = kit.rnd, { bend } = deepSide(-4.8, -13, 8), W = 15, list: Part[][] = [[], []], cores: Item[] = [], grains: Item[] = [], seeds: P2[] = [], sort: number[] = [];
  const top = (y: number) => 0.32 * Math.sin(y * 0.42) + 0.1 * Math.sin(y * 1.2 + 0.6) - 0.1 * Math.sin(0.6);
  for (const [z, w] of [[-0.62, 1.22], [-1.78, 1.45]] as P2[]) for (let y = -W; y < W; y += w * (0.92 + rnd() * 0.2)) { seeds.push([y, z + top(y) + (rnd() - 0.5) * 0.24]); sort.push(rnd() < 0.35 ? 1 : 0); }
  const h = seeds.reduce((a, b) => (Math.hypot(b[0], b[1] + 0.6) < Math.hypot(a[0], a[1] + 0.6) ? b : a)); h[0] = 0; h[1] = -0.62;
  packed(seeds, 0.76, { n: 20, gap: 0.05, soft: 4 }).forEach((o, i) => {
    const home = !o.at[0], cut = home ? 0 : kit.between(-0.2, 0.08), k = home ? 0 : sort[i];
    // A de cima encosta no líquido com a borda alta exatamente na chegada.
    if (home) { const q = o.r[5]; o.at[1] = -q; }
    list[k].push({ g: strand(o, -1.1, cut, { dome: home ? 0.03 : 0.2 }), c: vary("#ffffff", 0.14, rnd) });
    cores.push({ p: [cut + (home ? 0.02 : 0.1), o.at[0], o.at[1] - 0.08], s: [0.22, 0.34, 0.27], c: vary("#ffffff", 0.18, rnd) });
    for (let n = 0; n < 16; n++) { const a = rnd() * 6.28, q = (0.62 + rnd() * 0.28) * o.r[Math.floor(((a / 6.2832) * o.r.length)) % o.r.length]; grains.push({ p: [cut + 0.07, o.at[0] + Math.cos(a) * q, o.at[1] + Math.sin(a) * q], s: k ? 0.09 : 0.055 }); }
  });
  kit.joined("Célula da sinóvia", list[0], kit.matter("#e2a08e", wet));
  kit.joined("Macrófago", list[1], kit.matter("#cdb2dc", wet));
  nuclei(kit, cores);
  dots(kit, "Vesícula", grains, "#f7dfa6");
  kit.add("Célula da sinóvia", slab((u, v, q) => { const y = mix(-W, W, v), x = mix(-13, -1, u); return [x, y, mix(-2.4, top(y) - 0.12 + 0.14 * Math.sin(y * 5 + x * 4), q)]; }, 14, 90, 1), kit.matter("#d99583", { pebble: [1.1, 0.9, 0.4], soft: 0.5, grain: 2 }));
  kit.add("Tecido frouxo", slab((u, v, q) => [mix(-13, -0.6, u), mix(-W * 1.5, W * 1.5, v), mix(-22, -2.3, q)], 1, 1, 24), kit.matter("#ecc0ab", { grain: 1.4, tone: 0.14, bump: 0.3, soft: 0.5 }));
  wool(kit, "Colágeno", 260, () => [kit.between(-W, W), kit.between(-16, -2.7)], { long: 1.2, thin: 0.06, color: "#f6dccb", x: -0.5 });
  vesselLane(kit, [[-0.4, -16, -3.6], [-0.3, -5, -3.3], [-0.3, 3, -3.9], [-0.4, 16, -3.4]], 0.45, { count: 40 });
  kit.add("Líquido sinovial", slab((u, v, q) => { const y = mix(-W, W, v); return [mix(-13, 0.3, u), y, mix(top(y) + 0.03, 9, q)]; }, 1, 80, 1), kit.matter("#f4dfa0", { alpha: 0.14, soft: 1, rough: 0.05, gloss: 0.9 })).renderOrder = 5;
  const threads: Part[] = []; for (let i = 0; i < 90; i++) { const y = kit.between(-12, 12), z = kit.between(0.7, 7), a = rnd() * 6.28; threads.push({ g: tube(curve(Array.from({ length: 6 }, (_, k): P3 => [-0.2 - rnd() * 3, y + Math.cos(a) * k * 0.5 + 0.3 * Math.sin(k * 2 + i), Math.max(0.5, z + Math.sin(a) * k * 0.4 + 0.3 * Math.cos(k * 1.7 + i))]), 26), 0.02, 4, { cap: 0 }) }); }
  kit.joined("Ácido hialurônico", threads, kit.matter("#f7d98a", { soft: 0.8, glow: 0.12, alpha: 0.7 }));
  kit.mark("Célula da sinóvia", 0.02, 0.4, -0.35); kit.mark("Líquido sinovial", 0.2, 0.8, 1.6); kit.mark("Ácido hialurônico", -0.4, -1.4, 1.9); kit.mark("Capilar", 0.1, 1.4, -3.75); kit.mark("Tecido frouxo", -0.55, -1.2, -3.0); kit.mark("Vesícula", 0.1, grains[0].p[1], grains[0].p[2]);
  const g = grains.reduce((a, b) => (Math.hypot(b.p[1] + 0.35, b.p[2] + 0.3) < Math.hypot(a.p[1] + 0.35, a.p[2] + 0.3) ? b : a)); kit.marks[5].p = [0.1, g.p[1], g.p[2]];
  bend(kit);
  return kit;
}

/** Líquidos do olho: um gel com fios finos (vítreo) ou quase só água (aquoso). */
export function liquido(kind: "vitreo" | "humor" = "vitreo") {
  const kit = start(743 + kind.length, "#3f606c"), rnd = kit.rnd, gel = kind === "vitreo", W = 14;
  const drift = (name: string, color: string, r: number, count: number, amp: number) => { const items = Array.from({ length: count }, (): Item => ({ p: [-rnd() * 9 + 0.8, kit.between(-W, W), kit.between(-20, 9)] })), m = kit.many(name, new T.SphereGeometry(r, 8, 6), kit.matter(color, { glow: 0.35, soft: 0.8 }), items), mat = new T.Matrix4(); kit.ticks.push((t) => { items.forEach((it, i) => m.setMatrixAt(i, mat.makeTranslation(it.p[0] + amp * Math.sin(t * 0.8 + i), it.p[1] + amp * Math.cos(t * 0.63 + i * 2), it.p[2] + amp * Math.sin(t * 0.71 + i * 3)))); m.instanceMatrix.needsUpdate = true; }); return m; };
  if (gel) {
    const net: Part[] = [];
    for (let i = 0; i < 1100; i++) { const a = rnd() * 6.283, b = (rnd() - 0.5) * 1.2, c: P3 = [-(rnd() ** 1.5) * 10, kit.between(-W, W), kit.between(-26, 9)], l = 4 + rnd() * 4, d: P3 = [Math.sin(b) * 0.4, Math.cos(a), Math.sin(a)]; net.push({ g: tube(curve([[c[0] - d[0] * l, c[1] - d[1] * l, c[2] - d[2] * l], [c[0], c[1] + 0.4 * Math.sin(i), c[2] + 0.4 * Math.cos(i)], [c[0] + d[0] * l, c[1] + d[1] * l, c[2] + d[2] * l]].map((p) => [Math.min(0, p[0]), p[1], p[2]] as P3), 12), 0.017, 4, { cap: 0 }), c: vary("#ffffff", 0.2, rnd) }); }
    net.push({ g: tube(curve([[-0.6, -9, -2], [-0.1, -3, -0.5], [0, 0, 0], [-0.1, 3, 0.4], [-0.7, 9, 2.4]], 50), 0.02, 6) });
    kit.joined("Fibra de colágeno", net, kit.matter("#eaf7fb", { soft: 0.9, glow: 0.12 }));
    kit.joined("Célula do vítreo", [{ g: blob([0.5, 0.75, 0.6], 0.16, 4, 26, 18).translate(-0.8, 3.4, 1.7) }, ...[0.3, 1.6, 2.9, 4.1, 5.3].map((a) => ({ g: tube(curve([[-0.8, 3.4, 1.7], [-0.7, 3.4 + Math.cos(a) * 0.9, 1.7 + Math.sin(a) * 0.9], [-0.8, 3.4 + Math.cos(a + 0.2) * 1.6, 1.7 + Math.sin(a + 0.2) * 1.6]], 12), (k) => 0.16 * (1 - 0.75 * k), 7) }))], kit.matter("#c9b0e2", { soft: 0.7, grain: 3 }));
    nuclei(kit, [{ p: [-0.38, 3.35, 1.75], s: [0.2, 0.32, 0.27] }]);
    drift("Ácido hialurônico", "#f2cf86", 0.04, 420, 0.1);
    kit.mark("Fibra de colágeno", 0.03, 1.4, 0.2); kit.mark("Célula do vítreo", -0.3, 3.4, 2.1);
  } else {
    drift("Proteína dissolvida", "#8fc4f0", 0.05, 70, 0.2); drift("Glicose", "#f7f2e6", 0.035, 380, 0.25); drift("Oxigênio (O₂)", "#ff7a6c", 0.028, 260, 0.3);
  }
  kit.mark(gel ? "Humor vítreo" : "Humor aquoso", -0.5, -1.2, -1.0);
  if (!gel) for (const m of [...kit.root.children]) if ((m as T.InstancedMesh).isInstancedMesh) kit.follow(m.name, m as T.InstancedMesh, 0, m.name === "Glicose" ? 1.4 : -0.6, m.name === "Glicose" ? 0.6 : 1.6);
  return kit;
}
