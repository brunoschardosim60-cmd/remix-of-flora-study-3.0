import * as T from "three";
import { button, dome } from "./deepCells";
import { retreat, shellUp } from "./deepFibre";
import { smooth, Kit, curve, honeycomb, mix, packed, surface, tube, vary, type Item, type Look, type P2, type P3 } from "./deepKit";
import { band, layers, offset, round, sheet, vessels, type Depth } from "./deepSlice";

/** Órgãos maciços em corte: cápsula por fora (+Z) e o miolo de cada um. Unidade: 1 mm. */
export type Solid = "figado" | "pancreas" | "salivar" | "lacrimal" | "tireoide" | "paratireoide" | "suprarrenal" | "hipofise" | "neuroHipofise" | "pineal" | "baco" | "timo" | "testiculo" | "epididimo" | "prostata" | "seminal" | "rim" | "pulmao" | "eretil" | "omento" | "gordura";
const looks: Record<Solid, Flesh> = {
  figado: { cap: 0.09, shell: "Cápsula", skin: "#a4503f", flesh: "#a3523f", look: { grain: 5, tone: 0.14, bump: 0.2, pebble: [0.03, 0.5, 0.25] } },
  pancreas: { cap: 0.06, shell: "Tecido conjuntivo", skin: "#ecc692", flesh: "#e6b98b", look: { grain: 5, tone: 0.1, pebble: [0.05, 0.9, 0.35] } },
  salivar: { cap: 0.12, shell: "Cápsula", skin: "#ecc3a0", flesh: "#dba6a4", look: { grain: 5, tone: 0.1, pebble: [0.05, 0.9, 0.35] } },
  lacrimal: { cap: 0.08, shell: "Cápsula", skin: "#edc7b2", flesh: "#dda3a0", look: { grain: 5, tone: 0.1, pebble: [0.055, 0.9, 0.35] } },
  tireoide: { cap: 0.12, shell: "Cápsula", skin: "#b9574f", flesh: "#d08a80", look: { grain: 5, tone: 0.12, bump: 0.2 } },
  paratireoide: { cap: 0.06, shell: "Cápsula", skin: "#cf9358", flesh: "#d2989c", look: { grain: 7, tone: 0.1, pebble: [0.02, 0.8, 0.3] } },
  suprarrenal: { cap: 0.09, shell: "Cápsula", skin: "#e3b563", flesh: "#eac07a", look: { grain: 6, tone: 0.1, lines: ["z", 0.035, 0.3] } },
  hipofise: { cap: 0.08, shell: "Cápsula", skin: "#cf8a86", flesh: "#d9969a", look: { grain: 7, tone: 0.14, pebble: [0.028, 0.85, 0.3] } },
  neuroHipofise: { cap: 0.08, shell: "Cápsula", skin: "#dcae9c", flesh: "#e6c2b4", look: { grain: 5, tone: 0.12, lines: ["z", 0.03, 0.35] } },
  pineal: { cap: 0.07, shell: "Pia-máter", skin: "#c79a92", flesh: "#cfa3a6", look: { grain: 6, tone: 0.14, pebble: [0.024, 0.8, 0.3] } },
  baco: { cap: 0.13, shell: "Cápsula do baço", skin: "#8d3b46", flesh: "#8a2c3c", look: { grain: 8, tone: 0.16, bump: 0.2, pebble: [0.0078, 0.8, 0.4] } },
  timo: { cap: 0.06, shell: "Cápsula", skin: "#e7bfa6", flesh: "#8f6fb0", look: { grain: 8, tone: 0.12, pebble: [0.016, 0.8, 0.3] } },
  testiculo: { cap: 0.55, shell: "Túnica albugínea", skin: "#efe2d6", flesh: "#e8b9a6", look: { grain: 4, tone: 0.12, bump: 0.2 } },
  epididimo: { cap: 0.12, shell: "Cápsula", skin: "#ecccb8", flesh: "#eac4b2", look: { grain: 4, tone: 0.12, bump: 0.2, lines: ["y", 0.05, 0.2] } },
  prostata: { cap: 0.25, shell: "Cápsula", skin: "#dba394", flesh: "#c98278", look: { grain: 5, tone: 0.12, bump: 0.2, lines: ["y", 0.05, 0.35] } },
  seminal: { cap: 0.2, shell: "Adventícia", skin: "#ecc6b2", flesh: "#c98278", look: { grain: 5, tone: 0.12, bump: 0.2, lines: ["y", 0.05, 0.35] } },
  rim: { cap: 0.13, shell: "Cápsula do rim", skin: "#a8503f", flesh: "#c37463", look: { grain: 6, tone: 0.12, pebble: [0.05, 0.9, 0.35] } },
  pulmao: { cap: 0.05, shell: "Pleura", skin: "#eaa79c", flesh: "#d9938b", look: { grain: 5, tone: 0.12 } },
  eretil: { cap: 0.9, shell: "Túnica albugínea", skin: "#ede0d2", flesh: "#c5786c", look: { grain: 5, tone: 0.12, bump: 0.25, lines: ["x", 0.06, 0.3] } },
  omento: { cap: 0.02, shell: "Peritônio", skin: "#f1cd72", flesh: "#efc45f", look: { grain: 3, tone: 0.1, pebble: [0.11, 0.9, 0.35], soft: 0.5, gloss: 0.25 }, coat: { pebble: [0.11, 0.6, 0.25] } },
  gordura: { cap: 0.03, shell: "Tecido conjuntivo", skin: "#f3d694", flesh: "#efc45f", look: { grain: 3, tone: 0.1, pebble: [0.11, 0.9, 0.35], soft: 0.5, gloss: 0.25 }, coat: { pebble: [0.11, 0.6, 0.25] } },
};

export type Part = { g: T.BufferGeometry; c?: T.Color | string };
/** Capa e miolo de um órgão maciço: `down` é quanto a chegada fica abaixo da superfície. */
export type Flesh = { cap: number; shell: string; skin: string; flesh: string; look: Look; back?: string; down?: number; coat?: Look };
/** Bancada dos órgãos maciços: monta a capa e entrega os ajudantes que desenham na face cortada. */
export function bench(spec: Flesh, seed: number, roof?: Depth) {
  const kit = new Kit(seed), rnd = kit.rnd, W = 9, low = -14, lid = new T.Group(), down = spec.down ?? 0.85, cap = spec.cap;
  kit.unit = 1e-3;
  kit.haze = 16;
  // O fundo é o próprio tecido, na penumbra: longe, a cena se perde nele, e não no preto.
  kit.back = new T.Color(spec.back ?? spec.flesh).multiplyScalar(spec.back ? 1 : 0.4);
  kit.root.add(lid);
  const skin: Depth = roof ?? ((x, y) => down + 0.1 * Math.sin(y * 0.7 + 0.6) + 0.05 * Math.sin(x * 0.9 + y) - (0.1 * Math.sin(0.6))), layer = layers(kit, lid, W, -13, 13, 110, 0, 0.28), wet: Look = { grain: 3, tone: 0.1, bump: 0.14, rough: 0.3, soft: 0.5, gloss: 0.5 };
  layer(spec.shell, (x, y) => skin(x, y) - cap, skin, spec.skin, { ...wet, ...(spec.coat ?? { lines: ["y", 0.06, 0.14] }) });
  const body = (name: string, color = spec.flesh, look = spec.look, only?: "tampa" | "bloco") => layer(name, () => low, (x, y) => skin(x, y) - cap, color, { rough: 0.5, soft: 0.45, ...look }, only);
  const top = (y: number) => skin(0, y) - cap, inside = (p: P2, gap = 0) => p[1] < top(p[0]) - gap, FY = 6.4, FZ = -6.6;
  const field = (step: number, jitter = 0.35, gap = 0, reachY = FY, reachZ = FZ) => honeycomb(reachY, (down - reachZ) / 2 + step, step, jitter, rnd).map(([y, z]) => [y, z + (down + reachZ) / 2] as P2).filter((p) => inside(p, gap));
  /** Põe o ponto mais próximo da chegada exatamente nela. */
  const home = (list: P2[]) => { const h = list.reduce((a, b) => (Math.hypot(...b) < Math.hypot(...a) ? b : a)); const [dy, dz] = h; for (const p of list) { p[0] -= dy; p[1] -= dz; } return h; };
  const flat = (name: string, parts: Part[], color: string, look: Look = {}) => parts.length && kit.joined(name, parts, kit.matter(color, { both: true, grain: 9, tone: 0.1, bump: 0.12, soft: 0.45, ...look }));
  const ring = (c: P2, r: number, t: number, x: number, seed: number, wob = 0.05, n = 26): Part => { const a = round(c, r, n, wob, seed); a.push(a[0]); return { g: band(a, offset([...a], 0).map((p) => [c[0] + (p[0] - c[0]) * (1 - t / r), c[1] + (p[1] - c[1]) * (1 - t / r)] as P2), x), c: vary("#ffffff", 0.12, rnd) }; };
  /** Bolinhas do corte. De longe basta a metade da frente; de perto, ou quando a peça está virada, ela é inteira: a metade pareceria cortada. */
  const dots = (name: string, items: Item[], color: string, look: Look = {}) => { const m = kit.matter(color, { soft: 0.5, ...look }), turned = items.some((i) => i.x || i.spin); kit.crowd(name, (fine) => (fine ? new T.SphereGeometry(1, 7, 5) : turned ? new T.SphereGeometry(1, 6, 3) : button()), m, items, 0.22); };
  const near = (p: P2, r: number) => Math.hypot(...p) < r;
  /** Nada passa da cápsula. */
  const low2 = (p: P2): P2 => [p[0], Math.min(p[1], top(p[0]) + 0.004)];
  /** Tecido de sustentação que entra pela cápsula e divide o órgão. */
  const septa = (cells: ReturnType<typeof packed>, name: string, color: string, width: number, x = 0.004) => flat(name, cells.map((o) => { const a = o.r.map((r, k): P2 => { const q = (k / o.r.length) * Math.PI * 2; return low2([o.at[0] + Math.cos(q) * r, o.at[1] + Math.sin(q) * r]); }); a.push(a[0]); return { g: band(a, a.map((p) => { const l = Math.hypot(p[0] - o.at[0], p[1] - o.at[1]) || 1; return low2([p[0] + ((p[0] - o.at[0]) / l) * width, p[1] + ((p[1] - o.at[1]) / l) * width]); }), x) }; }), color, { lines: ["y", 0.05, 0.2] });
  /** Fecha a cena: o nome da capa e a tampa que se abre. */
  const done = (y = -0.3) => { kit.mark(spec.shell, 0.01, y, skin(0, y) - cap * 0.5); shellUp(kit, 2.6, 8.5, 3.2); retreat(kit, lid); return kit; };
  return { kit, rnd, W, low, lid, down, cap, skin, layer, wet, body, top, inside, field, home, flat, ring, dots, near, low2, septa, done, FY, FZ };
}

export function miolo(kind: Solid = "figado") {
  const spec = looks[kind], down = { figado: 1.5, suprarrenal: 0.75, rim: 1.15, testiculo: 1.5, eretil: 1.9, pulmao: 0.95, baco: 1.2, timo: 0.62, tireoide: 0.7, omento: 0.6, gordura: 0.6 }[kind as string] ?? 0.85;
  const { kit, rnd, W, low, lid, cap, skin, layer, body, top, inside, field, home, flat, ring, dots, near, septa, done, FZ } = bench({ ...spec, down }, 401 + kind.length * 7);

  if (kind === "figado") {
    body("Fígado");
    // Lóbulos de seis lados: a veia no centro, e nas quinas a tríade de artéria, veia porta e ducto da bile.
    const step = 1.55, centers = field(step, 0.12, 0.35), plates: Part[] = [], hollows: Part[] = [], lanes: Part[] = [], seams: Part[] = [], pipes: { at: P2; r: number; vein?: boolean }[] = [], ducts: Part[] = [];
    home(centers);
    // A chegada fica na metade do caminho entre a borda e a veia central.
    for (const p of centers) { p[0] -= 0.36; p[1] += 0.05; }
    for (const c of centers) {
      if (!inside(c, 0.2)) continue;
      const R = step * 0.56, close = near(c, 2.3);
      for (let i = 0; i < 46; i++) { const a = (i / 46) * Math.PI * 2 + rnd() * 0.05, m = Math.cos(((a % (Math.PI / 3)) - Math.PI / 6)), r1 = (R * 0.866 * 0.97) / m, w = 0.026, pts = Array.from({ length: 6 }, (_, k): P2 => { const r = mix(0.1, r1, k / 5), q = a + 0.05 * Math.sin(k * 1.9 + i); return [c[0] + Math.cos(q) * r, c[1] + Math.sin(q) * r]; }); if (!pts.every((p) => inside(p, 0.02))) continue; plates.push({ g: band(offset(pts, -w * 0.5), offset(pts, w * 0.5), 0.006), c: vary("#ffffff", 0.16, rnd) }); if (close) lanes.push({ g: band(offset(pts, w * 0.62), offset(pts, w * 0.98), 0.005) }); }
      hollows.push({ g: sheet(round(c, 0.075, 18, 0.05, c[0]), 0.01) });
      const corner = (k: number): P2 => { const a = (k / 6) * Math.PI * 2; return [c[0] + Math.cos(a) * R, c[1] + Math.sin(a) * R]; }, loop = [0, 1, 2, 3, 4, 5, 0].map(corner);
      for (let k = 0; k < 6; k++) { const seg = [loop[k], [(loop[k][0] + loop[k + 1][0]) / 2 + 0.02, (loop[k][1] + loop[k + 1][1]) / 2] as P2, loop[k + 1]]; if (seg.every((p) => inside(p, 0.02))) seams.push({ g: band(offset(seg, -0.012), offset(seg, 0.012), 0.008) }); }
      for (const k of [0, 2]) { const p = corner(k); if (!inside(p, 0.16)) continue; seams.push({ g: sheet(round(p, 0.15, 14, 0.12, k), 0.009) }); pipes.push({ at: [p[0] - 0.035, p[1] + 0.02], r: 0.068, vein: true }, { at: [p[0] + 0.07, p[1] + 0.05], r: 0.028 }); ducts.push(ring([p[0] + 0.045, p[1] - 0.065], 0.032, 0.014, 0.016, k, 0.03, 14)); }
    }
    flat("Placa de hepatócitos", plates, "#bf6d52", { pebble: [0.026, 0.5, 0.2] });
    flat("Sinusoide", lanes, "#d8413c");
    flat("Veia central", hollows, "#5b1f33");
    flat("Tecido conjuntivo", seams, "#eccab6");
    vessels(kit, pipes);
    flat("Ducto da bile", ducts, "#7fae4e");
    const c0 = centers.reduce((a, b) => (Math.hypot(...b) < Math.hypot(...a) ? b : a)), tri = pipes[0] ? pipes.filter((p) => p.vein).reduce((a, b) => (Math.hypot(...b.at) < Math.hypot(...a.at) ? b : a)) : undefined;
    kit.mark("Veia central", 0.02, c0[0], c0[1]);
    kit.mark("Placa de hepatócitos", 0.02, 0.0, 0.02);
    if (tri) { kit.mark("Veia porta", 0.03, tri.at[0], tri.at[1]); kit.mark("Artéria", 0.03, tri.at[0] + 0.105, tri.at[1] + 0.03); kit.mark("Ducto da bile", 0.03, tri.at[0] + 0.08, tri.at[1] - 0.085); }
    kit.mark("Fígado", 0.0, 1.35, 0.5);
  } else if (kind === "pancreas" || kind === "salivar" || kind === "lacrimal") {
    body({ pancreas: "Pâncreas", salivar: "Glândula salivar", lacrimal: "Glândula lacrimal" }[kind]);
    const cells = packed(field(1.7, 0.5, 0.2), 1.25, { n: 22, gap: 0.05, soft: 2 });
    septa(cells, "Tecido conjuntivo", "#f3dcc6", 0.09);
    // Ácinos do tamanho certo em volta da chegada: cada bolinha é um grupo de células com um furo no meio.
    const sacs: Item[] = [], holes: Item[] = [], size = 0.026, area = 0.75, pack = honeycomb(area, area, size * 2.05, 0.35, rnd);
    home(pack);
    for (const p of pack) if (inside(p, size) && rnd() > (Math.hypot(...p) / area - 0.7) * 2.6) { sacs.push({ p: [-size * 0.55, ...p], s: size * (0.88 + rnd() * 0.22), c: kind === "salivar" && Math.sin(p[0] * 9) * Math.cos(p[1] * 8) > 0.15 ? "#d5dcef" : vary("#ffffff", 0.2, rnd) }); holes.push({ p: [size * 0.36, ...p], s: [size * 0.1, size * 0.2, size * 0.2] }); }
    kit.many("Ácino", dome(10, 11), kit.matter(spec.flesh, { pebble: [size * 0.36, 0.8, 0.35], soft: 0.5, grain: 9, tone: 0.08 }), sacs);
    dots("Luz da glândula", holes, "#6a2f4a");
    const ducts: Part[] = [], line: Part[] = [], pipes: { at: P2; r: number; vein?: boolean }[] = [];
    cells.forEach((o, i) => { const p: P2 = [o.at[0] + o.r[3] * 0.98, o.at[1] + o.r[3] * 0.9]; if (!inside(p, 0.15) || Math.hypot(...p) < 0.35) return; if (i % 2) { ducts.push(ring(p, 0.1, 0.035, 0.012, i, 0.03, 18)); line.push({ g: sheet(round(p, 0.066, 16, 0.03, i), 0.011) }); } else pipes.push({ at: p, r: 0.055 + rnd() * 0.03, vein: i % 4 > 1 }); });
    flat("Ducto", ducts, kind === "salivar" ? "#e0828a" : "#e7a9a0");
    flat("Luz do ducto", line, "#5d2a30");
    vessels(kit, pipes);
    if (kind === "pancreas") {
      // Ilhotas: os grupos claros que fazem insulina e glucagon.
      const isles: P2[] = [[0.62, 0.34], [-1.7, -0.5], [2.4, -1.4], [-0.9, -2.3], [3.6, 0.1], [-3.8, 0.2], [0.9, -3.6]], beads: Item[] = [];
      // Cada uma fica no meio dos cachos, dentro do seu lóbulo, longe do septo que separa um lóbulo do outro.
      for (const p of isles) { const o = cells.reduce((a, b) => (Math.hypot(b.at[0] - p[0], b.at[1] - p[1]) < Math.hypot(a.at[0] - p[0], a.at[1] - p[1]) ? b : a)); for (let k = 0; k < 30; k++) { const y = p[0] - o.at[0], z = p[1] - o.at[1], n = o.r.length, i = Math.round((Math.atan2(z, y) / (Math.PI * 2) + 1) * n) % n; if (Math.hypot(y, z) < Math.min(o.r[i], o.r[(i + 1) % n], o.r[(i + n - 1) % n]) - 0.24) break; p[0] -= y * 0.12; p[1] -= z * 0.12; } }
      kit.many("Ilhota", new T.SphereGeometry(1, 22, 16), kit.matter("#f3dfc8", { pebble: [0.013, 0.7, 0.3], soft: 0.6 }), isles.map((p, i) => ({ p: [-0.05, ...p] as P3, s: 0.1 + 0.03 * Math.sin(i * 2) })));
      for (const p of isles) for (let k = 0; k < 6; k++) beads.push({ p: [0.045, p[0] + (rnd() - 0.5) * 0.1, p[1] + (rnd() - 0.5) * 0.1], s: [0.004, 0.009, 0.006] });
      dots("Capilar", beads, "#d8413c");
      kit.mark("Ilhota", 0.06, ...isles[0]);
    }
    kit.mark("Ácino", size * 0.4, sacs.length ? 0.008 : 0, 0.0);
    const d = cells.map((o, i) => ({ i, p: [o.at[0] + o.r[3] * 0.98, o.at[1] + o.r[3] * 0.9] as P2 })).filter((q) => q.i % 2 && inside(q.p, 0.15) && Math.hypot(...q.p) > 0.35).sort((a, b) => Math.hypot(...a.p) - Math.hypot(...b.p))[0];
    if (d) kit.mark("Ducto", 0.02, d.p[0], d.p[1] + 0.08);
    if (pipes[1]) kit.mark("Artéria", 0.03, pipes[1].at[0], pipes[1].at[1]);
    kit.mark("Tecido conjuntivo", 0.01, cells[4].at[0] - cells[4].r[11] - 0.04, cells[4].at[1]);
  } else if (kind === "tireoide") {
    body("Tecido da tireoide");
    // Folículos: bolsas redondas com o hormônio guardado dentro.
    const seeds = field(0.24, 0.75, 0.13), sel = packed(seeds, 0.2, { n: 20, gap: 0.014, soft: 4 }), rims: Part[] = [], gels: Part[] = [], nests: Item[] = [], loops: Part[] = [];
    const h = sel.reduce((a, b) => (Math.hypot(...b.at) < Math.hypot(...a.at) ? b : a)), shift: P2 = [h.at[0], h.at[1] + h.r[5]];
    for (const o of sel) {
      const c: P2 = [o.at[0] - shift[0], o.at[1] - shift[1]], out = o.r.map((r, k): P2 => { const a = (k / o.r.length) * Math.PI * 2; return [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r]; });
      if (!out.every((p) => inside(p, 0.02))) continue;
      const inn = out.map((p): P2 => { const l = Math.hypot(p[0] - c[0], p[1] - c[1]); return [mix(p[0], c[0], 0.011 / l), mix(p[1], c[1], 0.011 / l)]; });
      gels.push({ g: sheet(inn, 0.006), c: vary("#ffffff", 0.12, rnd) });
      rims.push({ g: band([...out, out[0]], [...inn, inn[0]], 0.008), c: vary("#ffffff", 0.14, rnd) });
      if (near(c, 1.1)) for (let k = 0; k < 40; k++) { const a = (k / 40) * o.r.length, i = Math.floor(a) % out.length, j = (i + 1) % out.length, f = a % 1, p: P2 = [mix(mix(out[i][0], out[j][0], f), c[0], 0.05), mix(mix(out[i][1], out[j][1], f), c[1], 0.05)]; nests.push({ p: [0.011, ...p], s: 0.0032 }); }
      if (near(c, 2.4) && rnd() < 0.8) loops.push({ g: tube([...out.slice(0, 13)].map((p): P3 => { const l = Math.hypot(p[0] - c[0], p[1] - c[1]); return [0.006, p[0] + ((p[0] - c[0]) / l) * 0.012, p[1] + ((p[1] - c[1]) / l) * 0.012]; }), 0.006, 5, { cap: 0 }) });
    }
    flat("Coloide", gels, "#f0a0ac", { grain: 3, tone: 0.06, bump: 0.05, rough: 0.2, gloss: 0.6, soft: 0.7 });
    flat("Células do folículo", rims, "#b3586f", { grain: 20 });
    dots("Núcleo da célula", nests, "#6a4aa6");
    kit.joined("Capilar", loops, kit.matter("#d8413c", { gloss: 0.4 }));
    vessels(kit, [[-1.6, -0.6], [1.9, 0.1], [2.6, -2.2], [-3.1, -1.9], [0.4, -2.9]].map((at, i) => ({ at: at as P2, r: 0.08 + 0.02 * (i % 3), vein: i % 2 > 0 })));
    kit.mark("Coloide", 0.01, -0.02, -0.08);
    kit.mark("Células do folículo", 0.012, 0.0, -0.004);
    kit.mark("Artéria", 0.03, 1.9 - 3.5, -0.6);
    if (loops.length) kit.mark("Capilar", 0.012, sel[5].at[0] - shift[0], sel[5].at[1] - shift[1] + sel[5].r[5] + 0.012);
  } else if (kind === "suprarrenal") {
    // Quatro zonas, de fora para dentro: cada uma faz um hormônio.
    const z = (d: number, w = 0.04): Depth => (x, y) => skin(x, y) - cap - d + w * Math.sin(y * 3 + d * 5);
    layer("Zona glomerulosa", z(0.22), (x, y) => skin(x, y) - cap, "#dba07a", { grain: 6, tone: 0.1, soft: 0.45, pebble: [0.075, 0.9, 0.4] });
    layer("Zona fasciculada", z(1.35), z(0.22), "#f0ca84", { grain: 6, tone: 0.08, soft: 0.5, lines: ["z", 0.045, 0.4] });
    layer("Zona reticular", z(1.75), z(1.35), "#c98a62", { grain: 9, tone: 0.2, bump: 0.35, soft: 0.45, pebble: [0.05, 0.7, 0.45] });
    layer("Medula da suprarrenal", () => low, z(1.75), "#8e5a7c", { grain: 6, tone: 0.16, bump: 0.25, soft: 0.45, pebble: [0.06, 0.8, 0.35] });
    const lanes: Part[] = [], cells: Item[] = [];
    for (let y = -4.4; y < 4.4; y += 0.062) { const a = z(1.32)(0, y), b = z(0.26)(0, y), w = 0.006; lanes.push({ g: tube([[0.004, y, a], [0.004, y + 0.012 * Math.sin(y * 9), (a + b) / 2], [0.004, y, b]], w, 5) }); }
    for (const [y, zz] of honeycomb(0.6, 0.5, 0.0145, 0.3, rnd)) if (near([y, zz], 0.55)) { cells.push({ p: [0.002, y, zz], s: 0.0066, c: vary("#ffffff", 0.16, rnd) }); }
    kit.joined("Capilar", lanes, kit.matter("#d8574a", { gloss: 0.3 }));
    dots("Célula da zona fasciculada", cells, "#f6dba0", { soft: 0.7 });
    vessels(kit, [{ at: [0.4, z(2.7)(0, 0.4)], r: 0.2, vein: true }, { at: [-2.4, z(2.5)(0, -2.4)], r: 0.13, vein: true }, { at: [2.9, z(2.9)(0, 2.9)], r: 0.1 }]);
    const m = (n: string, d: number, y: number) => kit.mark(n, 0.01, y, z(d, 0)(0, y));
    m("Zona glomerulosa", 0.11, 0.5); m("Zona fasciculada", 0.95, -0.55); m("Zona reticular", 1.55, 0.6); m("Medula da suprarrenal", 2.2, -0.7); m("Veia", 2.7, 0.4);
  } else if (kind === "paratireoide" || kind === "hipofise" || kind === "pineal") {
    const name = { paratireoide: "Células principais", hipofise: "Cordões de células", pineal: "Pinealócitos" }[kind];
    body(name);
    const lanes: Part[] = [], cells: Item[] = [], tints = kind === "hipofise" ? ["#e98f7a", "#9a7fd0", "#f3d9cf"] : ["#ffffff", "#f3e2ee"];
    for (let i = 0; i < 60; i++) { const p = kit.between(-5.6, 5.6), q = kit.between(FZ, down - 0.4), a = rnd() * 6.28; if (Math.hypot(p, q) < 0.06) continue; lanes.push({ g: tube(curve(Array.from({ length: 6 }, (_, k): P3 => { const yy = p + Math.cos(a) * k * 0.16 + 0.06 * Math.sin(k * 2 + i), zz = q + Math.sin(a) * k * 0.16 + 0.05 * Math.cos(k * 1.7 + i); return [0.004, yy, Math.min(zz, top(yy) - 0.03)]; }), 24), 0.011 + rnd() * 0.01, 6) }); }
    const pack = honeycomb(0.7, 0.55, kind === "paratireoide" ? 0.0105 : 0.0135, 0.35, rnd), r = kind === "paratireoide" ? 0.0052 : 0.0066;
    home(pack);
    for (const p of pack) if (Math.hypot(p[0] / 0.68, p[1] / 0.52) < 0.72 + rnd() * 0.28 && inside(p, r)) cells.push({ p: [0.001, ...p], s: r, c: tints[Math.floor(rnd() ** (kind === "hipofise" ? 1.2 : 1) * tints.length)] });
    kit.joined("Capilar", lanes, kit.matter("#d8413c", { gloss: 0.35, soft: 0.5 }));
    kit.crowd(name, (fine) => dome(fine ? 5 : 3, fine ? 6 : 4), kit.matter(kind === "hipofise" ? "#ffffff" : spec.flesh, { soft: 0.6, grain: 60, tone: 0.08 }), cells, 0.2);
    if (kind === "paratireoide") { const fat: Item[] = field(0.95, 1.1, 0.1).filter((p) => !near(p, 0.4)).map((p) => ({ p: [-0.02, ...p] as P3, s: 0.05 + rnd() * 0.02 })); kit.many("Célula de gordura", new T.SphereGeometry(1, 12, 9), kit.matter("#f6d480", { soft: 0.8, gloss: 0.5 }), fat); const seen = fat.map((i) => i.p).reduce((a, b) => (Math.hypot(b[1] - 0.7, b[2] + 0.45) < Math.hypot(a[1] - 0.7, a[2] + 0.45) ? b : a)); kit.mark("Célula de gordura", 0.04, seen[1], seen[2]); }
    vessels(kit, [[-1.5, -0.5], [1.7, -0.9], [0.5, -2.4], [-2.9, -2.2], [3.2, -2.6]].map((at, i) => ({ at: at as P2, r: 0.05 + 0.02 * (i % 3), vein: i % 2 > 0 })));
    kit.mark(name, 0.01, 0.02, 0.0);
    kit.mark("Artéria", 0.03, -1.5, -0.5);
    kit.mark("Veia", 0.03, 1.7, -0.9);
  } else if (kind === "neuroHipofise") {
    body("Axônios da neuro-hipófise");
    // Fios que descem do hipotálamo e guardam o hormônio nas pontas, junto dos capilares.
    const fibres: Part[] = [], knobs: Item[] = [], lanes: Part[] = [], cores: Item[] = [];
    for (let i = 0; i < 520; i++) { const y = i < 120 ? kit.between(-0.5, 0.5) : kit.between(-5, 5), z0 = kit.between(-0.4, down - 0.25), l = 0.3 + rnd() * 1.2, r = 0.0022 + rnd() * 0.002; fibres.push({ g: tube(curve([[0.002, y, z0 + l], [0.004, y + 0.05 * Math.sin(i), z0 + l * 0.6], [0.003, y + 0.03 * Math.cos(i * 2), z0 + l * 0.3], [0.005, y + 0.06 * Math.sin(i * 3), z0]].map((p) => [p[0], p[1], Math.min(p[2], top(p[1]) - 0.01)] as P3), 16), r, 5), c: vary("#ffffff", 0.25, rnd) }); knobs.push({ p: [0.006, y + 0.06 * Math.sin(i * 3), z0], s: [0.006, 0.008, 0.011] }); }
    for (let i = 0; i < 26; i++) { const y = -4.6 + i * 0.37 + 0.1 * Math.sin(i * 3); lanes.push({ g: tube(curve([[0.004, y, -2.6], [0.006, y + 0.1, -1.2], [0.006, y - 0.06, -0.2 + 0.2 * Math.sin(i * 2)], [0.004, y + 0.12, 0.45]], 20), 0.016, 7) }); cores.push({ p: [0.006, y + 0.18, -0.3 + 0.5 * Math.sin(i * 5)], s: [0.004, 0.006, 0.009] }); }
    kit.joined("Axônio", fibres, kit.matter("#e2a24a", { soft: 0.6, grain: 20 }));
    dots("Botão do axônio", knobs, "#f6cf7a", { soft: 0.7 });
    kit.joined("Capilar", lanes, kit.matter("#d8413c", { gloss: 0.4 }));
    dots("Pituícito", cores, "#7fae8a");
    kit.mark("Axônio", 0.01, fibres.length ? 0.2 : 0, 0.18);
    kit.mark("Capilar", 0.02, -4.6 + 12 * 0.37 + 0.1 * Math.sin(36), -0.9);
    kit.mark("Botão do axônio", 0.01, knobs[3].p[1], knobs[3].p[2]);
  } else if (kind === "baco" || kind === "timo") {
    const spleen = kind === "baco";
    body(spleen ? "Polpa vermelha" : "Córtex do timo");
    if (spleen) {
      const nodes = field(1.55, 0.5, 0.45), outer: Part[] = [], inner: Part[] = [], art: { at: P2; r: number; vein?: boolean }[] = [], beams: Part[] = [], cells: Item[] = [], isles: [P2, number][] = [];
      home(nodes);
      for (const p of nodes) { p[1] -= 0.16; if (!inside(p, 0.4)) continue; const R = 0.3 + rnd() * 0.1; isles.push([[...p], R]); outer.push({ g: sheet(round(p, R, 26, 0.06, p[0]), 0.005), c: vary("#ffffff", 0.1, rnd) }); inner.push({ g: sheet(round([p[0] - 0.03, p[1] - 0.02], R * 0.52, 20, 0.05, p[1]), 0.008) }); art.push({ at: [p[0] + R * 0.68, p[1] + R * 0.3], r: 0.032 }); }
      for (let i = 0; i < 9; i++) { const y = -5.4 + i * 1.32 + (i === 4 ? 0.95 : 0); if (i === 5) continue; const l = curve([[0, y, top(y) + 0.02], [0, y + 0.2, top(y) - 0.7], [0, y - 0.1, top(y) - 1.4 - rnd() * 0.6]], 18).map((p): P2 => [p[1], p[2]]); beams.push({ g: band(offset(l, (_, k) => -0.055 * (1 - 0.75 * (k / 18))), offset(l, (_, k) => 0.055 * (1 - 0.75 * (k / 18))), 0.01) }); }
      for (const [y, z] of honeycomb(0.55, 0.5, 0.0082, 0.4, rnd)) if (near([y, z], 0.5) && inside([y, z], 0.01) && isles.some(([c, R]) => Math.hypot(y - c[0], z - c[1]) < R * 0.97) && rnd() < 0.8) cells.push({ p: [0.009, y, z], s: 0.0034, c: vary("#ffffff", 0.3, rnd) });
      // Polpa vermelha: os sinusoides, canais largos cheios de sangue, e entre eles os cordões. Cada grão da textura é uma célula do tamanho real, de 7 a 8 µm.
      const lakes: Part[] = [], linings: Part[] = [], bend = (u: number, v: number): P2 => [1.75 * u + 0.12 * Math.sin(4 * v + 2 * u), v + 0.13 * Math.sin(3.4 * u + v)];
      let lake: P2 = [0.6, -0.3], best = 9;
      for (const o of packed(honeycomb(1.6, 2.5, 0.066, 0.75, rnd), 0.075, { n: 12, gap: 0.011, soft: 2 })) {
        const c = bend(...o.at), shape = o.r.map((r, i): P2 => { const a = (i / o.r.length) * Math.PI * 2; return bend(o.at[0] + Math.cos(a) * r, o.at[1] + Math.sin(a) * r); });
        if (!inside(c, 0.07) || isles.some(([p, R]) => Math.hypot(c[0] - p[0], c[1] - p[1]) < R + 0.06)) continue;
        lakes.push({ g: sheet(shape, 0.004), c: vary("#ffffff", 0.16, rnd) });
        if (near(c, 1.3)) { shape.push(shape[0]); linings.push({ g: band(shape, shape.map((p) => { const l = Math.hypot(p[0] - c[0], p[1] - c[1]) || 1; return [p[0] + ((p[0] - c[0]) / l) * 0.004, p[1] + ((p[1] - c[1]) / l) * 0.004] as P2; }), 0.0045) }); }
        const d = Math.hypot(c[0] - 0.62, c[1] + 0.42); if (d < best) { best = d; lake = c; }
      }
      flat("Sinusoide do baço", lakes, "#d0393d", { pebble: [0.0078, 0.9, 0.42], bump: 0.05 });
      flat("Endotélio do sinusoide", linings, "#e9a5a0");
      flat("Polpa branca", outer, "#a88fd0", { pebble: [0.0085, 0.8, 0.4] });
      flat("Centro germinativo", inner, "#d8c8ec", { pebble: [0.011, 0.8, 0.36] });
      vessels(kit, art);
      flat("Trabécula", beams, "#ecd2c4", { lines: ["z", 0.03, 0.3] });
      dots("Linfócito", cells, "#7d5fb8");
      kit.mark("Polpa branca", 0.012, 0.18, -0.02); kit.mark("Centro germinativo", 0.012, -0.05, -0.2); kit.mark("Polpa vermelha", 0.0, 0.72, 0.35); kit.mark("Sinusoide do baço", 0.01, ...lake); kit.mark("Cordão do baço", 0.01, lake[0] - 0.02, lake[1] + 0.036); kit.mark("Trabécula", 0.012, -5.4 + 4 * 1.32 + 1.09, top(0) - 0.45); kit.mark("Artéria", 0.03, art[0].at[0], art[0].at[1]);
      const m = nodes.reduce((a, b) => (Math.hypot(...b) < Math.hypot(...a) ? b : a)), q = art.find((a) => Math.abs(a.at[1] - m[1]) < 0.2 && Math.abs(a.at[0] - m[0]) < 0.4);
      if (q) kit.marks[kit.marks.length - 1].p = [0.03, ...q.at];
    } else {
      const cells = packed(field(1.35, 0.4, 0.15), 0.98, { n: 24, gap: 0.03, soft: 2 }), pale: Part[] = [], seedsT: Item[] = [], whorl: Item[] = [];
      septa(cells, "Tecido conjuntivo", "#f3ddcb", 0.06);
      for (const o of cells) { const m = o.r.map((r, k): P2 => { const a = (k / o.r.length) * Math.PI * 2; return [o.at[0] + Math.cos(a) * r * 0.55, o.at[1] + Math.sin(a) * r * 0.55]; }); if (m.every((p) => inside(p, 0.06))) { pale.push({ g: sheet(m, 0.006) }); for (let k = 0; k < 2; k++) whorl.push({ p: [0.004, o.at[0] + (rnd() - 0.5) * 0.5, o.at[1] + (rnd() - 0.5) * 0.4], s: [0.012, 0.03, 0.028] }); } }
      const own = cells.reduce((a, b) => (Math.hypot(...b.at) < Math.hypot(...a.at) ? b : a)), within = (y: number, z: number) => { const a = Math.atan2(z - own.at[1], y - own.at[0]), n = own.r.length; return Math.hypot(y - own.at[0], z - own.at[1]) < own.r[Math.round(((a + Math.PI * 2) / (Math.PI * 2)) * n) % n] * 0.99; };
      for (const [y, z] of honeycomb(0.55, 0.5, 0.0078, 0.4, rnd)) if (near([y, z], 0.5) && within(y, z) && inside([y, z], 0.01) && rnd() < 0.85) seedsT.push({ p: [0.009, y, z], s: 0.0033, c: vary("#ffffff", 0.3, rnd) });
      flat("Medula do timo", pale, "#d9b6d6", { pebble: [0.02, 0.7, 0.3] });
      dots("Linfócito", seedsT, "#6f52b0");
      dots("Corpúsculo do timo", whorl, "#f1b9b0", { lines: ["y", 0.006, 0.4] });
      vessels(kit, cells.filter((_, i) => i % 3 === 0).map((o, i) => ({ at: [o.at[0] + o.r[2] * 0.9, o.at[1] + o.r[2] * 0.7] as P2, r: 0.035, vein: i % 2 > 0 })).filter((v) => inside(v.at, 0.08) && Math.hypot(...v.at) > 0.3));
      const o = cells.reduce((a, b) => (Math.hypot(...b.at) < Math.hypot(...a.at) ? b : a));
      kit.mark("Medula do timo", 0.012, o.at[0], o.at[1]); kit.mark("Córtex do timo", 0.0, o.at[0] + o.r[0] * 0.78, o.at[1]); kit.mark("Tecido conjuntivo", 0.01, o.at[0] - o.r[12] - 0.02, o.at[1]); kit.mark("Linfócito", 0.012, 0.01, 0.004);
    }
  } else if (kind === "testiculo" || kind === "epididimo" || kind === "seminal" || kind === "prostata") {
    const testis = kind === "testiculo", pro = kind === "prostata", sem = kind === "seminal" || pro, R = testis ? 0.105 : pro ? 0.2 : sem ? 0.42 : 0.19, wall = testis ? 0.062 : pro ? 0.034 : sem ? 0.045 : 0.032;
    body(sem ? "Músculo liso" : "Tecido conjuntivo");
    const seeds = field(R * (pro ? 3 : 2.3), pro ? 0.7 : 0.16, R + 0.05), outer: Part[] = [], hole: Part[] = [], nests: Item[] = [], tails: Part[] = [];
    home(seeds);
    // Tubos enrolados, cortados em várias voltas. A chegada fica na parede de um deles.
    for (const p of seeds) {
      p[1] -= R - (testis ? wall * 0.5 : 0.002);
      if (!inside(p, R + 0.03)) continue;
      const s = 0.92 + rnd() * 0.16, stretch = rnd() < 0.25 && !near(p, 0.4) ? 1.35 : 1, a = round(p, R * s, testis && !near(p, 1.7) ? 22 : 34, sem ? 0.07 : 0.02, p[0] * 3, stretch);
      outer.push({ g: sheet(a, 0.005), c: vary("#ffffff", 0.12, rnd) });
      const ring1 = sem ? 90 : testis && !near(p, 1.7) ? 18 : 30, inn = Array.from({ length: ring1 }, (_, k): P2 => { const q = (k / ring1) * Math.PI * 2, r = (R * s - wall) * (sem ? 0.72 + 0.17 * Math.sin(q * 7 + p[0] * 9) + 0.11 * Math.sin(q * 17 + p[1] * 7) : 1); return [p[0] + Math.cos(q) * r, p[1] + Math.sin(q) * r * stretch]; });
      hole.push({ g: sheet(inn, 0.008) });
      if (near(p, 1.0)) for (let k = 0; k < 150; k++) { const q = rnd() * 6.283, r = R * s - wall * (testis ? 0.05 + rnd() * 0.85 : 0.35 + rnd() * 0.25); nests.push({ p: [0.0055, p[0] + Math.cos(q) * r, p[1] + Math.sin(q) * r * stretch], s: 0.0034, c: vary("#ffffff", 0.3, rnd) }); }
      if (!sem && near(p, 2.4)) for (let k = 0; k < (testis ? 34 : 60); k++) { const q = rnd() * 6.283, r0 = testis ? (R * s - wall) * (0.98 - rnd() * 0.25) : rnd() * (R * s - wall) * 0.7, l = testis ? 0.012 + rnd() * 0.022 : 0.05; const lean = testis && !near(p, 0.5) ? 0.9 * Math.sin(k * 2.3) : 0; if (testis && k > 17 && !near(p, 1.05)) continue; tails.push({ g: tube([[0.012, p[0] + Math.cos(q) * r0, p[1] + Math.sin(q) * r0 * stretch], ...(testis && !near(p, 0.5) ? [] : [[0.012, p[0] + Math.cos(q + 0.25) * (r0 - l * 0.5), p[1] + Math.sin(q + 0.25) * (r0 - l * 0.5) * stretch] as P3]), [0.012, p[0] + Math.cos(q + lean) * (r0 - l), p[1] + Math.sin(q + lean) * (r0 - l) * stretch]], (k2) => (k2 < 0.12 ? 0.0028 : 0.0009), near(p, testis ? 0.4 : 0.6) ? 4 : 3, { cap: near(p, testis ? 0.4 : 0.6) ? 0.6 : 0 }) }); }
    }
    const label = testis ? "Túbulo seminífero" : pro ? "Glândula da próstata" : sem ? "Bolsa da vesícula seminal" : "Tubo do epidídimo";
    flat(label, outer, testis ? "#dba0a8" : "#dc9a9a", { pebble: [0.011, 0.6, 0.25] });
    flat("Luz do tubo", hole, testis ? "#7c4a55" : sem ? "#f0e2c4" : "#93606a", { soft: 0.3 });
    dots("Núcleo da célula", nests, "#6a4aa6");
    if (tails.length) kit.joined("Espermatozoide", tails, kit.matter("#f4ead8", { soft: 0.6 }));
    if (testis) { const l: Item[] = []; for (const p of field(R * 1.1, 0.8, 0.1, 3, -3).sort((a, b) => Math.hypot(...a) - Math.hypot(...b))) if (seeds.every((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) > R * 1.16) && l.length < 420) for (let k = 0; k < 3; k++) l.push({ p: [0.001, p[0] + (rnd() - 0.5) * 0.03, p[1] + (rnd() - 0.5) * 0.03], s: [0.004, 0.009, 0.009] }); dots("Célula de Leydig", l, "#f0b25a", { soft: 0.7 }); const seen = l.filter((i) => i.p[1] < -0.12 && i.p[2] < 0.05 && i.p[2] > -0.6)[0] ?? l[0]; if (seen) kit.mark("Célula de Leydig", 0.006, seen.p[1], seen.p[2]); }
    vessels(kit, seeds.filter((p, i) => i % 9 === 4 && inside(p, 0.3) && !near(p, 0.6)).map((p, i) => ({ at: [p[0] + R * 1.12, p[1] + R * 0.6] as P2, r: 0.026 + 0.01 * (i % 2), vein: i % 2 > 0 })));
    kit.mark(label, 0.01, 0.0, -0.004);
    if (tails.length) kit.mark("Espermatozoide", 0.015, 0.0, -R + 0.03);
    const beside = seeds.reduce((a, b) => (Math.hypot(b[0] + 0.5, b[1] + 0.45) < Math.hypot(a[0] + 0.5, a[1] + 0.45) ? b : a));
    kit.mark(sem ? "Músculo liso" : "Tecido conjuntivo", 0.0, beside[0] + R * 1.1, beside[1] + R * 0.7);
  } else if (kind === "rim") {
    body("Túbulos do rim");
    // Glomérulos: os novelos de capilar que filtram o sangue, no meio dos túbulos enrolados.
    const balls = field(0.95, 0.5, 0.3), cup: Part[] = [], gap: Part[] = [], knots: Part[] = [], tubes: Part[] = [], lanes: Part[] = [], feed: Part[] = [];
    home(balls);
    for (const p of balls) {
      if (!inside(p, 0.22)) continue;
      cup.push({ g: sheet(round(p, 0.118, 28, 0.02, p[0]), 0.006) });
      gap.push({ g: sheet(round(p, 0.108, 26, 0.02, p[0]), 0.008) });
      const n = near(p, 1.4) ? 260 : near(p, 3) ? 90 : 60, c = p, q0 = rnd() * 6;
      knots.push({ g: tube(Array.from({ length: n }, (_, k): P3 => { const a = k * 0.62 + q0, r = 0.078 * Math.abs(Math.sin(k * 0.071 + q0)) ** 0.6, b = k * 0.37; return [0.012 + 0.02 * Math.cos(b), c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r]; }), 0.0085, near(p, 1.4) ? 5 : 3), c: vary("#ffffff", 0.1, rnd) });
      feed.push({ g: tube(curve([[0.01, c[0] + 0.03, c[1] + 0.09], [0.012, c[0] + 0.07, c[1] + 0.2], [0.008, c[0] + 0.02, c[1] + 0.34]], near(p, 1.4) ? 14 : 7), 0.014, near(p, 1.4) ? 7 : 5) }, { g: tube(curve([[0.01, c[0] - 0.02, c[1] + 0.095], [0.012, c[0] - 0.05, c[1] + 0.19], [0.008, c[0] - 0.12, c[1] + 0.28]], near(p, 1.4) ? 14 : 7), 0.01, near(p, 1.4) ? 7 : 5) });
    }
    for (const p of field(0.064, 0.4, 0.03, 3.4, -3.2)) if (balls.every((b) => Math.hypot(b[0] - p[0], b[1] - p[1]) > 0.15)) { tubes.push({ ...ring(p, 0.029, 0.014, 0.004, p[0], 0.05, near(p, 0.7) ? 20 : near(p, 1.4) ? 11 : 8), c: rnd() < 0.7 ? "#e2937f" : "#e9c3c4" }); if (rnd() < 0.35) lanes.push({ g: sheet(round([p[0] + 0.033, p[1] + 0.006], 0.007, near(p, 1.8) ? 8 : 5), 0.005) }); }
    flat("Túbulo", tubes, "#ffffff", { grain: 20, soft: 0.5 });
    flat("Cápsula de Bowman", cup, "#f1d5c6");
    flat("Espaço do filtrado", gap, "#6d4a34");
    kit.joined("Glomérulo", knots, kit.matter("#df4a40", { gloss: 0.4, soft: 0.5 }));
    kit.joined("Arteríola", feed, kit.matter("#cf3a33", { gloss: 0.4, soft: 0.5 }));
    flat("Capilar", lanes, "#d8413c");
    vessels(kit, balls.filter((p, i) => i % 4 === 1 && inside(p, 0.6) && !near(p, 0.4)).map((p, i) => ({ at: [p[0] + 0.42, p[1]] as P2, r: 0.045, vein: i % 2 > 0 })));
    kit.mark("Glomérulo", 0.04, 0.01, 0.02); kit.mark("Cápsula de Bowman", 0.01, 0.0, -0.113); kit.mark("Arteríola", 0.02, 0.066, 0.2);
    const t0 = field(0.064, 0.2, 0.03, 0.6, -0.6).find((p) => Math.hypot(...p) > 0.24 && p[0] < 0) ?? [-0.3, 0];
    kit.mark("Túbulo", 0.006, t0[0], t0[1]);
  } else if (kind === "pulmao" || kind === "eretil") {
    const lung = kind === "pulmao", rear = layers(kit, lid, W, -13, 13, 110, lung ? -0.115 : -0.24, 0.28);
    body(lung ? "Alvéolos" : "Tecido erétil", spec.flesh, spec.look, "tampa");
    rear(lung ? "Alvéolos" : "Tecido erétil", () => low, (x, y) => skin(x, y) - cap, lung ? "#b5665f" : "#9c4a44", { rough: 0.6, soft: 0.35, grain: 6, tone: 0.1, pebble: [lung ? 0.24 : 0.4, 1, 0.55] }, "bloco");
    // Esponja: cada bolha é aberta no corte, com a parede bem fina entre elas.
    const step = lung ? 0.235 : 0.5, N = lung ? 16 : 36, seeds = field(step, 0.6, step * 0.45, 5, lung ? -7.4 : -6.6), cells = packed(seeds, step * 0.72, { n: N, gap: lung ? 0.007 : 0.05, soft: 2 }), h = cells.reduce((a, b) => (Math.hypot(...b.at) < Math.hypot(...a.at) ? b : a)), sh: P2 = [h.at[0] + h.r[0] + (lung ? 0.004 : 0.02), h.at[1]], bowls: Part[] = [], rims: Part[] = [], nets: Part[] = [], blood: Item[] = [];
    // Ductos alveolares: corredores de ar sem parede própria. Os alvéolos dos dois lados se abrem neles.
    const lanes = (lung ? [[[0.98, -0.62], [1.12, -0.1], [0.86, 0.42], [0.5, 0.66]], [[0.42, -1.12], [0.02, -1.5], [-0.42, -1.78], [-0.6, -2.4]], [[0.42, -0.78], [-0.2, -0.66], [-0.78, -0.5], [-1.2, 0.1]]] : []).map((l) => curve(l.map(([y, z]): P3 => [0, y, z]), 40).map((p): P2 => [p[1], p[2]]));
    const air = (p: P2) => Math.min(9, ...lanes.flat().map((q) => Math.hypot(p[0] - q[0], p[1] - q[1]))), mouths: Part[] = [];
    const way: P2[] = [];
    for (const o of cells) {
      const c: P2 = [o.at[0] - sh[0], o.at[1] - sh[1]], big = lung && Math.hypot(c[0] - 0.72, c[1] + 0.95) < 0.42;
      if (!inside(c, step * 0.42) || big || air(c) < 0.13) continue;
      way.push(c);
      const rim = o.r.map((r, k): P2 => { const a = (k / o.r.length) * Math.PI * 2; return [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r]; }), deep = step * (lung ? 0.5 : 0.5), free = rim.map((p) => smooth((0.215 - air(p)) / 0.06)), dip = (i: number) => -free[i % N] * deep * 0.9;
      bowls.push({ g: surface(near(c, 1.6) ? (lung ? 4 : 5) : lung && !near(c, 3) ? 2 : 3, N, (u, v) => { const i = v * N, a = Math.floor(i + 1e-6) % N, b = (a + 1) % N, f = Math.max(0, i - Math.floor(i + 1e-6)), p: P2 = [mix(rim[a][0], rim[b][0], f), mix(rim[a][1], rim[b][1], f)], s = Math.cos(u * Math.PI * 0.5); return [0.02 + mix(dip(a), dip(b), f) * (1 - u) - Math.sin(u * Math.PI * 0.5) * deep, c[0] + (p[0] - c[0]) * (0.02 + 0.98 * s ** 0.7), c[1] + (p[1] - c[1]) * (0.02 + 0.98 * s ** 0.7)]; }), c: vary("#ffffff", 0.14, rnd) });
      if (lung && near(c, 2.4) && rnd() < 0.4) { const a = rnd() * 6.28, q = step * 0.15; mouths.push({ g: sheet(round([c[0] + Math.cos(a) * q, c[1] + Math.sin(a) * q], step * (0.11 + 0.05 * rnd()), 12, 0.08, a), 0.032 - deep * 0.93) }); }
      const lip = rim.map((_, i) => i).filter((i) => free[i] < 0.4), runs: P2[][] = [];
      if (lip.length === N) runs.push([...rim, rim[0]]); else for (const i of lip) { const last = runs[runs.length - 1]; if (last && last[last.length - 1] === rim[i - 1]) last.push(rim[i]); else runs.push([rim[i]]); }
      for (const run of runs) if (run.length > 1) rims.push({ g: band(run, run.map((p) => { const l = Math.hypot(p[0] - c[0], p[1] - c[1]); return [p[0] + ((p[0] - c[0]) / l) * (lung ? 0.009 : 0.1), p[1] + ((p[1] - c[1]) / l) * (lung ? 0.009 : 0.1)] as P2; }), 0.021) });
      if (lung && near(c, 0.75)) for (let k = 0; k < 18; k++) { const a = k * 0.7 + rnd(), r = (0.25 + 0.7 * rnd()) * step * 0.36; nets.push({ g: tube(curve(Array.from({ length: 5 }, (_, i): P3 => { const q = a + i * 0.5, rr = r * (1 + 0.15 * Math.sin(i * 2 + k)); return [0.03 - deep * Math.sqrt(Math.max(0, 1 - (rr / (step * 0.42)) ** 2)), c[0] + Math.cos(q) * rr, c[1] + Math.sin(q) * rr]; }), near(c, 0.6) ? 12 : 9), 0.0042, near(c, 0.6) ? 5 : 3, near(c, 0.6) ? {} : { cap: 0 }) }); }
      if (!lung && near(c, 1.8)) for (let k = 0; k < 60; k++) { const a = rnd() * 6.28, r = rnd() ** 0.5 * step * 0.32; blood.push({ p: [-deep * 0.7 + rnd() * deep * 0.4, c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r], x: [rnd() - 0.5, rnd() - 0.5, rnd() - 0.5], s: [0.002, 0.0042, 0.0042] }); }
    }
    flat(lung ? "Alvéolo" : "Espaço cavernoso", bowls, lung ? "#f3b3a9" : "#c9423c", lung ? { grain: 5, tone: 0.06, rough: 0.6, gloss: 0.12, soft: 0.5, pebble: [0.021, 0.35, 0.62] } : { grain: 5, tone: 0.06, bump: 0.08, rough: 0.34, gloss: 0.45, soft: 0.55 });
    if (lanes.length) {
      kit.joined("Ducto alveolar", lanes.map((l) => ({ g: surface(40, 10, (u, v) => { const i = Math.round(u * 40), p = l[Math.min(l.length - 1, i)], q = l[Math.min(l.length - 1, i + 1)], o = l[Math.max(0, i - 1)], d = Math.hypot(q[0] - o[0], q[1] - o[1]) || 1, a = v * Math.PI, w = 0.2 * Math.cos(a); return [-0.05 - 0.2 * Math.sin(a), p[0] - ((q[1] - o[1]) / d) * w, p[1] + ((q[0] - o[0]) / d) * w]; }) })), kit.matter("#c17c73", { both: true, rough: 0.8, soft: 0.4, grain: 5 }));
      flat("Alvéolos", mouths, "#8d4d47");
      kit.mark("Ducto alveolar", -0.1, ...lanes[0][14]);
    }
    flat(lung ? "Parede do alvéolo" : "Trabécula", rims, lung ? "#dc8a84" : "#e3b2a2", { lines: ["y", 0.02, 0.2] });
    if (nets.length) kit.joined("Capilar", nets, kit.matter("#d8413c", { gloss: 0.4, soft: 0.5 }));
    if (blood.length) dots("Hemácia", blood, "#d02a2c", { gloss: 0.4 });
    if (lung) {
      // Bronquíolo: o último tubo antes dos alvéolos, com artéria ao lado.
      const c: P2 = [0.72, -0.95], a = round(c, 0.36, 40, 0.02, 2), b = Array.from({ length: 40 }, (_, k): P2 => { const q = (k / 40) * Math.PI * 2, r = 0.25 + 0.022 * Math.sin(q * 9); return [c[0] + Math.cos(q) * r, c[1] + Math.sin(q) * r]; });
      flat("Bronquíolo", [{ g: band([...a, a[0]], [...b, b[0]], 0.024) }], "#c4665f", { lines: ["y", 0.03, 0.35] });
      // O tubo escurece para dentro: assim se vê que ele é oco.
      [[0.02, -0.12, "#d99186"], [-0.12, -0.3, "#a9665d"], [-0.3, -0.55, "#74403a"], [-0.55, -0.9, "#432220"]].forEach(([from, to, color]) => kit.add("Bronquíolo", tube([[to as number, c[0], c[1]], [from as number, c[0], c[1]]], 0.262, 40, { cap: 0 }), kit.matter(color as string, { both: true, soft: 0.3, rough: 0.9 })));
      flat("Bronquíolo", [{ g: sheet(round(c, 0.27, 24, 0, 1), -0.88) }], "#1f0f0e");
      vessels(kit, [{ at: [1.24, -0.8], r: 0.15, vein: true }, { at: [-0.95, -1.3], r: 0.12 }], 0.03, ["Veia pulmonar", "Artéria pulmonar"]);
      kit.mark("Bronquíolo", 0.03, 0.72, -0.64); kit.mark("Artéria pulmonar", 0.05, 1.24, -0.8); kit.mark("Veia pulmonar", 0.05, -0.95, -1.3); kit.mark("Capilar", -0.05, -0.16, 0.05);
      const m = way.filter((p) => Math.hypot(...p) > 0.3).sort((p, q) => Math.hypot(p[0] + 0.5, p[1] - 0.2) - Math.hypot(q[0] + 0.5, q[1] - 0.2))[0];
      if (m) kit.mark("Alvéolo", -0.05, m[0], m[1]);
      kit.mark("Parede do alvéolo", 0.024, 0.0, 0.0);
    } else {
      vessels(kit, [{ at: [0.95, -1.1], r: 0.14 }], 0.03);
      const m = way.sort((p, q) => Math.hypot(p[0] + 0.6, p[1]) - Math.hypot(q[0] + 0.6, q[1]))[0];
      kit.mark("Espaço cavernoso", -0.1, m[0], m[1]); kit.mark("Trabécula", 0.024, 0.0, 0.0); kit.mark("Artéria", 0.05, 0.95, -1.1);
    }
  } else {
    body("Gordura");
    // Cada bolinha é uma célula cheia de gordura, de perto de 0,1 mm.
    const drops: Item[] = field(0.098, 0.35, 0.05, 5, -4.4).map((p) => ({ p: [-0.01, ...p] as P3, s: [0.044, 0.05 + rnd() * 0.006, 0.05 + rnd() * 0.006], c: vary("#ffffff", 0.14, rnd) })), pts = drops.map((d) => [d.p[1], d.p[2]] as P2), h = pts.reduce((a, b) => (Math.hypot(...b) < Math.hypot(...a) ? b : a));
    for (const d of drops) { d.p[1] -= h[0]; d.p[2] -= h[1] + 0.052; }
    const oil = kit.matter("#f6cf6c", { soft: 0.7, gloss: 0.5, rough: 0.28, tone: 0.04 }), by = (d: Item) => Math.hypot(d.p[1], d.p[2]) < 1.1;
    kit.many("Célula de gordura", new T.SphereGeometry(1, 14, 10), oil, drops.filter(by));
    kit.many("Célula de gordura", dome(4, 5), oil, drops.filter((d) => !by(d)));
    const lanes: Part[] = [];
    for (let i = 0; i < 40; i++) { const y = kit.between(-4, 4), z = kit.between(-3.4, down - 0.4), a = rnd() * 6; lanes.push({ g: tube(curve([[0.03, y, z], [0.045, y + 0.2 * Math.cos(a), z + 0.2 * Math.sin(a)], [0.03, y + 0.42 * Math.cos(a + 0.4), z + 0.42 * Math.sin(a + 0.4)]], 12), 0.007, 5) }); }
    kit.joined("Capilar", lanes, kit.matter("#d8413c", { gloss: 0.4, soft: 0.5 }));
    if (kind === "gordura") {
      // Paredes finas de colágeno separam a gordura em gomos.
      septa(packed(field(1.75, 0.5, 0.06).filter((p) => !near(p, 0.35)), 1.4, { n: 24, gap: 0.03, soft: 2 }), "Tecido conjuntivo", "#fbf0dc", 0.055, 0.046);
    }
    vessels(kit, [{ at: [-1.1, -0.4], r: 0.16 }, { at: [-1.5, -0.55], r: 0.2, vein: true }, { at: [2.4, -1.2], r: 0.12 }], 0.05);
    kit.mark("Célula de gordura", 0.04, 0.0, -0.05); kit.mark("Artéria", 0.06, -1.1, -0.4); kit.mark("Veia", 0.06, -1.5, -0.55);
  }
  return done();
}
