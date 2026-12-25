import * as T from "three";
import { retreat, shellUp } from "./deepFibre";
import { Kit, curve, honeycomb, mix, packed, slab, smooth, surface, tube, vary, type Item, type P2, type P3 } from "./deepKit";
import { band, sheet } from "./deepSlice";

export type DiscPart = "anel" | "miolo";
type Part = { g: T.BufferGeometry; c?: T.Color | string };

/** Disco entre duas vértebras, em corte: o lado de fora fica em +Z, e as vértebras, em +Y e -Y. Unidade: 1 mm. */
export function disco(part: DiscPart = "anel") {
  const kit = new Kit(613), rnd = kit.rnd, body = new T.Group(), lid = new T.Group();
  kit.unit = 1e-3;
  kit.haze = 32;
  kit.back = "#4f4a43";
  kit.root.add(body);
  body.add(lid);
  // A chegada fica no anel ou no miolo; a peça inteira sobe junto.
  const ring = 5.6, up = part === "anel" ? 1.45 : ring + 2.7, low = up - 36, layersN = 18, thick = ring / layersN, H = 15, far = 17;
  /** Metade da altura do disco: ele é mais alto no meio do que na beirada. */
  const half = (z: number) => 3.7 + 0.8 * smooth((up - z) / 9);
  /** Folha `i` do anel, na altura `y`: estufada para fora. */
  const sheetAt = (i: number, y: number) => { const z0 = up - i * thick, k = Math.min(1, Math.abs(y) / half(z0)); return z0 - 0.62 * (1 - 0.45 * (i / layersN)) * k ** 2.2; };
  const line = (i: number, n = 40): P2[] => { const h = half(up - i * thick) + 0.35; return Array.from({ length: n + 1 }, (_, k) => { const y = mix(h, -h, k / n); return [y, sheetAt(i, y)]; }); };

  /** Do outro lado do miolo o anel recomeça, com a barriga virada para lá. */
  const backAt = (i: number, y: number) => { const z0 = up - 27 - i * 0.5; return z0 + 0.62 * (0.55 + 0.45 * (i / layersN)) * Math.min(1, Math.abs(y) / half(z0)) ** 2.2; };
  const backLine = (i: number, n = 24): P2[] => { const h = half(up - 27) + 0.35; return Array.from({ length: n + 1 }, (_, k) => { const y = mix(h, -h, k / n); return [y, backAt(i, y)]; }); };

  // ---- vértebras, acima e abaixo
  const shell = { grain: 5, tone: 0.1, bump: 0.2, rough: 0.55, soft: 0.3 }, gel = { grain: 2, tone: 0.05, bump: 0.05, rough: 0.3, soft: 0.65, gloss: 0.4 };
  const block = (name: string, color: string, look: Parameters<Kit["matter"]>[1], y0: (z: number) => number, y1: (z: number) => number, z0: number, z1: number, face = 0) => {
    const m = kit.matter(color, look);
    for (const s of [1, -1]) for (const [x0, x1, parent] of [[-far, face, body], [0.002, far, lid]] as [number, number, T.Object3D][]) kit.add(name, slab((u, v, w) => { const z = mix(z0, z1, w), a = y0(z), b = y1(z); return [mix(x0, x1, u), s > 0 ? mix(a, b, v) : mix(-b, -a, v), z]; }, 1, 10, 40), m, parent);
  };
  const rim = up - 0.75, skin = 0.55;
  // Miolo da vértebra: traves de osso com medula vermelha nos espaços.
  const edge = half(up - 6) + 0.86, room: P2[] = [];
  for (const s of [1, -1]) {
    // Metade dos espaços é calculada; a outra é o espelho dela.
    const fold = up - 18, mid: P2 = [s * (edge + H) / 2, (fold + rim - skin) / 2], half0 = packed(honeycomb((H - edge) / 2 - 0.35, (rim - skin - fold) / 2 - 0.35, 0.92, 0.75, rnd).map(([y, z]) => [y + mid[0], z + mid[1]] as P2), 0.85, { n: 11, gap: 0.13, soft: 2 }).map((o) => o.r.map((r, k): P2 => { const a = (k / o.r.length) * Math.PI * 2; return [o.at[0] + Math.cos(a) * r, o.at[1] + Math.sin(a) * r]; })).filter((h) => h.every((p) => Math.abs(p[0]) > edge + 0.06 && Math.abs(p[0]) < H - 0.06 && p[1] > fold + 0.06 && p[1] < rim - skin - 0.06)), holes = [...half0, ...half0.map((h) => h.map(([y, z]): P2 => [y, 2 * fold - z]).reverse()).filter((h) => h.every((q) => q[1] > low + 0.06))];
    const frame: P2[] = [[s * edge, low], [s * H, low], [s * H, rim - skin], [s * edge, rim - skin]], wall = kit.matter("#e2cb9f", { both: true, grain: 4, tone: 0.12, bump: 0.2, rough: 0.55, soft: 0.35 });
    kit.joined("Osso esponjoso", [{ g: sheet(frame, 0.004, holes) }, ...holes.map((h) => { const loop = [...h, h[0]]; return { g: surface(1, h.length, (u, v) => { const p = loop[Math.round(v * h.length)]; return [mix(0.004, -0.62, u), p[0], p[1]]; }), c: "#cdb489" }; })], wall, body);
    holes.forEach((h) => room.push([h.reduce((a, p) => a + p[0], 0) / h.length, h.reduce((a, p) => a + p[1], 0) / h.length]));
  }
  block("Medula óssea", "#a5453c", { grain: 2.4, tone: 0.2, bump: 0.3, soft: 0.5, gloss: 0.4, pebble: [0.2, 0.7, 0.35] }, (z) => half(z) + 0.85, () => H, low, rim - skin, -0.34);  block("Osso compacto", "#ead9b8", shell, (z) => half(z) + 0.3, () => H, rim - skin, rim);
  // A beirada da vértebra é osso firme; daí para dentro, uma placa de cartilagem.
  block("Osso compacto", "#ead9b8", shell, half, (z) => half(z) + 0.87, up - 3.2, rim - skin + 0.01);
  block("Cartilagem hialina", "#c4dae2", gel, half, (z) => half(z) + 0.87, low, up - 3.18);

  // ---- anel: folhas de colágeno, com as fibras cruzadas de uma para a outra
  const cut: Part[][] = [[], []];
  for (let i = 0; i < layersN; i++) cut[i % 2].push({ g: band(line(i), line(i + 1), 0.006 + (i % 2) * 0.012), c: vary("#ffffff", 0.07, rnd) });
  for (let i = 0; i < layersN; i++) cut[i % 2].push({ g: band(backLine(i + 1), backLine(i), 0.006 + (i % 2) * 0.012), c: vary("#ffffff", 0.07, rnd) });
  kit.joined("Folha de colágeno", cut[0], kit.matter("#efe2ca", { both: true, grain: 5, tone: 0.08, bump: 0.12, soft: 0.5, lines: ["y", 0.075, 0.42] }), body);
  kit.joined("Folha de colágeno", cut[1], kit.matter("#d6bf9b", { both: true, grain: 5, tone: 0.1, bump: 0.12, soft: 0.45, dots: [0.085, 0.4] }), body);
  // Por fora, as três primeiras folhas terminam em degraus: dá para ver as fibras mudando de lado.
  const ends = [-5.4, -3.3, -1.5, 0], cord: Part[] = [];
  const leaf = (i: number, x0: number, x1: number, parent: T.Object3D) => kit.add("Folha de colágeno", slab((u, v, w) => { const h = half(up - i * thick) + 0.3, y = mix(-h, h, v); return [mix(x0, x1, u), y, sheetAt(i + 1 - w, y)]; }, 1, 40, 1), kit.matter(i % 2 ? "#d9c4a2" : "#eee0c8", { grain: 3, tone: 0.1, bump: 0.2, soft: 0.5 }), parent);
  const lay = (i: number, x0: number, x1: number): Part[] => {
    // Cada folha tem as fibras inclinadas; na seguinte, a inclinação é para o outro lado.
    const h = half(up - i * thick) + 0.2, tilt = 0.55 * (i % 2 ? -1 : 1), list: Part[] = [], run = (2 * h) / Math.tan(Math.abs(tilt));
    for (let x = x0 - run; x < x1; x += 0.27) {
      const pts: P3[] = [];
      for (let k = 0; k <= 16; k++) { const f = k / 16, y = mix(-h, h, tilt > 0 ? f : 1 - f), xx = x + run * f + 0.05 * Math.sin(k * 1.7 + x * 3); if (xx > x0 && xx < x1) pts.push([xx, y, sheetAt(i, y) + 0.01]); }
      if (pts.length > 2) list.push({ g: tube(pts, 0.095 + rnd() * 0.025, 5), c: vary("#ffffff", 0.13, rnd) });
    }
    return list;
  };
  [0, 1, 2].forEach((i) => { leaf(i, i ? -far : -far, ends[i], body); cord.push(...lay(i, i ? ends[i - 1] - 0.25 : -far, ends[i])); });
  kit.add("Folha de colágeno", slab((u, v, w) => { const h = half(up - ring), y = mix(-h, h, v); return [mix(-far, -0.01, u), y, mix(sheetAt(layersN, y), sheetAt(3, y), w)]; }, 1, 30, 1), kit.matter("#dfcdae", { grain: 3, tone: 0.1, soft: 0.45, lines: ["y", 0.2, 0.3] }), body);
  kit.joined("Fibra de colágeno", cord, kit.matter("#f3e7d2", { soft: 0.6, grain: 5, gloss: 0.3, rough: 0.42 }), body);
  leaf(0, 0.004, far, lid);
  kit.joined("Fibra de colágeno", lay(0, 0.004, far), kit.matter("#f3e7d2", { soft: 0.6, grain: 5, gloss: 0.3, rough: 0.42 }), lid);

  // ---- miolo: um gel com muita água e poucas fibras soltas
  const pulp = (x0: number, x1: number) => slab((u, v, w) => { const y0 = half(up - ring - 3) + 0.05, y = mix(-y0, y0, v), top = sheetAt(layersN, y), end = backAt(0, y); return [mix(x0, x1, u) + (x1 > -0.01 && x1 < 0.1 ? 0.05 * Math.sin(y * 2.1 + w * 9) * u : 0), Math.max(-half(mix(end, top, w)), Math.min(half(mix(end, top, w)), y)), mix(end, top, w)]; }, 1, 30, 40);
  kit.add("Núcleo pulposo", pulp(-far, -0.75), kit.matter("#8fb9be", { grain: 0.9, tone: 0.24, bump: 0.1, soft: 0.6 }), body);
  const jelly = kit.add("Núcleo pulposo", pulp(-0.75, 0.02), kit.matter("#d9ecea", { alpha: 0.4, soft: 1, gloss: 0.9, rough: 0.12, grain: 1.2, tone: 0.05, bump: 0.06 }), body);
  jelly.renderOrder = 4;
  const loose: Part[] = [], deep = up - ring - 0.5;
  for (let i = 0; i < 640; i++) { const y = kit.between(-3.9, 3.9), z = kit.between(up - 26, deep), a = rnd() * 6.283, l = 0.35 + rnd() * 0.9, x = -0.04 - rnd() ** 2 * 0.6; loose.push({ g: tube(curve([[x, y - Math.cos(a) * l, z - Math.sin(a) * l], [x + 0.06, y + 0.25 * Math.sin(i), z + 0.2 * Math.cos(i)], [x, y + Math.cos(a + 0.5) * l, z + Math.sin(a + 0.5) * l]], 9), 0.013 + rnd() * 0.022, 4), c: vary("#ffffff", 0.2, rnd) }); }
  kit.joined("Feixe de colágeno", loose, kit.matter("#f4ead8", { soft: 0.7 }), body);

  // ---- células: poucas, espremidas entre as folhas ou soltas no gel
  const cells: Item[] = [], cores: Item[] = [], put = (y: number, z: number, flat: number) => { cells.push({ p: [0.02, y, z], x: [0, 1, 0], s: [0.0125 * flat, 0.0085, 0.0085], c: vary("#ffffff", 0.2, rnd) }); cores.push({ p: [0.0265, y, z], s: 0.0042 }); };
  for (let i = 0; i < 900; i++) {
    const a = rnd() * 6.283, q = 0.03 + 1.7 * rnd() ** 1.6, y = Math.cos(a) * q, z = Math.sin(a) * q;
    if (part === "miolo") { put(y, z, 1); continue; }
    // No anel elas ficam nas linhas entre uma folha e outra.
    const i0 = Math.max(0, Math.min(layersN, Math.round((up - z - (up - sheetAt(0, y))) / thick)));
    put(y, sheetAt(i0, y) + (rnd() - 0.5) * 0.06, 1.7);
  }
  kit.crowd("Condrócito", (fine) => new T.SphereGeometry(1, fine ? 10 : 6, fine ? 8 : 4), kit.matter("#c98da6", { soft: 0.7, grain: 60 }), cells, 0.3, body);
  kit.crowd("Núcleo da célula", (fine) => new T.SphereGeometry(1, fine ? 8 : 5, fine ? 6 : 4), kit.matter("#5f3f9e", { soft: 0.5 }), cores, 0.3, body);

  // O disco cede um pouco com o peso e volta: é assim que ele amortece.
  kit.ticks.push((t) => { const k = 0.5 - 0.5 * Math.cos(t * 0.9); body.scale.set(1 + 0.004 * k, 1 - 0.03 * k, 1 + 0.012 * k); });
  const bend = [7, 24, 9], pin = (name: string, x: number, y: number, z: number) => kit.pin(name, body, x + bend[2] * Math.min(2, Math.max(0, (Math.hypot(y, z) - bend[0]) / (bend[1] - bend[0]))) ** 2, y, z);
  pin("Folha de colágeno", 0.03, part === "anel" ? 0.28 : 1.2, part === "anel" ? sheetAt(3.5, 0.28) : sheetAt(9.5, 1.2));
  pin("Núcleo pulposo", 0.05, part === "anel" ? 0.5 : 0.35, part === "anel" ? up - ring - 1.4 : 0.3);
  pin("Fibra de colágeno", -2.4, -0.9, sheetAt(1, -0.9) + 0.12);
  pin("Cartilagem hialina", 0.01, half(up - 5) + 0.42, up - 5);
  const near = room.filter((p) => p[0] > 0).reduce((a, b) => (Math.hypot(b[0] - 6.6, b[1] - up + 4) < Math.hypot(a[0] - 6.6, a[1] - up + 4) ? b : a));
  pin("Medula óssea", -0.3, ...near);
  pin("Osso esponjoso", 0.01, near[0] + 0.47, near[1]);
  pin("Osso compacto", 0.01, -half(up - 1.6) - 0.5, up - 1.8);
  if (part === "miolo") pin("Feixe de colágeno", 0, -1.1, -0.9);
  shellUp(kit, bend[0], bend[1], bend[2]);
  retreat(kit, lid);
  return kit;
}
