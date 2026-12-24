import * as T from "three";
import { retreat } from "./deepFibre";
import { loose } from "./deepMuscle";
import { join, Kit, blob, circle, curve, cutTube, honeycomb, matrixOf, mix, redCell, slab, smooth, strand, surface, tube, vary, type Item, type P2, type P3 } from "./deepKit";

/** Impulso que corre: 0 a 1 ao longo do caminho, com um respiro entre um e outro. */
const spike = (t: number, period = 2.4) => (t % period) / (period * 0.62);

/** Tecido: o nervo por dentro, com seus fascículos. Uma unidade é o raio do nervo. `bare` é o nervo do olfato, de fios sem mielina. */
export function nervo(radius = 1.5e-3, bare = false) {
  const kit = new Kit(107), rnd = kit.rnd;
  kit.unit = radius;
  kit.haze = 9;
  kit.back = "#15130c";
  const cell = (bare ? 3.4e-6 : 11e-6) / radius, bundle = bare ? "Feixe de fios do olfato" : "Fascículo do nervo", wrap = bare ? "Tecido conjuntivo" : "Perineuro", outside = bare ? "Dura-máter e aracnoide" : "Epineuro", coat = { grain: 5, tone: 0.1, bump: 0.25, rough: 0.4, soft: 0.6, gloss: 0.25 };
  // Fascículos: cada um embrulhado no seu perineuro. O maior passa pelo centro.
  const seeds: P2[] = [[0, -0.02], [0.52, 0.2], [0.16, 0.56], [-0.42, 0.42], [-0.58, -0.12], [-0.24, -0.58], [0.34, -0.5], [0.7, -0.24]], sizes = [0.3, 0.21, 0.2, 0.25, 0.2, 0.22, 0.24, 0.13], rows = seeds.map((at, i) => ({ at, r: circle(sizes[i], 26).r.map((r, k) => r * (1 + 0.05 * Math.sin(k * 0.7 + i))) }));
  const ends = [-2.6 * cell, -0.35, -0.8, -0.5, -1.0, -0.65, -0.25, -0.75], meat = kit.matter("#efd98d", { grain: 6, tone: 0.08, bump: 0.2, rough: 0.45, soft: 0.6, lines: ["x", 0.02, 0.24], dots: [Math.max(cell * 1.15, 0.006), 0.62] });
  rows.forEach((o, i) => {
    kit.add(bundle, strand(o, -14, ends[i], { dome: 0.03, steps: 1 }), meat);
    kit.add(wrap, loose(o, 0.012, -14, ends[i] - 0.12 - 0.05 * i, 0.012), kit.matter("#e9a77e", { ...coat, both: true, lines: ["o", 0.02, 0.2] }));
    kit.add(wrap, surface(1, 52, (u, v) => { const k = v * 26, a = v * Math.PI * 2, r = mix(o.r[Math.floor(k) % 26], o.r[Math.ceil(k) % 26], k % 1) + 0.013 * u; return [ends[i] + 0.004, o.at[0] + Math.cos(a) * r, o.at[1] + Math.sin(a) * r]; }), kit.matter("#d98c62", { soft: 0.5, both: true }));
  });
  // Epineuro: a capa de fora, com gordura e vasos entre os fascículos.
  const skin = kit.matter("#ead4b4", { ...coat, lines: ["x", 0.03, 0.22] });
  kit.joined(outside, [{ g: slab((u, v, w) => { const a = v * Math.PI * 2, r = mix(0.94, 1, w); return [mix(-14, -1.7 + 0.1 * Math.sin(a * 5), u), Math.sin(a) * r, Math.cos(a) * r]; }, 4, 60, 1) }], skin);
  kit.add(outside, slab((u, v, w) => { const a = v * Math.PI * 2, r = 0.95 * w; return [mix(-14, -1.35 - 0.06 * Math.cos(a * 4), u), Math.sin(a) * r, Math.cos(a) * r]; }, 1, 60, 1), kit.matter("#efd9b2", { ...coat, grain: 9, pebble: [0.07, 0.5, 0.2] }));
  for (const [y, z, r, c] of [[0.42, -0.1, 0.055, "#d43a34"], [0.4, -0.23, 0.07, "#5d3a78"], [-0.28, 0.1, 0.035, "#d43a34"], [-0.12, 0.36, 0.045, "#5d3a78"]] as [number, number, number, string][]) {
    const { wall, blood } = cutTube(curve([[-14, y, z], [-3, y + 0.02, z], [-0.9 - r * 4, y, z]], 20), r, 14);
    kit.joined("Vasos do nervo", [{ g: wall }, { g: blood, c: "#6d1a22" }], kit.matter(c, { gloss: 0.5, soft: 0.45 }));
  }
  const lid = new T.Group();
  kit.root.add(lid);
  kit.add(outside, slab((u, v, w) => { const a = v * Math.PI * 2, r = w; return [mix(-1.86, 13, u), Math.sin(a) * r * 1.002, Math.cos(a) * r * 1.002]; }, 4, 60, 1), skin, lid);
  retreat(kit, lid);
  // Axônios do tamanho real em volta da chegada; o do meio foi puxado para a frente.
  const span = 34 * cell, rods: { g: T.BufferGeometry; c?: T.Color | string }[] = [], cores: typeof rods = [];
  for (const [y, z] of honeycomb(span, span, cell * 1.08, 0.3, rnd)) {
    const d = Math.hypot(y, z);
    if (d > span || (z > -cell * 0.9 && Math.abs(y) < cell * 1.3 && d < cell * 5)) continue;
    const r = cell * kit.between(0.26, 0.5), x = kit.between(-2, 2) * cell, near = d < cell * 12;
    rods.push({ g: strand(circle(r, near ? 12 : 6, [y, z]), -cell * 30, x, { dome: 0.1 }), c: vary("#ffffff", 0.1, rnd) });
    cores.push({ g: strand(circle(r * 0.62, near ? 10 : 5, [y, z]), x, x + r * 0.3, { dome: 0.1 }), c: vary("#ffffff", 0.2, rnd) });
  }
  const own = 0.47 * cell, along = (a: number, b: number) => tube(Array.from({ length: 24 }, (_, i): P3 => [mix(a, b, i / 23), 0, -own * 0.62]), (f) => own * (0.62 + 0.38 * smooth((Math.min(f, 1 - f) * Math.abs(b - a)) / (cell * 0.4))), 24, { cap: 0.3 });
  if (bare) {
    // Fios sem mielina: feixinhos lisos, sem intervalos.
    rods.push({ g: strand(circle(own, 20, [0, -own]), -cell * 30, cell * 15.5, { dome: 0.2 }) });
    kit.joined("Fio do olfato", rods, kit.matter("#e6b765", { soft: 0.6, grain: 4, tone: 0.08, lines: ["x", 0.02, 0.2] }));
  } else {
    for (const k of [-3, -2, -1, 0]) rods.push({ g: along((k * 8.2 + 0.07) * cell, ((k + 1) * 8.2 - 0.07) * cell) });
    rods.push({ g: along(8.27 * cell, 15 * cell) });
    cores.push({ g: strand(circle(own * 0.62, 18, [0, -own * 0.62]), -cell * 30, cell * 15.5, { dome: 0.2 }) });
    kit.joined("Bainha de mielina", rods, kit.matter("#f7ebbd", { soft: 0.7, gloss: 0.3, tone: 0.03 }));
    kit.joined("Axônio", cores, kit.matter("#cf9a3f", { soft: 0.5, tone: 0.1 }));
  }
  kit.mark(outside, -1.75, 0.5, 0.84);
  kit.mark(wrap, ends[1] - 0.2, 0.52, 0.42);
  kit.mark(bundle, ends[6], 0.34, -0.45);
  kit.mark("Vasos do nervo", -0.9, 0.45, -0.05);
  kit.mark(bare ? "Fio do olfato" : "Axônio", cell * 1.5, cell * 3, -cell * 2);
  return kit;
}

/** Célula: axônios embrulhados em mielina, com o impulso pulando de nó em nó. Unidade: 10 µm. */
export function axonios(central = false) {
  const kit = new Kit(109), rnd = kit.rnd, R = 0.52;
  kit.unit = 1e-5;
  kit.haze = 17;
  kit.back = "#12120e";
  // O axônio da chegada atravessa a cena; o nó fica bem no centro.
  const fat = kit.matter("#f6e8b4", { soft: 0.75, gloss: 0.45, rough: 0.32, grain: 1.4, tone: 0.05, bump: 0.08 }), wire = kit.matter("#d99b35", { soft: 0.6, grain: 5, tone: 0.1 }), glow: { m: T.Mesh; k: number; row: number }[] = [];
  const spark = () => kit.matter("#8fe6ff", { glow: 1.1, alpha: 0.55, soft: 1, tone: 0 });
  const nodeAt = (row: number) => (row === 0 ? 0 : ((row * 7.3) % 9) - 6);
  const lines: { y: number; z: number; r: number; end: number; row: number }[] = [{ y: 0, z: -R * 0.62, r: R, end: 18, row: 0 }];
  for (const [y, z] of honeycomb(9, 8, 1.24, 0.28, rnd)) {
    const zz = z - 4.4, d = Math.hypot(y, zz + R);
    if (zz > 0.8 || d < 1.05 || (zz > -0.9 && Math.abs(y) < 0.8)) continue;
    lines.push({ y, z: zz, r: kit.between(0.26, 0.6), end: kit.between(-1.6, 1.4) + (zz < -2 ? 0 : -1.6), row: lines.length });
  }
  const sheaths: { g: T.BufferGeometry; c: T.Color }[] = [], cores: { g: T.BufferGeometry }[] = [], faces: { g: T.BufferGeometry; c: string }[] = [], cells: Item[] = [], gap = 0.075, step = 9;
  for (const l of lines) {
    const n0 = nodeAt(l.row), c = vary("#ffffff", 0.08, rnd), seg = l.row ? 11 : 30;
    // Cada trecho de mielina é uma célula de Schwann inteira (aqui os trechos estão encurtados).
    for (let k = -3; k <= 2; k++) {
      const a = Math.max(-22, n0 + k * step + gap), b = Math.min(l.end, n0 + (k + 1) * step - gap);
      if (b - a < 0.3) continue;
      const cut = b === l.end;
      sheaths.push({ g: tube(Array.from({ length: l.row ? 9 : 34 }, (_, i): P3 => [mix(a, b, i / (l.row ? 8 : 33)), l.y, l.z]), (f) => { const e = Math.min(f, cut ? 1 : 1 - f) * (b - a); return l.r * (0.62 + 0.38 * smooth(e / 0.42)) * (1 + 0.05 * smooth(1 - Math.abs(e - 0.75) / 0.5)); }, seg, { cap: cut ? 0 : 0.35 }), c });
      if (!central && b - a > 5) { const q = (l.row * 2.4) % 6.283; cells.push({ p: [(a + b) / 2, l.y + Math.cos(q) * l.r * 1.04, l.z + Math.sin(q) * l.r * 1.04], spin: q - Math.PI / 2, s: [0.75, 0.3, 0.16] }); }
    }
    cores.push({ g: strand(circle(l.r * 0.62, l.row ? 14 : 20, [l.y, l.z]), -22, l.end + (l.row ? 0.12 + rnd() * 0.5 : 0), { dome: 0.12 }) });
    if (l.end < 10) for (let i = 0; i < 4; i++) faces.push({ g: surface(1, 18, (u, v) => { const t = v * Math.PI * 2, r = l.r * (0.66 + 0.095 * i + 0.05 * u); return [l.end + 0.004, l.y + Math.cos(t) * r, l.z + Math.sin(t) * r]; }), c: "#c4a45a" });
    if (l.row < 22) for (let k = -2; k <= 1; k++) { const x = n0 + k * step; if (x < l.end) { const m = kit.add("Nó de Ranvier", new T.SphereGeometry(l.r * 0.95, 18, 12), spark()); m.position.set(x, l.y, l.z); m.scale.set(0.42, 1, 1); m.renderOrder = 4; glow.push({ m, k: k + 2, row: l.row }); } }
  }
  kit.joined("Bainha de mielina", sheaths, fat);
  kit.joined("Axônio", cores, wire);
  kit.joined("Bainha de mielina", faces, kit.matter("#ffffff", { both: true, soft: 0.4 }));
  if (cells.length) {
    kit.many("Célula de Schwann", new T.SphereGeometry(1.25, 16, 12), kit.matter("#e2b98a", { alpha: 0.7, soft: 0.9 }), cells).renderOrder = 2;
    kit.many("Núcleo da célula", new T.SphereGeometry(0.8, 14, 10), kit.matter("#6a4aa6", { grain: 5, tone: 0.3, soft: 0.6 }), cells);
    kit.mark("Célula de Schwann", cells[0].p[0], cells[0].p[1], cells[0].p[2]);
  } else {
    // No cérebro quem faz a mielina é o oligodendrócito, que abraça vários axônios ao mesmo tempo.
    const c: P3 = [-3.0, 2.0, 1.5], to = lines.filter((l) => l.row && l.z > -1.6 && Math.abs(l.y - 1.6) < 3.6).slice(0, 7);
    kit.joined("Oligodendrócito", [{ g: blob([0.72, 0.66, 0.6], 0.1, 3).translate(...c) }, ...to.map((l, i) => ({ g: tube(curve([c, [c[0] + (i - 3) * 0.5, mix(c[1], l.y, 0.45), mix(c[2], l.z, 0.35) + 0.45], [Math.min(l.end - 0.5, c[0] + (i - 3) * 1.1), l.y, l.z + l.r * 0.95]], 18), (k) => 0.17 * (1 - 0.45 * k), 8) }))], kit.matter("#7fb7d8", { soft: 0.7, grain: 3, gloss: 0.3 }));
    kit.mark("Oligodendrócito", c[0], c[1], c[2] + 0.6);
  }
  kit.ticks.push((t) => {
    // O sinal só aparece nos nós: por isso ele anda rápido.
    for (const { m, k, row } of glow) {
      const f = spike(t + row * 0.53), on = Math.exp(-(((f * 5 - k) / 0.42) ** 2));
      m.visible = on > 0.03;
      m.scale.set(0.42 + on * 0.25, 1 + on * 0.18, 1 + on * 0.18);
      (m.material as T.MeshPhysicalMaterial).opacity = on * 0.75;
    }
  });
  // Entre os axônios: colágeno fino e um capilar.
  if (!central) kit.joined("Endoneuro", Array.from({ length: 150 }, () => { const y = kit.between(-7, 7), z = kit.between(-6, -0.4), x = kit.between(-14, -2); return { g: tube(curve([[x - 3, y, z], [x, y + kit.between(-0.3, 0.3), z + kit.between(-0.3, 0.3)], [x + 3, y + kit.between(-0.4, 0.4), z + kit.between(-0.4, 0.4)]], 8), 0.03, 4) }; }), kit.matter("#f1dcc6", { soft: 0.6 }));
  const lane = curve([[-22, -3.4, -0.6], [-6, -3.2, -0.4], [2, -3.5, -0.5], [9, -3.3, -0.2]], 50);
  kit.add("Capilar", tube(lane, 0.44, 14, { cap: 0 }), kit.matter("#f0a49a", { alpha: 0.36, soft: 1, both: true, gloss: 0.4 })).renderOrder = 3;
  kit.stream("Hemácia", redCell(0.36, 14, 7), kit.matter("#c5222b", { soft: 0.5, gloss: 0.35 }), lane, 18, 0.03, { spread: 0.03 });
  kit.mark("Bainha de mielina", 3.2, 0.1, 0.12);
  kit.mark("Nó de Ranvier", 0, 0, 0);
  kit.mark("Axônio", lines[3].end + 0.3, lines[3].y, lines[3].z + 0.1);
  kit.mark("Capilar", 5, -3.4, 0.1);
  return kit;
}

/**
 * Fios do olfato: finos, sem mielina, encostados uns nos outros. O sinal corre sem pular, passando por cada pedaço da membrana.
 * `close` é a escala de dentro: um fio só, com os canais e o sódio entrando. Unidade: 100 nm (cada fio tem 2 de largura).
 */
export function fiosFinos(close = false) {
  const kit = new Kit(close ? 151 : 149), rnd = kit.rnd, reach = close ? 13 : 46, sides = close ? 40 : 16;
  kit.unit = 1e-7;
  kit.haze = close ? 24 : 62;
  kit.back = "#15130c";
  const at = (x: number, a: number, r: number): P3 => [x, Math.sin(a) * r, -1 + Math.cos(a) * r];
  const lines: { y: number; z: number; r: number; end: number }[] = [];
  for (const [y, z] of honeycomb(reach, reach * 0.8, 2.12, 0.16, rnd)) {
    const zz = z - reach * 0.8 + 1.6;
    if (zz > 0.2 || Math.hypot(y, zz + 1) < 2.02 || (zz > -1.6 && Math.abs(y) < 2.2)) continue;
    lines.push({ y, z: zz, r: kit.between(0.82, 1.04), end: kit.between(-2, 2) * (close ? 0.8 : 4) - (zz > -3 ? (close ? 2 : 7) : 0) });
  }
  // Feixinhos: grupos de fios separados por um pouco de espaço.
  const far = close ? 30 : 130, wires = lines.map((l) => ({ g: strand(circle(l.r, sides, [l.y, l.z]), -far, l.end, { dome: 0.02 }), c: vary("#ffffff", 0.14, rnd) }));
  kit.joined("Fio do olfato", wires, kit.matter("#e2ad52", { grain: 3, tone: 0.09, bump: 0.12, rough: 0.42, soft: 0.6, gloss: 0.25 }));
  // No corte de cada fio aparecem os trilhos (microtúbulos) por onde a célula manda coisas até a ponta.
  const rails: Item[] = [];
  for (const l of lines) if (Math.hypot(l.y, l.z) < (close ? 12 : 24)) for (let k = 0; k < 7; k++) { const a = k * 2.4, r = l.r * 0.78 * Math.sqrt((k + 0.4) / 7); rails.push({ p: [l.end + 0.02, l.y + Math.cos(a) * r, l.z + Math.sin(a) * r], s: [0.05, 0.12, 0.12] }); }
  kit.many("Microtúbulo", new T.SphereGeometry(1, close ? 12 : 7, close ? 9 : 5), kit.matter("#8fc27c", { soft: 0.6 }), rails);
  const skin = kit.matter("#ebbb63", { grain: 3, tone: 0.07, bump: 0.12, rough: 0.4, soft: 0.65, gloss: 0.3, ...(close ? { pebble: [0.09, 0.5, 0.25] as [number, number, number] } : {}) });
  kit.add("Fio do olfato", tube(Array.from({ length: 90 }, (_, i): P3 => [mix(-far, far, i / 89), 0, -1]), 1, close ? 64 : 24, { cap: 0 }), skin);
  // O sinal: uma onda que corre pela membrana inteira, sem intervalos.
  const long = close ? 2.6 : 9, glow = kit.add("Impulso", surface(24, 40, (u, v) => at(mix(-long, long, u), v * Math.PI * 2, 1.03 + 0.05 * Math.sin(u * Math.PI))), kit.matter("#7fe3ff", { alpha: 0.5, glow: 1, tone: 0, both: true }));
  glow.renderOrder = 5;
  const span = close ? 11 : 40, home = (t: number) => mix(-span, span, (t * (close ? 0.16 : 0.2)) % 1);
  if (close) {
    const doors: Item[] = [];
    for (let i = 0; i < 260; i++) { const x = kit.between(-span, span), a = kit.between(-1.7, 1.7), p = at(x, a, 1.0); if (Math.hypot(p[0], p[1]) > 0.14) doors.push({ p, x: [0, Math.sin(a), Math.cos(a)] }); }
    doors.push({ p: [0, 0, 0.004], x: [0, 0, 1] });
    kit.many("Canal de sódio", new T.CylinderGeometry(0.045, 0.045, 0.09, 10).rotateZ(Math.PI / 2), kit.matter("#5aa9e6", { soft: 0.6, tone: 0 }), doors);
    const seat = Array.from({ length: 300 }, () => [kit.between(-1.5, 1.5), kit.between(-1.5, 1.5), rnd()] as P3), ions = kit.many("Sódio (Na⁺)", new T.SphereGeometry(0.028, 8, 6), kit.matter("#b98cff", { glow: 0.5, tone: 0 }), seat.map(() => ({ p: [0, 0, 0] as P3 })));
    ions.frustumCulled = false;
    const mat = new T.Matrix4();
    kit.ticks.push((t) => {
      const x0 = home(t);
      // O sódio entra onde a onda está passando.
      seat.forEach(([dx, a, s], i) => { const k = smooth((((t * 0.8 + s) % 1) - 0.1) / 0.7), p = at(x0 + dx, a, mix(1.55 + s * 0.4, 0.96, k)); ions.setMatrixAt(i, mat.makeTranslation(p[0], p[1], p[2])); });
      ions.instanceMatrix.needsUpdate = true;
    });
  }
  kit.ticks.push((t) => { glow.position.x = home(t); });
  const near = lines.reduce((a, b) => (Math.hypot(b.y - 2.6, b.z + 3) < Math.hypot(a.y - 2.6, a.z + 3) ? b : a));
  kit.mark("Fio do olfato", close ? 1.4 : 5, 0, 0);
  kit.mark("Microtúbulo", near.end + 0.05, near.y, near.z);
  if (close) kit.mark("Canal de sódio", 0, 0, 0.05);
  return kit;
}

/** Dentro: o nó de Ranvier, onde a membrana fica nua e cheia de canais. No cérebro (`central`) não há célula de Schwann. Unidade: 100 nm. */
export function no(central = false) {
  const kit = new Kit(113), rnd = kit.rnd, R = 16, cz = -R, half = 5.2, layers = 26, wrap = 11;
  kit.unit = 1e-7;
  kit.haze = 46;
  kit.back = "#11110d";
  const at = (x: number, a: number, r: number): P3 => [x, Math.sin(a) * r, cz + Math.cos(a) * r];
  // Axônio: membrana e, no corte da direita, os trilhos por dentro.
  const skin = kit.matter("#e0ab4d", { grain: 2.2, tone: 0.08, bump: 0.2, rough: 0.42, soft: 0.6, gloss: 0.25, pebble: [0.26, 0.45, 0.25] });
  kit.add("Membrana do axônio", surface(60, 90, (u, v) => at(mix(-70, 70, u), v * Math.PI * 2, R)), skin);
  // Mielina: à esquerda inteira, à direita aberta para contar as voltas.
  const outer = (x: number) => { const d = Math.abs(x) - half; return R + 0.6 + (wrap + 1.2 * smooth(1 - Math.abs(d - 9) / 7)) * smooth(d / 9); };
  const fat = kit.matter("#f4e6b6", { grain: 0.7, tone: 0.05, bump: 0.08, rough: 0.34, soft: 0.7, gloss: 0.4 });
  kit.add("Bainha de mielina", surface(50, 90, (u, v) => { const x = -half - 65 * u ** 1.6; return at(x, -v * Math.PI * 2, outer(x)); }), kit.matter("#f4e6b6", { grain: 0.7, tone: 0.05, bump: 0.08, rough: 0.34, soft: 0.7, gloss: 0.4, both: true }));
  const open = [0.36 * Math.PI, 1.9 * Math.PI];
  kit.add("Bainha de mielina", surface(50, 80, (u, v) => { const x = half + 65 * u ** 1.6; return at(x, mix(open[0], open[1], v), outer(x)); }), kit.matter("#f4e6b6", { grain: 0.7, tone: 0.05, bump: 0.08, rough: 0.34, soft: 0.7, gloss: 0.4, both: true }));
  // As voltas aparecem no corte: cada par é uma camada de membrana enrolada.
  const leaves: { g: T.BufferGeometry; c: string }[] = [];
  for (const a of open) for (let i = 0; i < layers * 2; i++) {
    const k0 = i / (layers * 2), k1 = (i + 1) / (layers * 2);
    leaves.push({ g: surface(40, 1, (u, v) => { const x = half + 0.3 + (1 - k0) * 7 + 58 * u ** 1.6, r = mix(R + 0.25, outer(x), mix(k0, k1, v)); return at(x, a, r); }), c: i % 2 ? "#fff6d2" : "#c49b45" });
  }
  kit.joined("Voltas da mielina", leaves, kit.matter("#ffffff", { both: true, soft: 0.5, tone: 0.03 }));
  // Alças: onde cada volta termina e se prende no axônio.
  const loops: { g: T.BufferGeometry; c: T.Color }[] = [];
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const x = s * (half + 0.5 + i * 0.82), r = R + 0.62; loops.push({ g: tube(Array.from({ length: 60 }, (_, k): P3 => at(x, (k / 60) * Math.PI * 2, r)), 0.42, 8, { closed: true }), c: vary("#ffffff", 0.14, rnd) }); }
  kit.joined("Alça da mielina", loops, kit.matter("#ecd08a", { soft: 0.7, gloss: 0.3, grain: 2 }));
  // Canais de sódio, apertados no nó: mais de mil por micrômetro quadrado.
  const gates: Item[] = [], more: Item[] = [];
  for (let i = 0; i < 1500; i++) { const x = kit.between(-half + 0.3, half - 0.3), a = kit.between(-1.35, 1.35), p = at(x, a, R + 0.02); if (Math.hypot(p[0], p[1]) > 0.16) (Math.hypot(p[0], p[1]) < 2.2 ? gates : more).push({ p, x: [0, Math.sin(a), Math.cos(a)], spin: rnd() * 6, c: vary("#ffffff", 0.18, rnd) }); }
  gates.push({ p: [0, 0, 0.02], x: [0, 0, 1], spin: 0.4 });
  const four = [0, 1, 2, 3].map((i) => ({ g: blob([0.045, 0.028, 0.028], 0.12, i, 10, 8).translate(0.02, Math.cos((i * Math.PI) / 2 + 0.78) * 0.03, Math.sin((i * Math.PI) / 2 + 0.78) * 0.03) })), gate = kit.joined("Canal de sódio", four, kit.matter("#5aa9e6", { soft: 0.6, grain: 24 }));
  gate.visible = false;
  kit.many("Canal de sódio", gate.geometry, gate.material as T.Material, gates);
  kit.many("Canal de sódio", new T.SphereGeometry(0.055, 6, 5), kit.matter("#5aa9e6", { soft: 0.6, tone: 0 }), more);
  // Dedos da célula de Schwann cobrindo o nó, afastados do centro.
  if (!central) kit.joined("Célula de Schwann", Array.from({ length: 30 }, (_, i) => { const s = i % 2 ? 1 : -1, a = kit.between(-1.4, 1.4), far = Math.abs(a) < 0.3 ? 0.35 : 1; return { g: tube(curve([at(s * 7.4, a, R + 3.6), at(s * 5.2, a, R + 2.6), at(s * mix(3.6, 0.6, far), a + 0.06, R + 1.4)], 14), (k) => 0.34 * (1 - 0.55 * k), 7) }; }), kit.matter("#e2a878", { alpha: 0.85, soft: 0.8 }));
  // O impulso: a membrana se acende quando o sódio entra.
  const wave = kit.add("Impulso", surface(16, 60, (u, v) => at(mix(-half, half, u), mix(-1.6, 1.6, v), R + 0.09)), kit.matter("#7fe3ff", { alpha: 0.5, glow: 1, both: true, tone: 0 }));
  wave.renderOrder = 5;
  const ions = kit.many("Sódio (Na⁺)", new T.SphereGeometry(0.03, 8, 6), kit.matter("#b98cff", { glow: 0.5, tone: 0 }), Array.from({ length: 420 }, () => ({ p: [0, 0, 0] as P3 }))), seat = Array.from({ length: ions.count }, () => [kit.between(-half + 0.4, half - 0.4), kit.between(-0.5, 0.5), rnd()]), mat = new T.Matrix4();
  kit.ticks.push((t) => {
    const f = spike(t, 3.2), on = Math.exp(-(((f - 0.3) / 0.1) ** 2));
    wave.visible = on > 0.02;
    (wave.material as T.MeshPhysicalMaterial).opacity = on * 0.42;
    seat.forEach(([x, a, s], i) => { const g = (f * 1.4 - 0.32 + (s - 0.5) * 0.24) / 0.4, k = Math.min(1, Math.max(0, g)), r = R + mix(1.2 + s * 2.6, -0.5, k), p = at(x, a, r); ions.setMatrixAt(i, mat.makeTranslation(p[0], p[1], p[2])); });
    ions.instanceMatrix.needsUpdate = true;
  });
  kit.mark("Canal de sódio", 0.02, 0, 0.06);
  kit.mark("Membrana do axônio", 2.4, 0, 0);
  kit.mark("Alça da mielina", half + 1.4, 0, 0.9);
  kit.mark("Voltas da mielina", 18, ...(at(18, open[0], R + 6).slice(1) as P2));
  kit.mark("Bainha de mielina", -20, 0, wrap);
  return kit;
}

export type Gate = "sodio" | "bomba" | "glicose" | "receptor" | "ureia" | "agua" | "membrana";
/** Molécula: a membrana cortada, com uma proteína que deixa passar. Unidade: 1 nm. */
export function canal(kind: Gate = "sodio") {
  const kit = new Kit(127), rnd = kit.rnd, acid = kind === "bomba", sweet = kind === "glicose", wet = kind === "agua", plain = kind === "membrana";
  kit.unit = 1e-9;
  kit.haze = 58;
  kit.back = acid ? "#1a1210" : "#0b141c";
  // Fosfolipídios: cabeça que gosta de água para fora, duas caudas de gordura para dentro.
  const heads: Item[] = [], tails: Item[] = [], far: Item[] = [], core = plain ? 0.3 : 2.45, X = 44, Y = 46, s = 0.82, sheet = (y: number, x: number) => 0.35 * Math.sin(y * 0.09) + 0.2 * Math.sin(x * 0.11);
  const zero = sheet(0, 0);
  for (let i = 0; i * s < X; i++) for (let j = Math.floor(-Y / s); j * s < Y; j++) {
    const x = -i * s - 0.2 - rnd() * 0.25, y = (j + (i % 2) * 0.5) * s + (rnd() - 0.5) * 0.25, d = Math.hypot(x, y);
    if (d < core) continue;
    for (const side of [1, -1]) {
      if (side < 0 && i > 6 && d > 8) continue;
      const z = side * 1.95 + sheet(y, x) - zero + (rnd() - 0.5) * 0.2;
      (d < 15 || i < 2 ? heads : far).push({ p: [x, y, z], c: vary("#ffffff", 0.14, rnd) });
      if (i < 4 || d < 6) for (const q of [-0.16, 0.16]) tails.push({ p: [x + (rnd() - 0.5) * 0.12, y + q, z - side * 0.98], x: [(rnd() - 0.5) * 0.22, (rnd() - 0.5) * 0.22, side], s: [1.5, 1, 1] });
    }
  }
  const headColor = kit.matter("#f0a257", { soft: 0.6, grain: 2, tone: 0.06, gloss: 0.25 });
  kit.crowd("Fosfolipídio", (fine) => new T.SphereGeometry(0.42, fine ? 12 : 7, fine ? 9 : 5), headColor, heads, 7);
  kit.many("Fosfolipídio", new T.SphereGeometry(0.44, 6, 5), headColor, far);
  kit.crowd("Cauda de gordura", (fine) => new T.CapsuleGeometry(0.115, 1, fine ? 3 : 1, fine ? 6 : 4).rotateZ(Math.PI / 2), kit.matter("#f3dfa0", { soft: 0.5, tone: 0 }), tails, 7);
  // Proteína: hélices que atravessam a membrana em volta de uma passagem. A frente fica aberta.
  const tints = ["#5fa8e8", "#7bc8d8", "#6f86df", "#8fb4f2"], domains: T.Group[] = [];
  if (!plain) for (let q = 0; q < 4; q++) {
    const g = new T.Group(), a0 = Math.PI * (0.32 + q * 0.45), parts: { g: T.BufferGeometry; c: T.Color }[] = [];
    kit.root.add(g);
    domains.push(g);
    for (let h = 0; h < 6; h++) {
      const ring = h < 2 ? 0 : 1, a = a0 + (ring ? (h - 3.5) * 0.24 : (h - 0.5) * 0.36), r = ring ? 1.95 : 1.02, lean = ring ? 0.16 : 0.32, c: P2 = [Math.cos(a) * r, Math.sin(a) * r];
      if (Math.cos(a) * r > 0.55) continue;
      const wind: P3[] = Array.from({ length: 74 }, (_, k) => { const f = k / 73, z = mix(-2.9, 3.1, f), b = k * 0.62, open = (z > 0 ? 1 : -0.4) * lean * (z / 3); return [c[0] * (1 + open) + Math.cos(b) * 0.25 - Math.sin(a) * z * 0.12, c[1] * (1 + open) + Math.sin(b) * 0.25 + Math.cos(a) * z * 0.12, z]; });
      parts.push({ g: tube(wind, 0.135, 7), c: vary(tints[q], 0.16, rnd) });
    }
    // Alças que ligam uma hélice à outra, por fora e por dentro.
    for (let h = 0; h < 3; h++) { const a = a0 + (h - 1) * 0.42, r = 1.7; if (Math.cos(a) * r < 0.5) parts.push({ g: blob([0.62, 0.6, 0.5], 0.25, h + q, 16, 12).translate(Math.cos(a) * r, Math.sin(a) * r, h % 2 ? -3.3 : 3.35), c: vary(tints[q], 0.2, rnd) }); }
    if (parts.length) kit.joined(name(kind), parts, kit.matter("#ffffff", { soft: 0.55, gloss: 0.3, grain: 2, tone: 0.05 }), g);
  }
  // O que passa por ela.
  const flow = (label: string, color: string, r: number, count: number, down: boolean, offset: number, lane: P2 = [0, 0]) => {
    const m = kit.many(label, new T.SphereGeometry(r, 16, 12), kit.matter(color, { soft: 0.6, gloss: 0.5, tone: 0, glow: 0.14 }), Array.from({ length: count }, () => ({ p: [0, 0, 0] as P3 }))), seat = Array.from({ length: count }, (_, i) => ({ i, a: rnd() * 6.28, w: 2 + rnd() * 9, h: rnd() * 6 })), mat = new T.Matrix4();
    kit.ticks.push((t) => {
      seat.forEach(({ i, a, w }) => {
        const f = (t * 0.075 + i / count + offset) % 1, z = mix(13, -13, down ? f : 1 - f), k = smooth((Math.abs(z) - 2.3) / 6);
        m.setMatrixAt(i, mat.makeTranslation(lane[0] + Math.cos(a) * w * k * 0.7 + (k ? 0.8 * k : 0) + 0.05 * Math.sin(t * 5 + i), lane[1] + Math.sin(a) * w * k + 0.05 * Math.cos(t * 4.3 + i), z));
      });
      m.instanceMatrix.needsUpdate = true;
    });
    return m;
  };
  const wander = (label: string, color: string, r: number, count: number, z0: number, z1: number) => {
    const items = Array.from({ length: count }, (): Item => ({ p: [kit.between(-26, 5), kit.between(-30, 30), kit.between(z0, z1)] })), m = kit.many(label, new T.SphereGeometry(r, 12, 9), kit.matter(color, { soft: 0.6, gloss: 0.4, tone: 0 }), items), mat = new T.Matrix4();
    kit.ticks.push((t) => { items.forEach((it, i) => m.setMatrixAt(i, matrixOf({ ...it, p: [it.p[0] + 0.5 * Math.sin(t * 0.7 + i), it.p[1] + 0.5 * Math.cos(t * 0.6 + i * 2), it.p[2] + 0.4 * Math.sin(t * 0.8 + i * 3)] }, mat))); m.instanceMatrix.needsUpdate = true; });
  };
  let stream: T.InstancedMesh;
  if (acid) {
    // A bomba troca: um H⁺ vai para o estômago, um K⁺ volta.
    stream = flow("Hidrogênio (H⁺)", "#ffffff", 0.2, 9, false, 0, [0, 0.35]);
    flow("Potássio (K⁺)", "#8f6bf0", 0.3, 9, true, 0.05, [0, -0.35]);
    wander("Hidrogênio (H⁺)", "#ffffff", 0.2, 170, 4, 24);
    wander("Cloreto (Cl⁻)", "#58d273", 0.34, 90, 4, 24);
    wander("ATP", "#ffd84f", 0.4, 40, -20, -4.5);
  } else if (wet || plain) {
    // Água: três átomos em V. Pela porta passa uma de cada vez, em fila.
    const drop = join([{ g: new T.SphereGeometry(0.15, 10, 7), c: "#e8483d" }, { g: new T.SphereGeometry(0.1, 7, 5).translate(0.1, 0.08, 0), c: "#f2f5f7" }, { g: new T.SphereGeometry(0.1, 7, 5).translate(-0.1, 0.08, 0), c: "#f2f5f7" }]), coat = kit.matter("#ffffff", { soft: 0.6, gloss: 0.4, tone: 0 });
    const cloud = [...Array.from({ length: 420 }, (): Item => ({ p: [kit.between(-20, 6), kit.between(-22, 22), kit.between(3.2, 14)], s: 1, x: [rnd() - 0.5, rnd() - 0.5, rnd() - 0.5] })), ...Array.from({ length: 160 }, (): Item => ({ p: [kit.between(-8, 6), kit.between(-16, 16), kit.between(-12, -3.4)], x: [rnd() - 0.5, rnd() - 0.5, rnd() - 0.5] }))], sea = kit.many("Água", drop, coat, cloud), mat = new T.Matrix4();
    kit.ticks.push((t) => { cloud.forEach((it, i) => sea.setMatrixAt(i, matrixOf({ ...it, p: [it.p[0] + 0.25 * Math.sin(t * 1.1 + i), it.p[1] + 0.25 * Math.cos(t * 0.9 + i * 2), it.p[2] + 0.2 * Math.sin(t * 1.3 + i * 3)], spin: t * 0.7 + i }, mat))); sea.instanceMatrix.needsUpdate = true; });
    stream = sea;
    if (wet) {
      const file = Array.from({ length: 34 }, (_, i): Item => ({ p: [0, 0, 0], x: [rnd() - 0.5, rnd() - 0.5, rnd() - 0.5], spin: i })), row = kit.many("Água", drop, coat, file);
      kit.ticks.push((t) => { file.forEach((it, i) => { const z = 6 - ((t * 1.1 + i * 0.36) % 12.2); row.setMatrixAt(i, matrixOf({ ...it, p: [0.1 + 0.04 * Math.sin(i * 2.4 + t * 3), 0.05 * Math.cos(i * 1.7 + t * 2.2), z], spin: i + t }, mat)); }); row.instanceMatrix.needsUpdate = true; });
      stream = row;
    } else {
      // Colesterol e proteínas no meio das gorduras.
      kit.many("Colesterol", new T.CapsuleGeometry(0.17, 0.95, 4, 8).rotateX(Math.PI / 2), kit.matter("#f1d24a", { soft: 0.6 }), Array.from({ length: 60 }, (_, i): Item => ({ p: [i < 26 ? -0.02 : kit.between(-8, -0.6), kit.between(-16, 16) + (i === 0 ? 0 : 0.2), (i % 2 ? 1 : -1) * 1.1], x: [1, 0, 0] })));
      kit.many("Proteína da membrana", blob([1.7, 1.9, 2.9], 0.18, 5, 24, 18), kit.matter("#5fa8e8", { soft: 0.55, grain: 0.9, bump: 0.4, tone: 0.14 }), [[-1.6, 7.6, 0.2], [-6, -8.4, 0.3], [-13, 3, 0], [-17, 13, 0.2], [-15, -16, 0]].map((p) => ({ p: p as P3, c: vary("#ffffff", 0.2, rnd) })));
      kit.mark("Colesterol", 0.15, 2.4, 1.1);
      kit.mark("Proteína da membrana", 0.1, 7.6, 1.2);
    }
  } else if (sweet) {
    stream = flow("Glicose", "#f7f2e6", 0.42, 6, true, 0);
    flow("Sódio (Na⁺)", "#b98cff", 0.24, 12, true, 0.04, [0, 0.2]);
    wander("Glicose", "#f7f2e6", 0.42, 110, 4, 22);
    wander("Sódio (Na⁺)", "#b98cff", 0.24, 120, 4, 22);
  } else {
    stream = flow("Sódio (Na⁺)", "#b98cff", 0.24, 16, true, 0);
    wander("Sódio (Na⁺)", "#b98cff", 0.24, 190, 4, 22);
    wander("Sódio (Na⁺)", "#b98cff", 0.24, 18, -22, -4);
    wander("Potássio (K⁺)", "#58d2a8", 0.3, 150, -22, -4);
  }
  if (!plain) kit.mark(name(kind), -0.6, 1.7, 1.2);
  kit.mark("Fosfolipídio", -0.3, plain ? -0.4 : 4.6, 1.95);
  kit.mark("Cauda de gordura", -0.3, plain ? -2.2 : 4.9, 0.4);
  kit.follow(stream.name, stream, 0.1, 0, 0);
  return kit;
}
const name = (k: Gate) => ({ sodio: "Canal de sódio", bomba: "Bomba de ácido", glicose: "Transportador de glicose", receptor: "Receptor", ureia: "Canal de ureia", agua: "Aquaporina", membrana: "Membrana da célula" })[k];
