import * as T from "three";
import { nuclei } from "./deepCells";
import { retreat } from "./deepFibre";
import { beyond } from "./deepInside";
import { Kit, blob, curve, honeycomb, mix, redCell, slab, strand, surface, tube, vary, type Item, type P2, type P3 } from "./deepKit";
import { band, layers, round, sheet, wool } from "./deepSlice";
import type { Part } from "./deepSolid";

/** De que lado se entra na placenta: pelo do bebê, pelo da mãe ou pelos vasos que correm por cima. */
export type PlacentaSide = "bebe" | "mae" | "vasos";

/** Placenta em corte: entre as duas placas, as árvores de vilosidades ficam mergulhadas no sangue da mãe. Uma unidade são 2 mm. */
export function placenta(side: PlacentaSide = "bebe") {
  const kit = new Kit(739), rnd = kit.rnd, lid = new T.Group(), mother = side === "mae", W = 9, X0 = -9, end = 12.2, base = 10.9, plate = 0.6;
  kit.unit = 2e-3;
  kit.haze = 13;
  kit.back = mother ? "#a8935f" : "#8a5348";
  kit.root.add(lid);
  /** Altura na cena a partir da distância `d` ao lado do bebê. */
  const z = (d: number) => (mother ? d - 9.7 : 1.9 - d), layer = layers(kit, lid, 22, X0, 10, 170), wave = (y: number, x: number) => 0.09 * Math.sin(y * 0.6 + 0.4) + 0.05 * Math.sin(x * 0.7 + y);
  const slice = (name: string, a: number, b: number, color: string, look = {}, only?: "tampa" | "bloco") => { const at = (d: number) => (x: number, y: number) => z(d) + wave(y, x) * (d < 5 ? 1 : 1.6), [lo, hi] = mother ? [at(a), at(b)] : [at(b), at(a)]; layer(name, lo, hi, color, { grain: 3, tone: 0.12, bump: 0.2, rough: 0.35, soft: 0.5, gloss: 0.4, ...look }, only); };
  slice("Âmnio", 0, 0.06, "#e6dcd8", { gloss: 0.8, rough: 0.15, soft: 0.8 });
  slice("Placa coriônica", 0.06, plate, "#d6b3a8", { lines: ["y", 0.08, 0.2] });
  slice("Placa basal", base, end, "#b9655c", { pebble: [0.3, 0.6, 0.3], tone: 0.2, bump: 0.35 });
  // A placenta fica presa na parede do útero: é do músculo dele que chegam as artérias.
  if (!mother) slice("Miométrio", end, end + 9, "#b9685f", { grain: 2.4, tone: 0.16, bump: 0.3, soft: 0.4, gloss: 0.2, rough: 0.55, lines: ["y", 0.16, 0.3] });
  if (mother) slice("Líquido amniótico", -18, 0, "#d8c88f", { gloss: 0.8, rough: 0.12, bump: 0.03, tone: 0.05, soft: 0.8 });
  else {
    // Depois do músculo, a capa lisa do útero e o tecido vizinho, com gordura. Tudo segue para fora da tela.
    slice("Perimétrio", end + 9, end + 9.2, "#efd9cc", { gloss: 0.7, rough: 0.2 });
    slice("Tecido conjuntivo", end + 9.2, 30, "#e3b8a2", { grain: 2, tone: 0.14, bump: 0.3, lines: ["y", 0.12, 0.2], gloss: 0.1, rough: 0.6 });
    const fat: Part[] = [];
    for (let i = 0; i < 2; i++) for (let k = 0; k < 9; k++) { const y = 7 - k * 3.7 + (i % 2) * 1.8 + 0.4 * Math.sin(k * 5 + i), d = end + 11.6 + i * 3.8 + 0.4 * Math.cos(k * 3 + i); fat.push({ g: sheet(round([y, z(d)], 1.62 + 0.14 * Math.sin(k * 7 + i * 3), 40, 0.07, k + i * 4), 0.012), c: vary("#ffffff", 0.1, rnd) }); }
    kit.joined("Gordura", fat, kit.matter("#f3cf79", { both: true, pebble: [0.06, 0.9, 0.34], soft: 0.7, grain: 2, tone: 0.1 }));
  }
  slice("Sangue da mãe", plate, base, "#8f2028", { grain: 1.4, tone: 0.16, soft: 0.5, gloss: 0.5 }, "tampa");
  // No fundo e na frente, o sangue da mãe: solto entre as vilosidades, sem vaso em volta.
  kit.add("Sangue da mãe", slab((u, v, w) => [mix(X0, -6.4, u), mix(-22, 22, v), mix(z(base), z(plate), w)], 1, 20, 20), kit.matter("#7a161f", { grain: 1.2, tone: 0.3, bump: 0.2, soft: 0.4 }));
  kit.add("Sangue da mãe", sheet([[-22, z(plate)], [22, z(plate)], [22, z(base)], [-22, z(base)]], -0.02), kit.matter("#c2222c", { alpha: 0.2, soft: 0.9, gloss: 0.7, rough: 0.2, both: true })).renderOrder = 5;

  // Árvores de vilosidades: um tronco sai da placa do bebê e se divide em ramos cada vez mais finos.
  const twigs: { fine: boolean; part: Part }[] = [], down = mother ? 1 : -1;
  // Raminho fino: sem tampa nas pontas, que são estreitas demais para aparecer.
  const open = (g: T.BufferGeometry, sides: number, steps: number) => g.setIndex(Array.from(g.index!.array).slice(0, 6 * sides * steps));
  const grow = (p: P3, d: T.Vector3, r: number, len: number, level: number, tint: T.Color) => {
    const e = new T.Vector3(...p).addScaledVector(d, len), bend = new T.Vector3((rnd() - 0.5) * 0.3, (rnd() - 0.5) * 0.3, (rnd() - 0.5) * 0.2).multiplyScalar(len), m = new T.Vector3(...p).lerp(e, 0.5).add(bend), path = curve([p, [m.x, m.y, m.z], [e.x, e.y, e.z]], level < 2 ? 10 : level < 3 ? 5 : level < 4 ? 2 : 1);
    // Nenhum raminho atravessa a placa da mãe nem sai do bloco.
    if (path.some((q) => Math.abs(q[1]) > W || (mother ? q[2] > z(base) - 0.08 : q[2] < z(base) + 0.08) || (mother ? q[2] < z(plate) - 0.3 : q[2] > z(plate) + 0.3))) return;
    const way = path.map((q): P3 => [Math.min(q[0], -0.01), q[1], q[2]]), sides = [10, 7, 5, 4, 3, 3][level];
    twigs.push({ fine: level > 2, part: { g: level > 2 ? open(tube(way, (k) => r * (1 - 0.18 * k - 0.45 * k ** 6), sides, { cap: 0 }), sides, way.length - 1) : tube(way, (k) => r * (1 - 0.3 * k), sides, { cap: 0.9 }), c: tint } });
    if (level > 4) return;
    const n = level < 1 ? 5 : level < 3 ? 3 : 2 + (rnd() < 0.5 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const at = path[Math.min(path.length - 1, Math.round((0.28 + (0.72 * (i + 1)) / n) * (path.length - 1)))], turn = rnd() * 6.283, open = 0.55 + rnd() * 0.5, u = new T.Vector3(1, 0, 0).cross(d).normalize(), v = new T.Vector3().crossVectors(d, u), nd = d.clone().multiplyScalar(Math.cos(open)).addScaledVector(u, Math.sin(open) * Math.cos(turn)).addScaledVector(v, Math.sin(open) * Math.sin(turn)).normalize();
      grow(at, nd, r * 0.6, len * (level < 1 ? 0.46 : 0.74), level + 1, tint);
    }
  };
  for (const [x, step, shift] of [[-0.55, 2.35, 0.4], [-2.3, 2.6, 1.4], [-4.5, 3, 0.2]] as P3[]) for (let y = -W + shift; y < W; y += step) grow([x + (rnd() - 0.5) * 0.5, y + (rnd() - 0.5) * 0.5, z(plate - 0.1)], new T.Vector3((rnd() - 0.5) * 0.16, (rnd() - 0.5) * 0.3, down * -1 * (mother ? -1 : 1) * (mother ? -1 : 1)).setZ(mother ? 1 : -1).normalize(), 0.24 + rnd() * 0.08, 6.4 + rnd() * 2.4, 0, vary("#ffffff", 0.12, rnd));
  const fuzz = { pebble: [0.034, 0.5, 0.12] as P3, soft: 0.6, grain: 4, tone: 0.1, gloss: 0.3 };
  kit.joined("Vilosidade da placenta", twigs.filter((t) => !t.fine).map((t) => t.part), kit.matter("#d58f8c", fuzz));
  kit.joined("Vilosidade da placenta", twigs.filter((t) => t.fine).map((t) => t.part), kit.matter("#e0837f", { ...fuzz, pebble: [0.018, 0.5, 0.12] }));
  // Em volta da chegada: pontas de vilosidades cortadas, do tamanho certo, com os capilares do bebê dentro.
  const ends: Part[] = [], faces: Part[] = [], reds: Part[] = [], R = 0.02, seats = honeycomb(0.75, 0.75, 0.058, 0.4, rnd), near = seats.reduce((a, b) => (Math.hypot(...b) < Math.hypot(...a) ? b : a)).slice() as P2;
  for (const s of seats) {
    const c: P2 = [s[0] - near[0], s[1] - near[1] - 0.0183], own = Math.hypot(c[0], c[1] + 0.0183) < 1e-6, far = Math.hypot(...c), r = own ? R : R * (0.7 + 0.5 * rnd()), x = own ? 0 : kit.between(-0.03, 0.004);
    if (far > 0.7 || (!own && rnd() < far * 0.8)) continue;
    ends.push({ g: tube(curve([[-0.36, c[0] + (rnd() - 0.5) * 0.3, c[1] + (rnd() - 0.5) * 0.3], [-0.14, c[0] + (rnd() - 0.5) * 0.05, c[1] + (rnd() - 0.5) * 0.05], [x, ...c]], 9), r, 14, { cap: 0 }), c: vary("#ffffff", 0.12, rnd) });
    faces.push({ g: sheet(round(c, r * 0.93, 20, 0.03, far * 40), x + 0.0008), c: vary("#ffffff", 0.08, rnd) });
    for (let k = 0; k < 3; k++) { const a = own && !k ? Math.PI / 2 : rnd() * 1.4 + k * 2.09, q = own && !k ? r * 0.68 : r * 0.56; reds.push({ g: sheet(round([c[0] + Math.cos(a) * q, c[1] + Math.sin(a) * q], r * 0.24, 12), x + 0.0016) }); }
  }
  kit.joined("Vilosidade da placenta", ends, kit.matter("#dd8a90", { soft: 0.6, grain: 20, pebble: [0.004, 0.6, 0.2] }));
  kit.joined("Vilosidade da placenta", faces, kit.matter("#f4d5cb", { both: true, soft: 0.6, grain: 30 }));
  kit.joined("Capilar do bebê", reds, kit.matter("#c92a30", { both: true, soft: 0.5 }));

  // Vasos do bebê, que correm por cima da placa e descem para dentro das árvores.
  const lane = (y: number, r: number, way: number) => tube(curve([[-9, y - 1.2 * way, z(-0.02)], [-6, y - 0.2 * way, z(-0.04)], [-3, y + 0.5 * way, z(-0.02)], [-0.9, y + 0.1 * way, z(0.05)], [-0.25, y, z(0.4)], [-0.2, y - 0.05, z(1.5)]], 46).map((p): P3 => [p[0], p[1], p[2] + (p[0] < -1 ? wave(p[1], p[0]) : wave(p[1], p[0]) * 0.6)]), r, 12), arteries: Part[] = [], veins: Part[] = [];
  for (const [y, way] of [[-5.6, 1], [-1.75, -1], [2.7, 1], [6.6, -1]] as P2[]) { arteries.push({ g: lane(y, 0.19, way) }); veins.push({ g: lane(y + 0.62, 0.26, way * 0.8) }); }
  kit.joined("Artéria do bebê", arteries, kit.matter("#6b4788", { gloss: 0.6, soft: 0.45, rough: 0.3 }));
  kit.joined("Veia do bebê", veins, kit.matter("#d8463d", { gloss: 0.6, soft: 0.45, rough: 0.3 }));

  // Do lado da mãe: artérias em mola que jogam sangue entre as vilosidades, e veias que o recolhem.
  const coils: Part[] = [], drains: Part[] = [], feeders: Part[] = [], jet = kit.matter("#e2443f", { soft: 0.8, glow: 0.2 });
  for (const y of [-5.1, -1.15, 3.1, 6.7]) {
    coils.push({ g: tube(Array.from({ length: 80 }, (_, i): P3 => { const f = i / 79, t = f * 4.5 * 6.283; return [-0.08 + 0.12 * Math.cos(t), y + 0.17 * Math.sin(t), z(mix(end + 0.1, base - 0.05, f))]; }), (f) => 0.07 + 0.05 * f, 9) });
    drains.push({ g: tube(curve([[-0.1, y + 1.3, z(end + 0.1)], [-0.02, y + 1.15, z(mix(base, end, 0.5))], [-0.1, y + 1.25, z(base - 0.05)]], 16), 0.2, 12, { cap: 0 }) });
    if (!mother) {
      feeders.push({ g: tube(curve([[-0.02, y - 0.7, z(end + 9)], [0.02, y - 0.25, z(end + 6)], [0, y + 0.3, z(end + 3)], [-0.02, y + 0.02, z(end)]], 26), 0.12, 11) });
      drains.push({ g: tube(curve([[-0.06, y + 0.7, z(end + 9)], [-0.02, y + 1.05, z(end + 5.6)], [-0.08, y + 1.5, z(end + 2.6)], [-0.1, y + 1.3, z(end)]], 26), 0.2, 12) });
    }
    for (const s of [-0.7, 0, 0.7]) kit.stream("Sangue da mãe", new T.SphereGeometry(0.04, 6, 4), jet, curve([[-0.1, y, z(base)], [0.03, y + s * 0.5, z(base - 1.6)], [0.03, y + s * 2.0, z(base - 3.4)], [0.02, y + s * 3 + 0.4, z(base - 1.4)], [-0.05, y + 1.25, z(base)]], 40), 26, 0.05, { spread: 0.16 });
  }
  kit.joined("Artéria espiral da mãe", coils, kit.matter("#d8463d", { gloss: 0.4, soft: 0.45 }));
  if (feeders.length) kit.joined("Artéria", feeders, kit.matter("#d8463d", { gloss: 0.4, soft: 0.45 }));
  kit.joined("Veia", drains, kit.matter("#6b4788", { gloss: 0.4, soft: 0.45, both: true }));

  const show: [string, number, number, number][] = [["Âmnio", 0.02, 0.7, z(0.03)], ["Placa coriônica", 0.02, -0.5, z(0.36)], ["Veia do bebê", -0.1, 3.34, z(0.1)], ["Artéria do bebê", -0.1, -1.75, z(0.12)], ["Sangue da mãe", 0.02, 1.6, z(6.4)], ["Placa basal", 0.02, 0.5, z(11.6)], ["Artéria espiral da mãe", 0.08, -1.15, z(11.4)], ["Veia", 0.1, 0.05, z(11.2)]];
  if (!mother) show.push(["Miométrio", 0.02, 1.1, z(end + 3.4)]);
  for (const [name, ...p] of show) kit.mark(name, ...p);
  const stem = twigs.find((t) => !t.fine)?.part.g.attributes.position;
  if (stem) { let best: P3 = [0, 0, 0], d = 1e9; for (const t of twigs) { if (t.fine) continue; const p = t.part.g.attributes.position; for (let i = 0; i < p.count; i += 7) { const e = Math.hypot(p.getX(i) + 0.3, p.getY(i) + 1.2, p.getZ(i) - z(3.6)); if (e < d) { d = e; best = [p.getX(i), p.getY(i), p.getZ(i)]; } } } kit.mark("Vilosidade da placenta", ...best); }
  kit.mark("Vilosidade da placenta", 0.002, 0, -0.026);
  kit.mark("Capilar do bebê", 0.003, 0, -0.005);
  kit.middle = [0, 0, mother ? (z(0) + z(end)) / 2 : z(8.6)];
  beyond(kit, mother ? z(-18) : z(30), { span: 9, fall: 0.3, rise: 0.9, lid });
  retreat(kit, lid);
  return kit;
}

/** Vilosidades cortadas de través: dentro, os capilares do bebê; em volta, o sangue da mãe. Unidade: 10 µm. */
export function vilosidade() {
  const kit = new Kit(743), rnd = kit.rnd, top = 0.34;
  kit.unit = 1e-5;
  kit.haze = 19;
  kit.back = "#7a1a20";
  const list: { c: P2; R: number }[] = [{ c: [0, top - 4], R: 4 }, { c: [-9.6, -6.4], R: 3.7 }, { c: [9.2, -4.9], R: 3.9 }, { c: [4.7, 4.9], R: 3.3 }, { c: [-5.4, 4.6], R: 3.5 }, { c: [-1.4, -13.4], R: 4.2 }, { c: [13.2, 3.6], R: 3.4 }, { c: [-14, 1.9], R: 3.6 }, { c: [9.6, -14], R: 3.9 }, { c: [-11.4, -15], R: 3.7 }, { c: [0.1, 12.9], R: 3.4 }, { c: [-10, 11.6], R: 3.4 }, { c: [10, 12], R: 3.5 }, { c: [2.6, -22.6], R: 4 }, { c: [-7.5, -23.4], R: 3.8 }, ...([[12, -23.8, 3.8], [-17, -23, 3.8], [-2.4, -32, 4], [7.6, -31.6, 3.8], [-12.4, -32.2, 4], [-22, -31.4, 3.9]] as P3[]).map(([y, z, R]) => ({ c: [y, z] as P2, R }))];
  const coat: Part[] = [], face: Part[] = [], flesh: Part[] = [], line: Part[] = [], walls: Part[] = [], plasma: Part[] = [], under: Part[] = [], cores: Item[] = [], blood: Item[] = [], fuzz: Item[] = [], fringe: Part[] = [], lumens: { c: P2; r: number }[] = [];
  const ring = (c: P2, r: (a: number) => number, n = 90): P2[] => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * 6.2832; return [c[0] + Math.cos(a) * r(a), c[1] + Math.sin(a) * r(a)]; });
  // As vilosidades de longe vêm subindo para a frente: assim elas enchem a tela até a beirada.
  const lift = (z: number) => 0.85 * Math.max(0, -z - 15);
  list.forEach(({ c, R }, n) => {
    const own = !n, x = own ? 0 : kit.between(-0.5, 0) + lift(c[1]), out = (a: number) => R * (own ? 1 - 0.02 * (1 - Math.sin(a)) * (1 + Math.cos(a * 3)) : 1 + 0.045 * Math.sin(a * 3 + n) + 0.025 * Math.cos(a * 5 + n));
    // Capilares do bebê: alguns encostam na beirada, e ali a parede fica bem fina.
    const vessels = own ? [{ a: Math.PI / 2, r: 0.95, edge: 0.16 }, { a: 3.75, r: 1.0, edge: 0.18 }, { a: 5.7, r: 0.82, edge: 0.3 }] : Array.from({ length: 3 }, (_, k) => ({ a: k * 2.1 + rnd() * 0.9 + n, r: 0.75 + rnd() * 0.35, edge: k ? 0.18 : 0.6 }));
    const slim = (a: number) => Math.max(0, ...vessels.map((q) => (q.edge < 0.25 ? 1 - Math.abs(Math.atan2(Math.sin(a - q.a), Math.cos(a - q.a))) / 0.42 : 0))), thick = (a: number) => 0.44 + 0.1 * Math.sin(a * 6 + n) - 0.32 * Math.min(1, slim(a) * 1.8);
    coat.push({ g: strand({ at: c, r: Array.from({ length: 60 }, (_, i) => out((i / 60) * 6.2832)) }, -11 + lift(c[1]), x - 0.01, { dome: 0 }), c: vary("#ffffff", 0.08, rnd) });
    const edge = ring(c, out), inn = ring(c, (a) => out(a) - thick(a));
    face.push({ g: band(edge, inn, x + 0.01) });
    flesh.push({ g: sheet(inn.slice(0, -1), x), c: vary("#ffffff", 0.05, rnd) });
    line.push({ g: tube(inn.map((p): P3 => [x + 0.02, ...p]), 0.022, 5, { cap: 0 }) });
    fringe.push({ g: band(ring(c, (a) => out(a) + 0.1), edge, x) });
    if (own) for (let i = 0; i < 1100; i++) { const a = Math.PI / 2 + (i / 1100 - 0.5) * 3.4, r = out(a); for (const back of [0, -0.045]) fuzz.push({ p: [x + back, c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r], x: [0, Math.cos(a), Math.sin(a)], s: [0.11 + rnd() * 0.02, 0.0055, 0.0055] }); }
    // Núcleos do sinciciotrofoblasto: muitos, sem parede entre eles.
    for (let i = 0; i < 40; i++) { const a = (i / 40) * 6.2832 + (rnd() - 0.5) * 0.1; if (slim(a) > 0.1 || rnd() < 0.24) continue; const r = out(a) - thick(a) * 0.52; cores.push({ p: [x + 0.05, c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r], x: [0, -Math.sin(a), Math.cos(a)], s: [0.27, 0.1, 0.14], c: vary("#ffffff", 0.16, rnd) }); }
    for (let i = 0; i < 4; i++) { const a = rnd() * 6.28; if (slim(a) > 0.02) continue; const r = out(a) - thick(a) - 0.28; under.push({ g: strand({ at: [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r], r: Array.from({ length: 16 }, (_, k) => { const q = (k / 16) * 6.283 - a; return 0.27 + 0.2 * Math.abs(Math.sin(q)); }) }, x - 0.4, x + 0.03, { dome: 0.08 }), c: vary("#ffffff", 0.1, rnd) }); cores.push({ p: [x + 0.14, c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r], s: 0.19 }); }
    for (const q of vessels) {
      const r = q.r, d = out(q.a) - thick(q.a) - 0.05 - q.edge * (q.edge < 0.25 ? 0.15 : 2) - r, m: P2 = [c[0] + Math.cos(q.a) * d, c[1] + Math.sin(q.a) * d];
      lumens.push({ c: m, r });
      walls.push({ g: band(ring(m, () => r, 44), ring(m, () => r - 0.12, 44), x + 0.03) });
      plasma.push({ g: sheet(ring(m, () => r - 0.1, 40).slice(0, -1), x + 0.02) });
      cores.push({ p: [x + 0.08, m[0] + Math.cos(q.a + 2.4) * (r - 0.05), m[1] + Math.sin(q.a + 2.4) * (r - 0.05)], x: [0, -Math.sin(q.a + 2.4), Math.cos(q.a + 2.4)], s: [0.26, 0.07, 0.1] });
      if (own && q.edge === 0.16) blood.push({ p: [0.02, 0, -0.1], x: [0, 0, 1], s: 1 });
      for (let k = 0; k < (n > 14 ? 3 : 5); k++) { const a = k * 1.26 + rnd(), f = (r - 0.42) * (k ? 1 : 0.2), p: P2 = [m[0] + Math.cos(a) * f, m[1] + Math.sin(a) * f]; if (own && q.edge === 0.16 && p[1] > -0.55) continue; blood.push({ p: [x + 0.1 + 0.08 * (k % 2), ...p], x: [0.3 + rnd(), rnd() - 0.5, rnd() - 0.5], s: 0.9 + rnd() * 0.12, c: vary("#ffffff", 0.14, rnd) }); }
    }
  });
  kit.joined("Sinciciotrofoblasto", coat, kit.matter("#c97f98", { pebble: [0.22, 0.7, 0.25], grain: 2.4, tone: 0.1, soft: 0.6, gloss: 0.3 }));
  kit.joined("Sinciciotrofoblasto", face, kit.matter("#c46f90", { both: true, grain: 3, tone: 0.12, bump: 0.16, soft: 0.55 }));
  kit.joined("Microvilosidade", fringe, kit.matter("#e6a7bd", { both: true, soft: 0.8, alpha: 0.55 }));
  kit.many("Microvilosidade", tube([[0, 0, 0], [1, 0, 0]], 1, 4, { cap: 0 }), kit.matter("#f0bccd", { soft: 0.8 }), fuzz);
  kit.joined("Tecido conjuntivo", flesh, kit.matter("#f3d6cc", { both: true, grain: 2, tone: 0.12, bump: 0.2, soft: 0.6 }));
  kit.joined("Membrana basal", line, kit.matter("#f4e4b6", { soft: 0.7 }));
  kit.joined("Citotrofoblasto", under, kit.matter("#e0ae78", { soft: 0.6, grain: 3 }));
  kit.joined("Capilar do bebê", walls, kit.matter("#ea8c7e", { both: true, soft: 0.6 }));
  kit.joined("Plasma", plasma, kit.matter("#f3dca0", { both: true, soft: 0.8 }));
  wool(kit, "Colágeno", 420, () => { const { c, R } = list[Math.floor(rnd() * list.length)], a = rnd() * 6.283, r = Math.sqrt(rnd()) * (R - 1), p: P2 = [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r]; return lumens.some((l) => Math.hypot(p[0] - l.c[0], p[1] - l.c[1]) < l.r + 0.45) ? null : c[1] < -15 ? null : p; }, { long: 0.5, thin: 0.03, color: "#fbeae2", swirl: 6, x: 0.02 });
  nuclei(kit, cores);
  const cell = redCell(0.37, 12, 4), red = (tone: string) => kit.matter(tone, { soft: 0.5, gloss: 0.35 });
  kit.crowd("Hemácia", (fine) => (fine ? redCell(0.37, 22, 9) : redCell(0.37, 12, 3)), red("#c4262e"), blood, 3);
  // No fundo, o mesmo sangue: hemácias encostadas, sem espaço vazio entre as vilosidades.
  kit.add("Sangue da mãe", slab((u, v, w) => { const q = mix(-60, 26, w); return [mix(-16, -9.4, u) + lift(q), mix(-40, 26, v), q]; }, 1, 1, 60), kit.matter("#b32a30", { pebble: [0.85, 1, 0.5], grain: 1.4, tone: 0.2, soft: 0.5, gloss: 0.2 }));
  // Sangue da mãe: corre livre por entre as vilosidades, sem parede de vaso.
  const free = (p: P2, gap: number) => list.every(({ c, R }) => Math.hypot(p[0] - c[0], p[1] - c[1]) > R * 1.06 + gap), loose: Item[] = [];
  for (let i = 0; i < 2300; i++) { const z = kit.between(-38, 14), p: P2 = [kit.between(-15, 14) + Math.min(0, z * 0.2), z]; if (free(p, 0.36) && Math.hypot(p[0], p[1] - 1.2) > 1) loose.push({ p: [-0.1 - rnd() * 9 + lift(z), ...p], x: [rnd() - 0.5, rnd() - 0.5, rnd() - 0.5], spin: rnd() * 6, c: vary("#ffffff", 0.16, rnd) }); }
  // As que ficam atrás das outras, ou longe, têm menos lados.
  const near = (l: Item) => l.p[0] > -3.2 && Math.hypot(l.p[1], l.p[2]) < 15, sets = [true, false].map((fine) => { const own = loose.filter((l) => near(l) === fine); return { own, mesh: kit.many("Sangue da mãe", redCell(0.37, fine ? 11 : 7, 3), red("#d5333a"), own) }; }), at = new T.Matrix4(), q = new T.Quaternion(), pos = new T.Vector3(), scale = new T.Vector3(1, 1, 1), axis = new T.Vector3();
  kit.ticks.push((t) => { for (const { own, mesh } of sets) { own.forEach(({ p }, i) => { axis.set(Math.sin(i), Math.cos(i * 1.7), Math.sin(i * 2.3)).normalize(); q.setFromAxisAngle(axis, i + t * 0.35); at.compose(pos.set(p[0], p[1] + 0.2 * Math.sin(t * 0.5 + i), p[2] + 0.2 * Math.cos(t * 0.4 + i * 1.3)), q, scale); mesh.setMatrixAt(i, at); }); mesh.instanceMatrix.needsUpdate = true; } });
  for (const path of [[[0.25, -17, 0.3], [0.3, -9, 0.2], [0.3, -4.6, 0.35], [0.35, 0, 1.75], [0.35, 4.6, 0.2], [0.3, 9.1, 0.6], [0.2, 17, -0.6]], [[0.2, -17, -10.6], [0.3, -9, -11], [0.3, -5.2, -7.4], [0.3, -4.9, -1.5], [0.3, -0.7, 3.4], [0.2, -0.3, 8.6], [0.1, -5, 9.6], [0, -17, 7.6]]] as P3[][]) kit.stream("Sangue da mãe", cell, red("#e0383c"), curve(path, 90), 58, 0.016, { spread: 0.34, tumble: 0.5 });
  kit.mark("Sangue da mãe", 0.5, 2.1, 1.3);
  kit.mark("Sinciciotrofoblasto", 0.04, Math.cos(2.45) * 3.75, top - 4 + Math.sin(2.45) * 3.75);
  kit.mark("Microvilosidade", 0.02, -0.95, top + 0.0);
  const cito = under[0]?.g; if (cito) { cito.computeBoundingBox(); const m = cito.boundingBox!.getCenter(new T.Vector3()); kit.mark("Citotrofoblasto", 0.1, m.y, m.z); }
  kit.mark("Capilar do bebê", 0.06, 0.88, -0.6);
  kit.mark("Hemácia", 0.1, 0.1, -0.05);
  kit.mark("Tecido conjuntivo", 0.03, 0.9, -3.4);
  return kit;
}

/** Cordão umbilical cortado: duas artérias e uma veia, enroladas dentro da geleia. */
export function cordao() {
  const kit = new Kit(751), rnd = kit.rnd, lid = new T.Group(), R = 9, X = 16, far = 42, turn = 0.15;
  kit.unit = 0.85e-3;
  kit.haze = 46;
  kit.back = "#a8917c";
  kit.root.add(lid);
  // O centro do cordão fica abaixo da chegada, que para na geleia, logo depois da capa.
  const cz = 1.5 - R, bump = (a: number, x: number) => R * (1 + 0.035 * Math.sin(a * 2 + x * turn * 2) + 0.02 * Math.sin(a * 5 + x * 0.4)), sink = (x: number) => 0.024 * Math.max(0, -x - 13) ** 2, at = (a: number, r: number, x: number): P3 => [x, Math.cos(a) * r, cz + Math.sin(a) * r - sink(x)];
  const skin = kit.matter("#e8e4dc", { grain: 1.6, tone: 0.08, bump: 0.14, rough: 0.2, soft: 0.8, gloss: 0.8, alpha: 0.42, both: true }), hull = (x0: number, x1: number) => surface(34, 80, (u, v) => at(v * 6.2832, bump(v * 6.2832, mix(x0, x1, u)), mix(x0, x1, u)));
  kit.add("Âmnio", hull(-far, 0), skin).renderOrder = 6;
  // O cordão nasce no meio da placenta. O lado dela que olha para o bebê é liso, brilhante e cheio de vasos; no meio há o líquido.
  const ground = (x: number, y: number) => cz - 21 + 0.7 * Math.sin(x * 0.16 + y * 0.1) + 0.6 * Math.sin(y * 0.21 + 1) - 0.0035 * ((x + far) ** 2 + y * y) * 0.5, root: P2 = [-far + 2, 0];
  kit.add("Âmnio", surface(60, 60, (u, v) => { const x = mix(-130, 50, u), y = mix(-95, 95, v); return [x, y, ground(x, y)]; }), kit.matter("#c3a3a3", { both: true, grain: 0.5, tone: 0.16, bump: 0.2, soft: 0.6, gloss: 0.7, rough: 0.24 }));
  const branch = (name: string, tone: string, list: [turn: number, size: number][]) => kit.joined(name, list.flatMap(([a, size]) => { // Cada ramo sai de dentro do vaso de onde nasce.
      const way = (d: number) => { const f = (d - 3) / 81; return a + 0.1 * f + 0.08 * Math.sin(f * 9 + a * 3); }, line = (from: number, to: number, r: number, bend: number) => { const path = Array.from({ length: 26 }, (_, i): P3 => { const f = i / 25, d = mix(from, to, f), b = (bend ? way(from) + bend * f : way(d)), x = root[0] + Math.cos(b) * d, y = root[1] + Math.sin(b) * d; return [x, y, ground(x, y) + r * 0.35]; }); return { g: tube(path, (k) => r * (1 - 0.6 * k), 9), c: vary("#ffffff", 0.1, rnd) }; }; return [line(3, 94, size, 0), line(24, 80, size * 0.6, 0.55), line(38, 90, size * 0.5, -0.45), line(54, 94, size * 0.4, 0.35)]; }), kit.matter(tone, { gloss: 0.6, soft: 0.5, rough: 0.3 }));
  branch("Veia do bebê", "#c9544c", [-2.6, -1.5, -0.62, 0.16, 0.95, 2.1].map((a): [number, number] => [a, 1.5]));
  branch("Artéria do bebê", "#6f5190", [-2.2, -1.12, -0.24, 0.5, 1.4, 2.7].map((a): [number, number] => [a, 1.05]));
  kit.add("Âmnio", hull(0, X), skin, lid).renderOrder = 6;
  const loop = (r: number): P2[] => Array.from({ length: 120 }, (_, i) => { const a = (i / 120) * 6.2832; return [Math.cos(a) * (bump(a, 0) - r), cz + Math.sin(a) * (bump(a, 0) - r)]; });
  kit.add("Geleia de Wharton", sheet(loop(0.1), 0), kit.matter("#d3e3df", { alpha: 0.72, both: true, grain: 0.8, tone: 0.14, bump: 0.2, soft: 0.9, gloss: 0.7, rough: 0.16 })).renderOrder = 4;
  const rim = loop(0); rim.push(rim[0]); const inn = loop(0.16); inn.push(inn[0]);
  kit.add("Âmnio", band(rim, inn, 0.02), kit.matter("#f3e6d8", { both: true, soft: 0.7, gloss: 0.4 }));
  // As fibras ficam só na geleia, sem passar por cima dos vasos.
  const holes = [[3.6, -2.55, 3.05], [5, 0.62, 1.75], [4.9, -0.85, 1.75]].map(([r, a, size]) => [Math.cos(a) * r, cz + Math.sin(a) * r, size + 0.75]);
  wool(kit, "Fibra de colágeno", 620, () => { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * (R - 0.9), p: P2 = [Math.cos(a) * r, cz + Math.sin(a) * r]; return holes.some(([y, z, size]) => Math.hypot(p[0] - y, p[1] - z) < size) ? null : p; }, { long: 0.75, thin: 0.028, color: "#f7f4ea", swirl: 6, x: 0.02 });

  // Os três vasos dão voltas em torno do eixo do cordão, como uma corda torcida.
  const twist = (r: number, a: number, x0: number, x1: number, n = 60) => Array.from({ length: n }, (_, i): P3 => { const x = mix(x0, x1, i / (n - 1)); return at(a + x * turn, r, x); });
  const vessel = (name: string, r: number, a: number, size: number, wall: number, tone: string, muscle: string, fill: string) => {
    const m = kit.matter(tone, { soft: 0.5, gloss: 0.4, grain: 2, lines: ["x", 0.3, 0.12] });
    kit.add(name, tube(twist(r, a, -far, 0, 90), size, 22, { cap: 0 }), m);
    kit.add(name, tube(twist(r, a, 0, X), size, 22, { cap: 0 }), m, lid);
    const c: P2 = [Math.cos(a) * r, cz + Math.sin(a) * r], edge = round(c, size, 60, 0.01, 1), hole = round(c, size - wall, 60, name === "Veia umbilical" ? 0.03 : 0.1, 3);
    edge.push(edge[0]); hole.push(hole[0]);
    kit.add("Músculo liso", band(edge, hole, 0.03), kit.matter(muscle, { both: true, grain: 4, tone: 0.12, bump: 0.2, soft: 0.45, lines: ["o", 0.11, 0.3] }));
    kit.add("Endotélio", tube(hole.map((p): P3 => [0.04, ...p]), 0.035, 6, { cap: 0 }), kit.matter("#f3b9aa", { soft: 0.6 }));
    kit.add("Sangue", sheet(hole.slice(0, -1), 0.02), kit.matter(fill, { both: true, soft: 0.5, gloss: 0.7, rough: 0.2, grain: 2, tone: 0.1 }));
    return c;
  };
  const vein = vessel("Veia umbilical", 3.6, -2.55, 3.05, 0.55, "#d8463d", "#c4665f", "#b3202c"), one = vessel("Artéria umbilical", 5, 0.62, 1.75, 0.95, "#6b4788", "#b8574f", "#5d1626"), two = vessel("Artéria umbilical", 4.9, -0.85, 1.75, 0.95, "#6b4788", "#b8574f", "#5d1626");
  // Células da geleia, do tamanho certo, perto da chegada.
  const cells: Item[] = [];
  for (let i = 0; i < 420; i++) { const a = rnd() * 6.283, q = 0.09 + 1.6 * Math.sqrt(rnd()); cells.push({ p: [0.03, Math.cos(a) * q, Math.min(1.1, Math.sin(a) * q)], x: [0, Math.cos(a * 5), Math.sin(a * 5)], s: [0.03, 0.007, 0.007] }); }
  kit.many("Célula da geleia", new T.SphereGeometry(1, 8, 5), kit.matter("#b77fa0", { soft: 0.6 }), cells);
  kit.mark("Âmnio", 0.03, 0.5, cz + bump(1.5, 0) - 0.08);
  kit.mark("Geleia de Wharton", 0.02, -0.5, -0.5);
  kit.mark("Veia umbilical", 0.05, vein[0] - 0.4, vein[1] + 2.75);
  kit.mark("Artéria umbilical", 0.05, one[0], one[1] + 1.3);
  kit.mark("Artéria umbilical", 0.05, two[0], two[1] - 1.3);
  kit.mark("Sangue", 0.05, ...vein);
  kit.middle = [0, 0, cz];
  retreat(kit, lid);
  return kit;
}

/** Dentro da geleia do cordão: poucas células, com braços compridos, no meio de um gel com fibras. Unidade: 10 µm. */
export function geleiaCordao() {
  const kit = new Kit(757), rnd = kit.rnd, bodies: Part[] = [], cores: Item[] = [], threads: Part[] = [];
  kit.unit = 1e-5;
  kit.haze = 24;
  kit.back = "#5f7f7b";
  kit.add("Geleia de Wharton", slab((u, v, w) => [mix(-13, -4.5, u), mix(-40, 40, v), mix(-24, 30, w)], 1, 20, 20), kit.matter("#8fb3ae", { grain: 0.7, tone: 0.2, bump: 0.3, soft: 0.8, gloss: 0.4 }));
  for (let i = 0; i < 580; i++) {
    const wide = i > 400 ? 1.9 : 1, a = rnd() * 6.283, l = 2 + rnd() * 3.6, c: P3 = [kit.between(-7, 0.2), wide * kit.between(-14, 14), kit.between(-23, 22)], d: P3 = [(rnd() - 0.5) * 0.5, Math.cos(a), Math.sin(a)];
    if (Math.hypot(c[0], c[1], c[2]) < 1.6) continue;
    threads.push({ g: tube(curve([-1, -0.3, 0.4, 1].map((k): P3 => [Math.min(0.4, c[0] + d[0] * k * l), c[1] + d[1] * k * l + 0.35 * Math.sin(k * 3 + i), c[2] + d[2] * k * l + 0.35 * Math.cos(k * 2.4 + i)]), 12), 0.025 + rnd() * 0.05, 4), c: vary("#ffffff", 0.16, rnd) });
  }
  kit.joined("Fibra de colágeno", threads, kit.matter("#eef1e6", { soft: 0.75, gloss: 0.2 }));
  const seats: [P3, number, number][] = [[[-0.5, 1.9, -1.5], 0.5, 1], [[-1.6, -5.6, 3.8], 2.5, 1.05], [[-2.6, 6.2, 5.8], 1.2, 0.95], [[-1.2, -4.6, -8.6], 0.1, 1.1], [[-3.4, 8.8, -9.4], 2, 1], [[-4.2, -11, -2.4], 0.9, 1], [[-3, 1.4, 12.6], 2.8, 1], [[-4.4, -9.6, 12.4], 0.4, 1.1], [[-4, 11.6, 14], 1.6, 0.9], [[-3.6, 0.6, -16.4], 2.2, 1.05], [[-4.6, 12.6, 0.6], 0.3, 1], [[-5, -12.4, -14.6], 1.3, 1]];
  seats.forEach(([c, a, s], i) => {
    const tint = vary("#ffffff", 0.12, rnd), d: P2 = [Math.cos(a), Math.sin(a)];
    bodies.push({ g: blob([0.62 * s, 1.35 * s, 0.72 * s], 0.12, i, 26, 18).rotateX(a).translate(...c), c: tint });
    for (let k = 0; k < 5; k++) {
      const side = k % 2 ? -1 : 1, b = a + (side < 0 ? Math.PI : 0) + (k - 2) * 0.42, l = (2.6 + rnd() * 2.2) * s, from: P3 = [c[0], c[1] + Math.cos(b) * 0.7 * s, c[2] + Math.sin(b) * 0.5 * s];
      bodies.push({ g: tube(curve([from, [c[0] + 0.1, c[1] + Math.cos(b) * l * 0.5, c[2] + Math.sin(b) * l * 0.5 + 0.25 * Math.sin(k + i)], [c[0] + (rnd() - 0.5) * 0.8, c[1] + Math.cos(b + 0.25) * l, c[2] + Math.sin(b + 0.25) * l]], 20), (f) => 0.3 * s * (1 - f) ** 0.8 + 0.035, 9), c: tint });
    }
    cores.push({ p: [c[0] + 0.5 * s, c[1], c[2]], x: [0, ...d], s: [0.52 * s, 0.2, 0.33 * s], c: vary("#ffffff", 0.14, rnd) });
  });
  kit.joined("Célula da geleia", bodies, kit.matter("#d693a6", { grain: 2.4, tone: 0.12, bump: 0.18, soft: 0.65, gloss: 0.3 }));
  nuclei(kit, cores);
  beyond(kit, -24, { span: 40 });
  kit.mark("Célula da geleia", 0.2, 2.8, -1.1);
  kit.mark("Núcleo da célula", 0.3, 1.9, -1.5);
  kit.mark("Fibra de colágeno", -0.2, -2.6, 1.1);
  kit.mark("Geleia de Wharton", 0, -0.6, 0.9);
  return kit;
}
