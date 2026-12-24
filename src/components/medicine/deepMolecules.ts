import * as T from "three";
import { bondsOf, crystal, dashes, elements, molecule, point, settle, type Atom3 } from "./deepAtoms";
import { collagenStep, moleculeData } from "./deepMoleculeData";
import { Kit, mix, random, smooth, tube, type P3 } from "./deepKit";

export type MoleculeName = keyof typeof moleculeData;
/** Átomos de uma molécula montada, em ångströms. */
export const atomsOf = (name: MoleculeName): Atom3[] => moleculeData[name].split(" ").map((s) => {
  const m = /^([A-Z]+)(-?\d+),(-?\d+),(-?\d+)$/.exec(s)!;
  return { e: m[1], p: [+m[2] / 100, +m[3] / 100, +m[4] / 100] };
});
const near = (a: P3, b: P3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** Gira (radianos) e leva um conjunto de átomos para outro lugar. */
export function moved(atoms: Atom3[], [x, y, z]: P3, turn: P3 = [0, 0, 0], about: P3 = [0, 0, 0]) {
  const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(...turn)), v = new T.Vector3();
  return atoms.map((a) => { v.set(a.p[0] - about[0], a.p[1] - about[1], a.p[2] - about[2]).applyMatrix4(m); return { e: a.e, p: [v.x + x, v.y + y, v.z + z] as P3 }; });
}
const neighbors = (atoms: Atom3[]) => { const out = atoms.map(() => [] as number[]); for (const [i, j] of bondsOf(atoms)) { out[i].push(j); out[j].push(i); } return out; };

/** Moléculas de água soltas, sem encostar no que já está na cena. */
export function waters(busy: Atom3[], box: [P3, P3], count: number, seed = 5, gap = 2.7): Atom3[] {
  const rnd = random(seed), out: Atom3[] = [], cores: P3[] = [], heavy = busy.filter((a) => a.e !== "H");
  for (let tries = 0; tries < count * 14 && cores.length < count; tries++) {
    const o = [0, 1, 2].map((k) => mix(box[0][k], box[1][k], rnd())) as P3;
    if (cores.some((c) => near(c, o) < gap) || heavy.some((a) => near(a.p, o) < gap + 0.2)) continue;
    cores.push(o);
    const q = new T.Quaternion(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize();
    // H–O–H: 104,5 graus.
    out.push({ e: "O", p: o }, ...[-1, 1].map((s): Atom3 => { const v = new T.Vector3(Math.sin(0.912) * s, Math.cos(0.912), 0).multiplyScalar(0.96).applyQuaternion(q); return { e: "H", p: [o[0] + v.x, o[1] + v.y, o[2] + v.z] }; }));
  }
  return out;
}
/** Água com um leve balanço, para a cena não parecer congelada. */
function sea(kit: Kit, atoms: Atom3[], amount = 0.16) {
  const g = new T.Group();
  kit.root.add(g);
  molecule(kit, atoms, { size: 0.85, parent: g, detail: atoms.length > 500 ? 0 : 1 });
  kit.ticks.push((t) => g.position.set(amount * Math.sin(t * 0.9), amount * Math.cos(t * 0.7), amount * Math.sin(t * 0.5)));
  return g;
}
function base(seed: number, back = "#0a121b", haze = 30) {
  const kit = new Kit(seed);
  kit.unit = 1e-10;
  kit.haze = haze;
  kit.back = back;
  return kit;
}
/** De que lado a chegada fica mais livre: -1 pede meia-volta em torno da vertical. */
const openSide = (l: P3[]) => { const c = [0, 0]; for (const [x, y, z] of l) if (Math.abs(z) > 1 && Math.hypot(x, y) < 2.5 + Math.abs(z) * 0.7) c[z > 0 ? 0 : 1]++; return c[0] <= c[1] ? 1 : -1; };
/** Põe o átomo escolhido na origem. */
const center = (atoms: Atom3[], index: number) => atoms.map((a) => ({ e: a.e, p: [a.p[0] - atoms[index].p[0], a.p[1] - atoms[index].p[1], a.p[2] - atoms[index].p[2]] as P3 }));
const inFront = (atoms: Atom3[], e: string) => atoms.reduce((q, a, i) => (a.e === e && (q < 0 || a.p[2] - 0.12 * Math.hypot(a.p[0], a.p[1]) > atoms[q].p[2] - 0.12 * Math.hypot(atoms[q].p[0], atoms[q].p[1])) ? i : q), -1);

/** Uma molécula pequena solta na água: glicose, glutamato, ureia, hormônios. Unidade: 1 Å. */
export function solta(name: MoleculeName, focus: string, label: string, notes: [name: string, find: (atoms: Atom3[], links: number[][]) => number][] = [], count = 90) {
  const kit = base(name.length * 7 + 3), raw = moved(atomsOf(name), [0, 0, 0], [0.35, 0.3, 0]), own = center(raw, inFront(raw, focus)), links = neighbors(own);
  molecule(kit, own);
  // Outras iguais ao fundo, para mostrar que nunca é uma só.
  const others = [moved(own, [-15, 8, -13], [1.1, 0.4, 2]), moved(own, [14, -9, -16], [2.1, 1.2, 0.6]), moved(own, [4, 14, -22], [0.4, 2.2, 1])];
  others.forEach((o) => molecule(kit, o, { detail: 1 }));
  const wet = waters([...own, ...others.flat()], [[-20, -14, -20], [20, 14, 7]], count);
  // Nada na frente do átomo de chegada.
  const clear: Atom3[] = [];
  for (let i = 0; i < wet.length; i += 3) if (!(wet[i].p[2] > 0.5 && Math.hypot(wet[i].p[0], wet[i].p[1]) < 3 + wet[i].p[2] * 0.9)) clear.push(...wet.slice(i, i + 3));
  sea(kit, clear);
  kit.mark(elements[focus].name, 0, 0, 0);
  const c = own.filter((a) => a.e !== "H").reduce((q, a) => [q[0] + a.p[0], q[1] + a.p[1], q[2] + a.p[2]] as P3, [0, 0, 0] as P3), n = own.filter((a) => a.e !== "H").length;
  kit.mark(label, c[0] / n, c[1] / n + 1.6, c[2] / n);
  for (const [text, find] of notes) { const i = find(own, links); if (i >= 0) kit.mark(text, ...own[i].p); }
  const w = clear.findIndex((a, i) => a.e === "O" && Math.hypot(...a.p) > 4 && a.p[2] > -4 && i > 6);
  if (w >= 0) kit.mark("Água", ...clear[w].p);
  return kit;
}
const has = (atoms: Atom3[], links: number[][], i: number, e: string) => links[i].filter((j) => atoms[j].e === e).length;
/** Carboxila: carbono com dois oxigênios. */
const acid = (atoms: Atom3[], links: number[][]) => atoms.findIndex((a, i) => a.e === "C" && has(atoms, links, i, "O") === 2 && has(atoms, links, i, "C") === 1);
const amine = (atoms: Atom3[]) => atoms.findIndex((a) => a.e === "N");

export const glicose = () => solta("glicose", "O", "Glicose", [["Carbono", (a) => a.findIndex((q) => q.e === "C")]]);
export const glutamato = () => solta("glutamato", "N", "Glutamato", [["Grupo ácido", acid]]);
export const ureia = () => solta("ureia", "N", "Ureia", [["Oxigênio", (a) => a.findIndex((q) => q.e === "O")]], 130);
export const tiroxina = () => solta("tiroxina", "I", "Tiroxina (T4)", [["Grupo ácido", acid], ["Nitrogênio", amine]]);
export const cortisol = () => solta("cortisol", "O", "Cortisol", [["Carbono", (a, l) => a.findIndex((q, i) => q.e === "C" && l[i].length === 4 && has(a, l, i, "C") === 4)]]);
export const melatonina = () => solta("melatonina", "N", "Melatonina", [["Oxigênio", (a) => a.findIndex((q) => q.e === "O")]]);

/** Água pura, presa por pontes de hidrogênio que se formam e se soltam. Unidade: 1 Å. */
export function agua() {
  const kit = base(31, "#08131d"), first: Atom3[] = [{ e: "O", p: [0, 0, 0] }, { e: "H", p: [0.76, -0.55, 0.2] }, { e: "H", p: [-0.76, -0.55, 0.2] }];
  molecule(kit, first);
  // Vizinhas no lugar certo para formar ponte: 2,8 Å entre oxigênios.
  const round: Atom3[] = [], pairs: [P3, P3][] = [];
  for (const [d, gives] of [[[0.79, -0.57, 0.2], true], [[-0.79, -0.57, 0.2], true], [[0, 0.62, 0.78], false], [[0, 0.62, -0.78], false]] as [P3, boolean][]) {
    const l = Math.hypot(...d), o: P3 = [(d[0] / l) * 2.8, (d[1] / l) * 2.8, (d[2] / l) * 2.8], w = moved(first, o, gives ? [2.4, 0.6, d[0]] : [d[2] > 0 ? 0.4 : -2.4, 0.8, 0.3]);
    if (!gives) w[1].p = [o[0] - (d[0] / l) * 0.96, o[1] - (d[1] / l) * 0.96, o[2] - (d[2] / l) * 0.96];
    if (!gives) { const v = new T.Vector3(...d).normalize(), x = new T.Vector3(1, 0, 0), u = v.clone().multiplyScalar(Math.cos(1.824) * -0.96).addScaledVector(x, Math.sin(1.824) * 0.96); w[2].p = [o[0] + u.x, o[1] + u.y, o[2] + u.z]; }
    round.push(...w);
    pairs.push(gives ? [first[d[0] > 0 ? 1 : 2].p, o] : [w[1].p, [0, 0, 0]]);
  }
  molecule(kit, round);
  dashes(kit, "Ponte de hidrogênio", pairs);
  const wet = waters([...first, ...round], [[-20, -14, -22], [20, 14, 8]], 330), clear: Atom3[] = [];
  for (let i = 0; i < wet.length; i += 3) if (!(wet[i].p[2] > 0.5 && Math.hypot(wet[i].p[0], wet[i].p[1]) < 4 + wet[i].p[2] * 0.9)) clear.push(...wet.slice(i, i + 3));
  sea(kit, clear, 0.22);
  kit.mark("Oxigênio", 0, 0, 0);
  kit.mark("Hidrogênio", ...first[1].p);
  kit.mark("Ponte de hidrogênio", ...([0, 1, 2].map((k) => (pairs[0][0][k] + pairs[0][1][k]) / 2) as P3));
  return kit;
}

/** Sódio: um átomo que perdeu um elétron, cercado de água. Unidade: 1 Å. */
export function sodio() {
  const kit = base(37, "#0b1020"), shell: Atom3[] = [];
  kit.many("Sódio (Na⁺)", new T.SphereGeometry(0.95, 40, 28), kit.matter(elements.NA.color, { soft: 0.7, gloss: 0.6, tone: 0, bump: 0 }), [{ p: [0, 0, 0] }]);
  // Seis águas em volta, com o oxigênio (lado negativo) virado para o sódio: 2,4 Å.
  const dirs: P3[] = [[1, 0.1, 0.1], [-1, 0.05, 0.12], [0.05, 1, -0.1], [-0.08, -1, 0.08], [0.55, 0.3, 1.1], [0.1, -0.1, -1]];
  dirs.forEach((d, i) => {
    const v = new T.Vector3(...d).normalize(), s = new T.Vector3(0.3 + i, 1.7, -0.6 * i).cross(v).normalize(), o = v.clone().multiplyScalar(2.4);
    shell.push({ e: "O", p: [o.x, o.y, o.z] });
    for (const k of [-1, 1]) { const h = o.clone().addScaledVector(v, 0.588).addScaledVector(s, 0.759 * k); shell.push({ e: "H", p: [h.x, h.y, h.z] }); }
  });
  const g = new T.Group();
  kit.root.add(g);
  molecule(kit, shell, { parent: g });
  dashes(kit, "Atração elétrica", dirs.map((_, i): [P3, P3] => [[0, 0, 0], shell[i * 3].p]), "#c9a4ff", g);
  kit.ticks.push((t) => g.rotation.set(0.05 * Math.sin(t * 0.8), 0.07 * Math.sin(t * 0.6), 0));
  const wet = waters([{ e: "NA", p: [0, 0, 0] }, ...shell], [[-20, -14, -22], [20, 14, 8]], 230, 8), clear: Atom3[] = [];
  for (let i = 0; i < wet.length; i += 3) if (!(wet[i].p[2] > 0.5 && Math.hypot(wet[i].p[0], wet[i].p[1]) < 4.5 + wet[i].p[2])) clear.push(...wet.slice(i, i + 3));
  sea(kit, clear);
  kit.many("Sódio (Na⁺)", new T.SphereGeometry(0.95, 24, 16), kit.matter(elements.NA.color, { soft: 0.7, gloss: 0.6, tone: 0, bump: 0 }), ([[-13, 6, -9], [12, -8, -12], [9, 10, -18]] as P3[]).map((p) => ({ p })));
  kit.mark("Sódio (Na⁺)", 0, 0, 0);
  kit.mark("Água", ...shell[0].p);
  return kit;
}

/** Ácido do estômago: H₃O⁺ e Cl⁻ na água. O próton pula de uma água para a outra. Unidade: 1 Å. */
export function acido() {
  const kit = base(41, "#17100c"), pyramid = (c: P3, turn: P3): Atom3[] => moved([{ e: "O", p: [0, 0, 0] }, ...[0, 1, 2].map((i): Atom3 => ({ e: "H", p: [0.92 * Math.cos(i * 2.094), 0.92 * Math.sin(i * 2.094), -0.33] }))], c, turn);
  const mine = pyramid([-4.4, -2.2, 0.6], [0.5, 0.2, 0]), more = [pyramid([-9, 6, -6], [1, 2, 0]), pyramid([10, -5, -8], [2, 1, 1]), pyramid([6, 9, -14], [0, 1, 3]), pyramid([-12, -7, -12], [1, 0, 2])].flat();
  molecule(kit, mine);
  molecule(kit, more);
  const salts: P3[] = [[0, 0, 0], [6.4, -6.2, -5], [-3, 9, -9], [13, 3, -12], [-15, 2, -14], [8, -9, -13]];
  kit.many("Cloreto (Cl⁻)", new T.SphereGeometry(1.35, 36, 24), kit.matter(elements.CL.color, { soft: 0.7, gloss: 0.6, tone: 0, bump: 0 }), salts.map((p) => ({ p })));
  const wet = waters([...mine, ...more, ...salts.map((p): Atom3 => ({ e: "CL", p }))], [[-20, -14, -22], [20, 14, 8]], 210, 12), clear: Atom3[] = [];
  for (let i = 0; i < wet.length; i += 3) if (!(wet[i].p[2] > 0.5 && Math.hypot(wet[i].p[0], wet[i].p[1]) < 4 + wet[i].p[2]) && !salts.some((s) => near(s, wet[i].p) < 3.1)) clear.push(...wet.slice(i, i + 3));
  sea(kit, clear);
  kit.mark("Hidrogênio (H⁺)", ...mine[1].p);
  kit.mark("Oxigênio", ...mine[0].p);
  kit.mark("Cloreto (Cl⁻)", 0, 0, 0);
  return kit;
}

/** Fosfolipídios em fila: cabeça com fósforo na água, caudas de gordura para dentro. Unidade: 1 Å. */
export function fosfolipidio() {
  const kit = base(43, "#0d121a", 44), raw = atomsOf("fosfolipidio"), p = raw.find((a) => a.e === "P")!.p, tails = raw.filter((a) => a.e === "C"), low = tails.reduce((q, a) => q.map((v, k) => v + a.p[k] / tails.length) as P3, [0, 0, 0] as P3);
  // Em pé: a cabeça para cima (+Y na tela), as caudas para baixo.
  const up = new T.Vector3(p[0] - low[0], p[1] - low[1], p[2] - low[2]).normalize(), q = new T.Quaternion().setFromUnitVectors(up, new T.Vector3(0, 1, 0)), v = new T.Vector3(), own = raw.map((a): Atom3 => { v.set(a.p[0] - p[0], a.p[1] - p[1], a.p[2] - p[2]).applyQuaternion(q); return { e: a.e, p: [v.x, v.y, v.z] }; });
  const bed: Atom3[] = [], rnd = random(4), deep = Math.min(...own.map((a) => a.p[1]));
  molecule(kit, own);
  // Um lipídio a cada 65 Å² em cada folheto: a distância medida em membranas.
  const step = 8.2;
  for (let i = -3; i <= 3; i++) for (let k = -3; k <= 0; k++) for (const side of [1, -1]) {
    if (side > 0 && !i && !k) continue;
    const spin = rnd() * 6.283, x = i * step + (k % 2) * step * 0.5 + rnd() * 0.8, z = k * step + rnd() * 0.8, one = moved(own, [0, 0, 0], [0, spin, 0]);
    bed.push(...one.map((a): Atom3 => ({ e: a.e, p: [x + a.p[0], side > 0 ? a.p[1] + (rnd() - 0.5) * 0.02 : 2 * deep - 1.5 - a.p[1], z + a.p[2]] })).filter((a) => a.e !== "H" || k > -2));
  }
  const front = bed.filter((a) => a.p[2] > -9 && a.p[1] > deep), close = front.filter((a) => a.p[2] > -5 && Math.abs(a.p[0]) < 13);
  molecule(kit, close, { detail: 1 });
  molecule(kit, front.filter((a) => !close.includes(a)), { detail: 0 });
  molecule(kit, bed.filter((a) => !front.includes(a) && a.e !== "H"), { stick: 0.2, detail: 0 });
  const top = waters([...own, ...bed.filter((a) => a.p[1] > -9)], [[-26, 2, -24], [26, 17, 9]], 260, 6), foot = waters(bed.filter((a) => a.p[1] < deep), [[-26, 2 * deep - 17, -24], [26, 2 * deep - 3, 9]], 120, 9), clear: Atom3[] = [];
  for (let i = 0; i < top.length; i += 3) if (!(top[i].p[2] > 0.5 && Math.hypot(top[i].p[0], top[i].p[1]) < 4 + top[i].p[2])) clear.push(...top.slice(i, i + 3));
  sea(kit, [...clear, ...foot]);
  const links = neighbors(own), n = own.find((a) => a.e === "N")!.p, kink = own.findIndex((a, i) => a.e === "C" && links[i].length === 3 && has(own, links, i, "O") === 0);
  kit.mark("Fósforo", 0, 0, 0);
  kit.mark("Colina (cabeça)", ...n);
  kit.mark("Cauda de gordura", ...own[kink > 0 ? kink : 4].p);
  kit.mark("Água", ...(clear.find((a) => a.e === "O" && a.p[0] > 3 && a.p[1] < 9) ?? clear[0]).p);
  return kit;
}

/** Gordura: triglicerídeos apertados, sem água entre eles. Unidade: 1 Å. */
export function triglicerideo() {
  const kit = base(47, "#191408", 40), raw = atomsOf("triglicerideo"), links = neighbors(raw), mid = raw.findIndex((a, i) => a.e === "C" && has(raw, links, i, "O") === 1 && has(raw, links, i, "C") === 2 && has(raw, links, i, "H") === 1), oxygen = links[mid].find((i) => raw[i].e === "O")!;
  const own = center(raw, oxygen), rnd = random(11);
  molecule(kit, own);
  const bed: Atom3[] = [];
  for (let k = 0; k < 4; k++) for (let j = -3; j <= 3; j++) {
    const z = -6.2 - k * 5.2, one = moved(own, [(rnd() - 0.5) * 26, j * 7.4 + (k % 2) * 3.7, z], [rnd() * 0.5 + k, 0, (rnd() - 0.5) * 0.25 + (k % 2 ? Math.PI : 0)]);
    bed.push(...one.filter((a) => a.e !== "H" || k < 1));
  }
  const g = new T.Group();
  kit.root.add(g);
  molecule(kit, bed.filter((a) => a.p[2] > -9), { parent: g, detail: 1 });
  molecule(kit, bed.filter((a) => a.p[2] <= -9), { parent: g, detail: 0 });
  kit.ticks.push((t) => g.position.set(0.2 * Math.sin(t * 0.5), 0.15 * Math.cos(t * 0.6), 0));
  kit.mark("Oxigênio", 0, 0, 0);
  kit.mark("Glicerol", ...center(raw, oxygen)[mid].p);
  const kink = own.findIndex((a, i) => a.e === "C" && links[i].length === 3 && has(own, links, i, "O") === 0);
  kit.mark("Dobra da gordura insaturada", ...own[kink].p);
  const end = own.reduce((q, a, i) => (a.e === "C" && a.p[0] < own[q].p[0] ? i : q), 0);
  kit.mark("Cauda de gordura", ...own[end].p);
  return kit;
}

/** Tripla hélice do colágeno, átomo por átomo. Unidade: 1 Å. */
export function triplaHelice() {
  const kit = base(53, "#120e0c", 30), unit = atomsOf("colageno"), strands: Atom3[][] = [[], [], []], colors = ["#e7a15d", "#8fb7e6", "#b9d48a"];
  for (let n = -10; n <= 10; n++) {
    const a = T.MathUtils.degToRad(collagenStep.turn * n), c = Math.cos(a), s = Math.sin(a);
    strands[((n % 3) + 3) % 3].push(...unit.map((q): Atom3 => ({ e: q.e, p: [q.p[0] + collagenStep.rise * n, q.p[1] * c - q.p[2] * s, q.p[1] * s + q.p[2] * c] })));
  }
  // Gira para o oxigênio da hidroxiprolina ficar de frente e leva-o à origem.
  const all = strands.flat(), li = neighbors(all), hyp = all.map((_, i) => i).filter((i) => all[i].e === "O" && has(all, li, i, "H") === 1 && Math.abs(all[i].p[0]) < 5)[0], a0 = Math.atan2(all[hyp].p[1], all[hyp].p[2]), at = moved([all[hyp]], [0, 0, 0], [a0, 0, 0])[0].p;
  const put = (l: Atom3[]) => moved(l, [-at[0], -at[1], -at[2]], [a0, 0, 0]);
  const placed = strands.map(put);
  placed.forEach((l, i) => { molecule(kit, l.filter((a) => Math.abs(a.p[0]) < 9), { tint: colors[i] }); molecule(kit, l.filter((a) => Math.abs(a.p[0]) >= 8), { tint: colors[i], detail: 0 }); });
  // Pontes de hidrogênio que seguram as três cadeias: N–H da glicina com C=O da prolina.
  const flat = placed.flat(), pairs: [P3, P3][] = [], link = neighbors(flat);
  flat.forEach((h, i) => { if (h.e !== "H" || flat[link[i][0]]?.e !== "N") return; flat.forEach((o, j) => { if (o.e === "O" && near(h.p, o.p) < 2.25 && near(h.p, o.p) > 1.5) pairs.push([h.p, o.p]); }); });
  dashes(kit, "Ponte de hidrogênio", pairs);
  const wet = waters(flat, [[-26, -15, -20], [26, 13, 8]], 150, 3), clear: Atom3[] = [];
  for (let i = 0; i < wet.length; i += 3) if (!(wet[i].p[2] > -3 && Math.hypot(wet[i].p[0], wet[i].p[1]) < 5 + wet[i].p[2] * 0.8)) clear.push(...wet.slice(i, i + 3));
  sea(kit, clear);
  const gly = flat.findIndex((a, i) => a.e === "N" && has(flat, link, i, "H") === 1 && Math.abs(a.p[0]) < 6), ring = flat.findIndex((a, i) => a.e === "C" && has(flat, link, i, "C") === 2 && has(flat, link, i, "H") === 2 && Math.abs(a.p[0]) < 7 && a.p[2] > -6);
  kit.mark("Oxigênio", 0, 0, 0);
  if (gly >= 0) kit.mark("Glicina", ...flat[gly].p);
  if (ring >= 0) kit.mark("Prolina", ...flat[ring].p);
  if (pairs[0]) { const m = pairs.reduce((q, b) => (Math.hypot(...b[0]) < Math.hypot(...q[0]) ? b : q)); kit.mark("Ponte de hidrogênio", (m[0][0] + m[1][0]) / 2, (m[0][1] + m[1][1]) / 2, (m[0][2] + m[1][2]) / 2); }
  return kit;
}

/** Cristal que endurece osso e dente: hidroxiapatita, Ca₁₀(PO₄)₆(OH)₂. Unidade: 1 Å. */
export function apatitaAtomos(cells = 3): Atom3[] {
  const a = 9.42, c = 6.88, base: [string, P3][] = [["CA", [1 / 3, 2 / 3, 0.0014]], ["CA", [0.24706, 0.99343, 0.25]], ["P", [0.3987, 0.3685, 0.25]], ["O", [0.3284, 0.4848, 0.25]], ["O", [0.5873, 0.4651, 0.25]], ["O", [0.3437, 0.2579, 0.0702]], ["O", [0, 0, 0.195]]];
  const ops: ((p: P3) => P3)[] = [([x, y, z]) => [x, y, z], ([x, y, z]) => [-y, x - y, z], ([x, y, z]) => [-x + y, -x, z], ([x, y, z]) => [-x, -y, z + 0.5], ([x, y, z]) => [y, -x + y, z + 0.5], ([x, y, z]) => [x - y, x, z + 0.5]];
  const all = [...ops, ...ops.map((f) => (p: P3): P3 => { const q = f(p); return [-q[0], -q[1], -q[2]]; })], wrap = (v: number) => ((v % 1) + 1.0001) % 1, cell: { e: string; f: P3 }[] = [];
  for (const [e, p] of base) for (const f of all) {
    const q = f(p).map(wrap) as P3;
    // O grupo OH ocupa metade dos lugares possíveis: um por meia altura.
    if (e === "O" && p[0] === 0 && !(Math.abs(q[2] - 0.195) < 0.01 || Math.abs(q[2] - 0.695) < 0.01)) continue;
    if (!cell.some((o) => o.e === e && [0, 1, 2].every((k) => { const d = Math.abs(o.f[k] - q[k]); return Math.min(d, 1 - d) < 0.012; }))) cell.push({ e, f: q });
  }
  for (const z of [0.0555, 0.5555]) cell.push({ e: "H", f: [0, 0, z] });
  const out: Atom3[] = [];
  for (let i = -cells; i < cells; i++) for (let j = -cells; j < cells; j++) for (let k = -2; k < 2; k++) for (const { e, f } of cell) { const x = f[0] + i, y = f[1] + j; out.push({ e, p: [a * (x - y / 2), (a * y * Math.sqrt(3)) / 2, c * (f[2] + k)] }); }
  return out;
}
export function apatita() {
  const kit = base(59, "#0f1418", 34), all = apatitaAtomos(3);
  // Corta um bloco: os canais de OH correm na horizontal.
  const block = moved(all, [0, 0, 0], [0, Math.PI / 2, 0]).filter((a) => Math.abs(a.p[0]) < 13 && Math.abs(a.p[1]) < 15 && a.p[2] < 4 && a.p[2] > -13), i = block.reduce((q, a, k) => (a.e === "CA" && Math.hypot(a.p[0], a.p[1]) - a.p[2] * 1.4 < Math.hypot(block[q].p[0], block[q].p[1]) - block[q].p[2] * 1.4 ? k : q), block.findIndex((a) => a.e === "CA")), own = center(block, i).filter((a) => a.p[2] < 0.1 || Math.hypot(a.p[0], a.p[1]) > 2.4 + a.p[2] * 1.2);
  // Fosfatos incompletos na borda saem inteiros.
  const li = neighbors(own), keep = own.filter((a, k) => (a.e === "P" ? has(own, li, k, "O") === 4 : a.e === "O" ? li[k].some((q) => own[q].e === "P" ? has(own, li, q, "O") === 4 : own[q].e === "H") : a.e === "H" ? li[k].length === 1 : true));
  molecule(kit, keep.filter((a) => a.p[2] > -5 && Math.hypot(a.p[0], a.p[1]) < 9));
  molecule(kit, keep.filter((a) => !(a.p[2] > -5 && Math.hypot(a.p[0], a.p[1]) < 9)), { detail: 0 });
  const wet = waters(keep, [[-24, -18, -16], [24, 18, 8]], 90, 21), clear: Atom3[] = [];
  for (let k = 0; k < wet.length; k += 3) if (Math.abs(wet[k].p[0]) > 14 || Math.abs(wet[k].p[1]) > 15) clear.push(...wet.slice(k, k + 3));
  sea(kit, clear);
  const l2 = neighbors(keep), front = (e: string, ok: (k: number) => boolean) => keep.reduce((q, a, k) => (a.e === e && ok(k) && (q < 0 || Math.hypot(...a.p) < Math.hypot(...keep[q].p)) ? k : q), -1), ph = front("P", () => true), oh = front("O", (k) => l2[k].some((n) => keep[n].e === "H"));
  kit.mark("Cálcio", 0, 0, 0);
  if (ph >= 0) kit.mark("Fosfato", ...keep[ph].p);
  if (oh >= 0) kit.mark("Hidroxila (OH)", ...keep[oh].p);
  return kit;
}

/** Cadeia de açúcares que segura água: condroitina (com sulfato) ou ácido hialurônico. Unidade: 1 Å. */
export function acucares(kind: "condroitina" | "hialuronato" = "condroitina") {
  const kit = base(61, "#0a141a", 34), sulfate = kind === "condroitina", raw = moved(atomsOf(kind), [0, 0, 0], [0.2, 0, 0]), li = neighbors(raw);
  const target = raw.reduce((q, a, i) => (a.e === (sulfate ? "S" : "O") && (sulfate || has(raw, li, i, "C") === 1) && (q < 0 || a.p[2] - Math.abs(a.p[0]) * 0.2 > raw[q].p[2] - Math.abs(raw[q].p[0]) * 0.2) ? i : q), -1), own = center(raw, target);
  molecule(kit, own);
  const span = 21, more = [moved(own, [-span, 3.4, -1.5], [0.6, 0, 0.1]), moved(own, [span, -3, -2], [2.2, 0, 0.1]), moved(own, [-9, 14, -10], [1, 0.3, 0.4]), moved(own, [12, -13, -12], [2.6, -0.3, 0.3]), moved(own, [-20, -11, -14], [0, 0.2, -0.2])];
  more.forEach((m, i) => molecule(kit, m, { detail: i < 2 ? 1 : 0 }));
  const busy = [...own, ...more.flat()], links = neighbors(own), wet = waters(busy, [[-27, -17, -22], [27, 17, 8]], 330, 17), clear: Atom3[] = [];
  for (let i = 0; i < wet.length; i += 3) if (!(wet[i].p[2] > 0.5 && Math.hypot(wet[i].p[0], wet[i].p[1]) < 4 + wet[i].p[2])) clear.push(...wet.slice(i, i + 3));
  sea(kit, clear);
  const salt = own.map((_, i) => i).filter((i) => own[i].e === "C" && acidAt(own, links, i)).map((i) => { const o = links[i].filter((j) => own[j].e === "O"), m = o.map((j) => own[j].p), d = new T.Vector3((m[0][0] + m[1][0]) / 2 - own[i].p[0], (m[0][1] + m[1][1]) / 2 - own[i].p[1], (m[0][2] + m[1][2]) / 2 - own[i].p[2]).normalize().multiplyScalar(3.1); return [own[i].p[0] + d.x, own[i].p[1] + d.y, own[i].p[2] + d.z] as P3; });
  kit.many("Sódio (Na⁺)", new T.SphereGeometry(0.8, 26, 18), kit.matter(elements.NA.color, { soft: 0.7, gloss: 0.6, tone: 0, bump: 0 }), salt.map((p) => ({ p })));
  kit.mark(sulfate ? "Enxofre" : "Oxigênio", 0, 0, 0);
  const c = own.findIndex((_, i) => own[i].e === "C" && acidAt(own, links, i));
  if (c >= 0) kit.mark("Grupo ácido", ...own[c].p);
  kit.mark(sulfate ? "Sulfato de condroitina" : "Ácido hialurônico", ...own[own.findIndex((a, i) => a.e === "O" && has(own, links, i, "C") === 2)].p);
  if (salt[0]) kit.mark("Sódio (Na⁺)", ...salt[0]);
  kit.mark("Água", ...(clear.find((a) => a.e === "O" && a.p[1] > 4 && a.p[2] > -6 && Math.abs(a.p[0]) < 9) ?? clear[0]).p);
  return kit;
}
const acidAt = (a: Atom3[], l: number[][], i: number) => has(a, l, i, "O") === 2 && has(a, l, i, "C") === 1 && l[i].length === 3;

/** Retinal: a molécula que muda de forma quando a luz bate. Unidade: 1 Å. */
export function retinal() {
  const kit = base(67, "#0c0d18", 26), raw = atomsOf("retinal"), li = neighbors(raw);
  // A ligação dupla entre os carbonos 11 e 12 é a única em "cis": acha pelo ângulo de torção.
  const path = (i: number, j: number) => li[i].filter((q) => q !== j && raw[q].e === "C")[0], twist = (a: P3, b: P3, c: P3, d: P3) => { const [x, y, z, w] = [a, b, c, d].map((p) => new T.Vector3(...p)), n1 = y.clone().sub(x).cross(z.clone().sub(y)), n2 = z.clone().sub(y).cross(w.clone().sub(z)); return n1.angleTo(n2); };
  const pair = bondsOf(raw).find(([i, j]) => raw[i].e === "C" && raw[j].e === "C" && li[i].length === 3 && li[j].length === 3 && has(raw, li, i, "H") === 1 && has(raw, li, j, "H") === 1 && near(raw[i].p, raw[j].p) < 1.4 && path(i, j) !== undefined && path(j, i) !== undefined && twist(raw[path(i, j)].p, raw[i].p, raw[j].p, raw[path(j, i)].p) < 0.6)!;
  const own = center(raw, pair[0]), side = new Set<number>([pair[1]]), walk = [pair[1]];
  while (walk.length) for (const q of li[walk.pop()!]) if (q !== pair[0] && !side.has(q)) { side.add(q); walk.push(q); }
  // O lado que termina no oxigênio é o que gira.
  const spinSide = [...side].some((i) => raw[i].e === "O") ? side : new Set(own.map((_, i) => i).filter((i) => !side.has(i))), axis = new T.Vector3(...own[pair[1]].p).normalize(), turner = new T.Group();
  molecule(kit, own.filter((_, i) => !spinSide.has(i) || pair.includes(i)), { tint: "#d9803c" });
  kit.root.add(turner);
  molecule(kit, own.filter((_, i) => spinSide.has(i) || pair.includes(i)), { tint: "#d9803c", parent: turner });
  const light = kit.add("Luz", tube(Array.from({ length: 90 }, (_, i): P3 => [0.4 * Math.sin(i * 0.5), -0.2, i * 0.22]), 0.09, 7), kit.matter("#fff3a0", { glow: 1.4, alpha: 0.9, tone: 0 })), m = light.material as T.MeshPhysicalMaterial;
  // Bolsão da opsina em volta: hélices que seguram o retinal.
  kit.joined("Opsina", Array.from({ length: 7 }, (_, h) => { const a = (h / 7) * 6.283 + 0.3; return { g: tube(Array.from({ length: 90 }, (_, k): P3 => { const x = mix(-22, 22, k / 89), b = k * 0.62; return [x, Math.cos(a) * 11 + Math.cos(b) * 2.3, Math.sin(a) * 9 - 7 + Math.sin(b) * 2.3]; }), 0.9, 8), c: ["#8f7fd6", "#6f9fdc", "#a48be0"][h % 3] }; }).filter((_, h) => Math.sin((h / 7) * 6.283 + 0.3) < 0.5), kit.matter("#ffffff", { soft: 0.7, gloss: 0.3, tone: 0.05 }));
  kit.ticks.push((t) => {
    // A luz chega, a ligação gira meia-volta; depois volta à forma dobrada.
    const f = (t / 6) % 1, k = smooth((f - 0.3) / 0.08) * (1 - smooth((f - 0.82) / 0.14)), beam = smooth(f / 0.04) * (1 - smooth((f - 0.28) / 0.05));
    turner.quaternion.setFromAxisAngle(axis, Math.PI * k);
    light.position.set(own[pair[1]].p[0] / 2, own[pair[1]].p[1] / 2, mix(34, 0.6, smooth(f / 0.3)));
    light.visible = beam > 0.02;
    m.opacity = beam * 0.9;
  });
  kit.mark("Ligação que gira com a luz", ...(own[pair[1]].p.map((v) => v / 2) as P3));
  kit.mark("Carbono", 0, 0, 0);
  kit.mark("Retinal", ...own[own.reduce((q, a, i) => (a.e === "C" && Math.hypot(...a.p) > Math.hypot(...own[q].p) ? i : q), 0)].p);
  kit.mark("Opsina", 0, -11, -6);
  return kit;
}

const degrees = T.MathUtils.degToRad;
/** Põe um átomo a partir de três: distância, ângulo e torção. */
const place = (a: T.Vector3, b: T.Vector3, c: T.Vector3, r: number, ang: number, tor: number) => { const bc = c.clone().sub(b).normalize(), n = b.clone().sub(a).cross(bc).normalize(), m = n.clone().cross(bc), t = degrees(ang), p = degrees(tor); return c.clone().addScaledVector(bc, -r * Math.cos(t)).addScaledVector(m, r * Math.sin(t) * Math.cos(p)).addScaledVector(n, r * Math.sin(t) * Math.sin(p)); };
/** Trecho esticado de uma proteína (fita), com distâncias e ângulos usuais. */
function fita(from: number, to: number) {
  const out: { number: number; name: string; element: string; x: number; y: number; z: number }[] = [], put = (number: number, name: string, element: string, v: T.Vector3) => { out.push({ number, name, element, x: v.x, y: v.y, z: v.z }); return v; };
  let N = new T.Vector3(0, 0, 0), CA = new T.Vector3(1.458, 0, 0), C = place(new T.Vector3(0, 1, 0), N, CA, 1.525, 111, -120);
  for (let i = from; i <= to; i++) {
    if (i > from) { const n = place(N, CA, C, 1.329, 117.2, 135), ca = place(CA, C, n, 1.458, 121.7, 180), c = place(C, n, ca, 1.525, 111, -120); N = n; CA = ca; C = c; }
    put(i, "N", "N", N); put(i, "CA", "C", CA); put(i, "C", "C", C); put(i, "O", "O", place(N, CA, C, 1.231, 120.1, -45));
    // Carbono do lado, na mão dos aminoácidos do corpo (L).
    const b = CA.clone().sub(N), c = C.clone().sub(CA), a = b.clone().cross(c);
    put(i, "CB", "C", CA.clone().addScaledVector(a, -0.58273431).addScaledVector(b, 0.56802827).addScaledVector(c, -0.54067466));
  }
  return out;
}

/** Ponte de enxofre: prende uma hélice de queratina na outra ou, em `fita`, dois trechos esticados de uma proteína. Unidade: 1 Å. */
export async function dissulfeto(kind: "helice" | "fita" = "helice") {
  const kit = base(71, "#141010", 30), all = kind === "fita" ? fita(127, 141) : (await crystal("2DN2")).filter((a) => a.chain === "B" && a.number >= 124 && a.number <= 143 && a.element !== "FE");
  const cas = all.filter((a) => a.name === "CA"), n0 = 134, get = (name: string) => point(all.find((a) => a.number === n0 && a.name === name)!), axis = point(cas[cas.length - 1]).sub(point(cas[0])).normalize(), N = get("N"), CA = get("CA"), CB = get("CB");
  // Entre as formas possíveis da cisteína, fica a que mais afasta as duas hélices.
  let best = { far: -1, S: new T.Vector3(), M: new T.Vector3(), u: new T.Vector3() };
  const mid = cas.reduce((v, a) => v.add(point(a)), new T.Vector3()).divideScalar(cas.length), core = mid.clone().addScaledVector(axis, CB.clone().sub(mid).dot(axis));
  for (const x1 of [-60, 180, 60]) for (let x2 = -180; x2 < 180; x2 += 20) for (const s of [1, -1]) {
    const S = place(N, CA, CB, 1.81, 114, x1), S2 = place(CA, CB, S, 2.05, 104, x2), M = S.clone().add(S2).multiplyScalar(0.5), e = S2.clone().sub(S).normalize(), w = CB.clone().sub(M);
    w.addScaledVector(e, -w.dot(e)).normalize();
    // Eixo de meia-volta a 45 graus: a torção C–S–S–C fica em 90 graus.
    const u = w.applyAxisAngle(e, (s * Math.PI) / 4), q = new T.Quaternion().setFromAxisAngle(u, Math.PI), other = core.clone().sub(M).applyQuaternion(q).add(M), ax2 = axis.clone().applyQuaternion(q), far = other.distanceTo(core) - 6 * (1 - Math.abs(ax2.dot(axis)));
    if (far > best.far) best = { far, S, M, u: u.clone() };
  }
  const q = new T.Quaternion().setFromAxisAngle(best.u, Math.PI), one = all.filter((a) => a.number !== n0 || ["N", "CA", "C", "O", "CB"].includes(a.name)).map((a) => ({ e: a.element, v: point(a) }));
  one.push({ e: "S", v: best.S });
  const two = one.map(({ e, v }) => ({ e, v: v.clone().sub(best.M).applyQuaternion(q).add(best.M) })), sum = core.clone().sub(best.M), back = sum.clone().addScaledVector(axis, -sum.dot(axis)).normalize();
  // Eixo das hélices em X; a que está mais perto fica embaixo, para não tampar a ponte.
  const y = back.clone().negate(), x = axis.clone(), side = () => x.clone().cross(y).normalize(), to = (v: T.Vector3): P3 => { const d = v.clone().sub(best.S); return [d.dot(x), d.dot(y), d.dot(side())]; };
  if (openSide([...one, ...two].map((o) => to(o.v))) < 0) x.negate();
  const a = one.map((o): Atom3 => ({ e: o.e, p: to(o.v) })), b = two.map((o): Atom3 => ({ e: o.e, p: to(o.v) }));
  molecule(kit, a, { tint: "#d6a35f" });
  molecule(kit, b, { tint: "#c98a86" });
  const S2 = b[b.length - 1].p, busy = [...a, ...b], wet = waters(busy, [[-24, -18, -22], [24, 18, 9]], 60, 23), clear: Atom3[] = [];
  for (let i = 0; i < wet.length; i += 3) if (!(wet[i].p[2] > -4 && Math.hypot(wet[i].p[0], wet[i].p[1]) < 7 + wet[i].p[2])) clear.push(...wet.slice(i, i + 3));
  sea(kit, clear);
  kit.mark("Enxofre", 0, 0, 0);
  kit.mark("Ponte de enxofre", S2[0] / 2, S2[1] / 2, S2[2] / 2);
  kit.mark(kind === "fita" ? "Cadeia da proteína" : "Hélice de queratina", ...a[Math.floor(a.length * 0.25)].p);
  return kit;
}

/** Degraus do DNA: pares de bases medidos por raios X (1BNA). Unidade: 1 Å. */
export async function bases() {
  const kit = base(73, "#0b0f1a", 32), all = await crystal("1BNA"), a = all.filter((q) => q.element !== "H" && (q.chain === "A" || q.chain === "B")), pairs: [number, number][] = Array.from({ length: 12 }, (_, i) => [i + 1, 24 - i]);
  const get = (chain: string, n: number, name: string) => a.find((q) => q.chain === chain && q.number === n && q.name === name), c1 = (chain: string, n: number) => point(get(chain, n, "C1'")!);
  // Eixo da escada = do primeiro ao último degrau. O degrau do meio fica de frente.
  const rung = (i: number) => c1("A", pairs[i][0]).add(c1("B", pairs[i][1])).multiplyScalar(0.5), axis = rung(10).sub(rung(1)).normalize(), m = 5, across = c1("B", pairs[m][1]).sub(c1("A", pairs[m][0])).normalize();
  const names = (chain: string, n: number) => a.find((q) => q.chain === chain && q.number === n)!.residue, base1 = names("A", pairs[m][0]), hub = get("A", pairs[m][0], /A|G/.test(base1) ? "N1" : "N3")!, y = across.clone().addScaledVector(axis, -across.dot(axis)).normalize();
  if (openSide(settle(a, point(hub), axis, y).map((q) => q.p)) < 0) axis.negate();
  const flat = settle(a, point(hub), axis, y).map((q) => ({ ...q, e: q.element })), group = (f: (q: (typeof flat)[number]) => boolean) => flat.filter(f).map((q): Atom3 => ({ e: q.e, p: q.p }));
  const back = (q: { name: string }) => /['P]/.test(q.name) || /^O[12]P$|^OP[12]$/.test(q.name);
  molecule(kit, group(back), { tint: "#8f9fb4", stick: 0.16 });
  for (const [k, c] of [["A", "#58c08a"], ["T", "#e27d6b"], ["G", "#e3b84d"], ["C", "#6aa3ea"]]) { const l = group((q) => !back(q) && q.residue.endsWith(k)); if (l.length) molecule(kit, l, { tint: c }); }
  const ties: [P3, P3][] = [];
  for (const [i, j] of pairs) { const u = flat.filter((q) => q.chain === "A" && q.number === i && !back(q)), v = flat.filter((q) => q.chain === "B" && q.number === j && !back(q)); for (const p of u) for (const r of v) if (/[NO]/.test(p.e) && /[NO]/.test(r.e) && /^(N1|N3|N6|O6|N4|O4|N2|O2)$/.test(p.name) && /^(N1|N3|N6|O6|N4|O4|N2|O2)$/.test(r.name) && near(p.p, r.p) < 3.25) ties.push([p.p, r.p]); }
  dashes(kit, "Ponte de hidrogênio", ties);
  const letter = (n: string) => ({ A: "Adenina (A)", T: "Timina (T)", G: "Guanina (G)", C: "Citosina (C)" })[n.slice(-1)]!, middle = (chain: string, n: number) => { const l = flat.filter((q) => q.chain === chain && q.number === n && !back(q)); return l.reduce((s, q) => s.map((v, k) => v + q.p[k] / l.length) as P3, [0, 0, 0] as P3); };
  kit.mark("Nitrogênio", 0, 0, 0);
  kit.mark(letter(base1), ...middle("A", pairs[m][0]));
  kit.mark(letter(names("B", pairs[m][1])), ...middle("B", pairs[m][1]));
  const ph = flat.filter((q) => q.name === "P").reduce((q, r) => (Math.hypot(...r.p) < Math.hypot(...q.p) ? r : q));
  kit.mark("Fosfato", ...ph.p);
  return kit;
}
