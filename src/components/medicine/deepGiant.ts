import * as T from "three";
import { shellUp } from "./deepFibre";
import { Kit, blob, curve, join, matrixOf, mix, slab, smooth, surface, tube, vary, type Item, type P2, type P3 } from "./deepKit";

/** Moléculas grandes, inteiras. Unidade: 1 nm. */
type Part = { g: T.BufferGeometry; c?: T.Color | string };
const start = (seed: number, back = "#0b141c", haze = 58) => { const kit = new Kit(seed); kit.unit = 1e-9; kit.haze = haze; kit.back = back; return kit; };
/** Bolinha redonda por todos os lados. Mesmo a mais simples tem o sombreado liso. */
const ball = (r: number, detail: number) => {
  const g = new T.IcosahedronGeometry(r, detail), p = g.attributes.position as T.BufferAttribute, n = g.attributes.normal as T.BufferAttribute;
  for (let i = 0; i < p.count; i++) n.setXYZ(i, p.getX(i) / r, p.getY(i) / r, p.getZ(i) / r);
  return g;
};
/** Molécula de água, da mais redonda (2) à mais simples (-1). A de número -2 é só para o que fica fora da tela. */
const drop = (level: number) => level < -1 ? join([{ g: new T.OctahedronGeometry(0.17), c: "#e8483d" }, ...[1, -1].map((s) => ({ g: new T.OctahedronGeometry(0.11).translate(0.11 * s, 0.09, 0), c: "#f2f5f7" }))]) : join([{ g: ball(0.15, Math.max(0, level)), c: "#e8483d" }, ...[1, -1].map((s) => ({ g: (level < 0 ? new T.OctahedronGeometry(0.1) : ball(0.1, level > 1 ? 1 : 0)).translate(0.1 * s, 0.08, 0), c: "#f2f5f7" }))]);
/** Peças soltas que balançam no lugar, como tudo o que está na água. */
export function drift(kit: Kit, name: string, g: T.BufferGeometry, color: string, items: Item[], amp = 0.35, look = {}) {
  if (!items.length) return undefined;
  const m = kit.many(name, g, kit.matter(color, { soft: 0.7, gloss: 0.35, tone: 0.03, ...look }), items), mat = new T.Matrix4();
  kit.ticks.push((t) => { for (let i = 0; i < items.length; i++) { const it = items[i]; m.setMatrixAt(i, matrixOf({ ...it, p: [it.p[0] + amp * Math.sin(t * 0.9 + i), it.p[1] + amp * Math.cos(t * 0.7 + i * 2), it.p[2] + amp * Math.sin(t * 0.8 + i * 3)], spin: (it.spin ?? 0) + t * 0.4 }, mat)); } m.instanceMatrix.needsUpdate = true; });
  return m;
}
const spread = (kit: Kit, count: number, x: P2, y: P2, z: P2, ok: (p: P3) => boolean = () => true, s?: number): Item[] => { const out: Item[] = []; for (let i = 0; i < count * 3 && out.length < count; i++) { const p: P3 = [kit.between(...x), kit.between(...y), kit.between(...z)]; if (ok(p)) out.push({ p, x: [kit.rnd() - 0.5, kit.rnd() - 0.5, kit.rnd() - 0.5], s }); } return out; };
const eye: P3 = [0.6403, 0.3429, 0.6873], right: P3 = [0.7317, 0, -0.6816], above: P3 = [-0.2337, 0.9394, -0.2509];
/** Quantos pontos da tela do tablet ocupa uma peça de `size` nm posta em `p`, numa vista de `tall` nm de altura. Zero: fica fora da tela, em pé ou deitada. O que só aparece com a tela deitada conta menos. */
const seen = (p: P3, size: number, tall: number) => {
  const on = (v: P3) => p[0] * v[0] + p[1] * v[1] + p[2] * v[2], k = 1 - on(eye) / (tall * 1.866), h = (tall / 2) * k + size, side = Math.abs(on(right)) / h;
  return k < 0.04 || side > 2.1 || Math.abs(on(above)) > h ? 0 : (size / (tall * k)) * (side > 1 ? 600 : 1024);
};
/** Água em volta de tudo: quanto maior a molécula aparece na tela, mais redonda ela é. Devolve o grupo da que está mais perto de `at`. */
const sea = (kit: Kit, items: Item[], amp = 0.25, { tall = 40, at = [0, 0, 0] as P3, still = false, round = 7 } = {}) => {
  const level = (i: Item) => { const px = seen(i.p, 0.3, tall); return !px ? -2 : px > 26 ? 2 : px > round ? 1 : still && px < 9 ? -1 : 0; }, away = (i: Item) => Math.hypot(i.p[0] - at[0], i.p[1] - at[1], i.p[2] - at[2]);
  let best: T.InstancedMesh | undefined, least = Infinity;
  for (const n of [2, 1, 0, -1, -2]) {
    const some = items.filter((i) => level(i) === n), m = still ? some.length ? kit.many("Água", drop(n), kit.matter("#ffffff", { soft: 0.7, tone: 0 }), some) : undefined : drift(kit, "Água", drop(n), "#ffffff", some, amp), d = Math.min(...some.map(away));
    if (m && d < least) { best = m; least = d; }
  }
  return best;
};
const water = (kit: Kit, count: number, ok?: (p: P3) => boolean, z: P2 = [-14, 14], x: P2 = [-20, 6]) => { const m = sea(kit, spread(kit, count, x, [-22, 22], z, ok), 0.25, { at: [1, 3, 3] }); if (m) kit.follow("Água", m, 1, 3, 3); return m; };
/** Lugares atrás da chegada, vistos da parada, que enchem a tela inteira (em pé ou deitada): camadas de `near` a `far` de fundura, a uns `step` um do outro. `tall` é a altura da vista. */
const yonder = (kit: Kit, near: number, far: number, step: number, tall: number, ok: (p: P3) => boolean = () => true): P3[] => {
  const out: P3[] = [];
  for (let d = near, n = 0; d <= far; d += step * 0.85, n++) {
    const h = (tall / 2) * (1 + d / (tall * 1.866)) + step * 0.6;
    for (let i = -Math.ceil((h * 1.45) / step); i * step <= h * 1.45; i++) for (let j = -Math.ceil(h / step); j * step <= h; j++) {
      const a = (i + (n % 2) * 0.5 + (kit.rnd() - 0.5) * 0.4) * step, b = (j + (i % 2 ? 0.5 : 0) + (kit.rnd() - 0.5) * 0.4) * step, c = d + (kit.rnd() - 0.5) * step * 0.5, p = [0, 1, 2].map((q) => a * right[q] + b * above[q] - c * eye[q]) as P3;
      if (ok(p)) out.push(p);
    }
  }
  return out;
};
const loosely = (kit: Kit, p: P3, more: Partial<Item> = {}): Item => ({ p, x: [kit.rnd() - 0.5, kit.rnd() - 0.5, kit.rnd() - 0.5], spin: kit.rnd() * 6.28, ...more });
/** Água do fundo: a mesma molécula, parada. */
const mist = (kit: Kit, list: P3[], tall = 40) => sea(kit, list.map((p) => loosely(kit, p, { s: 1.12 })), 0, { tall, still: true, round: 15 });
/** Duas camadas de fosfolipídios com o meio em z = `mid`. */
export function bilayer(kit: Kit, mid: number, { X = 40, Y = 44, single = false, skip = (_x: number, _y: number): boolean => false, x0 = 0, tint = "#f0a257" } = {}) {
  const heads: Item[] = [], far: Item[] = [], tails: Item[] = [], rnd = kit.rnd, s = 0.82;
  for (let i = 0; i * s < X; i++) for (let j = Math.floor(-Y / s); j * s < Y; j++) {
    const x = x0 - i * s - 0.2 - rnd() * 0.25, y = (j + (i % 2) * 0.5) * s + (rnd() - 0.5) * 0.25, d = Math.hypot(x, y);
    if (skip(x, y)) continue;
    for (const side of single ? [1] : [1, -1]) { if (side < 0 && i > 5 && d > 8) continue; (d < 14 || i < 2 ? heads : far).push({ p: [x, y, mid + side * 1.95 + (rnd() - 0.5) * 0.2], c: vary("#ffffff", 0.14, rnd) }); if (i < 3 || d < 6) for (const q of [-0.16, 0.16]) tails.push({ p: [x + (rnd() - 0.5) * 0.12, y + q, mid + side * 0.97], x: [(rnd() - 0.5) * 0.22, (rnd() - 0.5) * 0.22, side], s: [1.5, 1, 1] }); }
  }
  const tone = kit.matter(tint, { soft: 0.6, grain: 2, tone: 0.06, gloss: 0.25 });
  if (heads.length) kit.crowd("Fosfolipídio", (fine) => new T.SphereGeometry(0.42, fine ? 11 : 7, fine ? 8 : 5), tone, heads, 7);
  if (far.length) kit.many("Fosfolipídio", new T.SphereGeometry(0.45, 5, 4), tone, far);
  kit.many("Cauda de gordura", new T.CapsuleGeometry(0.115, 1, 1, 5).rotateZ(Math.PI / 2), kit.matter("#f3dfa0", { soft: 0.5, tone: 0 }), tails);
}
/** Uma cadeia de contas ao longo de um caminho. */
const beads = (path: P3[], count: number, s: number, color: (i: number) => string): Item[] => Array.from({ length: count }, (_, i) => { const f = (i / Math.max(1, count - 1)) * (path.length - 1), j = Math.min(path.length - 2, Math.floor(f)), u = f - j; return { p: [0, 1, 2].map((k) => mix(path[j][k], path[j + 1][k], u)) as P3, s, c: color(i) }; });
/** Proteína grande em relevo: uma massa redonda feita de muitos caroços. */
function lump(center: P3, radii: P3, seed: number, grain = 1.15): Part {
  const g = blob(radii, 0.13, seed, 46, 34), p = g.attributes.position, v = new T.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 1 + 0.045 * Math.sin(v.x * 2.1 * grain + seed) * Math.sin(v.y * 1.9 * grain) + 0.04 * Math.sin(v.z * 2.3 * grain + v.x * 1.3); p.setXYZ(i, v.x * k + center[0], v.y * k + center[1], v.z * k + center[2]); }
  g.computeVertexNormals();
  return { g };
}

/** Ribossomo montando uma proteína, letra por letra. */
export function ribossomo() {
  const kit = start(901, "#120f1d", 64), rnd = kit.rnd, big = kit.matter("#6f8fd6", { grain: 0.9, tone: 0.18, bump: 0.5, soft: 0.55, pebble: [1.5, 0.7, 0.3] }), small = kit.matter("#8fcf9f", { grain: 0.9, tone: 0.18, bump: 0.5, soft: 0.55, pebble: [1.5, 0.7, 0.3] });
  // Subunidade grande embaixo, pequena em cima; o RNA mensageiro passa entre as duas.
  kit.joined("Subunidade grande", [lump([-10.5, 0.5, -3.4], [9.2, 11.2, 8.6], 3), lump([-7.6, 9.4, 1.2], [3, 2.6, 3], 8), lump([-7.4, -9.2, 1.4], [2.8, 2.6, 3.2], 11), lump([-6, 1.5, 3.8], [2.4, 2.2, 2.2], 14)], big);
  kit.joined("Subunidade pequena", [lump([-10.2, -0.5, 13.6], [6.6, 9.8, 5.4], 5), lump([-7.4, 8.8, 15.4], [3.6, 3.4, 3.6], 21)], small);
  // RNA mensageiro: letras em fila, que andam três de cada vez.
  const line = curve([[-9, -32, 13], [-5, -19, 8.6], [-2.4, -8, 7.4], [-2.0, 0, 7.2], [-2.4, 8, 7.5], [-5.4, 19, 9], [-10, 32, 14]], 160), n = 150, letters = ["#f0b24a", "#e8705a", "#6fc0e8", "#a4d86a"], code = Array.from({ length: 400 }, () => letters[Math.floor(rnd() * 4)]);
  kit.add("RNA mensageiro", tube(line, 0.26, 7), kit.matter("#f3d08a", { soft: 0.6 }));
  const ink = kit.many("RNA mensageiro", new T.CapsuleGeometry(0.2, 0.62, 3, 7).rotateX(Math.PI / 2), kit.matter("#ffffff", { soft: 0.6, tone: 0 }), beads(line, n, 1, (i) => code[i])), mat = new T.Matrix4(), hop = (t: number) => { const s = t / 1.6, k = Math.floor(s); return (k + smooth((s - k - 0.55) / 0.35)) * 3; };
  kit.ticks.push((t) => { const at = hop(t) % 3, len = line.length - 1; for (let i = 0; i < n; i++) { const f = (((i - at) / (n - 1)) * len + len) % len, j = Math.floor(f), u = f - j, a = line[j], b = line[Math.min(len, j + 1)]; ink.setMatrixAt(i, mat.makeTranslation(mix(a[0], b[0], u) + 0.1, mix(a[1], b[1], u), mix(a[2], b[2], u) - 0.45)); } ink.instanceMatrix.needsUpdate = true; });
  // Três RNAs transportadores, cada um com um aminoácido na ponta.
  const carry: Part[] = [], load: Item[] = [], stem = (y: number) => curve([[-1.7, y, 6.6], [-1.4, y - 0.5, 5.2], [-1.0, y + 0.7, 3.4], [-1.2, y + 0.2, 2.0], [-0.9, y * 0.6, 0.9]], 90);
  for (const [y, c] of [[2.6, "#f08a9a"], [0, "#f2a0b4"], [-2.6, "#dd7f98"]] as [number, string][]) for (const s of [0, Math.PI]) carry.push({ g: tube(stem(y).map((p, i): P3 => [p[0] + Math.cos(i * 0.42 + s) * 0.72, p[1] + Math.sin(i * 0.42 + s) * 0.72, p[2]]), 0.24, 7), c });
  kit.joined("RNA transportador", carry, kit.matter("#ffffff", { soft: 0.6, gloss: 0.3 }));
  // A proteína nova: uma conta por aminoácido. Ela sai por baixo, já se enrolando.
  const chain = curve([[-0.9, 0.1, 1.5], [-0.3, -0.1, 0.7], [0, 0, 0], [-0.2, 0.4, -1.2], [-0.4, 0.1, -3], [-0.5, -0.4, -5.4], [-0.3, 0, -8], [-0.2, 0.6, -10.6]], 90), tones = ["#ffd76a", "#ff9f6a", "#8fd08a", "#7fc6ee", "#d9a0ee"], coil: P3[] = Array.from({ length: 70 }, (_, i) => { const a = i * 0.62; return [-0.2 + Math.cos(a) * 0.55 - 0.012 * i, 0.6 + Math.sin(a) * 0.55 + 0.03 * i, -10.6 - i * 0.092]; }), long = [...chain, ...coil];
  load.push(...beads(long, 98, 0.26, (i) => tones[(i * 7) % 5]));
  const row = kit.many("Aminoácido", new T.SphereGeometry(1, 13, 10), kit.matter("#ffffff", { soft: 0.65, gloss: 0.4, tone: 0 }), load);
  kit.add("Proteína nova", tube(long, 0.1, 6), kit.matter("#f4e6c0", { soft: 0.6 }));
  kit.ticks.push((t) => { const s = t / 1.6, k = smooth((s - Math.floor(s) - 0.55) / 0.35), len = long.length - 1; for (let i = 0; i < load.length; i++) { const f = Math.min(len - 0.01, ((i + k) / (load.length - 1)) * len), j = Math.floor(f), u = f - j, a = long[j], b = long[j + 1]; mat.makeScale(0.26, 0.26, 0.26).setPosition(mix(a[0], b[0], u), mix(a[1], b[1], u), mix(a[2], b[2], u)); row.setMatrixAt(i, mat); } row.instanceMatrix.needsUpdate = true; });
  // Membrana do retículo embaixo: a proteína entra por um furo.
  bilayer(kit, -14.4, { X: 30, Y: 34, skip: (x, y) => Math.hypot(x + 0.2, y - 1) < 1.9 });
  drift(kit, "Aminoácido", new T.SphereGeometry(0.26, 9, 7), "#ffd76a", spread(kit, 60, [-14, 5], [-26, 26], [16, 26]));
  water(kit, 420, (p) => p[0] > -1 || Math.abs(p[1]) > 13, [-11, 22]);
  // Embaixo da membrana fica o espaço de dentro do retículo, com proteínas já prontas; do outro lado dele, a membrana de baixo.
  kit.back = "#7a5236";
  kit.haze = 70;
  kit.add("Fosfolipídio", surface(8, 8, (u, v) => [mix(-90, 130, u), mix(-100, 100, v), -58]), kit.matter("#f0a257", { both: true, pebble: [0.82, 1, 0.42], grain: 0.6, tone: 0.1, soft: 0.6 }));
  kit.many("Proteína dissolvida", blob([2.6, 3, 2.2], 0.2, 4, 12, 8), kit.matter("#c98a7e", { grain: 0.8, tone: 0.16, bump: 0.35, soft: 0.6 }), yonder(kit, 14, 70, 12, 46, (p) => p[2] < -21 && p[2] > -53).map((p) => loosely(kit, p, { c: vary("#ffffff", 0.2, kit.rnd) })));
  mist(kit, yonder(kit, 8, 44, 5.6, 46, (p) => p[2] < -18 || p[2] > -10 && p[0] < -22));
  kit.mark("Subunidade grande", -1.6, 6.6, -3.2); kit.mark("Subunidade pequena", -3.8, -3.6, 13.8); kit.mark("RNA mensageiro", -1.8, -6.4, 7.3); kit.mark("RNA transportador", -0.4, 3.0, 4.6); kit.mark("Aminoácido", 0.2, 0, 0); kit.mark("Proteína nova", -0.1, 0.1, -7.6); kit.mark("Fosfolipídio", 0.2, -6, -12.4);
  return kit;
}

const turn = 2 * Math.PI, rise = 0.34, perTurn = 10.4;
/** Dupla-hélice ao longo de um caminho: dois fios e os degraus. */
function duplex(kit: Kit, path: P3[], phase = 0, detail = 7): { strands: T.BufferGeometry[]; rungs: Item[]; at: (i: number) => { c: P3; a: P3; b: P3 } } {
  const p = path.map((q) => new T.Vector3(...q)), dist = [0];
  for (let i = 1; i < p.length; i++) dist.push(dist[i - 1] + p[i].distanceTo(p[i - 1]));
  const total = dist[dist.length - 1], n = Math.floor(total / rise), frames: { c: T.Vector3; u: T.Vector3; v: T.Vector3 }[] = [], up = new T.Vector3(1, 0.2, 0.1).normalize();
  for (let i = 0, j = 0; i <= n; i++) { const s = i * rise; while (j < p.length - 2 && dist[j + 1] < s) j++; const f = (s - dist[j]) / (dist[j + 1] - dist[j] || 1), c = p[j].clone().lerp(p[j + 1], f), t = p[j + 1].clone().sub(p[j]).normalize(); up.addScaledVector(t, -up.dot(t)).normalize(); frames.push({ c, u: up.clone(), v: t.clone().cross(up) }); }
  const spot = (i: number, s: number): P3 => { const { c, u, v } = frames[i], a = phase + (i / perTurn) * turn + s, r = 0.95; return [c.x + (u.x * Math.cos(a) + v.x * Math.sin(a)) * r, c.y + (u.y * Math.cos(a) + v.y * Math.sin(a)) * r, c.z + (u.z * Math.cos(a) + v.z * Math.sin(a)) * r]; };
  const rungs: Item[] = [], pair = ["#e8705a", "#f0b24a", "#6fc0e8", "#a4d86a"];
  for (let i = 0; i <= n; i++) { const a = spot(i, 0), b = spot(i, 2.4), m = a.map((k, q) => (k + b[q]) / 2) as P3, k = Math.floor(kit.rnd() * 4), d: P3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d); for (const [q, o] of [[a, k], [b, k ^ 1]] as [P3, number][]) rungs.push({ p: [mix(q[0], m[0], 0.5), mix(q[1], m[1], 0.5), mix(q[2], m[2], 0.5)], x: d, s: [l / 4, 0.13, 0.13], c: pair[o] }); }
  return { strands: [0, 2.4].map((s) => tube(Array.from({ length: n * 1 + 1 }, (_, i) => spot(i, s)), 0.2, detail)), rungs, at: (i) => ({ c: frames[i].c.toArray() as P3, a: spot(i, 0), b: spot(i, 2.4) }) };
}
/** Nucleossomo: o DNA dá quase duas voltas num carretel de proteínas. */
export function nucleossomo() {
  const kit = start(907, "#100c1e", 60), strands: Part[] = [], rungs: Item[] = [], cores: Part[] = [], tails: Part[] = [], tones = ["#7fc6ee", "#8fd08a", "#f3c65a", "#ef8f9f"], R = 4.18, pitch = 2.6;
  // Cada carretel deitado: o eixo aponta para quem olha, e o DNA passa na frente.
  const spools: { c: P3; q: T.Quaternion }[] = [], base: [P3, P3][] = [[[-R * 0.98, 0, 0], [0, 1.45, 0.12]], [[-9, 13.5, -7], [0.5, 0.6, 1.4]], [[-10, -14, 5], [-0.6, 1.1, 0.5]], [[-15, 3, 12], [1.1, 0.3, 0.2]], [[-17, -5, -13], [0.2, 0.8, -0.6]], [[-22, 17, 6], [0.9, 1.6, 0]], [[-24, -18, -7], [0.4, 0.2, 1]]];
  for (const [c, e] of base) spools.push({ c, q: new T.Quaternion().setFromEuler(new T.Euler(...e)) });
  const v = new T.Vector3(), put = (s: (typeof spools)[number], p: P3): P3 => { v.set(...p).applyQuaternion(s.q); return [v.x + s.c[0], v.y + s.c[1], v.z + s.c[2]]; };
  spools.forEach((s, n) => {
    // 1,65 volta de DNA em volta do eixo Z do carretel.
    const wrap: P3[] = Array.from({ length: 120 }, (_, i) => { const f = i / 119 - 0.5, a = f * 1.65 * turn + Math.PI * (n ? 0.3 * n : 0); return put(s, [Math.cos(a) * R, Math.sin(a) * R, f * 1.65 * pitch]); });
    const d = duplex(kit, wrap, 0.4, n ? 5 : 8);
    d.strands.forEach((g) => strands.push({ g })); rungs.push(...d.rungs);
    for (let k = 0; k < 8; k++) { const a = (k % 4) * (Math.PI / 2) + (k > 3 ? 0.5 : 0), c = put(s, [Math.cos(a) * 1.55, Math.sin(a) * 1.55, (k > 3 ? 1 : -1) * 1.25]), g = blob([1.62, 1.62, 1.3], 0.2, k + n, n ? 16 : 28, n ? 12 : 20); g.applyQuaternion(s.q).translate(...c); cores.push({ g, c: tones[k % 4] }); if (n < 3) { const o = put(s, [Math.cos(a) * 5.6, Math.sin(a) * 5.6, (k > 3 ? 1 : -1) * 3]), m = put(s, [Math.cos(a) * 3, Math.sin(a) * 3, (k > 3 ? 1 : -1) * 2.7]); tails.push({ g: tube(curve([c, m, o], 18), 0.14, 5), c: tones[k % 4] }); } }
  });
  // DNA que liga um carretel ao outro.
  const link = (a: number, b: number) => { const f = (n: number, e: number): P3 => { const t = e * 0.5 * 1.65 * turn + Math.PI * (n ? 0.3 * n : 0); return put(spools[n], [Math.cos(t) * R, Math.sin(t) * R, e * 0.5 * 1.65 * pitch]); }, g = (n: number, e: number): P3 => { const t = e * 0.5 * 1.65 * turn + Math.PI * (n ? 0.3 * n : 0) + e * 0.7; return put(spools[n], [Math.cos(t) * R * 1.55, Math.sin(t) * R * 1.55, e * 0.6 * 1.65 * pitch]); }, d = duplex(kit, curve([f(a, 1), g(a, 1), g(b, -1), f(b, -1)], 80), 0.4, 5); d.strands.forEach((q) => strands.push({ g: q })); rungs.push(...d.rungs); };
  link(0, 1); link(2, 0); link(1, 3); link(4, 2); link(3, 5); link(6, 4);
  kit.joined("Histona", cores, kit.matter("#ffffff", { grain: 1.1, tone: 0.14, bump: 0.4, soft: 0.6 }));
  kit.joined("Cauda da histona", tails, kit.matter("#ffffff", { soft: 0.6 }));
  kit.joined("Fio de DNA", strands, kit.matter("#f0a45c", { soft: 0.6, gloss: 0.4, tone: 0.04 }));
  const rungMat = kit.matter("#ffffff", { soft: 0.6, tone: 0 }), slim = rungs.map((r): Item => ({ ...r, s: [(r.s as P3)[0] * 0.75, 0.13, 0.13] })), close = (r: Item) => Math.hypot(...r.p) < 6;
  kit.many("Par de bases", new T.CapsuleGeometry(1, 0.6, 3, 7).rotateZ(Math.PI / 2), rungMat, slim.filter(close));
  kit.many("Par de bases", new T.CylinderGeometry(1, 1, 2.4, 5, 1, true).rotateZ(Math.PI / 2), rungMat, slim.filter((r) => !close(r)));
  // Atrás há muitos outros carretéis: o núcleo é cheio deles. São os mesmos, com menos triângulos, e o fio segue de um para o outro.
  const seats = yonder(kit, 17, 56, 15.5, 42).map((p): P3 => [p[0] - R * 0.98 + R, p[1], p[2]]).filter((p) => spools.every((s) => Math.hypot(s.c[0] - p[0], s.c[1] - p[1], s.c[2] - p[2]) > 12.5)), others = seats.map((p) => loosely(kit, p)), turnOf = new T.Matrix4();
  const plain = join(Array.from({ length: 8 }, (_, k) => { const a = (k % 4) * (Math.PI / 2) + (k > 3 ? 0.5 : 0); return { g: blob([1.75, 1.75, 1.45], 0.2, k, 7, 5).translate((k > 3 ? 1 : -1) * 1.25, Math.cos(a) * 1.55, Math.sin(a) * 1.55), c: tones[k % 4] }; }));
  // De longe a dupla-hélice é um cordão só, com o sulco marcado pela cor.
  const cord = (way: P3[]) => { const g = tube(way, 0.92, 5, { cap: 0 }), n = g.attributes.position.count, c = new Float32Array(n * 3), a = new T.Color("#f3ad68"), b = new T.Color("#b8622f"); for (let i = 0; i < n; i++) { const q = a.clone().lerp(b, (Math.floor(i / (n / way.length)) + (i % 5)) % 4 === 0 ? 0.85 : 0); c.set([q.r, q.g, q.b], i * 3); } g.setAttribute("color", new T.BufferAttribute(c, 3)); return g; };
  kit.many("Histona", plain, kit.matter("#ffffff", { grain: 1.1, tone: 0.14, bump: 0.4, soft: 0.6 }), others);
  kit.many("Fio de DNA", cord(Array.from({ length: 46 }, (_, i): P3 => { const f = i / 45 - 0.5, a = f * 1.65 * turn; return [f * 1.65 * pitch, Math.cos(a) * R, Math.sin(a) * R]; })), kit.matter("#ffffff", { soft: 0.6, gloss: 0.4, tone: 0.04 }), others);
  const ends = others.map((o) => { matrixOf(o, turnOf); return [-0.5, 0.5].map((f) => new T.Vector3(f * 1.65 * pitch, Math.cos(f * 1.65 * turn) * R, Math.sin(f * 1.65 * turn) * R).applyMatrix4(turnOf).toArray() as P3); }), ties: Part[] = [];
  others.forEach((o, i) => {
    const next = others.map((q, j) => [Math.hypot(q.p[0] - o.p[0], q.p[1] - o.p[1], q.p[2] - o.p[2]), j]).filter(([, j]) => j > i).sort((a, b) => a[0] - b[0])[0];
    if (!next || next[0] > 24) return;
    const a = ends[i][1], b = ends[next[1]][0], out = (p: P3, c: P3, k: number): P3 => [0, 1, 2].map((q) => p[q] + (p[q] - c[q]) * k) as P3, way = curve([a, out(a, o.p, 0.5), out(b, others[next[1]].p, 0.5), b], 18);
    ties.push({ g: cord(way), c: "#ee9f58" });
  });
  kit.joined("Fio de DNA", ties, kit.matter("#ffffff", { soft: 0.6, gloss: 0.4, tone: 0.04 }));
  kit.back = "#4b3c62";
  kit.haze = 66;
  // O degrau mais perto da frente vai para a origem.
  const near = rungs.reduce((a, b) => (b.p[0] * 1.4 - Math.hypot(b.p[1], b.p[2]) > a.p[0] * 1.4 - Math.hypot(a.p[1], a.p[2]) ? b : a)).p.slice() as P3;
  for (const o of kit.root.children) o.position.set(-near[0], -near[1], -near[2]);
  water(kit, 520, (p) => p[0] > 0.5 || Math.abs(p[1]) + Math.abs(p[2]) > 13);
  mist(kit, yonder(kit, 6, 44, 5.8, 42));
  kit.mark("Par de bases", 0.1, 0, 0); kit.mark("Fio de DNA", 0.4, 0.2, 1.0); kit.mark("Histona", -2.2 - near[0] * 0, 1.0, -1.9);
  const h = cores.slice(0, 8).map((c) => { c.g.computeBoundingSphere(); return c.g.boundingSphere!.center.clone().sub(new T.Vector3(...near)); }).sort((a, b) => b.x - a.x)[0]; kit.marks[kit.marks.length - 1].p = [h.x + 1.1, h.y, h.z];
  const tail = tails[0].g; tail.computeBoundingBox(); const tc = tails.slice(0, 8).map((q) => { q.g.computeBoundingBox(); return q.g.boundingBox!.getCenter(new T.Vector3()).sub(new T.Vector3(...near)); }).sort((a, b) => b.x - a.x)[0]; kit.mark("Cauda da histona", tc.x, tc.y, tc.z);
  return kit;
}

/** Glicogênio: uma árvore de glicoses, com ramos para todo lado. */
export function arvore() {
  const kit = start(911, "#17110a", 58), rnd = kit.rnd, sugar: Item[] = [], tips: P3[] = [], sticks: Part[] = [], tones = ["#e8a64a", "#f0bb62", "#f5cd80", "#f8dc9c", "#fbe9bd"], d = new T.Vector3(), q = new T.Vector3(), R = 17;
  // Cada ramo cresce em espiral e se divide.
  const grow = (from: P3, dir: T.Vector3, tier: number) => {
    const n = 9, side = new T.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).cross(dir).normalize(), up = dir.clone().cross(side), way: P3[] = [];
    let p = new T.Vector3(...from);
    for (let i = 0; i < n; i++) { const a = i * 0.95 + tier; p = p.clone().addScaledVector(dir, 0.36).addScaledVector(side, Math.cos(a) * 0.26).addScaledVector(up, Math.sin(a) * 0.26); if (p.length() > R) break; way.push(p.toArray() as P3); sugar.push({ p: p.toArray() as P3, s: 0.29, c: tones[Math.min(4, tier)] }); }
    if (way.length < 2) return;
    sticks.push({ g: tube([from, ...way], 0.08, 3, { cap: 0 }) });
    const end = way[way.length - 1];
    if (tier < 6 && way.length === n) for (const s of [-1, 1]) { q.set(...way[s < 0 ? n - 1 : 4]); d.copy(q).normalize().multiplyScalar(0.5 + tier * 0.12).add(dir).addScaledVector(side, s * (0.8 + rnd() * 0.5)).addScaledVector(up, (rnd() - 0.5) * 1.6).normalize(); grow(q.toArray() as P3, d.clone(), tier + 1); } else tips.push(end);
  };
  for (let i = 0; i < 12; i++) { const y = 1 - ((i + 0.5) / 12) * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996; const v = new T.Vector3(Math.cos(a) * r, y, Math.sin(a) * r); grow(v.clone().multiplyScalar(1.6).toArray() as P3, v, 0); }
  const tip = tips.reduce((a, b) => (b[0] - 0.9 * Math.hypot(b[1], b[2]) > a[0] - 0.9 * Math.hypot(a[1], a[2]) ? b : a)), g = new T.Group();
  g.position.set(-tip[0], -tip[1], -tip[2]); kit.root.add(g);
  const skin = kit.matter("#ffffff", { soft: 0.65, gloss: 0.4, tone: 0 }), close = (s: Item) => Math.hypot(s.p[0] - tip[0], s.p[1] - tip[1], s.p[2] - tip[2]) < 6;
  kit.many("Glicose", new T.SphereGeometry(1, 10, 8), skin, sugar.filter(close), g);
  // As do miolo e as do lado de trás ficam escondidas pelas outras: não são desenhadas.
  const shown = (p: P3) => Math.hypot(...p) > 10.5 && p[0] * eye[0] + p[1] * eye[1] + p[2] * eye[2] > -1.5;
  const rest = sugar.filter((s) => !close(s) && shown(s.p)), apart = (s: Item) => Math.hypot(s.p[0] - tip[0], s.p[1] - tip[1], s.p[2] - tip[2]) > 15;
  kit.many("Glicose", new T.SphereGeometry(1, 5, 4), skin, rest.filter((s) => !apart(s)), g);
  kit.many("Glicose", new T.SphereGeometry(1.04, 5, 3), skin, rest.filter(apart), g);
  kit.joined("Ligação entre as glicoses", sticks.filter(({ g: s }) => { const p = s.attributes.position, i = p.count >> 1; return shown([p.getX(i), p.getY(i), p.getZ(i)]); }), kit.matter("#c98a3a", { soft: 0.6 }), g);
  // No centro fica a proteína que começou a árvore. Em volta, outras árvores.
  for (const [x, y, z] of [[-34, 24, -14], [-36, -22, 16], [-42, 4, 30], [-40, -10, -32]] as P3[]) kit.add("Glicogênio", blob([15, 15, 15], 0.12, x + y, 40, 30).translate(x, y, z), kit.matter("#efc67a", { pebble: [0.85, 1, 0.4], soft: 0.55 }));
  // As duas últimas fecham o vão que sobrava no alto da tela.
  const gap = [[14, 14, 62], [23, 27, 78]].map(([a, b, d]) => [0, 1, 2].map((q) => a * right[q] + b * above[q] - d * eye[q]) as P3);
  for (const p of [...yonder(kit, 34, 84, 33, 40, (q) => Math.hypot(q[0] + R, q[1], q[2]) > 33 && [[-34, 24, -14], [-36, -22, 16], [-42, 4, 30], [-40, -10, -32]].every((o) => Math.hypot(o[0] - q[0], o[1] - q[1], o[2] - q[2]) > 27)), ...gap]) kit.add("Glicogênio", blob([15.5, 15.5, 15.5], 0.12, p[0] + p[1], 30, 22).translate(...p), kit.matter("#efc67a", { pebble: [0.85, 1, 0.4], soft: 0.55 }));
  mist(kit, yonder(kit, 8, 44, 5, 40, (p) => Math.hypot(p[0] + R, p[1], p[2]) > R + 1.5));
  kit.back = "#86683c";
  kit.haze = 70;
  // Uma glicose solta sai da ponta quando o corpo precisa de açúcar.
  kit.stream("Glicose solta", new T.SphereGeometry(0.3, 12, 9), kit.matter("#fff3cf", { glow: 0.25, soft: 0.8 }), [[0.4, 0.3, 0.3], [2, 2, 2], [3, 6, 6], [2, 12, 10]], 5, 0.06, { spread: 0.8 });
  water(kit, 420, (p) => Math.hypot(p[0] + R * 0.94, p[1], p[2]) > R + 1);
  kit.mark("Glicose", 0.2, 0, 0); kit.mark("Ligação entre as glicoses", -1.5, 0.4, -0.6); kit.mark("Glicose solta", 2.4, 3.6, 3.6);
  return kit;
}

/** Dentro da gota: moléculas de gordura soltas umas entre as outras, sob uma capa de fosfolipídios. */
export function deposito(kind: "gordura" | "colesterol" = "gordura") {
  const kit = start(919 + kind.length, "#1a1408", 46), rnd = kit.rnd, fat = kind === "gordura", items: Item[] = [], rods: Item[] = [], top = 7.6;
  bilayer(kit, top - 1.95, { X: 34, Y: 34, single: true });
  const seeds = spread(kit, 760, [-13, -0.1], [-22, 22], [-17, top - 2.6]);
  seeds.unshift({ p: [0, 0, 0], x: [0.2, 1, 0.5] });
  const q = new T.Quaternion(), v = new T.Vector3();
  for (const [i, s] of seeds.entries()) {
    q.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize();
    if (i && Math.hypot(...s.p) < 1.1) continue;
    // O que fica atrás do miolo da gota não aparece: não é desenhado.
    if (fat && s.p[0] < -5.6) continue;
    const place = (a: P3): P3 => { v.set(...a).applyQuaternion(q); return [Math.min(0.25, s.p[0] + v.x), s.p[1] + v.y, s.p[2] + v.z]; };
    if (fat) { items.push({ p: place([0, 0, 0]), s: 0.3 }); for (const [a, b] of [[-0.4, 1], [0, -1], [0.4, 1]]) { const way = curve([place([a * 0.5, 0, 0]), place([a, b * 0.7, 0.2 * Math.sin(i)]), place([a * 1.5, b * 1.7, 0.4 * Math.cos(i)])], 7); for (let k = 1; k < way.length; k++) { const p0 = way[k - 1], p1 = way[k], d: P3 = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]]; rods.push({ p: [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, (p0[2] + p1[2]) / 2], x: d, s: [Math.hypot(...d) * 1.02, 1, 1] }); } } }
    else { const d = v.set(0, 1, 0).applyQuaternion(q).toArray() as P3; items.push({ p: s.p, x: d, s: [0.62, 0.3, 0.16] }); rods.push({ p: [Math.min(0.2, s.p[0] + d[0] * 1.0), s.p[1] + d[1] * 1.0, s.p[2] + d[2] * 1.0], x: d, s: [0.8, 1, 1] }); if (rnd() < 0.7) rods.push({ p: [Math.min(0.2, s.p[0] - d[0] * 1.3), s.p[1] - d[1] * 1.3, s.p[2] - d[2] * 1.3], x: [d[0] + 0.3, d[1], d[2] + 0.2], s: [1.5, 1, 1] }); }
  }
  kit.many(fat ? "Triglicerídeo" : "Colesterol", new T.SphereGeometry(1, 11, 7), kit.matter(fat ? "#e8553f" : "#f1c33f", { soft: 0.6, gloss: 0.4 }), items);
  kit.crowd(fat ? "Cauda de gordura" : "Colesterol", (fine) => (fine ? new T.CapsuleGeometry(0.12, 0.9, 2, 6) : new T.CylinderGeometry(0.12, 0.12, 1.12, 4, 1, true)).rotateZ(Math.PI / 2), kit.matter(fat ? "#f7dc8c" : "#f7e2a0", { soft: 0.6, tone: 0 }), rods);
  if (!fat) kit.add("Gota de gordura", slab((u, w, z) => [mix(-18, -7, u), mix(-26, 26, w), mix(-22, top - 2.4, z)]), kit.matter("#d9ac3c", { grain: 0.5, tone: 0.14, soft: 0.6 }));
  sea(kit, spread(kit, 420, [-18, 5], [-22, 22], [top + 0.8, top + 13]));
  kit.mark(fat ? "Triglicerídeo" : "Colesterol", 0.25, 0, 0); kit.mark("Fosfolipídio", 0, -1.4, top); if (fat) kit.mark("Cauda de gordura", 0, 1.6, -1.8); kit.mark("Água", 0.5, 1.6, top + 3);
  // A gota segue para o fundo, sempre cheia.
  kit.back = fat ? "#80621f" : "#7d6230";
  kit.haze = 75;
  kit.add("Gota de gordura", surface(50, 50, (u, v) => [-3 + 0.5 * Math.sin(u * 70) * Math.sin(v * 80), mix(-60, 60, v), mix(-90, top - 2.4, u)]), kit.matter("#e2ba4c", { both: true, grain: 0.5, tone: 0.16, bump: 0.2, soft: 0.6, pebble: [1.1, 1, 0.4] }));
  shellUp(kit, 17, 55, 23);
  return kit;
}

/** Fenda do filtro do rim: uma malha de proteína entre dois pés. Água e ureia passam. */
export function fendaRim() {
  const kit = start(929, "#17130a", 60), rnd = kit.rnd, half = 20, wall: Part[] = [], heads: Item[] = [], lace: Part[] = [], knots: Item[] = [], mesh: Part[] = [];
  // As membranas dos dois pés, dos lados.
  for (const s of [-1, 1]) { kit.add("Pé do podócito", slab((u, v, q) => [mix(-34, 0, u), s * (half + 4.4 + q * 14) + 0.5 * Math.sin(v * 7), mix(-14, 26, v)], 1, 30, 1), kit.matter("#8fc0c9", { grain: 0.6, tone: 0.12, soft: 0.6 })); for (let i = 0; i < 30; i++) for (let j = 0; j < 49; j++) for (const k of [0, 1]) if (i < 3 || k === 0) heads.push({ p: [-i * 0.84 - 0.2, s * (half + k * 4) + 0.5 * Math.sin((j / 48) * 7), -14 + j * 0.84 + (i % 2) * 0.4], c: vary("#ffffff", 0.14, rnd) }); wall.push({ g: slab((u, v, q) => [mix(-26, -0.1, u), s * (half + 0.5 + q * 3) + 0.5 * Math.sin(v * 7), mix(-14, 26, v)], 1, 30, 1) }); }
  const orange = kit.matter("#f0a257", { soft: 0.6, gloss: 0.25 }), front = (i: Item) => i.p[0] > -1.6; for (const f of [true, false]) kit.many("Fosfolipídio", f ? new T.SphereGeometry(0.44, 5, 4) : new T.OctahedronGeometry(0.5, 0), orange, heads.filter((i) => front(i) === f));
  kit.joined("Cauda de gordura", wall, kit.matter("#f3dfa0", { soft: 0.5, lines: ["z", 0.4, 0.3] }));
  // Nefrina: fios que saem de cada pé e se encontram no meio, como um zíper.
  for (let i = 0; i < 15; i++) for (const s of [-1, 1]) { const x = -i * 2.7 - (s > 0 ? 1.3 : 0) - 0.6, w: P3[] = Array.from({ length: 14 }, (_, k) => { const f = k / 13; return [x + 0.9 * Math.sin(f * 5 + i), s * mix(half, -1.6, f), 0.7 * Math.sin(f * 7 + i * 2) + 1.1]; }); lace.push({ g: tube(w, 0.3, 7), c: vary("#ffffff", 0.14, rnd) }); w.forEach((p, k) => k % 2 === 0 && knots.push({ p, s: [0.62, 0.95, 0.62], x: [0, 1, 0], c: vary("#ffffff", 0.14, rnd) })); }
  kit.joined("Membrana da fenda", lace, kit.matter("#d9a53c", { soft: 0.6 }));
  kit.many("Membrana da fenda", new T.SphereGeometry(1, 12, 9), kit.matter("#f0c65a", { soft: 0.65, gloss: 0.3, grain: 1 }), knots);
  // Embaixo, a membrana basal. Na frente de uma das albuminas a malha se abre um pouco: é a que leva o nome.
  const big: P3 = [-13, -6.5, -34], flat = (p: P3): P2 => { const dot = (q: P3) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2], s = 1 / (1 - dot(eye) / 97); return [dot(right) * s, dot(above) * s]; }, seat = flat(big), hides = (g: T.BufferGeometry) => { const p = g.attributes.position; for (let i = 0; i < p.count; i += 3) { const q = flat([p.getX(i), p.getY(i), p.getZ(i)]); if (Math.hypot(q[0] - seat[0], q[1] - seat[1]) < 3.6) return true; } return false; };
  for (let i = 0; i < 150; i++) { const a = rnd() * 6.28, b = (rnd() - 0.5) * 1.1, c: P3 = [-rnd() * 26, kit.between(-24, 24), -13 - rnd() * 12], l = 7; mesh.push({ g: tube(curve([[c[0] - Math.sin(b) * l, c[1] - Math.cos(a) * l, c[2] - Math.sin(a) * l * 0.5], [c[0], c[1] + rnd(), c[2] + rnd()], [c[0] + Math.sin(b) * l, c[1] + Math.cos(a) * l, c[2] + Math.sin(a) * l * 0.5]].map((p) => [Math.min(0.4, p[0]), p[1], p[2]] as P3), 12), 0.55, 6), c: vary("#ffffff", 0.18, rnd) }); }
  for (const c of yonder(kit, 4, 60, 6.4, 52, (p) => p[2] < -15 && p[2] > -29 && p[0] > -30)) { const a = rnd() * 6.28, l = 8; mesh.push({ g: tube(curve([[c[0] - Math.cos(a) * l, c[1] - Math.sin(a) * l, c[2] - rnd() * 2], [c[0], c[1] + rnd(), c[2] + rnd()], [c[0] + Math.cos(a) * l, c[1] + Math.sin(a) * l, c[2] - rnd() * 2]], 9), 0.55, 5), c: vary("#ffffff", 0.18, rnd) }); }
  kit.joined("Colágeno", mesh.filter(({ g }) => !hides(g)), kit.matter("#d9bd7c", { soft: 0.6, grain: 1 }));
  const pass = (name: string, g: T.BufferGeometry, color: string, count: number, look = {}) => { const list = Array.from({ length: count }, (_, i) => ({ y: kit.between(-15, 15), x: kit.between(-14, 0.6), f: (i * 0.618) % 1, w: rnd() * 6 })), m = kit.many(name, g, kit.matter(color, { soft: 0.7, gloss: 0.4, tone: 0, ...look }), list.map(() => ({ p: [0, 0, 0] as P3 }))), mat = new T.Matrix4(); kit.ticks.push((t) => { list.forEach((q, i) => { const z = mix(-24, 26, (t * 0.035 + q.f) % 1); m.setMatrixAt(i, matrixOf({ p: [q.x + 0.4 * Math.sin(t + q.w), q.y + 0.5 * Math.cos(t * 0.8 + q.w), z], x: [Math.sin(q.w + t), Math.cos(q.w), 0.4] }, mat)); }); m.instanceMatrix.needsUpdate = true; }); return m; };
  const flow = pass("Água", drop(0), "#ffffff", 620), urea = join([{ g: new T.SphereGeometry(0.17, 9, 7), c: "#5b6468" }, { g: new T.SphereGeometry(0.15, 8, 6).translate(0, 0.2, 0), c: "#ec4338" }, { g: new T.SphereGeometry(0.16, 8, 6).translate(0.2, -0.12, 0), c: "#4d7df2" }, { g: new T.SphereGeometry(0.16, 8, 6).translate(-0.2, -0.12, 0), c: "#4d7df2" }]);
  pass("Ureia", urea, "#ffffff", 60);
  // Do lado de lá da membrana basal vem o sangue: água e muita albumina, que não passa.
  kit.back = "#7a5a3a";
  kit.haze = 66;
  kit.many("Albumina", blob([3.4, 3.9, 1.8], 0.2, 5, 10, 8), kit.matter("#e8894c", { grain: 0.8, bump: 0.4, soft: 0.6 }), yonder(kit, 22, 76, 13, 52, (p) => p[2] < -34).map((p) => loosely(kit, p, { c: vary("#ffffff", 0.14, rnd) })));
  mist(kit, yonder(kit, 8, 46, 6, 52, (p) => p[2] < -13 || Math.abs(p[1]) < 18));
  // Uma ureia fica parada na chegada; a albumina, grande, não passa.
  kit.many("Ureia", urea, kit.matter("#ffffff", { soft: 0.7, gloss: 0.4, tone: 0 }), [{ p: [0.7, 0, 0], x: [0.4, 1, 0.2] }]);
  drift(kit, "Albumina", blob([3.4, 3.9, 1.8], 0.2, 5, 26, 18), "#e8894c", [big, [-6, 9, -31], [-14, 0, -30], [-16, -16, -29], [-14, 18, -32]].map((p) => ({ p: p as P3, x: [rnd() - 0.5, 1, rnd() - 0.5] as P3 })), 0.6, { grain: 0.8, bump: 0.4 });
  for (const o of kit.root.children) o.position.x -= 0.7;
  kit.mark("Ureia", 0.1, 0.05, 0); kit.mark("Membrana da fenda", -0.6, -3.2, 1.2); kit.mark("Pé do podócito", -0.7, half + 9, 6); kit.mark("Colágeno", -0.4, -4, -14.5); kit.mark("Albumina", big[0] - 0.7 + 1.6 * eye[0], big[1] + 1.6 * eye[1], big[2] + 1.6 * eye[2]);
  kit.follow("Água", flow, 0, 4, 5);
  return kit;
}

/** Tireoglobulina: a proteína gigante onde o hormônio da tireoide fica guardado. */
export function tireoglobulina() {
  const kit = start(937, "#1c0f16", 60), rnd = kit.rnd, lobes: Part[] = [], spots: Item[] = [], loose: Item[] = [];
  const own: P3[] = [[-6.4, 3.4, -1.6], [-7.2, -3.6, -0.6], [-9.5, 8.6, 1.6], [-10, -9, -2.4], [-6.6, 0.2, -6.4], [-9.4, 5.2, -7], [-10, -4.4, 6.4], [-8.6, 1.8, 6.2]];
  own.forEach((c, i) => { const r: P3 = [4.6, 4.4, 4.2]; lobes.push({ ...lump(c, r, i + 2), c: i % 2 ? "#e7a3b4" : "#d98aa2" }); });
  for (const [x, y, z] of [[-24, 24, 8], [-26, -22, -12], [-30, 4, 26], [-28, -6, -28], [-26, 26, -20], [-30, -28, 20]] as P3[]) for (let k = 0; k < 5; k++) lobes.push({ g: blob([5, 4.8, 4.6], 0.16, k + x, 20, 14).translate(x + (rnd() - 0.5) * 8, y + (k - 2) * 3.6, z + (rnd() - 0.5) * 8), c: k % 2 ? "#c98296" : "#b87088" });
  kit.joined("Tireoglobulina", lobes, kit.matter("#ffffff", { grain: 1, tone: 0.14, bump: 0.45, soft: 0.6, pebble: [1.1, 0.6, 0.28] }));
  // O coloide é cheio dela: atrás há sempre outra, encostada na vizinha.
  const twin = join(([[-2.6, 3.6, 0.6], [2.4, 3.2, -1.2], [-2.2, -3.4, -0.8], [2.6, -3.0, 1.4], [0, 0.2, 3.4], [0.3, -0.2, -3.6]] as P3[]).map((c, k) => ({ g: blob([4.4, 4.2, 4], 0.16, k + 3, 9, 6).translate(...c), c: k % 2 ? "#d592a6" : "#c47c94" })));
  kit.many("Tireoglobulina", twin, kit.matter("#ffffff", { grain: 1, tone: 0.14, bump: 0.45, soft: 0.6, pebble: [1.1, 0.6, 0.28] }), yonder(kit, 15, 70, 13.5, 40, (p) => own.every((c) => Math.hypot(c[0] - p[0], c[1] - p[1], c[2] - p[2]) > 11.5)).map((p) => loosely(kit, p, { c: vary("#ffffff", 0.18, rnd) })));
  mist(kit, yonder(kit, 5, 30, 4.8, 40, (p) => p[0] > -2 || Math.abs(p[1]) > 15));
  kit.back = "#7d4a5c";
  kit.haze = 66;
  // Iodos presos na proteína; onde há quatro juntos, o hormônio está pronto.
  for (let i = 0; i < 46; i++) { const c = own[i % own.length], a = rnd() * 6.28, b = Math.acos(rnd() * 1.6 - 0.8); if (Math.sin(b) * Math.cos(a) < -0.1) continue; spots.push({ p: [c[0] + Math.sin(b) * Math.cos(a) * 4.7, c[1] + Math.sin(b) * Math.sin(a) * 4.5, c[2] + Math.cos(b) * 4.3], s: 0.32 }); }
  const t4: Item[] = [[0, 0.32, 0.18], [0, 0.32, -0.2], [0, -0.36, 0.2], [0, -0.36, -0.18]].map((p) => ({ p: p as P3, s: 0.2 }));
  kit.many("Iodo", new T.SphereGeometry(1, 16, 12), kit.matter("#a64be0", { soft: 0.6, gloss: 0.6, glow: 0.15 }), [...spots, ...t4]);
  kit.joined("Tiroxina (T4)", [{ g: tube(curve([[-1.9, 0.5, 0.2], [-1.0, 0.7, 0.1], [-0.3, 0.36, 0], [0, 0, 0], [-0.1, -0.4, 0], [-0.3, -0.7, 0]], 26), 0.12, 8) }], kit.matter("#f4d9a4", { soft: 0.7, glow: 0.12 }));
  for (let i = 0; i < 90; i++) loose.push({ p: [kit.between(-18, 5), kit.between(-24, 24), kit.between(-16, 16)], s: 0.22 });
  drift(kit, "Iodo", new T.SphereGeometry(1, 9, 7), "#a64be0", loose.filter((p) => p.p[0] > -1 || Math.abs(p.p[1]) > 15), 0.5);
  water(kit, 420, (p) => p[0] > 0.6 || Math.abs(p[1]) > 15);
  kit.mark("Tiroxina (T4)", 0.1, 0.05, 0.02); kit.mark("Iodo", spots[0].p[0], spots[0].p[1], spots[0].p[2]); kit.mark("Tireoglobulina", -2.0, 4.6, -2.4);
  const s = spots.reduce((a, b) => (b.p[0] - 0.4 * Math.hypot(b.p[1] - 3, b.p[2] - 2) > a.p[0] - 0.4 * Math.hypot(a.p[1] - 3, a.p[2] - 2) ? b : a)); kit.marks[1 + (kit.marks[0].name === "Água" ? 1 : 0)].p = [s.p[0] + 0.2, s.p[1], s.p[2]];
  return kit;
}

/** Rodopsina na membrana do disco: sete hélices em volta do retinal, que muda de forma com a luz. */
export function rodopsina() {
  const kit = start(941, "#170c10", 56), seats: P3[] = [[-1.7, 0, 0], [-6.4, 6.4, 0], [-6.6, -5.8, 0], [-12, 0.6, 0], [-3, 12.4, 0], [-3.4, -12.6, 0], [-13, 10.4, 0], [-13, -10.6, 0], [-19, 5, 0], [-19, -6, 0]], colors = ["#6aa8ee", "#5fc6d8", "#6fd09a", "#b6d860", "#f2c94e", "#f09a4a", "#e8705a"], parts: Part[] = [], loops: Part[] = [], held: Part[] = [];
  bilayer(kit, 0, { X: 34, Y: 36, skip: (x, y) => seats.some((s) => Math.hypot(x - s[0], y - s[1]) < 2.35) });
  seats.forEach(([cx, cy], n) => {
    for (let h = 0; h < 7; h++) {
      // Seis em roda e uma no meio de trás; as da frente do primeiro ficam abertas para ver o retinal.
      const a = (h / 7) * turn + 0.45, r = 1.42, x = cx + Math.cos(a) * r * (n ? 1 : 1), y = cy + Math.sin(a) * r;
      if (!n && x > -0.75) continue;
      const lean = 0.13 * Math.sin(h * 2.1), wind: P3[] = Array.from({ length: 74 }, (_, k) => { const f = k / 73, z = mix(-2.7, 2.7, f), b = k * 0.62; return [x + Math.cos(b) * 0.25 + z * lean * 0.6, y + Math.sin(b) * 0.25 + z * lean, z]; });
      parts.push({ g: tube(wind, 0.135, n ? 5 : 8), c: colors[h] });
      if (h < 6) { const b2 = ((h + 1) / 7) * turn + 0.45, z = h % 2 ? -2.9 : 2.9, x2 = cx + Math.cos(b2) * r, y2 = cy + Math.sin(b2) * r; if (n || x2 < -0.7) loops.push({ g: tube(curve([[x, y, z], [(x + x2) / 2, (y + y2) / 2, z * 1.32], [x2, y2, z]], 12), 0.12, 5), c: colors[h] }); }
    }
    const z0 = 0.3; held.push({ g: tube(curve([[cx + (n ? 0 : 1.7) - 0.9, cy - 0.75, z0 - 0.35], [cx + (n ? 0 : 1.7) - 0.35, cy - 0.35, z0 - 0.35], [cx + (n ? 0 : 1.7), cy, z0 - 0.3], [cx + (n ? 0 : 1.7) + 0.02, cy + 0.5, z0 - 0.25]], 18), 0.13, 8) });
  });
  kit.joined("Opsina", parts, kit.matter("#ffffff", { soft: 0.55, gloss: 0.3, tone: 0.04 }));
  kit.joined("Opsina", loops, kit.matter("#ffffff", { soft: 0.55, gloss: 0.3, tone: 0.04 }));
  const lit = kit.matter("#ffab3d", { soft: 0.7, glow: 0.4, gloss: 0.5 });
  kit.joined("Retinal", held, lit);
  kit.stream("Luz", new T.SphereGeometry(0.22, 12, 9), kit.matter("#fff6b0", { glow: 1, soft: 1 }), [[3, 0.5, 18], [1.4, 0.2, 8], [0.1, 0, 0]], 4, 0.18, { spread: 0.3 });
  // Do outro lado do disco há outra membrana igual, a uns 25 nanômetros.
  bilayer(kit, -25, { X: 4, Y: 30 });
  kit.back = "#4a2a33";
  kit.haze = 80;
  water(kit, 460, (p) => Math.abs(p[2]) > 3.4);
  sea(kit, spread(kit, 420, [-16, 4], [-30, 30], [-22, -13]));
  kit.mark("Retinal", 0.12, 0, 0); kit.mark("Opsina", -1.4, 1.1, 1.7); kit.mark("Fosfolipídio", 0.1, 3.4, 1.95); kit.mark("Cauda de gordura", 0, 3.6, 0.9);
  shellUp(kit, 17, 55, 23);
  return kit;
}

/** Cristalinas: proteínas pequenas e redondas, tão juntas e arrumadas que a luz atravessa. */
export function cristalina() {
  const kit = start(947, "#0c1614", 52), rnd = kit.rnd, pairs: Part[] = [], big: Part[] = [], seats: P3[] = [];
  for (let i = 0; i < 4000 && seats.length < 210; i++) { const p: P3 = [-rnd() * 22 - 1.5, kit.between(-24, 24), kit.between(-16, 16)]; if (seats.every((q) => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) > 4.4) && Math.hypot(p[0] + 1.5, p[1], p[2]) > 4) seats.push(p); }
  // Para o fundo elas continuam, sempre encostadas.
  for (let i = 0, n = seats.length; i < 6000 && seats.length < n + 300; i++) { const p: P3 = [-rnd() * 9 - 1, kit.between(-36, 36), kit.between(-66, -14)]; if (seats.every((q) => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) > 4.2)) seats.push(p); }
  kit.back = "#3d5748";
  kit.haze = 80;
  seats.unshift([-1.5, 0, 0]);
  seats.forEach(([x, y, z], i) => {
    if (i % 9 === 4) { for (let k = 0; k < 12; k++) { const a = k * 2.39996, h = 1 - ((k + 0.5) / 12) * 2, r = Math.sqrt(1 - h * h) * 2.6; big.push({ g: blob([1.25, 1.35, 1.2], 0.2, k + i, i < 211 ? 12 : 8, i < 211 ? 9 : 6).translate(x + Math.cos(a) * r, y + h * 2.6, z + Math.sin(a) * r), c: vary("#ffffff", 0.12, rnd) }); } return; }
    const a = i ? rnd() * 6.28 : 0.5, b = i ? (rnd() - 0.5) * 2 : 0, d: P3 = [Math.sin(b) * 0.6, Math.cos(a), Math.sin(a)], tone = i % 3 ? "#a9dcb4" : "#c4e59a";
    for (const s of [-1, 1]) pairs.push({ g: blob([1.45, 1.5, 1.4], 0.2, i + s, i < 14 ? 26 : i < 211 ? 13 : 9, i < 14 ? 18 : i < 211 ? 10 : 7).translate(x + d[0] * s * 1.25, y + d[1] * s * 1.25, z + d[2] * s * 1.25), c: tone });
  });
  kit.joined("Cristalina", pairs, kit.matter("#ffffff", { soft: 0.75, gloss: 0.6, rough: 0.2, grain: 1.1, tone: 0.1, bump: 0.35, pebble: [0.7, 0.5, 0.2] }));
  kit.joined("Cristalina que protege as outras", big, kit.matter("#8fc4ea", { soft: 0.7, gloss: 0.5, grain: 1.1, tone: 0.1, bump: 0.35 }));
  water(kit, 520);
  kit.mark("Cristalina", 0.05, 0.9, 0.5);
  const c = seats.filter((_, i) => i % 9 === 4).sort((p, q) => Math.hypot(p[0] * 0.8, p[1] - 5, p[2]) - Math.hypot(q[0] * 0.8, q[1] - 5, q[2]))[0]; kit.mark("Cristalina que protege as outras", c[0] + 3.2, c[1], c[2]);
  shellUp(kit, 17, 55, 23);
  return kit;
}

/** O cristal do esmalte de perto: fileiras de átomos que se repetem sem falha. */
export function rede() {
  const kit = start(953, "#6d675b", 120), rnd = kit.rnd, faces: Part[] = [], film: Item[] = [], ca: Item[] = [], p4: Item[] = [], hex = (y: number, z: number, a: number, b: number): P2[] => Array.from({ length: 6 }, (_, k) => { const t = (k / 6) * turn; return [y + Math.cos(t) * a, z + Math.sin(t) * b]; }), list: [number, number, number][] = [[0, -12.99, 0]];
  // Os cristais se encostam, com um filme fino de água entre eles, e seguem para fora da tela por todos os lados.
  for (let i = -4; i <= 4; i++) for (let j = -7; j <= 3; j++) if (i || j) list.push([i * 32.4 + (rnd() - 0.5) * 0.6, -12.99 + (j + (i % 2 ? 0.5 : 0)) * 27, -0.3 - rnd() * 2.2]);
  for (const [y, z, x] of list) { const o = hex(y, z, 21, 15); faces.push({ g: slab((u, v, q) => { const i = v * 6, k = Math.floor(i) % 6, l = (k + 1) % 6, f = i % 1; return [mix(-60, x, u), mix(y, mix(o[k][0], o[l][0], f), 0.02 + 0.98 * q), mix(z, mix(o[k][1], o[l][1], f), 0.02 + 0.98 * q)]; }, 1, 6, 1), c: vary("#ffffff", 0.08, rnd) }); }
  kit.add("Cristal do esmalte", surface(30, 30, (u, v) => [-7, mix(-150, 150, v), mix(-200, 70, u)]), kit.matter("#a39a87", { both: true, soft: 0.4, grain: 0.4 }));
  kit.joined("Cristal do esmalte", faces, kit.matter("#ece6d6", { soft: 0.55, gloss: 0.8, rough: 0.16, grain: 0.6, tone: 0.05 }));
  // Camadas de átomos na face cortada e na de cima, perto da chegada.
  const step = 0.94, high = -12.99 + 15 * Math.sin(Math.PI / 3);
  for (let i = -23; i <= 23; i++) for (let j = 0; j < 34; j++) { const y = i * step + (j % 2) * step * 0.5, z = high - j * step * 0.866 - 0.2; if (Math.abs(y) / 21 + Math.abs(z + 12.99) / (15 * 1.732) > 0.97) continue; ca.push({ p: [0.05, y, z], s: 0.24 }); p4.push({ p: [0.08, y + step * 0.5, z - step * 0.28], s: 0.17 }); }
  for (let i = -16; i <= 16; i++) for (let j = 0; j < 24; j++) { const y = i * step + (j % 2) * step * 0.5, x = -0.3 - j * 0.69; if (Math.abs(y) > 10.3) continue; ca.push({ p: [x, y, high + 0.06], s: 0.24 }); p4.push({ p: [x - 0.34, y + step * 0.45, high + 0.08], s: 0.17 }); }
  const at = ca.reduce((a, b) => (Math.hypot(...b.p) < Math.hypot(...a.p) ? b : a)).p.slice() as P3;
  kit.many("Cálcio", new T.SphereGeometry(1, 8, 6), kit.matter("#5fdc7c", { soft: 0.6, gloss: 0.5 }), ca);
  kit.many("Fosfato", new T.SphereGeometry(1, 7, 5), kit.matter("#ff9b2f", { soft: 0.6, gloss: 0.4 }), p4);
  // Entre um cristal e outro sobra um filme fino de água e proteína.
  for (let i = 0; i < 26000 && film.length < 700; i++) { const p: P3 = [kit.between(-2.6, 0.2), kit.between(-52, 46), kit.between(-60, 36)]; if (list.every(([y, z]) => Math.abs(p[2] - z) > 13.1 || Math.abs(p[1] - y) + Math.abs(p[2] - z) * 0.808 > 21.1)) film.push({ p, x: [rnd() - 0.5, rnd() - 0.5, rnd() - 0.5] }); }
  sea(kit, film, 0.2);
  for (const o of kit.root.children) o.position.set(-at[0], -at[1], -at[2]);
  kit.mark("Cálcio", 0.2, 0, 0); kit.mark("Fosfato", 0.2, step * 1.5, -step * 0.28); kit.mark("Cristal do esmalte", 0.1, -6, -16);
  shellUp(kit, 24, 95, 42);
  return kit;
}

/** Ácido hialurônico: um fio comprido de açúcares, cercado de água. */
export function hialuronato() {
  const kit = start(967, "#14130b", 56), rnd = kit.rnd, balls: Item[] = [], minus: Item[] = [], chain = (path: P3[], n: number) => { for (const [i, b] of beads(path, n, 0.27, (k) => (k % 2 ? "#f0b64c" : "#f7dc9a")).entries()) { balls.push(b); if (i % 2) minus.push({ p: [b.p[0] + 0.3 * Math.cos(i * 2.2), b.p[1] + 0.1, b.p[2] + 0.34 * Math.sin(i * 2.2)], s: 0.14 }); } };
  chain(curve([[-9, -30, -6], [-5, -18, 2], [-1.4, -8, -1.4], [0, 0, 0], [-1.2, 8, 1.2], [-5, 18, -2], [-8, 30, 6]], 120), 140);
  for (let i = 0; i < 26; i++) { const a = rnd() * 6.28, c: P3 = [-4 - rnd() * 18, kit.between(-20, 20), kit.between(-15, 15)]; chain(curve(Array.from({ length: 7 }, (_, k): P3 => { const f = (k - 3) * 8; return [c[0] + 1.6 * Math.sin(f * 0.3 + i), c[1] + Math.cos(a) * f + 1.8 * Math.sin(f * 0.23 + i), c[2] + Math.sin(a) * f + 1.8 * Math.cos(f * 0.27)]; }), 80), 92); }
  // Mais ao fundo, as cadeias continuam para todos os lados: cada conta vira um gomo do mesmo fio.
  const rest: Part[] = yonder(kit, 9, 52, 12, 34).map((c, i) => { const a = rnd() * 6.28, b = (rnd() - 0.5) * 1.6, d: P3 = [Math.sin(b), Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a)], way = curve(Array.from({ length: 6 }, (_, k): P3 => { const f = (k - 2.5) * 7; return [c[0] + d[0] * f + 1.6 * Math.sin(f * 0.3 + i), c[1] + d[1] * f + 1.8 * Math.sin(f * 0.23 + i), c[2] + d[2] * f + 1.8 * Math.cos(f * 0.27 + i)]; }), 54); return { g: tube(way, (k) => 0.2 + 0.09 * Math.cos(k * 53 * Math.PI), 3, { cap: 0 }), c: i % 2 ? "#f0b64c" : "#f7dc9a" }; });
  kit.joined("Açúcar da cadeia", rest, kit.matter("#ffffff", { soft: 0.65, gloss: 0.35, tone: 0 }));
  mist(kit, yonder(kit, 3, 42, 4.2, 34));
  kit.back = "#6f6547";
  kit.haze = 66;
  kit.crowd("Açúcar da cadeia", (fine) => new T.SphereGeometry(1, fine ? 10 : 6, fine ? 8 : 4), kit.matter("#ffffff", { soft: 0.65, gloss: 0.35, tone: 0 }), balls, 6);
  kit.many("Carga negativa", new T.OctahedronGeometry(1.15), kit.matter("#ef6a5a", { soft: 0.6, glow: 0.2 }), minus);
  water(kit, 1100, (p) => Math.hypot(p[0], p[2]) > 0.8);
  kit.mark("Açúcar da cadeia", 0.25, 0, 0); kit.mark("Carga negativa", minus[34].p[0], minus[34].p[1], minus[34].p[2]);
  const m = minus.slice(0, 70).reduce((a, b) => (Math.hypot(b.p[0], b.p[1] - 2, b.p[2]) < Math.hypot(a.p[0], a.p[1] - 2, a.p[2]) ? b : a)); kit.marks[kit.marks.length - 1].p = [...m.p];
  return kit;
}

/** Fibrilina: proteínas compridas, de pedaços em fila, lado a lado num fiozinho que corre em Z. */
export function fibrilina() {
  const kit = start(991, "#0c1419", 62), rnd = kit.rnd, step = 2.7, own: Item[] = [], ca: Item[] = [], far: Item[] = [];
  const wire = (cx: number, cy: number, home: boolean) => {
    for (let c = 0; c < 8; c++) for (let k = -30; k <= 13; k++) {
      const z = k * step + (c % 4) * 0.68 * (home && !c ? 0 : 1), a = (c / 8) * turn + 0.035 * z, r = 4.35 + 0.18 * Math.sin(k * 2.1 + c), p: P3 = [cx + Math.cos(a) * r, cy + Math.sin(a) * r, z], big = (k + c * 3 + 40) % 7 === 0;
      if (home) {
        own.push({ p, s: big ? 1.16 : 1, x: [0.2 * Math.sin(k * 1.7), 0.2 * Math.cos(k * 2.3 + c), 1], spin: k * 1.9, c: big ? "#d99f7e" : vary("#efd9a8", 0.1, rnd) });
        // O cálcio fica preso no encontro de dois pedaços.
        if (!big && Math.cos(a) > -0.2) ca.push({ p: [cx + Math.cos(a) * (r + 1.02), cy + Math.sin(a) * (r + 1.02), z + step / 2], s: 0.34 });
      } else far.push({ p, s: big ? 1.16 : 1, x: [0, 0.2 * Math.cos(k * 2.3 + c), 1], c: big ? "#d99f7e" : vary("#efd9a8", 0.1, rnd) });
    }
  };
  wire(-5.55, 0, true);
  const homes: P2[] = [[-5.55, 0], [-8, 13], [-7, -13.2], [-19, 5], [-18, -8], [-21, 18], [-20, -20], [-31, -2], [-30, 11], [-11, 27], [-10, -28], [-14, 40], [-13, -41]];
  for (const [x, y] of homes.slice(1)) wire(x, y, false);
  // Peça de um pedaço: 2,7 nm de comprimento, deitada na direção do fio.
  const skin = kit.matter("#ffffff", { soft: 0.75, gloss: 0.35, rough: 0.35, grain: 1.1, tone: 0.1, bump: 0.35, pebble: [0.5, 0.2, 0.14] });
  // Nos fios vizinhos, tudo o que aparece é redondo. Só economiza o que outro fio tapa ou o que cai fora da tela.
  const flat = Math.hypot(eye[0], eye[1]), covers = (p: P3) => homes.filter(([x, y]) => { const a = x - p[0], b = y - p[1], ahead = (a * eye[0] + b * eye[1]) / flat; return ahead > 1.2 && Math.abs(a * eye[1] - b * eye[0]) / flat < 4.3; }).length;
  const grade = (i: Item) => { const px = seen(i.p, 3, 38), over = covers(i.p); return !px || over > 1 ? 0 : over ? 1 : px > 48 ? 3 : 2; };
  for (const [n, w, h] of [[3, 18, 12], [2, 13, 9], [1, 7, 5], [0, 5, 4]]) kit.many("Fibrilina", blob([1.5, 1.2, 1.2], 0.075, 5, w, h), skin, own.filter((i) => grade(i) === n));
  for (const [n, w, h] of [[3, 14, 9], [2, 9, 6], [1, 6, 5], [0, 5, 4]]) kit.many("Fibrilina", blob([1.5, 1.2, 1.2], 0.075, 5, w, h), skin, far.filter((i) => grade(i) === n && covers(i.p) < 3));
  kit.many("Cálcio preso na proteína", ball(1, 1), kit.matter("#7df06d", { glow: 0.35, tone: 0 }), ca);
  water(kit, 900, (p) => Math.hypot(p[0] + 5.55, p[1]) > 6.4 && covers(p) < 3, [-16, 16], [-14, 8]);
  kit.mark("Fibrilina", 0, 0, 0);
  const c = ca.reduce((a, b) => (Math.hypot(b.p[0], b.p[1] - 1, b.p[2] - 4) < Math.hypot(a.p[0], a.p[1] - 1, a.p[2] - 4) ? b : a));
  kit.mark("Cálcio preso na proteína", ...c.p);
  kit.back = "#33424a";
  kit.haze = 85;
  shellUp(kit, 17, 55, 23);
  return kit;
}

/** Líquido claro do olho: água com um pouco de sal, açúcar e oxigênio. */
export function aguaDoOlho() {
  const kit = start(971, "#0a161d", 50), hexose = join(Array.from({ length: 6 }, (_, k) => ({ g: ball(0.14, 1).translate(Math.cos((k / 6) * turn) * 0.2, Math.sin((k / 6) * turn) * 0.2, 0), c: k ? "#5b6468" : "#ec4338" }))), pair = join([1, -1].map((s) => ({ g: ball(0.15, 2).translate(0.09 * s, 0, 0) })));
  const all = sea(kit, [{ p: [0, 0, 0], x: [0.2, 1, 0.3] }, ...spread(kit, 3000, [-16, 6], [-20, 20], [-13, 13], (p) => Math.hypot(...p) > 0.5)], 0.18, { tall: 16, round: 12 })!, sugar = drift(kit, "Glicose", hexose, "#ffffff", spread(kit, 34, [-10, 3], [-14, 14], [-9, 9], (p) => Math.hypot(...p) > 1.4), 0.3)!, o2 = drift(kit, "Oxigênio (O₂)", pair, "#ff6a5c", spread(kit, 22, [-8, 3], [-14, 14], [-9, 9], (p) => Math.hypot(...p) > 1.4), 0.4)!, na = drift(kit, "Sódio (Na⁺)", ball(0.17, 2), "#a36bf0", spread(kit, 60, [-10, 3], [-14, 14], [-9, 9], (p) => Math.hypot(...p) > 1.2), 0.3)!;
  mist(kit, yonder(kit, 5, 36, 2.3, 17, (p) => seen(p, 0.3, 16) > 0), 16);
  kit.back = "#4f8294";
  kit.haze = 44;
  drift(kit, "Proteína dissolvida", blob([2, 2.3, 1.9], 0.2, 4, 60, 40), "#7fb4e8", [{ p: [-9, 10, 3] }, { p: [-13, -11, -5] }], 0.5, { grain: 1, bump: 0.4 });
  kit.follow("Água", all, 0, 0, 0); kit.follow("Glicose", sugar, 0, 2, 1.5); kit.follow("Oxigênio (O₂)", o2, 0, -2, -1.5); kit.follow("Sódio (Na⁺)", na, 0, -2, 2);
  return kit;
}
