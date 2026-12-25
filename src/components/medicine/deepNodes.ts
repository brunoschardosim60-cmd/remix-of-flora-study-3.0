import * as T from "three";
import { Kit, blob, curve, honeycomb, mix, surface, tube, vary, type Item, type P2, type P3 } from "./deepKit";
import { band, offset, round, sheet, vessels, type Depth } from "./deepSlice";
import { beyond } from "./deepInside";
import { bench, type Part } from "./deepSolid";

/** Linfonodo e tonsila em corte, e a linfa que corre entre eles. */
export type Node = "capsula" | "foliculo" | "paracortex" | "medula";
type Bench = ReturnType<typeof bench>;
const crowd: [number, number, number] = [0.014, 0.8, 0.3];

/** Folículos: bolas de linfócitos, com o miolo mais claro onde eles se multiplicam. */
function follicles(b: Bench, list: { at: P2; r: number }[], name: string) {
  const outer: Part[] = [], inner: Part[] = [];
  for (const { at, r } of list) {
    outer.push({ g: sheet(round(at, r, 34, 0.035, at[0] * 3), 0.006), c: vary("#ffffff", 0.08, b.rnd) });
    inner.push({ g: sheet(round([at[0], at[1] + r * 0.05], r * 0.62, 28, 0.04, at[1] * 5 + 1), 0.01), c: vary("#ffffff", 0.08, b.rnd) });
  }
  b.flat(name, outer, "#5b429c", { pebble: crowd, soft: 0.5 });
  b.flat("Centro germinativo", inner, "#cbb6e6", { pebble: [0.02, 0.8, 0.3], soft: 0.6 });
}
/** Linfócitos do tamanho certo em volta da chegada. */
function swarm(b: Bench, paint: (p: P2) => string, reach = 0.5) {
  const cells: Item[] = [];
  for (const [y, z] of honeycomb(reach + 0.05, reach, 0.0082, 0.45, b.rnd)) if (b.near([y, z], reach) && b.inside([y, z], 0.03) && b.rnd() < 0.86) cells.push({ p: [0.012, y, z], s: 0.0034 * (0.85 + b.rnd() * 0.4), c: vary(paint([y, z]), 0.24, b.rnd) });
  // Só a metade da frente de cada bolinha aparece: as costas ficam dentro do tecido.
  b.kit.crowd("Linfócito", (fine) => new T.SphereGeometry(1, fine ? 5 : 4, fine ? 4 : 3, Math.PI / 2, Math.PI), b.kit.matter("#ffffff", { soft: 0.5 }), cells, 0.2);
}

export function linfonodo(part: Node = "foliculo") {
  // A chegada fica na altura da parte escolhida; o resto da peça sobe ou desce junto.
  const down = { capsula: 0.3, foliculo: 0.72, paracortex: 1.75, medula: 3.15 }[part];
  const b = bench({ cap: 0.1, shell: "Cápsula do linfonodo", skin: "#e8cdb9", flesh: "#8c70bd", look: { grain: 8, tone: 0.12, pebble: crowd }, down, back: "#57457a" }, 557), { kit, rnd, skin, layer, cap, low, flat, top } = b;
  const at = (d: number, w = 0.05): Depth => (x, y) => skin(x, y) - cap - d + w * Math.sin(y * 2.3 + d * 4 + x * 0.6), z = (d: number, y: number) => at(d)(0, y);
  layer("Seio da linfa", at(0.09, 0.008), at(0, 0), "#efe0ac", { grain: 3, tone: 0.06, bump: 0.08, soft: 0.8, gloss: 0.6, rough: 0.2 });
  layer("Paracórtex", at(2.35, 0.16), at(0.09, 0.008), "#8c70bd", { rough: 0.5, soft: 0.45, grain: 8, tone: 0.12, pebble: crowd });
  // Medula: cordões grossos de células, que se juntam e se separam, com a linfa passando entre eles.
  layer("Seio da linfa", () => low, at(2.35, 0.16), "#e9d9a6", { grain: 3, tone: 0.08, bump: 0.12, soft: 0.7, gloss: 0.5, rough: 0.25 });
  const cords: Part[] = [], knots: P2[] = honeycomb(8.6, 4.6, 0.66, 0.55, rnd).map(([y, q]) => [y, q + low + 4.4] as P2).filter((p) => p[1] < z(2.35, p[0]) + 0.1), h = knots.reduce((a, c) => (Math.hypot(...c) < Math.hypot(...a) ? c : a)), thick = (p: P2) => (part === "medula" && Math.hypot(...p) < 0.01 ? 0.42 : 0.17 + 0.05 * Math.sin(p[0] * 7 + p[1] * 5)), ties = knots.map(() => 0);
  if (part === "medula") { h[0] = 0; h[1] = 0; }
  // Cada nó se liga aos vizinhos mais próximos, no máximo a três.
  const pairs = knots.flatMap((p, i) => knots.map((q, j) => ({ i, j, l: Math.hypot(p[0] - q[0], p[1] - q[1]) })).filter((o) => o.j > i && o.l < 1.0)).sort((a, c) => a.l - c.l);
  for (const { i, j } of pairs) {
    if (ties[i] > 2 || ties[j] > 2 || (ties[i] > 1 && ties[j] > 1)) continue;
    ties[i]++; ties[j]++;
    const p = knots[i], q = knots[j], bend = 0.13 * Math.sin(p[0] * 5 + q[1] * 3), n = 14, way = curve([[0, p[0], p[1]], [0, (p[0] + q[0]) / 2 + bend, (p[1] + q[1]) / 2 - bend], [0, q[0], q[1]]], n).map((c): P2 => [c[1], c[2]]), w = (k: number) => mix(thick(p), thick(q), k / n) * (1 - 0.3 * Math.sin((k / n) * Math.PI));
    cords.push({ g: band(offset(way, (_, k) => -w(k)), offset(way, (_, k) => w(k)), 0.007) });
  }
  for (const p of knots) cords.push({ g: sheet(round(p, thick(p) * 1.04, 20, 0.05, p[0] * 4), 0.0072) });
  flat("Cordão da medula", cords, "#7d5fb6", { pebble: crowd, soft: 0.5 });
  // Folículos em fila, logo abaixo da cápsula.
  const shift = part === "foliculo" ? 0 : 0.46, balls = Array.from({ length: 13 }, (_, i) => { const y = (i - 6) * 1.0 + shift + (i === 6 ? 0 : 0.1 * Math.sin(i * 5)), r = 0.36 + 0.05 * Math.sin(i * 2.4); return { at: [y, part === "foliculo" && i === 6 ? 0.03 : z(0.12, y) - r] as P2, r }; });
  follicles(b, balls, "Folículo do linfonodo");
  // Traves da cápsula entre os folículos: por elas a linfa também desce.
  const beams: Part[] = [], wells: Part[] = [];
  for (let i = 0; i < 12; i += 2) {
    const y = (balls[i].at[0] + balls[i + 1].at[0]) / 2, l = curve([[0, y, top(y) + 0.02], [0, y + 0.04, top(y) - 0.7], [0, y - 0.05, top(y) - 1.35]], 16).map((p): P2 => [p[1], p[2]]), w = (k: number) => 0.045 * (1 - 0.7 * (k / 16));
    wells.push({ g: band(offset(l, (_, k) => -w(k) - 0.035), offset(l, (_, k) => w(k) + 0.035), 0.0085) });
    beams.push({ g: band(offset(l, (_, k) => -w(k)), offset(l, (_, k) => w(k)), 0.011) });
  }
  flat("Seio da linfa", wells, "#efe0ac", { gloss: 0.5, soft: 0.7 });
  flat("Trabécula", beams, "#ecd2c0", { lines: ["z", 0.03, 0.3] });
  // Vênulas de parede alta, no paracórtex: a porta dos linfócitos que chegam pelo sangue.
  const doors: P2[] = [[0.72, z(1.5, 0.72)], [-0.95, z(1.85, -0.95)], [-2.5, z(1.4, -2.5)], [2.4, z(1.9, 2.4)], [3.9, z(1.45, 3.9)], [-4.2, z(1.8, -4.2)]];
  flat("Vênula de parede alta", doors.map((p, i) => b.ring(p, 0.062, 0.026, 0.012, i, 0.04, 18)), "#f0a8a0");
  flat("Sangue", doors.map((p) => ({ g: sheet(round(p, 0.037, 14), 0.0105) })), "#a8242b");
  vessels(kit, [{ at: [1.55, z(2.9, 1.55)], r: 0.1 }, { at: [1.85, z(3.05, 1.85)], r: 0.13, vein: true }, { at: [-2.7, z(3.3, -2.7)], r: 0.09 }], 0.02);
  // Vasos que trazem a linfa furam a cápsula; o caminho dela aparece em movimento.
  const lanes = [-1.55, 1.5].map((s): P3[] => { const y = s + shift * 0.6; return [[-0.9, y - 1.1, top(y) + 1.9], [-0.5, y - 0.35, top(y) + 1.0], [-0.24, y, top(y) + 0.3], [-0.16, y, top(y) - 0.03]]; });
  kit.joined("Vaso que traz a linfa", lanes.map((l) => ({ g: tube(curve(l, 26), 0.1, 14, { cap: 0 }) })), kit.matter("#f0e2b4", { alpha: 0.72, soft: 1, gloss: 0.7, rough: 0.2, both: true }));
  const cell = () => new T.SphereGeometry(0.02, 8, 6), pale = kit.matter("#a88fd6", { soft: 0.8, glow: 0.12 });
  lanes.forEach((l) => {
    const y = l[3][1], run = balls.map((q) => q.at[0]).filter((v) => v > y)[0] ?? y + 0.5, side = (run + balls[Math.max(0, balls.findIndex((q) => q.at[0] === run) - 1)].at[0]) / 2;
    kit.stream("Linfócito", cell(), pale, curve([...l, [0.03, y, top(y) - 0.05], [0.03, (y + side) / 2, top(y) - 0.05], [0.03, side, top(side) - 0.12], [0.03, side + 0.04, top(side) - 0.8], [0.03, side - 0.02, z(2.1, side)], [0.03, side + 0.2, z(2.9, side)], [0.03, side + 0.6, z(3.9, side)]], 90), 26, 0.022, { spread: 0.03 });
  });
  swarm(b, ([y, q]) => (Math.hypot(y - balls[6].at[0], q - balls[6].at[1]) < balls[6].r * 0.62 && part === "foliculo" ? "#b79fdc" : "#7153b2"), part === "medula" ? 0.4 : 0.5);
  const own = balls.reduce((a, c) => (Math.abs(c.at[0] - 0.05) < Math.abs(a.at[0] - 0.05) ? c : a));
  kit.mark("Folículo do linfonodo", 0.012, own.at[0] + own.r * 0.8, own.at[1] - 0.04);
  kit.mark("Centro germinativo", 0.014, own.at[0] - 0.05, own.at[1] - 0.06);
  kit.mark("Seio da linfa", 0.01, own.at[0] - 0.62, z(0.045, own.at[0] - 0.62));
  kit.mark("Paracórtex", 0.0, -0.35, z(1.62, -0.35));
  kit.mark("Vênula de parede alta", 0.014, ...doors[0]);
  const cord = knots.reduce((a, c) => (Math.hypot(c[0] - 0.3, c[1] - z(2.85, 0)) < Math.hypot(a[0] - 0.3, a[1] - z(2.85, 0)) ? c : a));
  kit.mark("Cordão da medula", 0.01, ...(part === "medula" ? ([0.02, 0.04] as P2) : cord));
  kit.mark("Vaso que traz a linfa", -0.1, lanes[0][2][1], lanes[0][2][2] + 0.2);
  beyond(kit, low, { span: 7, lid: b.lid });
  return b.done(0.62);
}

/** Tonsila: o forro da garganta afunda em criptas, e em volta delas ficam os folículos. */
export function tonsila() {
  const mouths = [-2.75, 1.02, 4.6], roof: Depth = (x, y) => 0.95 + 0.1 * Math.sin(y * 0.8 + 0.4) + 0.04 * Math.sin(x + y) - mouths.reduce((a, m) => a + 0.42 * Math.exp(-(((y - m) / 0.17) ** 2) - (x / 0.55) ** 2) + 0.16 * Math.exp(-(((y - m) / 0.5) ** 2) - (x / 1.1) ** 2), 0);
  const b = bench({ cap: 0.15, shell: "Epitélio", skin: "#dd8a8e", flesh: "#8467b6", look: { grain: 8, tone: 0.12, pebble: crowd }, coat: { pebble: [0.03, 0.35, 0.16] }, down: 0.95, back: "#5a4579" }, 571, roof), { kit, rnd, flat, top } = b;
  b.body("Tecido da tonsila");
  // Criptas: fendas fundas, forradas pelo mesmo epitélio, com ramos para os lados.
  const slits: Part[] = [], walls: Part[] = [], line = (pts: P2[], w: (k: number) => number) => { const c = curve(pts.map(([y, z]): P3 => [0, y, z]), 40).map((p): P2 => [p[1], p[2]]), n = c.length - 1; slits.push({ g: band(offset(c, (_, i) => -w(i / n)), offset(c, (_, i) => w(i / n)), 0.013) }); walls.push({ g: band(offset(c, (_, i) => -w(i / n) - 0.1), offset(c, (_, i) => w(i / n) + 0.1), 0.009) }, { g: sheet(round(c[n], w(1) + 0.1, 18), 0.009) }); slits.push({ g: sheet(round(c[n], w(1), 14), 0.013) }); };
  for (const m of mouths) {
    const z0 = top(m) + 0.15;
    line([[m, z0 + 0.03], [m + 0.05, z0 - 0.6], [m - 0.07, z0 - 1.5], [m + 0.1, z0 - 2.5]], (k) => 0.07 * (1 - 0.45 * k));
    line([[m - 0.02, z0 - 1.05], [m + 0.32, z0 - 1.3], [m + 0.62, z0 - 1.42]], (k) => 0.045 * (1 - 0.4 * k));
    line([[m - 0.03, z0 - 1.7], [m - 0.4, z0 - 1.95], [m - 0.66, z0 - 2.3]], (k) => 0.045 * (1 - 0.4 * k));
    // As fendas vão quase até o fundo da tonsila e se dividem no caminho.
    line([[m + 0.1, z0 - 2.4], [m - 0.12, z0 - 3.7], [m + 0.16, z0 - 5.1], [m - 0.05, z0 - 6.6]], (k) => 0.05 * (1 - 0.3 * k));
    line([[m - 0.1, z0 - 3.6], [m - 0.6, z0 - 4.1], [m - 0.85, z0 - 4.9]], (k) => 0.042 * (1 - 0.3 * k));
    line([[m + 0.12, z0 - 4.9], [m + 0.6, z0 - 5.4], [m + 0.9, z0 - 6.3]], (k) => 0.042 * (1 - 0.3 * k));
  }
  flat("Cripta da tonsila", walls, "#dd8f92", { grain: 9, pebble: [0.02, 0.4, 0.16] });
  flat("Cripta da tonsila", slits, "#4a1f2b", { soft: 0.2 });
  // Folículos dos dois lados de cada cripta.
  const balls: { at: P2; r: number }[] = [{ at: [0, 0.02], r: 0.36 }];
  for (const m of mouths) for (const [dy, d] of [[-0.62, 0.62], [0.62, 0.62], [-0.68, 1.45], [0.85, 2.05], [0.62, 2.95], [-1.1, 2.3], [-0.4, 3.35], [-1.75, 1.0], [1.72, 1.25], [0.55, 4.1], [-1.4, 4.4], [-0.3, 5.3], [0.35, 6.4], [1.55, 5.3], [-0.85, 6.2], [-1.75, 5.4], [1.3, 7.3], [-0.5, 7.4], [1.75, 3.1], [0.4, 8.4], [-1.5, 8.3]] as P2[]) {
    const at: P2 = [m + dy, top(m + dy) - d - 0.02], r = 0.29 + 0.07 * rnd();
    if (balls.every((q) => Math.hypot(q.at[0] - at[0], q.at[1] - at[1]) > q.r + r + 0.06)) balls.push({ at, r });
  }
  follicles(b, balls, "Folículo da tonsila");
  vessels(kit, [[-0.75, -1.35], [2.35, -0.55], [-1.6, -0.45], [0.35, -2.4], [3.4, -1.9]].map((at, i) => ({ at: at as P2, r: 0.05 + 0.015 * (i % 3), vein: i % 2 > 0 })), 0.02);
  swarm(b, (p) => (Math.hypot(p[0], p[1] - 0.04) < 0.36 * 0.62 ? "#b79fdc" : "#7153b2"));
  kit.mark("Centro germinativo", 0.014, -0.06, -0.06);
  kit.mark("Folículo da tonsila", 0.012, -0.29, 0.06);
  kit.mark("Cripta da tonsila", 0.016, mouths[1] - 0.02, top(mouths[1]) - 0.75);
  kit.mark("Tecido da tonsila", 0.0, -0.55, -0.6);
  kit.mark("Artéria", 0.03, -0.75, -1.35);
  beyond(kit, b.low, { span: 7, lid: b.lid });
  return b.done(-0.55);
}

/** Linfa: um líquido claro, sem hemácias, com linfócitos soltos. Unidade: 10 µm. */
export function linfa() {
  const kit = new Kit(587), rnd = kit.rnd;
  kit.unit = 1e-5;
  kit.haze = 19;
  kit.back = "#2a2614";
  const coat = kit.matter("#d5c8ee", { alpha: 0.62, soft: 1, rough: 0.3, gloss: 0.4, grain: 4, bump: 0.25, tone: 0.1 }), core = kit.matter("#6c4bab", { grain: 9, tone: 0.32, bump: 0.35, soft: 0.6 }), R = 0.46;
  // O linfócito da chegada, aberto para mostrar o núcleo.
  kit.add("Linfócito", surface(12, 34, (u, v) => { const a = u * Math.PI * 0.5, t = v * Math.PI * 2, q = R * (1 + 0.03 * Math.sin(t * 3 + u * 5)); return [-Math.sin(a) * q - 0.0, Math.cos(t) * Math.cos(a) * q + 0.02, Math.sin(t) * Math.cos(a) * q - 0.03]; }), kit.matter("#cbbbe6", { both: true, soft: 0.8, grain: 4, bump: 0.2 }));
  kit.add("Linfócito", sheet(round([0.02, -0.03], R, 34, 0.02, 2), -0.004), kit.matter("#d9ccef", { both: true, soft: 0.7, grain: 6, tone: 0.12 }));
  kit.add("Núcleo da célula", blob([0.24, 0.36, 0.35], 0.05, 3, 32, 22), core).position.set(-0.225, 0.0, 0.0);
  const cells = Array.from({ length: 34 }, () => ({ p: [-1.2 - rnd() * 8, kit.between(-11, 11), kit.between(-7.5, 6)] as P3, w: rnd() * 6, s: 0.85 + rnd() * 0.35 })), wrap = 24, seat = cells.map((c): Item => ({ p: c.p, s: c.s }));
  const skins = kit.many("Linfócito", blob([R, R, R], 0.05, 7, 20, 14), coat, seat), hearts = kit.many("Núcleo da célula", blob([R * 0.76, R * 0.74, R * 0.72], 0.07, 5, 14, 10), core, seat);
  skins.renderOrder = 3;
  const mat = new T.Matrix4(), q = new T.Quaternion(), pos = new T.Vector3(), one = new T.Vector3(), axis = new T.Vector3();
  kit.ticks.push((t) => {
    cells.forEach((c, i) => {
      pos.set(c.p[0], ((((c.p[1] + t * 0.42 + wrap / 2) % wrap) + wrap) % wrap) - wrap / 2, c.p[2] + 0.15 * Math.sin(t * 0.5 + c.w));
      q.setFromAxisAngle(axis.set(Math.sin(c.w), Math.cos(c.w), 0.5).normalize(), t * 0.2 + c.w);
      mat.compose(pos, q, one.setScalar(c.s));
      skins.setMatrixAt(i, mat);
      hearts.setMatrixAt(i, mat);
    });
    skins.instanceMatrix.needsUpdate = true;
    hearts.instanceMatrix.needsUpdate = true;
  });
  const bits = Array.from({ length: 620 }, (): Item => ({ p: [-rnd() * 10 + 0.9, kit.between(-13, 13), kit.between(-9, 8)] })), specks = kit.many("Proteína dissolvida", new T.SphereGeometry(0.035, 6, 5), kit.matter("#f3e3a6", { glow: 0.35, soft: 0.8 }), bits);
  kit.ticks.push((t) => { bits.forEach((b, i) => specks.setMatrixAt(i, mat.makeTranslation(b.p[0], ((((b.p[1] + t * 0.42 + 13) % 26) + 26) % 26) - 13, b.p[2] + 0.1 * Math.sin(t * 0.7 + i)))); specks.instanceMatrix.needsUpdate = true; });
  // Ao fundo, a parede fina do vaso: células achatadas que se encaixam.
  kit.add("Endotélio", surface(1, 40, (u, v) => { const y = mix(-18, 18, v); return [mix(-26, 10, u), y, -9.4 + 0.012 * y * y + 0.12 * Math.sin(y * 1.1)]; }), kit.matter("#dcc79a", { both: true, soft: 0.6, grain: 1.2, tone: 0.12, bump: 0.15, pebble: [2.4, 0.5, 0.3] }));
  kit.mark("Linfócito", 0.02, 0.36, -0.3);
  kit.mark("Núcleo da célula", 0.03, -0.05, 0.12);
  kit.mark("Linfa", 0.2, -1.6, 1.5);
  kit.follow("Proteína dissolvida", specks, 0.3, 1.9, -1.4);
  kit.mark("Endotélio", -1.5, 1.5, -9.3);
  return kit;
}
