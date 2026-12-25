import * as T from "three";
import { dome, ranked } from "./deepCells";
import { shellUp } from "./deepFibre";
import { mito, skinLine } from "./deepInside";
import { Kit, blob, curve, honeycomb, join, matrixOf, mix, packed, slab, smooth, surface, tube, vary, type Item, type P2, type P3 } from "./deepKit";
import { offset, round, sheet, wool } from "./deepSlice";

/** Dentro da célula. Unidade: 100 nm. */
type Part = { g: T.BufferGeometry; c?: T.Color | string };
const start = (seed: number, back = "#190f15") => { const kit = new Kit(seed); kit.unit = 1e-7; kit.haze = 44; kit.back = back; return kit; };
const W = 34, X0 = -24;
const dots = (kit: Kit, name: string, items: Item[], color: string, look = {}, detail: [number, number] = [8, 6]) => (items.length ? kit.crowd(name, (fine) => new T.SphereGeometry(1, fine ? detail[0] : Math.max(5, Math.round(detail[0] * 0.6)), fine ? detail[1] : Math.max(4, Math.round(detail[1] * 0.6))), kit.matter(color, { soft: 0.6, gloss: 0.2, tone: 0.05, ...look }), items, 6) : undefined);
/** Bolinhas miúdas sobre o corte: só a metade da frente é desenhada, e as de longe têm menos lados. */
const specks = (kit: Kit, name: string, items: Item[], color: string, look = {}, detail: [number, number] = [6, 4]) => ranked(kit, name, (rank) => (rank === 0 ? new T.SphereGeometry(1, ...detail) : dome(rank === 1 ? 5 : 4, detail[1] > 5 ? 5 : 3)), kit.matter(color, { soft: 0.6, gloss: 0.2, tone: 0.05, ...look }), items);
/** O miolo da célula: um fundo granulado, cortado reto em x = 0. */
const flesh = (kit: Kit, color: string, top = 30, low = -34) => kit.add("Citoplasma", slab((u, v, q) => [mix(X0, 0, u), mix(-W, W, v), mix(low, top, q)]), kit.matter(color, { grain: 0.9, tone: 0.1, bump: 0.16, soft: 0.5, rough: 0.5 }));
/** Citoplasma que segue para fora da tela por todos os lados, dividido para poder ser curvado. */
const wideFlesh = (kit: Kit, color: string) => kit.add("Citoplasma", surface(66, 48, (u, v) => [0, mix(-62, 62, v), mix(-96, 52, u)]), kit.matter(color, { both: true, grain: 0.9, tone: 0.1, bump: 0.16, soft: 0.5, rough: 0.5 }));
/** Quanto a concha das cenas de dentro da célula sobe num ponto. */
const bend = { from: 19, to: 62, rise: 26 }, sag = (y: number, z: number) => bend.rise * Math.min(2, Math.max(0, (Math.hypot(y, z) - bend.from) / (bend.to - bend.from))) ** 2;
/** Um tecido que começa na linha `top` e segue para o fundo da tela, dividido para poder ser curvado. */
const beyond = (kit: Kit, name: string, top: (y: number) => number, color: string, look = {}, x = 0, half = 62) => kit.add(name, surface(60, 70, (u, v) => { const y = mix(-half, half, v); return [x, y, mix(-96, top(y), u)]; }), kit.matter(color, { both: true, soft: 0.5, ...look }));
/** Poeira fina de proteínas soltas no citoplasma. */
const dust = (kit: Kit, color: string, count = 900, r = 0.07) => dots(kit, "Citoplasma", Array.from({ length: count }, () => ({ p: [0.0, kit.between(-22, 22), kit.between(-15, 15)] as P3, s: r * (0.5 + kit.rnd()) })), color, {}, [5, 4]);
/** Uma linha achatada fechada: o corte de uma bolsa. */
const pouch = (path: P2[], half: number): P2[] => { const a = offset(path, (_, i) => -half * Math.min(1, Math.sin((i / (path.length - 1)) * Math.PI) * 5 + 0.15)), b = offset(path, (_, i) => half * Math.min(1, Math.sin((i / (path.length - 1)) * Math.PI) * 5 + 0.15)); return [...a, ...b.reverse()]; };
const ringOf = (line: P2[], x = 0.03): P3[] => [...line, line[0]].map(([y, z]) => [x, y, z]);

export type Works = "enzima" | "hormonio" | "neuronio" | "muco" | "leite";
/** Fábrica de proteínas: retículo com ribossomos, Golgi e os pacotes prontos. */
export function reticulo(kind: Works = "enzima") {
  const kit = start(801 + kind.length), rnd = kit.rnd, sacs: Part[] = [], lumen: Part[] = [], walls: Part[] = [], ribs: Item[] = [], golgi: Part[] = [], golgiIn: Part[] = [], grains: Item[] = [], rims: Part[] = [];
  const tone = { enzima: "#dba0a2", hormonio: "#e3ab95", neuronio: "#e8b784", muco: "#d9a7a4", leite: "#dda3ab" }[kind];
  wideFlesh(kit, tone);
  kit.back = new T.Color(tone).multiplyScalar(0.42);
  kit.haze = 70;
  dust(kit, "#f2cfc2");
  dots(kit, "Citoplasma", Array.from({ length: 900 }, () => ({ p: [0, kit.between(-40, 40), kit.between(-70, -15)] as P3, s: 0.08 + rnd() * 0.09 })), "#f2cfc2", {}, [5, 4]);
  // Bolsas chatas do retículo, uma sobre a outra, cobertas de ribossomos.
  for (let n = -5; n <= 2; n++) {
    const z0 = n * 2.35, cut = n < -3 ? 0.75 : 1, path = Array.from({ length: 60 }, (_, i): P2 => { const y = mix(-15 * cut - (n % 2) * 1.6, 11 * cut + (n % 3) * 0.9, i / 59); return [y, z0 - 0.5 + 0.55 * Math.sin(y * 0.27 + 0.2 * n) + 0.22 * Math.sin(y * 0.8 + n) - (0.55 * Math.sin(0.2 * n) + 0.22 * Math.sin(n)) * (n === 0 ? 1 : 0)]; }), o = pouch(path, 0.42 + 0.08 * Math.sin(n * 2)), top = o.slice(0, 60);
    lumen.push({ g: sheet(o, 0.012) });
    walls.push(...skinLine(ringOf(o), 0.04));
    // Continuação para trás, com a superfície cheia de pontos.
    for (const s of [0, 1]) sacs.push({ g: surface(10, 59, (u, v) => { const p = o[s ? 119 - Math.round(v * 59) : Math.round(v * 59)]; return [u * X0 * 0.4, p[0], p[1] + 0.4 * Math.sin(u * 3 + p[0] * 0.2) * u]; }) });
    for (let i = 1; i < 59; i++) for (const s of [0, 1]) for (let k = 0; k < 2; k++) { const p = o[s ? 119 - i : i], q = o[s ? 118 - i : i + 1], f = rnd(), y = mix(p[0], q[0], f), z = mix(p[1], q[1], f) + (s ? -0.13 : 0.13); if (rnd() < 0.72 && (n || s || Math.abs(y) > 0.5)) ribs.push({ p: [k ? -rnd() * 5 : 0.02, y, z + (k ? 0.02 : 0)], s: 0.125, c: vary("#ffffff", 0.2, rnd) }); }
    if (n === 0) { const at = top.reduce((a, b) => (Math.abs(b[0]) < Math.abs(a[0]) ? b : a)); ribs.push({ p: [0.02, 0, at[1] + 0.12], s: 0.125 }); }
  }
  // Mais para o fundo da célula fica o núcleo, com outras bolsas do retículo em volta dele.
  const core: P2 = [-3, -56], big = 25, turnOf = (a: number, r: number): P2 => [core[0] + Math.sin(a) * r, core[1] + Math.cos(a) * r];
  for (let n = 0; n < 4; n++) for (const [a0, a1] of [[-1.5 + n * 0.1, -0.12 - n * 0.07], [0.1 - n * 0.06, 1.45 - n * 0.12]]) {
    const o = pouch(Array.from({ length: 46 }, (_, i) => { const a = mix(a0, a1, i / 45); return turnOf(a, big + 2.4 + n * 2.3 + 0.35 * Math.sin(a * 9 + n * 2)); }), 0.44);
    lumen.push({ g: sheet(o, 0.012) });
    walls.push(...skinLine(ringOf(o), 0.045));
    for (let i = 1; i < 91; i++) for (let k = 0; k < 2; k++) if (i !== 45 && i !== 46 && rnd() < 0.8) { const p = o[i], q = o[i + 1], c = o[91 - i], l = Math.hypot(p[0] - c[0], p[1] - c[1]) || 1, f = rnd(); ribs.push({ p: [0.02, mix(p[0], q[0], f) + ((p[0] - c[0]) / l) * 0.13, mix(p[1], q[1], f) + ((p[1] - c[1]) / l) * 0.13], s: 0.13, c: vary("#ffffff", 0.2, rnd) }); }
  }
  const disc = (r: number, x: number) => surface(36, 90, (u, v) => { const p = turnOf(v * Math.PI * 2, Math.max(0.01, r * u * (1 + 0.02 * Math.sin(v * Math.PI * 6)))); return [x, p[0], p[1]]; });
  kit.add("Núcleo da célula", disc(big, 0.4), kit.matter("#a288c4", { both: true, grain: 0.5, tone: 0.12, bump: 0.25, soft: 0.5 }));
  for (const r of [big, big - 0.55]) kit.joined("Capa do núcleo", [{ g: tube(Array.from({ length: 90 }, (_, k): P3 => { const a = (k / 90) * Math.PI * 2, p = turnOf(a, r * (1 + 0.02 * Math.sin(a * 3))); return [0.44, p[0], p[1]]; }), 0.14, 5, { closed: true }) }], kit.matter("#5e4aa8", { soft: 0.5 }));
  // O DNA mais apertado encosta na capa e aparece mais escuro.
  dots(kit, "Núcleo da célula", Array.from({ length: 340 }, () => { const a = rnd() * Math.PI * 2, r = rnd() < 0.6 ? big - 1.4 - rnd() * 1.6 : big * 0.86 * Math.sqrt(rnd()), p = turnOf(a, r); return { p: [0.4, p[0], p[1]] as P3, s: [0.3, 1, 1].map((k) => k * (0.45 + rnd() ** 2 * 1.1)) as P3, c: vary("#ffffff", 0.2, rnd) }; }), "#7656ab", {}, [10, 7]);
  kit.joined("Retículo rugoso", sacs, kit.matter("#8f7fd0", { both: true, soft: 0.6, grain: 2, tone: 0.08 }));
  kit.joined("Luz do retículo", lumen, kit.matter("#f0dcee", { both: true, soft: 0.6, grain: 2 }));
  kit.joined("Retículo rugoso", walls, kit.matter("#5e4aa8", { soft: 0.5 }));
  specks(kit, "Ribossomo", ribs, "#3c4f9e", { gloss: 0.3 }, [10, 8]);
  // Complexo de Golgi: recebe, termina e embala.
  for (let n = 0; n < 5; n++) { const o = pouch(Array.from({ length: 34 }, (_, i): P2 => { const a = mix(-1.05, 1.05, i / 33), r = 9.5 - n * 1.15; return [-1 + Math.sin(a) * (r + 1.2), 17.5 - Math.cos(a) * r]; }), 0.3); golgiIn.push({ g: sheet(o, 0.012), c: vary("#ffffff", 0.08, rnd) }); rims.push(...skinLine(ringOf(o), 0.035)); golgi.push({ g: surface(4, 33, (u, v) => { const p = o[Math.round(v * 33)]; return [-u * 5, p[0], p[1]]; }) }); }
  kit.joined("Complexo de Golgi", golgiIn, kit.matter("#f3c56b", { both: true, soft: 0.6 }));
  kit.joined("Complexo de Golgi", rims, kit.matter("#a8701f", { soft: 0.5 }));
  kit.joined("Complexo de Golgi", golgi, kit.matter("#e2a746", { both: true, soft: 0.6 }));
  kit.stream("Vesícula", new T.SphereGeometry(0.42, 14, 10), kit.matter("#f6dc9c", { soft: 0.7, gloss: 0.4 }), [[0.2, -7, 4.6], [0.3, -9.6, 6.4], [0.3, -11.6, 9], [0.2, -10.4, 12.4], [0.2, -7, 14.6]], 11, 0.05, { spread: 0.9 });
  // Pacotes prontos, esperando a hora de sair.
  const spec = { enzima: { r: 2.6, c: "#cf5b62", n: 11, name: "Grão de enzima" }, hormonio: { r: 1.25, c: "#d9794f", n: 26, name: "Grão de hormônio" }, neuronio: { r: 0.5, c: "#e8c65e", n: 24, name: "Vesícula" }, muco: { r: 1.9, c: "#cfdcf2", n: 14, name: "Grão de secreção" }, leite: { r: 1.3, c: "#f7ead0", n: 26, name: "Grão de secreção" } }[kind];
  packed(honeycomb(17, 7, spec.r * 2.2, 0.5, rnd).map(([y, z]) => [y, z + 20] as P2).filter((p) => p[1] > 12 + spec.r && (Math.abs(p[0] + 1) > 10 || p[1] > 15.5)), spec.r, { n: 18, gap: 0.2, soft: 8 }).forEach((o) => { const r = Math.min(...o.r) * 0.96; grains.push({ p: [-r * 0.35, ...o.at], s: r, c: vary("#ffffff", 0.12, rnd) }); });
  for (let i = 0; i < 6; i++) grains.push({ p: [-spec.r * 0.4, (i % 2 ? 1 : -1) * (19 + rnd() * 6), kit.between(-12, 10)], s: spec.r * (0.8 + rnd() * 0.2) });
  dots(kit, spec.name, grains, spec.c, { grain: 1.4, gloss: 0.45 }, spec.r < 1 ? [14, 10] : [24, 18]);
  mito(kit, [0.05, 5, -17], [2.6, 7.4, 2.7], 0.12, 7); mito(kit, [0.05, -11, -18.5], [2.4, 6.4, 2.6], -0.3, 4); mito(kit, [0.05, 18.5, -4], [2.6, 6, 2.6], 1.3, 2);
  for (const [y, z, l, t, s] of [[24, -20, 6.6, 0.7, 3], [-25, -15, 6, -0.8, 5], [-27, 9, 6.2, 0.4, 6], [27, 12, 5.6, -0.5, 8], [31, -42, 7, 0.2, 9], [-36, -44, 6.6, -0.2, 11]]) mito(kit, [0.05 + sag(y, z), y, z], [2.4, l, 2.5], t, s);
  const r0 = ribs.reduce((a, b) => (Math.hypot(b.p[0], b.p[1], b.p[2]) < Math.hypot(a.p[0], a.p[1], a.p[2]) ? b : a));
  // A chegada cai em cima de um ribossomo.
  const [dy, dz] = [r0.p[1], r0.p[2]];
  for (const o of kit.root.children) { o.position.y -= dy; o.position.z -= dz; }
  for (const m of kit.marks) { m.p[1] -= dy; m.p[2] -= dz; }
  shellUp(kit, bend.from, bend.to, bend.rise);
  const mark = (name: string, x: number, y: number, z: number) => kit.mark(name, x, y - dy, z - dz);
  mark("Ribossomo", 0.13, dy, dz); mark("Retículo rugoso", 0.06, -3.6, -2.35 - 0.5 + 0.55 * Math.sin(-3.6 * 0.27 - 0.2)); mark("Complexo de Golgi", 0.1, 1.5, 9.4); mark("Mitocôndria", 0.2, 3.4, -17); const g = grains.slice(0, -6).reduce((a, b) => (Math.hypot(b.p[1] - 3, b.p[2] - 17) < Math.hypot(a.p[1] - 3, a.p[2] - 17) ? b : a)); mark(spec.name, g.p[0] + spec.r * 0.9, g.p[1], g.p[2]); mark("Vesícula", 0.5, -11.4, 9); mark("Luz do retículo", 0.02, 3.2, 2.35 - 0.5 + 0.55 * Math.sin(3.2 * 0.27 + 0.2));
  return kit;
}

/** Dentro do núcleo: a capa com poros e o DNA enrolado em bolinhas de proteína. */
export function cromatina() {
  const kit = start(811, "#130d1c"), rnd = kit.rnd, edge = 12.5, arc = (y: number) => edge - 0.012 * y * y, skin: Part[] = [], pores: Part[] = [], dense: Part[] = [], beads: Item[] = [], thread: Part[] = [], ribs: Item[] = [], holes = [-39, -28, -16.5, -5.2, 6.4, 17.8, 29.5, 41], fold = -20, wide = 62;
  /** O outro lado da capa, visto de dentro. */
  const back = (y: number) => 2 * fold - arc(y), inPore = (y: number, s = 1) => holes.some((h) => Math.abs(y - s * h) < 0.62);
  // O núcleo é redondo: a capa dá a volta e fecha do outro lado. O meio dele fica em `fold`.
  kit.add("Citoplasma", slab((u, v, q) => { const y = mix(-wide, wide, v); return [mix(X0, 0, u), y, mix(Math.max(fold, arc(y) + 0.6), 60, q)]; }, 1, 50, 14), kit.matter("#dca79c", { grain: 0.9, tone: 0.1, bump: 0.16, soft: 0.5 }));
  kit.add("Citoplasma", slab((u, v, q) => { const y = mix(-wide, wide, v); return [mix(X0, 0, u), y, mix(-120, Math.min(fold, back(y) - 0.6), q)]; }, 1, 50, 16), kit.matter("#dca79c", { grain: 0.9, tone: 0.1, bump: 0.16, soft: 0.5 }));
  kit.add("Núcleo da célula", slab((u, v, q) => { const y = mix(-wide, wide, v); return [mix(X0, -0.25, u), y, mix(Math.min(fold, back(y)), Math.max(fold, arc(y)), q)]; }, 1, 70, 36), kit.matter("#6f58ad", { grain: 0.7, tone: 0.16, bump: 0.2, soft: 0.5 }));
  // Capa dupla do núcleo, interrompida nos poros.
  for (const s of [1, -1]) {
    const line = s > 0 ? arc : back;
    let run: P3[] = [];
    const flush = () => { if (run.length > 2) for (const d of [0, 0.42]) skin.push(...skinLine(run.map((p): P3 => [0.03, p[1], p[2] + s * d]), 0.04)); run = []; };
    for (let y = -51; y <= 51; y += Math.abs(y) < 22 && s > 0 ? 0.25 : 0.5) { if (inPore(y, s)) flush(); else run.push([0.03, y, line(y)]); }
    flush();
  }
  kit.joined("Capa do núcleo", skin, kit.matter("#e7b6c2", { soft: 0.6 }));
  for (const s of [1, -1]) kit.add("Capa do núcleo", surface(10, 110, (u, v) => { const y = mix(-51, 51, v); return [u * X0, y, s > 0 ? arc(y) + 0.42 : back(y) - 0.42]; }), kit.matter("#c793ad", { both: true, soft: 0.6, grain: 2 }));
  for (const s of [1, -1]) for (const h of holes) for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.2832; pores.push({ g: blob([0.2, 0.2, 0.36], 0.15, k, 10, 8).translate(-0.35 + Math.cos(a) * 0.5, s * h + Math.sin(a) * 0.5, s > 0 ? arc(h) + 0.2 : back(h) - 0.2) }); }
  kit.joined("Poro do núcleo", pores, kit.matter("#f0c65a", { soft: 0.6 }));
  for (let i = 0; i < 210; i++) { const y = kit.between(-48, 48); const s = i % 3 ? 1 : -1; if (!inPore(y, s)) ribs.push({ p: [-rnd() * 4, y, s > 0 ? arc(y) + 0.58 : back(y) - 0.58], s: 0.125 }); }
  dots(kit, "Ribossomo", ribs, "#3c4f9e", {}, [9, 7]);
  // Fio de contas: o DNA dá quase duas voltas em cada conta. Encostado na capa ele fica apertado.
  const wind = (c: P3, reach: number, count: number, tight: number, seed: number) => { let p: P3 = [...c], a = seed, b = seed * 1.7; const way: P3[] = []; for (let k = 0; k < count; k++) { a += (rnd() - 0.5) * 1.5; b += (rnd() - 0.5) * 1.3; const n: P3 = [p[0] + Math.sin(b) * tight * 0.6, p[1] + Math.cos(a) * tight, p[2] + Math.sin(a) * tight], d = Math.hypot(n[1] - c[1], n[2] - c[2]); if (d > reach) { a += Math.PI * 0.6; continue; } n[0] = Math.min(0.12, Math.max(-1.4, n[0])); if (n[2] > arc(n[1]) - 0.35) { a += 1.2; continue; } p = n; way.push(p); beads.push({ p, x: [rnd() - 0.5, rnd() - 0.5, rnd() - 0.5], s: [0.036, 0.056, 0.056], c: vary("#ffffff", 0.12, rnd) }); } if (way.length > 3) { const calm = Math.hypot(c[1], c[2]) > 8; thread.push({ g: tube(calm ? way.filter((_, k) => k % 2 === 0) : way, 0.013, calm ? 3 : 4, { cap: 0 }) }); } };
  for (let i = 0; i < 58; i++) { const y = i < 46 ? kit.between(-22, 22) : (i % 2 ? 1 : -1) * kit.between(24, 40), z = i < 20 || i > 45 ? arc(y) - 1.6 - rnd() * 1.4 : kit.between(-17, 9); if ((!inPore(y) || z < 8) && z > fold + 1) { const r = i < 20 ? 1.7 : 1.4 + rnd() * 1.6; dense.push({ g: blob([1.1, r * 1.5, r], 0.24, i, 18, 12).translate(-0.9, y, z) }); wind([0, y, z], r * 1.1, Math.abs(y) < 10 ? 110 : 60, 0.13, i); } }
  // Mais fundo no núcleo e do outro lado da capa, a mesma coisa.
  for (let i = 0; i < 30; i++) { const lining = i < 16, y = lining ? kit.between(-40, 40) : kit.between(-30, 30), z = lining ? back(y) + 1.6 + rnd() * 1.4 : kit.between(-44, -20); if (z > fold + 2 || (lining && inPore(y, -1))) continue; const r = lining ? 1.7 : 1.4 + rnd() * 1.6; dense.push({ g: blob([1.1, r * 1.5, r], 0.24, i + 60, 18, 12).translate(-0.9, y, z) }); wind([0, y, z], r * 1.1, 60, 0.13, i + 60); }
  for (let i = 0; i < 20; i++) wind([0, kit.between(-32, 32), kit.between(-44, -19)], 4.2, 110, 0.19, i * 3 + 200);
  kit.joined("Cromatina apertada", dense, kit.matter("#4c3694", { grain: 1.6, tone: 0.2, bump: 0.35, soft: 0.4 }));
  for (let i = 0; i < 40; i++) { const y = i < 33 ? kit.between(-20, 20) : (i % 2 ? 1 : -1) * kit.between(22, 34), z = kit.between(-16, Math.min(10, arc(y) - 5)); wind([0, y, z], 4.2, Math.hypot(y, z) < 12 ? 190 : 110, 0.19, i * 3); }
  // O fio da chegada passa solto pela origem.
  const own: P3[] = Array.from({ length: 90 }, (_, k): P3 => { const f = (k - 45) * 0.2; return [0.14 - 0.05 * Math.cos(f), f + 0.12 * Math.sin(f * 3.3), 0.7 * Math.sin(f * 0.8) + 0.16 * Math.sin(f * 2.7)]; });
  own.forEach((p, k) => k % 1 === 0 && beads.push({ p, x: [0.3, 1, 0.2 * Math.sin(k)], s: [0.036, 0.056, 0.056] }));
  thread.push({ g: tube(own, 0.013, 5) });
  kit.crowd("Nucleossomo", (fine) => new T.SphereGeometry(1, fine ? 9 : 4, fine ? 7 : 2), kit.matter("#b9a4ec", { soft: 0.7, tone: 0.05, gloss: 0.3 }), beads, 3);
  kit.joined("Fio de DNA", thread, kit.matter("#f2a24c", { soft: 0.7, glow: 0.12 }));
  kit.add("Nucléolo", blob([3, 5.2, 4.4], 0.12, 9, 40, 28).translate(-2.2, 15.5, -8.5), kit.matter("#3a2878", { grain: 1.3, tone: 0.3, bump: 0.5, soft: 0.35 }));
  kit.mark("Nucleossomo", 0.2, own[45][1], own[45][2]); kit.mark("Fio de DNA", 0.18, own[52][1], own[52][2] + 0.03); kit.mark("Cromatina apertada", 0.15, -2.4, arc(-2.4) - 2.0); kit.mark("Poro do núcleo", 0.2, holes[1], arc(holes[1]) + 0.2); kit.mark("Capa do núcleo", 0.08, 1.2, arc(1.2) + 0.2); kit.mark("Nucléolo", 0.8, 15.5, -7); kit.mark("Citoplasma", 0, 3, 16);
  kit.back = "#5b4a7e";
  shellUp(kit, bend.from, bend.to, bend.rise);
  return kit;
}

/** A beira de uma gota de gordura dentro da célula. */
export function gota(kind: "gordura" | "colesterol" = "gordura") {
  const kit = start(821 + kind.length, "#1a130a"), rnd = kit.rnd, fat = kind === "gordura", R = fat ? 90 : 9.5, rim = (y: number, r = R) => Math.sqrt(Math.max(0, r * r - y * y)) - r, face: P2[] = [], tubes: Part[] = [];
  wideFlesh(kit, fat ? "#e6a58f" : "#e3b07d");
  kit.back = fat ? "#8a6a24" : "#5f4630";
  kit.haze = 70;
  if (!fat) dust(kit, "#f4d3bf", 700);
  const own = (r: number, c: P2, full: boolean): P2[] => (full ? round(c, r, 90, 0.004, 2) : [...Array.from({ length: 90 }, (_, i): P2 => { const y = mix(-W, W, i / 89); return [y, rim(y)]; }), [W, -40], [-W, -40]]);
  face.push(...own(R, [0, -R], !fat));
  const oil = kit.matter("#fbd75e", { both: true, soft: 0.85, gloss: 0.9, rough: 0.14, grain: 0.5, tone: 0.05, bump: 0.03 }), film = kit.matter("#b8741f", { soft: 0.5 }), dome = (y: number, z: number, r: number) => surface(14, 40, (u, v) => { const a = u * Math.PI * 0.5, b = v * Math.PI * 2, k = Math.cos(a); return [-Math.sin(a) * r, y + Math.cos(b) * r * k, z + Math.sin(b) * r * k]; });
  kit.add("Gota de gordura", sheet(face, 0.02), oil);
  kit.joined("Capa da gota", [{ g: tube((fat ? face.slice(0, 90) : [...face, face[0]]).map((p): P3 => [0.04, ...p]), 0.075, 6) }], film);
  if (!fat) {
    const more: Part[] = [], rims: Part[] = [];
    for (const [y, z, r] of [[19.5, -4, 8], [-19, -13, 8.4], [-17.5, 9.5, 7], [13.5, 13.5, 6.2], [-1.5, 17.5, 6.6]] as P3[]) { more.push({ g: sheet(round([y, z], r, 60, 0.005, y), 0.02) }); rims.push({ g: tube([...round([y, z], r, 60, 0.005, y), round([y, z], r, 60, 0.005, y)[0]].map((p): P3 => [0.04, ...p]), 0.07, 6) }); }
    kit.joined("Gota de gordura", more, oil); kit.joined("Capa da gota", rims, film);
    // Retículo liso: rede de tubos onde o hormônio é montado.
    for (let i = 0; i < 90; i++) { const y = kit.between(-14, 14), z = kit.between(1.2, 10), a = rnd() * 6.28, l = 1 + rnd() * 2; if (Math.hypot(y - 13.5, z - 13.5) < 7.5 || Math.hypot(y + 17.5, z - 9.5) < 8 || Math.hypot(y + 1.5, z - 17.5) < 7.8) continue; tubes.push({ g: tube(curve([[-0.2, y, z], [0.12, y + Math.cos(a) * l * 0.5, z + Math.sin(a) * l * 0.5], [-0.15, y + Math.cos(a + 0.5) * l, Math.max(1, z + Math.sin(a + 0.5) * l)]], 12), 0.24, 8), c: vary("#ffffff", 0.14, rnd) }); }
    kit.joined("Retículo liso", tubes, kit.matter("#8fb6d8", { soft: 0.6, gloss: 0.3 }));
    mito(kit, [0.05, 6.5, 5.2], [2.4, 4.6, 2.2], 0.4, 3); mito(kit, [0.05, -7.4, 5.4], [2.4, 4.8, 2.3], -0.5, 6); mito(kit, [0.05, 10.8, 3.2], [2, 3.2, 1.9], -1.0, 9);
    kit.mark("Retículo liso", 0.3, tubes.length ? 0.4 : 0, 4.4); kit.mark("Mitocôndria", 0.2, 6.5, 5.2);
  } else {
    // Na célula de gordura sobra só uma casca fina de citoplasma.
    const wall = (d: number): P3[] => Array.from({ length: 90 }, (_, i): P3 => { const y = mix(-W, W, i / 89); return [0.05, y, rim(y) + 7.4 + 0.5 * Math.sin(y * 0.3) + d]; });
    kit.add("Tecido conjuntivo", sheet([...wall(0).map((p): P2 => [p[1], p[2]]), [W, 34], [-W, 34]], 0.04), kit.matter("#ecc3aa", { grain: 1.2, tone: 0.14, soft: 0.5 }));
    kit.joined("Membrana da célula", skinLine(wall(0), 0.05), kit.matter("#6a2338", { soft: 0.4 }));
    mito(kit, [0.06, 8.6, rim(8.6) + 3.4], [2, 5, 2.1], -0.1, 3); mito(kit, [0.06, -9.5, rim(9.5) + 3.6], [2, 5.4, 2.2], 0.12, 6);
    wool(kit, "Colágeno", 120, () => [kit.between(-24, 24), kit.between(9.5, 18)], { long: 5, thin: 0.28, color: "#f4e2c8", swirl: 0.7, x: 0.08 });
    kit.mark("Membrana da célula", 0.1, 1.6, rim(1.6) + 7.6); kit.mark("Mitocôndria", 0.2, 8.6, rim(8.6) + 3.4);
  }
  kit.add("Gota de gordura", dome(0, -R, R * 0.998), oil);
  kit.mark("Gota de gordura", 0.05, 0.6, -3.4); kit.mark("Capa da gota", 0.1, -1.4, rim(-1.4));
  if (fat) beyond(kit, "Gota de gordura", (y) => rim(y) - 14, "#fbd75e", { soft: 0.85, gloss: 0.9, rough: 0.14, grain: 0.5, tone: 0.05, bump: 0.03 }, 0.12);
  else for (const [y, z, r] of [[-3, -31, 9.6], [18, -25, 7.6], [-24, -33, 8.6], [9, -51, 10], [31, -44, 8], [-14, -56, 9]] as P3[]) kit.add("Gota de gordura", surface(8, 40, (u, v) => { const a = v * Math.PI * 2, q = Math.max(0.01, u * r); return [0.03, y + Math.cos(a) * q, z + Math.sin(a) * q]; }), oil);
  shellUp(kit, bend.from, bend.to, bend.rise);
  return kit;
}

/** Fígado por dentro: o estoque de glicogênio entre as mitocôndrias. */
export function glicogenio() {
  const kit = start(831), rnd = kit.rnd, beads: Item[] = [], spots: P2[] = [], tubes: Part[] = [];
  wideFlesh(kit, "#d99478");
  kit.back = "#5b3e32";
  kit.haze = 70;
  dust(kit, "#f0c3a8", 700);
  mito(kit, [0.05, -9.6, 4.6], [2.8, 6.4, 3.4], 0.4, 2); mito(kit, [0.05, 11.2, 6.2], [2.8, 6.2, 3.2], -0.5, 5); mito(kit, [0.05, 9.8, -8.6], [2.8, 6.8, 3.3], 0.3, 8); mito(kit, [0.05, -11.6, -9.2], [2.8, 6, 3.2], -0.4, 3);
  // Rosetas: cada grão grande é um cacho de grãos menores.
  const clear = (p: P2) => [[-9.6, 4.6], [11.2, 6.2], [9.8, -8.6], [-11.6, -9.2]].every(([y, z]) => Math.hypot((p[0] - y) / 7, (p[1] - z) / 4.6) > 1);
  for (const p of honeycomb(23, 14, 1.7, 0.7, rnd)) if (clear(p) && (Math.hypot(...p) < 5 || rnd() < 0.5)) spots.push(p);
  const h = spots.reduce((a, b) => (Math.hypot(...b) < Math.hypot(...a) ? b : a)); h[0] = 0; h[1] = 0;
  for (const [y, z] of spots) { const home = !y && !z, R = home ? 0.72 : 0.35 + rnd() * 0.42, n = Math.round(R * R * R * 120) + 7; for (let k = 0; k < n; k++) { const a = rnd() * 6.283, b = Math.acos(rnd() * 2 - 1), q = R * Math.cbrt(rnd()); beads.push({ p: [Math.min(0.5, 0.2 + Math.sin(b) * Math.cos(a) * q), y + Math.sin(b) * Math.sin(a) * q, z + Math.cos(b) * q], s: 0.125 + rnd() * 0.03, c: vary("#ffffff", 0.16, rnd) }); } if (home) beads.push({ p: [0.62, 0, 0], s: 0.14 }); }
  for (let i = 0; i < 70; i++) { const y = kit.between(-20, 20), z = kit.between(-13, 13), a = rnd() * 6.28, l = 1.6 + rnd() * 2; if (!clear([y, z]) || Math.hypot(y, z) < 2.6) continue; tubes.push({ g: tube(curve([[-0.25, y, z], [0.02, y + Math.cos(a) * l * 0.5, z + Math.sin(a) * l * 0.5], [-0.25, y + Math.cos(a + 0.6) * l, z + Math.sin(a + 0.6) * l]], 12), 0.22, 7), c: vary("#ffffff", 0.14, rnd) }); }
  kit.joined("Retículo liso", tubes, kit.matter("#8fb6d8", { soft: 0.6, gloss: 0.3 }));
  dots(kit, "Glicogênio", beads, "#f7dfa2", { gloss: 0.35 }, [9, 7]);
  for (const o of kit.root.children) o.position.x -= 0.0;
  kit.mark("Glicogênio", 0.7, 0.3, 0.3); kit.mark("Mitocôndria", 0.2, -7.2, 4.4); const t = tubes[0]?.g; if (t) { t.computeBoundingBox(); const c = t.boundingBox!.getCenter(new T.Vector3()); kit.mark("Retículo liso", 0.2, c.y, c.z); }
  kit.mark("Citoplasma", 0, 3.4, -4.2);
  // Mais longe, cada cacho é um grumo só.
  const more: P2[] = [[4, -27], [-22, -24], [25, -22], [-9, -46], [21, -47]];
  for (const [i, [y, z]] of more.entries()) mito(kit, [0.05 + sag(y, z), y, z], [2.8, 6.4, 3.3], 0.5 * Math.sin(i * 2.3), i + 2);
  dots(kit, "Glicogênio", honeycomb(46, 34, 1.9, 0.7, rnd).map(([y, z]) => [y, z - 28] as P2).filter(([y, z]) => (z < -14.5 || Math.abs(y) > 23.5) && rnd() < 0.55 && more.every(([a, b]) => Math.hypot((y - a) / 7.4, (z - b) / 4.8) > 1)).map(([y, z]) => ({ p: [0.1, y, z] as P3, s: 0.4 + rnd() * 0.35, c: vary("#ffffff", 0.16, rnd) })), "#f7dfa2", { pebble: [0.24, 1, 0.4] }, [12, 9]);
  shellUp(kit, bend.from, bend.to, bend.rise);
  return kit;
}

/** O filtro do rim: poros do capilar, membrana basal e os pés dos podócitos. */
export function filtro() {
  const kit = start(841, "#17120a"), rnd = kit.rnd, feet: Part[] = [], rims: Part[] = [], back: Part[] = [], plates: Part[] = [], plateRims: Part[] = [], slit: Item[] = [], pitch = 4.4, gap = 0.42, base = (y: number) => 0.3 * Math.sin(y * 0.16) - 0.0;
  // Pés dos podócitos, lado a lado, com uma fresta estreita entre eles.
  for (let n = -7; n <= 7; n++) {
    const c = n * pitch + pitch / 2, w = (pitch - gap) / 2, h = 5.2 + 1.3 * Math.sin(n * 2.1), line = Array.from({ length: 40 }, (_, i): P2 => { const a = (i / 40) * Math.PI * 2, sq = 1 / (Math.abs(Math.cos(a)) ** 3.4 + Math.abs(Math.sin(a)) ** 3.4) ** (1 / 3.4); return [c + Math.cos(a) * w * sq * (Math.sin(a) > 0 ? 1 - 0.24 * Math.sin(a) : 1), base(c) + 0.1 + h / 2 + (Math.sin(a) * sq * h) / 2]; });
    feet.push({ g: sheet(line, 0.02), c: vary("#ffffff", 0.08, rnd) });
    rims.push(...skinLine(ringOf(line, 0.05), 0.05));
    back.push({ g: surface(12, 40, (u, v) => { const p = line[Math.round(v * 40) % 40]; return [u * X0, p[0] + 1.2 * Math.sin(u * 4 + n * 0.3) * u, p[1]]; }), c: vary("#ffffff", 0.08, rnd) });
    for (let k = 0; k < 40; k++) slit.push({ p: [0.02 - k * 0.42, n * pitch, base(n * pitch) + 0.95], x: [0, 1, 0], s: [gap * 0.5, 0.05, 0.05] });
  }
  kit.joined("Pé do podócito", feet, kit.matter("#8fc0c9", { both: true, grain: 0.9, tone: 0.1, soft: 0.6 }));
  kit.joined("Membrana da célula", rims, kit.matter("#2f5a66", { soft: 0.4 }));
  kit.joined("Pé do podócito", back, kit.matter("#7fb2bd", { both: true, soft: 0.6, gloss: 0.3, grain: 1 }));
  dots(kit, "Fenda de filtração", slit, "#f3d774", { glow: 0.2 });
  // Membrana basal: feltro de colágeno e proteínas.
  const low = (y: number) => base(y) - 3.1;
  kit.add("Membrana basal", slab((u, v, q) => { const y = mix(-W, W, v); return [mix(X0, 0, u), y, mix(low(y), base(y) + 0.08, q)]; }, 1, 80, 1), kit.matter("#d9bd7c", { grain: 1.2, tone: 0.18, bump: 0.35, soft: 0.5 }));
  wool(kit, "Colágeno", 460, () => { const y = kit.between(-24, 24); return [y, kit.between(low(y) + 0.1, base(y) - 0.1)]; }, { long: 0.9, thin: 0.045, color: "#f6e6b8", swirl: 6, x: 0.03 });
  // Endotélio com furos: passa água e tudo o que é pequeno.
  for (let n = -10; n <= 10; n++) { const a = n * 3 - 1.5 + 0.45, b = n * 3 + 1.5 - 0.45, line = Array.from({ length: 28 }, (_, i): P2 => { const t = (i / 28) * Math.PI * 2, sq = 1 / (Math.abs(Math.cos(t)) ** 4 + Math.abs(Math.sin(t)) ** 4) ** 0.25; return [(a + b) / 2 + (Math.cos(t) * sq * (b - a)) / 2, low((a + b) / 2) - 0.62 + Math.sin(t) * sq * 0.42]; }); plates.push({ g: sheet(line, 0.02) }); plateRims.push(...skinLine(ringOf(line, 0.05), 0.045)); }
  kit.joined("Endotélio com poros", plates, kit.matter("#ee9a8c", { both: true, soft: 0.6 }));
  kit.joined("Membrana da célula", plateRims, kit.matter("#8a2f2f", { soft: 0.4 }));
  kit.add("Endotélio com poros", slab((u, v, q) => { const y = mix(-W, W, v); return [mix(X0, -0.02, u), y, low(y) - 0.24 - q * 0.8]; }, 1, 80, 1), kit.matter("#e48b7e", { soft: 0.6, holes: [1.5, 0.45, 0.8] }));
  // Do sangue (embaixo) para o rim (em cima): o que é pequeno passa, a proteína grande fica.
  const seat = Array.from({ length: 170 }, (_, i) => ({ n: Math.floor(kit.between(-5, 6)), f: i / 170, x: kit.between(-3, 0.7), y: rnd() - 0.5, w: rnd() * 6 })), rise = (name: string, color: string, r: number, from: number, to: number) => { const list = seat.slice(from, to), m = kit.many(name, new T.SphereGeometry(r, 8, 6), kit.matter(color, { glow: 0.4, soft: 0.8 }), list.map(() => ({ p: [0, 0, 0] as P3 }))), mat = new T.Matrix4(); kit.ticks.push((t) => { list.forEach((s, i) => { const f = (t * 0.05 + s.f * 7) % 1, z = mix(-11, 11, f), k = smooth((Math.abs(z + 0.4) - 1.4) / 5), pore = Math.round((s.n * pitch) / 3) * 3 + 1.5, lane = z < -3.2 ? pore : s.n * pitch; m.setMatrixAt(i, mat.makeTranslation(mix(0.1, s.x, k), mix(lane, s.n * pitch + s.y * pitch, k) + 0.06 * Math.sin(t * 3 + s.w), z + base(lane))); }); m.instanceMatrix.needsUpdate = true; }); return m; };
  const water = rise("Água", "#8fd6ff", 0.07, 0, 100), urea = rise("Ureia", "#ffe07a", 0.09, 100, 170);
  const big = Array.from({ length: 70 }, (): Item => ({ p: [kit.between(-4, 0.6), kit.between(-20, 20), kit.between(-13, -4.6)], s: 0.19 })), alb = kit.many("Albumina", new T.SphereGeometry(1, 12, 9), kit.matter("#f0a45c", { soft: 0.7, gloss: 0.4 }), big), bm = new T.Matrix4();
  kit.ticks.push((t) => { big.forEach((b, i) => alb.setMatrixAt(i, matrixOf({ ...b, p: [b.p[0], b.p[1] + 0.5 * Math.sin(t * 0.8 + i), b.p[2] + 0.4 * Math.cos(t * 0.7 + i * 2)] }, bm))); alb.instanceMatrix.needsUpdate = true; });
  // A chegada é a fenda entre dois pés.
  const dz = base(0) + 0.95;
  for (const o of kit.root.children) o.position.z -= dz;
  kit.mark("Fenda de filtração", 0.1, 0, 0); kit.mark("Pé do podócito", 0.05, pitch / 2, base(2) + 2.8 - dz); kit.mark("Membrana basal", 0.05, -1.4, base(-1.4) - 1.6 - dz); kit.mark("Endotélio com poros", 0.05, 0, low(0) - 0.62 - dz);
  kit.follow("Água", water, 0.1, -2, 4); kit.follow("Ureia", urea, 0.1, 3, 5); kit.follow("Albumina", alb, 0.2, 2, -7);
  // Embaixo dos furos corre o sangue: o plasma e, logo atrás, uma hemácia.
  kit.back = "#4b1a18";
  kit.haze = 70;
  beyond(kit, "Plasma", (y) => low(y) - 1.2 - dz, "#c9a764", { grain: 0.5, tone: 0.1, bump: 0.05, gloss: 0.3 }, -5);
  beyond(kit, "Hemácia", (y) => -20 - 0.006 * (y - 3) ** 2, "#b3202c", { grain: 1.4, tone: 0.1, bump: 0.2 }, -1);
  shellUp(kit, bend.from, bend.to, bend.rise);
  return kit;
}

/** Entre o ar e o sangue: a parede mais fina do corpo. */
/** O caminho do gás: no pulmão, do ar ao sangue; na placenta, do sangue da mãe ao do bebê. */
export function barreira(kind: "pulmao" | "placenta" = "pulmao") {
  const baby = kind === "placenta", kit = start(baby ? 857 : 853, baby ? "#1f0a0f" : "#101319"), rnd = kit.rnd, wave = (y: number, k = 1) => 0.5 * k * Math.sin(y * 0.17) + 0.14 * k * Math.sin(y * 0.6 + 1), zero = wave(0, 1);
  // De cima para baixo: ar, filme de surfactante, célula do alvéolo, membrana basal, parede do capilar, plasma e hemácia.
  const at = baby ? { film: 15.4, cell: 9.8, base: 4.3, wall: 3.3, plasma: 0.9 } : { film: 5.1, cell: 4.5, base: 3.3, wall: 2.2, plasma: 0.9 }, line = (z: number, k = 1) => (y: number) => z + wave(y, k) - zero * k, block = (name: string, hi: (y: number) => number, lo: (y: number) => number, color: string, look = {}) => kit.add(name, slab((u, v, q) => { const y = mix(-W, W, v); return [mix(X0, 0, u), y, mix(lo(y), hi(y), q)]; }, 1, 110, name === "Hemácia" ? 60 : 1), kit.matter(color, { grain: 1, tone: 0.1, bump: 0.14, soft: 0.55, ...look }));
  if (baby) {
    // Do lado da mãe: dobrinhas em pé, banhadas pelo plasma, e uma hemácia dela passando.
    const rods: Item[] = [];
    for (const [y, x] of honeycomb(22, 5, 1.5, 0.35, rnd)) { const q = x - 5.1; if (q < 0.02) rods.push({ p: [q > -0.9 ? 0 : q, y, line(at.cell)(y) - 0.2], s: [1, 1, (at.film - at.cell) * (0.78 + rnd() * 0.3)], c: vary("#ffffff", 0.1, rnd) }); }
    kit.many("Microvilosidade", tube([[0, 0, 0], [0.05, 0.05, 0.35], [0, 0.1, 0.7], [0.03, 0.05, 0.97]], 0.46, 12, { cap: 0.07 }), kit.matter("#dc9db2", { soft: 0.65, grain: 1.2, tone: 0.08 }), rods);
    block("Sangue da mãe", () => 44, line(at.cell), "#f0cf98", { alpha: 0.24, soft: 1, gloss: 0.4 });
    kit.add("Hemácia", slab((u, v, q) => { const y = mix(-W, W, v), low = 21.5 + 0.012 * (y - 4) ** 2; return [mix(X0, -0.4, u), y, mix(low, 46, q)]; }, 1, 60, 1), kit.matter("#b3202c", { grain: 1.4, tone: 0.1, bump: 0.2 }));
    block("Sinciciotrofoblasto", line(at.cell), line(at.base), "#cf83a0");
    mito(kit, [0.05, -7.5, line(7.2)(-7.5)], [1.4, 3.1, 1.25], 0.1, 4); mito(kit, [0.05, 9.6, line(6.8)(9.6)], [1.4, 2.7, 1.2], -0.12, 4);
  } else {
    block("Surfactante", line(at.film), line(at.cell), "#bfe6f2", { alpha: 0.55, soft: 1, gloss: 0.9, rough: 0.1 });
    block("Pneumócito tipo I", line(at.cell), line(at.base), "#f0b3a4");
  }
  block("Membrana basal", line(at.base), line(at.wall), "#d9bd7c", { grain: 1.6, tone: 0.2 });
  block("Endotélio", line(at.wall), line(at.plasma), "#ee8e80");
  block("Plasma", line(at.plasma), line(-0.02, 1), "#f3dc9a", { alpha: 0.5, soft: 1 });
  block("Hemácia", line(-0.02), () => -96, "#b3202c", { grain: 1.4, tone: 0.1, bump: 0.2 });
  const edges: Part[] = []; for (const z of [at.cell, at.base, at.wall, at.plasma, -0.02]) edges.push(...skinLine(Array.from({ length: 160 }, (_, i): P3 => { const y = mix(-W, W, i / 159); return [0.04, y, line(z)(y)]; }), 0.045));
  kit.joined("Membrana da célula", edges, kit.matter("#6a2338", { soft: 0.4 }));
  // Camada de surfactante: moléculas em pé, uma ao lado da outra.
  if (!baby) dots(kit, "Surfactante", Array.from({ length: 460 }, (_, i) => { const y = -23 + i * 0.1; return { p: [0.0, y, line(at.film)(y) + 0.03] as P3, s: 0.045 }; }), "#f3a45b", {}, [7, 5]);
  const caves: Part[] = []; for (let i = 0; i < 30; i++) { const y = kit.between(-22, 22), up = i % 2 > 0, z = up ? line(at.plasma)(y) + 0.32 : line(at.base)(y) + 0.32; caves.push({ g: tube(ringOf(round([y, z], 0.24, 16)), 0.045, 5) }); }
  kit.joined("Vesícula", caves, kit.matter("#8a2f3a", { soft: 0.5 }));
  specks(kit, "Hemoglobina", Array.from({ length: 5200 }, () => { const y = kit.between(-20, 20); return { p: [0.01, y, mix(-0.12, -13, rnd() ** 1.25) + wave(y) - zero] as P3, s: 0.032, c: vary("#ffffff", 0.2, rnd) }; }), "#ef5a52", { gloss: 0.4 });
  const gas = (name: string, color: string, down: boolean, count: number) => { const list = Array.from({ length: count }, (_, i) => ({ y: kit.between(-15, 15), x: kit.between(-0.2, 1.4), f: (i * 0.618) % 1, w: rnd() * 6 })), pair = join([{ g: new T.SphereGeometry(0.075, 9, 7).translate(0.05, 0, 0) }, { g: new T.SphereGeometry(0.075, 9, 7).translate(-0.05, 0, 0) }]), m = kit.many(name, pair, kit.matter(color, { glow: 0.45, soft: 0.8 }), list.map(() => ({ p: [0, 0, 0] as P3 }))), mat = new T.Matrix4(); kit.ticks.push((t) => { list.forEach((q, i) => { const f = (t * 0.055 + q.f) % 1, z = mix(baby ? 24 : 13, -6, down ? f : 1 - f); m.setMatrixAt(i, mat.makeTranslation(mix(0.12, q.x, smooth((z - 5) / 5)), q.y + 0.25 * Math.sin(t * 1.3 + q.w), z)); }); m.instanceMatrix.needsUpdate = true; }); return m; };
  const o2 = gas("Oxigênio (O₂)", "#ff7f70", true, 90), co2 = gas("Gás carbônico (CO₂)", "#a9c4dc", false, 60);
  // A chegada é na primeira fileira de hemoglobina da hemácia.
  for (const o of kit.root.children) o.position.z += 0.14;
  const mid = (a: number, b: number) => (a + b) / 2;
  if (baby) { kit.mark("Microvilosidade", 0.5, 3.1, 13.2); kit.mark("Sangue da mãe", 0.05, -4.2, 18.4); kit.mark("Sinciciotrofoblasto", 0.05, -1.8, line(7.4)(-1.8)); } else { kit.mark("Surfactante", 0.05, 0.7, line(4.85)(0.7) + 0.14); kit.mark("Pneumócito tipo I", 0.05, -0.8, line(3.9)(-0.8) + 0.14); }
  kit.mark("Membrana basal", 0.05, baby ? 2.6 : 0.5, line(mid(at.base, at.wall))(baby ? 2.6 : 0.5) + 0.14); kit.mark("Endotélio", 0.05, -0.6, line(mid(at.wall, at.plasma))(-0.6) + 0.14); kit.mark("Plasma", 0.02, 0.9, line(0.45)(0.9) + 0.14); kit.mark("Hemoglobina", 0.05, 0, 0); kit.mark("Hemácia", 0.05, -1.4, -3.4);
  kit.follow("Oxigênio (O₂)", o2, 0.2, 1.6, 8); kit.follow("Gás carbônico (CO₂)", co2, 0.2, -2.4, 9);
  kit.back = baby ? "#4a1018" : "#571319";
  kit.haze = 70;
  dots(kit, "Hemoglobina", Array.from({ length: 1500 }, () => ({ p: [0.01, kit.between(-40, 40), mix(-10, -72, rnd())] as P3, s: 0.05 + rnd() * 0.05, c: vary("#ffffff", 0.2, rnd) })), "#e04a45", {}, [5, 4]);
  shellUp(kit, bend.from, bend.to, bend.rise);
  return kit;
}

/** A pilha de discos do bastonete, onde a luz é captada. */
export function discos() {
  const kit = start(859, "#160d12"), rnd = kit.rnd, R = 10, plates: Part[] = [], faces: Part[] = [], edges: Part[] = [], spots: Item[] = [], step = 0.62;
  for (let n = -34; n <= 34; n++) {
    const z = n * step, o: P2[] = pouch(Array.from({ length: 44 }, (_, i): P2 => [mix(-R + 0.5, R - 0.5, i / 43), z + 0.03 * Math.sin(i * 0.4 + n)]), 0.15);
    faces.push({ g: sheet(o, 0.01), c: vary("#ffffff", 0.06, rnd) });
    if (Math.abs(n) < 18) edges.push({ g: tube(ringOf(o), 0.035, 5) });
    for (const s of [-1, 1]) plates.push({ g: surface(5, 26, (u, v) => { const a = Math.PI * (0.5 + v), r = (R - 0.5) * u; return [Math.cos(a) * r, Math.sin(a) * r, z + s * 0.15]; }) });
    plates.push({ g: surface(1, 26, (u, v) => { const a = Math.PI * (0.5 + v), r = R - 0.5; return [Math.cos(a) * r, Math.sin(a) * r, z + mix(-0.15, 0.15, u)]; }) });
    if (Math.abs(n) < 14) for (let i = 0; i < 90; i++) for (const s of [-1, 1]) { const y = kit.between(-R + 0.8, R - 0.8); spots.push({ p: [0.03, y, z + s * 0.15], s: 0.032 }); }
  }
  // O bastonete é comprido: a pilha segue para fora da tela, dos dois lados.
  for (let n = -124; n <= 60; n++) if (Math.abs(n) > 34) { const z = n * step; faces.push({ g: sheet(pouch(Array.from({ length: 24 }, (_, i): P2 => [mix(-R + 0.5, R - 0.5, i / 23), z]), 0.17), 0.01), c: vary("#ffffff", 0.06, rnd) }); }
  kit.back = "#4b2430";
  kit.haze = 70;
  kit.joined("Disco", plates, kit.matter("#d9657a", { both: true, soft: 0.6, grain: 2 }));
  kit.joined("Disco", faces, kit.matter("#f3b3bb", { both: true, soft: 0.6 }));
  kit.joined("Disco", edges, kit.matter("#a5304c", { soft: 0.5 }));
  dots(kit, "Rodopsina", spots, "#ff9d4a", { glow: 0.15 }, [6, 5]);
  const skin = (s: number): P3[] => Array.from({ length: 30 }, (_, i): P3 => [0.04, s * (R + 0.15 + 0.05 * Math.sin(i)), mix(-78, 38, i / 29)]);
  kit.joined("Membrana da célula", [...skinLine(skin(1), 0.05), ...skinLine(skin(-1), 0.05)], kit.matter("#7a3a58", { soft: 0.5 }));
  kit.add("Membrana da célula", surface(40, 40, (u, v) => { const a = Math.PI * (0.5 + v); return [Math.cos(a) * (R + 0.2), Math.sin(a) * (R + 0.2), mix(-78, 38, u)]; }), kit.matter("#e0a0a4", { both: true, soft: 0.6 }));
  // Os vizinhos ao lado.
  for (const y of [-45, -22.5, 22.5, 45]) kit.add("Bastonete", surface(40, 40, (u, v) => { const a = v * Math.PI * 2; return [-1 + Math.cos(a) * R, y + Math.sin(a) * R, mix(-78, 38, u)]; }), kit.matter("#d98a86", { both: true, soft: 0.6, grain: 1 }));
  kit.stream("Luz", new T.SphereGeometry(0.16, 10, 8), kit.matter("#fff3a0", { glow: 1, soft: 1 }), [[1.2, 0.4, 24], [0.6, 0.2, 9], [0.12, 0, 0]], 5, 0.16, { spread: 1.2 });
  const own = spots.filter((s) => Math.abs(s.p[1]) < 0.6).reduce((a, b) => (Math.hypot(b.p[1], b.p[2]) < Math.hypot(a.p[1], a.p[2]) ? b : a)), [dy, dz] = [own.p[1], own.p[2]];
  for (const o of kit.root.children) { o.position.y -= dy; o.position.z -= dz; }
  kit.mark("Rodopsina", 0.06, 0, 0); kit.mark("Disco", 0.04, 1.4, step * 2 - dz); kit.mark("Membrana da célula", 0.1, R + 0.2 - dy, 1.6);
  shellUp(kit, bend.from, bend.to, bend.rise);
  return kit;
}

/** Cristais do esmalte: agulhas finas, em feixes que mudam de direção de um prisma para o outro. */
export function cristais() {
  const kit = start(863, "#7d766a"), rnd = kit.rnd;
  kit.haze = 62;
  const corner = Array.from({ length: 6 }, (_, k): P2 => [Math.cos((k / 6) * Math.PI * 2), Math.sin((k / 6) * Math.PI * 2)]), ends = [0, 1].map(() => ({ pos: [] as number[], nor: [] as number[], col: [] as number[] }));
  /** Um cristal: a ponta cortada, de seis lados, e o corpo que segue para trás. */
  const rod = (to: number, y: number, z: number, a: number, b: number, cut: number, lean: number, c = new T.Color("#ffffff")) => {
    const { pos, nor, col } = ends[to], put = (k: number, back: number, n: P3) => { pos.push(cut - back, y + corner[k % 6][0] * a, z + corner[k % 6][1] * b + lean * back); nor.push(...n); col.push(c.r, c.g, c.b); };
    for (let k = 1; k < 5; k++) for (const q of [0, k, k + 1]) put(q, 0, [1, 0, 0]);
    for (let k = 0; k < 6; k++) { const m = ((k + 0.5) / 6) * Math.PI * 2, ny = Math.cos(m) / a, nz = Math.sin(m) / b, l = Math.hypot(ny, nz), n: P3 = [0, ny / l, nz / l]; put(k, 3, n); put(k + 1, 3, n); put(k + 1, 0, n); put(k, 3, n); put(k + 1, 0, n); put(k, 0, n); }
  };
  // Cada prisma tem uns 5 milésimos de milímetro. Nele os cristais apontam para um lado; na beirada do vizinho, para outro.
  const wide = 50, edge = (y: number) => 7.7 + 0.25 * Math.sin(y * 0.3 + 1), own = { a: 0.28, b: 0.17 };
  rod(0, 0, -own.b * 0.86, own.a, own.b, 0, 0);
  for (const [y, z1] of honeycomb(34, 46, 0.62, 0.3, rnd)) {
    const z = z1 - 24, side = Math.floor((z - edge(y)) / wide), far = z - edge(y) - side * wide, odd = ((side % 2) + 2) % 2;
    if (Math.hypot(y, z + own.b) < 0.5 || far < 0.42 || far > wide - 0.02 || Math.abs(y) > 17 + Math.max(0, -z) * 0.3) continue;
    // As pontas quase se encostam: o esmalte é quase só mineral.
    rod(odd, y, z, 0.29 + rnd() * 0.07, 0.24 + rnd() * 0.05, kit.between(-0.7, 0.25), odd ? 0 : 0.7, vary("#ffffff", 0.14, rnd));
  }
  for (const s of [0, 1]) kit.add("Cristal do esmalte", (() => { const g = new T.BufferGeometry(); for (const [k, v] of [["position", ends[s].pos], ["normal", ends[s].nor], ["color", ends[s].col]] as [string, number[]][]) g.setAttribute(k, new T.Float32BufferAttribute(v, 3)); return g; })(), kit.matter(s ? "#f1ecdd" : "#dfe6ec", { soft: 0.55, gloss: 0.6, rough: 0.2, grain: 2, tone: 0.05 }));
  kit.add("Cristal do esmalte", surface(60, 30, (u, v) => [-1.1, mix(-44, 44, v), mix(-74, 26, u)]), kit.matter("#a79d8a", { both: true, soft: 0.4, grain: 2, pebble: [0.62, 0.8, 0.4] }));
  for (const n of [0, -1]) kit.add("Bainha do prisma", surface(70, 3, (u, v) => { const y = mix(-40, 40, u); return [-0.35, y, edge(y) + n * wide + v * 0.42]; }), kit.matter("#c9a66a", { both: true, grain: 1.4, tone: 0.2, soft: 0.5 }));
  kit.mark("Cristal do esmalte", 0.05, 0.1, -0.1); kit.mark("Bainha do prisma", -0.3, 2, edge(2) + 0.2);
  shellUp(kit, 13, 46, 19);
  return kit;
}

/** Dentro da fibra do cristalino: sem núcleo nem organelas, só proteína transparente. */
export function cristalinoDentro() {
  const kit = start(877, "#0d1518"), rnd = kit.rnd, seam = (z: number) => 7.4 + 0.6 * Math.sin(z * 0.5) + 1.5 * Math.exp(-(((z - 5) / 1.3) ** 2)) - 1.4 * Math.exp(-(((z + 6) / 1.2) ** 2)), balls: Item[] = [];
  for (const s of [0, 1]) kit.add("Citoplasma", slab((u, v, q) => { const z = mix(-96, 40, q), y = s ? mix(seam(z) + 0.12, 60, v) : mix(-60, seam(z) - 0.12, v); return [mix(X0, 0, u), y, z]; }, 1, 26, 150), kit.matter("#b2d2ae", { grain: 0.8, tone: 0.06, bump: 0.1, soft: 0.8, gloss: 0.5, rough: 0.24, dots: [0.205, 0.22] }));
  const skin: Part[] = []; for (const s of [-1, 1]) skin.push(...skinLine(Array.from({ length: 220 }, (_, i): P3 => { const z = mix(-80, 36, i / 219); return [0.04, seam(z) + s * 0.11, z]; }), 0.045));
  kit.joined("Membrana da célula", skin, kit.matter("#8a4a68", { soft: 0.4 }));
  for (const [y, z] of honeycomb(19, 14, 0.205, 0.3, rnd)) if (Math.abs(y - seam(z)) > 0.26 && rnd() > smooth((Math.hypot(y / 19, z / 14) - 0.4) / 0.55)) balls.push({ p: [0.0, y, z], s: 0.082 + rnd() * 0.014, c: vary("#ffffff", 0.14, rnd) });
  const h = balls.reduce((a, b) => (Math.hypot(b.p[1], b.p[2]) < Math.hypot(a.p[1], a.p[2]) ? b : a)); h.p = [0, 0, 0];
  const clear = kit.matter("#bfe3c0", { gloss: 0.6, soft: 0.8, tone: 0.05 }), away = (b: Item) => { const d = Math.hypot(b.p[1], b.p[2]); return d < 0.7 ? 0 : d < 3 ? 1 : 2; };
  for (const [k, g] of [[0, new T.SphereGeometry(1, 14, 10)], [1, dome(7, 9)], [2, dome(3, 4)]] as const) kit.many("Cristalina", g, clear, balls.filter((b) => away(b) === k));
  kit.mark("Cristalina", 0.09, 0.02, 0.02); kit.mark("Membrana da célula", 0.08, seam(1.6), 1.6);
  kit.back = "#47584a";
  kit.haze = 70;
  shellUp(kit, bend.from, bend.to, bend.rise);
  return kit;
}

/** Fiozinhos de fibrilina dentro do fio que segura a lente do olho. */
export function microfibrilas() {
  const kit = start(983, "#0c1419"), rnd = kit.rnd, wires: Part[] = [], knots: Item[] = [], arc = (y: number) => -(y * y) / 26;
  // A superfície do feixe é curva; os fiozinhos correm em Z, lado a lado, com nós a cada pedaço.
  const lay = (x: number, y: number, end: number, sides: number, front: boolean) => {
    const a = rnd() * 6.3, w = front ? 0.012 : 0.03, at = (z: number): P3 => [x + w * Math.sin(z * 0.5 + a) - w * Math.sin(a), y + w * Math.sin(z * 0.37 + a * 2) - w * Math.sin(a * 2), z];
    wires.push({ g: tube(Array.from({ length: 7 }, (_, k) => at(mix(-26, end, k / 6))), 0.055, sides, { cap: sides > 4 ? 0.5 : 0 }), c: vary("#ffffff", 0.16, rnd) });
    if (front) for (let z = -8.96 + (Math.round(y * 6) % 3) * 0.08; z < end - 0.1; z += 0.56) knots.push({ p: at(z), s: [0.082, 0.082, 0.072] });
  };
  for (const [y, q] of honeycomb(6.4, 2.2, 0.17, 0.2, rnd)) {
    const x = q - 2.2 + arc(y) - 0.06;
    if (Math.hypot(x + 0.055, y) < 0.15) continue;
    lay(x, y, kit.between(0.5, 2.4), x < arc(y) - 0.4 || Math.abs(y) > 4.4 ? 3 : Math.abs(y) < 1 ? 6 : 5, x > arc(y) - 0.42 && Math.abs(y) < 5);
  }
  lay(-0.08, 0, 11, 14, true);
  kit.joined("Microfibrila", wires, kit.matter("#d6e2e8", { soft: 0.7, gloss: 0.35, rough: 0.35, grain: 3, tone: 0.05 }));
  const bead = kit.matter("#a9c9e0", { soft: 0.6, gloss: 0.35, tone: 0.06 }), reach = (i: Item) => { const d = Math.hypot(...i.p); return d < 1.2 ? 0 : d < 5 ? 1 : 2; };
  for (const [k, w, h] of [[0, 10, 7], [1, 8, 4], [2, 6, 3]]) { const list = knots.filter((i) => reach(i) === k); if (list.length) kit.many("Microfibrila", new T.SphereGeometry(1, w, h), bead, list); }
  kit.mark("Microfibrila", 0, 0, 0.28);
  return kit;
}

/** Gel de açúcar e água: o que dá corpo ao humor vítreo e ao líquido da articulação. */
export function geleia(kind: "vitreo" | "sinovia" | "humor" = "vitreo") {
  const kit = start(881 + kind.length, kind === "sinovia" ? "#1a1408" : "#0b181e"), rnd = kit.rnd, cords: Part[] = [], threads: Part[] = [];
  if (kind === "vitreo") for (let i = 0; i < 150; i++) { const a = rnd() * 6.283, c: P3 = i < 46 ? [-1 - rnd() * 18, kit.between(-24, 24), kit.between(-16, 16)] : [-1 - rnd() * 18, kit.between(-40, 40), kit.between(-70, 24)], d: P3 = [0.2 * (rnd() - 0.5), Math.cos(a), Math.sin(a)]; cords.push({ g: tube(curve([-1, -0.4, 0.3, 1].map((k): P3 => [c[0] + d[0] * k * 34, c[1] + d[1] * k * 34 + 0.8 * Math.sin(k * 3 + i), c[2] + d[2] * k * 34 + 0.8 * Math.cos(k * 2 + i)]), i < 46 ? 40 : 18), 0.075 + rnd() * 0.04, 7), c: vary("#ffffff", 0.14, rnd) }); }
  if (cords.length) { kit.joined("Fibra de colágeno", cords, kit.matter("#f1f4ee", { soft: 0.7, lines: ["x", 0.3, 0.2] })); }
  const chain = (c: P3, l: number, seed: number, n = 90): P3[] => { let a = seed, b = seed * 1.3, p = c; return Array.from({ length: n }, () => { a += (rnd() - 0.5) * 0.7; b += (rnd() - 0.5) * 0.6; p = [Math.min(0.6, p[0] + Math.sin(b) * l * 0.6), p[1] + Math.cos(a) * l, p[2] + Math.sin(a) * l]; return p; }); };
  if (kind !== "humor") {
    for (let i = 0; i < (kind === "sinovia" ? 190 : 130); i++) threads.push({ g: tube(chain([-rnd() * 16, kit.between(-22, 22), kit.between(-15, 15)], 0.34, i), 0.026, 4, { cap: 0 }), c: vary("#ffffff", 0.2, rnd) });
    for (let i = 0; i < 260; i++) threads.push({ g: tube(chain([-rnd() * 14, kit.between(-38, 38), kit.between(-66, -12)], 0.9, i, 30), 0.034, 3, { cap: 0 }), c: vary("#ffffff", 0.2, rnd) });
    const own = chain([0, 0, 0], 0.22, 0.4, 70), back = chain([0, 0, 0], 0.22, 3.4, 70).reverse(); threads.push({ g: tube([...back, ...own], 0.028, 7) });
    kit.joined("Ácido hialurônico", threads, kit.matter("#f3c667", { soft: 0.8, glow: 0.12 }));
    kit.mark("Ácido hialurônico", 0.05, 0.02, 0.02);
  }
  const move = (name: string, color: string, r: number, count: number) => { const items = Array.from({ length: count }, (): Item => ({ p: [kit.between(-14, 1), kit.between(-24, 24), kit.between(-16, 16)] })), m = kit.many(name, new T.SphereGeometry(r, 7, 5), kit.matter(color, { soft: 0.8, glow: 0.3 }), items), mat = new T.Matrix4(); kit.ticks.push((t) => { for (let i = 0; i < items.length; i += 2) { const p = items[i].p; m.setMatrixAt(i, mat.makeTranslation(p[0] + 0.3 * Math.sin(t * 0.9 + i), p[1] + 0.3 * Math.cos(t * 0.7 + i * 2), p[2] + 0.3 * Math.sin(t * 0.8 + i * 3))); } m.instanceMatrix.needsUpdate = true; }); kit.follow(name, m, 0.2, kit.between(-3, 3), kit.between(-2, 2)); };
  move("Água", "#a9dcf5", 0.05, 1500);
  if (kind === "humor") { move("Glicose", "#f7f2e6", 0.075, 260); move("Oxigênio (O₂)", "#ff8a7c", 0.065, 160); }
  move("Proteína dissolvida", "#7fb4e8", 0.12, kind === "humor" ? 26 : 70);
  if (cords.length) { const c = cords[0].g; c.computeBoundingBox(); kit.mark("Fibra de colágeno", -1, 3, 2); const best = cords.map((q) => { const p = q.g.attributes.position, v = new T.Vector3(); let d = 1e9, out = new T.Vector3(); for (let i = 0; i < p.count; i += 5) { v.fromBufferAttribute(p, i); const e = Math.hypot(v.x * 0.7, v.y - 3, v.z - 2); if (e < d) { d = e; out = v.clone(); } } return { d, out }; }).reduce((a, b) => (b.d < a.d ? b : a)); kit.marks[kit.marks.length - 1].p = [best.out.x, best.out.y, best.out.z]; }
  kit.back = kind === "sinovia" ? "#5b4a26" : "#2f4d58";
  kit.haze = 80;
  shellUp(kit, bend.from, bend.to, bend.rise);
  return kit;
}
