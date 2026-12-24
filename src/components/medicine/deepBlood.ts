import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { crystal, dashes, molecule, point, settle } from "./deepAtoms";
import { opening } from "./deepMuscle";
import { Kit, blob, curve, honeycomb, mix, packed, pillar, redCell, slab, smooth, surface, tube, vary, type Item, type Look, type P2, type P3 } from "./deepKit";

export type Vessel = "arteria" | "aorta" | "veia";
/** Batida do coração: caminho andado pelo sangue e aperto da parede em cada instante. */
const beat = 2 * Math.PI * 1.15;
export const pulse = (t: number) => Math.max(0, Math.sin(t * beat)) ** 2;
const travel = (kind: Vessel, t: number) => (kind === "veia" ? t * 0.5 : t - (0.85 * Math.cos(t * beat)) / beat);

/** Tecido: a parede aberta e o sangue correndo. Uma unidade é o raio de fora do vaso. */
export function vaso(kind: Vessel = "arteria", radius = 1.3e-3, { poor = kind === "veia", valve = kind === "veia", sinus = false, lymph = false } = {}) {
  const kit = new Kit(17), rnd = kit.rnd, vein = kind === "veia";
  kit.unit = radius;
  kit.haze = 9;
  kit.back = lymph ? "#191509" : poor ? "#120d18" : "#1a0c0e";
  // Raios de cada camada, de fora para dentro.
  const [r1, r2, r3, r4] = lymph ? [1, 0.94, 0.9, 0.885] : vein ? [1, 0.9, 0.845, 0.83] : kind === "aorta" ? [1, 0.965, 0.865, 0.85] : [1, 0.87, 0.67, 0.645];
  // A veia é frouxa: a luz é grande e irregular. A artéria mantém a forma redonda.
  const warp = (a: number) => (vein ? 1 + 0.1 * Math.cos(2 * a + 0.6) + 0.05 * Math.cos(3 * a + 1.9) + 0.025 * Math.sin(5 * a) : 1);
  const body = new T.Group(), lid = new T.Group();
  kit.root.add(body);
  body.add(lid);
  const shell = (outer: number, inner: number, x0: number, x1: number, a0: number, a1: number, wave = 0) =>
    slab((u, v, w) => {
      const a = mix(a0, a1, v), r = mix(inner, outer, w) * warp(a) + (w < 0.5 ? wave * Math.sin(a * 46) : 0);
      return [mix(x0, x1, u), Math.sin(a) * r, Math.cos(a) * r];
    }, 16, Math.ceil((a1 - a0) * 26), 1);
  const looks: [string, string, Look][] = vein
    ? [["Túnica externa", "#a88199", { lines: ["x", 0.016, 0.16], grain: 3, tone: 0.1, bump: 0.2, soft: 0.6, gloss: 0.25, rough: 0.4 }], ["Túnica média", "#b8635f", { lines: ["o", 0.02, 0.35], grain: 5, soft: 0.5 }], ["Endotélio", "#e59d95", { grain: 14, soft: 0.7, gloss: 0.5, rough: 0.3 }]]
    : [["Túnica externa", "#d98577", { lines: ["x", 0.016, 0.16], grain: 3, tone: 0.1, bump: 0.2, soft: 0.6, gloss: 0.25, rough: 0.4 }], ["Túnica média", "#bf4d46", { lines: ["o", 0.02, 0.42], grain: 5, soft: 0.45 }], ["Endotélio", "#eda59a", { grain: 14, soft: 0.7, gloss: 0.5, rough: 0.3 }]];
  // Seio venoso: um canal dentro da dura-máter, sem músculo na parede.
  if (sinus) [0, 1].forEach((k) => { looks[k] = ["Dura-máter", k ? "#d9c8b4" : "#e6dac8", { lines: ["x", 0.02, 0.2], grain: 4, tone: 0.08, bump: 0.25, soft: 0.5, gloss: 0.3, rough: 0.36 }]; });
  // Vaso da linfa: as mesmas camadas da veia, mais finas e claras.
  if (lymph) { looks[0][1] = "#dcc6a2"; looks[1][1] = "#cd9f80"; looks[2][0] = "Endotélio do vaso da linfa"; looks[2][1] = "#ecd9b2"; }
  const mats = looks.map(([, c, l]) => kit.matter(c, l)), lids = looks.map(([, c, l]) => kit.matter(c, { ...l, both: true }));
  const rows: [number, number, number, number][] = [[r1, r2, -2.9, 0.006], [r2, r3 + 0.004, -1.95, 0.006], [r3, r4, -1.25, 0]];
  // À esquerda as camadas aparecem uma a uma; à direita fica só a metade de trás, aberta para o sangue.
  rows.forEach(([o, i, end], k) => {
    const name = looks[k][0];
    kit.joined(name, [{ g: shell(o, i, -16, end, 0, Math.PI * 2, k === 2 && !vein ? 0.006 : 0) }, { g: shell(o, i, end, 13, Math.PI * 0.52, Math.PI * 1.42) }], mats[k], body);
    kit.joined(name, [{ g: shell(o, i, end, 13, -Math.PI * 0.58, Math.PI * 0.52) }], lids[k], lid);
  });
  if (!vein) {
    const gold = kit.matter("#f3d77c", { grain: 9, soft: 0.7, both: true }), thin = (x0: number, x1: number, a0: number, a1: number, r: number) => surface(6, Math.ceil((a1 - a0) * 40), (u, v) => {
      const a = mix(a0, a1, v), q = r + 0.007 * Math.sin(a * 46);
      return [mix(x0, x1, u), Math.sin(a) * q, Math.cos(a) * q];
    });
    kit.joined("Membrana elástica interna", [{ g: thin(-16, -1.55, 0, Math.PI * 2, r3 + 0.004) }, { g: thin(-1.55, 13, Math.PI * 0.52, Math.PI * 1.42, r3 + 0.004) }], gold, body);
    if (kind === "aorta") kit.joined("Lâminas elásticas", [0.2, 0.4, 0.6, 0.8].map((k) => ({ g: thin(-16, 13, Math.PI * 0.519, Math.PI * 1.421, mix(r3, r2, k)) })), gold, body);
  }
  // Músculo liso: feixes que abraçam o vaso.
  const arc = (r: number, len: number, w: number) => tube(Array.from({ length: 13 }, (_, i): P3 => { const a = (i / 12 - 0.5) * len; return [0, Math.sin(a) * r, Math.cos(a) * r]; }), (k) => w * (0.25 + 0.75 * Math.sin(k * Math.PI)), 6);
  const ring: Item[] = [], wide = vein ? 0.02 : 0.028;
  for (let x = -3.05; x < -2.0; x += wide * 1.6) for (let k = 0; k < 9; k++) ring.push({ p: [x + rnd() * 0.012, 0, 0], spin: (k / 9) * Math.PI * 2 + rnd() * 0.5 + x * 7, c: vary("#ffffff", 0.35, rnd) });
  if (!vein) kit.many("Músculo liso", arc(r2 - 0.004, 0.95, wide), kit.matter("#cf5a50", { soft: 0.5, grain: 12, gloss: 0.2 }), ring, body);
  // Colágeno frouxo e os vasinhos que alimentam a própria parede.
  const wool: { g: T.BufferGeometry; c?: T.Color }[] = [];
  for (let i = 0; i < 150; i++) {
    const back = i < 60, a = back ? rnd() * Math.PI * 2 : kit.between(-0.55, 0.5) * Math.PI, l = kit.between(1, 2.4), x = back ? kit.between(-11, -3 - l) : kit.between(-2.8, 7), d = kit.between(-0.3, 0.3);
    const p = Array.from({ length: 9 }, (_, k): P3 => { const f = k / 8, b = a + d * f, r = r1 * warp(b) + 0.004 + 0.012 * Math.sin(f * 9 + i); return [x + l * f, Math.sin(b) * r, Math.cos(b) * r]; });
    wool.push({ g: tube(p, 0.003 + rnd() * 0.005, 4), c: vary("#ffffff", 0.2, rnd) });
  }
  kit.joined("Colágeno", wool.slice(0, 60), kit.matter("#f3dccb", { soft: 0.6 }), body);
  kit.joined("Colágeno", wool.slice(60), kit.matter("#f3dccb", { soft: 0.6 }), lid);
  const feed = (a: number, w: number, from: number, to: number) => {
    const at = (x: number, da: number): P3 => { const b = a + da, r = r1 * warp(b) + w * 0.5; return [x, Math.sin(b) * r, Math.cos(b) * r]; };
    const n = Math.round((to - from) / 0.8);
    return [{ g: tube(Array.from({ length: 50 }, (_, i) => { const x = mix(from, to, i / 49); return at(x, 0.07 * Math.sin(x * 1.9)); }), w, 8) }, ...Array.from({ length: n }, (_, i) => {
      const x = from + 0.3 + i * 0.8, s = i % 2 ? 1 : -1, d = 0.07 * Math.sin(x * 1.9);
      return { g: tube(curve([at(x, d), at(x + 0.25, d + 0.22 * s), at(x + 0.7, d + 0.42 * s), at(x + 0.95, d + 0.7 * s)], 18), (k) => w * (0.62 - 0.42 * k), 6) };
    })];
  };
  if (radius > 6e-4) for (const [a, color] of [[0.3, "#cf3b35"], [0.46, "#5f2a52"]] as [number, string][]) {
    const m = { gloss: 0.5, soft: 0.4, grain: 9 };
    kit.joined("Vasos da parede", feed(a, 0.017, -11, -2.95), kit.matter(color, m), body);
    kit.joined("Vasos da parede", feed(a, 0.017, -2.9, 10), kit.matter(color, m), lid);
  }
  // Sangue: de longe é um fio vermelho; de perto, células do tamanho real.
  const cell = 3.75e-6 / radius, tint = poor ? "#8e1f2f" : "#c8232c", drop = lymph ? "Linfócito" : "Hemácia";
  /** Na linfa há poucas células, soltas num líquido claro. */
  const few = (list: Item[]) => (lymph ? list.filter((_, i) => (i >> 1) % 9 === 0) : list);
  const bulkMat = lymph ? kit.matter("#e2d08a", { grain: 2, tone: 0.05, bump: 0.05, soft: 0.85, gloss: 0.3, rough: 0.45 }) : kit.matter(tint, { pebble: [Math.max(cell * 2.3, 0.012), 0.9, 0.55], grain: 3, tone: 0.2, soft: 0.4, rough: 0.62 });
  const back = kit.add(lymph ? "Linfa" : "Sangue", surface(4, 40, (u, v) => { const a = mix(Math.PI * 0.5, Math.PI * 1.5, v), r = r4 * 0.97; return [mix(-1.0, 13, u), Math.sin(a) * r * warp(a), Math.cos(a) * r * warp(a) * (v > 0.02 && v < 0.98 ? 0.72 : 1)]; }), bulkMat, body);
  back.scale.y = 0.99;
  const flowMats = [bulkMat];
  // Grãozinhos visíveis de longe mostram o movimento.
  const specks = new T.Group();
  kit.root.add(specks);
  const L = 6, seeds: Item[] = [], coarse = Math.max(cell, 0.013);
  for (let i = 0; i < 800; i++) {
    const a = rnd() * Math.PI * 2, r = r4 * 0.86 * Math.sqrt(rnd()), p: P3 = [rnd() * L, Math.sin(a) * r, Math.cos(a) * r * 0.8 - 0.12];
    if (Math.hypot(p[1], p[2]) < 0.05) continue;
    const it: Item = { p, x: [rnd() - 0.5, rnd() - 0.5, rnd() - 0.5], c: vary("#ffffff", 0.3, rnd) };
    seeds.push(it, { ...it, p: [p[0] - L, p[1], p[2]] });
  }
  const disc = () => (lymph ? new T.SphereGeometry(1, 9, 7) : redCell(1, 9, 4));
  const coarseCells = kit.many(drop, disc().scale(coarse, coarse, coarse), kit.matter(lymph ? "#9a80cc" : poor ? "#a3283a" : "#dd3036", { soft: 0.5, gloss: 0.35, grain: 0.1, tone: 0 }), few(seeds), specks);
  // Perto do centro as células têm o tamanho certo.
  const box = 420e-6 / radius, fine = new T.Group(), dots: Item[] = [];
  kit.root.add(fine);
  for (let i = 0; i < 1150; i++) {
    const near = i % 3 ? 1 : 0.4, p: P3 = [rnd() * box, (rnd() - 0.5) * box * 0.8 * near, (rnd() - 0.55) * box * 0.6 * near];
    if (Math.hypot(p[1], p[2]) < cell * 3) continue;
    const it: Item = { p, x: [rnd() - 0.5, rnd() - 0.5, rnd() - 0.5], c: vary("#ffffff", 0.3, rnd) };
    dots.push(it, { ...it, p: [p[0] - box, p[1], p[2]] });
  }
  kit.many(drop, disc().scale(cell, cell, cell), kit.matter(lymph ? "#9a80cc" : poor ? "#a3283a" : "#d42c33", { soft: 0.5, gloss: 0.35, grain: 0.1, tone: 0 }), few(dots), fine);
  let leaf: ((open: number) => void) | undefined, hinge: P3 | undefined;
  const flap = lymph ? "Valva do vaso da linfa" : "Valva da veia";
  if (valve) {
    // Valva: duas abas, presas na parede como bolsos, que só deixam o sangue ir para o coração.
    const nu = 14, nv = 22, mats2 = kit.matter("#eab7a8", { both: true, soft: 0.8, grain: 8, gloss: 0.4, tone: 0.08 });
    const flaps = [1, -1].map((side) => {
      const at = (u: number, v: number, open: number): P3 => {
        const a = mix(0.36, 1, v) * Math.PI, r = r4 * warp(Math.atan2(side * Math.sin(a), Math.cos(a))) * 0.99, s = Math.sin(a), z = Math.cos(a) * r;
        const free = mix(0.03, 0.82, open) * s * r, belly = Math.sin(u * Math.PI) * 0.16 * s * (1 - open);
        return [2.35 - 1.35 * s * (1 - u) + 0.1 * u * s, side * (mix(s * r, free, u ** 1.25) + belly * r), z];
      };
      if (side < 0) hinge = at(0.12, 0.62, 0.5);
      const g = surface(nu, nv, (u, v) => at(u, v, 1)), mesh = kit.add(flap, g, mats2, body);
      return (open: number) => {
        const p = mesh.geometry.attributes.position as T.BufferAttribute;
        for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) p.setXYZ(i * (nv + 1) + j, ...at(i / nu, j / nv, open));
        p.needsUpdate = true;
        mesh.geometry.computeVertexNormals();
      };
    });
    leaf = (o) => flaps.forEach((f) => f(o));
    leaf(0.8);
  }
  kit.ticks.push((t, k) => {
    const gone = travel(kind, t);
    specks.position.x = (gone * 0.9 * (vein ? 0.6 : 1)) % L;
    fine.position.x = (gone * box * 0.22) % box;
    coarseCells.visible = k < 0.62;
    for (const m of flowMats) m.userData.uniforms.uShift.value.x = gone * 0.9 * (vein ? 0.6 : 1);
    if (!vein) body.scale.set(1, 1 + 0.022 * pulse(t), 1 + 0.022 * pulse(t));
    if (leaf) leaf(0.42 + 0.4 * Math.sin(t * 1.1));
  });
  kit.lids.push((k) => { fine.visible = k > 0.4; });
  opening(kit, lid, 13, -3);
  // As camadas são lidas na borda cortada, que aparece por qualquer lado em que o vaso esteja virado.
  const lip = (name: string, x: number, r: number, a = Math.PI * 0.522) => kit.pin(name, body, x, Math.sin(a) * r * warp(a), Math.cos(a) * r * warp(a) + 0.01);
  if (sinus) lip("Dura-máter", 0.5, (r1 + r2) / 2);
  else {
    lip("Túnica externa", 0.7, (r1 + r2) / 2);
    lip("Túnica média", -0.25, (r2 + r3) / 2);
  }
  if (!vein) kit.pin("Membrana elástica interna", body, -1.42, 0.2, r3 * 0.985);
  kit.pin(looks[2][0], body, vein ? -1.38 : -1.12, -0.2, r4 + (r3 - r4) * 0.9);
  kit.mark(lymph ? "Linfa" : "Hemácia", 0.05, -0.12, 0.1);
  if (hinge) kit.pin(flap, body, ...hinge);
  if (radius > 6e-4) kit.mark("Vasos da parede", -4.4, 0.62, 0.85);
  return kit;
}

/** Célula: viajando junto com uma hemácia. Unidade: 10 µm. */
export function sangue(kind: Vessel = "arteria", flow = kind) {
  const kit = new Kit(29), rnd = kit.rnd, vein = kind === "veia", R = 0.375;
  kit.unit = 1e-5;
  kit.haze = 17;
  kit.back = vein ? "#1b0c14" : "#260e0e";
  const red = vein ? "#9b2036" : "#d3242b";
  const skin = kit.matter(red, { soft: 0.55, gloss: 0.45, rough: 0.34, grain: 1.6, tone: 0.08, bump: 0.05 });
  // A hemácia que vamos abrir: de frente para nós, com a borda grossa no centro da tela.
  const own = kit.add("Hemácia", redCell(R, 48).rotateX(Math.PI / 2), skin);
  own.position.set(0, -0.262, -0.127);
  own.frustumCulled = false;
  const L = 26, near: Item[] = [], far: Item[] = [];
  const free = (p: P3, d: number) => Math.hypot(p[0], p[1] + 0.26, p[2] + 0.1) > d;
  for (let i = 0; i < 620; i++) {
    const p: P3 = [(rnd() - 0.5) * L, kit.between(-9, 9), kit.between(-8.5, 3.4)];
    if (!free(p, 1.05) || (p[2] > 0.3 && Math.hypot(p[0], p[1]) < p[2] * 0.75 + 0.9)) continue;
    (p[2] > -3 && Math.abs(p[1]) < 4 ? near : far).push({ p, x: [rnd() - 0.5, rnd() - 0.5, rnd() - 0.5], spin: rnd() * 6, c: vary("#ffffff", 0.25, rnd) });
  }
  const group = (name: string, g: T.BufferGeometry, m: T.Material, items: Item[]) => {
    const seat = items.map((it) => ({ ...it, w: rnd() * 6, v: 0.05 * (rnd() - 0.5) - 0.012 * (it.p[1] ** 2 + it.p[2] ** 2) * 0.12 })), mesh = kit.many(name, g, m, items);
    const q = new T.Quaternion(), q0 = new T.Quaternion(), y = new T.Vector3(0, 1, 0), ax = new T.Vector3(), mat = new T.Matrix4(), at = new T.Vector3(), one = new T.Vector3(1, 1, 1);
    kit.ticks.push((t) => {
      const g2 = travel(flow, t) * 1.6;
      seat.forEach((s, i) => {
        const x = ((((s.p[0] + s.v * g2 * 6 + L / 2) % L) + L) % L) - L / 2;
        at.set(x, s.p[1] + 0.08 * Math.sin(t * 0.5 + s.w), s.p[2]);
        q0.setFromUnitVectors(y, ax.set(...s.x!).normalize());
        q.setFromAxisAngle(ax.set(Math.sin(s.w), Math.cos(s.w), 0.4).normalize(), t * 0.25 + s.w).multiply(q0);
        mesh.setMatrixAt(i, mat.compose(at, q, one));
      });
      mesh.instanceMatrix.needsUpdate = true;
    });
    return mesh;
  };
  group("Hemácia", redCell(R, 20, 8), skin, near);
  group("Hemácia", redCell(R, 10, 5), skin, far);
  group("Plaqueta", blob([0.13, 0.05, 0.12], 0.2, 3, 12, 8), kit.matter("#c9a3d6", { grain: 18, tone: 0.3, bump: 0.3, soft: 0.6 }), Array.from({ length: 34 }, () => ({ p: [(rnd() - 0.5) * L, kit.between(-6, 6), kit.between(-7, 0.6)] as P3, x: [rnd() - 0.5, rnd(), rnd() - 0.5] as P3 })).filter((i) => free(i.p, 0.9)));
  // Glóbulos brancos: neutrófilo com núcleo em gomos e linfócito com núcleo redondo.
  const white = (name: string, p: P3, r: number, lobes: P3[], nr: number, tint: string) => {
    const g = new T.Group();
    g.position.set(...p);
    kit.root.add(g);
    const coat = kit.add(name, blob([r, r, r], 0.05, p[0], 40, 28), kit.matter(tint, { alpha: 0.46, soft: 1, rough: 0.3, gloss: 0.35, grain: 4, bump: 0.3, tone: 0.1 }), g);
    coat.renderOrder = 3;
    kit.many("Núcleo da célula", blob([nr, nr * 0.86, nr * 0.86], 0.1, 5, 18, 12), kit.matter("#6d47a6", { grain: 12, tone: 0.35, bump: 0.35, soft: 0.6 }), lobes.map((l) => ({ p: l })), g);
    const grains: Item[] = Array.from({ length: name === "Neutrófilo" ? 170 : 26 }, () => { const u = rnd() * 2 - 1, a = rnd() * 6.283, q = r * 0.88 * Math.cbrt(0.3 + 0.7 * rnd()), w = Math.sqrt(1 - u * u); return { p: [q * w * Math.cos(a), q * u, q * w * Math.sin(a)] as P3, s: 0.02 + rnd() * 0.012 }; });
    kit.many("Grânulos", new T.SphereGeometry(1, 6, 5), kit.matter("#d98aa8", { soft: 0.6 }), grains, g);
    kit.ticks.push((t) => { g.rotation.set(t * 0.07, t * 0.1 + p[0], 0); g.position.x = p[0] + 0.25 * Math.sin(t * 0.21 + p[1]); });
  };
  white("Neutrófilo", [-2.6, 1.7, -1.7], 0.56, [[-0.24, 0.1, 0.05], [-0.05, -0.16, 0.1], [0.2, -0.02, 0.05], [0.12, 0.25, -0.08]], 0.17, "#f0dcd8");
  white("Linfócito", [2.9, -1.9, -2.2], 0.46, [[0.03, 0, 0.02]], 0.36, "#cfe0f2");
  // Ao fundo, o endotélio que forra o vaso vai ficando para trás.
  const tile = 42, wallAt = (y: number) => -10.5 + 0.012 * y * y, seedsW = honeycomb(tile / 2 - 0.65, 17, 2.6, 0.5, rnd).map(([x, y]) => [x, y * 0.8] as P2);
  const sheets = packed(seedsW.map(([x, y]) => [x * 0.55, y] as P2), 2.1, { n: 13, gap: 0.02, soft: 2 });
  kit.add("Membrana basal", surface(1, 24, (u, v) => { const y = mix(-16, 16, v); return [mix(-80, 80, u), y, wallAt(y) - 0.02]; }), kit.matter("#a65a58", { both: true, grain: 2, soft: 0.4 }));
  const wall = new T.Group();
  kit.root.add(wall);
  const plates: { g: T.BufferGeometry; c: T.Color }[] = [], cores: Item[] = [];
  for (const o of sheets) {
    const g = pillar(o, 0, 0.32, { round: 0.12, top: 0.1 }).rotateX(Math.PI / 2).scale(1 / 0.55, -1, 1);
    g.translate(0, 0, wallAt(o.at[1]));
    plates.push({ g, c: vary("#ffffff", 0.18, rnd) });
    cores.push({ p: [o.at[0] / 0.55, -o.at[1], wallAt(o.at[1]) + 0.36], s: [0.85, 0.5, 0.2] });
  }
  const bed = kit.joined("Endotélio", plates, kit.matter("#d9786f", { both: true, soft: 0.5, grain: 1.2, tone: 0.14, bump: 0.12, gloss: 0.25 }), wall);
  const nuc = kit.many("Núcleo da célula", new T.SphereGeometry(1, 12, 8), kit.matter("#a0608f", { grain: 3, tone: 0.2, soft: 0.6 }), cores, wall);
  for (const s of [-1, 1]) for (const m of [bed.clone(), nuc.clone()]) { m.position.x = tile * s; wall.add(m); }
  kit.ticks.push((t) => { wall.position.x = -((travel(flow, t) * 1.4) % tile); });
  kit.mark("Hemácia", 0.02, -0.55, -0.02);
  kit.mark("Neutrófilo", -2.6, 2.1, -1.4);
  kit.mark("Linfócito", 2.9, -1.5, -1.9);
  kit.mark("Endotélio", 4.5, 3.6, -10);
  return kit;
}

/** Face de uma hemácia (raio 37,5) cortada na altura `x`, com o eixo em Z. */
function section(x: number, u: number, v: number): P3 {
  const R = 37.4, w = Math.sqrt(Math.max(0, R * R - x * x)), y = -w * Math.cos(u * Math.PI), q = Math.min(1, Math.hypot(x, y) / R);
  return [x, y, ((v * 2 - 1) * 0.5 * Math.sqrt(Math.max(0, 1 - q * q)) * (0.81 + 7.83 * q * q - 4.39 * q ** 4) * R) / 3.91];
}

/** Quatro partes encostadas, como na hemoglobina. */
function lobes(far: number, make: (x: number, y: number, z: number) => T.BufferGeometry) {
  const parts = [[1, 1, 1], [-1, -1, 1], [-1, 1, -1], [1, -1, -1]].map(([x, y, z]) => make(x, y, z).translate(x * far, y * far, z * far)), g = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  return g;
}

/** Dentro da hemácia: um saco cheio de hemoglobina. Unidade: 100 nm. */
export function hemacia(kind: Vessel = "arteria") {
  const kit = new Kit(37), rnd = kit.rnd, vein = kind === "veia", R = 37.5;
  kit.unit = 1e-7;
  kit.haze = 46;
  kit.back = vein ? "#170a12" : "#1f0b0c";
  // O centro da tela cai dentro da borda grossa, um pouco abaixo da membrana.
  const cy = -26.2, cz = -13.35, red = vein ? "#9b2036" : "#d0252c";
  const half = kit.add("Membrana da hemácia", redCell(R, 72).rotateX(Math.PI / 2), kit.matter(red, { soft: 0.55, gloss: 0.4, rough: 0.36, grain: 0.35, tone: 0.1, bump: 0.08, pebble: [0.5, 0.18, 0.08] }));
  half.position.set(0, cy, cz);
  const lidG = new T.Group();
  kit.root.add(lidG);
  lidG.add(half);
  opening(kit, lidG, 40, 0);
  // `opening` some com a tampa no fim; aqui a metade de trás tem de ficar.
  kit.lids.push(() => { lidG.visible = true; });
  // A face cortada acompanha a tampa enquanto ela se abre.
  const cut = kit.add("Hemoglobina", surface(64, 1, (u, v) => section(0, u, v)), kit.matter(vein ? "#8d1f35" : "#c92a2e", { both: true, grain: 0.5, tone: 0.18, bump: 0, pebble: [0.072, 1, 0.6], soft: 0.3 }));
  cut.position.set(0, cy, cz);
  cut.frustumCulled = false;
  const edge = cut.geometry.attributes.position as T.BufferAttribute;
  kit.lids.push((k) => {
    const x = mix(R - 0.05, 0, k);
    for (let i = 0; i <= 64; i++) for (const v of [0, 1]) { const p = section(x, i / 64, v); edge.setXYZ(i * 2 + v, p[0] - 0.05, p[1], p[2]); }
    edge.needsUpdate = true;
  });
  // Hemoglobinas de verdade perto do centro.
  const beads: Item[] = [], plain: Item[] = [], step = 0.068;
  honeycomb(1.75, 1.75, step, 0.25, rnd).forEach(([y, z]) => {
    const d = Math.hypot(y, z);
    if (d > 1.75 || z > 0.52 - 0.004 * y * y) return;
    for (let l = 0; l < (d < 0.7 ? 4 : 2); l++) (d < 0.42 ? beads : plain).push({ p: [-0.012 - l * 0.058 + (rnd() - 0.5) * 0.02 - (d < 0.02 ? 0 : 0.012), y + (l % 2) * step * 0.5, z + (l % 2) * step * 0.29], spin: rnd() * 6, x: [rnd() - 0.5, rnd() - 0.5, rnd() - 0.5], c: vary("#ffffff", 0.35, rnd) });
  });
  const clump = kit.matter(vein ? "#a02a40" : "#dd3a36", { grain: 30, tone: 0.1, soft: 0.5 });
  kit.crowd("Hemoglobina", (fine) => lobes(0.0125, (x, y, z) => blob([0.0192, 0.0184, 0.0188], 0.12, x + 2 * y + z, fine ? 10 : 6, fine ? 7 : 4)), clump, beads, 0.22);
  kit.many("Hemoglobina", new T.SphereGeometry(0.031, 6, 5), clump, plain);
  // Membrana de verdade: duas camadas de gordura, com proteínas e a rede que dá elasticidade.
  const heads: Item[] = [], tails: Item[] = [], top = (y: number) => 0.66 - 0.0043 * y * y;
  for (let y = -2.4; y <= 2.4; y += 0.0085) for (let j = 0; j < 4; j++) {
    const x = -0.004 - j * 0.0085 + (rnd() - 0.5) * 0.002, z = top(y);
    heads.push({ p: [x, y, z] }, { p: [x, y, z - 0.044] });
    if (j < 2) tails.push({ p: [x, y, z - 0.012], x: [0, 0, 1] }, { p: [x, y, z - 0.032], x: [0, 0, 1] });
  }
  kit.crowd("Fosfolipídio", (fine) => new T.SphereGeometry(0.0046, fine ? 7 : 5, fine ? 5 : 3), kit.matter("#f3c76a", { soft: 0.5, tone: 0 }), heads, 0.9);
  kit.many("Cauda de gordura", new T.CylinderGeometry(0.0016, 0.0016, 0.017, 4).rotateZ(Math.PI / 2), kit.matter("#e9dcc0", { soft: 0.4, tone: 0 }), tails);
  kit.many("Proteína da membrana", blob([0.04, 0.034, 0.046], 0.2, 4, 14, 10), kit.matter("#8fb4e8", { grain: 40, bump: 0.3, soft: 0.5 }), [-2.05, -1.25, -0.62, 0.34, 0.92, 1.7].map((y) => ({ p: [-0.02, y, top(y) - 0.022] })));
  kit.joined("Espectrina", Array.from({ length: 13 }, (_, i) => {
    const y = -2.4 + i * 0.38;
    return { g: tube(Array.from({ length: 26 }, (_, k): P3 => { const f = y + (k / 25) * 0.44; return [-0.02 - 0.012 * Math.cos(k * 0.9), f, top(f) - 0.085 - 0.018 * Math.sin(k * 0.8 + i)]; }), 0.0055, 5) };
  }), kit.matter("#7fd3a7", { soft: 0.6, grain: 40 }));
  kit.mark("Membrana da hemácia", 0, 1.1, top(1.1));
  kit.mark("Espectrina", 0, -0.7, top(0.7) - 0.09);
  kit.mark("Hemoglobina", 0, 0, -0.03);
  return kit;
}

/** Molécula: a hemoglobina medida por raios X (2DN2). Unidade: 1 nm. */
export async function hemoglobina(kind: Vessel = "arteria") {
  const all = await crystal("2DN2"), kit = new Kit(43), rnd = kit.rnd, vein = kind === "veia";
  kit.unit = 1e-9;
  kit.haze = 34;
  kit.back = vein ? "#150a14" : "#1c0b0f";
  const irons = all.filter((a) => a.element === "FE"), center = irons.reduce((v, a) => v.add(point(a)), new T.Vector3()).multiplyScalar(1 / irons.length);
  const iron = irons.find((a) => a.chain === "B") ?? irons[0], out = point(iron).sub(center).normalize();
  // A borda do heme aponta para fora da proteína: é por ela que olhamos.
  const heme = all.filter((a) => a.residue === "HEM" && a.chain === iron.chain), edge = heme.filter((a) => /^(CGA|CGD|O1A|O2A|O1D|O2D)$/.test(a.name)).reduce((v, a) => v.add(point(a).sub(point(iron))), new T.Vector3()).normalize();
  const face = edge.clone().add(out.multiplyScalar(0.4)).normalize(), flat = new T.Vector3();
  const n = (name: string) => point(heme.find((a) => a.name === name)!);
  flat.crossVectors(n("NA").sub(n("NC")), n("NB").sub(n("ND"))).normalize();
  const side = flat.clone().cross(face).normalize(), up = face.clone().cross(side).normalize();
  const atoms = settle(all, point(iron), side, up).map((a) => ({ ...a, p: a.p.map((v) => v / 10) as P3 }));
  const ball = new T.SphereGeometry(0.178, 8, 6), tints: Record<string, string> = { A: "#e98a78", B: "#d8657d", C: "#f0a184", D: "#c9799f" };
  const front = new T.Group();
  kit.root.add(front);
  const isFront = (p: P3) => p[2] > -0.25 && Math.hypot(p[0], p[1]) < 1.25;
  for (const chain of ["A", "B", "C", "D"]) {
    const list = atoms.filter((a) => a.chain === chain && a.residue !== "HEM"), name = chain === "A" || chain === "C" ? "Globina alfa" : "Globina beta";
    const mat = kit.matter(tints[chain], { grain: 3, tone: 0.08, bump: 0, soft: 0.55, rough: 0.42 }), items = (f: boolean) => list.filter((a) => isFront(a.p) === f).map((a): Item => ({ p: a.p, c: vary("#ffffff", 0.14, rnd) }));
    kit.many(name, ball, mat, items(false));
    kit.many(name, ball, mat, items(true), front);
  }
  const hemes = atoms.filter((a) => a.residue === "HEM");
  kit.many("Heme", ball, kit.matter(vein ? "#8b1130" : "#ff2d1f", { glow: 0.35, tone: 0, soft: 0.6 }), hemes.filter((a) => a.element !== "FE").map((a) => ({ p: a.p, s: 0.86 })));
  kit.many("Ferro", new T.SphereGeometry(0.15, 18, 14), kit.matter("#ffb23e", { glow: 0.5, tone: 0, gloss: 0.5 }), hemes.filter((a) => a.element === "FE").map((a) => ({ p: a.p })));
  // Vizinhas apertadas e água em volta.
  const mid = settle([{ ...iron, x: center.x, y: center.y, z: center.z }], point(iron), side, up)[0].p.map((v) => v / 10) as P3;
  const around: Item[] = [];
  for (let layer = 0; layer < 4; layer++) for (const [a, b] of honeycomb(layer ? 74 : 60, 46, 6.7, 0.25, rnd)) {
    // A pilha recua para os lados e abre espaço na frente da que vamos ver.
    const p: P3 = [mid[0] + a + (layer % 2) * 3.3, mid[1] + b + (layer % 2) * 1.9, mid[2] + 1.5 - layer * 5.6 - 0.02 * a + (rnd() - 0.5) * 1.4], d = Math.hypot(p[0] - mid[0], p[1] - mid[1], p[2] - mid[2]);
    if (d > 6.1 && !(layer === 0 && p[0] > mid[0] - 1 && p[0] < mid[0] + 16 && Math.abs(b) < 9)) around.push({ p, x: [rnd() - 0.5, rnd() - 0.5, rnd() - 0.5], c: vary("#ffffff", 0.2, rnd) });
  }
  kit.crowd("Hemoglobina", (fine) => lobes(1.2, (x, y, z) => blob([1.88, 1.78, 1.83], 0.12, x + 2 * y + z, fine ? 9 : 6, fine ? 6 : 4)), kit.matter(vein ? "#93304a" : "#d5443f", { pebble: [0.42, 0.7, 0.35], soft: 0.45, grain: 1, tone: 0.1 }), around, 17);
  // Oxigênio passeando: dois átomos por molécula.
  const o2 = new T.CapsuleGeometry(0.15, 0.12, 6, 12).rotateZ(Math.PI / 2);
  const gas = kit.many("Oxigênio (O₂)", o2, kit.matter("#ff5b4a", { glow: 0.35, tone: 0, gloss: 0.5 }), Array.from({ length: vein ? 10 : 34 }, () => ({ p: [0, 0, 0] as P3 })));
  const seat = Array.from({ length: gas.count }, () => [rnd() * 6, kit.between(3.4, 9), rnd() * 6, rnd() * 6]), mat = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), at = new T.Vector3(), one = new T.Vector3(1, 1, 1);
  kit.ticks.push((t, k) => {
    seat.forEach(([a, r, b, c], i) => {
      at.set(mid[0] + Math.cos(a + t * 0.12) * r * 1.3, mid[1] + Math.sin(b + t * 0.17) * r * 0.8, mid[2] + 2 + Math.sin(a + t * 0.12) * r * 0.5);
      gas.setMatrixAt(i, mat.compose(at, q.setFromEuler(e.set(t * 0.8 + c, t + a, 0)), one));
    });
    gas.instanceMatrix.needsUpdate = true;
    // A proteína se abre na frente do heme.
    const s = 1 - smooth((k - 0.3) / 0.35);
    front.visible = s > 0.02;
    front.position.z = (1 - s) * 2.2;
    front.scale.setScalar(Math.max(0.02, s));
  });
  kit.mark("Globina alfa", mid[0] - 1.6, mid[1] + 1.9, mid[2] + 2);
  kit.mark("Globina beta", 1.3, 1.5, 0.3);
  kit.mark("Heme", 0.35, 0.05, 0.3);
  kit.mark("Ferro", 0, 0, 0.1);
  return kit;
}

/** Átomos: o heme com o ferro no centro e o oxigênio encaixando. Unidade: 1 Å. */
export async function heme(kind: Vessel = "arteria") {
  const all = await crystal("2DN2"), kit = new Kit(47), vein = kind === "veia";
  kit.unit = 1e-10;
  kit.haze = 24;
  kit.back = "#120b12";
  const ring = all.filter((a) => a.residue === "HEM" && a.chain === "B"), iron = ring.find((a) => a.element === "FE")!, get = (n: string) => point(ring.find((a) => a.name === n)!);
  const x = get("NA").sub(get("NC")), y = get("NB").sub(get("ND")), his = all.filter((a) => a.chain === "B" && a.number === 92 && a.residue === "HIS"), far = all.filter((a) => a.chain === "B" && a.number === 63 && a.residue === "HIS");
  // Eixo Y: do lado da histidina que segura o ferro para o lado do oxigênio.
  const normal = x.clone().cross(y).normalize(), mid = get("NA").add(get("NB")).add(get("NC")).add(get("ND")).multiplyScalar(0.25);
  if (normal.dot(point(his.find((a) => a.name === "NE2")!).sub(mid)) > 0) normal.negate();
  // O anel fica inclinado para nós, para dar para ver o ferro no meio dele.
  const lean = 0.62, across = x.clone().normalize().cross(normal), upward = normal.clone().multiplyScalar(Math.cos(lean)).addScaledVector(across, -Math.sin(lean));
  const put = (list: typeof all) => settle(list, mid, x, upward).map((a) => ({ e: a.e, name: a.name, p: a.p }));
  const flat = put(ring.filter((a) => a !== iron)), hold = put(his), gate = put(far), fe = put([iron])[0];
  molecule(kit, flat, { tint: "#7a5a50" });
  const moving = new T.Group();
  kit.root.add(moving);
  molecule(kit, hold, { tint: "#4f7a72", parent: moving });
  molecule(kit, gate, { tint: "#4f7a72" });
  const metal = kit.add("Ferro", new T.SphereGeometry(0.78, 32, 24), kit.matter("#ef6a2a", { gloss: 0.6, rough: 0.3, tone: 0, glow: 0.15 }), moving);
  metal.position.set(...fe.p);
  const ligands = flat.filter((a) => /^N[ABCD]$/.test(a.name)).map((a): [P3, P3] => [a.p, fe.p]);
  dashes(kit, "Ligação com o ferro", [...ligands, [hold.find((a) => a.name === "NE2")!.p, fe.p]], "#ffd9a0");
  // O₂: ilustração sobre a estrutura medida sem oxigênio. Fe–O 1,8 Å; O–O 1,24 Å; ângulo perto de 156°.
  const gas = new T.Group(), oxy = kit.matter("#ff4c3d", { gloss: 0.6, rough: 0.28, tone: 0, glow: 0.12 });
  const above = new T.Group();
  above.rotation.x = lean;
  kit.root.add(above);
  above.add(gas);
  kit.many("Oxigênio (O₂)", new T.SphereGeometry(0.5, 26, 18), oxy, [{ p: [0, 0, 0] }, { p: [0.5, 1.13, 0.05] }], gas);
  kit.many("Oxigênio (O₂)", new T.CylinderGeometry(0.16, 0.16, 1.24, 12), oxy, [{ p: [0.25, 0.565, 0.025], x: [1.13, -0.5, 0] }], gas);
  kit.ticks.push((t, k) => {
    const f = (t / 9) % 1, on = vein ? 1 - smooth((f - 0.25) / 0.3) * (f < 0.85 ? 1 : 1 - smooth((f - 0.85) / 0.15)) : smooth((f - 0.12) / 0.22) * (1 - smooth((f - 0.86) / 0.14));
    const hold2 = Math.max(on, smooth((k - 0.7) / 0.2));
    // Sem oxigênio o ferro fica um pouco fora do anel; com oxigênio ele entra no plano.
    moving.position.set(0, -fe.p[1] * hold2 * 0.92, -fe.p[2] * hold2 * 0.92);
    gas.position.set(mix(5.5, 0.02, hold2), mix(8, 1.8, hold2), mix(5, 0, hold2));
    gas.rotation.z = (1 - hold2) * 2 + 0.05 * Math.sin(t * 5);
  });
  kit.pin("Ferro", metal, 0, 0, 0.7);
  kit.pin("Oxigênio (O₂)", gas, 0.4, 0.9, 0.4);
  kit.mark("Nitrogênio", ...flat.find((a) => a.name === "NA")!.p);
  kit.pin("Histidina", moving, ...hold.find((a) => a.name === "CG")!.p);
  kit.mark("Heme", ...flat.find((a) => a.name === "CHC")!.p);
  return kit;
}
