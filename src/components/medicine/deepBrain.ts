import * as T from "three";
import { bender, deepSide } from "./deepBend";
import { retreat } from "./deepFibre";
import { Kit, blob, circle, curve, honeycomb, join, matrixOf, mix, packed, redCell, slab, smooth, strand, surface, tube, vary, type Item, type P2, type P3 } from "./deepKit";

export type Grey = "cortex" | "cerebelo" | "nucleo" | "medula";

/** Neurônio piramidal pequeno, para povoar o tecido. */
function shape(kind: "piramide" | "redondo" | "purkinje", rnd: () => number, fine = 8) {
  const parts: T.BufferGeometry[] = [], arm = (p: P3[], r: number, taper = 0.7) => parts.push(tube(curve(p, fine), (k) => r * (1 - taper * k), fine > 5 ? 4 : 3, { cap: fine > 5 ? 0.6 : 0 }));
  parts.push(blob(kind === "piramide" ? [0.34, 0.34, 0.5] : [0.36, 0.36, 0.38], 0.12, rnd() * 9, fine > 5 ? 14 : 7, fine > 5 ? 10 : 5));
  if (kind === "piramide") {
    arm([[0, 0, 0.3], [0.05, 0.05, 2.4], [0, 0.1, 5.2]], 0.16);
    for (const a of [0.3, 2.2, 4.1, 5.4]) arm([[0, 0, -0.2], [Math.cos(a) * 0.9, Math.sin(a) * 0.9, -0.5], [Math.cos(a) * 1.9, Math.sin(a) * 1.9, -0.9]], 0.11);
    for (const s of [-1, 1]) arm([[0, 0.08, 3.6], [0, s * 0.6, 4.5], [0, s * 1.1, 5.2]], 0.07);
    arm([[0, 0, -0.4], [0, 0.05, -2.4], [0, 0, -5]], 0.05, 0.3);
  } else if (kind === "purkinje") {
    arm([[0, 0, 0.3], [0, 0, 1.4]], 0.2, 0.3);
    for (let i = 0; i < 9; i++) { const s = (i - 4) / 4; arm([[0, 0, 1.2], [0, s * 1.5, 2.3], [0, s * 2.6, 4.4 - Math.abs(s) * 0.8]], 0.1); }
    arm([[0, 0, -0.3], [0, 0, -3.5]], 0.05, 0.3);
  } else for (let i = 0; i < 6; i++) { const a = i * 1.05 + rnd(), u = rnd() * 1.6 - 0.8, w = Math.sqrt(1 - u * u); arm([[0, 0, 0], [Math.cos(a) * w, Math.sin(a) * w, u], [Math.cos(a + 0.4) * w * 2.4, Math.sin(a + 0.4) * w * 2.4, u * 2.4]], 0.1); }
  return parts.map((g) => ({ g }));
}

/** Tecido: substância cinzenta por fora, branca por dentro. Unidade: 1 mm. */
export function cinzenta(kind: Grey = "cortex") {
  const kit = new Kit(131), rnd = kit.rnd, folia = kind === "cerebelo", deep = kind === "nucleo", cord = kind === "medula";
  kit.unit = 1e-3;
  kit.haze = 11;
  kit.back = "#17121a";
  // O córtex dobra em sulcos; no cerebelo as folhas são finas; os núcleos ficam no fundo, sem superfície.
  const wave = (x: number, y: number) => (folia ? 0.34 * Math.abs(Math.sin(y * 1.9 + 0.2 * Math.sin(x))) ** 0.6 - 0.05 : deep || cord ? 0.05 * Math.sin(y * 0.7 + x) : 0.14 * Math.sin(y * 0.5 + 0.5) + 0.05 * Math.sin(x * 0.9 + y * 1.4));
  // No tronco e na medula a branca fica por fora: a cinzenta só começa mais fundo.
  const depth = folia ? 0.95 : 2.6, top = (x: number, y: number) => (cord ? 1.35 : 0.62) + wave(x, y), W = 13, low = -10, rind = (x: number, y: number) => (cord ? 0.3 + 0.13 * Math.sin(y * 1.5 + 0.9) + 0.04 * Math.sin(y * 4.1 + x) : top(x, y));
  const grey = kit.matter("#c6a5a2", { grain: 6, tone: 0.1, bump: 0.12, rough: 0.42, soft: 0.6, gloss: 0.35 }), white = kit.matter("#ecdfc6", { grain: 5, tone: 0.06, bump: 0.12, rough: 0.42, soft: 0.6, gloss: 0.25, lines: ["z", folia ? 0.035 : 0.006, folia ? 0.16 : 0.3] });
  // A branca acompanha a dobra por dentro, sem bico no fundo do sulco.
  const seam = (x: number, y: number) => (folia ? 0.57 + 0.34 * (Math.sin(y * 1.9 + 0.2 * Math.sin(x)) ** 2 + 0.06) ** 0.3 : top(x, y) - 0.12 * Math.sin(y * 1.1)) - depth;
  // Mais pontos perto da chegada, para a borda não ter quinas.
  const lay = (v: number) => { const t = v * 2 - 1; return W * (0.3 * t + 0.7 * t ** 3); };
  const block = (x0: number, x1: number, parent?: T.Object3D) => {
    kit.add("Substância cinzenta", slab((u, v, w) => { const x = mix(x0, x1, u), y = lay(v); return [x, y, mix(deep || cord ? low : seam(x, y), rind(x, y), w)]; }, 8, folia ? 300 : 160, 1), grey, parent);
    if (cord) kit.add("Substância branca", slab((u, v, w) => { const x = mix(x0, x1, u), y = mix(-W, W, v); return [x, y, mix(rind(x, y), top(x, y), w)]; }, 16, 90, 1), kit.matter("#ecdfc6", { grain: 5, tone: 0.06, bump: 0.2, rough: 0.42, soft: 0.6, gloss: 0.25, pebble: [0.028, 0.8, 0.3] }), parent);
    if (!deep && !cord) kit.add("Substância branca", slab((u, v, w) => { const x = mix(x0, x1, u), y = lay(v); return [x, y, mix(low, seam(x, y), w)]; }, 8, folia ? 300 : 160, 1), white, parent);
  };
  block(-10, -0.03);
  const lid = new T.Group();
  kit.root.add(lid);
  block(-0.0295, 11, lid);
  // Pia-máter com seus vasos: a rede que mergulha no córtex.
  const film = (x0: number, x1: number, parent?: T.Object3D) => (kit.add("Pia-máter", surface(20, folia ? 150 : 80, (u, v) => { const x = mix(x0, x1, u), y = mix(-W, W, v); return [x, y, top(x, y) + 0.02]; }), kit.matter("#f0c8c4", { alpha: 0.34, soft: 1, gloss: 0.7, rough: 0.18, both: true, grain: 4 }), parent).renderOrder = 4);
  const web = (x0: number, x1: number, parent?: T.Object3D) => { for (const [c, o, r] of [["#c93a37", 0, 0.05], ["#4b3672", 0.55, 0.075]] as [string, number, number][]) kit.joined("Vaso da pia-máter", Array.from({ length: 6 }, (_, i) => {
    const y0 = -7 + i * 2.6 + o, path = Array.from({ length: 40 }, (_, k): P3 => { const x = mix(x0, x1, k / 39), y = y0 + 0.6 * Math.sin(x * 0.6 + i) + 0.2 * Math.sin(x * 1.7); return [x, y, top(x, y) + r * 0.7]; });
    return [{ g: tube(path, r, 8) }, ...[8, 17, 26, 35].map((k, q) => { const p = path[k], s = (q + i) % 2 ? 1 : -1, z = (dx: number, dy: number): P3 => [p[0] + dx, p[1] + dy, top(p[0] + dx, p[1] + dy) + r * 0.5]; return { g: tube(curve([p, z(0.25, s * 0.5), z(0.6, s * 1.0)], 14), (f) => r * (0.55 - 0.3 * f), 6) }; })];
  }).flat(), kit.matter(c, { gloss: 0.6, soft: 0.4 }), parent); };
  if (!deep) { film(-10, -0.03); film(0, 11, lid); web(-10, -0.1); web(-0.1, 11, lid); }
  retreat(kit, lid);
  // Neurônios em camadas: pequenos em cima, piramidais grandes na camada 5.
  let turn = 0;
  const near: { g: T.BufferGeometry; c?: T.Color }[] = [], crowd: Item[][] = [[], []], dots: Item[] = [], glia: Item[] = [];
  const rows: [number, number, number, "piramide" | "redondo" | "purkinje", number][] = folia
    ? [[0.02, 0.36, 26, "redondo", 0.006], [0.42, 0.45, 90, "purkinje", 0.026], [0.5, 0.93, 1600, "redondo", 0.0042]]
    : deep || cord ? [[0.1, 6, 1500, "redondo", cord ? 0.02 : 0.014]]
    : [[0.02, 0.2, 40, "redondo", 0.007], [0.24, 0.85, 620, "piramide", 0.013], [0.9, 1.2, 760, "redondo", 0.009], [1.25, 1.75, 330, "piramide", 0.021], [1.8, 2.5, 420, "piramide", 0.012]];
  const color = kit.matter("#7c5fb6", { soft: 0.6, gloss: 0.2, tone: 0.05, grain: 20 });
  for (const [a, b, n, form, r] of rows) for (let i = 0; i < n; i++) {
    const y = form === "purkinje" ? -4.4 + (i / n) * 8.8 : kit.between(-4.4, 4.4), z = rind(0, y) - kit.between(a, b), d = Math.hypot(y, z);
    if (d < 0.05) continue;
    if (d < (folia ? 0.3 : 0.8) || form === "purkinje") { const s = r * (0.8 + rnd() * 0.4); near.push(...shape(form, rnd, form === "purkinje" ? 5 : d < 0.35 ? 6 : 4).map(({ g }) => ({ g: g.rotateZ(rnd() * 0.6 - 0.3).scale(s, s, s).translate(-0.012 - rnd() * 0.02, y, z) }))); }
    // Mais longe, neurônios iguais em cópias: ainda com os galhos à vista. Bolinha lisa só onde a tela não chega.
    else if (!folia && y > -1.2 && y < 0.95 && z > -1.75) crowd[form === "piramide" ? 0 : 1].push({ p: [-0.012 - rnd() * 0.02, y, z], x: [Math.cos((turn = rnd() * 0.6 - 0.3)), Math.sin(turn), 0], s: r * (0.8 + rnd() * 0.4), c: vary("#ffffff", 0.2, rnd) });
    else dots.push({ p: [-0.028, y, z], s: folia ? [r * 0.7, r * 0.6, r * 0.6] : [r * 0.36, r * 0.36, r * 0.45], c: vary("#ffffff", 0.3, rnd) });
  }
  crowd.forEach((items, i) => { for (let v = 0; v < 3; v++) { const some = items.filter((_, q) => q % 3 === v); if (some.length) kit.many("Neurônio", join(shape(i ? "redondo" : "piramide", rnd, 4)), color, some); } });
  if (near.length) kit.joined("Neurônio", near, color);
  kit.many("Neurônio", new T.SphereGeometry(1, 6, 4), color, dots);
  for (let i = 0; i < 900; i++) { const y = kit.between(-1.6, 1.6), z = kit.between(-1.6, 0.55); glia.push({ p: [-0.028, y, z], s: 0.0036, c: i % 3 ? "#ffffff" : "#ffd6a8" }); }
  kit.many("Célula da glia", new T.SphereGeometry(1, 6, 5), kit.matter("#5f9ccc", { soft: 0.6, tone: 0 }), glia);
  // O neurônio da chegada, com seus prolongamentos.
  const big = shape("piramide", rnd).map(({ g }) => ({ g: g.scale(0.02, 0.02, 0.026).translate(-0.006, -0.012, -0.012) }));
  kit.joined("Neurônio", big, color);
  // Capilares por toda parte: o cérebro não guarda energia.
  const tiny: { g: T.BufferGeometry }[] = [];
  for (let i = 0; i < 70; i++) { const y = kit.between(-3.2, 3.2), z = kit.between(-2.0, 0.5), a = rnd() * 6.28, l = 0.16; tiny.push({ g: tube(curve([[-0.05, y, z], [-0.02, y + Math.cos(a) * l, z + Math.sin(a) * l], [-0.026, y + Math.cos(a + 0.7) * l * 2, z + Math.sin(a + 0.7) * l * 2], [-0.06, y + Math.cos(a + 0.4) * l * 3, z + Math.sin(a + 0.4) * l * 3]], 20), 0.0042, 8) }); }
  kit.joined("Capilar", tiny, kit.matter("#d64540", { gloss: 0.4, soft: 0.5 }));
  if (!deep && !cord) for (let i = 0; i < 9; i++) { const y = -4.4 + i * 1.25; kit.add("Vaso que mergulha", tube(curve([[-0.02, y, top(0, y) + 0.03], [-0.02, y + 0.03, top(0, y) - 0.5], [-0.03, y - 0.04, top(0, y) - (i % 2 ? 2.1 : 1.2)]], 30), (k) => 0.026 * (1 - 0.7 * k), 16), kit.matter(i % 2 ? "#c93a37" : "#4b3672", { gloss: 0.5, soft: 0.4 })); }
  if (!deep && !cord) {
    // Os fios saem da cinzenta e entram na branca: bem mais finos do que o corpo de um neurônio, e muitos. Longe da chegada, poucos bastam.
    kit.joined("Substância branca", Array.from({ length: folia ? 420 : 1150 }, (_, i) => {
      const here = i % 6 > 0, y = here ? kit.between(-2.1, 2.1) : kit.between(-5, 5), z = seam(0, y), top2 = z + 0.55 * rnd() ** 2, lie = -0.028 + 0.012 * rnd(), w = 0.02 * (rnd() - 0.5), end = here ? z - 2.6 : low + 0.5;
      return { g: tube(curve([[lie, y, top2], [lie, y + w, z - 0.3], [lie, y - w + 0.05 * Math.sin(y * 2), z - 1.1], [lie, y + 0.2 * Math.sin(y), end]], 10), here ? 0.0011 + 0.0007 * rnd() : 0.003, 3, { cap: 0 }), c: vary("#ffffff", 0.16, rnd) };
    }), kit.matter("#fbf1da", { soft: 0.7 }));
    kit.mark("Pia-máter", -0.05, 0.4, top(0, 0.4));
    kit.mark("Substância branca", 0, folia ? 0.5 : -0.42, folia ? seam(0, 0) - 0.9 : seam(0, -0.42) + 0.47);
  }
  if (cord) { kit.mark("Pia-máter", -0.05, 0.4, top(0, 0.4)); kit.mark("Substância branca", 0, 0.45, 0.85); }
  kit.mark("Neurônio", 0, -0.012, 0.005);
  kit.mark("Substância cinzenta", 0, -0.9, -0.5);
  kit.mark("Capilar", 0, 0.5, -0.3);
  return kit;
}

/** Célula: um neurônio com suas células vizinhas de apoio. Unidade: 10 µm. */
export function neuronio(kind: Grey = "cortex") {
  const kit = new Kit(137), rnd = kit.rnd, purk = kind === "cerebelo", motor = kind === "medula" || kind === "nucleo";
  kit.unit = 1e-5;
  kit.haze = 9;
  // O fundo é a própria substância cinzenta, na sombra: no cérebro não há espaço vazio.
  kit.back = "#3f3348";
  const violet = kit.matter("#a88be0", { grain: 2.6, tone: 0.08, bump: 0.2, rough: 0.36, soft: 0.8, gloss: 0.35 }), arms: { g: T.BufferGeometry }[] = [], thorns: Item[] = [], soma: P3 = purk ? [-1.6, -1.8, -1.8] : [-1.4, -2.6, -2.2];
  const hull = kit.add("Corpo do neurônio", blob(motor ? [1.35, 1.35, 1.3] : purk ? [1.2, 1.2, 1.35] : [0.95, 0.95, 1.3], 0.1, 3, 40, 30), kit.matter("#a88be0", { alpha: 0.62, soft: 1, grain: 2.6, bump: 0.2, rough: 0.32, gloss: 0.4 }));
  hull.position.set(...soma);
  hull.renderOrder = 3;
  kit.add("Núcleo da célula", blob([0.52, 0.52, 0.52], 0.04, 2, 26, 18), kit.matter("#5a3f9c", { grain: 5, tone: 0.25, bump: 0.25, soft: 0.6 })).position.set(...soma);
  kit.add("Nucléolo", new T.SphereGeometry(0.16, 14, 10), kit.matter("#f2c4e0", { glow: 0.3 })).position.set(soma[0] + 0.3, soma[1] + 0.1, soma[2] + 0.35);
  // Dendritos: recebem sinais; os espinhos são os pontos de contato.
  const limb = (path: P3[], r0: number, r1: number, spines: boolean) => {
    const way = curve(path, 46);
    arms.push({ g: tube(way, (k) => mix(r0, r1, k), 18) });
    if (spines) for (let i = 6; i < 46; i++) for (let j = 0; j < 2; j++) { const p = way[i], a = i * 2.4 + j * 3 + rnd(), r = mix(r0, r1, i / 45), o: P3 = [Math.cos(a) * 0.4, Math.cos(a), Math.sin(a)], l = Math.hypot(...o); thorns.push({ p: [p[0] + (o[0] / l) * (r + 0.07), p[1] + (o[1] / l) * (r + 0.07), p[2] + (o[2] / l) * (r + 0.07)], x: o, s: 1 }); }
    return way;
  };
  const S = (dy: number, dz: number, dx = 0): P3 => [soma[0] + dx, soma[1] + dy, soma[2] + dz];
  // O dendrito da chegada passa logo atrás do centro da tela.
  limb([S(0.4, 0.9), [-0.9, -1.2, -0.85], [-0.28, 0.05, -0.22], [-0.7, 1.8, 1.1], [-1.8, 4.6, 3.2]], 0.34, 0.09, true);
  limb([S(-0.1, 1.1), S(-0.6, 3.4, -0.2), S(-0.2, 6.6, -0.6), S(-1.6, 10, -1)], 0.36, 0.1, true);
  limb([S(0.8, -0.6), S(2.6, -1.4, -0.3), S(5.4, -1.3, -1)], 0.24, 0.06, true);
  limb([S(-0.8, -0.5), S(-2.8, -1.4, 0.4), S(-5.6, -1.6, 0.2)], 0.24, 0.06, true);
  limb([S(-0.7, 0.5), S(-2.6, 1.7, -0.4), S(-5.4, 3.4, -1)], 0.2, 0.06, true);
  limb([S(0.2, 0.2, -0.8), S(1.4, 1.2, -3), S(3, 3, -6)], 0.2, 0.06, false);
  kit.joined("Dendrito", arms, violet);
  kit.many("Espinho do dendrito", blob([0.1, 0.065, 0.065], 0.1, 2, 9, 7), violet, thorns);
  // Axônio: o fio de saída, embrulhado em mielina.
  const out = curve([S(0.1, -1.2), S(0.5, -3.4, 0.4), S(2.2, -6.5, 0.6), S(3.4, -11, 0.2)], 70);
  kit.add("Axônio", tube(out, (k) => 0.1 + 0.13 * (1 - smooth(k / 0.1)), 18), kit.matter("#d99b35", { soft: 0.6 }));
  const coats = [[0.24, 0.6], [0.625, 0.99]];
  kit.joined("Bainha de mielina", coats.map(([a, b]) => ({ g: tube(Array.from({ length: 41 }, (_, i): P3 => { const f = mix(a, b, i / 40) * 70, q = Math.min(69, Math.floor(f)), u = f - q; return [0, 1, 2].map((j) => mix(out[q][j], out[q + 1][j], u)) as P3; }), (k) => 0.12 + 0.08 * smooth(Math.min(k, 1 - k) * 12), 22) })), kit.matter("#f6e8b4", { soft: 0.7, gloss: 0.4 }));
  // No cérebro quem faz a capa é o oligodendrócito: um braço para cada pedaço dela.
  const oligo: P3 = [out[42][0] + 0.5, out[42][1] - 0.9, out[42][2] + 1.5], blue = kit.matter("#7fb7d8", { soft: 0.7, grain: 3, gloss: 0.3 });
  kit.joined("Oligodendrócito", [{ g: blob([0.4, 0.42, 0.38], 0.1, 5, 30, 20).translate(...oligo) }, ...[27, 57].map((i) => ({ g: tube(curve([oligo, [mix(oligo[0], out[i][0], 0.5) + 0.25, mix(oligo[1], out[i][1], 0.5), mix(oligo[2], out[i][2], 0.45) + 0.2], out[i]], 26), (k) => 0.1 - 0.045 * k, 12) })), ...[[1.5, -1.2, 0.6], [0.4, -1.6, -0.5], [0.2, 0.6, 1.5]].map(([a, b, c]) => ({ g: tube(curve([oligo, [oligo[0] + a * 0.5, oligo[1] + b * 0.5 + 0.12, oligo[2] + c * 0.5], [oligo[0] + a, oligo[1] + b, oligo[2] + c]], 18), (k) => 0.085 * (1 - 0.7 * k), 10) }))], blue);
  // Botões de outros neurônios encostando neste: cada um é uma sinapse.
  const knobs: Item[] = [], wires: { g: T.BufferGeometry }[] = [];
  const touch = (p: P3, from: P3, r = 0.13) => { knobs.push({ p, s: r }); wires.push({ g: tube(curve([from, [mix(from[0], p[0], 0.5) + (rnd() - 0.5), mix(from[1], p[1], 0.5) + (rnd() - 0.5), mix(from[2], p[2], 0.6)], p], 24), 0.032, 8) }); };
  touch([0.02, 0.02, 0.09], [3.2, 3.4, 4.6], 0.11);
  for (let i = 0; i < 46; i++) { const s = thorns[Math.floor(rnd() * thorns.length)], q = s.x!, l = Math.hypot(...q); if (Math.hypot(...s.p) < 0.6) continue; const p: P3 = [s.p[0] + (q[0] / l) * 0.22, s.p[1] + (q[1] / l) * 0.22, s.p[2] + (q[2] / l) * 0.22]; touch(p, [p[0] + (q[0] / l) * 3 + rnd() * 2 - 1, p[1] + (q[1] / l) * 5, p[2] + (q[2] / l) * 5]); }
  for (let i = 0; i < 26; i++) { const a = rnd() * 6.28, u = rnd() * 1.4 - 0.4, w = Math.sqrt(Math.max(0, 1 - u * u)), n: P3 = [Math.max(-0.2, Math.cos(a) * w), Math.sin(a) * w, u], r = motor ? 1.42 : 1.12, p: P3 = [soma[0] + n[0] * r, soma[1] + n[1] * r, soma[2] + n[2] * r * 1.18]; touch(p, [p[0] + n[0] * 4, p[1] + n[1] * 5, p[2] + n[2] * 5]); }
  kit.many("Sinapse", blob([1, 1, 1], 0.1, 2, 22, 16), kit.matter("#f0a257", { soft: 0.7, gloss: 0.3 }), knobs);
  kit.joined("Axônio", wires, kit.matter("#e2ae62", { soft: 0.6 }));
  // Astrócito: estrela que alimenta o neurônio e abraça o capilar.
  const star: P3 = [-2.6, 3.4, -2.8], lane = curve([[-6, 7.6, -12], [-4.6, 6.2, -5], [-4, 5.8, 0], [-4.6, 6.6, 8]], 60), green = kit.matter("#7cc6a0", { soft: 0.8, grain: 3, gloss: 0.25 });
  const rays = Array.from({ length: 17 }, (_, i) => { const a = i * 2.4, u = 1 - (2 * (i + 0.5)) / 17, w = Math.sqrt(1 - u * u), d: P3 = [w * Math.cos(a), w * Math.sin(a), u], l = 1.6 + rnd() * 1.6; return tube(curve([star, [star[0] + d[0] * l * 0.5, star[1] + d[1] * l * 0.5 + 0.2, star[2] + d[2] * l * 0.5], [star[0] + d[0] * l, star[1] + d[1] * l, star[2] + d[2] * l]], 20), (k) => 0.13 * (1 - 0.8 * k), 12); });
  for (const k of [22, 28, 34, 40]) { const p = lane[k]; rays.push(tube(curve([star, [mix(star[0], p[0], 0.5) + 0.3, mix(star[1], p[1], 0.5), mix(star[2], p[2], 0.5)], [p[0] + 0.3, p[1] - 0.35, p[2]]], 16), (f) => 0.15 + 0.22 * smooth((f - 0.75) / 0.25), 14)); }
  kit.joined("Astrócito", [{ g: blob([0.5, 0.5, 0.5], 0.14, 6, 32, 22).translate(...star) }, ...rays.map((g) => ({ g }))], green);
  kit.add("Capilar", tube(lane, 0.42, 22, { cap: 0 }), kit.matter("#ef9d92", { alpha: 0.42, soft: 1, both: true, gloss: 0.4 })).renderOrder = 2;
  kit.stream("Hemácia", redCell(0.35, 14, 7), kit.matter("#c5222b", { soft: 0.5, gloss: 0.35 }), lane, 20, 0.035, { spread: 0.03, loose: 0.12 });
  // Micróglia: a faxineira, pequena e cheia de braços.
  const mg: P3 = [-1.6, -6.0, 1.6];
  kit.joined("Micróglia", [{ g: blob([0.24, 0.42, 0.24], 0.15, 9, 26, 18).translate(...mg) }, ...Array.from({ length: 9 }, (_, i) => { const a = i * 0.75, l = 0.8 + rnd() * 0.7; return { g: tube(curve([mg, [mg[0] + 0.1, mg[1] + Math.cos(a) * l * 0.6, mg[2] + Math.sin(a) * l * 0.6], [mg[0] + 0.3 * Math.sin(i * 3), mg[1] + Math.cos(a + 0.5) * l, mg[2] + Math.sin(a + 0.5) * l]], 18), (k) => 0.055 * (1 - 0.7 * k), 9) }; })], kit.matter("#e58aa0", { soft: 0.7 }));
  // O emaranhado em volta: milhares de prolongamentos de outras células, apertados. Fica atrás do neurônio, mais escuro, para ele aparecer.
  const c0: P3 = [0.64, 0.34, 0.69], sideways: P3 = [0.73, 0, -0.68], above: P3 = [-0.23, 0.94, -0.25], put = (a: number, b: number, c: number): P3 => [0, 1, 2].map((i) => sideways[i] * a + above[i] * b + c0[i] * c) as P3;
  const mesh: { g: T.BufferGeometry; c: T.Color }[] = [], inks = ["#6a5b84", "#7b6a86", "#5f6880", "#77637c", "#826d72"];
  for (let i = 0; i < 620; i++) {
    const deep = rnd(), h = -4.8 - deep * 8, a = kit.between(-13, 17) * (1 + deep * 0.3), b = kit.between(-10, 10) * (1 + deep * 0.3), t = rnd() * 6.283, l = 3 + rnd() * 5, w = 0.9, r = 0.07 + rnd() ** 4 * 0.26;
    mesh.push({ g: tube(curve([put(a - Math.cos(t) * l, b - Math.sin(t) * l, h - w * rnd()), put(a - w * rnd(), b + w * rnd(), h + w * rnd()), put(a + Math.cos(t + 0.5) * l * 0.6, b + Math.sin(t + 0.5) * l * 0.6, h - w * rnd()), put(a + Math.cos(t + 0.2) * l * 1.2, b + Math.sin(t + 0.2) * l * 1.2, h)], r > 0.13 ? 20 : 14), (k) => r * (1 - 0.35 * k), r > 0.2 ? 16 : r > 0.13 ? 10 : 6, { cap: 0 }), c: vary(inks[i % 5], 0.18, rnd) });
  }
  kit.joined("Outros prolongamentos", mesh, kit.matter("#ffffff", { soft: 0.6, grain: 2, tone: 0.1 }));
  // Atrás do emaranhado, o tecido continua: uma concha que fecha a cena por todos os lados.
  kit.add("Substância cinzenta", surface(26, 40, (u, v) => { const a = 0.02 + u * 1.75, t = -v * 6.2832, r = 15.5 + 0.35 * Math.sin(t * 7 + a * 9) + 0.3 * Math.sin(a * 23), s = Math.sin(a) * r * 1.12; return put(Math.cos(t) * s, Math.sin(t) * s, -Math.cos(a) * r); }), kit.matter("#8d7690", { both: true, grain: 1.2, tone: 0.22, bump: 0.5, soft: 0.5, pebble: [0.55, 0.9, 0.5] }));
  // Outros neurônios ao fundo.
  kit.joined("Neurônio", [[-9, 5.5, -7], [-10, -7, -5], [-12, 0, 3], [-9, 8.5, 5], [-13, -4, -12]].flatMap(([x, y, z], i) => shape("piramide", rnd).map(({ g }) => ({ g: g.scale(1.8, 1.8, 2).translate(x, y, z + i * 0.2) }))), kit.matter("#8a76bd", { soft: 0.6, grain: 2 }));
  // Impulsos chegando pelos botões e saindo pelo axônio.
  const flash = kit.many("Impulso", new T.SphereGeometry(0.2, 10, 8), kit.matter("#9be8ff", { glow: 1.2, alpha: 0.75, tone: 0 }), Array.from({ length: 3 }, () => ({ p: [0, 0, 0] as P3 }))), mat = new T.Matrix4();
  flash.renderOrder = 5;
  kit.ticks.push((t) => {
    for (let i = 0; i < 3; i++) { const f = ((t * 0.5 + i * 0.03) % 1.6) / 1, k = Math.min(69, Math.floor(f * 69)), p = out[Math.max(0, k)]; flash.setMatrixAt(i, mat.compose(new T.Vector3(...p), new T.Quaternion(), new T.Vector3().setScalar(f < 1 ? 1.15 - i * 0.25 : 0.001))); }
    flash.instanceMatrix.needsUpdate = true;
  });
  kit.mark("Corpo do neurônio", soma[0] + 0.9, soma[1], soma[2] + 0.4);
  kit.mark("Dendrito", -0.85, 1.4, 0.9);
  kit.mark("Sinapse", 0.05, 0.02, 0.1);
  // No trecho nu, antes da capa: aqui o fio é o axônio mesmo.
  kit.mark("Axônio", out[11][0] + 0.09, out[11][1] + 0.03, out[11][2] + 0.04);
  kit.mark("Bainha de mielina", out[31][0] + 0.16, out[31][1] + 0.05, out[31][2] + 0.1);
  kit.mark("Astrócito", star[0] + 0.4, star[1], star[2] + 0.3);
  kit.mark("Oligodendrócito", oligo[0] + 0.3, oligo[1], oligo[2] + 0.25);
  kit.mark("Micróglia", ...mg);
  kit.mark("Capilar", lane[31][0] + 0.3, lane[31][1], lane[31][2]);
  return kit;
}

/** Dentro: a sinapse, onde um neurônio fala com o outro. Unidade: 100 nm. */
export function sinapse() {
  const kit = new Kit(139), rnd = kit.rnd, gap = 0.24, { bend } = deepSide(-7, -26, 14);
  kit.unit = 1e-7;
  kit.haze = 38;
  kit.back = "#3a3046";
  // Botão de cima (quem fala) e espinho de baixo (quem escuta), cortados ao meio na face X.
  const pre = (a: number, b: number, k = 1): P3 => { const u = a * Math.PI, r = Math.sin(u) ** 0.8, y = r * Math.cos(b) * 5.4 * k, x = r * Math.sin(b) * 5.4 * k; return [x, y, 5.3 - Math.cos(u) * 5.2 * k]; };
  const flat = (p: P3, floor: number, up: boolean): P3 => [p[0], p[1], up ? Math.max(p[2], floor + 0.05 * p[1] * p[1] * 0.12) : Math.min(p[2], floor + 0.05 * p[1] * p[1] * 0.12)];
  const half = (name: string, color: string, make: (a: number, b: number) => P3, alpha = 1) => kit.add(name, surface(40, 40, (u, v) => make(u, Math.PI * (1 + v))), kit.matter(color, { both: true, grain: 1.6, tone: 0.07, bump: 0.14, soft: 0.7, gloss: 0.3, rough: 0.36, alpha }));
  half("Botão do axônio", "#eba765", (a, b) => flat(pre(a, b), gap / 2, true));
  half("Botão do axônio", "#ffd9a6", (a, b) => { const p = flat(pre(a, b, 0.975), gap / 2 + 0.1, true); return [p[0], p[1], p[2] + 0.02]; });
  const spine = (a: number, b: number, k = 1): P3 => { const u = a * Math.PI, z = -4.6 + Math.cos(u) * 4.6 * k, neck = smooth((z + 9) / 5.5), r = (Math.sin(u) ** 0.7 * 4.7 * neck + (1 - neck) * 1.3) * k; return [r * Math.sin(b), r * Math.cos(b), a > 0.98 ? -14 : z]; };
  half("Espinho do dendrito", "#a88be0", (a, b) => flat(spine(a, b), -gap / 2, false));
  half("Espinho do dendrito", "#d9ccf4", (a, b) => { const p = flat(spine(a, b, 0.97), -gap / 2 - 0.1, false); return [p[0], p[1], p[2] - 0.02]; });
  // Placa densa: onde ficam os receptores.
  kit.add("Espinho do dendrito", slab((u, v, w) => { const y = mix(-2.6, 2.6, v); return [mix(-2.4, -0.03, u) * Math.sqrt(Math.max(0.05, 1 - (y / 2.7) ** 2)), y, -gap / 2 - 0.12 - 0.42 * w * (1 - 0.3 * (y / 2.6) ** 2) + 0.006 * y * y]; }, 4, 30, 1), kit.matter("#5d3f96", { grain: 5, tone: 0.3, bump: 0.5, soft: 0.4 }));
  const recep: Item[] = [], teeth: Item[] = [];
  for (const [x, y] of honeycomb(2.5, 2.5, 0.27, 0.35, rnd)) { if (x > -0.02 || Math.hypot(x, y) > 2.5) continue; recep.push({ p: [x, y, -gap / 2 + 0.02 + 0.006 * y * y], x: [0, 0, 1], c: vary("#ffffff", 0.2, rnd) }); if (rnd() < 0.4) teeth.push({ p: [x, y, gap / 2 + 0.16 + 0.006 * y * y], s: [0.07, 0.07, 0.11] }); }
  recep.push({ p: [-0.045, 0, -gap / 2 + 0.02], x: [0, 0, 1] });
  kit.many("Receptor", blob([0.085, 0.05, 0.05], 0.15, 4, 10, 8), kit.matter("#64c9b2", { soft: 0.6, gloss: 0.3 }), recep);
  kit.many("Botão do axônio", new T.ConeGeometry(1, 2, 7).rotateX(Math.PI / 2), kit.matter("#a5582f", { soft: 0.4 }), teeth);
  // Vesículas: bolsinhas com neurotransmissor, algumas prontas na porta.
  const sacs: Item[] = [], R = 0.21;
  for (let i = 0; i < 1500 && sacs.length < 190; i++) { const a = rnd() * 6.283, q = 4.2 * Math.sqrt(rnd()), z = kit.between(0.55, 6.6), p: P3 = [-0.05 - Math.abs(Math.sin(a)) * q * 0.5, Math.cos(a) * q, z]; if (Math.hypot(p[0], p[1]) > 4.9 * Math.sin(Math.min(1.5, 0.45 + z / 4)) || Math.hypot(p[1] - 1.9, p[2] - 5.6) < 1.9 || sacs.some((s) => Math.hypot(s.p[0] - p[0], s.p[1] - p[1], s.p[2] - p[2]) < R * 2.05)) continue; sacs.push({ p, c: vary("#ffffff", 0.14, rnd) }); }
  for (const y of [-1.9, -1.1, 1.0, 1.75]) sacs.push({ p: [-0.12, y, gap / 2 + 0.34] });
  kit.many("Vesícula", new T.SphereGeometry(R, 16, 12), kit.matter("#f6cf7a", { soft: 0.8, gloss: 0.4, rough: 0.3 }), sacs);
  // Mitocôndria: a energia para repor as vesículas.
  const mito = kit.add("Mitocôndria", blob([0.85, 1.55, 0.72], 0.05, 3, 30, 20), kit.matter("#d9683f", { soft: 0.5, gloss: 0.3, grain: 1.4, lines: ["y", 0.24, 0.45] }));
  mito.position.set(-0.7, 1.9, 5.6);
  // Vizinhança: outros prolongamentos apertados em volta.
  // Encostam uns nos outros e nas duas células, com o mesmo vão estreito de sempre (uns 20 nm). Assim o tecido fica cheio.
  const wide = (z: number) => { const a = (5.3 - z) / 5.2, b = (z + 4.6) / 4.6, neck = smooth((z + 9) / 5.5); return z >= 0 ? (Math.abs(a) < 1 ? 5.4 * (1 - a * a) ** 0.4 : 0) : Math.max((Math.abs(b) < 1 ? 4.7 * (1 - b * b) ** 0.35 : 0) * neck, 0) + (1 - neck) * 1.3; }, ours = (y: number, z: number) => Math.abs(y) < wide(z) + 0.16;
  const seedsV = honeycomb(25, 27, 5.6, 0.62, rnd).map(([y, z]) => [y, z - 6] as P2).filter(([y, z]) => Math.abs(y) > wide(z) + 1.1 && !(Math.abs(y) < 4.5 && z > -1.5 && z < 11.6)), nearby = packed(seedsV, 6.4, { n: 26, gap: 0.1, soft: 3 }).filter((o) => !ours(...o.at)), tints = ["#7f6bb8", "#c98a55", "#6aa88c", "#9b86cc", "#b9748a"];
  for (const o of nearby) o.r = o.r.map((r, k) => { const a = (k / o.r.length) * Math.PI * 2; let q = 0; while (q < r && !ours(o.at[0] + Math.cos(a) * (q + 0.1), o.at[1] + Math.sin(a) * (q + 0.1))) q += 0.1; return Math.max(0.2, Math.min(q, r)); });
  kit.joined("Outros prolongamentos", nearby.map((o, i) => ({ g: strand(o, -46, kit.between(-0.75, -0.1), { dome: 0.06 }), c: vary(tints[(i * 7) % 5], 0.16, rnd) })), kit.matter("#ffffff", { grain: 1, tone: 0.1, bump: 0.15, soft: 0.5, dots: [0.5, 0.25] }));
  // Uma vesícula encosta, abre e solta o conteúdo na fenda; o ciclo se repete.
  const door = kit.add("Vesícula", surface(26, 26, (u, v) => [0, u, v]), kit.matter("#f6cf7a", { both: true, soft: 0.8, gloss: 0.4 })), pos = door.geometry.attributes.position as T.BufferAttribute;
  door.frustumCulled = false;
  const juice = kit.many("Neurotransmissor", new T.SphereGeometry(0.02, 7, 5), kit.matter("#ff5d73", { glow: 0.55, tone: 0 }), Array.from({ length: 340 }, () => ({ p: [0, 0, 0] as P3 }))), seat = Array.from({ length: juice.count }, () => { const u = rnd() * 2 - 1, a = rnd() * 6.283, w = Math.sqrt(1 - u * u), r = R * 0.86 * Math.cbrt(rnd()); return { p: [-Math.abs(Math.cos(a) * w * r), Math.sin(a) * w * r, u * r] as P3, d: rnd() ** 0.6 * 2.3, a: rnd() * 6.283, h: rnd() }; }), mat = new T.Matrix4(), ca = kit.many("Cálcio (Ca²⁺)", new T.SphereGeometry(0.026, 8, 6), kit.matter("#7df06d", { glow: 0.5, tone: 0 }), Array.from({ length: 80 }, () => ({ p: [0, 0, 0] as P3 }))), caSeat = Array.from({ length: 80 }, () => [rnd() * 6.28, kit.between(0.3, 2), rnd()]);
  kit.ticks.push((t) => {
    const f = (t / 6.5) % 1, fuse = smooth((f - 0.3) / 0.12) * (1 - smooth((f - 0.72) / 0.12)), down = 1 - smooth((f - 0.12) / 0.14) * (1 - smooth((f - 0.8) / 0.15)), z0 = gap / 2 + R + 0.12 + down * 0.7;
    for (let i = 0; i <= 26; i++) for (let j = 0; j <= 26; j++) {
      // A bolsinha se abre embaixo e vira parte da membrana.
      const a = mix(0.02, Math.PI * (1 - 0.34 * fuse), i / 26), b = Math.PI * (1 + j / 26), r = R * (1 + 0.25 * fuse * Math.sin(a)), z = z0 + Math.cos(a) * r - fuse * 0.06;
      pos.setXYZ(i * 27 + j, Math.sin(a) * r * Math.sin(b) - 0.02, Math.sin(a) * r * Math.cos(b), Math.max(gap / 2 + 0.02, z));
    }
    pos.needsUpdate = true;
    door.geometry.computeVertexNormals();
    const pour = smooth((f - 0.36) / 0.3), gone = smooth((f - 0.72) / 0.18);
    seat.forEach(({ p, d, a, h }, i) => {
      const s = smooth(pour * 1.6 - h * 0.6), y = mix(p[1], Math.cos(a) * d + 0.03 * Math.sin(t * 7 + i), s), x = mix(p[0] - 0.02, -Math.abs(Math.sin(a)) * d * 0.8, s), z = mix(z0 + p[2], (0.5 - ((h * 7) % 1)) * gap * 0.8 + 0.006 * y * y, s);
      mat.makeScale(1 - gone * 0.98, 1 - gone * 0.98, 1 - gone * 0.98).setPosition(x, y, z);
      juice.setMatrixAt(i, mat);
    });
    juice.instanceMatrix.needsUpdate = true;
    const inn = smooth((f - 0.18) / 0.12) * (1 - smooth((f - 0.5) / 0.2));
    caSeat.forEach(([a, r, h], i) => { const g = inn * smooth(h + inn); mat.makeScale(g || 0.001, g || 0.001, g || 0.001).setPosition(-0.05 - 0.3 * Math.abs(Math.sin(a)), Math.cos(a) * r, gap / 2 + 0.1 + h * 0.9); ca.setMatrixAt(i, mat); });
    ca.instanceMatrix.needsUpdate = true;
  });
  kit.mark("Botão do axônio", 0, -4.6, 4.6);
  kit.mark("Vesícula", 0.05, -1.9, gap / 2 + 0.4);
  kit.mark("Fenda sináptica", 0, 2.2, 0.03);
  kit.mark("Receptor", 0, 0, -gap / 2 + 0.05);
  kit.mark("Espinho do dendrito", 0, -3.4, -3.6);
  kit.mark("Mitocôndria", 0.1, 1.9, 5.6);
  bend(kit);
  return kit;
}

/** Molécula: o neurotransmissor encaixando no receptor. Unidade: 1 nm. */
export function fenda() {
  const kit = new Kit(149), rnd = kit.rnd, { bend } = deepSide(-11, -44, 25);
  kit.unit = 1e-9;
  kit.haze = 60;
  kit.back = "#3a2d45";
  // A chegada é o encaixe, na parte do receptor que fica para fora da membrana.
  const top = -5.2, heads: Item[] = [], tails: Item[] = [], s = 0.82, roof = 17.5;
  const spots: P2[] = [[-0.4, 0], [-3, -13], [-7, 11], [-15, -4], [-13, 20], [-18, -19], [-2, 26], [-22, 8], [-4, -28]];
  for (let i = 0; i * s < 28; i++) for (let j = -36; j <= 36; j++) {
    const x = -i * s - 0.2 - rnd() * 0.25, y = (j + (i % 2) * 0.5) * s;
    const inside = spots.some(([a, b]) => Math.hypot(x - a, y - b) < 2.9);
    for (const z of [top, top - 3.9, roof, roof + 3.9]) {
      if (inside && z < 0) continue;
      if (z !== top && i > 4) continue;
      heads.push({ p: [x, y, z + (rnd() - 0.5) * 0.25], c: vary("#ffffff", 0.14, rnd) });
      if (i < 3) for (const q of [-0.16, 0.16]) tails.push({ p: [x, y + q, z + (z === top || z === roof + 3.9 ? -0.98 : 0.98)], x: [(rnd() - 0.5) * 0.22, (rnd() - 0.5) * 0.22, 1], s: [1.5, 1, 1] });
    }
  }
  // Mais longe, a mesma membrana, sem desenhar bolinha por bolinha.
  kit.add("Fosfolipídio", slab((u, v, w) => [mix(-80, -27 * s, u), mix(-90, 60, v), mix(top - 3.9, top + 0.3, w)]), kit.matter("#e39a55", { soft: 0.5, tone: 0.1, bump: 0.6, pebble: [s, 0.9, 0.6] }));
  kit.crowd("Fosfolipídio", (fine) => new T.SphereGeometry(0.43, fine ? 9 : 5, fine ? 7 : 4), kit.matter("#f0a257", { soft: 0.6, tone: 0.05 }), heads, 7);
  kit.many("Cauda de gordura", new T.CapsuleGeometry(0.115, 1, 2, 4).rotateZ(Math.PI / 2), kit.matter("#f3dfa0", { soft: 0.5, tone: 0 }), tails);
  // Dos dois lados da fenda há célula. Logo abaixo da membrana fica a placa densa, cheia de proteínas; acima, o recheio do botão.
  for (const [name, a, b, color] of [["Espinho do dendrito", -48, top - 6.4, "#8a6cc4"], ["Citoplasma", roof + 6.2, 36, "#c98757"]] as [string, number, number, string][]) {
    const m = kit.matter(color, { soft: 0.55, grain: 0.8, tone: 0.14, bump: 0.4 }), beads: Item[] = [];
    for (const [y, z] of honeycomb(38, (b - a) / 2, 3.3, 0.5, rnd)) beads.push({ p: [-0.9 - rnd() * 1.6, y, z + (a + b) / 2], x: [rnd() - 0.5, rnd() - 0.5, rnd() - 0.5], s: [1.5 + rnd() * 0.9, 1.2 + rnd() * 0.7, 1.2 + rnd() * 0.7], c: vary("#ffffff", 0.34, rnd) });
    kit.many(name, blob([1, 1, 1], 0.2, 5, 9, 7), m, beads);
    kit.add(name, slab((u, v, w) => [mix(-32, -2.2, u), mix(-44, 44, v), mix(a - 4, b, w)], 1, 1, 24), kit.matter(color, { soft: 0.3, grain: 0.5, tone: 0.3, bump: 0.6, pebble: [2.6, 0.9, 0.5] }));
  }
  // Receptores: quatro partes, com as garras para cima e o canal no meio.
  const make = (own: boolean) => {
    const parts: { g: T.BufferGeometry; c: string }[] = [], tint = ["#5cc4ac", "#7ad3c4", "#4aa9b8", "#86c9a4"];
    for (let q = 0; q < 4; q++) {
      const a = (q / 4) * Math.PI * 2 + 0.5, dx = Math.cos(a), dy = Math.sin(a);
      if (own && dx > 0.5) continue;
      // Garra em concha: dois lóbulos com um vão entre eles.
      const w = own ? 26 : 12, h = own ? 18 : 8;
      parts.push({ g: blob([1.35, 1.35, 1.5], 0.2, q + 1, w, h).translate(dx * 2.1, dy * 2.1, 1.9), c: tint[q] }, { g: blob([1.2, 1.25, 1.15], 0.2, q + 7, w, h).translate(dx * 2.3, dy * 2.3, -1.6), c: tint[q] });
      for (let k = 0; k < 3; k++) { const b = a + (k - 1) * 0.5, r = 1.6; parts.push({ g: own ? tube(Array.from({ length: 50 }, (_, i): P3 => { const f = i / 49, z = mix(-3.4, -9.6, f), c = i * 0.62; return [Math.cos(b) * r + Math.cos(c) * 0.25, Math.sin(b) * r + Math.sin(c) * 0.25, z]; }), 0.14, 6) : tube([[Math.cos(b) * r, Math.sin(b) * r, -3], [Math.cos(b) * r, Math.sin(b) * r, -9.6]], 0.42, 6), c: tint[(q + k) % 4] }); }
    }
    return parts;
  };
  const skin = { soft: 0.55, gloss: 0.3, grain: 0.9, tone: 0.1, bump: 0.35 };
  const mine = kit.joined("Receptor", make(true), kit.matter("#ffffff", skin));
  mine.position.set(-2.3, -1.05, 0.15);
  const other = kit.joined("Receptor", make(false), kit.matter("#ffffff", skin));
  other.visible = false;
  kit.many("Receptor", other.geometry, other.material as T.Material, spots.slice(1).map(([x, y], i) => ({ p: [x, y, 0], x: [Math.cos(i), Math.sin(i), 0] })));
  // Neurotransmissores soltos na fenda e um que chega ao encaixe.
  const drop = kit.joined("Glutamato", [{ g: new T.SphereGeometry(0.17, 7, 5), c: "#d7dcde" }, { g: new T.SphereGeometry(0.16, 7, 5).translate(0.24, 0.1, 0), c: "#d7dcde" }, { g: new T.SphereGeometry(0.16, 7, 5).translate(-0.24, 0.08, 0), c: "#d7dcde" }, { g: new T.SphereGeometry(0.15, 7, 5).translate(0.44, -0.02, 0.05), c: "#ff5348" }, { g: new T.SphereGeometry(0.15, 7, 5).translate(-0.44, -0.04, 0.05), c: "#ff5348" }, { g: new T.SphereGeometry(0.14, 7, 5).translate(-0.2, 0.32, 0.03), c: "#5b86ff" }], kit.matter("#ffffff", { soft: 0.6, gloss: 0.5, tone: 0, glow: 0.05 }));
  drop.visible = false;
  const items = Array.from({ length: 150 }, (): Item => ({ p: [kit.between(-24, 5), kit.between(-30, 30), kit.between(4, 15.5)], x: [rnd() - 0.5, rnd() - 0.5, rnd() - 0.5] })), swarm = kit.many("Glutamato", drop.geometry, drop.material as T.Material, items), star = kit.many("Glutamato", drop.geometry, drop.material as T.Material, [{ p: [0, 0, 0] }]), mat = new T.Matrix4();
  const ions = kit.many("Sódio (Na⁺)", new T.SphereGeometry(0.2, 10, 8), kit.matter("#b98cff", { glow: 0.2, tone: 0, gloss: 0.4 }), Array.from({ length: 14 }, () => ({ p: [0, 0, 0] as P3 })));
  kit.ticks.push((t, k) => {
    items.forEach((it, i) => swarm.setMatrixAt(i, matrixOf({ ...it, p: [it.p[0] + 0.9 * Math.sin(t * 0.5 + i), it.p[1] + 0.9 * Math.cos(t * 0.43 + i * 2), it.p[2] + 0.7 * Math.sin(t * 0.6 + i * 3)], spin: t * 0.7 + i }, mat)));
    swarm.instanceMatrix.needsUpdate = true;
    // Encaixou: a garra fecha e o canal abre para o sódio.
    const f = (t / 7) % 1, near = Math.max(smooth((f - 0.05) / 0.25) * (1 - smooth((f - 0.88) / 0.12)), smooth((k - 0.55) / 0.2));
    star.setMatrixAt(0, matrixOf({ p: [mix(3.5, 0, near), mix(3, 0, near), mix(9, 0, near)], x: [1, (1 - near) * 2, (1 - near) * 1.5], spin: (1 - near) * 4 }, mat));
    star.instanceMatrix.needsUpdate = true;
    mine.scale.set(1, 1, 1 - 0.03 * smooth((near - 0.8) / 0.2));
    for (let i = 0; i < 14; i++) { const g = (t * 0.22 + i / 14) % 1, on = smooth((near - 0.85) / 0.15); ions.setMatrixAt(i, mat.makeScale(on || 0.001, on || 0.001, on || 0.001).setPosition(-2.1 + 0.2 * Math.sin(i + t * 3), -1.05 + 0.2 * Math.cos(i * 2 + t * 3), mix(1.5, -14, g))); }
    ions.instanceMatrix.needsUpdate = true;
  });
  kit.follow("Glutamato", star, 0.1, 0, 0.1);
  kit.mark("Receptor", -1.2, -3.6, 1.6);
  kit.mark("Fosfolipídio", -0.4, 7, top);
  kit.mark("Fenda sináptica", -1, 9, 7);
  bend(kit);
  return kit;
}

/** Dentro: a ponta de um axônio da hipófise solta hormônio ao lado de um capilar cheio de poros. Unidade: 100 nm. */
export function liberacao() {
  const kit = new Kit(149), rnd = kit.rnd, W = 34, X = -30, floor = (y: number) => 0.3 * Math.sin(y * 0.23) + 0.16 * Math.sin(y * 0.61), wall0 = -2.1, wall1 = -3.05;
  kit.unit = 1e-7;
  kit.haze = 40;
  kit.back = "#5a3327";
  const pores = [-21.4, -17.2, -13.6, -9.3, -5.1, -1.6, 0.9, 4.6, 8.4, 12.1, 16.6, 21.3], hole = 0.34, low = (y: number) => 0.4 * Math.sin(y * 0.13);
  kit.add("Citoplasma", slab((u, v, q) => { const y = mix(-W, W, v); return [mix(X, 0, u), y, mix(floor(y), 40, q)]; }, 6, 90, 16), kit.matter("#e6ab74", { grain: 1.1, tone: 0.1, bump: 0.16, soft: 0.55, rough: 0.45 }));
  // Membrana do axônio, com as duas camadas.
  const wine = kit.matter("#7c2b42", { soft: 0.4 }), gate = 0.52, bit = (a: number, b: number) => [0, 0.075].map((d) => ({ g: tube(Array.from({ length: 90 }, (_, i): P3 => { const y = mix(a, b, i / 89); return [0.03, y, floor(y) + d]; }), 0.035, 5) }));
  kit.joined("Membrana da célula", [...bit(-W, -gate), ...bit(gate, W)], wine);
  const shut = kit.joined("Membrana da célula", bit(-gate, gate), wine);
  kit.add("Membrana basal", slab((u, v, q) => { const y = mix(-W, W, v); return [mix(X, -0.01, u), y, -1.35 + low(y) + mix(-0.28, 0.28, q)]; }, 5, 60, 1), kit.matter("#d8b27a", { grain: 1.6, tone: 0.2, bump: 0.4, soft: 0.5 }));
  // Parede do capilar: folha fina com poros por onde o hormônio cai no sangue.
  const pieces: { g: T.BufferGeometry }[] = [], ends = [-W, ...pores, W];
  for (let i = 0; i + 1 < ends.length; i++) {
    const a = ends[i] + (i ? hole : 0), b = ends[i + 1] - (i + 2 < ends.length ? hole : 0);
    pieces.push({ g: slab((u, v, q) => { const y = mix(a, b, v), e = Math.min(1, Math.min(v, 1 - v) * (b - a) * 2.6); return [mix(X, 0, u), y, (wall0 + wall1) / 2 + low(y) + (q - 0.5) * (wall0 - wall1) * Math.sqrt(Math.max(0.08, e * (2 - e)))]; }, 4, 14, 6) });
  }
  kit.joined("Endotélio com poros", pieces, kit.matter("#e08a80", { grain: 1.4, tone: 0.1, bump: 0.18, soft: 0.6, gloss: 0.3 }));
  kit.add("Plasma", slab((u, v, q) => { const y = mix(-W, W, v); return [mix(X, -0.05, u), y, mix(-32, wall1 + 0.35 + low(y), q)]; }, 1, 40, 1), kit.matter("#e7c06a", { alpha: 0.2, soft: 1, gloss: 0.8, rough: 0.1 }));
  kit.joined("Hemácia", [// No tamanho real: cada hemácia tem uns 7,5 milésimos de milímetro, mais que a tela inteira nesta escala.
    ...[[-20, 6, -47, 0.25], [-34, -68, -52, -0.3], [-30, 80, -50, 0.1]].map(([x, y, z, a]) => ({ g: redCell(37.5, 48, 16).rotateZ(Math.PI / 2 + a).rotateY(0.35).translate(x, y, z) }))], kit.matter("#b8242a", { soft: 0.5, gloss: 0.5, grain: 0.6, tone: 0.08 }));
  // O outro lado do capilar, uns 8 milésimos de milímetro adiante, e o tecido que vem depois dele.
  kit.add("Endotélio com poros", slab((u, v, q) => { const y = mix(-150, 110, v); return [mix(-130, 0, u), y, mix(-90, -87, q) + 1.5 * Math.sin(y * 0.09)]; }, 1, 60, 1), kit.matter("#e08a80", { grain: 1.4, tone: 0.1, bump: 0.18, soft: 0.6 }));
  kit.add("Citoplasma", slab((u, v, q) => { const y = mix(-190, 140, v); return [mix(-130, -0.5, u), y, mix(-260, -94, q) + 1.5 * Math.sin(y * 0.09)]; }, 1, 60, 1), kit.matter("#e6ab74", { grain: 0.5, tone: 0.16, soft: 0.5 }));
  // Grãos de hormônio, cada um na sua bolsa, e microtúbulos que os trouxeram do hipotálamo.
  const bags: Item[] = [], cores: Item[] = [];
  for (let i = 0; i < 2600 && bags.length < 150; i++) {
    const r = 0.66 + rnd() * 0.32, p: P3 = [-0.1 - rnd() * 5, kit.between(-26, 26), kit.between(1.3, 27)];
    if (p[2] - r < floor(p[1]) + 0.5 || (Math.abs(p[1]) < 1.6 && p[2] < 3) || Math.hypot(p[1] - 11, (p[2] - 12) * 1.7) < 8.6 || bags.some((b) => Math.hypot(b.p[1] - p[1], b.p[2] - p[2]) < r + (b.s as number) + 0.16)) continue;
    bags.push({ p, s: r, c: vary("#ffffff", 0.1, rnd) });
    cores.push({ p: [p[0] + 0.1 * r, p[1], p[2]], s: r * 0.8, c: vary("#ffffff", 0.2, rnd) });
  }
  // Cada bolsa foi cortada: a membrana em volta e o miolo escuro de hormônio.
  kit.many("Vesícula", new T.CircleGeometry(1, 30).rotateY(Math.PI / 2), kit.matter("#f7e3bd", { soft: 0.8, tone: 0.04 }), bags.map((b) => ({ ...b, p: [0.012, b.p[1], b.p[2]] })));
  kit.many("Vesícula", new T.TorusGeometry(1, 0.055, 6, 34).rotateY(Math.PI / 2), kit.matter("#a5643a", { soft: 0.5 }), bags.map((b) => ({ ...b, p: [0.02, b.p[1], b.p[2]] })));
  kit.many("Grão de hormônio", blob([0.42, 1, 1], 0.05, 6, 22, 16), kit.matter("#6a3d8f", { soft: 0.5, grain: 1.2, tone: 0.16, bump: 0.3 }), cores.map((b) => ({ ...b, p: [0, b.p[1], b.p[2]], s: (b.s as number) * 0.92 })));
  kit.joined("Microtúbulo", [[-7, 2], [-3.5, 5], [5.5, 1.5], [19, 3], [-15, 4]].map(([y, l]) => ({ g: tube(curve([[0.02, y, 36], [0.05, y + 1.2, 22], [0.04, y - 0.6, 8 + l]], 26), 0.13, 8) })), kit.matter("#5fb58a", { soft: 0.6 }));
  const power = kit.add("Mitocôndria", blob([1.5, 6.4, 2.7], 0.05, 3, 36, 22), kit.matter("#d9683f", { soft: 0.5, gloss: 0.3, grain: 1.2, lines: ["y", 0.55, 0.45] }));
  power.position.set(-0.5, 11, 12);
  // Um grão encosta na membrana, abre e solta o hormônio, que atravessa um poro e cai no sangue.
  const R = 0.92, port = pores[6], flat = (name: string, color: string) => { const m = kit.add(name, surface(48, 1, (u, v) => [0, u, v]), kit.matter(color, { both: true, soft: 0.8, tone: 0.04 })); m.frustumCulled = false; return m; }, sac = flat("Vesícula", "#f7e3bd"), rim = flat("Vesícula", "#a5643a");
  const juice = kit.many("Hormônio", new T.SphereGeometry(0.055, 8, 6), kit.matter("#c07bf0", { glow: 0.45, tone: 0 }), Array.from({ length: 420 }, () => ({ p: [0, 0, 0] as P3 }))), mat = new T.Matrix4(), seat = Array.from({ length: juice.count }, () => { const u = rnd() * 2 - 1, a = rnd() * 6.283, w = Math.sqrt(1 - u * u), r = R * 0.84 * Math.cbrt(rnd()); return { p: [-Math.abs(Math.cos(a) * w * r), Math.sin(a) * w * r, u * r] as P3, h: rnd(), a: rnd() * 6.283, d: 1 + rnd() * 9 }; });
  kit.ticks.push((t) => {
    const f = (t / 9) % 1, down = smooth(f / 0.16), fuse = smooth((f - 0.2) / 0.12) * (1 - smooth((f - 0.86) / 0.1)), z0 = floor(0) + R + 0.1 + (1 - down) * 2.2 * (f < 0.5 ? 1 : 0);
    // O corte da bolsa: um círculo que se abre embaixo e vira parte da membrana.
    for (const [m, r0, r1, x] of [[sac, 0, 1, 0.05], [rim, 0.93, 1.03, 0.06]] as [T.Mesh, number, number, number][]) {
      const pos = m.geometry.attributes.position as T.BufferAttribute;
      for (let i = 0; i <= 48; i++) for (const j of [0, 1]) {
        const turn = Math.PI * (i / 24 - 1), most = Math.PI * (1 - 0.19 * fuse), past = Math.max(0, (Math.abs(turn) - most) / Math.max(0.01, Math.PI - most)), a = Math.sign(turn) * Math.min(Math.abs(turn), most), r = R * (1 + 0.1 * fuse * Math.abs(Math.sin(a))) * (j || (past && r0) ? r1 : r0);
        pos.setXYZ(i * 2 + j, x, Math.sin(a) * r * (1 - past), Math.max(floor(0) + 0.02, z0 + Math.cos(a) * r - fuse * 0.14));
      }
      pos.needsUpdate = true;
      m.geometry.computeVertexNormals();
    }
    shut.visible = fuse < 0.35;
    seat.forEach(({ p, h, a, d }, i) => {
      // Três trechos: sai da bolsa, atravessa o poro, espalha no sangue.
      const g = smooth((f - 0.24 - h * 0.22) / 0.16), q = smooth((f - 0.36 - h * 0.24) / 0.14), e = smooth((f - 0.48 - h * 0.24) / 0.3), gone = smooth((f - 0.9) / 0.08), y1 = Math.cos(a) * 0.7, y2 = port + Math.cos(a) * hole * 0.6;
      const y = mix(mix(mix(p[1], y1, g), y2, q), port + Math.cos(a) * d + 5 * e, e), z = mix(mix(mix(z0 + p[2], -0.55 - 0.3 * h, g), wall1 - 0.3, q), wall1 - 1 - Math.abs(Math.sin(a)) * d, e), k = Math.max(0.001, 1 - gone);
      mat.makeScale(k, k, k).setPosition(mix(0.1 - p[0] * 0.25, 0.12 - 0.5 * q + 0.42 * e * h, g), y, z);
      juice.setMatrixAt(i, mat);
    });
    juice.instanceMatrix.needsUpdate = true;
  });
  const seen = cores.filter((c) => c.p[0] > -1.6 && c.p[2] < 10 && c.p[1] < -3).sort((a, b) => a.p[2] - b.p[2])[1] ?? cores[0];
  kit.mark("Grão de hormônio", 0.6, seen.p[1], seen.p[2]);
  kit.mark("Membrana da célula", 0.05, -4.6, floor(-4.6));
  kit.mark("Membrana basal", 0.02, 3.4, -1.35 + low(3.4));
  kit.mark("Endotélio com poros", 0.02, -7.2, (wall0 + wall1) / 2 + low(-7.2));
  kit.mark("Plasma", 0, 6.5, -7);
  kit.mark("Mitocôndria", 1, 11, 12);
  kit.follow("Hormônio", juice, 0, 0.4, -0.6);
  return kit;
}
