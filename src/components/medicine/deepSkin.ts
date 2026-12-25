import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { deepSide } from "./deepBend";
import { retreat } from "./deepFibre";
import { Kit, blob, circle, curve, honeycomb, mix, packed, pillar, redCell, slab, smooth, strand, surface, tube, vary, type Item, type P2, type P3 } from "./deepKit";

export type Skin = "fina" | "grossa" | "cabeluda";

/** Tubo que muda de cor pelo caminho: o sangue entra vermelho, da arteríola, e sai escuro, para a vênula. */
function flow(path: P3[], r: (k: number) => number, sides: number, hue: (k: number) => T.Color) {
  const g = tube(path, r, sides, { cap: 0.6 }), rings = path.length + 4, n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const c = hue(Math.min(1, Math.max(0, i < rings * sides ? (Math.floor(i / sides) - 2) / (path.length - 1) : i - rings * sides))); a.set([c.r, c.g, c.b], i * 3); }
  g.setAttribute("color", new T.BufferAttribute(a, 3));
  return g;
}
const arterial = new T.Color("#dd4038"), venous = new T.Color("#7a4a94");
const turning = (k: number) => arterial.clone().lerp(venous, smooth((k - 0.3) / 0.35));

/** Tecido: epiderme, derme e gordura, com pelo, glândulas, vasos e nervos. Unidade: 1 mm. */
export function pele(kind: Skin = "fina") {
  const kit = new Kit(89), rnd = kit.rnd, thick = kind === "grossa", scalp = kind === "cabeluda";
  kit.unit = 1e-3;
  kit.haze = 11;
  kit.back = "#191012";
  // Palma e sola têm cristas (as digitais) e uma camada morta bem mais grossa.
  const horn = thick ? 0.34 : 0.022, live = thick ? 0.16 : 0.075, fatTop = -1.75, low = -6.2;
  const s = (x: number, y: number) => (thick ? 0.05 + 0.055 * Math.cos((y / 0.46) * Math.PI * 2) : 0.0115 + 0.014 * (1 - Math.cos(y * 5.2 + 0.7 * Math.sin(x * 2.1))) * Math.min(1, Math.abs(y) * 2) + 0.012 * Math.sin(x * 4.3) * Math.min(1, Math.abs(x) * 2));
  const rete = (x: number, y: number) => 0.5 + 0.5 * Math.cos((y / (thick ? 0.23 : 0.17)) * Math.PI * 2 + 0.5 * Math.sin(x * 3)), base = (x: number, y: number) => s(x, y) * 0.4 - horn - live + (thick ? 0.1 : 0.04) * rete(x, y);
  const fat = (y: number) => fatTop + 0.16 * Math.sin(y * 1.3 + 0.6) + 0.07 * Math.sin(y * 3.7);
  const X0 = -9, W = 9, ny = thick ? 420 : 300;
  const layer = (name: string, lo: (x: number, y: number) => number, hi: (x: number, y: number) => number, m: T.Material, x0: number, x1: number, parent: T.Object3D = kit.root, nu = 2) => kit.add(name, slab((u, v, w) => { const x = mix(x0, x1, u), y = mix(-W, W, v); return [x, y, mix(lo(x, y), hi(x, y), w)]; }, nu, ny, 1), m, parent);
  const tone = "#e9b596", mats = {
    horn: kit.matter(tone, { pebble: thick ? undefined : [0.34, 0.16, 0.12], grain: 9, tone: 0.07, bump: 0.16, rough: 0.5, soft: 0.45, gloss: 0.12, lines: ["y", 0.012, 0.16] }),
    live: kit.matter("#c96f77", { pebble: [0.016, 0.6, 0.35], grain: 12, tone: 0.1, soft: 0.4 }),
    derm: kit.matter("#e7a7a0", { grain: 5, tone: 0.12, bump: 0.3, rough: 0.48, soft: 0.5, lines: ["y", 0.05, 0.22] }),
    fat: kit.matter("#efc45f", { pebble: [0.11, 0.9, 0.35], grain: 3, tone: 0.1, soft: 0.5, gloss: 0.25 }),
  };
  const build = (x0: number, x1: number, parent?: T.Object3D) => {
    layer("Camada córnea", (x, y) => s(x, y) - horn, s, mats.horn, x0, x1, parent, scalp ? 12 : thick ? 20 : 26);
    layer("Epiderme viva", base, (x, y) => s(x, y) - horn, mats.live, x0, x1, parent);
    layer("Derme", (_, y) => fat(y), base, mats.derm, x0, x1, parent);
    layer("Hipoderme (gordura)", () => low, (_, y) => fat(y), mats.fat, x0, x1, parent);
  };
  build(X0, 0);
  const lid = new T.Group();
  kit.root.add(lid);
  build(0.001, 10, lid);
  retreat(kit, lid);
  // Gordura: cada bolinha é uma célula de verdade, de perto de 0,1 mm.
  const drops: Item[] = [];
  for (const [y, z] of honeycomb(6, 2.6, 0.105, 0.35, rnd)) { const zz = z - 4.2; if (rnd() > (Math.abs(y) - 3) / 3 && zz < fat(y) - 0.05 && zz > low) { const lobe = Math.sin(y * 2.1 + 0.4) * Math.cos(zz * 2.4) ; if (Math.abs(lobe) > 0.13) drops.push({ p: [0.005 + rnd() * 0.02, y, zz], s: [0.045, 0.054 + rnd() * 0.006, 0.054 + rnd() * 0.006], c: vary("#ffffff", 0.16, rnd) }); } }
  kit.many("Célula de gordura", new T.SphereGeometry(1, 6, 4), kit.matter("#f6cf6c", { soft: 0.7, gloss: 0.5, rough: 0.28, tone: 0.04 }), drops);
  // Feixes de colágeno trançados na derme.
  // Nem o colágeno nem os vasos entram na epiderme: param logo abaixo dela.
  const wool: { g: T.BufferGeometry; c: T.Color }[] = [], under = (z: number) => Math.min(z, thick ? -0.56 : -0.14);
  for (let i = 0; i < 520; i++) {
    const y = kit.between(-5, 5), z = kit.between(fatTop + 0.1, -0.2), a = (rnd() - 0.5) * 1.5 + (rnd() < 0.3 ? 1.4 : 0), l = 0.12 + rnd() * 0.22, x = 0.004 + rnd() * 0.012;
    wool.push({ g: tube(curve([[x - 0.02, y - Math.cos(a) * l, under(z - Math.sin(a) * l)], [x, y, under(z + 0.02)], [x - 0.02, y + Math.cos(a) * l, under(z + Math.sin(a) * l)]], 6), 0.006 + rnd() * 0.012 * smooth((-0.2 - z) / 0.7), 4, { cap: 0 }), c: vary("#ffffff", 0.2, rnd) });
  }
  kit.joined("Colágeno da derme", wool, kit.matter("#f4c4ba", { soft: 0.6, grain: 9 }));
  const vessel = (name: string, color: string, path: P3[], r: number | ((k: number) => number), n = 40) => kit.add(name, tube(curve(path, n), r, 9), kit.matter(color, { gloss: 0.5, soft: 0.45, grain: 9 }));
  // Rede de vasos no fundo da derme, com ramos até as papilas.
  const red = "#d63f38", blue = "#5d3a78", P = thick ? 0.23 : 0.17;
  // Dois vasos deitados logo abaixo da epiderme: a arteríola, vermelha, e a vênula, roxa, um pouco mais fundo.
  const sway = (y: number) => (thick ? -0.22 : 0) + 0.02 * Math.sin((y + 4.8) * 6.7), zA = (y: number) => -0.36 + sway(y), zV = (y: number) => -0.425 + sway(y), bed: { g: T.BufferGeometry }[][] = [[], []];
  vessel("Vaso da pele", red, Array.from({ length: 13 }, (_, i): P3 => [0.03, -6 + i, -1.45 + 0.1 * Math.sin(i * 1.7)]), 0.036, 120);
  vessel("Vaso da pele", blue, Array.from({ length: 13 }, (_, i): P3 => [0.035, -6 + i, -1.57 + 0.1 * Math.sin(i * 1.7 + 0.4)]), 0.046, 120);
  for (let i = 0; i < 9; i++) { const y = -4.6 + i * 1.12 + 0.2; [0, 0.07].forEach((o, b) => bed[b].push({ g: tube(curve([[0.02, y + o, -1.48], [0.02, y + 0.1 + o, -1.0], [0.02, y - 0.05 + o, thick ? -0.72 : -0.55], [0.014, y + o, (b ? zV : zA)(y + o)]], 24), 0.017, 10) })); }
  [zA, zV].forEach((z, b) => bed[b].push({ g: tube(Array.from({ length: 200 }, (_, i): P3 => { const y = -4.8 + i * 0.048; return [0.013, y, z(y)]; }), b ? 0.0155 : 0.0125, 10) }));
  kit.joined("Arteríola", bed[0], kit.matter(red, { gloss: 0.4, soft: 0.5, grain: 20 }));
  kit.joined("Vênula", bed[1], kit.matter(blue, { gloss: 0.4, soft: 0.5, grain: 20 }));
  const loops: T.BufferGeometry[] = [];
  for (let y = -26; y <= 26; y++) {
    // Cada papila tem uma alça de capilar: é assim que a epiderme, que não tem vaso, recebe alimento.
    // Ela sai da arteríola, sobe, dá a volta, passa por cima da arteríola sem tocar nela e termina na vênula.
    const c = y * P, tip = base(0, c) - 0.014, w = 0.021, a = zA(c - w), v = zV(c + w), over = zA(c + w);
    loops.push(flow(curve([[0.013, c - w, a], [0.012, c - w, mix(a, tip, 0.55)], [0.008, c - w * 0.6, tip - 0.006], [0.008, c + w * 0.6, tip - 0.006], [0.013, c + w, mix(a, tip, 0.55)], [0.034, c + w, over + 0.02], [0.034, c + w, over - 0.02], [0.016, c + w, v]], 34), (k) => 0.0046 + 0.0014 * k, 8, turning));
  }
  kit.add("Capilar da papila", mergeGeometries(loops), kit.matter("#ffffff", { gloss: 0.4, soft: 0.5, grain: 20 }));
  loops.forEach((g) => g.dispose());
  // Glândula de suor: um novelo no fundo e um ducto que sobe até o poro.
  const sweat = (y: number) => {
    const coil: P3[] = Array.from({ length: 90 }, (_, i) => { const f = i / 89; return [0.06 + 0.06 * Math.sin(i * 0.9), y + 0.16 * Math.sin(i * 0.63) * Math.cos(i * 0.11), -2.15 + 0.15 * Math.cos(i * 0.63) + 0.1 * Math.sin(i * 0.23) + f * 0.12] as P3; });
    const z1 = base(0, y), duct: P3[] = Array.from({ length: 70 }, (_, i) => { const f = i / 69, z = mix(-1.95, s(0, y) + 0.002, f), inside = z > z1; return [0.02 + (inside ? 0.012 * Math.cos(i * 1.6) : 0.015 * Math.sin(i * 0.3)), y + (inside ? 0.014 * Math.sin(i * 1.6) : 0.03 * Math.sin(i * 0.22)), z] as P3; });
    return [{ g: tube(coil, 0.03, 8) }, { g: tube([coil[89], ...duct], 0.013, 7) }];
  };
  kit.joined("Glândula de suor", (thick ? [-3.2, -1.15, 1.6, 3.3] : [-2.9, 2.75]).flatMap(sweat), kit.matter("#6fb3cf", { gloss: 0.5, soft: 0.6, grain: 7 }));
  // Nervos e sensores do tato.
  vessel("Nervo", "#efcf58", Array.from({ length: 9 }, (_, i): P3 => [0.03, -5 + i * 1.25, -1.28 + 0.08 * Math.sin(i * 2.1)]), 0.026, 90);
  const twigs: { g: T.BufferGeometry }[] = [], touch: Item[] = [];
  for (let i = 0; i < 16; i++) { const y = -4.4 + i * 0.58, p = Math.round(y / P) * P, tip = base(0, p); twigs.push({ g: tube(curve([[0.03, y, -1.27], [0.03, y + 0.1, -0.8], [0.02, p + 0.03, -0.42], [0.016, p, tip - 0.05]], 18), 0.0055, 5) }); if (thick) touch.push({ p: [0.01, p, tip - 0.055], s: [0.014, 0.018, 0.04] }); }
  kit.joined("Nervo", twigs, kit.matter("#efcf58", { soft: 0.6 }));
  // Típico da pele sem pelo (palma e sola); na pele fina e no couro cabeludo ele não aparece.
  if (touch.length) kit.many("Corpúsculo de Meissner", blob([1, 1, 1], 0.12, 3, 14, 12), kit.matter("#f3e0a0", { soft: 0.7, lines: ["y", 0.006, 0.4] }), touch);
  const onion: { g: T.BufferGeometry; c: string }[] = Array.from({ length: 7 }, (_, i) => { const r = 0.24 - i * 0.032; return { g: surface(18, 26, (u, v) => { const a = u * Math.PI, b = Math.PI * (1 + v); return [0.02 + 0.006 * i + Math.sin(a) * Math.sin(b) * r * 0.7, 4.35 + Math.sin(a) * Math.cos(b) * r, -2.75 + Math.cos(a) * r * 1.35]; }), c: i % 2 ? "#f3dfc4" : "#cfa98e" }; });
  kit.joined("Corpúsculo de Pacini", onion, kit.matter("#ffffff", { both: true, soft: 0.6, gloss: 0.3 }));
  if (!thick) {
    // Pelo: raiz na gordura, glândula de sebo e o músculo que arrepia.
    const lean = 0.34, hair = kit.matter("#5a3a28", { gloss: 0.6, rough: 0.35, soft: 0.3, lines: ["z", 0.02, 0.3] }), sheath = kit.matter("#c97f78", { soft: 0.5, grain: 9, alpha: 0.86 }), sebum = kit.matter("#f2dc8e", { pebble: [0.05, 0.9, 0.3], soft: 0.6, gloss: 0.4 });
    const loose: Record<string, { g: T.BufferGeometry }[]> = { a: [], b: [] };
    const follicle = (y: number, x: number, parent: T.Object3D, open: boolean) => {
      const at = (z: number): P3 => [x, y + (z + 2.7) * lean, z], top = s(x, y + 2.7 * lean) + 0.01, bend: P3[] = [at(-2.66), at(-1.4), at(top), [x + 0.05, y + (top + 3.7) * lean + 0.12, top + 0.95], [x + 0.12, y + (top + 4.4) * lean + 0.55, top + (scalp ? 2.8 : 1.7)]];
      const parts = [{ g: tube(curve(bend, open ? 40 : 8), (k) => 0.034 * (k > 0.75 ? 1 - (k - 0.75) * (scalp ? 0.2 : 2.6) : 1), open ? 9 : 5) }];
      loose[parent === lid ? "b" : "a"].push(...parts);
      if (!open) return;
      const sac = kit.joined("Folículo do pelo", [{ g: tube(curve([at(-2.72), at(-2.4), at(-1.4), at(-0.08)], 26), (k) => 0.105 * (k < 0.12 ? 1.2 : 1) - 0.02 * k, 14) }, { g: blob([0.15, 0.15, 0.19], 0.05, 2).translate(...at(-2.72)) }], sheath, parent);
      sac.renderOrder = 2;
      kit.add("Papila do pelo", blob([0.06, 0.05, 0.09], 0.05, 5).translate(...at(-2.8)), kit.matter("#d8433b", { gloss: 0.4, soft: 0.6 }), parent).position.x = 0.1;
      const g0 = at(-0.62);
      kit.joined("Glândula sebácea", [[0.2, 0.02, 0.1], [0.27, -0.1, 0.09], [0.17, -0.14, 0.085], [0.12, 0.08, 0.07], [0.29, 0.03, 0.07]].map(([dy, dz, r], i) => ({ g: blob([r * 0.9, r, r * 1.1], 0.08, i, 16, 12).translate(g0[0] + 0.01, g0[1] - dy, g0[2] + dz) })), sebum, parent);
      const a = at(-1.55);
      kit.add("Músculo eretor do pelo", tube(curve([[a[0], a[1] + 0.08, a[2]], [a[0], a[1] + 0.52, a[2] + 0.62], [a[0], a[1] + 0.98, -0.25]], 20), (k) => 0.045 * (1 - 0.35 * k), 9), kit.matter("#c4473f", { soft: 0.5, lines: ["z", 0.02, 0.35] }), parent);
    };
    follicle(0.55, 0.03, kit.root, true);
    if (scalp) { follicle(-1.75, 0.03, kit.root, true); follicle(-3.6, 0.03, kit.root, true); follicle(2.5, 0.03, kit.root, true); }
    for (let i = 0; i < (scalp ? 260 : 16); i++) { const x = kit.between(-8.5, -0.4), y = kit.between(-8, 7); follicle(y, x, kit.root, false); }
    for (let i = 0; i < (scalp ? 60 : 4); i++) follicle(kit.between(-8, 7), kit.between(0.5, 8), lid, false);
    kit.joined("Pelo", loose.a, hair);
    kit.joined("Pelo", loose.b, hair, lid);
    kit.mark("Pelo", 0.05, 0.55 + 2.95 * lean, 0.28);
    kit.mark("Glândula sebácea", 0.1, 0.98, -0.66);
    kit.mark("Músculo eretor do pelo", 0.05, 1.45, -0.95);
    kit.mark("Folículo do pelo", 0.12, 0.72, -2.15);
  }
  kit.mark("Camada córnea", 0.004, 0.05, 0.006);
  kit.mark("Epiderme viva", 0.004, -0.11, base(0, -0.11) + 0.04);
  kit.mark("Derme", 0.01, -0.75, -0.85);
  kit.mark("Hipoderme (gordura)", 0.05, -0.8, -3);
  kit.mark("Glândula de suor", 0.12, thick ? -1.15 : -2.9, -2.1);
  kit.mark("Vaso da pele", 0.06, -1.8, -1.45);
  // Os nomes ficam em alças diferentes, para um não cobrir o outro.
  const loopY = P * (thick ? -2 : 2), feedY = P * (thick ? 0.5 : -1.5);
  kit.mark("Capilar da papila", 0.02, loopY + 0.021, mix(zA(loopY), base(0, loopY), 0.6));
  kit.mark("Arteríola", 0.026, feedY, zA(feedY));
  kit.mark("Vênula", 0.029, -P * (thick ? 2.5 : 3.5), zV(-P * (thick ? 2.5 : 3.5)));
  kit.mark("Nervo", 0.06, -3.6, -1.25);
  if (touch.length) kit.mark("Corpúsculo de Meissner", 0.03, touch[2 % touch.length].p[1], touch[2 % touch.length].p[2]);
  return kit;
}

/** Caminhos pelas frestas entre as células encaixadas em `seeds`, de `home` até perto de cada alvo. Alvos vizinhos dividem o começo, e o braço se ramifica. */
function crevices(seeds: P2[], home: P2, aims: P2[]) {
  const step = 0.11, half = 32, wide = half * 2 + 1, near = seeds.filter((s) => Math.hypot(s[0] - home[0], s[1] - home[1]) < 6), cost: number[] = [], best = Array(wide * wide).fill(Infinity), back = Array(wide * wide).fill(-1), open = new Set<number>();
  const at = (i: number): P2 => [home[0] + ((i % wide) - half) * step, home[1] + (Math.floor(i / wide) - 6) * step];
  for (let i = 0; i < wide * wide; i++) {
    const [y, v] = at(i), d = near.map((s) => Math.hypot(s[0] - y, s[1] - v)).sort((a, b) => a - b);
    cost.push(1 + 26 * Math.min(1, d[1] - d[0]) + (v < home[1] - 0.2 ? 40 : 0));
  }
  const start = 6 * wide + half;
  best[start] = 0;
  open.add(start);
  while (open.size) {
    let i = -1;
    for (const o of open) if (i < 0 || best[o] < best[i]) i = o;
    open.delete(i);
    const c = i % wide, r = Math.floor(i / wide);
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      if (c + a < 0 || c + a >= wide || r + b < 0 || r + b >= wide) continue;
      const j = i + a + b * wide, d = best[i] + (Math.hypot(a, b) * (cost[i] + cost[j])) / 2;
      if (d < best[j]) { best[j] = d; back[j] = i; open.add(j); }
    }
  }
  return aims.map(([y, v]) => {
    // O alvo é a fresta mais próxima do ponto pedido.
    let end = start, far = Infinity;
    cost.forEach((k, i) => { const p = at(i), d = Math.hypot(p[0] - home[0] - y, p[1] - home[1] - v) + k * 0.4; if (d < far) { far = d; end = i; } });
    const path: P2[] = [];
    for (let i = end; i >= 0; i = back[i]) path.unshift(at(i));
    return path.filter((_, i) => i % 3 === 0 || i === path.length - 1);
  });
}

/** Célula: da célula viva no fundo à pele morta que solta. Unidade: 10 µm. */
export function epiderme(kind: Skin | "unha" = "fina") {
  const kit = new Kit(97), rnd = kit.rnd, nail = kind === "unha", W = 17, X0 = -7;
  kit.unit = 1e-5;
  kit.haze = 17;
  // Atrás de tudo há mais derme: é a cor dela, na sombra, que fecha a cena.
  kit.back = "#6b3f3b";
  const rows = nail ? 109 : 17, top = nail ? 9.45 : 0.9, floor = top - rows * 0.105;
  const wave = (y: number, z: number) => (nail ? 0.22 * Math.sin(y * 0.55 + 0.6) * smooth((floor - z) / 3) : 0.55 * Math.sin(y * 0.36 + 0.4) * smooth(-z / 7) + 0.12 * Math.sin(y * 0.9) * smooth(-z / 4));
  // Camada córnea: placas mortas, sem núcleo, empilhadas como telhas.
  const plates: { g: T.BufferGeometry; c: T.Color }[] = [], loose: T.Mesh[] = [], dry = kit.matter(nail ? "#ecd6c4" : "#edc6a6", { grain: 4, tone: 0.1, bump: 0.25, rough: 0.5, soft: 0.6, gloss: 0.15, both: true });
  const plate = (y: number, z: number, w: number, lift: number, x1: number) => slab((u, v, q) => { const a = (v - 0.5) * 2, x = mix(X0, x1, u); return [x, y + a * w, z + wave(y + a * w, z) + 0.055 * Math.sin(a * 3 + y) + lift * a * a * a + (q - 0.5) * 0.075 * (1 - 0.7 * a * a) + 0.03 * Math.sin(x * 1.3 + y * 2)]; }, nail ? 2 : 5, nail ? 8 : 12, 1);
  for (let r = 0; r < rows; r++) for (let y = -W + (r % 2) * 1.6; y < W; y += 3.2) {
    const z = top - r * 0.105, peel = !nail && r < 3 ? (rnd() - 0.2) * 0.35 : 0, home = Math.abs(z) < 0.053 && Math.abs(y) < 1.7;
    plates.push({ g: plate(home ? 0.2 : y + (rnd() - 0.5) * 0.7, z + 0.002, 1.75, home ? 0 : peel, home ? 0 : -0.02 - rnd() * 0.5 * (r < 4 && !nail ? 2 : 0.5)), c: vary("#ffffff", 0.14, rnd) });
  }
  // Vistas de cima, as células mortas são escamas de cantos retos.
  const scale = (o: { at: P2; r: number[] }, h: number, bend: number) => { const g = pillar(o, 0, h, { round: 0.03 }).rotateX(Math.PI / 2).scale(1, -1, 1), p = g.attributes.position; for (let q = 0; q < p.count; q++) { const x = p.getX(q) - o.at[0], y = p.getY(q) + o.at[1]; p.setZ(q, p.getZ(q) + bend * (x * x + y * y) * 0.05 + 0.03 * Math.sin(x * 2.1 + y * 1.4 + o.at[0])); } g.computeVertexNormals(); return g; };
  if (!nail) for (let l = 0; l < 2; l++) for (const o of packed(honeycomb(4.2, W, 2.9, 0.4, rnd).map(([x, y]) => [x - 4.6 - l * 0.5, y] as P2), 1.95, { n: 14, gap: -0.12, soft: 0 })) {
    if (rnd() < 0.12 || o.at[0] > -1.5) continue;
    plates.push({ g: scale(o, 0.07, (rnd() - 0.3) * 0.7).translate(0, 0, top + 0.06 + l * 0.09 + wave(-o.at[1], top)), c: vary("#ffffff", 0.16, rnd) });
  }
  // A superfície da pele segue para longe: mais escamas, sobre um chão das mesmas células.
  if (!nail) {
    for (const o of packed(honeycomb(11, W + 6, 2.9, 0.4, rnd).map(([x, y]) => [x - 19.5, y] as P2), 1.95, { n: 8, gap: -0.12, soft: 0 })) plates.push({ g: scale(o, 0.07, (rnd() - 0.4) * 0.6).translate(0, 0, top + 0.08 + rnd() * 0.05), c: vary("#ffffff", 0.16, rnd) });
    plates.push({ g: slab((u, v, q) => [mix(-34, X0, u), mix(-W - 8, W + 8, v), mix(top - 1.4, top - 0.02, q)]), c: vary("#ffffff", 0.05, rnd) });
  }
  kit.joined("Corneócito (célula morta)", plates, dry);
  // Lascas que se soltam: é a pele que cai todo dia.
  if (!nail) for (let i = 0; i < 5; i++) loose.push(kit.add("Corneócito (célula morta)", scale(packed([[0, 0], [2.2, 0.4], [-2, 0.9], [0.5, 2.3], [-0.6, -2.2], [1.9, -1.8]], 1.7, { n: 14, soft: 0 })[0], 0.07, 1.6), dry));
  if (loose.length) kit.ticks.push((t) => loose.forEach((m, i) => { const f = (t * 0.045 + i / loose.length) % 1; m.position.set(-2.4 + 1.6 * Math.sin(i * 2.4), -5.5 + i * 2.9 + 1.2 * Math.sin(f * 5 + i), top + 0.15 + 5.5 * f ** 1.4); m.rotation.set(f * 2.6 + i, 0.6 * Math.sin(f * 4 + i), i); m.visible = f > 0.02; }));
  // Camadas vivas: granulosa (achatada), espinhosa e basal, com o núcleo no corte. Embaixo da unha não há granulosa.
  const seeds: P2[] = [], sort: number[] = [], add = (z: number, w: number, kind2: number, jitter = 0.25) => { for (let y = -W + rnd() * w; y < W; y += w * (0.9 + rnd() * 0.2)) { seeds.push([y, z + (rnd() - 0.5) * jitter]); sort.push(kind2); } };
  const zs = [0, 1, 2].map((i) => floor - 0.23 - i * 0.44);
  // As células se encaixam num desenho em que todas têm a mesma altura e largura. Depois cada fila é esticada ou
  // achatada até a altura certa: `real` leva do desenho para a pele. Assim a célula nasce alta e fina e termina deitada.
  const from: number[] = [], to: number[] = [];
  const spot = (z: number) => { let i = 0; while (i < to.length - 2 && z < from[i + 1]) i++; return { i, f: (to[i] - to[i + 1]) / (from[i] - from[i + 1]) }; };
  const real = (z: number) => { if (nail) return z; const { i, f } = spot(z); return to[i] + (z - from[i]) * f; };
  const press = (z: number) => (nail ? 1 : spot(z).f);
  const rowsOf: [z: number, w: number, kind: number][] = nail ? [] : [[zs[0] + 0.44, 2.5, 9], ...zs.map((z): [number, number, number] => [z, 2.5, 0]), ...[0.56, 1.24, 2.06, 2.96, 3.92, 4.9].map((d, i): [number, number, number] => [zs[2] - d, 1.95 - i * 0.13, 1]), [zs[2] - 5.98, 0.94, 2], [zs[2] - 7.36, 1.0, 9]];
  const zb = nail ? floor - 0.62 - 3 * 1.14 : zs[2] - 5.98, melano = [-3.1, 7.4, -13.2], homes: P2[] = [];
  if (nail) {
    add(floor + 0.52, 1.7, 9, 0);
    for (let i = 0; i < 3; i++) add(floor - 0.62 - i * 1.08, 1.75 - i * 0.2, 1, 0.12);
    add(zb, 0.86, 2, 0.1);
    add(zb - 1.5, 1.2, 9, 0);
  } else rowsOf.forEach(([z, w, k], i) => {
    to.push(z);
    from.push(i ? from[i - 1] - 0.43 * (w + rowsOf[i - 1][1]) : 0);
    const first = seeds.length;
    add(from[i], w, k, k > 2 ? 0 : 0.12 * w);
    if (k !== 2) return;
    // O melanócito mora na fila de baixo, encostado na membrana basal, no lugar de uma célula comum.
    for (const y of melano) {
      let near = first;
      for (let j = first; j < seeds.length; j++) if (Math.abs(seeds[j][0] - y) < Math.abs(seeds[near][0] - y)) near = j;
      seeds[near][1] = from[i] - 0.06;
      sort[near] = 3;
      homes.push(seeds[near]);
    }
  });
  const shapes = packed(seeds, 1.7, { n: nail ? 16 : 22, gap: 0.035, soft: 1 }), kinds = ["Camada granulosa", nail ? "Leito da unha" : "Camada espinhosa", "Camada basal", "Melanócito"], colors = ["#cc7f86", "#d98a92", "#b9647f", "#94633f"], lists: { g: T.BufferGeometry; c: T.Color }[][] = [[], [], [], []], cores: Item[] = [], grains: Item[] = [], pins: Item[] = [], ink: Item[] = [];
  shapes.forEach((o, i) => {
    const k = sort[i];
    if (k > 3) return;
    const y = o.at[0], z = real(o.at[1]), flat = press(o.at[1]), dz = wave(y, z), cut = k === 3 ? 0.06 : kit.between(-0.16, 0.04), mean = o.r.reduce((a, b) => a + b, 0) / o.r.length;
    const g = strand(o, X0, cut, { dome: 0.16, steps: 1 }), p = g.attributes.position;
    for (let q = 0; q < p.count; q++) p.setZ(q, real(p.getZ(q)) + wave(p.getY(q), z));
    g.computeVertexNormals();
    lists[k].push({ g, c: vary("#ffffff", 0.16, rnd) });
    cores.push({ p: [k === 0 ? cut + 0.13 * mean : cut + 0.03, y, z + dz], s: nail ? (k === 1 ? [0.24, 0.34, 0.27] : [0.24, 0.25, 0.4]) : k === 0 ? [0.12, 0.46, 0.12] : k === 1 ? [0.24, mix(0.36, 0.28, smooth(flat)), Math.min(0.36, 0.1 + 0.24 * flat)] : k === 2 ? [0.22, 0.23, 0.38] : [0.24, 0.27, 0.3], c: vary("#ffffff", 0.2, rnd) });
    if (k === 0) for (let q = 0; q < 20; q++) { const a = rnd() * 6.28, r = Math.sqrt(rnd()) * mean * 0.85; grains.push({ p: [cut + 0.15 * mean + 0.02, y + Math.cos(a) * r, z + dz + Math.sin(a) * r * flat * 0.8], s: 0.026 + rnd() * 0.026 }); }
    // Desmossomos: os "rebites" que prendem uma célula na outra.
    if ((k === 1 || k === 2) && Math.abs(y) < 11) o.r.forEach((r, q) => { if (q % (nail ? 2 : 3) === 0) { const a = (q / o.r.length) * Math.PI * 2; pins.push({ p: [cut + 0.02, y + Math.cos(a) * r, real(o.at[1] + Math.sin(a) * r) + dz], x: [0, Math.cos(a) * flat, Math.sin(a)], s: [0.1, 0.035, 0.035] }); } });
    if (k === 2 && !nail) for (let q = 0; q < 12; q++) { const a = rnd() * 3.14; ink.push({ p: [cut + 0.07, y + Math.cos(a) * 0.3, z + dz + 0.1 + Math.sin(a) * 0.4], s: 0.035 + rnd() * 0.02 }); }
  });
  lists.forEach((l, k) => l.length && k < 3 && kit.joined(kinds[k], l, kit.matter(colors[k], { grain: 2.2, tone: 0.1, bump: 0.2, rough: 0.42, soft: 0.6, gloss: 0.2 })));
  kit.many("Núcleo da célula", new T.SphereGeometry(1, 18, 12), kit.matter("#6a4aa6", { grain: 5, tone: 0.3, bump: 0.3, soft: 0.6 }), cores);
  if (grains.length) kit.many("Grânulo de queratina", new T.SphereGeometry(1, 8, 6), kit.matter("#5b3a78", { soft: 0.5 }), grains);
  kit.many("Desmossomo", new T.CylinderGeometry(1, 1, 2, 6).rotateZ(Math.PI / 2), kit.matter("#f6dfae", { soft: 0.6 }), pins);
  // Melanócito: fabrica o pigmento e passa para as vizinhas por braços compridos.
  // Os braços seguem as frestas entre as células, que é por onde eles passam de verdade.
  const [my, mv] = homes[0] ?? [99, 0], mz = real(mv) + wave(my, zb);
  for (const [hy, hv] of homes) for (const path of crevices(seeds, [hy, hv], [[-2.3, 1.7], [-1.2, 3.3], [0.25, 3.7], [1.35, 2.9], [2.4, 1.5]])) lists[3].push({ g: tube(curve(path.map(([y, v], i): P3 => [i ? 0.07 : 0, y, real(v) + wave(y, real(v))]), path.length * 5), (k) => 0.115 * (1 - 0.68 * k), 10), c: vary("#ffffff", 0.05, rnd) });
  if (!nail) kit.joined("Melanócito", lists[3], kit.matter(colors[3], { soft: 0.6, grain: 5, gloss: 0.2 }));
  if (ink.length) kit.many("Melanina", new T.SphereGeometry(1, 8, 6), kit.matter("#3d2116", { gloss: 0.5 }), ink);
  // Embaixo, a membrana basal e a derme com a alça de capilar.
  const line = (y: number) => zb - (nail ? 0.62 : 0.66) + wave(y, zb);
  kit.add("Membrana basal", slab((u, v, w) => { const y = mix(-W, W, v); return [mix(X0, nail ? 0.02 : 0.1, u), y, line(y) - 0.1 * w]; }, 1, 90, 1), kit.matter("#f3e3b8", { soft: 0.7 }));
  kit.add("Derme", slab((u, v, w) => { const y = mix(-W * 2.4, W * 2.4, v); return [mix(X0, -0.12, u), y, mix(-72, line(y) - 0.1, w)]; }, 1, 160, 1), kit.matter("#e2a49c", { grain: 1.6, tone: 0.16, bump: 0.3, soft: 0.5, lines: ["y", 0.4, 0.25] }));
  kit.joined("Colágeno da derme", Array.from({ length: 300 }, (_, i) => { const deep = i < 130 ? rnd() * 6 : 6 + rnd() ** 1.4 * 40, big = 1 + deep * 0.05, y = kit.between(-12, 12) * (1 + deep * 0.035), z = line(y) - 0.7 - deep, a = (rnd() - 0.5) * 1.6, l = 1.6 * big; return { g: tube(curve([[-0.1, y - Math.cos(a) * l, z - Math.sin(a) * l], [0.06, y, z], [-0.1, y + Math.cos(a) * l, z + Math.sin(a) * l]], i < 130 ? 10 : 7), (0.05 + rnd() * 0.09) * big, 5), c: vary("#ffffff", 0.2, rnd) }; }), kit.matter("#f3c7bb", { soft: 0.6, grain: 5 }));
  if (nail) {
    // Os capilares do leito correm ao longo da unha. É o sangue deles que dá a cor rosada.
    for (const [z, r, s] of [[zb - 1.95, 0.46, 0], [zb - 4.3, 0.62, 2], [zb - 7.2, 0.8, 4], [zb - 12.5, 0.8, 1], [zb - 19, 0.8, 3]]) {
      const lane = curve([-18, -9, -1, 8, 18].map((y, i): P3 => [0.22, y, z + 0.34 * Math.sin(i * 1.9 + s)]), 60);
      kit.add("Capilar", tube(lane, r, 14), kit.matter("#ee9a8e", { alpha: 0.42, soft: 1, both: true, gloss: 0.4 })).renderOrder = 3;
      kit.stream("Hemácia", redCell(0.36, 14, 7), kit.matter("#cb2530", { soft: 0.5, gloss: 0.35 }), lane, 32, 0.02, { spread: 0.08 + (r - 0.46), loose: 0.12 });
    }
    kit.mark("Corneócito (célula morta)", 0, 0.6, 0.05);
    kit.mark("Leito da unha", 0.1, 2.2, floor - 1.6);
    kit.mark("Camada basal", 0.1, -1.6, zb + wave(-1.6, zb));
    kit.mark("Capilar", 0.6, 1.0, zb - 1.95);
    return kit;
  }
  const lane = curve([[0.3, 4.1, zb - 9], [0.25, 4, zb - 4], [0.2, 4.4, zb - 1.75 + 0.5], [0.2, 5.4, zb - 1.55 + 0.5], [0.25, 5.9, zb - 4], [0.3, 5.9, zb - 9]], 60);
  // Sobe pelo lado da arteríola, vermelho, e desce pelo lado da vênula, mais escuro.
  const warm = new T.Color("#f09a8c"), cool = new T.Color("#a985b4");
  kit.add("Capilar da papila", flow(lane, () => 0.5, 24, (k) => warm.clone().lerp(cool, smooth((k - 0.35) / 0.4))), kit.matter("#ffffff", { alpha: 0.42, soft: 1, both: true, gloss: 0.4 })).renderOrder = 3;
  kit.stream("Hemácia", redCell(0.36, 24, 9), kit.matter("#cb2530", { soft: 0.5, gloss: 0.35 }), lane, 24, 0.035, { spread: 0.08, loose: 0.12 });
  kit.mark("Corneócito (célula morta)", 0, 0.6, 0.05);
  kit.mark("Camada granulosa", 0.1, -1.2, zs[1]);
  kit.mark("Camada espinhosa", 0.1, 1.2, zs[2] - 2.1 + wave(1.2, -3));
  kit.mark("Camada basal", 0.1, 1.4, zb + wave(1.4, zb));
  kit.mark("Melanócito", 0.3, my, mz);
  kit.mark("Capilar da papila", 0.6, 4.9, zb - 1.2);
  const d = pins.reduce((a, b) => (Math.hypot(b.p[1] - 2.6, b.p[2] - zs[2] + 3.2) < Math.hypot(a.p[1] - 2.6, a.p[2] - zs[2] + 3.2) ? b : a));
  kit.mark("Desmossomo", d.p[0] + 0.1, d.p[1], d.p[2]);
  return kit;
}

/** Dentro da célula morta: tijolos de queratina com cimento de gordura. Unidade: 100 nm. */
export function corneocito() {
  const kit = new Kit(101), rnd = kit.rnd, H = 3.1, G = 0.42, { bend } = deepSide(-9, -45, 27);
  kit.unit = 1e-7;
  kit.haze = 44;
  kit.back = "#5b3d2d";
  const body = kit.matter("#dcae86", { grain: 1.4, tone: 0.12, bump: 0.2, rough: 0.5, soft: 0.45, dots: [0.15, 0.55], lines: ["y", 0.2, 0.3] }), wave = (y: number, k: number) => 0.7 * Math.sin(y * 0.055 + k * 0.6) + 0.18 * Math.sin(y * 0.21 + k);
  const mid = (k: number) => k * (H + G), fat: { g: T.BufferGeometry; c: string }[] = [], shell: { g: T.BufferGeometry }[] = [];
  for (let k = -16; k <= 11; k++) {
    const ends = [-90, k === 0 ? 90 : -30 + ((k * 37) % 61), 90];
    kit.add("Corneócito (célula morta)", slab((u, v, w) => { const y = mix(ends[0], ends[2], v); return [mix(-60, k === 0 ? 0 : -0.1 - ((k * 13) % 5) * 0.12, u), y, mid(k) + wave(y, k) - wave(0, k) + (w - 0.5) * H]; }, 1, 80, 1), body);
    for (const w of [-0.5, 0.5]) shell.push({ g: slab((u, v, q) => { const y = mix(-90, 90, v); return [mix(-60, 0.03, u), y, mid(k) + wave(y, k) - wave(0, k) + w * H + (q - 0.5) * 0.14]; }, 1, 80, 1) });
    // Camadas de gordura que seguram a água dentro do corpo.
    for (let l = 0; l < 3; l++) fat.push({ g: slab((u, v, q) => { const y = mix(-90, 90, v), z0 = mid(k) + wave(y, k) - wave(0, k) + H / 2, z1 = mid(k + 1) + wave(y, k + 1) - wave(0, k + 1) - H / 2; return [mix(-60, 0.12 - l * 0.05, u), y, mix(z0, z1, (l + 0.32 + q * 0.4) / 3)]; }, 1, 80, 1), c: l === 1 ? "#ffe9a6" : "#f0c75c" });
  }
  kit.joined("Envelope da célula", shell, kit.matter("#8f5b43", { soft: 0.4 }));
  kit.joined("Gordura entre as células", fat, kit.matter("#ffffff", { soft: 0.7, gloss: 0.5, rough: 0.3 }));
  // Rebites de proteína entre uma placa e outra.
  const pins: { g: T.BufferGeometry }[] = [];
  for (let k = -12; k <= 10; k++) for (let y = -52; y < 52; y += 13) { const q = y + ((k * 7) % 11) + 3, z = mid(k) + wave(q, k) - wave(0, k) + H / 2 + G / 2; pins.push({ g: slab((u, v, w) => [mix(-3, 0.2, u), q + (v - 0.5) * 3.1, z + (w - 0.5) * (G + 0.3)], 1, 1, 1) }); }
  kit.joined("Corneodesmossomo", pins, kit.matter("#9a4d5c", { soft: 0.5, grain: 4, lines: ["z", 0.1, 0.4] }));
  // Filamentos de queratina de verdade perto do centro.
  const rods: { g: T.BufferGeometry; c: T.Color }[] = [];
  for (const [y, z] of honeycomb(4.2, H / 2 - 0.12, 0.128, 0.16, rnd)) { const d = Math.hypot(y, z); rods.push({ g: strand(circle(0.05, d < 1 ? 9 : 6, [d < 0.04 ? 0 : y, d < 0.04 ? 0 : z]), -7, d < 0.04 ? 0 : kit.between(-0.12, 0.03), { dome: 0.2 }), c: vary("#ffffff", 0.24, rnd) }); }
  kit.joined("Filamento de queratina", rods, kit.matter("#efc295", { soft: 0.5, grain: 9, tone: 0.12, dots: [0.026, 0.3] }));
  kit.mark("Filamento de queratina", 0, 0.05, 0.06);
  kit.mark("Gordura entre as células", 0.12, 1.4, H / 2 + G / 2);
  kit.mark("Corneodesmossomo", 0.2, 3 + ((0 * 7) % 11), H / 2 + G / 2);
  kit.mark("Envelope da célula", 0.03, -1.6, -H / 2);
  bend(kit);
  return kit;
}

/** Molécula: a corda de queratina, hélices enroladas em hélices. Unidade: 1 nm. */
export function queratina() {
  const kit = new Kit(103), rnd = kit.rnd, step = 12.4;
  kit.unit = 1e-9;
  kit.haze = 62;
  kit.back = "#4d3027";
  const seeds = honeycomb(136, 44, step, 0.06, rnd).filter(([y, z]) => z < 7 && y < 44 && (y > z - 50 || z > -9)), far: { g: T.BufferGeometry; c: T.Color }[] = [], ropes: { g: T.BufferGeometry; c: T.Color }[] = [], near = seeds.reduce((a, b) => (Math.hypot(...b) < Math.hypot(...a) ? b : a));
  near[0] = 0;
  near[1] = -4.1;
  for (const s of seeds) {
    if (s !== near && Math.hypot(...s) < 9) continue;
    const own = Math.hypot(s[0], s[1] + 4) < 27;
    for (let i = 0; i < 8; i++) {
      const a0 = (i / 8) * Math.PI * 2 + s[0], at = (x: number): P2 => { const a = a0 + x * 0.045; return [s[0] + Math.cos(a) * 3.55, s[1] + Math.sin(a) * 3.55]; };
      // De longe basta a corda lisa; ela também leva para fora da tela os cordões desenhados com capricho.
      far.push({ g: tube(Array.from({ length: own ? 9 : 25 }, (_, k): P3 => { const x = -190 + k * (own ? 15 : 11.5), p = at(x); return [x, p[0], p[1]]; }), own ? 1.15 : 1.35, 5), c: vary("#ffffff", 0.24, rnd) });
      if (!own) continue;
      far.push({ g: tube(Array.from({ length: 7 }, (_, k): P3 => { const x = 66 + k * 11, p = at(x); return [x, p[0], p[1]]; }), 1.15, 5), c: vary("#ffffff", 0.24, rnd) });
      // Cada cordão: duas hélices torcidas uma na outra.
      for (let h = 0; h < 2; h++) ropes.push({ g: tube(Array.from({ length: s === near ? 110 : 56 }, (_, k): P3 => { const x = -70 + k * (s === near ? 1.28 : 2.5), p = at(x), b = (x / 14) * Math.PI * 2 + h * Math.PI + i; return [x, p[0] + Math.cos(b) * 0.52, p[1] + Math.sin(b) * 0.52]; }), 0.62, s === near ? 8 : 5), c: vary(h ? "#f0b98a" : "#d9806a", 0.14, rnd) });
    }
  }
  kit.joined("Filamento de queratina", far, kit.matter("#d99c74", { soft: 0.5, grain: 0.6, tone: 0.12, lines: ["x", 0.8, 0.3] }));
  kit.joined("Hélice de queratina", ropes, kit.matter("#ffffff", { soft: 0.55, grain: 1.6, tone: 0.1, bump: 0.35 }));
  // Pontes de enxofre amarrando cordões vizinhos.
  const ties: { g: T.BufferGeometry }[] = [], knots: Item[] = [];
  for (let i = 0; i < 150; i++) {
    const own = i < 60, s = own ? near : seeds[Math.floor(rnd() * seeds.length)], x = i === 0 ? 0 : kit.between(-34, 34), a = (i === 0 ? Math.PI / 2 : rnd() * 6.283), p: P3 = [x, s[0] + Math.cos(a) * 4.15, s[1] + Math.sin(a) * 4.15];
    if (!own && Math.hypot(s[0], s[1] + 4) > 27) continue;
    const t: P3 = [0.35, -Math.sin(a) * 0.75, Math.cos(a) * 0.75];
    ties.push({ g: tube([[p[0] - t[0], p[1] - t[1], p[2] - t[2]], [p[0] + t[0], p[1] + t[1], p[2] + t[2]]], 0.12, 6) });
    for (const q of [-0.32, 0.32]) knots.push({ p: [p[0] + t[0] * q, p[1] + t[1] * q, p[2] + t[2] * q], s: 0.26 });
  }
  kit.joined("Ponte de enxofre", ties, kit.matter("#ffe27a", { soft: 0.6 }));
  kit.many("Ponte de enxofre", new T.SphereGeometry(1, 11, 8), kit.matter("#ffd12f", { glow: 0.3, gloss: 0.5, tone: 0 }), knots);
  kit.mark("Hélice de queratina", -5, 1.2, -0.3);
  kit.mark("Ponte de enxofre", 0, 0, 0.25);
  kit.mark("Filamento de queratina", 6, step, 0);
  return kit;
}
