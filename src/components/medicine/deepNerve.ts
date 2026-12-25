import * as T from "three";
import { grid, opening, sleeve, threads, type Thread } from "./deepMuscle";
import { join, Kit, blob, curve, matrixOf, mix, redCell, smooth, surface, tube, vary, type Item, type Look, type P2, type P3 } from "./deepKit";

type Part = { g: T.BufferGeometry; c?: T.Color | string };
const TAU = Math.PI * 2;
const line = (n: number, f: (k: number) => P3) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
/** Impulso que corre: 0 a 1 ao longo do caminho, com um respiro entre um e outro. */
const spike = (t: number, period = 2.4) => (t % period) / (period * 0.62);

// ---- Medidas da fibra com mielina, em µm. O nervo, os axônios e o nó usam as mesmas contas: a mesma peça tem o mesmo tamanho nas três cenas.
/** Raio da fibra da chegada, metade do intervalo sem capa e distância entre dois intervalos (encurtada: no corpo é perto de 1 mm). */
const OWN = 5.2, GAP = 0.52, STEP = 90;
/** Raio do axônio a `d` do meio do nó, numa fibra de raio `r`: ele afina no nó. */
const axonR = (d: number, r: number) => r * (0.31 + 0.31 * smooth((d - 0.6) / (2.2 * r)));
/** Raio por fora da mielina: perto do nó as voltas vão terminando, uma por uma. */
const coatR = (d: number, r: number) => axonR(d, r) + 0.06 + r * (0.38 * smooth((d - 0.42) / (0.65 * r)) ** 0.8 + 0.05 * Math.exp(-(((d - 1.3 * r) / (0.45 * r)) ** 2)));
/** Distância até o nó mais perto e os nós num trecho. */
const off = (x: number, node: number) => Math.abs(((((x - node) % STEP) + STEP * 1.5) % STEP) - STEP / 2);
const nodesOf = (node: number, from: number, to: number) => { const out: number[] = []; for (let n = node + Math.ceil((from - node) / STEP) * STEP; n <= to; n += STEP) out.push(n); return out; };
/** Os fios de um feixe fazem uma onda suave, todos juntos: é a sobra que deixa o nervo esticar. */
const wave = (x: number) => 9 * (Math.cos((x * TAU) / 260) - 1);
/** Lugar do capilar na fila da frente. */
const PIPE = -3, PITCH = 11.6;
type Wire = { y: number; z: number; r: number; node: number; row: number; side: number };
/** Os axônios em volta da chegada: `wide` para cada lado e `rows` camadas para o fundo, num feixe de raio `bulge`. O sorteio é sempre o mesmo: a vizinhança se repete de uma cena para a outra. */
function wires(wide: number, rows: number, bulge: number) {
  const n = Math.ceil(wide / PITCH), list: Wire[] = [], toss = (i: number, j: number, q: number) => { const v = Math.sin(i * 127.1 + j * 311.7 + q * 74.7 + 3.1) * 43758.5453; return v - Math.floor(v); };
  for (let row = 0; row < rows; row++) for (let side = -n; side <= n; side++) {
    if (!row && side === PIPE) continue;
    const own = !row && !side, y = own ? 0 : (side + (row % 2) * 0.5 + (toss(side, row, 1) - 0.5) * 0.26) * PITCH;
    if (Math.abs(y) > Math.min(wide, bulge * 0.97)) continue;
    const z = -axonR(0, OWN) - row * 9.6 + (own ? 0 : (toss(side, row, 2) - 0.5) * 2.4) - (bulge - Math.sqrt(bulge * bulge - y * y));
    list.push({ y, z, r: own ? OWN : 2.7 + 3.3 * toss(side, row, 4) ** 1.4, node: own ? 0 : !row && side === -1 ? -20 : (0.16 + 0.68 * toss(side, row, 3)) * STEP, row, side });
  }
  // Nenhuma fibra entra na vizinha.
  for (const a of list) if (a.side || a.row) for (const b of list) {
    const d = a === b ? 99 : Math.hypot(a.y - b.y, a.z - b.z);
    if (d < 14) a.r = Math.min(a.r, (b.side || b.row ? d / 2 : d - OWN) - 0.25);
  }
  return list;
}
/** Fiapos ondulados deitados numa superfície. `spot` sorteia o lugar; `turn` é quanto a direção foge de X. */
function strays(kit: Kit, count: number, spot: () => P2 | null, lay: (x: number, y: number) => number, { long = 1, thin = 0.01, turn = 1, steps = 22 } = {}) {
  const out: Part[] = [], rnd = kit.rnd;
  for (let i = 0; i < count; i++) {
    const p = spot();
    if (!p) continue;
    const a = (rnd() - 0.5) * 2 * turn, l = long * (0.5 + rnd()), w = rnd() * TAU, b = l * (0.02 + 0.05 * rnd()), r = thin * (0.6 + 0.8 * rnd()), up = r * (0.4 + 1.4 * rnd());
    out.push({ g: tube(line(steps, (k) => { const q = (k - 0.5) * l, m = b * Math.sin(k * 8 + w), x = p[0] + q * Math.cos(a) - m * Math.sin(a), y = p[1] + q * Math.sin(a) + m * Math.cos(a); return [x, y, lay(x, y) + up]; }), r, 5, { cap: 0 }), c: vary("#ffffff", 0.16, rnd) });
  }
  return out;
}
const myelin: Look = { soft: 0.7, gloss: 0.4, rough: 0.34, grain: 1.4, tone: 0.05, bump: 0.08 }, cream = "#f7ebbd", amber = "#d99b35";

/** Tecido: o nervo inteiro, deitado no tecido frouxo, com uma janela que mostra os fascículos e os axônios. Uma unidade é o raio do nervo. `bare` é o nervo do olfato, de fios sem mielina. */
export function nervo(radius = 1.5e-3, bare = false) {
  const kit = new Kit(107), rnd = kit.rnd, k = 1e-6 / radius, cz = -0.42, own = 0.27, lid = new T.Group();
  kit.unit = radius;
  kit.haze = 9;
  kit.back = "#2c1f15";
  kit.root.add(lid);
  const bundle = bare ? "Feixe de fios do olfato" : "Fascículo do nervo", wrap = bare ? "Tecido conjuntivo" : "Perineuro", outside = bare ? "Dura-máter e aracnoide" : "Epineuro", coat: Look = { grain: 5, tone: 0.1, bump: 0.25, rough: 0.42, soft: 0.6, gloss: 0.25, both: true };
  // Em volta: tecido frouxo com gordura. O nervo atravessa a cena de fora a fora, meio afundado nele.
  const bed = (x: number, y: number) => { const s = Math.abs(y); return -0.86 + 0.16 * smooth((s - 1) / 1.4) + 0.06 * Math.sin(x * 1.7 + y * 1.1) + 0.05 * Math.sin(y * 2.3 - x * 0.6) + 0.8 * smooth((s - 2.4) / 4.6); };
  const lay = (x: number, y: number) => Math.max(bed(x, y), Math.abs(y) < 1 ? cz + Math.sqrt(1 - y * y) : cz - 1.7 * (Math.abs(y) - 1));
  kit.add("Tecido frouxo", surface(110, 84, (u, v) => { const x = mix(-14, 14, u), y = mix(7.5, -7.5, v); return [x, y, bed(x, y)]; }), kit.matter("#cf9a86", { grain: 2.6, tone: 0.16, bump: 0.4, soft: 0.5, rough: 0.6, both: true }));
  const lobes = Array.from({ length: 48 }, (_, i): Part => { const x = mix(-8, 9, (i + rnd()) / 48), y = (i % 2 ? 1 : -1) * (1.42 + 2.7 * rnd() ** 1.4), s = 0.26 + 0.24 * rnd(); return { g: blob([s * 1.35, s, s * 0.72], 0.1, i, 20, 13).translate(x, y, bed(x, y) + 0.02), c: vary("#ffffff", 0.12, rnd) }; });
  const plump = kit.matter("#efc96a", { pebble: [Math.min(0.16, Math.max(0.045, 85 * k)), 0.9, 0.3], soft: 0.55, gloss: 0.35, tone: 0.08, grain: 3 });
  kit.joined("Gordura", lobes, plump);
  kit.joined("Colágeno", strays(kit, 230, () => { const x = kit.between(-9, 10), y = kit.between(-5.5, 5.5); return Math.abs(y) < 1 && x > -1.7 && x < 2.2 ? null : [x, y]; }, lay, { long: 1.5, thin: 0.011, turn: 1.5 }), kit.matter("#f3dccb", { soft: 0.6, grain: 3 }));
  // Epineuro: a capa do nervo inteiro, com a janela aberta na frente.
  const rim = (x: number, a: number, out: number): P3 => { const r = 1 + out + 0.012 * Math.sin(a * 3 + x * 0.9) + 0.008 * Math.sin(a * 5 - x * 1.7); return [x, Math.sin(a) * r, cz + Math.cos(a) * r]; };
  const sheath: Look = { ...coat, rough: 0.72, gloss: 0, soft: 0.4, lines: ["x", 0.03, 0.22] }, shell = sleeve(rim, -14, 14, { mid: 0.24, half: 1.36, wide: 1.45 }, 0.055, { around: 60, along: 70, ends: 26 });
  kit.joined(outside, [...shell.wall.map((g) => ({ g })), { g: shell.lip, c: "#fff3df" }], kit.matter("#ead4b4", sheath));
  kit.add(outside, shell.plug, kit.matter("#ead4b4", sheath), lid);
  // Entre os feixes, mais tecido de apoio, gordura e os vasos que alimentam o nervo.
  const floor = (x: number, y: number) => -0.4 - 0.2 * y * y + 0.025 * Math.sin(x * 5 + y * 7) + 0.02 * Math.sin(y * 13 - x * 3);
  kit.add(outside, surface(60, 40, (u, v) => { const x = mix(-2.2, 2.7, u), y = mix(0.93, -0.93, v); return [x, y, floor(x, y)]; }), kit.matter("#e0ba90", { grain: 9, tone: 0.16, bump: 0.45, soft: 0.5, rough: 0.6, both: true }));
  kit.joined(outside, strays(kit, 130, () => [kit.between(-1.4, 1.9), kit.between(-0.88, 0.88)], floor, { long: 0.5, thin: 0.006, turn: 0.8, steps: 12 }), kit.matter("#f6e2cd", { soft: 0.6, grain: 6 }));
  kit.joined("Gordura", Array.from({ length: 22 }, (_, i): Part => { const x = mix(-1.2, 1.7, (i + rnd()) / 22), y = [0.295, -0.285, 0.67, -0.68][i % 4] + 0.03 * (rnd() - 0.5), s = 0.06 + 0.04 * rnd(); return { g: blob([s * 1.7, s, s], 0.1, i, 16, 11).translate(x, y, floor(x, y) + 0.05), c: vary("#ffffff", 0.12, rnd) }; }), plump);
  // Feixes: cada um embrulhado no seu perineuro.
  const film: Look = { ...coat, lines: ["o", 0.02, 0.18] }, rows: P3[] = [[0.5, -0.25, 0.19], [0.81, -0.44, 0.1], [-0.5, -0.2, 0.2], [-0.81, -0.38, 0.11], [-0.28, 0.1, 0.08]];
  const paths = rows.map(([y, z], i) => (x: number): P2 => [y + (i ? 0.03 : 0.012) * Math.sin(x * 1.25 + i * 1.9 + 1) - (i === 4 ? 0.1 * smooth((x - 0.3) / 1.4) : 0), z + 0.018 * Math.sin(x * 0.9 + i * 4)]);
  kit.add(wrap, threads(rows.map(([, , r], i): Thread => ({ at: paths[i], r: (x) => r * (1 + 0.04 * Math.sin(x * 2.1 + i * 2)), xs: grid(-3, 3.4, 64), sides: 30, c: vary("#ffffff", 0.08, rnd) }))), kit.matter("#e9a77e", film));
  const cuff = sleeve((x, a, out) => { const r = own + 0.016 + out; return [x, Math.sin(a) * r, -own + Math.cos(a) * r]; }, -3, 3.4, { mid: 0.14, half: 0.68, wide: 1.3 }, 0.014, { around: 52, along: 60, ends: 14 });
  kit.joined(wrap, [...cuff.wall.map((g) => ({ g })), { g: cuff.lip, c: "#ffe3cc" }], kit.matter("#e9a77e", film));
  const vessel = (path: P3[], r: number): Part => ({ g: tube(curve(path, 70), r, 12, { cap: 0 }) }), over = (x: number, y: number, z: number, r: number, from: number, to: number): Part => ({ g: tube(line(20, (q) => { const a = mix(from, to, q); return [x + 0.16 * q + 0.03 * Math.sin(q * 6), y + Math.sin(a) * r, z + Math.cos(a) * r]; }), (q) => 0.011 * (1 - 0.5 * q), 7) });
  kit.joined("Vasos do nervo", [vessel([[-14, 0.46, cz + 0.9], [-5, 0.36, cz + 0.95], [-2.1, 0.3, cz + 0.98], [-1.3, 0.285, cz + 0.98], [-0.95, 0.272, 0.3], [-0.62, 0.266, 0.0], [0, 0.268, -0.045], [0.8, 0.272, -0.045], [1.8, 0.27, -0.05], [3.2, 0.27, -0.06]], 0.03), over(-0.5, 0.5, -0.25, 0.2, -0.95, 0.5), over(0.32, 0.5, -0.25, 0.2, -0.95, 0.7), over(0.95, 0, -own, 0.296, 0.85, -0.4), over(-0.98, 0, -own, 0.296, 0.85, -0.2)], kit.matter("#d43a34", { gloss: 0.5, soft: 0.45 }));
  kit.joined("Vasos do nervo", [vessel([[-14, 0.6, cz + 0.83], [-5, 0.46, cz + 0.91], [-2.1, 0.39, cz + 0.95], [-1.25, 0.37, cz + 0.95], [-0.9, 0.35, 0.28], [-0.56, 0.337, 0], [0, 0.336, -0.052], [0.8, 0.338, -0.05], [1.8, 0.336, -0.06], [3.2, 0.33, -0.07]], 0.037)], kit.matter("#5d3a78", { gloss: 0.5, soft: 0.45 }));
  // Dentro do feixe aberto: os fios de verdade, do tamanho certo.
  const bulge = own / k;
  kit.add(bundle, threads([{ at: () => [0, -own], r: own - (bare ? 1 : 4) * k, xs: grid(-3, 3.4, 40), sides: 72 }]), kit.matter(bare ? "#e6b765" : "#f1e2b0", { grain: 6, tone: 0.06, bump: 0.15, rough: 0.42, soft: 0.6, lines: ["x", Math.max(0.004, (bare ? 3 : 10) * k), 0.34] }));
  if (bare) {
    // Fios sem mielina, finíssimos, juntos em feixinhos: perto da chegada aparecem um por um.
    const pitch = 3.5, sag = (y: number) => bulge - Math.sqrt(bulge * bulge - y * y), top = (y: number) => { const q = y - Math.round(y / pitch) * pitch; return Math.sqrt(Math.max(0, 1.75 ** 2 - q * q)) - 1.75 - sag(y); };
    kit.add(bundle, threads(Array.from({ length: 41 }, (_, i): Thread => { const y = (i - 20) * pitch; return { at: () => [y * k, (-1.75 - sag(y)) * k], r: 1.72 * k, xs: grid(-190 * k, 260 * k, 8), sides: 9, arc: [-2, 2], c: vary("#ffffff", 0.12, rnd) }; })), kit.matter("#e6b765", { soft: 0.6, grain: 3, tone: 0.08 }));
    kit.add("Fio do olfato", threads(Array.from({ length: 141 }, (_, i): Thread => { const y = (i - 70) * 0.212, z = top(y) - 0.1; return { at: (x) => [y * k, (z - 0.25 * smooth((Math.abs(x / k) - 24) / 8)) * k], r: 0.102 * k, xs: grid(-32 * k, 40 * k, 12), sides: 5, arc: [-1.8, 1.8], c: vary("#ffffff", 0.16, rnd) }; })), kit.matter("#ebbb63", { soft: 0.6, tone: 0 }));
  } else {
    const x0 = Math.max(-0.64 / k, -780), x1 = Math.min(0.94 / k, 1080), dive = (x: number) => 9 * Math.max(smooth((x - x1 + 70) / 70), smooth((x0 + 70 - x) / 70)), gold = new T.Color(amber), base = new T.Color(cream), naked = new T.Color(gold.r / base.r, gold.g / base.g, gold.b / base.b);
    kit.add("Axônio com mielina", threads(wires(Math.min(330, bulge * 0.93), 2, bulge).map((w): Thread => {
      const c = vary("#ffffff", 0.1, rnd), spots = w.row ? [] : nodesOf(w.node, x0, x1).filter((n) => Math.abs(n) < 170);
      return { at: (x) => [(w.y + wave(x / k)) * k, (w.z - dive(x / k)) * k], r: (x) => coatR(off(x / k, w.node), w.r) * k, xs: grid(x0, x1, 50, spots.flatMap((n) => [-12, -7, -3.4, -1.4, -0.6, -0.5, 0.5, 0.6, 1.4, 3.4, 7, 12].map((d) => n + d))).map((x) => x * k), sides: w.row ? 4 : 7, arc: [-2, 2], tint: (x) => (off(x / k, w.node) < 0.55 ? naked : c) };
    })), kit.matter(cream, { ...myelin, grain: 0.14 / k }));
    kit.add("Capilar", threads([{ at: (x) => [(PIPE * PITCH + wave(x / k)) * k, (-1.5 - dive(x / k)) * k], r: 4.4 * k, xs: grid(x0 * k, x1 * k, 78), sides: 10 }]), kit.matter("#d5443f", { gloss: 0.4, soft: 0.6 }));
  }
  opening(kit, lid, 1.75, -1.3);
  kit.mark(outside, -1.02, -0.84, cz + 0.55);
  kit.mark(wrap, -0.28, paths[0](-0.28)[0], -0.05);
  kit.mark(bundle, 0.62, paths[2](0.62)[0], 0.01);
  kit.mark("Vasos do nervo", 0.12, 0.27, -0.01);
  kit.mark(bare ? "Fio do olfato" : "Axônio com mielina", bare ? 0.004 : 0.09, bare ? 0 : -0.012, 0.001);
  return kit;
}

/** Célula: axônios embrulhados em mielina, com o impulso pulando de nó em nó. Unidade: 10 µm. */
export function axonios(central = false) {
  const kit = new Kit(109), rnd = kit.rnd, k = 0.1, far = 270;
  kit.unit = 1e-5;
  kit.haze = 17;
  kit.back = "#2f2215";
  // A mesma lista da cena de fora: o axônio da chegada passa na frente, com o nó bem no centro.
  const list = wires(158, 5, 360), put = (w: { y: number; z: number }) => (x: number): P2 => [(w.y + wave(x / k)) * k, w.z * k], cut = list.find((w) => !w.row && w.side === -1)!;
  const coats: Thread[] = [], cores: Thread[] = [], cells: Item[] = [], glow: { m: T.Mesh; k: number; row: number; r: number; own: boolean }[] = [], bead = new T.SphereGeometry(1, 18, 10), spark = () => kit.matter("#8fe6ff", { glow: 1.1, alpha: 0.55, soft: 1, tone: 0, both: true });
  list.forEach((w, i) => {
    const c = vary("#ffffff", 0.08, rnd), at = put(w), own = !w.row && !w.side, near = !w.row && Math.abs(w.y) < 66, ends = near ? [0.1, 0.35, 0.8, 1.4, 2.2, 3.2, 4.6, 6.5, 9, 13] : w.row < 2 ? [0.4, 3, 10] : [6], nodes = nodesOf(w.node, -far - STEP, far + STEP);
    nodes.forEach((a, n) => {
      const b = nodes[n + 1] ?? a + STEP, from = Math.max(-far, a + GAP), to = Math.min(far, b - GAP), x = ((a + b) / 2) * k, mine = w === cut && a === -20;
      // Cada trecho de mielina é uma célula de Schwann inteira.
      if (to - from > 1 && !mine) coats.push({ at, r: (q) => coatR(off(q / k, w.node), w.r) * k, xs: grid(from, to, near ? 7 : 5, ends.flatMap((d) => [a + GAP + d, b - GAP - d])).map((q) => q * k), sides: near ? 14 : w.row < 2 ? 7 : 5, arc: w.row < 2 ? undefined : [-2, 2], c });
      if (Math.abs(a) < far && (near || w.row < 2)) cores.push({ at, r: (q) => axonR(Math.abs(q / k - a), w.r) * k, xs: [-3, -1.5, -0.7, -0.3, 0.3, 0.7, 1.5, 3].map((d) => (a + d) * k), sides: near ? 14 : 6 });
      if (!central && w.row < 2 && Math.abs(x) < 17 && !mine) { const q = own ? -0.45 : (rnd() - 0.5) * 2, [y, z] = at(x), r = w.r * k * 1.03; cells.push({ p: [x, y + Math.sin(q) * r, z + Math.cos(q) * r], spin: -q, s: [0.75, 0.3, 0.16] }); }
      if (w.row < 2 && Math.abs(w.y) < 58 && Math.abs(a) < 170) { const m = kit.add("Nó de Ranvier", bead, spark()), [y, z] = at(a * k); m.position.set(a * k, y, z); m.renderOrder = 4; glow.push({ m, k: Math.round((a - w.node) / STEP) + 2, row: i, r: w.r * k * 1.2, own: own && !a }); }
    });
  });
  // Uma das vizinhas tem a capa aberta: dá para ver as voltas da mielina e o axônio dentro dela.
  const axis = put(cut), hatch = { mid: 3, half: 1.75, wide: 1.25, turn: 0.22 }, thick = (coatR(45, cut.r) - axonR(45, cut.r)) * k - 0.003, around = (x: number, a: number, out: number): P3 => { const [y, z] = axis(x), r = coatR(off(x / k, cut.node), cut.r) * k + out; return [x, y + Math.sin(a) * r, z + Math.cos(a) * r]; };
  const { wall, plug, edge } = sleeve(around, (-20 + GAP) * k, (70 - GAP) * k, hatch, thick, { around: 36, along: 48, ends: 44 }), lid = new T.Group();
  kit.root.add(lid);
  cores.push({ at: axis, r: axonR(45, cut.r) * k, xs: grid(0.6, 5.4, 16), sides: 20 });
  kit.add("Bainha de mielina", threads(coats), kit.matter(cream, myelin));
  kit.joined("Bainha de mielina", wall.map((g) => ({ g })), kit.matter(cream, { ...myelin, both: true }));
  kit.add("Bainha de mielina", plug, kit.matter(cream, { ...myelin, both: true }), lid);
  opening(kit, lid, hatch.mid + hatch.half + 0.05, hatch.mid - hatch.half - 0.4);
  kit.joined("Voltas da mielina", Array.from({ length: 10 }, (_, i): Part => ({ g: surface(96, 1, (u, v) => { const [x, a] = edge(u); return around(x, a, (-thick * (i + v)) / 10); }), c: i % 2 ? "#fff6d2" : "#b98d3c" })), kit.matter("#ffffff", { both: true, soft: 0.5, tone: 0.03 }));
  kit.add("Axônio", threads(cores), kit.matter(amber, { soft: 0.6, grain: 5, tone: 0.1 }));
  if (cells.length) {
    kit.many("Célula de Schwann", new T.SphereGeometry(1.25, 14, 8), kit.matter("#e2b98a", { alpha: 0.7, soft: 0.9 }), cells).renderOrder = 2;
    kit.many("Núcleo da célula", new T.SphereGeometry(0.8, 12, 7), kit.matter("#6a4aa6", { grain: 5, tone: 0.3, soft: 0.6 }), cells);
    const c = cells.filter((q) => Math.abs(q.p[1]) < 0.8).reduce((a, b) => (Math.abs(b.p[0] - 4.5) < Math.abs(a.p[0] - 4.5) ? b : a));
    kit.mark("Célula de Schwann", c.p[0], c.p[1], c.p[2] + 0.1);
  } else {
    // No cérebro quem faz a mielina é o oligodendrócito, que abraça vários axônios ao mesmo tempo.
    const c: P3 = [-3.4, 1.75, 1.5], to = list.filter((w) => !w.row && w.y > -20 && w.y < 45);
    kit.joined("Oligodendrócito", [{ g: blob([0.72, 0.66, 0.6], 0.1, 3).translate(...c) }, ...to.map((w, i) => { const x = c[0] + (i - to.length / 2) * 1.15, [y, z] = put(w)(x); return { g: tube(curve([c, [c[0] + (i - to.length / 2) * 0.5, mix(c[1], y, 0.45), mix(c[2], z, 0.35) + 0.4], [x, y, z + w.r * k * 0.97]], 18), (q) => 0.17 * (1 - 0.4 * q), 8) }; })], kit.matter("#7fb7d8", { soft: 0.7, grain: 3, gloss: 0.3 }));
    kit.mark("Oligodendrócito", c[0], c[1], c[2] + 0.6);
  }
  kit.ticks.push((t, near) => {
    // O sinal só aparece nos nós: por isso ele anda rápido.
    for (const { m, k: n, row, r, own } of glow) {
      const f = spike(t + row * 0.53), on = Math.exp(-(((f * 5 - n) / 0.42) ** 2)) * (own ? 1 - smooth((near - 0.35) / 0.25) : 1);
      m.visible = on > 0.03;
      m.scale.set(0.26 + on * 0.1, r * (0.9 + on * 0.1), r * (0.9 + on * 0.1));
      (m.material as T.MeshPhysicalMaterial).opacity = on * 0.75;
    }
  });
  // Entre os axônios: colágeno fino, um capilar e, no fundo, mais do mesmo tecido.
  const rest = central ? "Tecido de apoio" : "Endoneuro", dip = (y: number) => 36 - Math.sqrt(36 * 36 - y * y);
  kit.add(rest, surface(30, 30, (u, v) => { const y = mix(17, -17, v); return [mix(-30, 30, u), y, -6.1 - dip(y) + 0.2 * Math.sin(y * 2 + u * 40)]; }), kit.matter("#a5845a", { grain: 0.8, tone: 0.2, bump: 0.3, soft: 0.4, both: true }));
  if (!central) kit.add(rest, threads(Array.from({ length: 240 }, (_, i): Thread => { const y = kit.between(-13, 13), z = kit.between(-3.2, 0) - dip(y), c = kit.between(-22, 22), l = kit.between(2, 5), slope = (rnd() - 0.5) * 0.16; return { at: (x) => [y + slope * (x - c) + wave(x / k) * k + 0.05 * Math.sin(x * 1.7 + i), z + 0.05 * Math.cos(x * 1.3 + i)], r: 0.026, xs: grid(c - l, c + l, 10), sides: 4 }; })), kit.matter("#f3dfcb", { soft: 0.6 }));
  const pipe = put({ y: PIPE * PITCH, z: -1.5 }), lane = line(80, (u) => { const x = mix(-27, 27, u); return [x, ...pipe(x)]; });
  kit.add("Capilar", tube(lane, 0.44, 16, { cap: 0 }), kit.matter("#f0a49a", { alpha: 0.36, soft: 1, both: true, gloss: 0.4 })).renderOrder = 3;
  kit.stream("Hemácia", redCell(0.36, 14, 7), kit.matter("#c5222b", { soft: 0.5, gloss: 0.35 }), lane, 32, 0.017, { spread: 0.03 });
  const own = put(list.find((w) => !w.row && !w.side)!), sheath = own(2.3), wire = axis(3.2);
  kit.mark("Bainha de mielina", 2.3, sheath[0] + 0.1, sheath[1] + 0.51);
  kit.mark("Nó de Ranvier", 0, 0, 0);
  kit.mark("Axônio", 3.2, wire[0] + 0.07, wire[1] + axonR(45, cut.r) * k);
  kit.mark("Capilar", 0.6, pipe(0.6)[0], pipe(0.6)[1] + 0.44);
  return kit;
}

/**
 * Fios do olfato: finos, sem mielina, encostados uns nos outros. O sinal corre sem pular, passando por cada pedaço da membrana.
 * `close` é a escala de dentro: um fio só, com os canais e o sódio entrando. Unidade: 100 nm (cada fio tem 2 de largura).
 */
export function fiosFinos(close = false) {
  const kit = new Kit(close ? 151 : 149), rnd = kit.rnd, far = close ? 34 : 150, step = 2.12, n = close ? 8 : 27, hatch = close ? { mid: 2.6, half: 2.3, wide: 1.15, turn: 0.25 } : { mid: 12, half: 9, wide: 1.15, turn: 0.25 }, lid = new T.Group();
  kit.unit = 1e-7;
  kit.haze = close ? 24 : 62;
  kit.back = "#2c2012";
  kit.root.add(lid);
  const at = (x: number, a: number, r: number): P3 => [x, Math.sin(a) * r, -1 + Math.cos(a) * r];
  // Os fios andam juntos em feixinhos redondos e seguem para fora da tela dos dois lados.
  const swell = (y: number) => { const q = y - Math.round(y / 35) * 35; return Math.sqrt(17.5 ** 2 - q * q) - 17.5; }, sway = (x: number) => (close ? 0 : 1.6 * (Math.cos(x * 0.04) - 1)), list: Thread[] = [];
  let open: { y: number; z: number; r: number } | undefined;
  for (let row = 0; row < (close ? 5 : 8); row++) for (let i = -n; i <= n; i++) {
    const own = !row && !i, y = own ? 0 : (i + (row % 2) * 0.5) * step + (rnd() - 0.5) * 0.12, z = (own ? -1 : swell(y) - 1 + (rnd() - 0.5) * 0.14) - row * 1.84, r = own ? 1 : kit.between(0.84, 1.02);
    if (own) continue;
    if (!row && i === -2) { open = { y, z, r }; continue; }
    list.push({ at: (x) => [y + sway(x), z], r, xs: grid(-far, far, close ? 12 : 26), sides: row ? 6 : close ? 24 : 10, arc: row ? [-2, 2] : undefined, c: vary("#ffffff", 0.14, rnd) });
  }
  const thin: Look = { grain: 3, tone: 0.09, bump: 0.12, rough: 0.42, soft: 0.6, gloss: 0.25 };
  kit.add("Fio do olfato", threads(list), kit.matter("#e2ad52", thin));
  // Um dos fios está aberto: por dentro passam os trilhos (microtúbulos), por onde a célula manda coisas até a ponta.
  const { y, z, r } = open!, { wall, lip, plug } = sleeve((x, a, out) => [x, y + sway(x) + Math.sin(a) * (r + out), z + Math.cos(a) * (r + out)], -far, far, hatch, 0.09, { around: 32, along: 40, ends: 30 });
  kit.joined("Fio do olfato", [...wall.map((g) => ({ g })), { g: lip, c: "#fff0cf" }], kit.matter("#e2ad52", { ...thin, both: true }));
  kit.add("Fio do olfato", plug, kit.matter("#e2ad52", { ...thin, both: true }), lid);
  opening(kit, lid, hatch.mid + hatch.half * 1.02, hatch.mid - hatch.half * 1.25);
  kit.add("Microtúbulo", threads(([[0, 0.42], [0.36, 0.2], [-0.38, 0.14], [0.14, -0.1], [-0.16, -0.32]] as P2[]).map(([u, v]): Thread => ({ at: (x) => [y + sway(x) + u, z + v], r: 0.12, xs: grid(hatch.mid - hatch.half * 1.3, hatch.mid + hatch.half * 1.3, 14), sides: 10 }))), kit.matter("#8fc27c", { soft: 0.6 }));
  const skin = kit.matter("#ebbb63", { grain: 3, tone: 0.07, bump: 0.12, rough: 0.4, soft: 0.65, gloss: 0.3, ...(close ? { pebble: [0.09, 0.5, 0.25] as [number, number, number] } : {}) });
  kit.add("Fio do olfato", threads([{ at: (x) => [sway(x), -1], r: 1, xs: grid(-far, far, 60), sides: close ? 64 : 24 }]), skin);
  // O sinal: uma onda que corre pela membrana inteira, sem intervalos.
  const long = close ? 2.6 : 9, glow = kit.add("Impulso", surface(24, 40, (u, v) => at(mix(-long, long, u), v * TAU, 1.03 + 0.05 * Math.sin(u * Math.PI))), kit.matter("#7fe3ff", { alpha: 0.5, glow: 1, tone: 0, both: true }));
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
  kit.ticks.push((t) => { glow.position.set(home(t), sway(home(t)), 0); });
  kit.mark("Fio do olfato", close ? 1.4 : 5, sway(5), 0);
  kit.mark("Microtúbulo", hatch.mid, y + sway(hatch.mid), z + 0.54);
  if (close) kit.mark("Canal de sódio", 0, 0, 0.05);
  return kit;
}

/** Dentro: o nó de Ranvier, onde a membrana fica nua e cheia de canais. No cérebro (`central`) não há célula de Schwann. Unidade: 100 nm. */
export function no(central = false) {
  // As mesmas contas da cena de fora, agora dez vezes maiores: 1 µm são 10 unidades.
  const kit = new Kit(113), rnd = kit.rnd, R = axonR(0, OWN) * 10, cz = -R, half = GAP * 10, layers = 26, far = 80, cut = 24, open: P2 = [1.3, TAU - 1.55], lid = new T.Group();
  kit.unit = 1e-7;
  kit.haze = 46;
  kit.back = "#33251a";
  kit.root.add(lid);
  const at = (x: number, a: number, r: number): P3 => [x, Math.sin(a) * r, cz + Math.cos(a) * r], thin = (x: number) => axonR(Math.abs(x) / 10, OWN) * 10, outer = (x: number) => coatR(Math.abs(x) / 10, OWN) * 10;
  // Axônio: a membrana atravessa a cena; ele é mais fino no nó.
  const skin = kit.matter("#e0ab4d", { grain: 2.2, tone: 0.08, bump: 0.2, rough: 0.42, soft: 0.6, gloss: 0.25, pebble: [0.26, 0.45, 0.25] });
  const pipe = (x0: number, x1: number, n: number, bend = 1) => surface(n, 96, (u, v) => { const x = mix(x0, x1, u ** bend); return at(x, Math.PI - v * TAU, thin(x)); });
  kit.joined("Membrana do axônio", [{ g: pipe(half, far, 70, 1.6) }, { g: pipe(-far, -half, 30) }], skin);
  kit.add("Membrana do axônio", pipe(-half, half, 30), kit.matter("#e0ab4d", { grain: 2.2, tone: 0.08, bump: 0.2, rough: 0.42, soft: 0.6, gloss: 0.25, pebble: [0.02, 0.6, 0.3] }));
  // Mielina dos dois lados. À direita ela foi aberta, para contar as voltas.
  const look: Look = { grain: 0.7, tone: 0.05, bump: 0.08, rough: 0.34, soft: 0.7, gloss: 0.4, both: true };
  const ring = (x0: number, x1: number, a0: number, a1: number, bend = 1, nx = 40, na = 90) => surface(nx, na, (u, v) => { const x = mix(x0, x1, u ** bend); return at(x, mix(a0, a1, v), outer(x)); });
  kit.joined("Bainha de mielina", [{ g: ring(-half, -far, Math.PI, Math.PI * 3, 1.7, 60) }, { g: ring(half, cut, Math.PI, Math.PI * 3, 1.3) }, { g: ring(cut, far, open[0], open[1]) }], kit.matter("#f4e6b6", look));
  kit.add("Bainha de mielina", ring(cut, far, open[1] - TAU, open[0]), kit.matter("#f4e6b6", look), lid);
  opening(kit, lid, far + 1, cut - 7);
  // As voltas aparecem no corte: cada par é uma camada de membrana enrolada.
  const leaves: Part[] = [], level = (x: number, q: number) => mix(thin(x) + 0.25, outer(x), q);
  for (let i = 0; i < layers * 2; i++) {
    const k0 = i / (layers * 2), k1 = (i + 1) / (layers * 2), c = i % 2 ? "#fff6d2" : "#b98d3c";
    leaves.push({ g: surface(70, 1, (u, v) => at(cut, mix(open[1] - TAU, open[0], u), level(cut, mix(k0, k1, v)))), c });
    for (const a of open) leaves.push({ g: surface(24, 1, (u, v) => { const x = mix(cut, far, u); return at(x, a, level(x, mix(k0, k1, v))); }), c });
  }
  kit.joined("Voltas da mielina", leaves, kit.matter("#ffffff", { both: true, soft: 0.5, tone: 0.03 }));
  // Alças: onde cada volta termina e se prende no axônio. As de fora são as que chegam mais perto do nó.
  const loops: Part[] = [];
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const x = s * (half + 0.4 + i * 0.86); loops.push({ g: tube(Array.from({ length: 72 }, (_, k): P3 => at(x, (k / 72) * TAU, outer(x) + 0.05)), 0.46, 8, { closed: true }), c: vary("#ffffff", 0.12, rnd) }); }
  kit.joined("Alça da mielina", loops, kit.matter("#ecd08a", { soft: 0.7, gloss: 0.3, grain: 2 }));
  // Canais de sódio, apertados no nó: perto de mil por milésimo de milímetro quadrado. Os vizinhos da chegada são os mesmos da cena de dentro.
  const gates: Item[] = AROUND.map(([x, y], i) => ({ p: at(x / 100, Math.asin(y / 100 / R), R + 0.02), x: [0, 0, 1], spin: i, c: vary("#ffffff", 0.18, rnd) })), more: Item[] = [];
  for (let i = 0; i < 3900; i++) { const x = kit.between(-half + 0.2, half - 0.2), a = kit.between(-1.4, 1.4), p = at(x, a, R + 0.02), d = Math.hypot(p[0], p[1]); if (d > 0.48) (d < 2 ? gates : more).push({ p, x: [0, Math.sin(a), Math.cos(a)], spin: rnd() * 6, c: vary("#ffffff", 0.18, rnd) }); }
  gates.push({ p: [0, 0, 0.02], x: [0, 0, 1], spin: 0.4 });
  const blue = kit.matter("#5aa9e6", { soft: 0.6, grain: 24, glow: 0.12 });
  kit.many("Canal de sódio", join([0, 1, 2, 3].map((i) => ({ g: blob([0.04, 0.021, 0.021], 0.12, i, 9, 7).translate(0.02, Math.cos((i * Math.PI) / 2 + 0.78) * 0.028, Math.sin((i * Math.PI) / 2 + 0.78) * 0.028) }))), blue, gates);
  kit.many("Canal de sódio", new T.OctahedronGeometry(0.056), kit.matter("#4fa6ee", { soft: 0.6, tone: 0, glow: 0.35 }), more);
  // Dedos da célula de Schwann cobrindo o nó, afastados do centro.
  if (!central) kit.joined("Célula de Schwann", Array.from({ length: 34 }, (_, i) => { const s = i % 2 ? 1 : -1, a = mix(-1.45, 1.45, (i + rnd() * 0.8) / 34), away = Math.abs(a) < 0.32 ? 0 : 1, x = s * (half + 4.6); return { g: tube(curve([at(x, a, outer(x) - 0.1), at(s * (half + 1.6), a, R + 2.6), at(s * mix(4.4, 0.8, away), a + 0.05, R + 1.5)], 16), (k) => 0.36 * (1 - 0.5 * k), 8), c: vary("#ffffff", 0.14, rnd) }; }), kit.matter("#e2a878", { soft: 0.8, gloss: 0.3 }));
  // O impulso: a membrana se acende quando o sódio entra.
  const wash = kit.add("Impulso", surface(16, 60, (u, v) => at(mix(-half, half, u), mix(-1.6, 1.6, v), R + 0.09)), kit.matter("#7fe3ff", { alpha: 0.5, glow: 1, both: true, tone: 0 }));
  wash.renderOrder = 5;
  const ions = kit.many("Sódio (Na⁺)", new T.SphereGeometry(0.03, 8, 6), kit.matter("#b98cff", { glow: 0.5, tone: 0 }), Array.from({ length: 420 }, () => ({ p: [0, 0, 0] as P3 }))), seat = Array.from({ length: ions.count }, () => [kit.between(-half + 0.4, half - 0.4), kit.between(-0.5, 0.5), rnd()]), mat = new T.Matrix4();
  kit.ticks.push((t) => {
    const f = spike(t, 3.2), on = Math.exp(-(((f - 0.3) / 0.1) ** 2));
    wash.visible = on > 0.02;
    (wash.material as T.MeshPhysicalMaterial).opacity = on * 0.42;
    seat.forEach(([x, a, s], i) => { const g = (f * 1.4 - 0.32 + (s - 0.5) * 0.24) / 0.4, k = Math.min(1, Math.max(0, g)), r = R + mix(1.2 + s * 2.6, -0.5, k), p = at(x, a, r); ions.setMatrixAt(i, mat.makeTranslation(p[0], p[1], p[2])); });
    ions.instanceMatrix.needsUpdate = true;
  });
  // Em volta da fibra: colágeno fino, as fibras vizinhas e o tecido do fundo.
  const rest = central ? "Tecido de apoio" : "Endoneuro";
  kit.add(rest, surface(20, 20, (u, v) => [mix(-190, 190, u), mix(190, -190, v), -78 + 5 * Math.sin(u * 23 + v * 9)]), kit.matter("#94693c", { grain: 0.09, tone: 0.24, bump: 0.35, soft: 0.1, rough: 0.95, both: true }));
  kit.add(rest, threads(Array.from({ length: 230 }, (_, i): Thread => { const s = i % 2 ? 1 : -1, y = s * kit.between(17, 80), z = kit.between(-74, -40) + 0.2 * Math.max(0, Math.abs(y) - 50), slope = (rnd() - 0.5) * 0.3; return { at: (x) => [y + slope * x + 0.8 * Math.sin(x * 0.07 + i), z + 0.6 * Math.cos(x * 0.06 + i)], r: kit.between(0.22, 0.34), xs: grid(-90, 95, 16), sides: 5, c: vary("#ffffff", 0.18, rnd) }; })), kit.matter("#f0d9c0", { soft: 0.6, tone: 0.04 }));
  kit.add("Bainha de mielina", threads([[116, -34, 42], [-113, -30, 40], [58, -118, 46], [-60, -116, 44]].map(([y, z, r]): Thread => ({ at: () => [y, z], r, xs: grid(-190, 190, 6), sides: 40 }))), kit.matter("#f4e6b6", { ...look, both: false }));
  kit.mark("Canal de sódio", 0.02, 0, 0.06);
  kit.mark("Membrana do axônio", 34, ...(at(34, -0.1, thin(34)).slice(1) as P2));
  kit.mark("Alça da mielina", half + 1.26, ...(at(half + 1.26, -0.42, outer(half + 1.26) + 0.5).slice(1) as P2));
  kit.mark("Voltas da mielina", cut, ...(at(cut, 0.25, level(cut, 0.6)).slice(1) as P2));
  kit.mark("Bainha de mielina", -20, ...(at(-20, 0, outer(-20)).slice(1) as P2));
  return kit;
}

/** Canais vizinhos do da chegada, em nm: aparecem no mesmo lugar na cena do nó e na da membrana. */
const AROUND: P2[] = [[-31, 13], [-24, -21], [-3, 32], [25, 25], [36, -9], [11, -31], [-45, -40], [-52, 34], [52, 38], [47, -42]];
export type Gate = "sodio" | "bomba" | "glicose" | "receptor" | "ureia" | "agua" | "membrana";
/** Molécula: a membrana, com uma mordida que mostra as duas camadas e a proteína que deixa passar. Unidade: 1 nm. */
export function canal(kind: Gate = "sodio") {
  const kit = new Kit(127), rnd = kit.rnd, acid = kind === "bomba", sweet = kind === "glicose", wet = kind === "agua", plain = kind === "membrana", volt = kind === "sodio", lid = new T.Group();
  kit.unit = 1e-9;
  kit.haze = 58;
  kit.back = acid ? "#2a1a16" : volt ? "#2b1f17" : "#14222d";
  kit.root.add(lid);
  // Fosfolipídios: cabeça que gosta de água para fora, duas caudas de gordura para dentro. A membrana segue para fora da tela por todos os lados.
  const heads: Item[] = [], tails: Item[] = [], cap: Item[] = [], core = plain ? 0.3 : volt ? 4.7 : 2.45, s = 0.82, [bx, by] = volt ? [15, 11.5] : [13, 9], sheet = (y: number, x: number) => 0.35 * Math.sin(y * 0.09) + 0.2 * Math.sin(x * 0.11);
  const zero = sheet(0, 0);
  for (let i = -21; i <= 25; i++) for (let j = -23; j <= 23; j++) {
    const x = i * s - 0.2 - rnd() * 0.25, y = (j + (Math.abs(i) % 2) * 0.5) * s + (rnd() - 0.5) * 0.25, d = Math.hypot(x, y), e = Math.hypot(x / bx, y / by), bit = x > -0.1 && e < 1;
    if (Math.hypot(x - 2, y) > 18.4 || d < core) continue;
    // Na beirada do corte aparecem as duas camadas e as caudas.
    const rim = x > 0 ? e < 1.3 : x > -3.4 && Math.abs(y) < by + 1.5;
    for (const side of [1, -1]) {
      if (side < 0 && (bit || (!rim && d > core + 3))) continue;
      const z = side * 1.95 + sheet(y, x) - zero + (rnd() - 0.5) * 0.2;
      (bit ? cap : heads).push({ p: [x, y, z], c: vary("#ffffff", 0.14, rnd) });
      if (!bit && (rim || d < core + 2)) for (const q of [-0.16, 0.16]) tails.push({ p: [x + (rnd() - 0.5) * 0.12, y + q, z - side * 0.98], x: [(rnd() - 0.5) * 0.22, (rnd() - 0.5) * 0.22, side], s: [1.5, 1, 1] });
    }
  }
  const tone = "#f0a257", headLook: Look = { soft: 0.6, grain: 2, tone: 0.06, gloss: 0.25 };
  kit.crowd("Fosfolipídio", (fine) => new T.SphereGeometry(0.42, fine ? 12 : 7, fine ? 9 : 5), kit.matter(tone, headLook), heads, 7);
  kit.many("Fosfolipídio", new T.SphereGeometry(0.42, 7, 5), kit.matter(tone, headLook), cap, lid);
  kit.add("Fosfolipídio", surface(44, 96, (u, v) => { const q = mix(17.7, 90, u ** 1.7), a = v * TAU, x = 2 + Math.cos(a) * q, y = Math.sin(a) * q; return [x, y, 2.2 + sheet(y, x) - zero]; }), kit.matter(tone, { ...headLook, pebble: [0.62, 0.95, 0.42], both: true }));
  kit.crowd("Cauda de gordura", (fine) => new T.CapsuleGeometry(0.115, 1, fine ? 3 : 1, fine ? 6 : 4).rotateZ(Math.PI / 2), kit.matter("#f3dfa0", { soft: 0.5, tone: 0 }), tails, 7);
  // Pela mordida se vê o lado de dentro da célula: líquido e a malha de fios que segura a membrana.
  kit.add("Citoplasma", surface(6, 6, (u, v) => [mix(-95, 95, u), mix(95, -95, v), -30]), kit.matter(acid ? "#8a5a4c" : volt ? "#8c6540" : "#3f6076", { grain: 0.12, tone: 0.3, bump: 0.2, soft: 0.3, both: true }));
  kit.joined("Citoplasma", Array.from({ length: 34 }, (_, i): Part => { const x = kit.between(-14, 24), y = kit.between(-20, 20), z = kit.between(-24, -8), a = rnd() * 3.14, l = kit.between(9, 18); return { g: tube(line(14, (q) => { const m = (q - 0.5) * l; return [x + m * Math.cos(a), y + m * Math.sin(a) + 0.7 * Math.sin(q * 11 + i), z + 0.8 * Math.sin(q * 7 + i * 2)]; }), 0.42, 6), c: vary("#ffffff", 0.2, rnd) }; }), kit.matter(volt ? "#c79a62" : acid ? "#b98270" : "#7fa3b5", { soft: 0.5, grain: 1.2 }));
  // Proteína: hélices que atravessam a membrana em volta de uma passagem. A frente fica aberta.
  const tints = ["#5fa8e8", "#7bc8d8", "#6f86df", "#8fb4f2"], domains: T.Group[] = [];
  if (!plain) for (let q = 0; q < 4; q++) {
    const g = new T.Group(), a0 = Math.PI * (volt ? 0.25 + q * 0.5 : 0.32 + q * 0.45), parts: { g: T.BufferGeometry; c: T.Color }[] = [];
    kit.root.add(g);
    domains.push(g);
    for (let h = 0; h < 6; h++) {
      // No canal de sódio, duas hélices de cada parte forram a passagem e as outras quatro, mais longe, sentem a voltagem.
      const ring = h < 2 ? 0 : 1, turn = a0 + (ring ? (h - 3.5) * 0.24 : (h - 0.5) * (volt ? 0.7 : 0.36)), r = ring ? 1.95 : volt ? 1.2 : 1.02, b0 = h * (Math.PI / 2) + 0.4 + a0;
      const c: P2 = volt && ring ? [Math.cos(a0) * 3.4 + Math.cos(b0) * 0.68, Math.sin(a0) * 3.4 + Math.sin(b0) * 0.68] : [Math.cos(turn) * r, Math.sin(turn) * r], a = Math.atan2(c[1], c[0]), lean = ring ? (volt ? 0.04 : 0.16) : 0.32;
      if (c[0] > 0.55) continue;
      const wind: P3[] = Array.from({ length: 74 }, (_, k) => { const f = k / 73, z = mix(-2.9, 3.1, f), b = k * 0.62, open = (z > 0 ? 1 : -0.4) * lean * (z / 3); return [c[0] * (1 + open) + Math.cos(b) * 0.25 - Math.sin(a) * z * 0.12, c[1] * (1 + open) + Math.sin(b) * 0.25 + Math.cos(a) * z * 0.12, z]; });
      parts.push({ g: tube(wind, 0.135, 7), c: vary(tints[q], 0.16, rnd) });
    }
    // Alças que ligam uma hélice à outra, por fora e por dentro.
    for (let h = 0; h < 3; h++) { const a = a0 + (h - 1) * 0.42, r = volt ? 2.7 : 1.7, k = volt ? 1.45 : 1; if (Math.cos(a) * r < 0.5) parts.push({ g: blob([0.62 * k, 0.6 * k, 0.5], 0.25, h + q, 16, 12).translate(Math.cos(a) * r, Math.sin(a) * r, h % 2 ? -3.3 : 3.35), c: vary(tints[q], 0.2, rnd) }); }
    if (parts.length) kit.joined(name(kind), parts, kit.matter("#ffffff", { soft: 0.55, gloss: 0.3, grain: 2, tone: 0.05 }), g);
  }
  // Fechada, a proteína aparece inteira; e, no nó, há outras iguais por perto.
  const petal = (x: number, y: number, a: number, big: number, i: number): Part => ({ g: blob([1.55 * big, 1.5 * big, 3.1], 0.16, i, 14, 10).translate(x + Math.cos(a) * 2.7 * big, y + Math.sin(a) * 2.7 * big, 0.25), c: vary(tints[i % 4], 0.16, rnd) });
  if (!plain) kit.joined(name(kind), [petal(0, 0, 0.785, volt ? 1 : 0.55, 0), petal(0, 0, -0.785, volt ? 1 : 0.55, 3)], kit.matter("#ffffff", { soft: 0.55, gloss: 0.3, grain: 2, tone: 0.05 }), lid);
  if (volt) kit.joined(name(kind), AROUND.flatMap(([x, y], i) => [0, 1, 2, 3].map((q) => petal(x, y, i + q * 1.571, 1, q))), kit.matter("#ffffff", { soft: 0.55, gloss: 0.3, grain: 2, tone: 0.05 }));
  opening(kit, lid, bx + 0.5, -bx * 0.09);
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
    const items = Array.from({ length: count }, (): Item => ({ p: [kit.between(-30, z0 < 0 ? 22 : 34), kit.between(-30, 30), kit.between(z0, z1)] })), m = kit.many(label, new T.SphereGeometry(r, 12, 9), kit.matter(color, { soft: 0.6, gloss: 0.4, tone: 0 }), items), mat = new T.Matrix4();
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
    const drop = join([{ g: new T.SphereGeometry(0.15, 8, 6), c: "#e8483d" }, { g: new T.SphereGeometry(0.1, 6, 4).translate(0.1, 0.08, 0), c: "#f2f5f7" }, { g: new T.SphereGeometry(0.1, 6, 4).translate(-0.1, 0.08, 0), c: "#f2f5f7" }]), coat = kit.matter("#ffffff", { soft: 0.6, gloss: 0.4, tone: 0 });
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
  if (!plain) kit.mark(name(kind), ...((volt ? [-1.9, 2.5, 3.2] : [-0.6, 1.7, 1.2]) as P3));
  kit.mark("Fosfolipídio", -0.3, plain ? -0.4 : volt ? 7.4 : 4.6, 2.1);
  kit.mark("Cauda de gordura", -0.3, plain ? -2.2 : volt ? -6.8 : 4.9, 0.4);
  kit.follow(stream.name, stream, 0.1, 0, 0);
  return kit;
}
const name = (k: Gate) => ({ sodio: "Canal de sódio", bomba: "Bomba de ácido", glicose: "Transportador de glicose", receptor: "Receptor", ureia: "Canal de ureia", agua: "Aquaporina", membrana: "Membrana da célula" })[k];
