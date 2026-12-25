import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { ground, mitos, nuclei, dome, ranked } from "./deepCells";
import { Kit, blob, curve, honeycomb, loft, mix, packed, redCell, slab, smooth, strand, surface, tube, vary, type Item, type P2, type P3 } from "./deepKit";
import { cables, crimp, grid, opening, sleeve, strays, tenders, threads, toss, type Hatch, type Thread } from "./deepMuscle";
import { beyond, shade } from "./deepInside";
import { round, sheet, wool } from "./deepSlice";

/** Células de cada órgão, no corte. Unidade: 10 µm. */
type Part = { g: T.BufferGeometry; c?: T.Color | string };
const start = (seed: number, back = "#190f14") => { const kit = new Kit(seed); kit.unit = 1e-5; kit.haze = 17; kit.back = back; return kit; };
const wet = { grain: 2.6, tone: 0.1, bump: 0.18, rough: 0.4, soft: 0.6, gloss: 0.25 };
/** Capilar aberto com hemácias correndo. */
export function vesselLane(kit: Kit, path: P3[], r = 0.46, { count = 30, speed = 0.03, name = "Capilar", dark = false } = {}) {
  const lane = curve(path, 70);
  kit.add(name, tube(lane, r, 14, { cap: 0 }), kit.matter("#f0a093", { alpha: 0.4, soft: 1, both: true, gloss: 0.4 })).renderOrder = 3;
  kit.stream("Hemácia", redCell(0.37, 11, 3), kit.matter(dark ? "#9c2036" : "#cb2530", { soft: 0.5, gloss: 0.35 }), lane, count, speed, { spread: Math.max(0.04, r - 0.4), loose: 0.12 });
  return lane;
}
const dots = (kit: Kit, name: string, items: Item[], color: string, detail: [number, number] = [8, 5]) => { if (items.length) ranked(kit, name, (rank) => (rank === 0 ? new T.SphereGeometry(1, ...detail) : rank === 1 ? dome(Math.max(4, Math.round(detail[0] * 0.55)), detail[1] < 5 ? 3 : detail[1] - 1) : dome(3, detail[1] > 5 ? 4 : 3)), kit.matter(color, { soft: 0.6, gloss: 0.25, tone: 0.06 }), items); };

/** Fígado: placas de hepatócitos com o sangue passando entre elas. */
export function hepatocitos() {
  const kit = start(431, "#8a4a3a"), rnd = kit.rnd, cells: Part[] = [], cores: Item[] = [], power: Item[] = [], sugar: Item[] = [], oil: Item[] = [], bile: Part[] = [], dim: Item[] = [], S = 2.5, floor = 4.15, y0 = -0.78, z0 = -0.6;
  // As placas de longe têm a mesma medida e menos detalhe: elas levam o tecido para fora da tela.
  for (let p = -9; p <= 4; p++) for (let i = -8; i <= 8; i++) for (let d = 0; d < 4; d++) {
    const far = p < -3 || p > 2 || Math.abs(i) > 6;
    const c: P3 = [-d * S, y0 + i * S * 1.02 + (p % 2 ? S * 0.5 : 0), z0 + p * floor], front = d === 0, k = [1, 2, 3].map(() => rnd() * 6), w = S * 0.49, cut = front ? (i || p ? kit.between(-0.12, 0.05) : 0) : -0.02;
    if (d && (p > 0 || far)) continue;
    const g = slab((u, v, q) => { const a = v * 2 - 1, b = q * 2 - 1, bulge = 0.05 * Math.sin(a * 3 + k[0]) * (1 - b * b), up = 0.05 * Math.sin(a * 4 + k[1] + u * 2) * (1 - a * a); return [c[0] + mix(-S + 0.03, cut, u), c[1] + a * w * (1 - 0.05 * b ** 6) + bulge, c[2] + b * (S * 0.48) * (1 - 0.06 * a ** 6) + up]; }, far || !front ? 1 : 2, far || !front ? 5 : 8, far || !front ? 5 : 8);
    cells.push({ g, c: vary("#ffffff", 0.16, rnd) });
    if (!front) continue;
    const two = i !== 0 && rnd() < 0.2;
    for (const s of two ? [-0.42, 0.42] : [0]) (far ? dim : cores).push({ p: [cut + 0.02, c[1] + s, c[2] + (two ? 0 : 0.03)], s: two ? 0.36 : 0.46, c: vary("#ffffff", 0.18, rnd) });
    for (let n = 0; n < (Math.abs(i) > 4 ? (far ? 0 : 14) : far ? (p > 0 ? 18 : 0) : 23); n++) { const y = (rnd() - 0.5) * 2.1, z = (rnd() - 0.5) * 2.05; if (Math.hypot(y, z) > 0.62 && Math.hypot(c[1] + y, c[2] + z) > 0.42) power.push({ p: [cut + 0.02, c[1] + y, c[2] + z], x: [0, rnd() - 0.5, rnd() - 0.5], s: 0.085 }); }
    for (let n = 0; n < (Math.abs(p) < 2 && Math.abs(i) < 4 ? 9 : 0); n++) { const y = (rnd() - 0.5) * 2, z = (rnd() - 0.5) * 1.9; if (Math.hypot(y, z) < 0.6) continue; for (let q = 0; q < 7; q++) sugar.push({ p: [cut + 0.02, c[1] + y + (rnd() - 0.5) * 0.24, c[2] + z + (rnd() - 0.5) * 0.24], s: 0.018 + rnd() * 0.012 }); }
    if (rnd() < 0.5) oil.push({ p: [cut, c[1] + 0.7, c[2] - 0.75], s: 0.12 + rnd() * 0.08 });
    // Canalículo da bile: um canal estreito entre duas células vizinhas.
    if (!far) bile.push({ g: tube([[-S * 1.5, c[1] + S * 0.51, c[2] + 0.1], [0.05, c[1] + S * 0.51, c[2] + 0.1]], 0.1, 10) });
  }
  // Aglomerado de glicogênio na chegada.
  for (let q = 0; q < 130; q++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 0.36; sugar.push({ p: [0.018, Math.cos(a) * r, Math.sin(a) * r], s: 0.011 + rnd() * 0.012 }); }
  kit.joined("Hepatócito", cells, kit.matter("#c98267", { ...wet, grain: 3.4, tone: 0.13 }));
  nuclei(kit, cores);
  kit.many("Núcleo da célula", new T.SphereGeometry(1, 8, 6), kit.matter("#6a4aa6", { soft: 0.5 }), dim);
  mitos(kit, power);
  dots(kit, "Glicogênio", sugar, "#f6dc9a", [6, 4]);
  dots(kit, "Gota de gordura", oil, "#f6d264", [14, 10]);
  kit.joined("Canalículo da bile", bile, kit.matter("#6f9f3c", { gloss: 0.5, soft: 0.5 }));
  // Sinusoides: vasos de parede furadinha entre as placas.
  for (let p = -9; p <= 3; p++) {
    const far = p < -3 || p > 1, z = z0 + (p + 0.5) * floor, h = (floor - S) / 2 - 0.02;
    for (const s of [-1, 1]) kit.add("Endotélio do sinusoide", slab((u, v, q) => { const y = mix(-21, 21, v), bump = 0.16 * Math.exp(-(((y - 3.4 * s + p) / 0.5) ** 2)); return [mix(-9, 0, u), y, z + s * (h - 0.03 - q * (0.05 + bump))]; }, 3, far ? 40 : 98, 1), kit.matter("#f0b9a8", { soft: 0.7, gloss: 0.3, holes: s < 0 ? [0.22, 0.22, 0.5] : undefined }));
    kit.stream("Hemácia", far ? redCell(0.37, 9, 3) : p === 0 || p === -1 ? redCell(0.37, 22, 6) : redCell(0.37, 12, 4), kit.matter("#c02437", { soft: 0.5, gloss: 0.35 }), [[-0.5, -22, z], [-0.55, 0, z + 0.05], [-0.5, 22, z]], far ? 16 : 26, 0.018, { spread: 0.24 });
    if (p === 0 || p === -1) kit.joined("Célula de Kupffer", [{ g: blob([0.5, 0.75, 0.36], 0.2, p + 4, 22, 16).translate(-0.35, p ? 4.3 : -3.9, z + 0.05) }, ...[[-0.9, 0.35], [0.95, 0.3], [0.7, -0.4], [-0.7, -0.35]].map(([y, q]) => ({ g: tube(curve([[-0.35, p ? 4.3 : -3.9, z + 0.05], [-0.2, (p ? 4.3 : -3.9) + y * 0.8, z + q * 0.8], [-0.2, (p ? 4.3 : -3.9) + y * 1.4, z + q * 1.5]], 12), (k: number) => 0.2 * (1 - 0.75 * k), 7) }))], kit.matter("#d7b3e0", { soft: 0.7, grain: 3 }));
  }
  kit.mark("Hepatócito", 0.02, y0 - 0.7, z0 - 0.75); kit.mark("Núcleo da célula", 0.4, y0, z0 + 0.1); kit.mark("Glicogênio", 0.03, 0.08, 0.08); kit.mark("Mitocôndria", 0.06, power.find((i) => Math.hypot(i.p[1] - 2.2, i.p[2] + 0.5) < 0.9)?.p[1] ?? 2, power.find((i) => Math.hypot(i.p[1] - 2.2, i.p[2] + 0.5) < 0.9)?.p[2] ?? -0.5);
  kit.mark("Canalículo da bile", 0.08, y0 + S * 0.51, z0 + 0.1); kit.mark("Célula de Kupffer", 0.1, -3.9, z0 + floor / 2 + 0.05); kit.mark("Sinusoide", 0, 1.6, z0 + floor / 2);
  return kit;
}

export type Gland = "pancreas" | "parotida" | "salivar" | "sublingual" | "lacrimal" | "mama";
/** Ácino: células em roda, com os grãos prontos virados para o furo do meio. */
export function acino(kind: Gland = "pancreas") {
  const kit = start(443 + kind.length, "#7d4a50"), rnd = kit.rnd, serous: Part[] = [], mucous: Part[] = [], cores: Item[] = [], grains: Item[] = [], beads: Item[] = [], rough: Part[] = [], backs: Item[] = [], R = 2.3, spit = kind === "salivar" || kind === "parotida" || kind === "sublingual", tone = { pancreas: "#d79aa0", parotida: "#cf8f9c", salivar: "#cf8f9c", sublingual: "#cf8f9c", lacrimal: "#d79c98", mama: "#d98f9f" }[kind], milk = kind === "mama", squeeze: Item[] = [], pools: Item[] = [];
  // O ácino da chegada tem o centro acima; a origem cai no citoplasma da base de uma célula.
  const seats = honeycomb(13, 12, R * 2.08, 0.16, rnd), h = seats.reduce((a, b) => (Math.hypot(...b) < Math.hypot(...a) ? b : a)).slice() as P2, ducts: P2[] = [];
  for (const p of seats) { p[0] -= h[0]; p[1] += 1.62 - h[1]; }
  seats.forEach(([cy, cz], n) => {
    const home = Math.hypot(cy, cz - 1.62) < 0.01, slimy = !home && (kind === "sublingual" ? n % 4 !== 1 : kind === "salivar" && n % 3 === 0), N = 8 + (n % 3), a0 = home ? -Math.PI / 2 - Math.PI / N : rnd() * 6, hole = milk ? 0.85 : kind === "lacrimal" ? 0.55 : 0.3, x = home ? 0 : kit.between(-0.5, 0.05);
    ducts.push([cy, cz]);
    if (milk) {
      pools.push({ p: [x - 0.08, cy, cz], s: [0.16, hole * 1.02, hole * 1.02] });
      // Células que abraçam o cacho por fora e apertam para o leite sair.
      for (let i = 0; i < 4; i++) { const a = a0 + (i / 4) * Math.PI * 2 + 0.5; squeeze.push({ p: [x + 0.02, cy + Math.cos(a) * (R + 0.04), cz + Math.sin(a) * (R + 0.04)], x: [0, -Math.sin(a), Math.cos(a)], s: [1.15, 0.1, 0.13] }); cores.push({ p: [x + 0.12, cy + Math.cos(a) * (R + 0.05), cz + Math.sin(a) * (R + 0.05)], x: [0, -Math.sin(a), Math.cos(a)], s: [0.3, 0.08, 0.09] }); }
    }
    for (let i = 0; i < N; i++) {
      const a = a0 + (i / N) * Math.PI * 2, b = a0 + ((i + 1) / N) * Math.PI * 2, mid = (a + b) / 2, g = slab((u, v, q) => { const t = mix(a + 0.012, b - 0.012, v), out = R * (0.95 + 0.05 * (1 - (2 * v - 1) ** 2) + 0.03 * Math.sin(i * 2 + n)), r = mix(hole * (1 + 0.1 * Math.sin(v * Math.PI)), out, q), depth = -1.5 * Math.sqrt(Math.max(0, 1 - (r / (R * 1.06)) ** 2)) - 0.12; return [x + mix(depth, 0, u), cy + Math.cos(t) * r, cz + Math.sin(t) * r]; }, 2, 5, 7), at = (r: number, off = 0): P3 => [x + 0.025, cy + Math.cos(mid + off) * r, cz + Math.sin(mid + off) * r];
      (slimy ? mucous : serous).push({ g, c: vary("#ffffff", 0.14, rnd) });
      cores.push({ p: slimy ? at(R * 0.9) : at(R * 0.7, home && i === 0 ? 0.26 : 0), x: [0, Math.cos(mid + 1.57), Math.sin(mid + 1.57)], s: slimy ? [0.42, 0.1, 0.1] : 0.31, c: vary("#ffffff", 0.18, rnd) });
      if (slimy) for (let k = 0; k < 26; k++) beads.push({ p: at(R * (0.24 + 0.56 * Math.sqrt(rnd())), (rnd() - 0.5) * 0.6), s: 0.13 + rnd() * 0.05 });
      else {
        for (let k = 0; k < (milk ? 9 : Math.hypot(cy, cz) < 7 ? 22 : 14); k++) grains.push({ p: at(hole + 0.14 + rnd() * R * 0.3, (rnd() - 0.5) * 0.62), s: milk ? 0.08 + 0.11 * rnd() : 0.07 + rnd() * 0.03, c: vary("#ffffff", 0.16, rnd) });
        if (Math.hypot(cy, cz - 1.62) < 6) for (let k = 0; k < 6; k++) { const r = R * (0.62 + k * 0.058); rough.push({ g: tube(Array.from({ length: 9 }, (_, j): P3 => { const t = mix(a + 0.07, b - 0.07, j / 8) + 0.02 * Math.sin(k * 3 + j); return [x + 0.012, cy + Math.cos(t) * (r + 0.02 * Math.sin(j * 1.4 + k)), cz + Math.sin(t) * (r + 0.02 * Math.sin(j * 1.4 + k))]; }), 0.012, 4, { cap: 0 }) }); }
      }
    }
  });
  for (const [y, z] of honeycomb(13, 12, R * 2, 0.4, rnd)) backs.push({ p: [-4.2 - rnd() * 2, y, z], s: R * 0.98, c: vary("#ffffff", 0.15, rnd) });
  kit.joined("Célula do ácino", serous, kit.matter(tone, wet));
  if (mucous.length) { kit.joined("Célula de muco", mucous, kit.matter("#c9d2ea", wet)); dots(kit, "Muco", beads, "#dcecf8"); kit.mark("Célula de muco", 0.05, seats[0][0], seats[0][1] + 1.2); }
  nuclei(kit, cores);
  if (milk) {
    kit.many("Leite", new T.SphereGeometry(1, 20, 14), kit.matter("#fdf6e6", { soft: 0.9, gloss: 0.7, rough: 0.2 }), pools);
    kit.many("Célula que aperta o cacho", new T.SphereGeometry(1, 12, 8), kit.matter("#b5485a", { soft: 0.6, grain: 4 }), squeeze);
    dots(kit, "Gota de gordura do leite", [...grains, ...pools.flatMap((q) => Array.from({ length: 9 }, (): Item => { const a = rnd() * 6.283, r = 0.62 * Math.sqrt(rnd()); return { p: [q.p[0] + 0.16, q.p[1] + Math.cos(a) * r, q.p[2] + Math.sin(a) * r], s: 0.07 + rnd() * 0.09 }; }))], "#f8dd8c");
  } else dots(kit, "Grão de enzima", grains, kind === "pancreas" ? "#e8645e" : spit ? "#a95fae" : "#7fb4d8");
  kit.joined("Retículo rugoso", rough, kit.matter("#7a5fb0", { soft: 0.6 }));
  kit.many("Célula do ácino", new T.SphereGeometry(1, 16, 12), kit.matter(tone, { pebble: [1.3, 0.8, 0.35], soft: 0.5, grain: 2 }), backs);
  // Entre os ácinos: tecido frouxo, capilares e o começo do ducto.
  kit.add("Tecido conjuntivo", slab((u, v, q) => [mix(-5, -1.2, u), mix(-15, 15, v), mix(-11.6, 14, q)]), kit.matter("#eec2b0", { grain: 1.4, tone: 0.14, bump: 0.3, soft: 0.5 }));
  wool(kit, "Colágeno", 160, () => [kit.between(-12, 12), kit.between(-11, 11)], { long: 1.1, thin: 0.07, color: "#f6d3c6", x: -1.05 });
  vesselLane(kit, [[-0.75, -16, -2.4], [-0.7, -7, -3.0], [-0.65, -2.2, -2.75], [-0.6, 2.6, -2.9], [-0.7, 8, -2.3], [-0.9, 16, -3.4]], 0.44, { count: 40 });
  kit.mark("Célula do ácino", 0.02, 0.5, 0.5); kit.mark("Retículo rugoso", 0.03, 0.02, 0.1); kit.mark(milk ? "Leite" : "Luz do ácino", 0.1, 0, 1.62);
  const g = grains.reduce((a, b) => (Math.hypot(b.p[1] + 0.25, b.p[2] - 0.75) < Math.hypot(a.p[1] + 0.25, a.p[2] - 0.75) ? b : a)), c = cores.reduce((a, b) => (Math.hypot(b.p[1] - 1.3, b.p[2] - 0.6) < Math.hypot(a.p[1] - 1.3, a.p[2] - 0.6) ? b : a));
  if (milk) { const q = squeeze.reduce((a, b) => (Math.hypot(b.p[1] - 2, b.p[2]) < Math.hypot(a.p[1] - 2, a.p[2]) ? b : a)); kit.mark("Célula que aperta o cacho", 0.12, q.p[1], q.p[2]); }
  kit.mark(milk ? "Gota de gordura do leite" : "Grão de enzima", 0.08, g.p[1], g.p[2]); kit.mark("Núcleo da célula", 0.3, c.p[1], c.p[2]); kit.mark("Capilar", -0.2, 2.6, -2.9);
  beyond(kit, -11.6);
  return kit;
}

/** Tireoide: células em volta do coloide, o estoque de hormônio. */
export function foliculo() {
  const kit = start(457, "#8a5450"), rnd = kit.rnd, cells: Part[] = [], cores: Item[] = [], gel: Part[] = [], drops: Item[] = [], seeds: [number, number, number][] = [[0, -7.4, 6.15], [12.6, -3, 5.2], [-12.2, -4.5, 5], [7.4, 7.4, 5.4], [-6.6, 6.9, 4.9], [18, 8, 5]];
  for (const [cy, cz, R] of seeds) {
    const h = 1.25, N = Math.round((R * 6.283) / 1.12), home = R === 6.15, off = home ? Math.PI / 2 - Math.PI / N : 0, x = home ? 0 : kit.between(-0.35, 0);
    for (let i = 0; i < N; i++) {
      const a = off + (i / N) * Math.PI * 2, b = off + ((i + 1) / N) * Math.PI * 2, mid = (a + b) / 2;
      cells.push({ g: slab((u, v, q) => { const t = mix(a + 0.004, b - 0.004, v), r = mix(R, R + h + 0.08 * Math.sin(i * 3), q) - (q === 0 ? 0.09 * (1 - (2 * v - 1) ** 2) : 0); return [x + mix(-1.1, 0, u), cy + Math.cos(t) * r, cz + Math.sin(t) * r]; }, 1, 4, 4), c: vary("#ffffff", 0.14, rnd) });
      cores.push({ p: [x + 0.03, cy + Math.cos(mid) * (R + h * 0.55), cz + Math.sin(mid) * (R + h * 0.55)], s: 0.31, c: vary("#ffffff", 0.18, rnd) });
      for (let k = 0; k < 4; k++) drops.push({ p: [x + 0.03, cy + Math.cos(mid + (rnd() - 0.5) * 0.1) * (R + 0.12 + rnd() * 0.3), cz + Math.sin(mid + (rnd() - 0.5) * 0.1) * (R + 0.12 + rnd() * 0.3)], s: 0.07 + rnd() * 0.04 });
    }
    // Coloide: um gel que enche a bolsa.
    gel.push({ g: surface(8, 40, (u, v) => { const t = v * Math.PI * 2, r = (R - 0.05) * u; return [x - 0.06 + 0.12 * (1 - u * u), cy + Math.cos(t) * r, cz + Math.sin(t) * r]; }), c: vary("#ffffff", 0.08, rnd) });
    // A bolsa atrás do corte.
    cells.push({ g: surface(9, 40, (u, v) => { const p = u * Math.PI * 0.5, t = v * Math.PI * 2, r = (R + h) * Math.cos(p); return [x - 0.6 - (R + h) * Math.sin(p) * 0.8, cy + Math.cos(t) * r, cz + Math.sin(t) * r]; }), c: "#e9d2d2" });
  }
  // A origem fica na borda de cima da célula, encostada no coloide.
  kit.joined("Célula folicular", cells, kit.matter("#c9798f", { ...wet, both: true }));
  kit.joined("Coloide", gel, kit.matter("#f2a5b0", { both: true, grain: 0.5, tone: 0.06, bump: 0.05, rough: 0.16, gloss: 0.8, soft: 0.8 }));
  nuclei(kit, cores);
  dots(kit, "Gota de coloide", drops, "#f7bcc4");
  kit.add("Tecido conjuntivo", slab((u, v, q) => [mix(-5, -1.0, u), mix(-22, 26, v), mix(-15.4, 14, q)]), kit.matter("#eab9ab", { grain: 1.4, tone: 0.14, bump: 0.3, soft: 0.5 }));
  wool(kit, "Colágeno", 110, () => [kit.between(-14, 14), kit.between(-11, 11)], { long: 1.3, thin: 0.07, color: "#f6d3c6", x: -0.9 });
  vesselLane(kit, [[-0.6, -17, 2.4], [-0.45, -7.5, 0.6], [-0.4, -2.5, 1.0], [-0.4, 2, 0.95], [-0.45, 6.4, 0.7], [-0.6, 17, 3.2]], 0.45, { count: 44 });
  kit.mark("Coloide", 0.08, -1.1, -2.1); kit.mark("Célula folicular", 0.02, 0.36, -0.4); kit.mark("Capilar", 0.1, 2, 0.95);
  const c = cores.reduce((a, b) => (Math.hypot(b.p[1] - 1.8, b.p[2] + 0.6) < Math.hypot(a.p[1] - 1.8, a.p[2] + 0.6) ? b : a)), d = drops.reduce((a, b) => (Math.hypot(b.p[1] + 1, b.p[2] + 0.9) < Math.hypot(a.p[1] + 1, a.p[2] + 0.9) ? b : a));
  kit.mark("Núcleo da célula", 0.3, c.p[1], c.p[2]); kit.mark("Gota de coloide", 0.1, d.p[1], d.p[2]);
  beyond(kit, -15.4, { span: 11 });
  // Sobe o conjunto para a borda encostar na origem.
  kit.root.children.forEach((o) => { if (o.matrixAutoUpdate) o.position.z += 1.25; else o.matrix.elements[14] += 1.25; });
  for (const m of kit.marks) m.p[2] += 1.25;
  return kit;
}

export type Cord = "suprarrenal" | "hipofise" | "paratireoide" | "pineal";
const cords: Record<Cord, { w: number; name: string; tones: string[]; grain?: string; label?: string; r?: [number, number]; n?: number }> = {
  suprarrenal: { w: 1.9, name: "Célula da zona fasciculada", tones: ["#e9bd84"], grain: "#fbe08a", label: "Gota de gordura", r: [0.12, 0.1], n: 26 },
  hipofise: { w: 1.35, name: "Célula da adeno-hipófise", tones: ["#e58f7c", "#8f7bcb", "#ecccc4"], grain: "#fff1c9", label: "Grão de hormônio", r: [0.035, 0.03], n: 44 },
  paratireoide: { w: 0.95, name: "Célula principal da paratireoide", tones: ["#dc9fa6", "#dc9fa6", "#e9a07c"], grain: "#fff1c9", label: "Grão de hormônio", r: [0.028, 0.02], n: 18 },
  pineal: { w: 1.15, name: "Pinealócito", tones: ["#cfa0b4", "#cfa0b4", "#8fc4a0"], n: 0 },
};
/** Glândulas sem ducto: fileiras de células encostadas em capilares, para onde o hormônio vai. */
export function cordoes(kind: Cord = "hipofise") {
  const spec = cords[kind], kit = start(463 + kind.length, "#7d4c4c"), rnd = kit.rnd, W = 15, H = 12, straight = kind === "suprarrenal", lanes: { at: (t: number) => number }[] = [], gap = straight ? 5.1 : 6.6;
  // Capilares: descem retos na suprarrenal e serpenteiam nas outras.
  for (let i = -2; i <= 2; i++) lanes.push({ at: (z) => i * gap + 2.7 + (straight ? 0.12 : 0.75) * Math.sin(z * (straight ? 0.5 : 0.42) + i * 2) });
  const free = (y: number, z: number, m = 0.5) => lanes.every((l) => Math.abs(l.at(z) - y) > m), seeds = honeycomb(W, H, spec.w, 0.35, rnd).filter(([y, z]) => z < 8.4 && free(y, z, 0.5 + spec.w * 0.42)), h = seeds.reduce((a, b) => (Math.hypot(b[0] + 0.3, b[1] + 0.3) < Math.hypot(a[0] + 0.3, a[1] + 0.3) ? b : a));
  h[0] = -spec.w * 0.24; h[1] = -spec.w * 0.24;
  const lists: Part[][] = spec.tones.map(() => []), cores: Item[] = [], grains: Item[] = [], power: Item[] = [], arms: Part[] = [];
  packed(seeds, spec.w * 0.72, { n: 16, gap: 0.02, soft: 2 }).forEach((o, i) => {
    const home = Math.hypot(o.at[0] - h[0], o.at[1] - h[1]) < 0.3, k = home ? 0 : kind === "paratireoide" ? (rnd() < 0.12 ? 2 : i % 2) : Math.floor(rnd() * lists.length), cut = home ? 0 : kit.between(-0.22, 0.06), mean = o.r.reduce((a, b) => a + b, 0) / o.r.length;
    const calm = Math.hypot(...o.at) > 4.6;
    lists[k].push({ g: strand(calm ? { at: o.at, r: o.r.filter((_, n) => n % 2 === 0) } : o, -1.6, cut, { dome: 0.08 }), c: vary("#ffffff", 0.13, rnd) });
    cores.push({ p: [cut + 0.08, o.at[0] - (home ? spec.w * 0.06 : 0), o.at[1] - (home ? spec.w * 0.06 : 0)], s: Math.min(0.34, spec.w * 0.27), c: vary("#ffffff", 0.18, rnd) });
    if (spec.grain) for (let q = 0; q < spec.n! * (calm ? 0.2 : 1); q++) { const a = rnd() * 6.28, r = Math.sqrt(0.18 + rnd() * 0.8) * mean * 0.86; if (kind !== "hipofise" || k < 2) grains.push({ p: [cut + 0.07, o.at[0] + Math.cos(a) * r, o.at[1] + Math.sin(a) * r], s: spec.r![0] + rnd() * spec.r![1], c: kind === "hipofise" ? (k ? "#cdbcff" : "#ffd9b0") : vary("#ffffff", 0.1, rnd) }); }
    for (let q = 0; q < (kind === "pineal" ? 9 : 5) * (calm ? 0.2 : 1); q++) { const a = rnd() * 6.28, r = Math.sqrt(0.3 + rnd() * 0.65) * mean * 0.85; power.push({ p: [cut + 0.07, o.at[0] + Math.cos(a) * r, o.at[1] + Math.sin(a) * r], x: [0, rnd() - 0.5, rnd() - 0.5], s: 0.06 }); }
    // Pinealócitos têm braços compridos que chegam ao capilar.
    if (kind === "pineal" && i % 2 === 0) { const l = lanes.reduce((a, b) => (Math.abs(b.at(o.at[1]) - o.at[0]) < Math.abs(a.at(o.at[1]) - o.at[0]) ? b : a)), to = l.at(o.at[1] + 0.8); if (Math.abs(to - o.at[0]) < 3.6) arms.push({ g: tube(curve([[cut + 0.05, o.at[0], o.at[1]], [0.2, mix(o.at[0], to, 0.5), o.at[1] + 0.7], [0.1, to - Math.sign(to - o.at[0]) * 0.5, o.at[1] + 0.8]], calm ? 9 : 14), (k2) => 0.15 * (1 - 0.6 * k2) + 0.12 * smooth((k2 - 0.85) / 0.15), calm ? 5 : 7) }); }
  });
  const names = kind === "hipofise" ? ["Célula acidófila", "Célula basófila", "Célula cromófoba"] : kind === "pineal" ? [spec.name, spec.name, "Célula de apoio"] : kind === "paratireoide" ? [spec.name, spec.name, "Célula oxífila"] : [spec.name];
  lists.forEach((l, k) => l.length && kit.joined(names[k], l, kit.matter(spec.tones[k], wet)));
  nuclei(kit, cores);
  mitos(kit, power);
  if (arms.length) { kit.joined("Braço do pinealócito", arms, kit.matter("#dbb0c4", { soft: 0.6, grain: 3 })); }
  if (grains.length) dots(kit, spec.label!, grains, spec.grain!, kind === "suprarrenal" ? [10, 7] : [6, 4]);
  kit.add("Tecido conjuntivo", slab((u, v, q) => [mix(-4, -1.5, u), mix(-W, W, v), mix(-11.4, H, q)]), kit.matter("#e2a79c", { grain: 1.4, tone: 0.14, bump: 0.3, soft: 0.5 }));
  lanes.forEach((l, i) => vesselLane(kit, Array.from({ length: 9 }, (_, k): P3 => { const z = 15 - k * 3.75; return [-0.3, l.at(z), z]; }), 0.46, { count: 32, speed: 0.022 + 0.003 * i, dark: kind !== "pineal" }));
  kit.mark(names[0], 0.12, 0.12, 0.16); kit.mark("Núcleo da célula", 0.4, h[0], h[1]); kit.mark("Capilar", 0.2, lanes[2].at(-1.2), -1.2);
  if (grains.length) { const g = grains.reduce((a, b) => (Math.hypot(b.p[1] + 1, b.p[2] - 0.2) < Math.hypot(a.p[1] + 1, a.p[2] - 0.2) ? b : a)); kit.mark(spec.label!, 0.1, g.p[1], g.p[2]); }
  if (arms.length) kit.mark("Braço do pinealócito", 0.3, 1.2, 0.5);
  beyond(kit, -11.4, { span: 11 });
  return kit;
}

/** Fios que guardam hormônio na neuro-hipófise, encostados num capilar. */
export function terminais() {
  const kit = start(479, "#8a5f42"), rnd = kit.rnd, wires: Part[] = [], knobs: Part[] = [], grains: Item[] = [], ends: P2[] = [];
  const seeds = honeycomb(11, 8, 1.35, 0.4, rnd), h = seeds.reduce((a, b) => (Math.hypot(...b) < Math.hypot(...a) ? b : a));
  h[0] = 0; h[1] = 0;
  for (const [y, z] of seeds) {
    if (Math.abs(z + 2.4 + 0.3 * Math.sin(y * 0.4)) < 0.95) continue;
    const home = !y && !z, r = home ? 0.62 : 0.4 + rnd() * 0.25, cut = home ? 0 : kit.between(-0.5, 0.05), up = kit.between(3, 7), s = rnd() * 6;
    ends.push([y, z]);
    knobs.push({ g: strand({ at: [y, z], r: round([0, 0], r, 18, 0.07, s).map((p) => Math.hypot(...p)) }, -r * 1.2, cut, { dome: 0.06 }), c: vary("#ffffff", 0.14, rnd) });
    wires.push({ g: tube(curve([[cut - 0.4, y, z + r * 0.7], [cut - 0.5, y + 0.4 * Math.sin(s), z + up * 0.4], [cut - 0.7, y + 0.9 * Math.sin(s + 1), z + up]], Math.hypot(y, z) < 5 ? 14 : 8), 0.12, 5, { cap: 0 }), c: vary("#ffffff", 0.2, rnd) });
    for (let k = 0; k < (home ? 150 : Math.hypot(y, z) > 6 ? 28 : 46); k++) { const a = rnd() * 6.28, q = Math.sqrt(rnd()) * r * 0.86; if (home && q < 0.09) continue; grains.push({ p: [cut + 0.04, y + Math.cos(a) * q, z + Math.sin(a) * q], s: 0.05 * (home ? 0.7 : 1) + rnd() * 0.02 }); }
  }
  kit.joined("Terminal do axônio", knobs, kit.matter("#e2a65a", wet));
  kit.joined("Axônio", wires, kit.matter("#d99b35", { soft: 0.6, grain: 5 }));
  dots(kit, "Grão de hormônio", grains, "#fff0c0", [6, 4]);
  const cell: Item[] = [[-3.4, 1.9], [4.2, 2.6], [1.6, -5.4]].map(([y, z]) => ({ p: [0.05, y, z] as P3, s: [0.42, 0.62, 0.42] as P3 }));
  kit.many("Pituícito", blob([1.3, 1.3, 1.3], 0.2, 5, 22, 16), kit.matter("#8fc4a0", { soft: 0.7, grain: 3 }), cell);
  nuclei(kit, cell.map((c) => ({ p: [0.45, c.p[1], c.p[2]], s: 0.28 })));
  kit.add("Tecido conjuntivo", slab((u, v, q) => [mix(-4, -1.6, u), mix(-15, 15, v), mix(-8.6, 12, q)]), kit.matter("#d9a99a", { grain: 1.4, tone: 0.14, bump: 0.3, soft: 0.5 }));
  vesselLane(kit, Array.from({ length: 9 }, (_, k): P3 => { const y = -16 + k * 4; return [-0.15, y, -2.4 - 0.3 * Math.sin(y * 0.4)]; }), 0.6, { count: 40 });
  kit.mark("Terminal do axônio", 0.05, 0.4, 0.3); kit.mark("Grão de hormônio", 0.08, -0.25, 0.1); kit.mark("Capilar", 0.4, 1.4, -2.6); kit.mark("Pituícito", 0.5, -3.4, 2.3); kit.mark("Axônio", -0.3, 1.35, 2.2);
  beyond(kit, -8.6, { span: 14 });
  return kit;
}

export type Defense = "baco" | "timo" | "linfonodo" | "tonsila";
/** Baço, timo, linfonodo e tonsila: mar de linfócitos. */
export function linfoide(kind: Defense = "baco") {
  const kit = start(487 + kind.length, "#55407c"), rnd = kit.rnd, spleen = kind === "baco", thymus = kind === "timo", node = kind === "linfonodo", wide = spleen ? 1.1 : node ? 1.25 : kind === "tonsila" ? 0.62 : 0, factory: Part[] = [], factoryCore: Item[] = [], cells: Part[] = [], cores: Item[] = [], big: Part[] = [], bigCore: Item[] = [], net: Part[] = [], balls: Item[] = [];
  const seeds = honeycomb(13, 10, 0.92, 0.32, rnd), h = seeds.reduce((a, b) => (Math.hypot(...b) < Math.hypot(...a) ? b : a)), giants: P2[] = !thymus ? [[3.1, 1.7], [-4.6, -2.2], [-2.4, 4.6], [6.4, -4]] : [[2.7, 2.1], [-3.6, 1.2], [0.6, -3.5], [-6.6, -3.4], [6.2, -0.6], [-1.5, 5.4]];
  h[0] = 0; h[1] = 0;
  const lane = (y: number) => -6.3 + 0.5 * Math.sin(y * 0.4);
  packed([...giants, ...seeds.filter(([y, z]) => giants.every((g) => Math.hypot(g[0] - y, g[1] - z) > 1.5))], 0.62, { n: 18, gap: 0.03, soft: 5 }).forEach((o, i) => {
    const [y, z] = o.at;
    if (wide && Math.abs(z - lane(y)) < wide) return;
    if (i < giants.length || z > 8.4) return;
    // Plasmócitos: maiores, com o núcleo fora do meio, perto de onde a linfa passa.
    if (node && Math.abs(z - lane(y)) < 2.6 && i % 3 === 0) { factory.push({ g: strand(o, -0.85, 0.06, { dome: 0.4 }), c: vary("#ffffff", 0.12, rnd) }); factoryCore.push({ p: [0.12, y + 0.17, z + 0.12], s: [0.2, 0.25, 0.25], c: vary("#ffffff", 0.2, rnd) }); return; }
    const home = Math.hypot(y, z) < 0.2, cut = home ? 0 : kit.between(-0.3, 0.25), mean = o.r.reduce((a, b) => a + b, 0) / o.r.length;
    const plain = z < -5.5 || z > 6, shape = plain ? { at: o.at, r: o.r.filter((_, k) => k % 2 === 0) } : o;
    cells.push({ g: strand(shape, -0.8, cut, { dome: home ? 0.02 : 0.55 }), c: vary("#ffffff", 0.14, rnd) });
    if (home) cores.push({ p: [-0.27, y, z], s: mean * 0.86 }); else cores.push({ p: [cut + 0.12, y, z], s: [mean * 0.7, mean * 0.82, mean * 0.82], c: vary("#ffffff", 0.24, rnd) });
  });
  // Entre eles, células grandes com braços: macrófagos no baço, células de apoio no timo.
  giants.forEach(([y, z], i) => {
    big.push({ g: blob([0.75, 1.2, 1.05], 0.2, i + 2, 26, 18).translate(-0.35, y, z) });
    for (let k = 0; k < 6; k++) { const a = k * 1.05 + i, l = 1.5 + rnd() * (thymus ? 1.8 : 0.5); big.push({ g: tube(curve([[-0.2, y, z], [0.12, y + Math.cos(a) * l * 0.6, z + Math.sin(a) * l * 0.6], [0.05, y + Math.cos(a + 0.2) * l, z + Math.sin(a + 0.2) * l]], 12), (q) => 0.26 * (1 - 0.8 * q), 7) }); }
    bigCore.push({ p: [0.24, y - 0.15, z + 0.1], s: [0.24, 0.46, 0.38] });
    if (!thymus) for (let k = 0; k < 7; k++) balls.push({ p: [0.33, y + (rnd() - 0.3) * 1.2, z + (rnd() - 0.6) * 1.0], s: 0.1 + rnd() * 0.08 });
  });
  for (let i = 0; i < 46; i++) { const y = kit.between(-11, 11), z = kit.between(-9, 9), a = rnd() * 6.28; net.push({ g: tube(curve([[0.1, y, z], [0.32, y + Math.cos(a) * 1.4, z + Math.sin(a) * 1.4], [0.1, y + Math.cos(a + 0.5) * 2.8, z + Math.sin(a + 0.5) * 2.8]], 12), 0.035, 5) }); }
  kit.joined("Linfócito", cells, kit.matter("#cbbbe6", { ...wet, alpha: 1 }));
  nuclei(kit, cores, "#5e3f9e");
  if (factory.length) { kit.joined("Plasmócito", factory, kit.matter("#9fb0e0", wet)); nuclei(kit, factoryCore, "#40368c"); const c = factoryCore.reduce((a, b) => (Math.hypot(b.p[1] + 1.4, b.p[2] + 4.3) < Math.hypot(a.p[1] + 1.4, a.p[2] + 4.3) ? b : a)); kit.mark("Plasmócito", 0.25, c.p[1] - 0.3, c.p[2] - 0.2); }
  kit.joined(thymus ? "Célula de apoio do timo" : "Macrófago", big, kit.matter(thymus ? "#e8a9b4" : "#e2ad8c", { soft: 0.65, grain: 2.4, bump: 0.2 }));
  nuclei(kit, bigCore, "#8a5fb8");
  if (balls.length) dots(kit, spleen ? "Resto de hemácia" : "Germe engolido", balls, spleen ? "#b5443a" : "#6f9d4c");
  if (!thymus) { kit.joined("Fibra reticular", net, kit.matter("#f3e2c2", { soft: 0.6 })); kit.mark("Fibra reticular", 0.3, -1.7, 1.4); }
  kit.add("Linfócito", slab((u, v, q) => [mix(-4, -0.7, u), mix(-14, 14, v), mix(-9.6, 11, q)]), kit.matter("#6d52ab", { pebble: [0.95, 1, 0.45], grain: 2, soft: 0.5 }));
  if (spleen) { vesselLane(kit, Array.from({ length: 9 }, (_, k): P3 => { const y = -16 + k * 4; return [-0.3, y, lane(y)]; }), 0.85, { count: 70, speed: 0.02, name: "Sinusoide do baço", dark: true }); kit.mark("Sinusoide do baço", 0.5, 1.2, lane(1.2)); }
  const way = (x: number) => Array.from({ length: 9 }, (_, k): P3 => { const y = -16 + k * 4; return [x, y, lane(y)]; });
  if (node) {
    // Seio da linfa: um canal claro, com linfócitos de passagem.
    kit.add("Seio da linfa", slab((u, v, q) => { const y = mix(-15, 15, v); return [mix(-5, -0.35, u), y, lane(y) + mix(-wide + 0.1, wide - 0.1, q)]; }, 1, 60, 1), kit.matter("#e6d493", { alpha: 0.5, soft: 1, gloss: 0.8, rough: 0.15, grain: 1, tone: 0.05 })).renderOrder = 2;
    kit.stream("Linfócito", blob([0.36, 0.36, 0.36], 0.06, 5, 14, 10), kit.matter("#b7a3df", { soft: 0.7, gloss: 0.3, grain: 4, bump: 0.2 }), way(0), 18, 0.016, { spread: 0.5 });
    kit.mark("Seio da linfa", 0.3, 1.2, lane(1.2) + 0.3);
  } else if (wide && !spleen) { vesselLane(kit, way(-0.2), 0.46, { count: 40 }); kit.mark("Capilar", 0.3, 1.2, lane(1.2)); }
  kit.mark("Linfócito", 0.05, 0.36, 0.22); kit.mark("Núcleo da célula", 0.02, 0, 0.05); kit.mark(thymus ? "Célula de apoio do timo" : "Macrófago", 0.4, giants[0][0], giants[0][1] - 0.4);
  if (balls.length) kit.mark(spleen ? "Resto de hemácia" : "Germe engolido", 0.45, balls[2].p[1], balls[2].p[2]);
  beyond(kit, -9.6);
  return kit;
}

/** Testículo: a parede do tubo onde nasce o espermatozoide. */
export function seminifero() {
  const kit = start(499, "#8a5650"), rnd = kit.rnd, W = 15, floor = -4.4, rows: { g: T.BufferGeometry; c: T.Color }[][] = [[], [], []], cores: Item[] = [], pale: Part[] = [], paleCore: Item[] = [], heads: Item[] = [], tails: Part[] = [], names = ["Espermatogônia", "Espermatócito", "Espermátide"], tones = ["#d58a98", "#dc97a4", "#eab6b4"];
  const spec: [number, number, number][] = [[floor + 0.62, 1.05, 0], [floor + 1.85, 1.5, 1], [floor + 3.05, 1.35, 1], [0, 0.98, 2], [floor + 5.2, 0.9, 2]], seeds: P2[] = [], sort: number[] = [];
  for (const [z, w, k] of spec) for (let y = z === 0 ? -w * 15 : -W + rnd(); y < W; y += w * (z === 0 ? 1 : 0.92 + rnd() * 0.16)) { if (Math.abs(((y + 26) % 5.2) - 2.6) < 0.45 && z !== 0) continue; seeds.push([y, z + (z === 0 && Math.abs(y) < 0.1 ? 0 : (rnd() - 0.5) * 0.25)]); sort.push(k); }
  packed(seeds, 0.86, { n: 18, gap: 0.045, soft: 5 }).forEach((o, i) => {
    const k = sort[i], home = Math.hypot(...o.at) < 0.25, cut = home ? 0 : kit.between(-0.2, 0.16), m = o.r.reduce((a, b) => a + b, 0) / o.r.length;
    rows[k].push({ g: strand(o, -0.9, cut, { dome: home ? 0.03 : 0.35 }), c: vary("#ffffff", 0.14, rnd) });
    cores.push({ p: [home ? -0.24 : cut + 0.06, ...o.at], s: Math.min(m * 0.72, [0.36, 0.48, 0.3][k]), c: vary("#ffffff", 0.24, rnd) });
  });
  rows.forEach((l, k) => kit.joined(names[k], l, kit.matter(tones[k], wet)));
  nuclei(kit, cores, "#6446a4");
  // Células de Sertoli: vão do chão até a luz e seguram as outras.
  for (let y = -15.6 + 2.6 - 0.0; y < W; y += 5.2) {
    pale.push({ g: slab((u, v, q) => { const z = mix(floor + 0.04, 2.0, q), w = mix(0.95, 0.22, smooth(q * 1.5)) + 0.12 * Math.sin(q * 11 + y); return [mix(-1, 0.02, u), y + (v * 2 - 1) * w, z]; }, 1, 4, 22), c: vary("#ffffff", 0.08, rnd) });
    paleCore.push({ p: [0.06, y, floor + 1.05], x: [0, 0.3, 1], s: [0.42, 0.24, 0.3] });
    // Espermatozoides quase prontos, com a cabeça enfiada na célula de Sertoli e o rabo para a luz.
    for (let k = 0; k < 9; k++) { const a = (k - 4) * 0.13, yy = y + (k - 4) * 0.23, z = 1.75 + 0.22 * Math.cos(k * 1.9), x = 0.05 - (k % 3) * 0.28; heads.push({ p: [x, yy, z], x: [0, Math.sin(a), -Math.cos(a)], s: [0.25, 0.11, 0.075] }); tails.push({ g: tube(Array.from({ length: 16 }, (_, j): P3 => { const f = j / 15; return [x, yy + Math.sin(a) * f * 3.4 + 0.18 * Math.sin(f * 7 + k), z + 0.22 + f * 3.4]; }), (f) => 0.035 * (1 - 0.7 * f), 5) }); }
  }
  kit.joined("Célula de Sertoli", pale, kit.matter("#f0cfa8", { ...wet, grain: 1.8 }));
  nuclei(kit, paleCore, "#b08fd0");
  dots(kit, "Espermatozoide", heads, "#5b3f96", [14, 10]);
  kit.joined("Cauda do espermatozoide", tails, kit.matter("#f6ead6", { soft: 0.7 }));
  kit.add("Parede do túbulo", slab((u, v, q) => [mix(-13, -0.85, u), mix(-W, W, v), mix(floor, 1.2, q)]), kit.matter("#c98496", { pebble: [1.05, 0.9, 0.4], soft: 0.5, grain: 2 }));
  ground(kit, floor, W, -13, { at: -2.6 });
  // Entre um túbulo e outro ficam as células que fazem testosterona.
  const ley: Part[] = [], lc: Item[] = [];
  for (const [y, z] of [[-4.4, floor - 1.5], [-3.2, floor - 1.2], [-3.9, floor - 2.5], [6.1, floor - 1.4], [7.3, floor - 1.7]] as P2[]) { ley.push({ g: strand({ at: [y, z], r: round([0, 0], 0.66, 16, 0.08, y).map((p) => Math.hypot(...p)) }, -0.7, 0.05, { dome: 0.12 }), c: vary("#ffffff", 0.12, rnd) }); lc.push({ p: [0.16, y, z], s: 0.27 }); }
  kit.joined("Célula de Leydig", ley, kit.matter("#efb867", wet));
  nuclei(kit, lc);
  const at = (k: number, y: number): P3 => { const i = seeds.findIndex((s, n) => sort[n] === k && Math.abs(s[0] - y) < 0.8 && (k !== 1 || s[1] < -1)); return [0.25, seeds[Math.max(0, i)][0] + 0.25, seeds[Math.max(0, i)][1] - 0.1]; };
  kit.mark("Espermátide", 0.05, 0.3, 0.2); kit.mark("Espermatócito", ...at(1, 1.2)); kit.mark("Espermatogônia", ...at(0, -1.1)); kit.mark("Célula de Sertoli", 0.05, 2.65 - 0.05, floor + 0.55); kit.mark("Célula de Leydig", 0.2, -3.2, floor - 1.2); kit.mark("Espermatozoide", heads[31].p[0] + 0.08, heads[31].p[1], heads[31].p[2]); kit.mark("Núcleo da célula", 0.0, -0.05, -0.05);
  return kit;
}

/** Tubo fechado em volta de um caminho que corre sobre uma bola. Guarda em cada ponto o lugar ao longo dele e em volta dele, para a capa de pés. */
function clothed(path: P3[], heart: T.Vector3, r: number, sides: number) {
  const n = path.length, pos: number[] = [], nor: number[] = [], foot: number[] = [], index: number[] = [], at = (i: number) => new T.Vector3(...path[((i % n) + n) % n]);
  for (let i = 0, run = 0; i <= n; i++) {
    const p = at(i), t = at(i + 1).sub(at(i - 1)).normalize(), u = p.clone().sub(heart), v = new T.Vector3();
    u.addScaledVector(t, -u.dot(t)).normalize();
    v.crossVectors(t, u);
    for (let k = 0; k <= sides; k++) {
      const a = (k / sides) * Math.PI * 2, q = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a));
      pos.push(p.x + q.x * r, p.y + q.y * r, p.z + q.z * r); nor.push(q.x, q.y, q.z); foot.push(run, (k / sides) * 6);
      if (i && k) { const c = i * (sides + 1) + k, b = c - sides - 1; index.push(b - 1, b, c, b - 1, c, c - 1); }
    }
    run += p.distanceTo(at(i + 1));
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(nor, 3)); g.setAttribute("foot", new T.Float32BufferAttribute(foot, 2));
  g.setIndex(index);
  return g;
}
/** Capa dos podócitos: nervuras ao longo do capilar e, saindo delas, pés que se encaixam nos pés da nervura vizinha. É desenho por conta, sem imagem: de perto continua nítido. */
function interlaced(m: T.MeshPhysicalMaterial) {
  const before = m.onBeforeCompile;
  m.onBeforeCompile = (s, renderer) => {
    before.call(m, s, renderer);
    s.vertexShader = s.vertexShader.replace("#include <common>", "attribute vec2 foot; varying vec2 vFoot;\n#include <common>").replace("#include <begin_vertex>", "vFoot=foot;\n#include <begin_vertex>");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "varying vec2 vFoot;\n#include <common>")
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec2 ft=vFoot+vec2(.09,.5)*(vec2(dNoise(vRoot*1.9),dNoise(vRoot*1.9+7.))-.5)*2.;
        float fr=floor(ft.y), fv=fract(ft.y), fp=ft.x/.115+.37*fr, fu=fract(fp), mine=step(.5,fu), fa=abs(fract(fu*2.)-.5)*2.;
        float tip=mix(fv,1.-fv,mine), fw=fwidth(vFoot.x)/.115*4.+.05, wide=.8-.22*smoothstep(.45,.95,tip);
        float toe=(1.-smoothstep(wide-fw,wide+fw,fa))*(1.-smoothstep(.86,.93,tip)), rib=1.-smoothstep(.09,.17,min(fv,1.-fv));
        float shown=1.-smoothstep(.35,.9,fwidth(vFoot.x)/.115), body=max(toe,rib), rise=max(toe*sqrt(max(0.,1.-fa*fa*.9)),rib*1.25);
        vec3 plain=diffuseColor.rgb;
        plain*=mix(.86,1.1,mod(fr+mine,2.));
        diffuseColor.rgb=mix(diffuseColor.rgb*.82,mix(vec3(.36,.15,.16),plain,body),shown);`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        { vec3 px=dFdx(-vViewPosition), py=dFdy(-vViewPosition), r1=cross(py,normal), r2=cross(normal,px); float det=dot(px,r1);
          normal=normalize(abs(det)*normal-.03*shown*sign(det)*(dFdx(rise)*r1+dFdy(rise)*r2)); }`);
  };
  m.customProgramCacheKey = () => "flora-deep-feet";
  return m;
}

/** Rim: o glomérulo, um novelo de capilares coberto por células com pés. */
export function glomerulo() {
  const kit = start(503, "#3a1f1a"), rnd = kit.rnd, r = 0.52, feet: Part[] = [], cores: Item[] = [], v3 = (p: P3) => new T.Vector3(...p);
  // A alça da chegada fica aberta no corte: é a janela para ver o sangue. Ela serpenteia, e as outras formam o novelo atrás.
  const home = curve([[-2.0, -2.2, -6.2], [-0.9, -2.5, -5.1], [-0.15, -3.2, -4.0], [0, -3.5, -2.8], [0, -2.9, -1.6], [0, -1.9, -0.85], [0, -0.9, -r - 0.02], [0, 0.9, -r - 0.02], [0, 1.9, -0.95], [0, 2.7, -1.9], [0, 3.6, -2.5], [-0.15, 4.2, -3.6], [-0.9, 4.2, -5.0], [-2.0, 3.9, -6.3]], 130);
  /** O lado de fora da alça, no plano do corte. */
  const beside = (i: number): P2 => { const p = home[Math.max(0, i - 1)], q = home[Math.min(home.length - 1, i + 1)], l = Math.hypot(q[1] - p[1], q[2] - p[2]) || 1; return [-(q[2] - p[2]) / l, (q[1] - p[1]) / l]; };
  kit.add("Capilar do glomérulo", surface(home.length - 1, 20, (u, v) => { const i = Math.round(u * (home.length - 1)), n = beside(i), t = Math.PI * v; return [home[i][0] - Math.sin(t) * r, home[i][1] + n[0] * Math.cos(t) * r, home[i][2] + n[1] * Math.cos(t) * r]; }), kit.matter("#ee8a7c", { both: true, soft: 0.6, gloss: 0.4, grain: 3, tone: 0.06, holes: [0.09, 0.22, 0.4] }));
  const cells = kit.stream("Hemácia", redCell(0.36, 28, 10), kit.matter("#c5222b", { soft: 0.5, gloss: 0.35 }), home, 21, 0.035, { spread: 0.05, loose: 0.12 });
  // O novelo: em cada lóbulo um capilar dobrado, que vai e volta em grampos sobre uma bola.
  type Lane = { path: P3[]; heart: T.Vector3 };
  const lanes: Lane[] = [], spots: P3[] = [[-3.0, 3.7, -1.2], [-3.0, 0.4, -0.5], [-3.0, -2.9, -1.0], [-2.7, 5.6, -4.0], [-2.95, 2.3, -3.5], [-2.45, -0.8, -3.6], [-2.95, -4.1, -3.6], [-2.4, 4.1, -6.8], [-2.35, 0.9, -6.6], [-2.4, -2.3, -6.6], [-2.5, -5.3, -6.2], [-2.6, 2.6, -9.0], [-2.5, -0.8, -9.3], [-2.6, -3.9, -8.9]];
  // De onde a câmera olha nesta cena: serve para pôr corpos e núcleos no lado que se vê.
  const seen = new T.Vector3(0.61, 0.27, 0.75);
  for (const [i, spot] of spots.entries()) {
    const heart = v3(spot), turn = new T.Quaternion().setFromEuler(new T.Euler(rnd() * 6.28, rnd() * 6.28, rnd() * 6.28)), n = 4, big = 1.56 + 0.12 * (i % 2), s = rnd() * 6.28;
    let path = Array.from({ length: 190 }, (_, k): P3 => { const t = (k / 190) * Math.PI * 2, a = t + 0.22 * Math.sin(2 * t + s), b = Math.PI / 2 + 1.02 * Math.cos(n * t) + 0.16 * Math.sin(5 * t + s), q = big * (1 + 0.09 * Math.sin(3 * t + s)); return v3([Math.sin(b) * Math.cos(a) * q, Math.sin(b) * Math.sin(a) * q, Math.cos(b) * q]).applyQuaternion(turn).add(heart).toArray() as P3; });
    // A emenda da volta fica atrás, onde não se vê.
    const back = path.reduce((a, p, k) => (v3(p).dot(seen) < v3(path[a]).dot(seen) ? k : a), 0);
    path = [...path.slice(back), ...path.slice(0, back)];
    lanes.push({ path, heart });
  }
  // Por fora, a capa contínua de pés dos podócitos, encaixados como dedos cruzados.
  const coats = lanes.map(({ path, heart }) => clothed(path, heart, r + 0.03, 16)), coat = mergeGeometries(coats);
  coats.forEach((g) => g.dispose());
  kit.add("Pé do podócito", coat, interlaced(kit.matter("#9ccbd3", { soft: 0.5, gloss: 0.3, grain: 3, tone: 0.06, bump: 0.06 })));
  kit.many("Capilar do glomérulo", new T.SphereGeometry(1.25, 18, 12), kit.matter("#6f4a4c", { soft: 0.3 }), spots.map((p): Item => ({ p })));
  // Podócito: corpo gordo e braços que se dividem e se deitam nos capilares.
  const podo = (path: P3[], mid: number, out: T.Vector3, size: number, count: number, seed: number, open = false) => {
    const p = v3(path[mid]), along = v3(path[(mid + 2) % path.length]).sub(p), d = out.clone().normalize(), e1 = along.addScaledVector(d, -along.dot(d)).normalize(), e2 = d.clone().cross(e1), c = p.clone().addScaledVector(d, r + 0.4 * size);
    /** Desce de cima até encostar no capilar mais próximo. */
    const drape = (at: T.Vector3, lift: number) => { const q = at.clone(); let gone = 0; for (let s = 0; s < 30; s++) { let gap = 9; for (const l of path) gap = Math.min(gap, Math.hypot(l[0] - q.x, l[1] - q.y, l[2] - q.z)); gap -= r + lift; if (gap < 0.012) return q; gone += gap * 0.9; if (gone > 1.35) break; q.addScaledVector(d, -gap * 0.9); } return null; };
    const tint = vary("#ffffff", 0.08, rnd), limb = (from: T.Vector3, a: number, long: number, thick: number, thin: number, lifts: number, sides: number): T.Vector3[] => {
      const way = e1.clone().multiplyScalar(Math.cos(a)).addScaledVector(e2, Math.sin(a)), bend = e1.clone().multiplyScalar(-Math.sin(a)).addScaledVector(e2, Math.cos(a)), sag = (rnd() - 0.5) * 0.6, pts = [from];
      // O braço termina onde o capilar acaba: não fica nenhum solto no ar.
      for (const f of [0.28, 0.46, 0.64, 0.82, 1]) { const q = drape(from.clone().addScaledVector(way, long * f).addScaledVector(bend, sag * f * f * long).addScaledVector(d, 0.35 * lifts), 0.025 + 0.07 * lifts * (1 - f)); if (!q) break; pts.push(q); }
      if (pts.length < 3) return pts;
      feet.push({ g: tube(curve(pts.map((q) => q.toArray() as P3), sides > 7 ? 15 : 9), (f) => mix(thick, thin, f ** 0.8), sides), c: tint });
      return pts;
    };
    feet.push({ g: blob([0.74 * size, 0.56 * size, 0.46 * size], 0.09, seed, 28, 18).applyMatrix4(new T.Matrix4().makeBasis(e1, e2, d).setPosition(c)), c: tint });
    // O núcleo aparece no lado virado para quem olha.
    const face = seen.clone().addScaledVector(d, 0.5).normalize();
    const sit = c.clone().addScaledVector(face, 0.36 * size);
    cores.push({ p: sit.toArray() as P3, x: face.toArray() as P3, s: [0.2 * size, 0.3 * size, 0.27 * size] });
    for (let k = 0; k < count; k++) {
      const a = ((k + 0.35 * rnd()) / count) * Math.PI * 2, way = e1.clone().multiplyScalar(Math.cos(a) * 0.5 * size).addScaledVector(e2, Math.sin(a) * 0.38 * size), from = c.clone().add(way).addScaledVector(d, -0.16 * size);
      // Nenhum braço passa na frente da janela aberta.
      if (open && way.x > 0.05) continue;
      const pts = limb(from, a, 0.85 + 0.35 * rnd(), 0.125 * size, 0.045, 1, 9);
      if (pts.length > 3) for (const s of [-1, 1]) limb(pts[s > 0 ? 2 : 3], a + s * (0.6 + 0.4 * rnd()), 0.4 + 0.25 * rnd(), 0.055, 0.03, 0, 6);
    }
  };
  const nearest = (y: number) => home.reduce((a, p, i) => (Math.abs(p[1] - y) + (p[2] < -3 ? 9 : 0) < Math.abs(home[a][1] - y) + (home[a][2] < -3 ? 9 : 0) ? i : a), 0), outer = (i: number, side: number) => { const n = beside(i); return new T.Vector3(-0.25, n[0] * side, n[1] * side); };
  const flank = home[nearest(0)][2] + beside(nearest(0))[1] > home[nearest(0)][2] ? 1 : -1;
  for (const [y, side, seed] of [[2.75, 1, 3], [-2.45, 1, 6], [0.35, -1, 9], [3.4, -1, 12]] as P3[]) { const i = nearest(y); podo(home, i, outer(i, side * flank), 1, 8, seed, true); }
  for (const [i, { path, heart }] of lanes.entries()) {
    const taken: T.Vector3[] = [], order = path.map((_, k) => k).sort((a, b) => v3(path[b]).dot(seen) - v3(path[a]).dot(seen));
    for (const k of order) {
      const p = v3(path[k]), out = p.clone().sub(heart).normalize();
      if (taken.length > 1) break;
      if (out.dot(seen) < 0.3 || (p.x > -1.3 && home.some((q) => Math.hypot(q[1] - p.y, q[2] - p.z) < 1.3)) || taken.some((q) => q.distanceTo(p) < 1.9)) continue;
      taken.push(p);
      podo(path, k, out, 0.92, 6, i * 2 + taken.length);
    }
  }
  kit.joined("Podócito", feet, kit.matter("#8fc0c9", { soft: 0.6, gloss: 0.35, grain: 3, tone: 0.08, bump: 0.1 }));
  nuclei(kit, cores);
  // Na beirada do corte, os pés aparecem um ao lado do outro, dos dois lados da alça.
  const fringe: Part[] = [];
  let run = 0;
  for (let i = 1; i < home.length - 1; i++) {
    const a = v3(home[i]), b = v3(home[i + 1]), l = a.distanceTo(b), n0 = beside(i), n1 = beside(i + 1);
    for (; run < l; run += 0.056) {
      const f = run / l, c = a.clone().lerp(b, f), n: P2 = [mix(n0[0], n1[0], f), mix(n0[1], n1[1], f)];
      for (const s of [flank, -flank]) {
        if (s === flank && Math.abs(c.y) < 0.9 && c.z > -1) continue;
        fringe.push({ g: tube([0, 0.36, 0.78].map((t): P3 => { const q = (r + 0.022) * Math.cos(t); return [c.x + 0.006 - (r + 0.022) * Math.sin(t), c.y + n[0] * s * q, c.z + n[1] * s * q]; }), 0.02, 5, { cap: 0.6 }), c: Math.round(run / 0.056 + i) % 2 ? "#ffffff" : "#d6ecef" });
      }
    }
    run -= l;
  }
  kit.joined("Pé do podócito", fringe, kit.matter("#8fc0c9", { soft: 0.6, gloss: 0.3 }));
  // Pés dos podócitos na chegada: tiras lado a lado, com uma fresta entre elas.
  kit.joined("Pé do podócito", Array.from({ length: 34 }, (_, i) => { const y = -0.86 + i * 0.052; return { g: tube(curve([[0.004, y, 0.012], [-0.09, y + 0.01, 0.008], [-0.2, y - 0.008, -0.03], [-0.32, y, -0.12]], 10), 0.019, 6), c: i % 2 ? "#ffffff" : "#d6ecef" }; }), kit.matter("#8fc0c9", { soft: 0.6, gloss: 0.3 }));
  // Cápsula em volta, com o começo do túbulo.
  kit.add("Cápsula de Bowman", surface(26, 50, (u, v) => { const a = u * Math.PI * 0.98, b = Math.PI * (0.5 + v), R = 8.4 + 0.15 * Math.sin(a * 7 + b * 3); return [-0.6 + Math.sin(a) * Math.cos(b) * R, Math.sin(a) * Math.sin(b) * R, -4.2 + Math.cos(a) * R * 0.86]; }), kit.matter("#efc4ac", { both: true, soft: 0.55, grain: 1.6, tone: 0.08, pebble: [2.6, 0.25, 0.16] }));
  // Em volta, o córtex do rim: túbulos cortados, encostados uns nos outros, com capilares entre eles.
  const TAU = Math.PI * 2, room = (y: number, z: number) => Math.hypot(y / 8.4, (z + 4.2) / 7.25), rings: Part[] = [], holes: Part[] = [], brush: Part[] = [], kernels: Item[] = [], tiny: Item[] = [], faces: P3[] = [];
  for (const o of packed(honeycomb(28, 32, 5.6, 0.4, rnd).map(([y, z]): P2 => [y, z - 9]).filter(([y, z]) => room(y, z) > 1.2), 5.2, { n: 32, gap: 0.22, soft: 3 })) {
    const rim = o.r.map((v, k) => { const a = (k / o.r.length) * TAU; while (v > 0.2 && room(o.at[0] + Math.cos(a) * v, o.at[1] + Math.sin(a) * v) < 1.1) v *= 0.93; return v; }), mean = rim.reduce((a, b) => a + b, 0) / rim.length;
    if (mean < 1.5) continue;
    const rad = (a: number) => { const f = ((((a / TAU) % 1) + 1) % 1) * rim.length, i = Math.floor(f); return mix(rim[i % rim.length], rim[(i + 1) % rim.length], f - i); }, at = (a: number, q: number, x: number): P3 => [x, o.at[0] + Math.cos(a) * rad(a) * q, o.at[1] + Math.sin(a) * rad(a) * q];
    // O túbulo proximal tem células altas, com uma franja por dentro; o distal é mais claro e mais aberto.
    const tallCell = rnd() < 0.66, q = tallCell ? 0.36 : 0.58, n = Math.round(mean * (tallCell ? 3.2 : 4)), base = tallCell ? "#dd958a" : "#f1cabd", turn = rnd();
    for (let c = 0; c < n; c++) {
      const a0 = ((c + turn) / n) * TAU, a1 = ((c + turn + 1) / n) * TAU;
      rings.push({ g: surface(4, 2, (u, v) => at(mix(a0, a1, u), mix(q * (1 - 0.1 * Math.sin(u * Math.PI)), 1, v), -0.5 + 0.06 * Math.sin(u * Math.PI))), c: vary(base, 0.09, rnd) });
      if (!tallCell || rnd() < 0.75) kernels.push({ p: at((a0 + a1) / 2, q + (1 - q) * 0.56, -0.42), s: [0.14, 0.33, 0.33], c: vary("#ffffff", 0.18, rnd) });
    }
    rings.push({ g: surface(24, 1, (u, v) => at(u * TAU, 1, mix(-0.5, -1.6, v))), c: vary(base, 0.05, rnd) });
    holes.push({ g: surface(24, 1, (u, v) => at(-u * TAU, q, mix(-0.48, -1.55, v))), c: "#a65a4a" }, { g: surface(24, 1, (u, v) => at(u * TAU, q * v * 1.02, -1.5)), c: "#4b2420" });
    if (tallCell) brush.push({ g: surface(24, 1, (u, v) => at(u * TAU, mix(q * 0.84, q * 1.05, v), -0.43)) });
    const k = rim.indexOf(Math.max(...rim)), a = (k / rim.length) * TAU, p = at(a, 1 + 0.34 / rad(a), -0.72);
    if (room(p[1], p[2]) > 1.14) tiny.push({ p, c: vary("#ffffff", 0.12, rnd) });
    if (tallCell) faces.push(at(0.6, 0.8, -0.4));
  }
  const flesh = { grain: 6, tone: 0.22, bump: 0.3, soft: 0.55, gloss: 0.2 };
  kit.joined("Túbulo", rings, kit.matter("#ffffff", flesh));
  kit.joined("Túbulo", holes, kit.matter("#ffffff", { soft: 0.4 }));
  kit.joined("Túbulo", brush, kit.matter("#efc0b2", { soft: 0.7, grain: 9, tone: 0.16 }));
  nuclei(kit, kernels.filter((i) => Math.hypot(...i.p) < 11));
  kit.many("Núcleo da célula", new T.SphereGeometry(1, 7, 5), kit.matter("#6a4aa6", { soft: 0.5 }), kernels.filter((i) => Math.hypot(...i.p) >= 11));
  kit.add("Tecido conjuntivo", surface(60, 1, (u, v) => { const a = u * TAU, q = mix(1, 8, v); return [-1.6, Math.cos(a) * 8.4 * q, -4.2 + Math.sin(a) * 7.25 * q]; }), kit.matter("#c98678", { grain: 2, tone: 0.14, soft: 0.5 }));
  kit.add("Cápsula de Bowman", surface(80, 1, (u, v) => { const a = u * TAU, q = mix(0.99, 1.085, v); return [-0.5, Math.cos(a) * 8.4 * q, -4.2 + Math.sin(a) * 7.25 * q]; }), kit.matter("#f3d0bd", { grain: 3, tone: 0.08, soft: 0.6 }));
  kit.many("Capilar", blob([0.3, 0.42, 0.42], 0.06, 4, 14, 10), kit.matter("#e87a70", { soft: 0.6, gloss: 0.4 }), tiny);
  kit.many("Hemácia", redCell(0.34, 12, 4).rotateZ(Math.PI / 2), kit.matter("#c5222b", { soft: 0.5, gloss: 0.35 }), tiny.map((i): Item => ({ p: [i.p[0] + 0.3, i.p[1], i.p[2]] })));
  const shown = faces.reduce((a, b) => (Math.hypot(b[1] - 2.5, b[2] + 15) < Math.hypot(a[1] - 2.5, a[2] + 15) ? b : a));
  kit.mark("Túbulo", ...shown);
  kit.stream("Filtrado", new T.SphereGeometry(0.05, 12, 9), kit.matter("#f2d97c", { glow: 0.3, soft: 0.8 }), [[0.35, -4.6, 1.3], [0.4, -0.4, 1.7], [0.3, 4.2, 1.1], [0, 7.0, -1.8]], 60, 0.035, { spread: 0.8 });
  { const i = nearest(2.75), n = beside(i), o = flank * (r + 0.5); kit.mark("Podócito", 0.5, home[i][1] + n[0] * o + 0.3, home[i][2] + n[1] * o); }
  kit.mark("Capilar do glomérulo", -0.45, -1.35, -0.62); kit.mark("Pé do podócito", 0.01, 0.25, 0.02); kit.follow("Hemácia", cells, 0, 0.9, -r); kit.mark("Cápsula de Bowman", -3, 0, 2.9); kit.mark("Filtrado", 0.4, -1.2, 1.7);
  return kit;
}

/** Rede de capilares em volta de ilhas de tecido: 1 em cima de um vaso, 0 no meio de uma ilha. */
const net = (isles: P2[], x: number, y: number) => {
  let a = 1e9, b = 1e9;
  for (const [u, v] of isles) { const d = (u - x) ** 2 + (v - y) ** 2; if (d < a) { b = a; a = d; } else if (d < b) b = d; }
  const e = Math.sqrt(b) - Math.sqrt(a);
  return e < 1 ? Math.sqrt(1 - e * e) : 0;
};

/** Pulmão: a parede entre dois alvéolos, com o ar dos dois lados e os alvéolos vizinhos em volta. */
export function alveolo() {
  const kit = start(509, "#8b5a50"), rnd = kit.rnd, W = 16, X0 = -22, wave = (y: number) => 0.35 * Math.sin(y * 0.33) + 0.12 * Math.sin(y * 0.9 + 1) - 0.12 * Math.sin(1) + (y * y) / 110, bow = (x: number) => (x * x) / 60;
  kit.haze = 26;
  // Capilares dentro da parede: quase tudo é vaso. No corte eles aparecem de topo; para dentro da parede se juntam numa rede.
  const lanes = [-14.9, -13, -11.1, -9.2, -7.3, -5.4, -3.4, 0, 3.4, 7.5, 9.4, 11.3, 13.2, 15.1].map((y) => ({ y, r: y ? 0.42 + rnd() * 0.07 : 0.5 })), lane = (y: number) => lanes.reduce((a, b) => (Math.abs(b.y - y) < Math.abs(a.y - y) ? b : a));
  const isles = honeycomb(13, 17.5, 2.1, 0.6, rnd).map(([x, y]): P2 => [x - 12.5, y]), into = (x: number) => smooth((-x - 1.7) / 1.4);
  const full = (x: number, y: number) => { const l = lane(y), k = Math.sqrt(Math.max(0, 1 - ((y - l.y) / (l.r + 0.12)) ** 2)), d = into(x); return d ? mix(k, net(isles, x, y), d) : k; };
  const mid = (x: number, y: number) => wave(y) + bow(x) - 0.56, half = (x: number, y: number) => mix(0.3, mix(lane(y).r, 0.46, into(x)) + 0.03, full(x, y)), lump = (x: number, y: number, y0: number) => 0.26 * Math.exp(-(((y - y0) / 0.42) ** 2) - (Math.min(0, x + 0.4) / 0.7) ** 2);
  // A parede é tão fina que o vermelho do sangue aparece através dela.
  const pale = new T.Color("#f7d3c6"), blood = new T.Color("#d4524b"), tint = (x: number, y: number) => pale.clone().lerp(blood, 0.8 * full(x, y) * smooth(-x / 0.35)), film = kit.matter("#ffffff", { soft: 0.75, gloss: 0.5, rough: 0.28, grain: 2, tone: 0.06 });
  for (const s of [1, -1]) kit.add("Pneumócito tipo I", shade(slab((u, v, q) => { const x = mix(-3.3, 0, u), y = mix(-W, W, v); return [x, y, mid(x, y) + s * (half(x, y) + q * (0.035 + lump(x, y, s > 0 ? -1.75 : 1.75)))]; }, 8, 260, 1), tint), film);
  kit.add("Pneumócito tipo I", shade(surface(56, 112, (u, v) => { const x = mix(X0, -3.2, u), y = mix(W, -W, v); return [x, y, mid(x, y) + half(x, y) + 0.034]; }), tint), film);
  const ends = [-W, ...lanes.flatMap((l) => [l.y - l.r + 0.05, l.y + l.r - 0.05]), W];
  kit.joined("Parede do alvéolo", lanes.map((_, i) => [ends[i * 2], ends[i * 2 + 1]]).concat([[ends[ends.length - 2], W]]).map(([a, b]) => ({ g: slab((u, v, q) => { const x = mix(-3.3, -0.1, u), y = mix(a, b, v); return [x, y, mid(x, y) + (q * 2 - 1) * 0.28]; }, 2, 14, 1) })), kit.matter("#d98e84", { soft: 0.5, grain: 3, lines: ["y", 0.3, 0.3] }));
  const pipes: Part[] = [], plugs: Part[] = [];
  for (const l of lanes) {
    pipes.push({ g: surface(3, 30, (u, v) => { const a = v * Math.PI * 2, x = mix(-1.6, 0.01, u); return [x, l.y + Math.cos(a) * l.r, mid(x, l.y) + Math.sin(a) * l.r]; }) }, { g: surface(1, 30, (u, v) => { const a = v * Math.PI * 2, q = l.r + 0.03 * u; return [0.014, l.y + Math.cos(a) * q, mid(0, l.y) + Math.sin(a) * q]; }) });
    plugs.push({ g: surface(24, 1, (u, v) => { const a = u * Math.PI * 2; return [-1.4, l.y + Math.cos(a) * l.r * v, mid(-1.4, l.y) + Math.sin(a) * l.r * v]; }) });
  }
  kit.joined("Capilar", pipes, kit.matter("#e87a70", { both: true, soft: 0.6, gloss: 0.4 }));
  kit.joined("Sangue", plugs, kit.matter("#8f1d28", { both: true, soft: 0.4 }));
  // Hemácias dentro de cada capilar: passam uma por uma, quase encostando na parede.
  const seats = lanes.flatMap((l, i) => [-0.36, -1.0].map((x, j) => ({ x, l, w: i * 2.1 + j * 3 }))), cells = kit.many("Hemácia", redCell(0.4, 30, 11), kit.matter("#ffffff", { soft: 0.5, gloss: 0.35 }), seats.map((s, i): Item => ({ p: [s.x, s.l.y, mid(s.x, s.l.y)], c: i % 4 < 2 ? "#cf2430" : "#b8213a" })));
  const up = new T.Vector3(0, 1, 0), face = new T.Vector3(), turn = new T.Quaternion(), one = new T.Vector3(1, 1, 1), put = new T.Matrix4(), spot = new T.Vector3();
  kit.ticks.push((t) => { seats.forEach((s, i) => { const x = s.x + 0.1 * Math.sin(t * 0.7 + s.w); cells.setMatrixAt(i, put.compose(spot.set(x, s.l.y, mid(x, s.l.y)), turn.setFromUnitVectors(up, face.set(1, 0.42 * Math.sin(t * 0.3 + s.w), 0.42 * Math.cos(t * 0.23 + s.w * 2)).normalize()), one)); }); cells.instanceMatrix.needsUpdate = true; });
  // Os alvéolos vizinhos: sacos de ar de uns 0,2 mm, com a mesma rede de capilares na parede. O corte passa por eles.
  const pores = honeycomb(19, 19, 2.1, 0.6, rnd), cz = -12.1, hull = (a: number, b: number, inside = 0): P3 => { const d: P3 = [-Math.cos(a), Math.sin(a) * Math.cos(b), Math.sin(a) * Math.sin(b)], r = 1 / d.reduce((s, c) => s + (Math.abs(c) / 11.4) ** 3.4, 0) ** (1 / 3.4) - inside; return [d[0] * r, d[1] * r, d[2] * r]; };
  const web = (a: number, b: number) => net(pores, Math.cos(b) * a * 11.4, Math.sin(b) * a * 11.4), N = 48, K = 190, mesh = Array.from({ length: (N + 1) * (K + 1) }, (_, i) => web((Math.floor(i / (K + 1)) / N) * (Math.PI / 2), -((i % (K + 1)) / K) * Math.PI * 2));
  let nth = 0;
  const den = shade(surface(N, K, (u, v) => hull((u * Math.PI) / 2, -v * Math.PI * 2, 0.45 * mesh[Math.round(u * N) * (K + 1) + Math.round(v * K)])), () => pale.clone().lerp(blood, 0.8 * mesh[nth++]));
  const edge = (b: number) => 12 / Math.max(Math.abs(Math.cos(b)), Math.abs(Math.sin(b))), brim = (open: boolean) => surface(1, 190, (u, v) => { const b = -v * Math.PI * 2, p = hull(Math.PI / 2, b), out = u && !(open && Math.sin(b) > 0.7) ? edge(b) : 0; return out ? [0, Math.cos(b) * out, Math.sin(b) * out] : [0, p[1], p[2]]; });
  const joint = kit.matter("#e0a296", { both: true, grain: 3, tone: 0.12, bump: 0.2, soft: 0.5 }), plain = brim(false), tops: Item[] = [], reds: Item[] = [];
  ([[0, cz], [0, cz - 24], [24, cz], [-24, cz]] as P2[]).forEach(([y, z], i) => {
    const g = new T.Group();
    g.position.set(-0.05, y, z);
    g.rotation.x = (i * Math.PI) / 2;
    kit.root.add(g);
    kit.add("Pneumócito tipo I", den, film, g);
    kit.add("Parede do alvéolo", i ? plain : brim(true), joint, g);
    for (let n = 0; n < 30; n++) { const b = ((n + 0.5) / 30) * Math.PI * 2, r = Math.hypot(...hull(Math.PI / 2, b)), q = r + Math.max(0.3, (edge(b) - r) * 0.5), p: P3 = [0, y + Math.cos(b) * q, z + Math.sin(b) * q]; if (p[2] > -2.6) continue; tops.push({ p: [-0.04, p[1], p[2]] }); reds.push({ p: [0.02, p[1], p[2]], c: n % 2 ? "#cf2430" : "#b8213a" }); }
  });
  // O canto onde a parede da frente encontra a do alvéolo de trás.
  kit.add("Parede do alvéolo", surface(260, 1, (u, v) => { const y = mix(-12, 12, u), q = Math.abs(y), high = mid(0, y) - half(0, y) - 0.02, low = cz + (q < 9.3 ? 11.4 * (1 - (q / 11.4) ** 3.4) ** (1 / 3.4) : q * 0.98); return [-0.05, y, v ? Math.min(low, high) : high]; }), joint);
  kit.many("Capilar", blob([0.04, 0.46, 0.46], 0.04, 2, 16, 10), kit.matter("#e87a70", { soft: 0.6, gloss: 0.4 }), tops);
  kit.many("Hemácia", redCell(0.36, 14, 5).rotateZ(Math.PI / 2), kit.matter("#ffffff", { soft: 0.5, gloss: 0.35 }), reds);
  // Tipo II: a célula gordinha, quase um cubo, entre dois capilares. Faz o surfactante, o "sabão" que impede o alvéolo de grudar.
  const t2: P2 = [1.72, wave(1.72) + 0.16], lamel: Part[] = [];
  const side2 = (a: number) => 1 / ((Math.abs(Math.cos(a)) / 0.92) ** 2.7 + (Math.abs(Math.sin(a)) / 0.68) ** 2.7) ** (1 / 2.7), round2 = (x: number) => (1 - Math.min(1, Math.max(0, (-x - 0.55) / 1.15)) ** 2.6) ** (1 / 2.6);
  kit.add("Pneumócito tipo II", loft([0.02, 0.24, 0.42, 0.55, 0.66, 0.76, 0.85, 0.92, 0.97, 1].map((q) => { const x = q < 0.4 ? mix(-1.69, -1.45, q / 0.4) : mix(-1.45, 0, (q - 0.4) / 0.6); return Array.from({ length: 56 }, (_, k): P3 => { const a = (k / 56) * Math.PI * 2, w = side2(a) * round2(x) * (q > 0.96 ? 1 - (q - 0.96) * 1.2 : 1); return [x, t2[0] + Math.cos(a) * w, t2[1] + Math.sin(a) * w]; }); })), kit.matter("#d7a56c", wet));
  // Dedinhos curtos no lado que olha para o ar.
  kit.many("Microvilosidade", new T.SphereGeometry(1, 10, 8), kit.matter("#e8c08c", { soft: 0.6 }), Array.from({ length: 90 }, (): Item => { const x = kit.between(-1.35, -0.05), a = kit.between(0.75, Math.PI - 0.75), w = side2(a) * round2(x); return { p: [x, t2[0] + Math.cos(a) * w, t2[1] + Math.sin(a) * w + 0.03], x: [0, Math.cos(a) * 0.5, Math.sin(a)], s: [0.1, 0.026, 0.026] }; }));
  nuclei(kit, [{ p: [0.12, t2[0] - 0.32, t2[1] - 0.14], s: 0.32 }, { p: [0.02, -1.75, wave(-1.75) - 0.56 + 0.46], x: [0, 1, 0], s: [0.32, 0.08, 0.08] }, { p: [0.02, 1.75, wave(1.75) - 0.56 - 0.46], x: [0, 1, 0], s: [0.32, 0.08, 0.08] }]);
  for (const [y, z, r] of [[0.3, 0.2, 0.17], [0.5, -0.2, 0.15], [0.02, 0.38, 0.13]]) for (let k = 0; k < 4; k++) lamel.push({ g: tube(round([t2[0] + y, t2[1] + z], r * (1 - k * 0.24), 30, 0.05, k).map((p): P3 => [0.15, ...p]), 0.012, 8, { closed: true }) });
  // Um pacote encostou na borda de cima e abriu: as folhas saem dele e viram película.
  for (let k = 0; k < 4; k++) { const w = 0.17 * (1 - k * 0.22), z0 = t2[1] + 0.5; lamel.push({ g: tube(curve([[0.15, t2[0] - 0.36 - w - 0.14, z0 + 0.36 - k * 0.012], [0.15, t2[0] - 0.36 - w * 0.95, z0 + 0.2], [0.15, t2[0] - 0.36 - w * 0.8, z0 - w * 0.5], [0.15, t2[0] - 0.36, z0 - w], [0.15, t2[0] - 0.36 + w * 0.8, z0 - w * 0.5], [0.15, t2[0] - 0.36 + w * 0.95, z0 + 0.2], [0.15, t2[0] - 0.36 + w + 0.14, z0 + 0.36 - k * 0.012]], 36), 0.012, 8) }); }
  kit.joined("Corpo lamelar", lamel, kit.matter("#fff0c4", { soft: 0.7 }));
  const soap = kit.matter("#cfeaf2", { alpha: 0.2, soft: 1, gloss: 1, rough: 0.1 }), wetTop = (x: number, y: number) => { const d = Math.abs(y - t2[0]) / 1.12, over = d < 1 ? wave(y) - 0.26 + 1.2 * (1 - d ** 5) ** 0.4 * smooth((x + 1.9) / 0.4) : -9; return Math.max(mid(x, y) + half(x, y) + 0.075 + lump(x, y, -1.75), over); }, wetLow = (x: number, y: number) => mid(x, y) - half(x, y) - 0.075 - lump(x, y, 1.75);
  for (const [x0, x1, nu, nv] of [[-3.2, 0.005, 8, 240], [X0, -3.2, 56, 112]] as const) kit.add("Surfactante", surface(nu, nv, (u, v) => { const x = mix(x0, x1, u), y = mix(W, -W, v); return [x, y, wetTop(x, y)]; }), soap).renderOrder = 4;
  // O outro lado da parede também é alvéolo e também é forrado.
  kit.add("Surfactante", surface(8, 240, (u, v) => { const x = mix(-3.2, 0.005, u), y = mix(-W, W, v); return [x, y, wetLow(x, y)]; }), soap).renderOrder = 4;
  // No corte a película aparece como uma linha fina, dos dois lados.
  const rimmed = kit.matter("#9fd6e8", { soft: 1, both: true });
  kit.add("Surfactante", surface(420, 1, (u, v) => { const y = mix(-W, W, u); return [0.006, y, wetTop(0, y) - 0.05 * v]; }), rimmed);
  kit.add("Surfactante", surface(420, 1, (u, v) => { const y = mix(-W, W, u); return [0.006, y, wetLow(0, y) + 0.05 * v]; }), rimmed);
  // O surfactante sai do pacote aberto e se espalha pela película, para os dois lados.
  const drift = kit.many("Surfactante", new T.SphereGeometry(0.042, 12, 9), kit.matter("#d9f3fb", { glow: 0.25, soft: 1 }), Array.from({ length: 26 }, () => ({ p: [0, 0, 0] as P3 }))), go = new T.Matrix4();
  kit.ticks.push((t) => { for (let i = 0; i < 26; i++) { const f = (t * 0.05 + i / 26) % 1, w = i % 2 ? 1 : -1, y = t2[0] - 0.36 + w * 2.3 * Math.max(0, f - 0.16), s = Math.min(1, f * 12, (1 - f) * 6); drift.setMatrixAt(i, go.makeScale(s, s, s).setPosition(0.05 - 0.5 * ((i * 0.37) % 1) * smooth((f - 0.16) / 0.2), y, f < 0.16 ? mix(t2[1] + 0.42, wetTop(0, y), f / 0.16) : wetTop(0, y))); } drift.instanceMatrix.needsUpdate = true; });
  // Macrófago: a faxina do alvéolo.
  kit.joined("Macrófago", [{ g: blob([0.8, 1.0, 0.72], 0.16, 5, 44, 30).translate(-2.2, -4.9, wave(-4.9) + 0.6) }, ...[-1.2, 1.25, 0.6].map((d, i) => ({ g: tube(curve([[-2.2, -4.9, wave(-4.9) + 0.5], [-1.9, -4.9 + d * 0.8, wave(-4.9) + 0.32], [-1.7 + i * 0.2, -4.9 + d * 1.6, wave(-4.9 + d * 1.6) + 0.05]], 24), (k: number) => 0.28 * (1 - 0.7 * k), 14) }))], kit.matter("#d5c0e8", { soft: 0.7, grain: 2.4, bump: 0.25 }));
  // Oxigênio desce para o sangue e gás carbônico sobe.
  const gas = (name: string, color: string, down: boolean, count: number) => { const list = Array.from({ length: count }, (_, i) => ({ y: kit.between(-9, 9), x: kit.between(-6, 0.6), f: i / count, w: rnd() * 6 })), m = kit.many(name, new T.SphereGeometry(0.05, 9, 7), kit.matter(color, { glow: 0.5, soft: 0.8 }), list.map(() => ({ p: [0, 0, 0] as P3 }))), mat = new T.Matrix4(); kit.ticks.push((t) => { list.forEach((q, i) => { const f = (t * 0.08 + q.f) % 1, k = down ? 1 - f : f, l = lane(q.y), low = smooth(1 - k / 0.35); m.setMatrixAt(i, mat.makeTranslation(q.x + 0.2 * Math.sin(t + q.w), mix(q.y + 0.4 * Math.sin(t * 0.7 + q.w), l.y + (q.y - l.y) * 0.1, low), mix(-0.6, 5.2, k) + wave(q.y) + bow(q.x))); }); m.instanceMatrix.needsUpdate = true; }); return m; };
  const o2 = gas("Oxigênio (O₂)", "#ff6a5c", true, 90), co = gas("Gás carbônico (CO₂)", "#8fb7d8", false, 60);
  // Primeiro os nomes que o cartão cita: na tela estreita não cabem todos.
  kit.mark("Pneumócito tipo II", 0.1, t2[0] - 0.72, t2[1] - 0.15);
  kit.follow("Oxigênio (O₂)", o2, 0, 1.2, 1.6); kit.follow("Gás carbônico (CO₂)", co, 0, -1.4, 1.4);
  kit.mark("Pneumócito tipo I", 0.02, -1.75, wave(-1.75) + 0.12); kit.mark("Capilar", 0.03, 0.38, -0.86); kit.mark("Corpo lamelar", 0.17, t2[0] + 0.3, t2[1] + 0.2); kit.mark("Macrófago", -1.6, -4.9, wave(-4.9) + 0.85); kit.mark("Surfactante", 0.01, 3.05, wetTop(0, 3.05));
  kit.mark("Alvéolo", ...((p) => [p[0], p[1], p[2] + cz] as P3)(hull(0.75, -1.75, 0.6)));
  return kit;
}

/** Gordura: cada célula é quase só uma gota. */
export function adipocito() {
  const kit = start(521, "#8d6424"), rnd = kit.rnd, R = 4.6, balls: Part[] = [], cores: Item[] = [];
  const seats: P3[] = [[-0.2, 0, -R], [-3.4, 8.7, -3.2], [-2.8, -8.9, -4.6], [-4.6, 4.2, 4.1], [-4.8, -4.6, 4.4], [-4, 4.6, -12.2], [-3.6, -4.8, -12.6], [-9.5, 0.4, -0.4], [-10, 9.4, 4.6], [-10, -9.6, 3.6], [-5, 13.2, 5.4], [-5, -13.6, 4.9], [-11, 4.6, -7.6], [-11, -4.4, -8], [-4.6, -13.6, -13.4], [-4.4, 13.4, -12.8], [-5.4, -17.6, -4.4], [-4.8, 17.6, -3.8], [-11, 0.2, -16]];
  seats.forEach((c, i) => { if (i) balls.push({ g: blob([R * 0.98, R * (0.98 + rnd() * 0.06), R], 0.035, i, 34, 24).translate(...c), c: vary("#ffffff", 0.08, rnd) }); if (i && i < 7) cores.push({ p: [c[0] + R * 0.51, c[1] + (i % 2 ? -1 : 1) * R * 0.556, c[2] + R * 0.575], x: [0, 1, i % 2 ? 0.8 : -0.8], s: [0.6, 0.22, 0.24] }); });
  kit.joined("Célula de gordura", balls, kit.matter("#f3c75c", { soft: 0.75, gloss: 0.55, rough: 0.26, grain: 0.6, tone: 0.05, bump: 0.05 }));
  // A da frente está cortada: a capa de citoplasma é uma casca fina em volta da gota.
  const [x, cy, cz] = [0, 0, -R], shell = (r: number) => surface(26, 26, (u, v) => { const a = u * Math.PI, b = Math.PI * (0.5 + v); return [x + Math.sin(a) * Math.cos(b) * r, cy + Math.sin(a) * Math.sin(b) * r, cz + Math.cos(a) * r]; }), disc = (r: number, d: number, dome = 0) => surface(8, 60, (u, v) => { const a = v * Math.PI * 2; return [d + dome * (1 - u * u), cy + Math.cos(a) * r * u, cz + Math.sin(a) * r * u]; });
  kit.add("Citoplasma", shell(R), kit.matter("#eebf6a", { both: true, soft: 0.7, gloss: 0.5 }));
  kit.add("Citoplasma", disc(R, 0), kit.matter("#e79f8c", { both: true, grain: 3, tone: 0.1, soft: 0.5 }));
  kit.add("Gota de gordura", disc(R - 0.17, 0.012, 0.18), kit.matter("#fbdc7c", { both: true, soft: 0.85, gloss: 0.9, rough: 0.14, grain: 0.4, tone: 0.05, bump: 0.03 }));
  const a0 = 2.5, nuc: Item = { p: [0.07, cy + Math.cos(a0) * (R - 0.27), cz + Math.sin(a0) * (R - 0.27)], x: [0, -Math.sin(a0), Math.cos(a0)], s: [0.8, 0.17, 0.17] };
  // O núcleo fica achatado, sempre por dentro da membrana: ali a faixa de citoplasma engrossa para o lado da gota.
  const pad = [...Array.from({ length: 21 }, (_, i): P2 => { const a = a0 + mix(-0.36, 0.36, i / 20); return [cy + Math.cos(a) * R * 0.999, cz + Math.sin(a) * R * 0.999]; }), ...Array.from({ length: 21 }, (_, i): P2 => { const f = i / 10 - 1, a = a0 - 0.36 * f, r = R - 0.15 - 0.42 * Math.cos((f * Math.PI) / 2) ** 2; return [cy + Math.cos(a) * r, cz + Math.sin(a) * r]; })];
  kit.add("Citoplasma", sheet(pad, 0.055), kit.matter("#e79f8c", { both: true, soft: 0.5 }));
  nuclei(kit, [nuc, ...cores]);
  mitos(kit, Array.from({ length: 40 }, (_, i): Item => { const a = (i / 40) * 6.283 + rnd() * 0.1; return { p: [0.02, cy + Math.cos(a) * (R - 0.085), cz + Math.sin(a) * (R - 0.085)], x: [0, -Math.sin(a), Math.cos(a)], s: 0.045 }; }).filter((i) => Math.hypot(i.p[1], i.p[2]) > 0.25));
  vesselLane(kit, [[0.2, -15, 1.4], [0.1, -7.6, 1.0], [0.0, -4.7, 0.2], [-0.4, -4.9, -4], [-0.6, -4.6, -8.2], [-0.8, -1, -10.4], [-0.6, 6, -9.6], [-0.4, 14, -10]], 0.5, { count: 60 });
  wool(kit, "Colágeno", 60, () => { const a = rnd() * 6.283; return [Math.cos(a) * (R + 0.6), cz + Math.sin(a) * (R + 0.6)]; }, { long: 0.85, thin: 0.05, color: "#f6e3cd", swirl: 6, x: -0.2 });
  kit.mark("Gota de gordura", 0.2, 0.6, cz + 1.6); kit.mark("Citoplasma", 0.02, 1.1, cz + Math.sqrt((R - 0.08) ** 2 - 1.21)); kit.mark("Núcleo da célula", 0.3, nuc.p[1], nuc.p[2]); kit.mark("Capilar", 0.5, -4.85, -2.4);
  // Atrás destas há sempre outras células de gordura.
  kit.add("Célula de gordura", slab((u, v, q) => [mix(-20, -12.5, u), mix(-34, 30, v), mix(-15.6, 24, q)]), kit.matter("#dcae49", { pebble: [9, 1, 0.55], soft: 0.6, gloss: 0.4, rough: 0.35, grain: 0.6, tone: 0.06 }));
  beyond(kit, -15.6, { span: 13 });
  return kit;
}

/** Estômago: uma glândula aberta, com as células que fazem ácido, enzima e muco. */
export function gastrica() {
  const kit = start(523, "#7d4c50"), rnd = kit.rnd, mucus: Part[] = [], acid: Part[] = [], chief: Part[] = [], cores: Item[] = [], power: Item[] = [], grains: Item[] = [], beads: Item[] = [], ways: Part[] = [], backs: Item[] = [], lum = -1.75;
  // Cada glândula é um tubo em pé; a luz fica no meio, as células dos dois lados.
  for (let n = -2; n <= 2; n++) {
    const c = lum + n * 6.1;
    for (const s of [-1, 1]) for (let i = -6; i <= 6; i++) {
      const z = i * 1.72 + (s < 0 ? 0.8 : 0), home = n === 0 && s === 1 && i === 0, k = home ? 1 : z > 6 ? 0 : z < -4.5 ? 2 : rnd() < 0.55 ? 1 : 2, h = 0.82, len = k === 1 ? 2.25 : 1.95, y0 = c + s * 0.24, x = home ? 0 : kit.between(-0.2, 0.04), zc = home ? 0 : z;
      const g = slab((u, v, q) => { const a = v * 2 - 1, b = q, fat = k === 1 ? 0.78 + 0.22 * Math.sin(Math.min(1, b * 1.25) * Math.PI * 0.62) : 1; return [x + mix(-1.3, 0, u), y0 + s * b * (len + 0.14 * (1 - a * a)), zc + a * h * fat]; }, 1, 9, 9);
      (k === 0 ? mucus : k === 1 ? acid : chief).push({ g, c: vary("#ffffff", 0.12, rnd) });
      const mid = y0 + s * len * (k === 1 ? 0.62 : 0.74);
      cores.push({ p: [x + 0.03, mid, zc + (home ? -0.12 : 0)], s: k === 0 ? [0.2, 0.17, 0.4] : 0.33, c: vary("#ffffff", 0.18, rnd) });
      if (k === 1) {
        for (let q = 0; q < 46; q++) { const b = 0.12 + rnd() * 0.84, a = rnd() * 1.6 - 0.8; if (Math.hypot(b - 0.62, a * 0.42) > 0.2 && (!home || Math.abs(a) > 0.24)) power.push({ p: [x + 0.02, y0 + s * b * len, zc + a * h * 0.9], x: [0, rnd() - 0.5, rnd() - 0.5], s: 0.08 }); }
        // Canalículos: túneis dentro da célula que levam o ácido até a luz.
        const run = (pts: P2[], r: number) => ways.push({ g: tube(curve(pts.map(([b, a]): P3 => [x + 0.016, y0 + s * b * len, zc + a * h]), home ? 18 : 11), r, home ? 8 : 5, home ? {} : { cap: 0 }) });
        run([[-0.02, 0], [0.18, 0.05], [0.34, 0.2], [0.42, 0.55], [0.62, 0.78], [0.86, 0.62]], 0.085); run([[0.26, 0.08], [0.36, -0.2], [0.46, -0.62], [0.72, -0.8], [0.9, -0.5]], 0.075); run([[0.12, 0.02], [0.22, -0.32], [0.2, -0.62]], 0.055);
      } else if (k === 2) for (let q = 0; q < 34; q++) grains.push({ p: [x + 0.02, y0 + s * (0.08 + rnd() * 0.52) * len, zc + (rnd() * 1.6 - 0.8) * h], s: 0.085 + rnd() * 0.035 });
      else for (let q = 0; q < 26; q++) beads.push({ p: [x + 0.02, y0 + s * (0.05 + rnd() * 0.55) * len, zc + (rnd() * 1.6 - 0.8) * h], s: 0.1 });
    }
    for (let i = -8; i <= 8; i++) backs.push({ p: [-1.9, c + (i % 2 ? 0.5 : -0.5), i * 1.25], s: [0.9, 1.5, 0.8], c: vary("#ffffff", 0.14, rnd) });
  }
  kit.joined("Célula mucosa do colo", mucus, kit.matter("#d5dcee", wet));
  kit.joined("Célula parietal", acid, kit.matter("#e98d7c", wet));
  kit.joined("Célula principal do estômago", chief, kit.matter("#a99bd6", wet));
  nuclei(kit, cores);
  mitos(kit, power);
  dots(kit, "Grão de enzima", grains, "#6d8fe0");
  dots(kit, "Muco", beads, "#eef6fb");
  kit.joined("Canal do ácido", ways, kit.matter("#7b2b3a", { soft: 0.35, gloss: 0.4 }));
  kit.many("Célula parietal", new T.SphereGeometry(1, 14, 10), kit.matter("#c27a80", { soft: 0.5, grain: 2 }), backs);
  kit.add("Lâmina própria", slab((u, v, q) => [mix(-6, -1.25, u), mix(-15, 15, v), mix(-10.6, 11, q)]), kit.matter("#eebfae", { grain: 1.6, tone: 0.14, bump: 0.3, soft: 0.5, lines: ["z", 0.4, 0.2] }));
  // O ácido sobe pela luz da glândula até o estômago.
  kit.stream("Ácido clorídrico", new T.SphereGeometry(0.055, 8, 6), kit.matter("#e8ff8a", { glow: 0.5, soft: 0.8 }), [[0.0, lum, -11], [0.02, lum, 0], [0.0, lum, 11]], 90, 0.05, { spread: 0.13 });
  kit.stream("Ácido clorídrico", new T.SphereGeometry(0.04, 8, 6), kit.matter("#e8ff8a", { glow: 0.5, soft: 0.8 }), curve([[0.09, 0.28, 0.1], [0.1, -0.2, 0.25], [0.1, -0.7, 0.16], [0.1, -1.1, 0.04], [0.08, -1.6, 0.3], [0.04, lum, 1.6]] as P3[], 30), 16, 0.09, { spread: 0.03 });
  vesselLane(kit, [[-0.7, 1.35, -14], [-0.6, 1.2, -4], [-0.6, 1.3, 1], [-0.65, 1.2, 6], [-0.7, 1.4, 14]], 0.4, { count: 34 });
  // Um nome por célula, espalhados: juntos na célula do meio, eles se cruzavam e um tapava o outro.
  const nearest = (list: Item[], y: number, z: number) => list.reduce((a, b) => (Math.hypot(b.p[1] - y, b.p[2] - z) < Math.hypot(a.p[1] - y, a.p[2] - z) ? b : a));
  /** Distância até o canal do ácido mais perto: o nome da mitocôndria não pode cair em cima dele. */
  const spots = ways.flatMap(({ g }) => { const p = g.attributes.position; return Array.from({ length: p.count }, (_, i): P2 => [p.getY(i), p.getZ(i)]); }), clear = (p: P3) => spots.reduce((d, s) => Math.min(d, Math.hypot(s[0] - p[1], s[1] - p[2])), 9);
  const grain = nearest(grains, -0.9, -4.4), chiefAt = nearest(grains, -2.4, -3.6), mito = nearest(power.filter((m) => m.p[1] > 2.6 && clear(m.p) > 0.24), 3.2, 1.9);
  kit.mark("Célula parietal", 0.02, 0.6, 2.2); kit.mark("Canal do ácido", 0.1, 0, 0.64); kit.mark("Ácido clorídrico", 0.05, lum, 2.2); kit.mark("Luz da glândula", 0, lum, -1.6);
  kit.mark("Célula principal do estômago", 0.02, -3.5, chiefAt.p[2]); kit.mark("Grão de enzima", 0.1, grain.p[1], grain.p[2]);
  kit.mark("Mitocôndria", 0.06, mito.p[1], mito.p[2]); kit.mark("Capilar", -0.2, 1.25, -1.4);
  kit.back = "#7d5f78";
  beyond(kit, -10.6, { span: 11 });
  return kit;
}

/** Tendão, fáscia e valvas: a célula que fabrica colágeno, espremida entre as cordas que ela fez. Unidade: 10 µm. */
export function tenocito(kind: "tendao" | "folha" = "tendao", cell = kind === "folha" ? "Fibroblasto" : "Tenócito") {
  const kit = start(541 + kind.length, "#5a4a3a"), rnd = kit.rnd, k = 0.1, crossed = kind === "folha", pitch = crossed ? 1.9 : 1.5, wave = (x: number) => (crossed ? 0.14 * (Math.cos(x * 0.42) - 1) : crimp(x / k) * k);
  kit.haze = 26;
  const pale = "#efe5d1", silk = { grain: 4, tone: 0.06, bump: 0.2, rough: 0.46, soft: 0.5, gloss: 0.2 }, white = (dark = 1) => vary("#ffffff", 0.1, rnd).multiplyScalar(dark);
  // Cada corda é um maço de cordões finos, lado a lado. O cordão da frente da corda do meio é o da próxima parada.
  const thin = 0.155, bent = (v: number) => Math.sign(v) * Math.abs(v) ** 0.77, front = [0, 0.485, -0.485, 1.23, -1.23, 1.95, -1.95], round = Array.from({ length: 11 }, (_, i) => (i * Math.PI * 2) / 11);
  const rope = (at: (x: number) => P2, turns: number[], xs: number[], dark = 1): Thread[] => [
    ...turns.map((a): Thread => ({ at: (x) => { const [y, z] = at(x); return [y + 0.565 * bent(Math.sin(a)), z + wave(x) + 0.445 * bent(Math.cos(a))]; }, r: thin, xs, sides: 7, c: white(dark * (0.95 + 0.08 * rnd())) })),
    { at: (x) => { const [y, z] = at(x); return [y, z + wave(x) - 0.04]; }, r: 0.48, xs, sides: 12, c: new T.Color(0.42, 0.37, 0.32) },
  ];
  const strands: Thread[] = [], plain = kit.matter(pale, { ...silk, lines: ["x", thin * 2, 0.34] }), rows = crossed ? [-2, -1, 0, 1, 2] : [-1, 0, 1];
  /** Altura da camada do meio: o lombo das cordas e o vão entre elas. */
  const bed = (x: number, y: number) => { const d = Math.abs(y - Math.round(y / pitch) * pitch) / 0.72, top = d < 1 ? -0.6 + 0.6 * (1 - d ** 2.6) ** (1 / 2.6) : -0.6; return wave(x) + Math.log(Math.exp(12 * top) + Math.exp(12 * -0.3)) / 12; };
  if (crossed) {
    // Na fáscia e nas valvas, as camadas de cordas se cruzam. Todas seguem para fora da tela.
    const layer = (turn: number, z: number, at: number[], dark: number) => { const m = kit.add("Feixe de colágeno", threads(at.map((y): Thread => ({ at: (x) => [y + 0.16 * Math.sin(x * 0.3 + y * 2), 0.1 * Math.sin(x * 0.42 + y)], r: 0.7, xs: grid(-26, 26, 34), sides: 14, arc: [-2, 2], c: white(dark) }))), plain); m.rotation.z = turn; m.position.z = z; };
    const step = (n: number, s: number) => Array.from({ length: n * 2 + 1 }, (_, i) => (i - n) * s);
    layer(0, -0.68, step(8, pitch).filter((y) => Math.abs(y) > 4), 1);
    layer(1.38, -2.05, step(14, 1.55), 0.8);
    layer(-0.6, -3.4, step(14, 1.5), 0.6);
    layer(1.02, 0.78, [8.6, 10.2, 11.8, 13.4, 15, -10.6, -12.2, -13.8, -15.4], 1);
    for (const i of rows) strands.push(...rope(() => [i * pitch, -0.6], front, grid(-26, 26, 56)));
  } else {
    const list = cables(0, 2, 3), own = list.find((w) => !w.row && !w.side)!, R = own.r * k, zc = own.z * k, thick = 0.12, lid = new T.Group(), hatch: Hatch = { mid: 1.8, half: 5.4, wide: 0.78, soft: 0.34 };
    kit.root.add(lid);
    // A fibra inteira, comprida, com a capa fina aberta de um lado.
    const coat = { grain: 2, tone: 0.06, bump: 0.18, rough: 0.6, soft: 0.5, both: true, lines: ["x", 0.36, 0.17] as ["x", number, number] }, cream = "#f0eadf";
    const { wall, lip, plug } = sleeve((x, a, out) => { const q = R + out + 0.05 * Math.sin(a * 3 + x * 0.5) + 0.03 * Math.sin(a * 7 - x * 0.3); return [x, Math.sin(a) * q, zc + Math.cos(a) * q + wave(x)]; }, -30, 30, hatch, thick, { around: 60, along: 66, ends: 30, lip: 0.06 });
    kit.joined("Capa do feixe", [...wall.map((g) => ({ g })), { g: lip, c: "#fffaf0" }], kit.matter(cream, coat));
    kit.add("Capa do feixe", plug, kit.matter(cream, coat), lid);
    opening(kit, lid, hatch.mid + hatch.half + 0.1, hatch.mid - hatch.half - 0.6);
    // Por dentro, as cordas correm de ponta a ponta. As de cima se afastam na janela, como uma cortina, e mostram as do meio.
    const xs = grid(-5.8, 9.4, 40), part = (x: number) => smooth((x + 4.7) / 3.3) * smooth((8.3 - x) / 3.3);
    for (const i of rows) strands.push(...rope(() => [i * pitch, -0.6], front, xs));
    for (const s of [-1, 1]) for (const [y0, y1, dip] of [[0.76, 2.66, 0], [2.26, 3.5, 0.1]]) strands.push(...rope((x) => { const y = mix(y0, y1, part(x)); return [s * y, zc - dip + Math.sqrt(Math.max(0, (R - 0.86) ** 2 - y * y))]; }, round, xs, 0.98));
    kit.add("Feixe de colágeno", threads([-2.25, -0.75, 0.75, 2.25].map((y): Thread => ({ at: (x) => [y, -1.95 + wave(x)], r: 0.7, xs, sides: 12, c: white(0.55) }))), plain);
    // Fibras vizinhas, compridas como esta. Nos vãos entre elas passam um capilar e filas de células.
    kit.add("Fibra de colágeno", threads(list.filter((w) => w.row || w.side).map((w): Thread => ({ at: (x) => [w.y * k, w.z * k + wave(x)], r: (x) => w.r * k + 0.05 * Math.sin(x * 0.5 + w.side), xs: grid(-30, 30, 46), sides: w.row ? 12 : 22, arc: [-1.9, 1.9], c: white(w.row ? 0.6 : 1) }))), kit.matter(cream, coat));
    const vein = Array.from({ length: 90 }, (_, i): P3 => { const x = mix(-30, 30, i / 89); return [x, 5 + 0.5 * Math.sin(x * 0.09), -0.4 + 0.5 * Math.sin(x * 0.07)]; });
    vesselLane(kit, vein, 0.42, { count: 26, speed: 0.014 });
    kit.joined("Capa do feixe", strays(kit, 100, () => { const x = kit.between(-15, 17), y = kit.between(-9, 9); return Math.abs(y) < 3.7 && x > -4.4 && x < 8 ? null : [x, y]; }, (x, y) => { const q = y - Math.round(y / 10) * 10; return zc + wave(x) + Math.sqrt(Math.max(0, R * R - q * q)); }, { long: 5, thin: 0.026, turn: 0.55, steps: 11 }), kit.matter("#dfc9b2", { soft: 0.5, rough: 0.7 }));
    kit.mark("Capa do feixe", -4.9, 1.7, zc + wave(-4.9) + Math.sqrt(R * R - 1.7 * 1.7)); kit.mark("Capilar", vein[49][0], vein[49][1] - 0.2, vein[49][2] + 0.38);
  }
  kit.add("Feixe de colágeno", threads(strands), kit.matter(pale, { ...silk, lines: ["x", 0.05, 0.16] }));
  // As células ficam em fila nos vãos, achatadas, com pontas compridas e abas finas que sobem nas cordas.
  const cells: Part[] = [], cores: Item[] = [], body = (x0: number, y0: number, half: number, base: (x: number, y: number) => number, flaps: P3[], [nu, nv] = [54, 14]) => {
    cells.push({ g: surface(nu, nv, (u, v) => { const q = u * 2 - 1, s = v * 2 - 1, w = 0.03 + (crossed ? 0.5 : 0.4) * (1 - Math.abs(q) ** 1.5) + flaps.reduce((m, [at, side, size]) => m + (side * s > 0 ? size * Math.exp(-(((q - at) / 0.085) ** 2)) : 0), 0), x = x0 + q * half, y = y0 + s * w; return [x, y, base(x, y) + 0.05 * (1 - s ** 4) + 0.08 * Math.exp(-((q / 0.4) ** 2) - (s / 0.55) ** 2) - 0.02 * s ** 8]; }), c: vary("#ffffff", 0.1, rnd) });
    cores.push({ p: [x0, y0, base(x0, y0) + 0.11], x: [1, 0, base(x0 + 0.5, y0) - base(x0 - 0.5, y0)], s: [0.78, 0.19, 0.1] });
  };
  const spots: P3[] = crossed ? [[1.9, 0.95, 2.2], [-3.4, 0.95, 2.0], [-1.0, -0.95, 1.9], [4.7, -0.95, 2.1], [3.6, 2.85, 2.2], [-1.7, 2.85, 2.0], [1.3, -2.85, 2.2], [6.6, -2.85, 2.0], [-4.2, -2.85, 2.0]] : [[-2.9, 0.75, 2.0], [1.75, 0.75, 2.1], [6.2, 0.75, 2.0], [-1.15, -0.75, 1.9], [3.35, -0.75, 2.1], [7.6, -0.75, 2.0]];
  spots.forEach(([x, y, half], i) => body(x, y, half, bed, [0, 1, 2, 3].map((n): P3 => { const at = (n < 2 ? -1 : 1) * (0.18 + 0.4 * toss(i, n, 41)), near = Math.abs(x + at * half) < 1.3, side = n % 2 ? 1 : -1; return [at, side, near && side * y < 0 ? 0 : 0.2 + 0.3 * toss(i, n, 42)]; })));
  if (!crossed) for (const [x, y] of tenders()) if (Math.abs(x) < 260 && Math.abs(y) < 60) body(x * k, y * k, 1.9, (a) => -1.08 + wave(a), [], [20, 6]);
  kit.joined(cell, cells, kit.matter("#c98fae", { soft: 0.55, grain: 5, tone: 0.18, bump: 0.28, both: true, rough: 0.5, lines: ["x", 0.07, 0.16] }));
  nuclei(kit, cores);
  const at = (i: number, x: number): P3 => [spots[i][0] + x, spots[i][1], bed(spots[i][0] + x, spots[i][1]) + 0.12], [a, b] = crossed ? [at(0, 1), at(3, 0)] : [at(1, 0.95), at(4, 0)];
  kit.mark("Feixe de colágeno", 0.3, -pitch, bed(0.3, -pitch)); kit.mark(cell, ...a); kit.mark("Núcleo da célula", ...b);
  return kit;
}
