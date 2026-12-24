import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Kit, blob, circle, curve, cutTube, honeycomb, matrixOf, mix, redCell, slab, smooth, strand, surface, tube, vary, type Item, type P2, type P3 } from "./deepKit";

export type Fibre = "tendao" | "osso" | "dentina" | "pele" | "cornea" | "disco";

/** Tampa maciça que recua até o corte. */
export function retreat(kit: Kit, group: T.Group) {
  kit.lids.push((k) => {
    group.scale.x = Math.max(1e-3, 1 - k);
    group.visible = k < 0.99;
  });
}
/** Anéis no corte, um dentro do outro, com degraus pequenos. */
function lamellae(at: P2, radii: number[], x: number[], n: number, color: (i: number) => T.Color | string) {
  const parts: { g: T.BufferGeometry; c: T.Color | string }[] = [];
  for (let i = 0; i + 1 < radii.length; i++) {
    const [a, b] = [radii[i], radii[i + 1]];
    parts.push({ g: surface(1, n, (u, v) => { const t = v * Math.PI * 2, r = mix(b, a, u); return [x[i], at[0] + Math.cos(t) * r, at[1] + Math.sin(t) * r]; }), c: color(i) });
    if (i) parts.push({ g: surface(1, n, (u, v) => { const t = v * Math.PI * 2; return [mix(x[i], x[i - 1], u), at[0] + Math.cos(t) * a, at[1] + Math.sin(t) * a]; }), c: color(i) });
  }
  return parts;
}

/** Tecido: osso compacto com ósteons por fora e osso esponjoso por dentro. Unidade: 1 mm. */
export function osso() {
  const kit = new Kit(53), rnd = kit.rnd;
  kit.unit = 1e-3;
  kit.haze = 10;
  kit.back = "#15120f";
  const step = 0.225, top = 0.42, low = -2.5, bone = "#e3d2b1";
  // O ósteon do meio fica um pouco abaixo da chegada: vamos cair ao lado de uma das suas células.
  const home: P2 = [0.011, -0.065], seeds = honeycomb(9, 3.4, step, 0.3, rnd).map(([y, z]) => [y + home[0], z + home[1]] as P2).filter(([, z]) => z > low + 0.05 && z < top - 0.16);
  const mid = seeds.reduce((a, b) => (Math.hypot(b[0] - home[0], b[1] - home[1]) < Math.hypot(a[0] - home[0], a[1] - home[1]) ? b : a));
  mid[0] = home[0];
  mid[1] = home[1];
  const face = kit.matter(bone, { grain: 7, tone: 0.12, bump: 0.15, rough: 0.62, soft: 0.3, both: true }), rods: { g: T.BufferGeometry; c?: T.Color | string }[] = [];
  const holes: Item[] = [], canals: Item[] = [], rays: Item[] = [];
  for (const s of seeds) {
    const d = Math.hypot(s[0], s[1]), own = s === mid, r = own ? 0.112 : 0.085 + rnd() * 0.03, c = vary("#ffffff", 0.12, rnd), canal = own ? 0.024 : 0.018 + rnd() * 0.01;
    const count = d < 0.8 ? 7 : d < 2.2 ? 4 : 2, radii = Array.from({ length: count + 1 }, (_, i) => mix(canal, r, i / count));
    rods.push(...lamellae(s, radii, radii.map((_, i) => (d < 2.2 ? 0.0018 * (i % 2) : 0) + 0.0008 * i), d < 0.8 ? 30 : d < 2.2 ? 14 : 9, (i) => c.clone().multiplyScalar(i % 2 ? 0.84 : 1)));
    if (d < 4) canals.push({ p: [-0.26, s[0], s[1]], s: [0.26, canal * 1.02, canal * 1.02] });
    if (d > 0.62) continue;
    for (let i = 1; i < count; i++) {
      const n = Math.round((radii[i] * Math.PI * 2) / 0.034), shift = rnd() * 6;
      for (let k = 0; k < n; k++) {
        const a = own && i === 4 && k === 0 ? Math.PI / 2 : (k / n) * Math.PI * 2 + (own && i === 4 ? Math.PI / 2 : shift) + (k ? (rnd() - 0.5) * 0.25 : 0);
        const p: P3 = [0.0035, s[0] + Math.cos(a) * radii[i], s[1] + Math.sin(a) * radii[i]];
        holes.push({ p, x: [0, -Math.sin(a), Math.cos(a)], s: [0.0085, 0.0036, 0.0032] });
        if (d < 0.36) for (let j = 0; j < 14; j++) {
          const side = j % 2 ? 1 : -1, b = a + (rnd() - 0.5) * 0.9, l = 0.008 + rnd() * 0.007, o = (rnd() - 0.5) * 0.014;
          rays.push({ p: [0.0042, p[1] - Math.sin(a) * o + Math.cos(b) * side * l * 0.6, p[2] + Math.cos(a) * o + Math.sin(b) * side * l * 0.6], x: [0, Math.cos(b), Math.sin(b)], s: [l, 0.00035, 0.00035] });
        }
      }
    }
  }
  kit.joined("Ósteon", rods, face);
  kit.many("Canal central", new T.CylinderGeometry(1, 1, 2, 14, 1, true).rotateZ(Math.PI / 2), kit.matter("#4a2a20", { both: true, grain: 20 }), canals);
  kit.crowd("Osteócito na lacuna", (fine) => new T.SphereGeometry(1, fine ? 10 : 5, fine ? 8 : 4), kit.matter("#5c3d4e", { soft: 0.5, tone: 0.1, grain: 60 }), holes, 0.3);
  kit.many("Canalículo", new T.CylinderGeometry(1, 1, 1, 4, 1, true).rotateZ(Math.PI / 2), kit.matter("#8a6a52", { tone: 0 }), rays);
  // Bloco de osso atrás do corte, mais as lamelas que dão a volta por fora.
  const wave = (y: number, x: number) => 0.05 * Math.sin(y * 0.8 + x * 0.3) + 0.02 * Math.sin(y * 2.3 - x);
  const solid = kit.matter("#dcc9a5", { grain: 6, tone: 0.16, bump: 0.2, rough: 0.66, soft: 0.25, lines: ["x", 0.05, 0.2] });
  kit.add("Osso compacto", slab((u, v, w) => { const x = mix(-14, -0.006, u), y = mix(-9, 9, v); return [x, y, mix(low, top + wave(y, x), w)]; }, 10, 40, 1), solid);
  kit.joined("Lamelas externas", [0, 1, 2, 3].map((i) => ({ g: slab((u, v, w) => { const x = mix(-0.02, 0.004 + 0.004 * i, u), y = mix(-9, 9, v), z = top + wave(y, x) - i * 0.034; return [x, y, z - 0.031 * (1 - w)]; }, 1, 60, 1), c: i % 2 ? "#d8c4a0" : "#efe0c2" })), kit.matter("#ffffff", { grain: 9, tone: 0.1, rough: 0.6, soft: 0.3 }));
  // Vasos dentro dos canais, ligados por canais em ângulo reto.
  const vessels: { g: T.BufferGeometry; c?: string }[] = [], veins: { g: T.BufferGeometry; c?: string }[] = [];
  for (const s of seeds) if (Math.hypot(...s) < 2.4) for (const [list, dy, dz, r] of [[vessels, -0.0075, 0, 0.0065], [veins, 0.0068, 0.003, 0.0078]] as [typeof vessels, number, number, number][]) {
    const { wall, blood } = cutTube([[-0.5, s[0] + dy, s[1] + dz], [0.004 + rnd() * 0.012, s[0] + dy, s[1] + dz]], r, 14);
    list.push({ g: wall }, { g: blood, c: "#7a1a20" });
  }
  const links = seeds.filter((s) => Math.hypot(...s) < 1.9 && rnd() < 0.12).map((s) => { const to = seeds.filter((q) => q !== s && Math.hypot(q[0] - s[0], q[1] - s[1]) < step * 1.35)[0]; return to && { g: tube(curve([[0.002, s[0], s[1]], [0.007, (s[0] + to[0]) / 2 + 0.01, (s[1] + to[1]) / 2], [0.002, to[0], to[1]]], 10), 0.0085, 8) }; }).filter(Boolean) as { g: T.BufferGeometry }[];
  kit.joined("Vaso do osso", vessels, kit.matter("#d43a34", { gloss: 0.4, soft: 0.5 }));
  kit.joined("Vaso do osso", veins, kit.matter("#5e3568", { gloss: 0.4, soft: 0.5 }));
  if (links.length) kit.joined("Canal perfurante", links, kit.matter("#c4463d", { gloss: 0.4, soft: 0.5 }));
  // Osso esponjoso: traves com medula entre elas.
  const nodes: P3[] = [], cell = 0.82;
  for (let x = -5; x <= 0; x++) for (let y = -10; y <= 10; y++) for (let z = 0; z < 4; z++) nodes.push([x * cell - 0.08 + (rnd() - 0.5) * 0.4 * (x ? 1 : 0.1), y * cell + (rnd() - 0.5) * 0.45, low - 0.1 - z * cell + (z ? (rnd() - 0.5) * 0.45 : 0)]);
  const bars: { g: T.BufferGeometry; c: T.Color }[] = [];
  for (let i = 0; i < nodes.length; i++) {
    const a = nodes[i];
    bars.push({ g: blob([0.17, 0.17, 0.17], 0.15, i, 9, 7).translate(...a), c: vary("#ffffff", 0.1, rnd) });
    for (let j = i + 1; j < nodes.length; j++) {
      const b = nodes[j], d = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
      if (d < cell * 1.22 && rnd() < 0.72) bars.push({ g: tube(curve([a, [(a[0] + b[0]) / 2 + (rnd() - 0.5) * 0.14, (a[1] + b[1]) / 2 + (rnd() - 0.5) * 0.14, (a[2] + b[2]) / 2 + (rnd() - 0.5) * 0.14], b], 7), (k) => 0.085 + 0.09 * Math.abs(k * 2 - 1) ** 2, 7, { cap: 0 }), c: vary("#ffffff", 0.1, rnd) });
    }
  }
  kit.joined("Osso esponjoso", bars, kit.matter("#ddc9a4", { grain: 5, tone: 0.16, bump: 0.25, rough: 0.6, soft: 0.35 }));
  kit.add("Medula óssea", slab((u, v, w) => [mix(-14, -0.3, u) - 0.12 * Math.sin(v * 60) * Math.cos(w * 9), mix(-9, 9, v), mix(-6.5, low + 0.02, w)], 1, 70, 12), kit.matter("#9c2f2c", { pebble: [0.09, 0.9, 0.45], grain: 3, tone: 0.3, soft: 0.45 }));
  // Periósteo: a pele do osso, com seus vasinhos.
  const film = (x0: number, x1: number, up: number) => surface(24, 50, (u, v) => { const x = mix(x0, x1, u) + (x1 < 1 ? 0.12 * Math.sin(v * 41) * u : 0), y = mix(-9, 9, v); return [x, y, top + wave(y, x) + up]; });
  const membrane = { grain: 4, tone: 0.16, bump: 0.2, rough: 0.35, soft: 0.6, gloss: 0.35, both: true, alpha: 0.86 }, lid = new T.Group();
  kit.root.add(lid);
  kit.add("Periósteo", film(-14, -0.55, 0.035), kit.matter("#d9a593", membrane)).renderOrder = 2;
  kit.add("Osso compacto", slab((u, v, w) => { const x = mix(-0.004, 12, u), y = mix(-9, 9, v); return [x, y, mix(low - 3, top + wave(y, x), w)]; }, 10, 40, 1), kit.matter("#dcc9a5", { grain: 6, tone: 0.16, rough: 0.66, soft: 0.25, dots: [0.22, 0.4], lines: ["x", 0.05, 0.2] }), lid);
  kit.add("Periósteo", film(-0.56, 12, 0.035), kit.matter("#d9a593", membrane), lid).renderOrder = 2;
  const web = (x0: number, x1: number, parent: T.Object3D, color: string, off: number) => kit.joined("Vaso do periósteo", Array.from({ length: 5 }, (_, i) => {
    const y = -5.5 + i * 2.6 + off;
    return { g: tube(Array.from({ length: 40 }, (_, k): P3 => { const x = mix(x0, x1, k / 39), q = y + 0.5 * Math.sin(x * 0.7 + i * 2); return [x, q, top + wave(q, x) + 0.05]; }), 0.022, 6) };
  }), kit.matter(color, { gloss: 0.5, soft: 0.4 }), parent);
  for (const [c, o] of [["#c9443c", 0], ["#5f3263", 0.12]] as [string, number][]) { web(-14, -0.8, kit.root, c, o); web(-0.8, 12, lid, c, o); }
  retreat(kit, lid);
  kit.mark("Periósteo", -1.1, 0.35, top + 0.06);
  kit.mark("Ósteon", 0.01, home[0] - 0.08, home[1] - 0.05);
  kit.mark("Canal central", 0.02, home[0], home[1]);
  kit.mark("Osteócito na lacuna", 0.006, home[0], home[1] + 0.07);
  kit.mark("Osso esponjoso", -0.1, -1.2, low - 0.6);
  kit.mark("Medula óssea", -0.3, 0.9, low - 0.8);
  kit.mark("Lamelas externas", 0.02, -0.7, top - 0.04);
  return kit;
}

/** Célula: o osteócito preso na sua lacuna. Unidade: 10 µm. */
export function osteocito() {
  const kit = new Kit(59), rnd = kit.rnd, C: P2 = [1.1, -6.5];
  kit.unit = 1e-5;
  kit.haze = 16;
  kit.back = "#15100e";
  // Cada lacuna: centro e tamanho no corte. A maior é a que olhamos de perto.
  const rooms: { at: P2; r: P2 }[] = [{ at: [1.1, 0.5], r: [1.02, 0.46] }];
  for (const [ring, shift, n] of [[4.6, 0.6, 7], [5.8, 2.2, 8], [8.3, 1.25, 11], [9.8, 1.7, 13]]) for (let k = 0; k < n; k++) {
    const a = shift + (k / n) * Math.PI * 2 + (rnd() - 0.5) * 0.2, at: P2 = [C[0] + Math.cos(a) * ring, C[1] + Math.sin(a) * ring];
    if (at[1] > -5 && at[1] < 6.5 && Math.abs(at[0]) < 9 && Math.hypot(at[0] - 1.1, at[1] - 0.5) > 2.3) rooms.push({ at, r: [0.8 + rnd() * 0.25, 0.32 + rnd() * 0.1] });
  }
  const dent = (y: number, z: number) => {
    let d = 0;
    for (const { at, r } of rooms) {
      const a = Math.atan2(z - C[1], y - C[0]), dy = y - at[0], dz = z - at[1], t = -Math.sin(a) * dy + Math.cos(a) * dz, n = Math.cos(a) * dy + Math.sin(a) * dz, k = 1 - (t / r[0]) ** 2 - (n / r[1]) ** 2;
      if (k > 0) d = Math.max(d, Math.sqrt(k));
    }
    return d;
  };
  // Matriz do osso em lamelas curvas, com a cavidade escavada. A malha acompanha os anéis.
  const rings = 150, turns = 230, r0 = 2.3, r1 = 17, at = (u: number, v: number): P3 => {
    const r = r0 + (r1 - r0) * u, a = mix(-0.35, 1.35, v) * Math.PI, y = C[0] + Math.cos(a) * r, z = C[1] + Math.sin(a) * r;
    return [-dent(y, z) * 0.95 - 0.02 * smooth(Math.abs(((r / 0.62) % 1) * 2 - 1) * 1.6 - 0.3), y, z];
  };
  const g = surface(rings, turns, at), tint = new Float32Array(g.attributes.position.count * 3), c = new T.Color();
  for (let i = 0; i <= rings; i++) for (let j = 0; j <= turns; j++) {
    const r = r0 + ((r1 - r0) * i) / rings, k = i * (turns + 1) + j, dark = Math.min(0, g.attributes.position.getX(k) + 0.05);
    c.set(Math.floor(r / 0.62) % 2 ? "#efe0c0" : "#e6d2a8").multiplyScalar(Math.max(0.32, 1 + dark * 0.72));
    tint.set([c.r, c.g, c.b], k * 3);
  }
  g.setAttribute("color", new T.BufferAttribute(tint, 3));
  kit.add("Matriz óssea", g, kit.matter("#ffffff", { grain: 9, tone: 0.04, bump: 0.16, rough: 0.6, soft: 0.35, both: true }));
  // Canal central com os vasos que alimentam tudo.
  kit.add("Canal central", surface(1, 60, (u, v) => { const a = v * Math.PI * 2; return [mix(-14, 0, u), C[0] + Math.cos(a) * r0, C[1] + Math.sin(a) * r0]; }), kit.matter("#8d5b45", { both: true, grain: 2, bump: 0.3 }));
  const lane: P3[] = [[-14, C[0] - 0.5, C[1] + 0.3], [-5, C[0] - 0.6, C[1] + 0.4], [3.2, C[0] - 0.4, C[1] + 0.5]];
  const wall = kit.add("Capilar", tube(curve(lane, 30), 0.95, 18, { cap: 0.2 }), kit.matter("#e88f84", { alpha: 0.42, soft: 1, both: true, gloss: 0.4 }));
  wall.renderOrder = 3;
  kit.stream("Hemácia", redCell(0.37, 14, 7), kit.matter("#cc2630", { soft: 0.5, gloss: 0.35 }), curve(lane, 30), 26, 0.03, { spread: 0.45 });
  kit.add("Nervo", tube(curve([[-14, C[0] + 1.2, C[1] - 0.2], [0.8, C[0] + 1.3, C[1]], [2, C[0] + 1.3, C[1] + 0.1]], 12), 0.35, 10), kit.matter("#e9c25a", { soft: 0.5 }));
  // As células e seus braços finos, que entram nos canalículos.
  const flesh = kit.matter("#d58aa0", { alpha: 0.78, soft: 0.9, grain: 3, bump: 0.25, rough: 0.35, gloss: 0.4 }), core = kit.matter("#6a49a4", { grain: 6, tone: 0.3, bump: 0.3, soft: 0.6 });
  const arms: { g: T.BufferGeometry }[] = [], dry: { g: T.BufferGeometry }[] = [];
  rooms.forEach(({ at: [y, z], r }, i) => {
    const a = Math.atan2(z - C[1], y - C[0]), dir = (t: number, n: number): P2 => [y - Math.sin(a) * t + Math.cos(a) * n, z + Math.cos(a) * t + Math.sin(a) * n];
    const body = kit.add("Osteócito", blob([0.62, r[0] * 0.78, r[1] * 0.74], 0.12, i + 2, i ? 16 : 40, i ? 12 : 28), flesh);
    body.rotation.x = a - Math.PI / 2;
    body.position.set(-0.32, y, z);
    body.renderOrder = 2;
    const nucleus = kit.add("Núcleo da célula", blob([0.34, r[0] * 0.38, r[1] * 0.42], 0.06, i, 18, 14), core);
    nucleus.rotation.x = a - Math.PI / 2;
    nucleus.position.set(-0.24, y, z);
    const n = i ? 11 : 40;
    for (let k = 0; k < n; k++) {
      // Braços em estrela, mais numerosos para cima e para baixo, que vão se dividindo.
      const b = (k / n) * Math.PI * 2 + (rnd() - 0.5) * 0.3, s = Math.sin(b), t = Math.cos(b) * r[0], edge = s * r[1], far = (0.7 + 1.5 * rnd() ** 2) * (i ? 0.8 : 1.35), bend = (rnd() - 0.5) * 0.8, spread = Math.cos(b) * far * 0.55;
      const end = dir(t + spread + bend, edge + Math.sign(s || 1) * far * (0.35 + 0.65 * Math.abs(s))), p = [dir(t * 0.6, edge * 0.55), dir(t, edge), dir(t + spread * 0.45 - bend * 0.3, edge + Math.sign(s || 1) * far * 0.42), end];
      const way = curve([[-0.3, ...p[0]], [-0.06, ...p[1]], [-0.004, ...p[2]], [-0.012, ...p[3]]], i ? 10 : 22);
      arms.push({ g: tube(way, (q) => (i ? 0.028 : 0.034) * (1.5 - 1.1 * q), 6) });
      dry.push({ g: tube(way.slice(Math.floor(way.length * 0.3)), 0.036, 5).scale(0.3, 1, 1) });
      if (!i && k % 2) {
        const f = way[12], q = dir(t + spread - bend * 1.6, edge + Math.sign(s || 1) * far * 0.95), fork = curve([[f[0], f[1], f[2]], [-0.004, (f[1] + q[0]) / 2, (f[2] + q[1]) / 2 + 0.05], [-0.012, ...q]], 12);
        arms.push({ g: tube(fork, (u) => 0.02 * (1 - 0.6 * u), 5) });
        dry.push({ g: tube(fork, 0.028, 5).scale(0.3, 1, 1) });
      }
    }
  });
  kit.joined("Braço do osteócito", arms, kit.matter("#cf7f97", { soft: 0.8, gloss: 0.3 }));
  kit.joined("Canalículo", dry, kit.matter("#8b6748", { tone: 0.1 }));
  kit.mark("Osteócito", 0.05, 0.75, 0.55);
  kit.mark("Núcleo da célula", 0.1, 1.2, 0.5);
  kit.mark("Matriz óssea", 0, -1.7, -0.2);
  kit.mark("Canalículo", 0.05, 0.6, 1.9);
  kit.mark("Canal central", 0, C[0] + 1.6, C[1] + 1.6);
  kit.mark("Capilar", 2.6, C[0] - 0.4, C[1] + 1.2);
  return kit;
}

/** Entre as células: fibrilas de colágeno com suas faixas de 67 nanômetros. Unidade: 100 nm. */
export function fibrilas(kind: Fibre = "tendao") {
  const kit = new Kit(61), rnd = kit.rnd, hard = kind === "osso" || kind === "dentina", eye = kind === "cornea";
  kit.unit = 1e-7;
  kit.haze = 34;
  kit.back = hard ? "#15110d" : "#0f1418";
  const step = eye ? 0.62 : hard ? 1.12 : 1.5, W = eye ? 11 : 25, seeds = honeycomb(W, W * 0.8, step, eye ? 0.05 : hard ? 0.25 : 0.5, rnd);
  const near = seeds.reduce((a, b) => (Math.hypot(...b) < Math.hypot(...a) ? b : a));
  near[0] = 0;
  near[1] = 0;
  // No tendão convivem fibrilas grossas e finas; na córnea são todas iguais, por isso ela é transparente.
  const size = (d: number) => (eye ? 0.15 : hard ? 0.46 : d < 0.05 ? 0.62 : [0.3, 0.55, 0.66, 0.42][Math.floor(rnd() * 4)]);
  const color = hard ? "#e6cfa2" : eye ? "#c8e0e4" : "#efe5d1", layers = kind === "tendao" || kind === "disco" ? 1 : 3;
  const mat = kit.matter(color, { bands: [0.67, 0.2, hard ? 0.3 : 0.42], grain: 6, tone: 0.05, bump: 0.12, rough: 0.42, soft: 0.5, gloss: 0.2, dots: [0.05, 0.16] });
  const make = (o: P2[], cut: (d: number, y: number) => number, x0: number) => o.map(([y, z]) => { const d = Math.hypot(y, z), r = size(d); return { g: strand(circle(r, d < 5 ? 16 : 9, [y, z]), x0, cut(d, y), { dome: 0.12, steps: hard || eye ? 1 : 14, sway: hard || eye ? 0 : 0.12, seed: y * 3 + z }), c: vary("#ffffff", 0.16, rnd) }; });
  const slabOf = (z0: number, z1: number) => seeds.filter(([, z]) => z >= z0 && z < z1), ragged = (d: number) => (d < 0.05 ? 0 : kit.between(-1.4, d < 4 ? -0.12 : 0.6));
  const deep = eye ? 2.6 : 5.2, zero = layers === 1 ? [-99, 99] : [-deep * 0.75, deep * 0.55];
  kit.joined("Fibrila de colágeno", make(slabOf(zero[0], zero[1]), ragged, -46), mat);
  if (layers > 1) {
    // Camadas vizinhas com as fibras viradas: como o compensado, que não racha.
    const turned = (z0: number, z1: number, a: number) => {
      // Cada fibra virada também termina na face do corte.
      const flat = Math.cos(a) < 0.2, list = slabOf(z0, z1).filter(([y]) => !flat || y > size(9));
      kit.joined("Fibrila de colágeno", make(list, (_, y) => (flat ? 40 : Math.min(44, y * Math.tan(a) - 0.3 - rnd() * 0.6)), -46), mat).rotation.z = a;
    };
    turned(-99, zero[0], eye ? Math.PI / 2 : 1.0);
    turned(zero[1], 99, eye ? Math.PI / 2 : -0.95);
  }
  if (hard) {
    // Cristais de cálcio e fosfato, em plaquinhas, dentro e em volta das fibrilas.
    const plates: Item[] = [];
    for (const [y, z] of slabOf(zero[0], zero[1])) {
      const d = Math.hypot(y, z);
      if (d > 13) continue;
      for (let i = 0; i < (d < 5 ? 46 : 12); i++) { const a = rnd() * 6.28, r = 0.44 + rnd() * 0.07; plates.push({ p: [-rnd() * (d < 5 ? 5 : 9) - 0.1, y + Math.cos(a) * r, z + Math.sin(a) * r], spin: a + Math.PI / 2, s: [0.5 + rnd() * 0.3, 0.26, 0.035], c: vary("#ffffff", 0.14, rnd) }); }
    }
    kit.many("Cristal de hidroxiapatita", new T.BoxGeometry(1, 1, 1), kit.matter("#f6f1e4", { soft: 0.4, gloss: 0.6, rough: 0.25, grain: 9, tone: 0.08 }), plates);
    kit.mark("Cristal de hidroxiapatita", -0.6, plates[5].p[1], plates[5].p[2]);
  } else {
    // Fios finos de proteoglicano entre uma fibrila e outra.
    const ties: { g: T.BufferGeometry }[] = [], list = slabOf(zero[0], zero[1]).filter((s) => Math.hypot(...s) < (eye ? 4 : 8));
    for (const s of list) for (const q of list) if (s !== q && s[0] < q[0] && Math.hypot(s[0] - q[0], s[1] - q[1]) < step * 1.3) for (let i = 0; i < (eye ? 5 : 3); i++) {
      const x = -0.35 - i * 0.67 - (eye ? 0 : 0.67 * Math.floor(rnd() * 3));
      ties.push({ g: tube([[x, s[0], s[1]], [x + 0.06, (s[0] + q[0]) / 2, (s[1] + q[1]) / 2 + 0.06], [x, q[0], q[1]]], 0.03, 5, { cap: 0 }) });
    }
    if (ties.length) kit.joined("Proteoglicano", ties, kit.matter("#6fb7c4", { soft: 0.7 }));
    kit.mark("Proteoglicano", -1.0, step * 0.5, 0.2);
  }
  kit.mark("Fibrila de colágeno", -1.5, 0, 0.5);
  kit.mark("Faixas do colágeno", -2.35, step, 0.45);
  return kit;
}

/** Molécula: triplas hélices lado a lado, desencontradas. Unidade: 1 nm. */
export function tropocolageno(kind: Fibre = "tendao") {
  const kit = new Kit(67), rnd = kit.rnd, hard = kind === "osso" || kind === "dentina";
  kit.unit = 1e-9;
  kit.haze = 48;
  kit.back = hard ? "#14100d" : "#0c1216";
  const step = 1.72, R = 26, tint = ["#efbd72", "#e88a74", "#86c3d6"];
  const seeds = honeycomb(48, R, step, 0.08, rnd).map(([y, z]) => [y, z - (hard ? 2.6 : 0)] as P2).filter(([, z]) => z < 1.2 && z > (hard ? -24 : -20)), near = seeds.reduce((a, b) => (Math.hypot(...b) < Math.hypot(...a) ? b : a));
  if (!hard) { near[0] = 0; near[1] = 0; }
  const parts: { g: T.BufferGeometry; c: T.Color }[] = [], bulk: { g: T.BufferGeometry; c: T.Color }[] = [], gaps: P3[] = [];
  seeds.forEach(([y, z], i) => {
    // Cada molécula começa 67 nm depois da vizinha; sobra um vão de 40 nm entre uma e a próxima.
    const stage = (Math.round(y / step) + 2 * Math.round(z / (step * 0.866))) % 5, start = ((stage + 5) % 5) * 67 - 134, from = -70, to = 62, shown: [number, number][] = [];
    const a0 = start - 300 + 27, gap: [number, number] = [a0 + 300, a0 + 340];
    shown.push([from, Math.min(to, Math.max(from, gap[0]))], [Math.max(from, Math.min(to, gap[1])), to]);
    if (gap[0] < to && gap[1] > from) gaps.push([(Math.max(from, gap[0]) + Math.min(to, gap[1])) / 2, y, z]);
    const d = Math.hypot(y, z);
    for (const [a, b] of shown) if (b - a > 2) {
      if (d < 5.2 && z > -4) for (let s = 0; s < 3; s++) {
        const n = Math.ceil((b - a) / 1.05), phase = (s / 3) * Math.PI * 2 + i;
        parts.push({ g: tube(Array.from({ length: n + 1 }, (_, k): P3 => { const x = mix(a, b, k / n), t = phase + (x / 8.6) * Math.PI * 2; return [x, y + Math.cos(t) * 0.42, z + Math.sin(t) * 0.42]; }), 0.36, 6), c: vary(tint[s], 0.16, rnd) });
      }
      else bulk.push({ g: strand(circle(0.78, 7, [y, z]), a, b, { dome: 0.6 }), c: vary("#ffffff", 0.24, rnd) });
    }
  });
  kit.joined("Tripla hélice de colágeno", parts, kit.matter("#ffffff", { soft: 0.55, grain: 2.4, tone: 0.12, bump: 0.3, rough: 0.4 }));
  kit.joined("Tripla hélice de colágeno", bulk, kit.matter("#d9b48d", { soft: 0.5, grain: 1.2, tone: 0.14, lines: ["x", 0.6, 0.3], rough: 0.45 }));
  if (hard) {
    const plates: Item[] = gaps.filter(([, y]) => Math.abs(y) < 40 && rnd() < 0.42).map(([x, y, z]) => ({ p: [x + (rnd() - 0.5) * 9, y, z], spin: 0.2 + (rnd() - 0.5) * 0.3, s: [20 + rnd() * 14, 8 + rnd() * 7, 1.8], c: vary("#ffffff", 0.1, rnd) }));
    // O cristal em que vamos entrar.
    plates.push({ p: [-8, 0.8, -1.35], spin: 0, s: [46, 19, 2.6] });
    kit.many("Cristal de hidroxiapatita", new T.BoxGeometry(1, 1, 1, 1, 1, 1), kit.matter("#fff3d6", { soft: 0.7, gloss: 0.8, rough: 0.16, grain: 0.25, tone: 0.04, bump: 0.05, pebble: [0.72, 0.3, 0.12] }), plates);
    kit.mark("Cristal de hidroxiapatita", 4, 3.5, 0);
  } else kit.mark("Vão entre moléculas", gaps.reduce((a, b) => (Math.hypot(...b) < Math.hypot(...a) ? b : a))[0], ...([gaps.reduce((a, b) => (Math.hypot(...b) < Math.hypot(...a) ? b : a))[1], 0.6] as P2));
  kit.mark("Tripla hélice de colágeno", -9, hard ? 6.5 : 0.2, hard ? -1 : 0.8);
  return kit;
}

export type Gristle = "hialina" | "elastica" | "fibrosa";

/** Tecido: cartilagem, lisa e sem vasos, com as células presas na matriz. Unidade: 1 mm. */
export function cartilagem(kind: Gristle = "hialina") {
  const kit = new Kit(71), rnd = kit.rnd, disc = kind === "fibrosa", ear = kind === "elastica";
  kit.unit = 1e-3;
  kit.haze = 8;
  kit.back = "#0e171b";
  const top = 0.5, low = -4.5, tint = disc ? "#d6d3c2" : ear ? "#d8cfa6" : "#c3d8df", wave = (y: number, x: number) => 0.06 * Math.sin(y * 0.7 + 1) + 0.03 * Math.sin(y * 1.9 + x);
  const block = (x0: number, x1: number, parent: T.Object3D, clear: number) => {
    const m = kit.add("Matriz da cartilagem", slab((u, v, w) => { const x = mix(x0, x1, u), y = mix(-9, 9, v); return [x, y, mix(low, top + wave(y, x), w)]; }, 8, 40, 1), kit.matter(tint, { alpha: clear, grain: 1.6, tone: 0.05, bump: 0.03, rough: 0.2, soft: 0.8, gloss: 0.8, ...(disc && { lines: ["x", 0.05, 0.3] as ["x", number, number] }) }), parent);
    m.renderOrder = 4;
    return m;
  };
  // Vidro leitoso: dá para ver as células de dentro perto do corte.
  block(-12, -0.0, kit.root, disc ? 0.62 : 0.5);
  kit.add("Matriz da cartilagem", slab((u, v, w) => [mix(-12, -0.75, u), mix(-9, 9, v), mix(low, top - 0.1, w)], 1, 1, 1), kit.matter(disc ? "#c9c3ac" : ear ? "#cbbd86" : "#a9c9d4", { grain: 2.2, tone: 0.1, bump: 0.05, soft: 0.5, pebble: [0.11, 0.12, 0.2] }));
  // Perto da superfície as células são achatadas; no fundo, redondas e em grupinhos da mesma mãe.
  const nests: Item[] = [], cells: Item[] = [], cores: Item[] = [], far: Item[] = [], near: P2 = [0.0165, 0.004];
  const nest = (y: number, z: number, x: number, first = false) => {
    const deep = smooth((top - z) / 0.9), n = disc ? 1 + Math.floor(rnd() * 3) : first ? 2 : deep < 0.25 ? 1 : 1 + Math.floor(rnd() * 3.4), a0 = first ? 0.25 : disc ? 0 : rnd() * 6;
    for (let i = 0; i < n; i++) {
      const r = disc ? 0.016 * (i - (n - 1) / 2) * 2 : n === 1 ? 0 : 0.0135, tiny = Math.hypot(y, z) > 0.55, a = a0 + (i / n) * Math.PI * 2, dy = disc ? 0 : Math.cos(a) * r, dz = disc ? 0 : Math.sin(a) * r, dx = disc ? r : (rnd() - 0.5) * 0.01, s: P3 = [0.0115, mix(0.017, 0.0118, deep), mix(0.0045, 0.0112, deep)];
      if (tiny) { far.push({ p: [x + dx, y + dy, z + dz], s: [s[0] * 1.2, s[1] * 1.2, s[2] * 1.2], c: vary("#ffffff", 0.3, rnd) }); continue; }
      nests.push({ p: [x + dx, y + dy, z + dz], s: [s[0] * 1.45, s[1] * 1.45, s[2] * 1.45] });
      cells.push({ p: [x + dx, y + dy, z + dz], s, c: vary("#ffffff", 0.2, rnd) });
      cores.push({ p: [x + dx + 0.001, y + dy, z + dz], s: [s[0] * 0.5, s[1] * 0.45, s[2] * 0.48] });
    }
  };
  nest(near[0], near[1], -0.003, true);
  for (const [y, z] of honeycomb(4.4, 2.3, 0.125, 0.75, rnd)) for (let l = 0; l < 4; l++) {
    const zz = z - 1.85 + top, d = Math.hypot(y, zz);
    if (d < 0.07 || (l > 1 && d > 0.6) || (l > 0 && d > 1.3) || (d > 2 && rnd() < (d - 2) / 2.6) || zz < low || zz > top - 0.045 + wave(y, 0)) continue;
    nest(y, zz, -0.004 - l * 0.09 - rnd() * 0.05);
  }
  kit.many("Lacuna", new T.SphereGeometry(1, 12, 9), kit.matter(ear ? "#b79c4e" : "#7fa9c0", { alpha: 0.42, soft: 0.9, tone: 0.05 }), nests).renderOrder = 2;
  kit.many("Condrócito", new T.SphereGeometry(1, 10, 8), kit.matter("#e2a9bb", { soft: 0.7, grain: 60 }), cells);
  kit.many("Condrócito", new T.SphereGeometry(1, 6, 4), kit.matter("#b98ba8", { soft: 0.7, tone: 0 }), far);
  kit.many("Núcleo da célula", new T.SphereGeometry(1, 8, 6), kit.matter("#6d4aa6", { soft: 0.6 }), cores);
  if (kind !== "hialina") {
    // Fibras: elásticas (ramificadas) na orelha; feixes grossos de colágeno nos discos e meniscos.
    const wires: { g: T.BufferGeometry; c: T.Color }[] = [];
    for (let i = 0; i < 520; i++) {
      const y = kit.between(-3.5, 3.5), z = kit.between(-2.8, top - 0.05), x = -0.02 - rnd() * 0.5, l = disc ? 1.4 : 0.35, a = disc ? 0 : rnd() * 6.28;
      wires.push({ g: tube(curve([[x - (disc ? l : 0.05), y, z], [x - (disc ? l * 0.6 : 0.02), y + Math.cos(a) * l * 0.3 + 0.03, z + Math.sin(a) * l * 0.3], [x + (disc ? 0 : 0.01), y + Math.cos(a + 0.5) * l * (disc ? 0.03 : 0.8), z + Math.sin(a + 0.5) * l * (disc ? 0.03 : 0.8)]], 7), disc ? 0.012 + rnd() * 0.02 : 0.003 + rnd() * 0.003, 5), c: vary("#ffffff", 0.3, rnd) });
    }
    kit.joined(disc ? "Feixe de colágeno" : "Fibra elástica", wires, kit.matter(disc ? "#efe6d2" : "#c79a35", { soft: 0.6, grain: 9 }));
    kit.mark(disc ? "Feixe de colágeno" : "Fibra elástica", -0.02, 0.5, -0.4);
  }
  // Pericôndrio: a capa que traz os vasos, já que dentro da cartilagem não há nenhum.
  const lid = new T.Group();
  kit.root.add(lid);
  const cap = (x0: number, x1: number, parent: T.Object3D) => kit.add("Pericôndrio", slab((u, v, w) => { const x = mix(x0, x1, u), y = mix(-9, 9, v), z = top + wave(y, x); return [x, y, mix(z + 0.004, z + 0.13, w)]; }, 8, 60, 1), kit.matter("#d9a08f", { grain: 6, tone: 0.16, bump: 0.25, rough: 0.4, soft: 0.6, gloss: 0.3, lines: ["x", 0.03, 0.25] }), parent);
  const web = (x0: number, x1: number, parent: T.Object3D) => { for (const [c, o] of [["#cf3f38", 0], ["#5f3263", 0.1]] as [string, number][]) kit.joined("Vaso do pericôndrio", Array.from({ length: 6 }, (_, i) => ({ g: tube(Array.from({ length: 36 }, (_, k): P3 => { const x = mix(x0, x1, k / 35), y = -6 + i * 2.3 + o + 0.35 * Math.sin(x * 0.9 + i * 1.7); return [x, y, top + wave(y, x) + 0.14]; }), 0.018, 6) })), kit.matter(c, { gloss: 0.5, soft: 0.4 }), parent); };
  if (!disc) { cap(-12, -0.02, kit.root); web(-12, 0.02, kit.root); cap(0, 11, lid); web(0, 11, lid); }
  block(0.001, 11, lid, 0.96);
  retreat(kit, lid);
  kit.mark("Condrócito", 0.004, near[0] - 0.01, near[1]);
  kit.mark("Matriz da cartilagem", 0.01, -0.35, -0.3);
  if (!disc) kit.mark("Pericôndrio", -0.02, 0.4, top + 0.1);
  return kit;
}

/** Célula: dois condrócitos na mesma lacuna. Unidade: 10 µm. */
export function condrocito(kind: Gristle = "hialina") {
  const kit = new Kit(73), rnd = kit.rnd, ear = kind === "elastica";
  kit.unit = 1e-5;
  kit.haze = 15;
  kit.back = "#0d1a20";
  const rooms: { at: P2; r: P2 }[] = [{ at: [2.93, 0.72], r: [1.3, 1.16] }, { at: [0.35, 0.05], r: [1.2, 1.1] }];
  // Os dois vizinhos ficam ao lado da chegada, que é na matriz entre eles.
  rooms[0].at = [2.2, 1.15];
  rooms[1].at = [-1.5, -0.15];
  for (const [y, z] of honeycomb(15, 12, 6.2, 0.45, rnd)) if (Math.hypot(y - 0.2, z - 0.6) > 5) { const a = rnd() * 6; rooms.push({ at: [y + Math.cos(a) * 1.25, z + Math.sin(a) * 1.25], r: [1.1, 1.0] }, { at: [y - Math.cos(a) * 1.25, z - Math.sin(a) * 1.25], r: [1.0, 1.12] }); }
  const size = 14, n = 210, g = surface(n, n, (u, v) => {
    // Malha mais fina perto do centro.
    const f = (k: number) => { const q = k * 2 - 1; return size * (0.35 * q + 0.65 * q ** 3); }, y = f(v), z = f(u);
    let d = 0;
    for (const { at, r } of rooms) { const k = 1 - ((y - at[0]) / r[0]) ** 2 - ((z - at[1]) / r[1]) ** 2; if (k > 0) d = Math.max(d, Math.min(1, k * 2.2) ** 0.8); }
    return [-d * 0.95 + 0.02 * Math.sin(y * 1.7) * Math.cos(z * 1.4), y, z];
  }), pos = g.attributes.position, tint = new Float32Array(pos.count * 3), c = new T.Color(), pale = new T.Color(ear ? "#e6dba8" : "#cfe5ec"), rich = new T.Color(ear ? "#c9ac55" : "#7fb0cc"), dark = new T.Color("#4c7f9d");
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i), z = pos.getZ(i);
    let near = 9;
    for (const { at, r } of rooms) near = Math.min(near, Math.hypot((y - at[0]) / r[0], (z - at[1]) / r[1]));
    // Em volta da célula a matriz é mais rica em proteoglicano: por isso cora mais forte.
    c.copy(pale).lerp(rich, 1 - smooth((near - 1) / 1.1)).lerp(dark, near < 1 ? 0.45 : 0);
    tint.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute("color", new T.BufferAttribute(tint, 3));
  kit.add("Matriz da cartilagem", g, kit.matter("#ffffff", { grain: 14, tone: 0.03, bump: 0.05, rough: 0.3, soft: 0.7, gloss: 0.35, both: true }));
  // Fios finos de colágeno aparecendo na superfície do corte.
  kit.joined("Colágeno da cartilagem", Array.from({ length: 240 }, () => { const q = 6 * Math.sqrt(rnd()), b = rnd() * 6.283, y = Math.cos(b) * q, z = Math.sin(b) * q, a = rnd() * 6.283, l = 0.35 + rnd() * 0.5; return { g: tube(curve([[0.01, y, z], [0.022, y + Math.cos(a) * l, z + Math.sin(a) * l], [0.012, y + Math.cos(a + 0.6) * l * 2, z + Math.sin(a + 0.6) * l * 2]], 8), 0.011, 4), y, z }; }).filter(({ y, z }) => rooms.every(({ at, r }) => Math.hypot((y - at[0]) / r[0], (z - at[1]) / r[1]) > 1.5)), kit.matter(ear ? "#fff3cf" : "#f1fbff", { soft: 0.7, tone: 0 }));
  const flesh = kit.matter("#e6a9bd", { alpha: 0.72, soft: 1, grain: 2.4, bump: 0.3, rough: 0.32, gloss: 0.45 }), core = kit.matter("#6a49a4", { grain: 5, tone: 0.3, bump: 0.35, soft: 0.6 }), rough: { g: T.BufferGeometry }[] = [], drops: Item[] = [];
  rooms.forEach(({ at: [y, z], r }, i) => {
    const own = i < 2, coat = kit.add("Condrócito", blob([0.82, r[0] * 0.9, r[1] * 0.9], 0.1, i + 1, own ? 48 : 16, own ? 34 : 12), flesh);
    coat.position.set(-0.32, y, z);
    coat.renderOrder = 3;
    const nucleus = kit.add("Núcleo da célula", blob([0.42, 0.46, 0.44], 0.06, i, own ? 28 : 12, own ? 20 : 9), core);
    nucleus.position.set(-0.22, y + 0.18, z + 0.1);
    if (!own) return;
    // Retículo rugoso e gotas de matriz prontas para sair.
    for (let k = 0; k < 9; k++) rough.push({ g: tube(Array.from({ length: 24 }, (_, j): P3 => { const a = 1.6 + k * 0.1 + (j / 23) * 3.4, q = 0.56 + 0.05 * k + 0.03 * Math.sin(j * 1.3 + k); return [0.02 - k * 0.03, y + 0.18 + Math.cos(a) * q * 0.9, z + 0.1 + Math.sin(a) * q * 0.82]; }), 0.018, 5) });
    for (let k = 0; k < 40; k++) { const a = rnd() * 6.28, q = 0.4 + rnd() * 0.5; drops.push({ p: [0.12 - rnd() * 0.5, y + Math.cos(a) * q * r[0], z + Math.sin(a) * q * r[1]], s: 0.03 + rnd() * 0.05 }); }
  });
  kit.joined("Retículo rugoso", rough, kit.matter("#8f7fd0", { soft: 0.6 }));
  kit.many("Gota de matriz", new T.SphereGeometry(1, 10, 8), kit.matter("#6fc3d8", { soft: 0.9, gloss: 0.5 }), drops);
  if (ear) kit.joined("Fibra elástica", Array.from({ length: 60 }, () => { const y = kit.between(-9, 9), z = kit.between(-7, 7), a = rnd() * 6.3; return { g: tube(curve([[0.04, y, z], [0.07, y + Math.cos(a) * 1.6, z + Math.sin(a) * 1.6], [0.04, y + Math.cos(a + 0.5) * 3.2, z + Math.sin(a + 0.5) * 3.2]], 14), 0.07 + rnd() * 0.05, 6) }; }).filter((_, i) => i > 4), kit.matter("#c99a2e", { soft: 0.7 }));
  kit.mark("Condrócito", 0.3, rooms[0].at[0] + 0.5, rooms[0].at[1] - 0.6);
  kit.mark("Núcleo da célula", 0.2, rooms[1].at[0] + 0.18, rooms[1].at[1] + 0.1);
  kit.mark("Lacuna", 0, rooms[1].at[0] - 1.05, rooms[1].at[1] - 0.45);
  kit.mark("Matriz da cartilagem", 0.02, 0.4, 2.4);
  kit.mark("Colágeno da cartilagem", 0.02, 0.5, -0.4);
  kit.mark("Retículo rugoso", 0.05, rooms[1].at[0] - 0.55, rooms[1].at[1] + 0.05);
  return kit;
}

/** Escova: um fio central com cerdas para todos os lados. */
function brush(core: P3[], bristle: number, step: number, thick: number, rnd: () => number, sides = 4) {
  const spine = tube(core, thick * 1.7, 6), hairs: T.BufferGeometry[] = [], a = new T.Vector3(), d = new T.Vector3(), u = new T.Vector3(), w = new T.Vector3();
  let gone = 0;
  for (let i = 0; i + 1 < core.length; i++) {
    a.set(...core[i]);
    d.set(...core[i + 1]).sub(a);
    const l = d.length();
    d.normalize();
    u.set(0.3, 0.2, 1).cross(d).normalize();
    w.crossVectors(d, u);
    for (; gone < l; gone += step) {
      const p = a.clone().addScaledVector(d, gone), t = rnd() * 6.283, o = u.clone().multiplyScalar(Math.cos(t)).addScaledVector(w, Math.sin(t)).addScaledVector(d, (rnd() - 0.5) * 0.5), b = bristle * (0.7 + rnd() * 0.45), bend = (rnd() - 0.5) * 0.4 * b;
      const m = p.clone().addScaledVector(o, b * 0.5).addScaledVector(d, bend), e = p.clone().addScaledVector(o, b).addScaledVector(u, bend);
      hairs.push(tube([[p.x, p.y, p.z], [m.x, m.y, m.z], [e.x, e.y, e.z]], thick, sides, { cap: 0 }));
    }
    gone -= l;
  }
  return { spine, hairs };
}

/** Entre as células: rede de colágeno fino e escovas que seguram água. Unidade: 100 nm. */
export function matriz() {
  const kit = new Kit(79), rnd = kit.rnd;
  kit.unit = 1e-7;
  kit.haze = 26;
  kit.back = "#0a1a22";
  const net: { g: T.BufferGeometry; c: T.Color }[] = [];
  for (let i = 0; i < 340; i++) {
    const a = rnd() * Math.PI, tilt = (rnd() - 0.5) * 0.7, c: P3 = [kit.between(-24, 0.4), kit.between(-34, 34), kit.between(-28, 22)], l = 30;
    if (c[0] > -1.4) c[0] = -1.4 - rnd() * 2;
    const d: P3 = [Math.sin(tilt) * 0.28, Math.cos(a), Math.sin(a)], bend = (rnd() - 0.5) * 12;
    net.push({ g: tube(curve([[c[0] - d[0] * l, c[1] - d[1] * l, c[2] - d[2] * l], [c[0] + bend * 0.2, c[1] + bend * d[2], c[2] - bend * d[1]], [c[0] + d[0] * l, c[1] + d[1] * l, c[2] + d[2] * l]], 26), 0.1 + rnd() * 0.12, 7), c: vary("#ffffff", 0.2, rnd) });
  }
  kit.joined("Colágeno da cartilagem", net, kit.matter("#efe4cf", { soft: 0.6, grain: 5, tone: 0.1, rough: 0.4 }));
  // Agrecano: escovas presas num fio comprido de ácido hialurônico.
  const string = curve([[-6, -18, -9], [-3, -9, -4], [-0.9, -3, -1.4], [-0.6, 1.4, -0.7], [-2, 7, 2.6], [-5, 18, 5]], 60), spines: { g: T.BufferGeometry }[] = [], hairs: { g: T.BufferGeometry; c: T.Color }[] = [];
  kit.add("Ácido hialurônico", tube(string, 0.05, 7), kit.matter("#f2b04a", { soft: 0.6 }));
  const plant = (from: P3, dir: P3, l: number, fine: boolean) => {
    const core = Array.from({ length: 9 }, (_, k): P3 => { const f = k / 8; return [from[0] + dir[0] * l * f + 0.25 * Math.sin(f * 5 + from[1]), from[1] + dir[1] * l * f + 0.2 * Math.sin(f * 4 + 1), from[2] + dir[2] * l * f + 0.2 * Math.cos(f * 6)]; }), b = brush(core, 0.42, fine ? 0.022 : 0.045, fine ? 0.0085 : 0.012, rnd, 3);
    spines.push({ g: b.spine });
    b.hairs.forEach((g) => hairs.push({ g, c: vary("#ffffff", 0.3, rnd) }));
  };
  for (let k = 6; k < 56; k += 2) { const p = string[k], a = k * 2.4; plant(p, [Math.cos(a) * 0.6, Math.sin(a * 0.7) * 0.35, Math.sin(a) * 0.8], 3.4, false); }
  // Outros fios e escovas ao fundo enchem todo o espaço entre as fibras.
  for (let i = 0; i < 26; i++) {
    const a = rnd() * 6.283, c: P3 = [kit.between(-9, -1.6), kit.between(-17, 17), kit.between(-13, 11)], s = Array.from({ length: 24 }, (_, k): P3 => { const f = (k / 23 - 0.5) * 16; return [c[0] + 0.7 * Math.sin(f * 0.5 + i), c[1] + Math.cos(a) * f, c[2] + Math.sin(a) * f + 0.8 * Math.sin(f * 0.4)]; });
    spines.push({ g: tube(s, 0.04, 5) });
    for (let k = 2; k < 22; k += 3) { const b = k * 2.4 + i; plant(s[k], [Math.cos(b) * 0.5, -Math.sin(a) * Math.sin(b), Math.cos(a) * Math.sin(b)], 3, false); }
  }
  // A escova da chegada.
  plant([-0.5, -2.2, -0.75], [0.1, 1, 0.16], 4.0, true);
  kit.joined("Proteoglicano (escova)", spines, kit.matter("#3f8fb0", { soft: 0.6 }));
  kit.joined("Sulfato de condroitina", hairs, kit.matter("#7fdcea", { soft: 0.8, glow: 0.08 }));
  kit.mark("Colágeno da cartilagem", -1.4, 6.5, 0.5);
  kit.mark("Proteoglicano (escova)", -0.45, 0.4, -0.3);
  kit.mark("Ácido hialurônico", string[26][0], string[26][1], string[26][2]);
  kit.mark("Sulfato de condroitina", -0.1, -1.0, -0.5);
  return kit;
}

/** Molécula: o agrecano de perto, com a água encostada nas cerdas. Unidade: 1 nm. */
export function agrecano() {
  const kit = new Kit(83), rnd = kit.rnd;
  kit.unit = 1e-9;
  kit.haze = 90;
  kit.back = "#081b24";
  const core: P3[] = Array.from({ length: 30 }, (_, k) => { const y = -130 + k * 9; return [-9 + 4 * Math.sin(y * 0.03), y, -10 + 5 * Math.sin(y * 0.021 + 1)]; }), hair: { g: T.BufferGeometry; c: T.Color }[] = [], beads: Item[] = [], minus: Item[] = [];
  kit.add("Proteoglicano (escova)", tube(core, 1.1, 9), kit.matter("#3a86a8", { soft: 0.6, grain: 0.6, bump: 0.4 }));
  const path = (from: P3, dir: P3, l: number, seed: number) => Array.from({ length: 34 }, (_, k): P3 => { const f = k / 33, w = 1.5 * f; return [from[0] + dir[0] * l * f + w * Math.sin(f * 7 + seed), from[1] + dir[1] * l * f + w * Math.cos(f * 6 + seed * 2), from[2] + dir[2] * l * f + w * Math.sin(f * 5 + seed * 3)]; });
  const chain = (way: P3[], close: boolean) => {
    // Cada conta é um açúcar; um sim, um não, leva um sulfato com carga negativa.
    const l = way.length - 1, n = Math.round(close ? 74 : 40);
    for (let i = 0; i <= n; i++) {
      const f = (i / n) * l, j = Math.min(l - 1, Math.floor(f)), u = f - j, p: P3 = [0, 1, 2].map((q) => mix(way[j][q], way[j + 1][q], u)) as P3, a = i * 2.2;
      beads.push({ p, s: 0.27, c: i % 2 ? "#7fd8e6" : "#c4f0ea" });
      if (i % 2) minus.push({ p: [p[0] + Math.cos(a) * 0.4, p[1] + 0.05, p[2] + Math.sin(a) * 0.4], s: 0.15 });
    }
  };
  for (let k = 0; k < 190; k++) {
    const f = rnd() * 28, j = Math.floor(f), o = core[j], y = mix(core[j][1], core[j + 1][1], f - j), a = rnd() * 6.283, way = path([o[0], y, o[2]], [Math.cos(a), (rnd() - 0.5) * 0.5, Math.sin(a)], 34 + rnd() * 12, k);
    if (Math.abs(y) < 24) chain(way, false);
    else hair.push({ g: tube(way, 0.3, 4), c: vary("#ffffff", 0.2, rnd) });
  }
  // A cadeia da chegada passa bem na frente.
  const own = path([-9, 0, -10], [0.68, 0.02, 0.74], 27, 0), end = own[18];
  const shift = end.map((v) => -v) as P3, lead = own.map((p, i): P3 => { const k = smooth(i / 18); return [p[0] + shift[0] * k, p[1] + shift[1] * k, p[2] + shift[2] * k]; });
  chain(lead, true);
  kit.joined("Sulfato de condroitina", hair, kit.matter("#8fdde8", { soft: 0.7 }));
  kit.crowd("Açúcar da cadeia", (fine) => new T.SphereGeometry(1, fine ? 10 : 7, fine ? 8 : 5), kit.matter("#ffffff", { soft: 0.6, tone: 0, gloss: 0.3 }), beads, 8);
  kit.many("Sulfato (carga negativa)", new T.SphereGeometry(1, 10, 8), kit.matter("#ffd84a", { soft: 0.6, tone: 0, glow: 0.2 }), minus);
  // Moléculas de água: um oxigênio e dois hidrogênios.
  const spots: Item[] = [];
  for (let i = 0; i < 2600; i++) { const p: P3 = [kit.between(-22, 7), kit.between(-24, 24), kit.between(-20, 9)]; if (Math.hypot(p[0], p[1]) > 1.3 || p[2] < -1.5) spots.push({ p, x: [rnd() - 0.5, rnd() - 0.5, rnd() - 0.5], spin: rnd() * 6 }); }
  const drop = mergeGeometries([new T.SphereGeometry(0.15, 7, 5), new T.SphereGeometry(0.085, 6, 4).translate(0.1, 0.075, 0), new T.SphereGeometry(0.085, 6, 4).translate(-0.1, 0.075, 0)])!, water = kit.many("Água", drop, kit.matter("#cfeeff", { alpha: 0.75, soft: 0.9, gloss: 0.6, tone: 0 }), spots), mat = new T.Matrix4();
  kit.ticks.push((t) => {
    for (let i = 0; i < spots.length; i += 3) { const s = spots[i]; water.setMatrixAt(i, matrixOf({ ...s, p: [s.p[0] + 0.16 * Math.sin(t * 1.3 + i), s.p[1] + 0.16 * Math.cos(t * 1.1 + i * 2), s.p[2] + 0.12 * Math.sin(t * 0.9 + i * 3)], spin: (s.spin ?? 0) + t * 0.6 }, mat)); }
    water.instanceMatrix.needsUpdate = true;
  });
  kit.mark("Proteoglicano (escova)", core[15][0], 4, core[15][2] + 1);
  kit.mark("Açúcar da cadeia", 0, 0, 0.25);
  kit.mark("Sulfato (carga negativa)", minus[minus.length - 6].p[0], minus[minus.length - 6].p[1], minus[minus.length - 6].p[2]);
  kit.mark("Água", 2.6, 2.4, 0.4);
  return kit;
}
