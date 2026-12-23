import * as T from "three";
import { opening, squeeze } from "./deepMuscle";
import { retreat } from "./deepFibre";
import { Kit, blob, circle, curve, cutTube, honeycomb, mix, packed, redCell, slab, smooth, strand, surface, tube, vary, type Item, type P2, type P3 } from "./deepKit";

/** Tecido: a parede do coração, com gordura e vasos por fora e músculo em camadas. Unidade: 1 mm. */
export function miocardio() {
  const kit = new Kit(151), rnd = kit.rnd;
  kit.unit = 1e-3;
  kit.haze = 11;
  kit.back = "#1a0b0c";
  const W = 9, low = -8, top = (x: number, y: number) => 0.55 + 0.12 * Math.sin(y * 0.6 + 0.8) + 0.05 * Math.sin(x * 0.8 + y);
  // As camadas de músculo giram do lado de fora para o de dentro: é isso que torce o coração ao bater.
  const meat = (a: number, dark: number) => kit.matter(new T.Color("#a13d37").multiplyScalar(dark), { grain: 6, tone: 0.14, bump: 0.14, rough: 0.72, soft: 0.32, lines: [a ? "y" : "x", 0.05, 0.42], dots: a ? undefined : [0.021, 0.4] });
  const sheets: [number, number, number][] = [[1.2, -1.3, 0], [-1.3, -3.4, 1], [-3.4, -5.6, 0], [-5.6, low, 1]];
  const lid = new T.Group();
  kit.root.add(lid);
  sheets.forEach(([z1, z0, turn], i) => {
    const f = (x0: number, x1: number, parent?: T.Object3D) => kit.add("Músculo do coração", slab((u, v, w) => { const x = mix(x0, x1, u), y = mix(-W, W, v), g = 0.1 * Math.sin(y * 1.1 + i); return [x, y, mix(z0 + g, i ? z1 + 0.1 * Math.sin(y * 1.1 + i - 1) : top(x, y), w)]; }, 12, 60, 1), meat(turn, 1 - i * 0.07), parent);
    f(-10, -0.012);
    f(-0.011, 11, lid);
  });
  // Planos de clivagem: o músculo é feito de lâminas finas, com colágeno entre elas.
  const cleft: { g: T.BufferGeometry }[] = [];
  for (let i = 0; i < 150; i++) { const y = kit.between(-6, 5), z = kit.between(-7.4, 0.2), l = 0.5 + rnd() * 1.3; if (Math.hypot(y + l / 2, z) < 0.5 + l / 2) continue; cleft.push({ g: tube(curve([[-0.008, y, z], [-0.006, y + l * 0.5, z + 0.05 * Math.sin(i)], [-0.008, y + l, z + 0.12 * Math.sin(i * 2)]], 10), (k) => 0.0075 * Math.sin(0.15 + k * 2.85), 5) }); }
  kit.joined("Perimísio", cleft, kit.matter("#d9a596", { soft: 0.5, rough: 0.7 }));
  // Fibras do tamanho certo perto da chegada, ramificadas, cada uma com seu capilar.
  const seeds = honeycomb(0.62, 0.5, 0.0205, 0.3, rnd).filter(([y, z]) => Math.hypot(y / 0.6, z / 0.46) < 0.78 + rnd() * 0.24), near = seeds.reduce((a, b) => (Math.hypot(...b) < Math.hypot(...a) ? b : a)), fibre: { g: T.BufferGeometry; c: T.Color }[] = [], pipes: Item[] = [];
  near[0] = 0;
  near[1] = 0;
  packed(seeds, 0.013, { n: 9, gap: 0.0011, soft: 1 }).forEach((o, i) => {
    const d = Math.hypot(...o.at);
    fibre.push({ g: strand(o, -0.5, d < 0.004 ? 0 : kit.between(-0.022, 0.012), { dome: 0.06, steps: 2 }), c: vary("#ffffff", 0.3, rnd) });
    if (i % 2) pipes.push({ p: [-0.02, o.at[0] + o.r[1] + 0.001, o.at[1] + 0.004], s: [0.06, 0.0034, 0.0034] });
  });
  kit.joined("Cardiomiócito", fibre, kit.matter("#b0463d", { grain: 60, tone: 0.12, bump: 0.2, rough: 0.44, soft: 0.45, bands: [0.0021, 0, 0.3], dots: [0.0013, 0.35] }));
  kit.many("Capilar", new T.CylinderGeometry(1, 1, 1, 7).rotateZ(Math.PI / 2), kit.matter("#e03a34", { gloss: 0.4, soft: 0.5 }), pipes);
  // Por fora: gordura amarela, a artéria e a veia do coração, e o epicárdio brilhante por cima.
  const fatAt = (y: number) => 0.75 * Math.exp(-(((y - 3.1) / 1.6) ** 2)), pad = (x0: number, x1: number, parent?: T.Object3D) => kit.add("Gordura do coração", slab((u, v, w) => { const x = mix(x0, x1, u), y = mix(0.3, 6, v), h = fatAt(y); return [x, y, top(x, y) - 0.02 + w * (h + 0.05 * Math.sin(x * 3 + y * 4) * h)]; }, 30, 40, 1), kit.matter("#efc65f", { pebble: [0.13, 0.9, 0.3], soft: 0.5, gloss: 0.4, tone: 0.08, grain: 3 }), parent);
  pad(-10, 0.02);
  pad(0, 11, lid);
  const pipe = (y: number, r: number, color: string, name: string) => {
    const at = (x: number): P3 => [x, y + 0.2 * Math.sin(x * 0.5), top(x, y) + fatAt(y) * 0.9 + r * 0.3], { wall, blood } = cutTube([...Array.from({ length: 26 }, (_, i) => at(-10 + (i * 9.9) / 25)), at(0.12)], r, 18), m = { gloss: 0.6, soft: 0.45, rough: 0.3 };
    kit.joined(name, [{ g: wall }, { g: blood, c: "#7c1a22" }], kit.matter(color, m));
    kit.add(name, tube(Array.from({ length: 26 }, (_, i) => at((i * 11) / 25)), r, 18), kit.matter(color, m), lid);
    kit.joined(name, [-7, -4.4, -2].map((x, i) => { const p = at(x); return { g: tube(curve([p, [x + 0.4, y - 1.1, top(x + 0.4, y - 1.1) + 0.15], [x + 0.9, y - 2.4 - i * 0.3, top(x + 0.9, y - 2.4) - 0.02], [x + 1.1, y - 3.4, top(x, y) - 0.5]], 22), (k) => r * (0.45 - 0.25 * k), 9) }; }), kit.matter(color, m));
  };
  pipe(3.0, 0.42, "#d33f37", "Artéria coronária");
  pipe(4.3, 0.5, "#54407c", "Veia do coração");
  const film = (x0: number, x1: number, parent?: T.Object3D) => { kit.add("Epicárdio", surface(24, 90, (u, v) => { const x = mix(x0, x1, u), y = mix(-W, W, v), h = Math.max(y > 0.3 && y < 6 ? fatAt(y) : 0, 0.98 * smooth(1 - Math.abs(y - 3.0) / 0.75), 1.05 * smooth(1 - Math.abs(y - 4.3) / 0.85)); return [x, y, top(x, y) + h + 0.05]; }), kit.matter("#f6d6cc", { alpha: 0.24, soft: 1, gloss: 0.9, rough: 0.12, both: true, tone: 0.05 }), parent).renderOrder = 4; };
  film(-10, -0.25);
  film(-0.25, 11, lid);
  retreat(kit, lid);
  // O bloco todo aperta de leve a cada batida.
  kit.ticks.push((t) => { const b = Math.max(0, Math.sin(t * 7.2)) ** 3; kit.root.scale.set(1, 1 - 0.006 * b, 1 + 0.008 * b); });
  kit.mark("Cardiomiócito", 0.002, 0.012, 0.008);
  kit.mark("Músculo do coração", 0, -1.4, -0.6);
  kit.mark("Artéria coronária", 0.15, 3.1, top(0, 3) + 0.95);
  kit.mark("Veia do coração", 0.15, 4.3, top(0, 4.3) + 0.8);
  kit.mark("Gordura do coração", 0.02, 1.9, top(0, 1.9) + 0.2);
  kit.mark("Epicárdio", -0.25, -1.4, top(0, -1.4) + 0.05);
  return kit;
}

/** Célula: cardiomiócitos ramificados que batem juntos. Unidade: 10 µm. */
export function cardiomiocito() {
  const kit = new Kit(157), rnd = kit.rnd;
  kit.unit = 1e-5;
  kit.haze = 21;
  kit.back = "#1b0a0b";
  const all = new T.Group();
  kit.root.add(all);
  const flesh = kit.matter("#bb4d43", { grain: 7, tone: 0.1, bump: 0.18, rough: 0.42, soft: 0.5, gloss: 0.15, bands: [0.21, 0, 0.5], dots: [0.11, 0.4] });
  // Cada fio é uma fila de células; braços ligam um fio ao outro.
  const lanes: { y: number; z: number; r: number; end: number }[] = [{ y: 0, z: 0, r: 0.95, end: 0 }];
  for (const [y, z] of honeycomb(11, 9, 2.35, 0.2, rnd)) if (Math.hypot(y, z + 0.2) > 1.9 && z < 2.6) lanes.push({ y, z: z - 0.2, r: kit.between(0.78, 1.0), end: z > 0.9 ? kit.between(-5, -2.6) : kit.between(-2.6, 0.8) });
  const rods: { g: T.BufferGeometry; c: T.Color }[] = [], discs: { g: T.BufferGeometry }[] = [], cores: Item[] = [], grains: Item[] = [], sway = 0.22;
  const at = (l: { y: number; z: number }, i: number, x: number): P3 => [x, l.y + sway * (Math.sin(x * 0.42 + i) - Math.sin(i)), l.z + sway * (Math.cos(x * 0.36 + i * 1.7) - Math.cos(i * 1.7))];
  lanes.forEach((l, i) => {
    const c = vary("#ffffff", 0.2, rnd), o = circle(l.r, i < 9 ? 26 : 14), g = strand({ at: [0, 0], r: o.r.map((r, k) => r * (1 + 0.07 * Math.sin(k * 0.9 + i))) }, -26, l.end, { dome: 0.05, steps: 30 }), p = g.attributes.position;
    for (let q = 0; q < p.count; q++) { const s = at(l, i, p.getX(q)); p.setXYZ(q, p.getX(q), p.getY(q) + s[1], p.getZ(q) + s[2]); }
    g.computeVertexNormals();
    rods.push({ g, c });
    // Discos intercalares: a costura em degraus onde uma célula termina e a outra começa.
    for (let x = l.end - 3.2 - rnd() * 4; x > -24; x -= 8.5 + rnd() * 1.5) discs.push({ g: surface(3, 40, (u, v) => { const a = v * Math.PI * 2, s = at(l, i, x), step = (Math.floor(((v * 5) % 1) * 2) ? 0.16 : -0.16) + 0.05 * Math.sin(a * 13), r = l.r * 1.06 * (0.985 + 0.02 * Math.sin(a * 8)); return [x + step + (u - 0.5) * 0.13, s[1] + Math.cos(a) * r, s[2] + Math.sin(a) * r]; }) });
    for (let x = l.end - 6.6 - rnd() * 2; x > -24; x -= 9) { const s = at(l, i, x); cores.push({ p: [s[0], s[1], s[2] + l.r * 0.72], s: [0.62, 0.36, 0.3] }); }
    if (i < 14) for (let q = 0; q < 26; q++) { const a = rnd() * 6.283, r = l.r * Math.sqrt(rnd()) * 0.86, s = at(l, i, l.end); grains.push({ p: [l.end - 0.03 + rnd() * 0.05, s[1] + Math.cos(a) * r, s[2] + Math.sin(a) * r], s: [0.05, 0.055, 0.055], c: vary("#ffffff", 0.2, rnd) }); }
  });
  for (let i = 0; i < 26; i++) {
    const a = lanes[1 + Math.floor(rnd() * (lanes.length - 1))], b = lanes.find((q) => q !== a && Math.hypot(q.y - a.y, q.z - a.z) < 2.9), x = kit.between(-20, Math.min(a.end, b?.end ?? 0) - 3);
    if (!b) continue;
    const pa = at(a, lanes.indexOf(a), x), pb = at(b, lanes.indexOf(b), x + 3.2);
    rods.push({ g: tube(curve([[pa[0] - 1.2, pa[1], pa[2]], [x + 0.8, mix(pa[1], pb[1], 0.25), mix(pa[2], pb[2], 0.25)], [x + 2.4, mix(pa[1], pb[1], 0.78), mix(pa[2], pb[2], 0.78)], [pb[0] + 1.4, pb[1], pb[2]]], 22), 0.6, 12), c: vary("#ffffff", 0.18, rnd) });
  }
  kit.joined("Cardiomiócito", rods, flesh, all);
  kit.joined("Disco intercalar", discs, kit.matter("#5d1d3c", { both: true, soft: 0.5, gloss: 0.3 }), all);
  kit.many("Núcleo da célula", new T.SphereGeometry(1, 18, 12), kit.matter("#6a4aa6", { grain: 5, tone: 0.3, bump: 0.3, soft: 0.6 }), cores, all);
  // Mitocôndrias por toda a célula: o coração nunca descansa.
  kit.many("Mitocôndria", new T.SphereGeometry(1, 9, 7), kit.matter("#ef9f45", { soft: 0.6, grain: 9 }), grains, all);
  const drops: Item[] = [];
  for (let k = 0; k < 170; k++) { const a = rnd() * 6.283, x = -0.3 - rnd() * 3, r = 0.965, s = at(lanes[0], 0, x); drops.push({ p: [x, s[1] + Math.cos(a) * r, s[2] + Math.sin(a) * r], s: [0.17, 0.045, 0.045], c: vary("#ffffff", 0.2, rnd) }); }
  kit.many("Mitocôndria", new T.SphereGeometry(1, 9, 7), kit.matter("#ef9f45", { soft: 0.6, grain: 9 }), drops, all);
  for (const [y, z, k] of [[1.5, 1.35, 0], [-1.75, 1.0, 1], [-0.2, -2.2, 2], [4.6, 1.2, 3]]) {
    const lane = curve([[-26, y, z - 0.6], [-14, y + 0.3, z], [-6, y - 0.2, z - 0.1], [1, y + 0.15, z + 0.1], [9, y, z + 0.4]], 70);
    kit.add("Capilar", tube(lane, 0.42, 14, { cap: 0 }), kit.matter("#f0a49a", { alpha: 0.36, soft: 1, both: true, gloss: 0.4 })).renderOrder = 3;
    kit.stream("Hemácia", redCell(0.36, 14, 7), kit.matter("#cb2530", { soft: 0.5, gloss: 0.35 }), lane, 22, 0.03 + k * 0.004, { spread: 0.03 });
  }
  kit.ticks.push((t) => { const s = squeeze(t * 4.6); all.scale.set(1 - 0.05 * s, 1 + 0.02 * s, 1 + 0.02 * s); });
  kit.pin("Cardiomiócito", all, 0.02, 0.35, 0.3);
  kit.pin("Mitocôndria", all, drops[4].p[0], drops[4].p[1], drops[4].p[2]);
  kit.mark("Capilar", 1.2, 1.65, 1.5);
  kit.pin("Núcleo da célula", all, cores[0].p[0], cores[0].p[1], cores[0].p[2] + 0.2);
  return kit;
}

/** Tecido: músculo liso em camadas cruzadas. Unidade: 1 mm. */
export function liso(tone = "#c06a62") {
  const kit = new Kit(163), rnd = kit.rnd;
  kit.unit = 1e-3;
  kit.haze = 10;
  kit.back = "#1a0e10";
  const W = 9, bundle: { g: T.BufferGeometry; c: T.Color }[] = [], lidB: typeof bundle = [], sheet: { g: T.BufferGeometry }[] = [], step = 0.62;
  const seeds = honeycomb(W, 7, step, 0.35, rnd).map(([y, z]) => [y, z - 2.6] as P2).filter(([, z]) => z < 0.62), shapes = packed(seeds, step * 0.75, { n: 16, gap: 0.035, soft: 2 });
  shapes.forEach((o, i) => {
    const [y, z] = o.at, deep = z < -1.6, c = vary("#ffffff", 0.24, rnd);
    if (!deep) { bundle.push({ g: strand(o, -11, kit.between(-0.1, 0) - (Math.hypot(y, z) < 0.5 ? 0.02 : 0), { dome: 0.06, steps: 9, sway: 0.09, seed: i }), c }); lidB.push({ g: strand(o, -0.1, 12, { dome: 0, steps: 8, sway: 0.09, seed: i }), c }); }
    if (!deep && Math.hypot(y, z) < 3) sheet.push({ g: tube(o.r.map((r, k): P3 => { const a = (k / o.r.length) * Math.PI * 2; return [-0.02, y + Math.cos(a) * (r + 0.012), z + Math.sin(a) * (r + 0.012)]; }), 0.012, 5, { closed: true }) });
  });
  const m = { grain: 7, tone: 0.12, bump: 0.3, rough: 0.4, soft: 0.5, gloss: 0.25, lines: ["x", 0.03, 0.26] as ["x", number, number], dots: [0.0075, 0.4] as [number, number] };
  kit.joined("Feixe de músculo liso", bundle, kit.matter(tone, m));
  const lid = new T.Group();
  kit.root.add(lid);
  kit.joined("Feixe de músculo liso", lidB, kit.matter(tone, { ...m, both: true }), lid);
  // Camada de baixo com as fibras cruzadas.
  kit.joined("Feixe de músculo liso", Array.from({ length: 26 }, (_, i) => ({ g: slab((u, v, w) => [Math.min(0, i * 0.4 - 9.8 + u * 0.36), mix(-W, W, v), mix(-8, -1.9 + 0.1 * Math.sin(v * 9 + i) + 0.09 * Math.sin(u * Math.PI), w)], 5, 30, 1), c: vary("#e9cfca", 0.16, rnd) })).filter((_, i) => i < 25), kit.matter(tone, { grain: 7, tone: 0.12, bump: 0.3, rough: 0.4, soft: 0.5, gloss: 0.25, lines: ["y", 0.03, 0.26] }));
  kit.joined("Colágeno entre os feixes", sheet, kit.matter("#f3d8cc", { soft: 0.6 }));
  const fibre: { g: T.BufferGeometry; c: T.Color }[] = [], cells = honeycomb(0.32, 0.26, 0.0078, 0.4, rnd), mid = cells.reduce((a, b) => (Math.hypot(...b) < Math.hypot(...a) ? b : a));
  mid[0] = 0;
  mid[1] = 0;
  packed(cells, 0.005, { n: 7, gap: 0.0004, soft: 1 }).forEach((o) => fibre.push({ g: strand(o, -0.3, Math.hypot(...o.at) < 0.002 ? 0 : kit.between(-0.02, 0.006), { dome: 0.5 }), c: vary("#ffffff", 0.32, rnd) }));
  kit.joined("Célula de músculo liso", fibre, kit.matter("#cd756c", { soft: 0.5, grain: 90, tone: 0.1, rough: 0.42 }));
  opening(kit, lid, 12);
  for (const [y, z, c] of [[0.36, 0.3, "#d43a34"], [0.5, 0.22, "#5d3a78"]] as [number, number, string][]) { const { wall, blood } = cutTube(curve([[-11, y, z], [-3, y + 0.05, z], [0.18, y, z]], 20), 0.055, 12); kit.joined("Vaso", [{ g: wall }, { g: blood, c: "#6d1a22" }], kit.matter(c, { gloss: 0.5, soft: 0.4 })); }
  kit.mark("Célula de músculo liso", 0, 0.03, 0.02);
  kit.mark("Feixe de músculo liso", 0, -0.75, 0);
  kit.mark("Vaso", 0.2, 0.36, 0.33);
  return kit;
}

/** Célula: fusos de músculo liso, que apertam torcendo. Unidade: 10 µm. */
export function celulaLisa() {
  const kit = new Kit(167), rnd = kit.rnd;
  kit.unit = 1e-5;
  kit.haze = 17;
  kit.back = "#1b0e11";
  const L = 6.4, spindle = (r: number, seg: number, n: number) => tube(Array.from({ length: n }, (_, k): P3 => [mix(-L, L, k / (n - 1)), 0.05 * Math.sin(k * 0.8), 0]), (k) => r * Math.sin(Math.PI * Math.min(0.985, Math.max(0.015, k))) ** 0.75, seg), coat = kit.matter("#d27b72", { grain: 2.4, tone: 0.08, bump: 0.2, rough: 0.36, soft: 0.6, gloss: 0.35, lines: ["x", 0.16, 0.2] });
  const own = new T.Group();
  kit.root.add(own);
  own.position.set(0, 0, -0.42);
  // A célula da frente é transparente: dá para ver a rede que puxa e o núcleo no meio.
  const skin = kit.add("Célula de músculo liso", spindle(0.46, 26, 70), kit.matter("#e39a90", { alpha: 0.42, soft: 1, gloss: 0.5, rough: 0.28, grain: 2.4 }), own);
  skin.renderOrder = 3;
  kit.add("Núcleo da célula", blob([0.95, 0.2, 0.2], 0.05, 2), kit.matter("#6a4aa6", { grain: 5, tone: 0.3, bump: 0.3, soft: 0.6 }), own).position.set(-1.7, 0, 0);
  const bodies: Item[] = [], ropes: { g: T.BufferGeometry; c: string }[] = [], rad = (x: number) => 0.44 * Math.sin(Math.PI * (x + L) / (2 * L)) ** 0.75;
  for (let x = -5.6; x < 5.7; x += 0.55) for (let k = 0; k < 7; k++) {
    const a = k * 0.9 + x * 0.9, r = rad(x), b = a + 1.1, r2 = rad(x + 1.05);
    bodies.push({ p: [x, Math.cos(a) * r, Math.sin(a) * r], s: [0.075, 0.038, 0.038] });
    if (x < 4.6) ropes.push({ g: tube([[x, Math.cos(a) * r * 0.98, Math.sin(a) * r * 0.98], [x + 0.52, Math.cos((a + b) / 2) * r * 0.7, Math.sin((a + b) / 2) * r * 0.7], [x + 1.05, Math.cos(b) * r2 * 0.98, Math.sin(b) * r2 * 0.98]], 0.014, 5), c: k % 3 ? "#ef9a4b" : "#8f63c9" });
  }
  kit.many("Corpo denso", new T.SphereGeometry(1, 10, 8), kit.matter("#59306a", { soft: 0.5 }), bodies, own);
  kit.joined("Actina e miosina", ropes, kit.matter("#ffffff", { soft: 0.6 }), own);
  const pack: Item[] = [];
  for (const [y, z] of honeycomb(8, 7, 0.86, 0.12, rnd)) for (let k = -2; k <= 1; k++) { const x = k * 8.6 + ((Math.round(y / 0.43) % 3) * 2.9) + rnd(), zz = z - 2.4; if (Math.hypot(y, zz + 0.42) < 0.8 || (zz > 0.1 && Math.abs(y) < 1.6) || zz > 1.6) continue; pack.push({ p: [x, y, zz], c: vary("#ffffff", 0.22, rnd) }); }
  const rest = kit.many("Célula de músculo liso", spindle(0.47, 10, 18), coat, pack);
  // O aperto: a célula encurta e engorda.
  kit.ticks.push((t) => { const s = squeeze(t * 0.8); own.scale.set(1 - 0.22 * s, 1 + 0.13 * s, 1 + 0.13 * s); own.rotation.x = s * 0.5; rest.scale.set(1 - 0.03 * s, 1, 1); });
  kit.joined("Junção comunicante", [[-0.9, 0.55], [1.6, 0.6], [2.9, -0.55]].map(([x, y]) => ({ g: blob([0.22, 0.09, 0.16], 0.05, 3, 12, 8).translate(x, y, -0.6) })), kit.matter("#f2d36b", { soft: 0.6 }));
  kit.pin("Célula de músculo liso", own, 3.6, 0, 0);
  kit.pin("Núcleo da célula", own, -1.7, 0.1, -0.25);
  kit.pin("Corpo denso", own, bodies[73].p[0], bodies[73].p[1], bodies[73].p[2] - 0.42);
  kit.pin("Actina e miosina", own, 0.05, 0.05, 0);
  return kit;
}
