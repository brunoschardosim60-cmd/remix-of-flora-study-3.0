import * as T from "three";
import { parseAtoms, type Atom } from "./labData";
import { Kit, type Item, type P3 } from "./deepKit";

/** Átomos de verdade: cor usual, raio, prótons, nêutrons do tipo mais comum e elétrons por camada. */
export const elements: Record<string, { name: string; color: string; bond: number; ball: number; protons: number; neutrons: number }> = {
  H: { name: "Hidrogênio", color: "#f4f6f7", bond: 0.31, ball: 0.27, protons: 1, neutrons: 0 },
  C: { name: "Carbono", color: "#5b6468", bond: 0.76, ball: 0.42, protons: 6, neutrons: 6 },
  N: { name: "Nitrogênio", color: "#4d7df2", bond: 0.71, ball: 0.42, protons: 7, neutrons: 7 },
  O: { name: "Oxigênio", color: "#ec4338", bond: 0.66, ball: 0.42, protons: 8, neutrons: 8 },
  NA: { name: "Sódio", color: "#a36bf0", bond: 0.6, ball: 0.62, protons: 11, neutrons: 12 },
  P: { name: "Fósforo", color: "#ff9b2f", bond: 1.07, ball: 0.55, protons: 15, neutrons: 16 },
  S: { name: "Enxofre", color: "#ffd93b", bond: 1.05, ball: 0.55, protons: 16, neutrons: 16 },
  CL: { name: "Cloro", color: "#4fd267", bond: 0.6, ball: 0.72, protons: 17, neutrons: 18 },
  CA: { name: "Cálcio", color: "#5fdc7c", bond: 0.8, ball: 0.72, protons: 20, neutrons: 20 },
  FE: { name: "Ferro", color: "#f0672b", bond: 1.32, ball: 0.66, protons: 26, neutrons: 30 },
  I: { name: "Iodo", color: "#b04be0", bond: 1.39, ball: 0.78, protons: 53, neutrons: 74 },
};
export type Atom3 = { e: string; p: P3 };

/** Ligações: dois átomos perto o bastante para dividir elétrons. */
export function bondsOf(atoms: Atom3[], slack = 0.32): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < atoms.length; i++)
    for (let j = i + 1; j < atoms.length; j++) {
      const a = atoms[i], b = atoms[j], d = Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1], a.p[2] - b.p[2]);
      if (d > 0.4 && d < elements[a.e].bond + elements[b.e].bond + slack && !(a.e === "H" && b.e === "H") && !/^(NA|CL|CA)$/.test(a.e) && !/^(NA|CL|CA)$/.test(b.e)) out.push([i, j]);
    }
  return out;
}

/** Bolas e varetas. `detail`: 2 = de perto, 1 = vizinhas, 0 = fundo. */
export function molecule(kit: Kit, atoms: Atom3[], { size = 1, stick = 0.13, tint, parent, detail = 2 }: { size?: number; stick?: number; tint?: string; parent?: T.Object3D; detail?: 0 | 1 | 2 } = {}) {
  // O átomo da chegada é liso; quem fica longe dele ocupa poucos pontos da tela e vai com menos lados.
  const near = [14, 8, 4.5][detail], [fine, plain] = ([[[7, 5], [6, 4]], [[14, 9], [10, 7]], [[26, 18], [16, 11]]] as const)[detail].map(([w, h]) => kit.own(new T.SphereGeometry(1, w, h))), sides = [4, 6, 9][detail], rod = kit.own(new T.CylinderGeometry(1, 1, 1, sides, 1, true).rotateZ(-Math.PI / 2));
  for (const e of new Set(atoms.map((a) => a.e))) {
    const mine = atoms.filter((a) => a.e === e), item = (a: Atom3): Item => ({ p: a.p, s: elements[e].ball * size }), close = (a: Atom3) => Math.hypot(...a.p) < near;
    const m = new T.MeshPhysicalMaterial({ color: elements[e].color, roughness: 0.28, clearcoat: 0.6, clearcoatRoughness: 0.2 });
    if (tint && e === "C") m.color.set(tint);
    for (const front of [true, false]) { const list = mine.filter((a) => close(a) === front); if (list.length) kit.many(elements[e].name, front ? fine : plain, m, list.map(item), parent); }
  }
  const sticks: Item[] = [];
  for (const [i, j] of bondsOf(atoms)) {
    const a = atoms[i], b = atoms[j], d: P3 = [b.p[0] - a.p[0], b.p[1] - a.p[1], b.p[2] - a.p[2]], l = Math.hypot(...d);
    // Metade da vareta com a cor de cada átomo.
    for (const [q, k] of [[a, 0.25], [b, 0.75]] as [Atom3, number][])
      sticks.push({ p: [a.p[0] + d[0] * k, a.p[1] + d[1] * k, a.p[2] + d[2] * k], x: d, s: [l / 2, stick, stick], c: tint && q.e === "C" ? tint : elements[q.e].color });
  }
  kit.many("Ligação covalente", rod, new T.MeshStandardMaterial({ roughness: 0.45 }), sticks, parent);
}

/** Linha tracejada: ponte de hidrogênio. */
export function dashes(kit: Kit, name: string, pairs: [P3, P3][], color = "#bfe9ff", parent?: T.Object3D) {
  const items: Item[] = [];
  for (const [a, b] of pairs) {
    const d: P3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d);
    for (let k = 1; k < 6; k++) items.push({ p: [a[0] + (d[0] * k) / 6, a[1] + (d[1] * k) / 6, a[2] + (d[2] * k) / 6], x: d, s: [l / 13, 0.055, 0.055] });
  }
  return kit.many(name, new T.CylinderGeometry(1, 1, 1, 6).rotateZ(-Math.PI / 2), kit.matter(color, { glow: 0.5, tone: 0 }), items, parent);
}

const files = new Map<string, Promise<Atom[]>>();
/** Coordenadas medidas por raios X, as mesmas do Flora Lab. */
export function crystal(id: "2DN2" | "1BNA") {
  if (!files.has(id))
    files.set(id, fetch(`/medicine/molecules/${id}.pdb`).then(async (r) => {
      if (!r.ok) throw Error("Estrutura indisponível: " + id);
      return parseAtoms(await r.text());
    }).catch((e) => { files.delete(id); throw e; }));
  return files.get(id)!;
}
export const point = (a: Pick<Atom, "x" | "y" | "z">) => new T.Vector3(a.x, a.y, a.z);
/** Muda os átomos de lugar: `center` vai para a origem e `x` (e depois `y`) para os eixos da tela. */
export function settle(atoms: Atom[], center: T.Vector3, x: T.Vector3, y: T.Vector3) {
  const ax = x.clone().normalize(), az = ax.clone().cross(y).normalize(), ay = az.clone().cross(ax);
  return atoms.map((a) => {
    const v = point(a).sub(center);
    return { ...a, e: a.element, p: [v.dot(ax), v.dot(ay), v.dot(az)] as P3 };
  });
}

/** Átomos de uma hélice de proteína (hemoglobina humana, 2DN2). Unidade: 1 Å. */
export async function helice(focus = "CA") {
  const all = (await crystal("2DN2")).filter((a) => a.chain === "B" && a.number >= 124 && a.number <= 143 && a.element !== "FE");
  const kit = new Kit(3);
  kit.unit = 1e-10;
  kit.haze = 26;
  kit.back = "#0b1119";
  const cas = all.filter((a) => a.name === "CA"), mid = cas[Math.floor(cas.length / 2)];
  const axis = point(cas[cas.length - 1]).sub(point(cas[0])).normalize(), center = cas.reduce((v, a) => v.add(point(a)), new T.Vector3()).divideScalar(cas.length);
  // O átomo de chegada fica na frente da hélice, virado para a câmera.
  const target = all.find((a) => a.number === mid.number && a.name === focus) ?? mid;
  const out = point(target).sub(center);
  out.addScaledVector(axis, -out.dot(axis)).normalize();
  const up = out.clone().cross(axis).normalize();
  const atoms = settle(all, point(target), axis, up);
  molecule(kit, atoms);
  const get = (n: number, name: string) => atoms.find((a) => a.number === n && a.name === name)?.p;
  const pairs: [P3, P3][] = [];
  for (let n = 124; n <= 139; n++) {
    const o = get(n, "O"), h = get(n + 4, "N");
    if (o && h && Math.hypot(o[0] - h[0], o[1] - h[1], o[2] - h[2]) < 3.5) pairs.push([o, h]);
  }
  dashes(kit, "Ponte de hidrogênio", pairs);
  // Fita que acompanha a espinha da proteína.
  const spine = atoms.filter((a) => a.name === "CA").map((a) => a.p);
  kit.mark("Carbono", ...(get(mid.number, "CB") ?? spine[9]));
  kit.mark("Nitrogênio", ...(get(mid.number + 1, "N") ?? spine[10]));
  kit.mark("Oxigênio", ...(get(mid.number - 1, "O") ?? spine[8]));
  if (pairs[8]) kit.mark("Ponte de hidrogênio", ...([0, 1, 2].map((i) => (pairs[8][0][i] + pairs[8][1][i]) / 2) as P3));
  return kit;
}

/** Põe um átomo a partir de três anteriores: distância, ângulo e giro. */
const next = (a: T.Vector3, b: T.Vector3, c: T.Vector3, length: number, angle: number, turn: number) => {
  const bc = c.clone().sub(b).normalize(), n = b.clone().sub(a).cross(bc).normalize(), m = n.clone().cross(bc), t = T.MathUtils.degToRad(180 - angle), w = T.MathUtils.degToRad(turn);
  return c.clone().addScaledVector(bc, length * Math.cos(t)).addScaledVector(m, length * Math.sin(t) * Math.cos(w)).addScaledVector(n, length * Math.sin(t) * Math.sin(w));
};
/** Folha de proteína: fios esticados, lado a lado, em sentidos opostos. Modelo ideal, com as medidas médias das proteínas. Unidade: 1 Å. */
export function folha() {
  const kit = new Kit(19), size = 13, phi = -137, psi = 137;
  kit.unit = 1e-10;
  kit.haze = 28;
  kit.back = "#0b1416";
  // Um fio: N, C, C, N, C, C... com ângulos que o deixam plano.
  const back: T.Vector3[] = [new T.Vector3(), new T.Vector3(1.458, 0, 0)];
  back.push(next(new T.Vector3(0, 1, 0), back[0], back[1], 1.525, 111, 40));
  for (let i = 1; i < size; i++) for (const [l, angle, turn] of [[1.329, 116.6, psi], [1.458, 121.7, 180], [1.525, 111, phi]] as P3[]) back.push(next(back[back.length - 3], back[back.length - 2], back[back.length - 1], l, angle, turn));
  const mid = (size - 1) / 2, ca = (i: number) => back[i * 3 + 1], ax = ca(mid + 2).clone().sub(ca(mid - 2)).normalize();
  const oxygen = (i: number) => { const c = back[i * 3 + 2], u = c.clone().sub(ca(i)).normalize().add(c.clone().sub(back[i * 3 + 3]).normalize()).normalize(); return c.clone().addScaledVector(u, 1.231); };
  const side = oxygen(mid).sub(back[mid * 3 + 2]), ay = side.addScaledVector(ax, -side.dot(ax)).normalize(), az = ax.clone().cross(ay), zero = ca(mid).clone().add(ca(mid + 1)).multiplyScalar(0.5);
  type Named = Atom3 & { name: string; i: number };
  const strand: Named[] = [], put = (e: string, name: string, i: number, v: T.Vector3) => { const q = v.clone().sub(zero); strand.push({ e, name, i, p: [q.dot(ax), q.dot(ay), q.dot(az)] }); };
  // Laterais variadas, como numa proteína de verdade.
  const kinds = ["val", "ser", "ala", "cis", "val", "tre", "ala"];
  for (let i = 1; i < size - 1; i++) {
    const n = back[i * 3], a = ca(i), c = back[i * 3 + 2], b1 = a.clone().sub(n), c1 = c.clone().sub(a), cb = a.clone().addScaledVector(b1.clone().cross(c1), -0.58273431).addScaledVector(b1, 0.56802827).addScaledVector(c1, -0.54067466);
    const p = back[i * 3 - 1], h = n.clone().addScaledVector(n.clone().sub(p).normalize().add(n.clone().sub(a).normalize()).normalize(), 1.01), kind = kinds[(i + 3) % kinds.length];
    put("N", "N", i, n); put("C", "CA", i, a); put("C", "C", i, c); put("O", "O", i, oxygen(i)); put("H", "H", i, h); put("C", "CB", i, cb);
    if (kind === "val") { put("C", "CG", i, next(n, a, cb, 1.53, 110.5, 180)); put("C", "CG", i, next(n, a, cb, 1.53, 110.5, -60)); }
    if (kind === "tre") { put("O", "OG", i, next(n, a, cb, 1.43, 109.5, 60)); put("C", "CG", i, next(n, a, cb, 1.53, 110.5, -60)); }
    if (kind === "ser") put("O", "OG", i, next(n, a, cb, 1.42, 110.8, -60));
    if (kind === "cis") put("S", "SG", i, next(n, a, cb, 1.81, 114, -60));
  }
  // O fio vizinho é o mesmo, girado meia-volta: a distância é a que deixa a ponte com 2,9 Å.
  const at = (i: number, name: string) => strand.find((q) => q.i === i && q.name === name)!.p, xa = at(mid, "CA")[0], xb = at(mid + 1, "CA")[0], N = at(mid, "N"), O = at(mid, "O");
  const reach = (d: number) => Math.hypot(2 * xa - O[0] - N[0], d - O[1] - N[1], O[2] - N[2]);
  let gap = 4;
  while (reach(gap) < 2.9 && gap < 6) gap += 0.01;
  const chain = (k: number): Named[] => { const two = Math.floor(k / 2), shift = 2 * (xa - xb) * two; return strand.map((q) => (k % 2 ? { ...q, p: [2 * xa - q.p[0] + shift, gap - q.p[1] + 2 * gap * two, q.p[2]] as P3 } : { ...q, p: [q.p[0] + shift, q.p[1] + 2 * gap * two, q.p[2]] as P3 })); };
  const rows = [-4, -3, -2, -1, 0, 1, 2, 3, 4].map(chain), home = rows[4].find((q) => q.name === "CB" && q.p[2] > 0.5 && Math.abs(q.p[0]) < 4)!.p;
  const all = rows.map((r) => r.map((q) => ({ ...q, p: [q.p[0] - home[0], q.p[1] - home[1], q.p[2] - home[2]] as P3 })));
  all.forEach((r, k) => molecule(kit, r, { detail: Math.abs(k - 4) < 2 ? 2 : 1 }));
  // Outra folha por baixo: na cristalina elas ficam empilhadas aos pares.
  molecule(kit, all.flat().map((q) => ({ e: q.e, p: [q.p[0] + 1.2, q.p[1] + 1.5, q.p[2] - 10] as P3 })), { detail: 0 });
  const pairs: [P3, P3][] = [], flat = all.flat(), hs = flat.filter((q) => q.name === "H");
  for (const o of flat) if (o.name === "O") for (const h of hs) if (Math.hypot(o.p[0] - h.p[0], o.p[1] - h.p[1], o.p[2] - h.p[2]) < 2.3) pairs.push([h.p, o.p]);
  dashes(kit, "Ponte de hidrogênio", pairs);
  const close = (e: string, skip = 0.5) => flat.filter((q) => q.e === e && Math.hypot(...q.p) > skip).reduce((a, b) => (Math.hypot(...b.p) < Math.hypot(...a.p) ? b : a)).p, bridge = pairs.map(([a, b]): P3 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]).reduce((a, b) => (Math.hypot(...b) < Math.hypot(...a) ? b : a));
  kit.mark("Carbono", 0, 0, 0); kit.mark("Nitrogênio", ...close("N")); kit.mark("Oxigênio", ...close("O")); kit.mark("Hidrogênio", ...close("H")); kit.mark("Ponte de hidrogênio", ...bridge);
  kit.root.userData.gap = gap;
  return kit;
}

/** Elétrons por camada e raio típico de cada uma, pela regra de Slater (em Å). */
export function shells(protons: number) {
  const order: [n: number, l: number, max: number][] = [[1, 0, 2], [2, 0, 2], [2, 1, 6], [3, 0, 2], [3, 1, 6], [4, 0, 2], [3, 2, 10], [4, 1, 6], [5, 0, 2], [4, 2, 10], [5, 1, 6]];
  let left = protons;
  const group = new Map<string, { n: number; d: boolean; count: number }>();
  for (const [n, l, max] of order) {
    const c = Math.min(max, left);
    left -= c;
    if (!c) continue;
    const key = n + (l === 2 ? "d" : ""), g = group.get(key) ?? { n, d: l === 2, count: 0 };
    g.count += c;
    group.set(key, g);
  }
  const list = [...group.values()].sort((a, b) => a.n - b.n || +a.d - +b.d), star = [0, 1, 2, 3, 3.7, 4];
  return list.map((g, i) => {
    let screen = (g.count - 1) * (g.n === 1 ? 0.3 : 0.35);
    for (let j = 0; j < i; j++) screen += list[j].count * (g.d || list[j].n < g.n - 1 ? 1 : 0.85);
    const zeta = (protons - screen) / star[g.n] / 0.529;
    return { n: g.n, count: g.count, zeta, radius: star[g.n] / zeta };
  });
}

/** Dentro do átomo: nuvem de elétrons e núcleo. Unidade: 1 Å. */
export function atomo(e: string) {
  const { protons, neutrons, color, name } = elements[e], kit = new Kit(protons);
  kit.unit = 1e-10;
  kit.haze = 9;
  kit.back = "#070b12";
  const list = shells(protons), rnd = kit.rnd, total = 15000;
  const pos = new Float32Array(total * 3), tone = new Float32Array(total * 3), own: number[] = [];
  const tints = ["#ffffff", "#8fd8ff", "#9f9bff", "#ff9ad0", "#ffd28f"], c = new T.Color();
  let base = 0;
  list.forEach((s) => { base += Math.max(0.1, s.count / protons); });
  list.forEach((s, i) => {
    const n = i === list.length - 1 ? total - own.length : Math.round((total * Math.max(0.1, s.count / protons)) / base);
    for (let k = 0; k < n; k++) own.push(i);
  });
  const put = (k: number) => {
    const s = list[own[k]];
    let sum = 0;
    for (let j = 0; j < 2 * s.n + 1; j++) sum -= Math.log(1 - rnd() * 0.99999);
    const r = sum / (2 * s.zeta), u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, w = Math.sqrt(1 - u * u);
    pos.set([r * w * Math.cos(a), r * u, r * w * Math.sin(a)], k * 3);
  };
  own.forEach((s, k) => {
    put(k);
    c.set(tints[s % tints.length]).lerp(new T.Color(color), 0.35);
    tone.set([c.r, c.g, c.b], k * 3);
  });
  const cloud = kit.own(new T.BufferGeometry());
  cloud.setAttribute("position", new T.BufferAttribute(pos, 3));
  cloud.setAttribute("color", new T.BufferAttribute(tone, 3));
  // Pontinho redondo e macio.
  const disc = new Uint8Array(32 * 32 * 4);
  for (let i = 0; i < 1024; i++) disc.set([255, 255, 255, 255 * Math.max(0, 1 - Math.hypot((i % 32) - 15.5, Math.floor(i / 32) - 15.5) / 15.5) ** 1.5], i * 4);
  const sprite = kit.own(new T.DataTexture(disc, 32, 32));
  sprite.magFilter = T.LinearFilter;
  sprite.needsUpdate = true;
  const dot = kit.own(new T.PointsMaterial({ size: 0.02, map: sprite, vertexColors: true, transparent: true, opacity: 0.6, blending: T.AdditiveBlending, depthWrite: false, sizeAttenuation: true, fog: false }));
  const points = new T.Points(cloud, dot);
  points.name = "Nuvem de elétrons";
  points.frustumCulled = false;
  kit.root.add(points);
  // Núcleo, muito aumentado para dar para ver.
  const count = protons + neutrons, r0 = 0.011 * Math.min(1, 24 / count) ** 0.2, seats: P3[] = [];
  for (let i = 0; i < count; i++) {
    const k = (i + 0.5) / count, a = i * 2.39996, u = 1 - 2 * k, w = Math.sqrt(1 - u * u), r = r0 * 1.75 * Math.cbrt(count) * 0.62 * Math.cbrt(0.25 + 0.75 * ((i * 7.31) % 1));
    seats.push(count === 1 ? [0, 0, 0] : [Math.cos(a) * w * r, u * r, Math.sin(a) * w * r]);
  }
  const isProton = seats.map((_, i) => Math.floor(((i + 1) * protons) / count) > Math.floor((i * protons) / count));
  const nut = kit.own(new T.SphereGeometry(r0, 18, 14)), core = new T.Group();
  kit.root.add(core);
  kit.many("Próton", nut, kit.matter("#ff6a52", { grain: 1, tone: 0, bump: 0, soft: 0.7, glow: 0.22, gloss: 0.5 }), seats.filter((_, i) => isProton[i]).map((p) => ({ p })), core);
  if (neutrons) kit.many("Nêutron", nut, kit.matter("#8fa6b8", { grain: 1, tone: 0, bump: 0, soft: 0.7, glow: 0.12, gloss: 0.5 }), seats.filter((_, i) => !isProton[i]).map((p) => ({ p })), core);
  let turn = 0;
  kit.ticks.push((t, k) => {
    dot.size = 0.012 + 0.02 * (1 - k);
    for (let i = 0; i < 160; i++) put((turn = (turn + 1) % total));
    cloud.attributes.position.needsUpdate = true;
    core.rotation.y = t * 0.25;
  });
  kit.mark("Nuvem de elétrons", -0.21, 0.19, 0);
  kit.mark("Núcleo do átomo", r0 * 2.4, 0, 0);
  kit.root.userData.title = name;
  return kit;
}
