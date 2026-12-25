import * as T from "three";
import { Kit, blob, circle, curve, honeycomb, mix, packed, redCell, smooth, strand, surface, tube, vary, type Item, type Look, type P2, type P3 } from "./deepKit";

/** Contração em ciclo: 0 relaxado, 1 encurtado. */
export const squeeze = (t: number) => {
  const f = (t / 5) % 1;
  return f < 0.35 ? smooth(f / 0.35) : f < 0.5 ? 1 : f < 0.9 ? 1 - smooth((f - 0.5) / 0.4) : 0;
};

/** Corte que se abre: some com o que passa da linha `x`. A linha é a da peça: nos órgãos ocos, a cena inteira vem virada. */
export function opening(kit: Kit, group: T.Group, from: number, to = 0) {
  const plane = new T.Plane(new T.Vector3(-1, 0, 0), from);
  group.traverse((o) => {
    if (o instanceof T.Mesh) (o.material as T.Material).clippingPlanes = [plane];
  });
  kit.lids.push((k) => {
    group.updateWorldMatrix(true, false);
    plane.setComponents(-1, 0, 0, mix(from, to, k)).applyMatrix4(group.matrixWorld);
    group.visible = k < 0.995;
  });
}

const TAU = Math.PI * 2;
/** Posições ao longo de X: um passo geral e alguns pontos a mais onde a forma muda depressa. */
export const grid = (x0: number, x1: number, n: number, extra: number[] = []) => [...Array.from({ length: n + 1 }, (_, i) => mix(x0, x1, i / n)), ...extra.filter((x) => x > x0 && x < x1)].sort((a, b) => a - b);
/** Um fio comprido ao longo de X: por onde passa, a grossura e, se for aberto, que parte da volta existe (0 é a frente, +Z, e cresce para +Y). */
export type Thread = { at: (x: number) => P2; r: number | ((x: number) => number); xs: number[]; sides?: number; c?: T.Color; arc?: P2; tint?: (x: number) => T.Color };
/** Muitos fios compridos numa malha só, sem pontas à vista: bem mais leve do que juntar tubos. */
export function threads(list: Thread[]) {
  let points = 0, faces = 0;
  for (const { xs, sides = 8 } of list) { points += xs.length * (sides + 1); faces += (xs.length - 1) * sides * 2; }
  const pos = new Float32Array(points * 3), nor = new Float32Array(points * 3), col = new Float32Array(points * 3), index = new Uint32Array(faces * 3), white = new T.Color("#ffffff");
  let v = 0, f = 0;
  for (const { at, r, xs, sides = 8, c = white, arc = [0, TAU], tint } of list) {
    const n = xs.length, mid = xs.map(at), size = xs.map((x) => (typeof r === "number" ? r : r(x)));
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), d = xs[b] - xs[a] || 1, dy = (mid[b][0] - mid[a][0]) / d, dz = (mid[b][1] - mid[a][1]) / d, dr = (size[b] - size[a]) / d, q = tint ? tint(xs[i]) : c;
      for (let k = 0; k <= sides; k++, v++) {
        const w = mix(arc[0], arc[1], k / sides), s = Math.sin(w), o = Math.cos(w), nx = -(dr + dy * s + dz * o), l = 1 / Math.hypot(nx, 1), j = v * 3;
        pos[j] = xs[i]; pos[j + 1] = mid[i][0] + s * size[i]; pos[j + 2] = mid[i][1] + o * size[i];
        nor[j] = nx * l; nor[j + 1] = s * l; nor[j + 2] = o * l;
        col[j] = q.r; col[j + 1] = q.g; col[j + 2] = q.b;
        if (i && k) { const p = v - sides - 1; index[f++] = p - 1; index[f++] = v; index[f++] = p; index[f++] = p - 1; index[f++] = v - 1; index[f++] = v; }
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(pos, 3));
  g.setAttribute("normal", new T.BufferAttribute(nor, 3));
  g.setAttribute("color", new T.BufferAttribute(col, 3));
  g.setIndex(new T.BufferAttribute(index, 1));
  return g;
}
/** Janela de cantos redondos na frente de um tubo: o meio, metade do comprimento e metade da abertura (em ângulo). `turn` é para que lado ela olha. */
export type Hatch = { mid: number; half: number; wide: number; turn?: number; soft?: number };
/** Luva ao longo de X com uma janela. `at` dá o ponto no ângulo `a`, a `out` da face de fora. `wall` é a luva, `lip` a beirada, `plug` o pedaço tirado e `edge` a linha do corte. */
export function sleeve(at: (x: number, a: number, out: number) => P3, x0: number, x1: number, { mid, half, wide, turn = 0, soft = 0.6 }: Hatch, thick: number, { around = 44, along = 60, ends = 20, lip = thick * 0.6 } = {}) {
  const spot = (t: number) => mid - half * Math.cos(Math.PI * t), open = (t: number) => wide * Math.max(0, Math.sin(Math.PI * t)) ** soft;
  const ring = (a: number, b: number, out: number, n: number) => surface(n, around, (u, v) => at(mix(a, b, u), turn + Math.PI + v * TAU, out));
  const middle = (out: number) => surface(along, around, (u, v) => { const h = open(u); return at(spot(u), turn + mix(h, TAU - h, v), out); });
  const edge = (t: number): P2 => { const k = t < 0.5 ? t * 2 : 2 - t * 2; return [spot(k), turn + (t < 0.5 ? 1 : -1) * open(k)]; };
  return {
    wall: [middle(0), middle(-thick), ring(x0, mid - half, 0, ends), ring(mid + half, x1, 0, ends), ring(mid - half * 1.5, mid - half, -thick, 3), ring(mid + half, mid + half * 1.5, -thick, 3)], edge,
    lip: tube(Array.from({ length: 96 }, (_, i) => { const [x, a] = edge(i / 96); return at(x, a, -thick / 2); }), lip, 7, { closed: true }),
    plug: surface(along, 26, (u, v) => { const h = open(u); return at(spot(u), turn + mix(-h, h, v), 0); }),
  };
}

/** Tecido: fascículos, cada um com suas fibras. Serve para músculo e para tendão. Unidade: 1 mm. */
export function fasciculo(kind: "musculo" | "tendao" = "musculo") {
  const kit = new Kit(11), cord = kind === "tendao";
  kit.unit = 1e-3;
  kit.haze = 9;
  kit.back = cord ? "#14161a" : "#1a0c0c";
  const red = cord ? "#ece6da" : "#9c423a", rnd = kit.rnd;
  const step = 1.18, seeds: P2[] = honeycomb(9, 8, step, 0.22, rnd).map(([y, z]) => [y, z - 0.45] as P2).filter((p) => p[1] < 0.35);
  // O fascículo do centro fica exatamente na chegada da câmera.
  const near = seeds.reduce((a, b) => (Math.hypot(...b) < Math.hypot(...a) ? b : a));
  near[0] = 0;
  near[1] = 0;
  const shapes = packed(seeds, step * 0.8, { n: 18, gap: 0.045, soft: 3 });
  // O brilho em faixas do tendão vem do colágeno ondulado.
  const look: Look = cord ? { grain: 4, tone: 0.05, bump: 0.2, rough: 0.34, soft: 0.45, gloss: 0.35, lines: ["x", 0.022, 0.15], bands: [0.32, 0, 0.08] } : { grain: 5, tone: 0.2, bump: 0.35, rough: 0.42, soft: 0.35, lines: ["x", 0.075, 0.42] };
  const meat = kit.matter(red, { ...look, dots: [0.092, cord ? 0.35 : 0.55] });
  const lidMeat = kit.matter(red, { ...look, both: true });
  const bulk: { g: T.BufferGeometry; c: T.Color }[] = [], lid: typeof bulk = [];
  const detailed: number[] = [];
  shapes.forEach((o, i) => {
    const d = Math.hypot(...seeds[i]);
    if (d < 1.75) detailed.push(i);
    const c = vary("#ffffff", 0.35, rnd);
    if (d >= 1.75) bulk.push({ g: strand(o, -15, kit.between(-0.12, 0.05), { dome: 0.12, steps: 10, sway: 0.05, seed: i }), c });
    lid.push({ g: strand(o, -0.1, 15, { dome: 0, steps: 8, sway: 0.05, seed: i }), c });
  });
  const bundle = cord ? "Feixe de colágeno" : "Fascículo";
  kit.joined(bundle, bulk, meat);
  const cover = new T.Group();
  kit.root.add(cover);
  kit.joined(bundle, lid, lidMeat, cover);
  // Fascículos de perto: fibra por fibra.
  const fibre: { g: T.BufferGeometry; c: T.Color }[] = [];
  const gaps: P2[] = [];
  for (const i of detailed) {
    const o = shapes[i], reach = Math.max(...o.r), pts = honeycomb(reach, reach, 0.098, 0.34, rnd).map(([y, z]) => [y + o.at[0], z + o.at[1]] as P2);
    const inside = pts.filter(([y, z]) => {
      const a = Math.atan2(z - o.at[1], y - o.at[0]), k = ((a / (Math.PI * 2) + 1) % 1) * o.r.length, r = o.r[Math.floor(k) % o.r.length];
      return Math.hypot(y - o.at[0], z - o.at[1]) < r - 0.05;
    });
    const cells = packed(inside, 0.066, { n: 9, gap: 0.003, soft: 1 });
    if (seeds[i] === near) {
      // A fibra de chegada fica bem no centro.
      const [dy, dz] = cells.reduce((a, b) => (Math.hypot(...b.at) < Math.hypot(...a.at) ? b : a)).at;
      for (const f of cells) f.at = [f.at[0] - dy, f.at[1] - dz];
    }
    cells.forEach((f, k) => {
      const d = Math.hypot(...f.at), center = d < 0.01;
      fibre.push({ g: strand(f, -15, center ? 0 : d < 0.3 ? kit.between(-0.06, -0.008) : kit.between(-0.07, 0.03), { dome: center ? 0.03 : 0.12, steps: 6, sway: 0.05, seed: i }), c: vary("#ffffff", 0.36, rnd) });
      if (k % 5 === 2) gaps.push([f.at[0] + f.r[0], f.at[1]]);
    });
  }
  const unit = cord ? "Fibra de colágeno" : "Fibra muscular", wrap = cord ? "Capa do feixe" : "Perimísio";
  kit.joined(unit, fibre, cord ? kit.matter("#f0eadf", { grain: 14, tone: 0.05, bump: 0.2, rough: 0.34, soft: 0.5, gloss: 0.35, dots: [0.004, 0.2], lines: ["x", 0.012, 0.13], bands: [0.16, 0, 0.08] }) : kit.matter("#a9473e", { grain: 16, tone: 0.16, bump: 0.25, rough: 0.46, soft: 0.4, dots: [0.0052, 0.45], lines: ["x", 0.03, 0.22] }));
  // Capilares entre as fibras; vasos e nervo entre os fascículos.
  const thin = gaps.filter(([y, z]) => Math.hypot(y, z) < 0.75).slice(0, cord ? 5 : 46);
  kit.joined("Capilar", thin.map(([y, z], i) => ({ g: tube(curve([[-9, y, z], [-3, y + 0.03, z], [-1, y - 0.02, z + 0.02], [-0.2, y, z], [kit.between(0.02, 0.12), y, z]], 26), 0.0075, 6), c: i % 3 ? "#ffffff" : "#c8b8ff" })), kit.matter("#d8302c", { grain: 40, gloss: 0.4, soft: 0.5 }));
  const seat: P2 = [step * 0.53, 0.24];
  const lead = (name: string, dy: number, dz: number, r: number, color: string, out: number) => {
    const p: P3[] = [[-14, seat[0] + dy, seat[1] + dz], [-5, seat[0] + dy + 0.05, seat[1] + dz], [-1, seat[0] + dy, seat[1] + dz], [out, seat[0] + dy, seat[1] + dz + 0.03]];
    kit.add(name, tube(curve(p, 40), r, 14, { cap: 0.15 }), kit.matter(color, { grain: 9, gloss: 0.5, soft: 0.4 }));
  };
  lead("Arteríola", 0, 0, 0.055, "#d2372f", 0.55);
  lead("Vênula", 0.13, 0.03, 0.07, "#6d2a45", 0.42);
  lead("Nervo", -0.12, 0.06, 0.05, "#edc65c", 0.62);
  kit.joined("Capilar", [0, 1, 2, 3].map((i) => ({ g: tube(curve([[-1.6 - i * 1.1, seat[0], seat[1]], [-1.5 - i * 1.1, 0.42, 0.42], [-1.2 - i * 1.1, 0.1, 0.5], [-0.8 - i * 1.1, -0.3, 0.42]], 20), 0.012, 6) })), kit.matter("#cf3a35", { grain: 30, soft: 0.4 }));
  // Perimísio: bainha clara em volta de cada fascículo.
  const film = kit.matter("#f0d9cd", { alpha: 0.2, rough: 0.35, soft: 1, both: true, grain: 6, tone: 0.3 });
  const sleeves = detailed.map((i) => ({ g: loose(shapes[i], 0.03, -14, -0.35 - 0.12 * (i % 3), 0.05, 0.05, i) }));
  const sheath = kit.joined(wrap, sleeves, film);
  sheath.renderOrder = 2;
  const whole = kit.joined(wrap, shapes.map((o, i) => ({ g: loose(o, 0.03, 15, -0.3, 0, 0.05, i) })), kit.matter("#f0d9cd", { alpha: 0.2, rough: 0.35, soft: 1, both: true, grain: 6, tone: 0.3 }), cover);
  whole.renderOrder = 2;
  kit.joined(wrap, shapes.map((o, i) => ({ o, i })).filter(({ i }) => !detailed.includes(i)).map(({ o, i }) => ({ g: loose(o, 0.03, -14, -0.4, 0.05, 0.05, i) })), film).renderOrder = 2;
  opening(kit, cover, 15);
  if (cord) {
    // Fibroblastos achatados, em fila entre os feixes.
    kit.many("Fibroblasto", blob([0.03, 0.005, 0.005], 0.1, 3, 10, 6), kit.matter("#7a5aa8", { soft: 0.6 }), Array.from({ length: 500 }, (_, i) => { const [y, z] = gaps[i % gaps.length]; return { p: [-0.02 - (Math.floor(i / gaps.length) * 0.075) % 1.4 - rnd() * 0.02, y, z] as P3 }; }));
  }
  kit.mark(unit, 0.02, 0.1, 0.12);
  kit.mark(bundle, 0, -step, 0.1);
  kit.mark(wrap, -0.9, 0.1, 0.52);
  kit.mark("Capilar", 0.06, thin[4]?.[0] ?? 0.2, thin[4]?.[1] ?? 0);
  kit.mark("Nervo", 0.6, seat[0] - 0.12, seat[1] + 0.09);
  kit.mark("Arteríola", 0.5, seat[0], seat[1] + 0.05);
  return kit;
}
/** Luva solta em volta de um contorno, aberta nas duas pontas. */
export function loose(o: { at: P2; r: number[] }, gap: number, x0: number, x1: number, ragged = 0.05, sway = 0, seed = 1) {
  const n = o.r.length;
  return surface(14, n * 2, (u, v) => {
    const k = v * n, a = v * Math.PI * 2, i = Math.floor(k) % n, r = mix(o.r[i], o.r[(i + 1) % n], k - Math.floor(k)) + gap;
    const end = x1 + ragged * (Math.sin(a * 3 + o.at[0] * 9) + 0.6 * Math.sin(a * 7 + 1));
    const x = mix(x0, end, u ** 0.6);
    return [x, o.at[0] + Math.cos(a) * r + sway * Math.sin(x * 0.7 + seed), o.at[1] + Math.sin(a) * r + sway * Math.cos(x * 0.53 + seed * 2.1)];
  });
}

/** Célula: uma fibra muscular aberta, cheia de miofibrilas. Unidade: 10 µm. */
export function fibra() {
  const kit = new Kit(23);
  kit.unit = 1e-5;
  kit.haze = 26;
  kit.back = "#1b0b0c";
  const rnd = kit.rnd, R = 4.7;
  const rods = honeycomb(R, R, 0.128, 0.12, rnd).filter(([y, z]) => Math.hypot(y, z) < R - 0.1 - 0.12 * Math.sin(Math.atan2(z, y) * 3));
  const items: Item[] = rods.map(([y, z]) => {
    const d = Math.hypot(y, z), out = d < 0.05 ? 0 : -0.04 - 0.22 * rnd() - 0.35 * smooth(d / R) * rnd();
    return { p: [out, y, z], c: vary("#ffffff", 0.3, rnd) };
  });
  const rod = strand(circle(0.056, 7), -9, 0, { dome: 0.35 });
  kit.many("Miofibrila", rod, kit.matter("#b9544a", { grain: 9, tone: 0.12, bump: 0.12, rough: 0.46, soft: 0.45, bands: [0.21, 0, 0.55], dots: [0.0125, 0.3] }), items);
  // Membrana da fibra, com os núcleos logo abaixo dela.
  const skin = kit.add("Sarcolema", loose(circle(R, 24), 0.16, -40, -2.6, 0.5), kit.matter("#e9a493", { alpha: 0.42, rough: 0.28, soft: 0.9, both: true, grain: 1.6, tone: 0.22, gloss: 0.4 }));
  skin.renderOrder = 3;
  const oval = blob([0.95, 0.42, 0.2], 0.08, 4);
  const cores: Item[] = [], spots: [number, number][] = [[-3.6, 0.9], [-6.2, 1.9], [-9, 0.35], [-5, 2.9], [-12, 1.4], [-15, 0.7], [-8, -0.6]];
  for (const [x, a] of spots) {
    cores.push({ p: [x, Math.cos(a) * (R - 0.04), Math.sin(a) * (R - 0.04)], spin: a - Math.PI / 2, s: 1 });
  }
  kit.many("Núcleo da fibra", oval, kit.matter("#6b4aa8", { grain: 5, tone: 0.3, bump: 0.3, soft: 0.6 }), cores);
  const pills: Item[] = [];
  for (let i = 0; i < 260; i++) {
    const [y, z] = rods[Math.floor(rnd() * rods.length)], d = Math.hypot(y, z);
    if (d < 0.35) continue;
    pills.push({ p: [-0.12 - rnd() * 0.5 - 0.35 * smooth(d / R), y + 0.062, z + 0.03], s: [0.13 + rnd() * 0.06, 0.036, 0.036], c: vary("#ffffff", 0.3, rnd) });
  }
  kit.many("Mitocôndria", blob([1, 1, 1], 0.05, 2, 10, 8), kit.matter("#e59a3f", { grain: 14, soft: 0.6 }), pills);
  // Retículo sarcoplasmático: rede em volta das miofibrilas da frente.
  const net: { g: T.BufferGeometry }[] = [];
  for (let i = 0; i < 26; i++) {
    const a = -0.4 + (i / 26) * 2.6, r = R - 0.42, y = Math.cos(a) * r, z = Math.sin(a) * r;
    net.push({ g: tube(Array.from({ length: 22 }, (_, k): P3 => [-0.9 - k * 0.085, y + 0.04 * Math.sin(k * 1.5 + i), z + 0.04 * Math.cos(k * 1.5 + i)]), 0.014, 5) });
  }
  for (let k = 0; k < 9; k++) net.push({ g: tube(Array.from({ length: 30 }, (_, i): P3 => { const a = -0.4 + (i / 29) * 2.6; return [-1.0 - k * 0.21, Math.cos(a) * (R - 0.4), Math.sin(a) * (R - 0.4)]; }), 0.024, 6) });
  kit.joined("Retículo sarcoplasmático", net, kit.matter("#8fc4dd", { soft: 0.7, grain: 6 }));
  // Fibras vizinhas.
  const around = packed(honeycomb(24, 20, 10.4, 0.16, rnd).map(([y, z]) => [y, z] as P2), 6.6, { n: 20, gap: 0.42, soft: 3 }).filter((o) => Math.hypot(...o.at) > 4 && o.at[1] < 9);
  kit.joined("Fibra muscular", around.map((o, i) => ({ g: strand(o, -60, kit.between(-3, 0.6), { dome: 0.08, steps: 8, sway: 0.3, seed: i }), c: vary("#ffffff", 0.3, rnd) })), kit.matter("#9a4238", { grain: 1.4, tone: 0.18, bump: 0.2, rough: 0.5, soft: 0.3, dots: [0.13, 0.5], bands: [0.21, 0, 0.3] }));
  // Capilar com hemácias passando em fila.
  const way: P3[] = [[-40, 5.9, 2.2], [-16, 5.7, 2.5], [-6, 5.75, 2.3], [0, 5.5, 2.6], [8, 5.7, 2.4], [22, 6, 2.6]];
  const lane = curve(way, 90);
  const wall = kit.add("Capilar", tube(lane, 0.44, 16, { cap: 0 }), kit.matter("#f0a49a", { alpha: 0.34, soft: 1, both: true, rough: 0.25, gloss: 0.5, grain: 3 }));
  wall.renderOrder = 4;
  const cells = kit.many("Hemácia", redCell(0.37, 18), kit.matter("#c5222b", { grain: 3, soft: 0.5, gloss: 0.4 }), Array.from({ length: 22 }, () => ({ p: [0, 0, 0] as P3 })));
  const m = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), dir = new T.Vector3(), at = new T.Vector3(), one = new T.Vector3(1, 1, 1);
  kit.ticks.push((t) => {
    for (let i = 0; i < 22; i++) {
      const k = ((i / 22 + t * 0.018) % 1) * 89, j = Math.min(88, Math.floor(k)), a = lane[j], b = lane[j + 1], f = k - j;
      at.set(mix(a[0], b[0], f), mix(a[1], b[1], f), mix(a[2], b[2], f));
      dir.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      dir.y += 0.35 * Math.sin(i * 2.1 + t * 0.6);
      cells.setMatrixAt(i, m.compose(at, q.setFromUnitVectors(up, dir.normalize()), one));
    }
    cells.instanceMatrix.needsUpdate = true;
  });
  // Endomísio: fios finos de colágeno entre as fibras.
  kit.joined("Endomísio", Array.from({ length: 30 }, (_, i) => {
    const a = kit.between(-0.6, 1.9), x = kit.between(-26, -5), r = R + 0.22, at = (dx: number, da: number, dr: number): P3 => [x + dx, Math.cos(a + da) * (r + dr), Math.sin(a + da) * (r + dr)];
    return { g: tube(curve([at(-5, 0, 0), at(-2.5, kit.between(-0.3, 0.3), 0.1), at(0, kit.between(-0.3, 0.3), 0.05), at(2.4, kit.between(-0.4, 0.4), 0.2)], 26), 0.022 + 0.014 * (i % 3), 5) };
  }), kit.matter("#ecd3c5", { soft: 0.5, grain: 5 }));
  kit.mark("Miofibrila", 0, 0.35, 0.5);
  kit.mark("Sarcolema", -4.4, 1.6, 4.5);
  kit.mark("Núcleo da fibra", cores[0].p[0], cores[0].p[1], cores[0].p[2]);
  kit.mark("Mitocôndria", pills[3].p[0], pills[3].p[1], pills[3].p[2]);
  kit.mark("Retículo sarcoplasmático", -1.5, 1.2, 4.15);
  kit.mark("Capilar", 0.6, 5.5, 3);
  return kit;
}

/** Dentro da célula: o sarcômero de uma miofibrila, deslizando. Unidade: 100 nm. */
export function sarcomero() {
  const kit = new Kit(31);
  kit.unit = 1e-7;
  kit.haze = 30;
  kit.back = "#160d12";
  const rnd = kit.rnd, R = 6.1, step = 0.46, M = -4.6;
  // A frente foi aberta: só ficam os filamentos de trás do corte.
  const thick = honeycomb(R, R, step, 0, rnd).map(([y, z]) => [y, z - 0.23] as P2).filter(([y, z]) => Math.hypot(y, z + 2.2) < R && z <= 0.05);
  const thin: P2[] = [];
  for (const [y, z] of thick) thin.push([y, z + step * 0.577], [y + step / 2, z + step * 0.289]);
  const slim = thin.filter(([, z]) => z <= 0.12);
  const heads: Item[] = [];
  const thickItems = (x: number): Item[] => thick.map(([y, z]) => ({ p: [x, y, z] }));
  const thickGeo = strand(circle(0.082, 7), -8, 8, { dome: 1.6 });
  const thickMat = kit.matter("#7b4fae", { soft: 0.55, grain: 7, tone: 0.18, rough: 0.4 });
  const groups = [0, 1, 2].map(() => new T.Group());
  groups.forEach((g) => kit.root.add(g));
  kit.many("Miosina · filamento grosso", thickGeo, thickMat, thickItems(M), groups[0]);
  kit.many("Miosina · filamento grosso", thickGeo, thickMat, [...thickItems(M - 22), ...thickItems(M + 22)].filter((_, i) => i % 1 === 0), groups[0]);
  // Cabeças da miosina, só nas duas primeiras camadas.
  for (const [y, z] of thick) {
    if (z < -0.7) continue;
    for (let k = 0; k < 74; k++) {
      const x = M + (k < 37 ? -1.1 - k * 0.187 : 1.1 + (k - 37) * 0.187), a = k * 2.094 + (k % 3) * 0.35;
      heads.push({ p: [x, y + Math.cos(a) * 0.115, z + Math.sin(a) * 0.115], x: [k < 37 ? 0.7 : -0.7, Math.cos(a), Math.sin(a)], s: [0.075, 0.036, 0.036] });
    }
  }
  kit.many("Cabeça da miosina", new T.SphereGeometry(1, 8, 6), kit.matter("#b98be6", { soft: 0.6, grain: 3 }), heads, groups[0]);
  const thinGeo = strand(circle(0.04, 6), 0, 10, { dome: 1 }), thinMat = kit.matter("#ef9a4b", { soft: 0.6, grain: 9, tone: 0.2 });
  // Metade esquerda e direita de cada sarcômero: presas aos discos Z, que se aproximam.
  const half = (g: T.Group, z0: number, sign: number) => kit.many("Actina · filamento fino", thinGeo, thinMat, slim.map(([y, z]) => ({ p: [z0, y, z], x: [sign, 0, 0] })), g);
  const right = new T.Group(), left = new T.Group();
  kit.root.add(right, left);
  half(right, M + 11, -1);
  half(right, M + 11, 1);
  half(left, M - 11, 1);
  half(left, M - 11, -1);
  const disc = () => surface(8, 40, (u, v) => {
    const a = v * Math.PI * 2, r = R * u, zig = 0.13 * Math.sin(a * 24) * u;
    return [zig, Math.cos(a) * r, Math.min(0.1, Math.sin(a) * r - 2.2)];
  });
  const plate = kit.matter("#e8d38a", { both: true, soft: 0.5, grain: 4, tone: 0.3, bump: 0.4 });
  kit.add("Disco Z", disc(), plate, right).position.x = M + 11;
  kit.add("Disco Z", disc(), plate, left).position.x = M - 11;
  kit.many("Linha M", new T.CylinderGeometry(0.03, 0.03, step, 5), kit.matter("#cfb8ee", { soft: 0.5 }), thick.map(([y, z]) => ({ p: [M, y, z + step * 0.29] })), groups[0]);
  // Molas de titina entre o disco Z e o filamento grosso.
  const springs = (z0: number, sign: number, g: T.Group) => kit.joined("Titina", thick.filter(([, z]) => z > -0.6).map(([y, z]) => ({ g: tube(Array.from({ length: 40 }, (_, k): P3 => [z0 + sign * k * 0.082, y + 0.035 * Math.cos(k * 1.2), z + 0.035 * Math.sin(k * 1.2)]), 0.012, 4) })), kit.matter("#8fd6c2", { soft: 0.6 }), g);
  springs(M + 11, -1, right);
  springs(M - 11, 1, left);
  // Bolsas de cálcio (retículo) e miofibrilas vizinhas, atrás e em volta.
  const wrap: { g: T.BufferGeometry }[] = [];
  for (let i = 0; i < 26; i++) {
    const a = 0.25 + (i / 25) * (Math.PI - 0.5), y = Math.cos(a) * (R + 0.35), z = -2.2 + Math.sin(a) * (R + 0.35);
    if (z > 0.5) continue;
    wrap.push({ g: tube(Array.from({ length: 60 }, (_, k): P3 => [M - 15 + k * 0.52, y + 0.22 * Math.sin(k * 0.9 + i * 2), z + 0.2 * Math.cos(k * 0.8 + i)]), 0.14, 6) });
  }
  kit.joined("Retículo sarcoplasmático", wrap, kit.matter("#7fb8d6", { soft: 0.6, grain: 2 }));
  const neighbours: P2[] = [[13.4, -3], [-13.6, -4], [6.6, -14], [-7, -14.5], [20, -14], [-20, -15]];
  kit.joined("Miofibrila", neighbours.map(([y, z], i) => ({ g: strand(circle(6, 26, [y, z]), -60, 60, { steps: 1 }), c: vary("#ffffff", 0.2, rnd), i })), kit.matter("#b5483f", { bands: [22, 15.6 + 0, 0.5], grain: 1.5, tone: 0.2, bump: 0.2, soft: 0.35, lines: ["x", 0.34, 0.3] }));
  kit.many("Mitocôndria", blob([1, 1, 1], 0.06, 5, 20, 14), kit.matter("#dc8f3c", { grain: 0.8, tone: 0.25, bump: 0.3, soft: 0.5 }), [{ p: [-12, 8.6, -1.5], s: [6.5, 1.9, 1.7] }, { p: [9, 8.9, -3], s: [7, 1.7, 1.8] }, { p: [2, -8.8, -2], s: [7.5, 1.8, 1.7] }]);
  kit.ticks.push((t) => {
    const d = squeeze(t) * 2;
    right.position.x = -d;
    left.position.x = d;
    // Os sarcômeros vizinhos acompanham os discos Z.
  });
  kit.pin("Actina · filamento fino", right, 5.4, 1.2, 0.1);
  kit.mark("Miosina · filamento grosso", -2.6, 0.9, 0.12);
  kit.pin("Disco Z", right, M + 11, -2.6, 0.12);
  kit.mark("Linha M", M, -1.6, 0.1);
  kit.pin("Titina", right, 5.6, -1.1, 0.12);
  kit.mark("Retículo sarcoplasmático", -9, 6.1, -0.8);
  kit.mark("Mitocôndria", 7, 8.6, -1.4);
  return kit;
}

/** Hélice de actina: cada bolinha é uma proteína. Unidade: 1 nm. */
export function actin(from: number, to: number, y: number, z: number, phase = 0): Item[] {
  const out: Item[] = [];
  for (let i = Math.ceil(from / 2.75); i * 2.75 <= to; i++) {
    const a = i * ((-166.7 * Math.PI) / 180) + phase;
    out.push({ p: [i * 2.75, y + Math.cos(a) * 1.9, z + Math.sin(a) * 1.9], spin: a });
  }
  return out;
}
export const groove = (from: number, to: number, y: number, z: number, turn: number, r = 3.3): P3[] =>
  Array.from({ length: Math.ceil((to - from) / 1.5) + 1 }, (_, i) => {
    const x = from + i * 1.5, a = (x / 2.75) * ((-166.7 * Math.PI) / 180 + Math.PI) + turn;
    return [x, y + Math.cos(a) * r, z + Math.sin(a) * r];
  });

/** Molécula: a cabeça da miosina puxa a actina. Unidade: 1 nm.
 *  No músculo liso não há troponina: o cálcio liga na calmodulina, e é ela que manda armar a miosina. */
export function actinaMiosina(smoothMuscle = false) {
  const kit = new Kit(41);
  kit.unit = 1e-9;
  kit.haze = 60;
  kit.back = "#120e17";
  const rnd = kit.rnd, base = -17.5;
  const rope = new T.Group();
  kit.root.add(rope);
  const ball = blob([2.65, 2.75, 2.65], 0.13, 3, 24, 18);
  const orange = kit.matter("#ef9447", { grain: 0.9, tone: 0.2, bump: 0.45, soft: 0.5, rough: 0.45 });
  const beads = actin(-95, 95, 2.4, 0, 1.2);
  kit.many("Actina", ball, orange, beads.map((i) => ({ ...i, c: vary("#ffffff", 0.22, rnd) })), rope);
  const teal = kit.matter("#4cc0ae", { grain: 0.8, soft: 0.6, bump: 0.2 });
  for (const s of [0, Math.PI]) kit.add("Tropomiosina", tube(groove(-95, 95, 2.4, 0, 0.35 + s), 0.95, 8), teal, rope);
  const tn: Item[] = [], ca: Item[] = [];
  for (const s of [0, Math.PI]) for (let k = -2; k <= 2; k++) {
    const g = groove(k * 38.5 + 8, k * 38.5 + 9, 2.4, 0, 0.35 + s, 4.7)[0];
    tn.push({ p: g });
    ca.push({ p: [g[0] + 1.6, g[1] + 0.9, g[2] + 1.9] });
  }
  const lime = kit.matter("#7df06d", { glow: 0.35, soft: 0.6 }), ion = new T.SphereGeometry(0.62, 16, 12), bells: T.Group[] = [];
  if (!smoothMuscle) {
    kit.many("Troponina", blob([3.1, 1.7, 1.8], 0.2, 8), kit.matter("#f2d060", { grain: 0.9, soft: 0.5, bump: 0.35 }), tn, rope);
    kit.many("Cálcio", ion, lime, ca, rope);
  } else {
    // Calmodulina: dois lobos ligados por uma ponte, cada lobo com dois cálcios.
    const yolk = kit.matter("#f2d060", { grain: 0.9, soft: 0.5, bump: 0.3 });
    for (const [x, y, z, a] of [[-7.5, -9.5, 7.5, 0.5], [26, -7, 6.5, -0.4], [-36, -11, 7, 0.9], [44, -12, -5, 0.2], [-22, 13, -6, 1.2]]) {
      const g = new T.Group();
      g.position.set(x, y, z);
      g.rotation.z = a;
      kit.root.add(g);
      kit.joined("Calmodulina", [{ g: blob([1.35, 1.15, 1.1], 0.16, 4, 20, 14).translate(-2.1, 0, 0) }, { g: blob([1.35, 1.15, 1.1], 0.16, 7, 20, 14).translate(2.1, 0, 0) }, { g: tube([[-1.4, 0, 0], [0, 0.18, 0], [1.4, 0, 0]], 0.42, 8) }], yolk, g);
      kit.many("Cálcio", ion, lime, ([[-2.9, 0.6, 0.8], [-1.5, -0.7, 0.95], [1.5, 0.7, 0.95], [2.9, -0.6, 0.8]] as P3[]).map((p) => ({ p, s: 0.72 })), g);
      bells.push(g);
    }
  }
  // Filamento grosso: feixe de caudas enroladas.
  const purple = kit.matter("#7a4cb3", { grain: 0.6, tone: 0.2, bump: 0.35, soft: 0.5 });
  const tails: { g: T.BufferGeometry }[] = [];
  for (let i = 0; i < 16; i++) {
    const a0 = (i / 16) * Math.PI * 2;
    tails.push({ g: tube(Array.from({ length: 70 }, (_, k): P3 => { const x = -100 + k * 2.9, a = a0 + x * 0.018; return [x, base - 5 + Math.cos(a) * 5.4, Math.sin(a) * 5.4]; }), 1.25, 7) });
  }
  kit.joined("Miosina", tails, purple);
  // Cabeças: braço e domínio motor. Cada uma está num momento do ciclo.
  const motor = blob([4.9, 2.7, 2.5], 0.16, 6, 26, 18), arm = tube([[0, 0, 0], [0, 7.6, 0]], 0.95, 9);
  const lilac = kit.matter("#b487e6", { grain: 0.9, bump: 0.45, soft: 0.55 });
  const pinkArm = kit.matter("#8f63c9", { grain: 0.9, soft: 0.5 });
  const atp = kit.matter("#ffd84f", { glow: 0.55 });
  const list = [-57, -43, -28.6, -14.3, 0, 14.3, 28.6, 43, 57].map((x, i) => {
    const g = new T.Group(), swing = new T.Group(), head = new T.Group();
    g.position.set(x - 4.5, base + 0.2, 0);
    kit.root.add(g);
    g.add(swing);
    kit.add("Braço da miosina", arm, pinkArm, swing);
    head.position.set(0, 7.6, 0);
    swing.add(head);
    const m = kit.add("Cabeça da miosina", motor, lilac, head);
    m.position.set(2.4, 2.6, 0);
    m.rotation.z = 0.5;
    // O fosfato colado na cabeça é o que a deixa pronta para puxar.
    if (smoothMuscle) kit.many("Fosfato", new T.SphereGeometry(0.6, 14, 10), kit.matter("#ff8f3a", { glow: 0.3 }), [{ p: [-0.4, 0.2, 1.5] }, { p: [0.25, 0.75, 1.55], s: 0.6 }, { p: [-1, 0.75, 1.5], s: 0.6 }], head);
    const fuel = new T.Group();
    kit.many("ATP", new T.SphereGeometry(0.42, 10, 8), atp, [[0, 0, 0], [0.62, 0.18, 0], [1.2, -0.05, 0.1], [-0.75, 0.2, 0], [-1.3, -0.1, 0.1]].map((p) => ({ p: p as P3 })), fuel);
    head.add(fuel);
    return { g, swing, head, fuel, i };
  });
  kit.ticks.push((t) => {
    for (const { swing, head, fuel, i } of list) {
      // 0 a 0,3: solta e se arma; 0,3 a 0,45: prende; 0,45 a 0,8: puxa; 0,8 a 1: ATP chega e solta.
      const f = (t * 0.16 + (i === 4 ? 0 : i * 0.37)) % 1;
      const pull = f < 0.3 ? 1 - smooth(f / 0.3) : f < 0.45 ? 0 : f < 0.8 ? smooth((f - 0.45) / 0.35) : 1;
      const off = f < 0.3 ? smooth(1 - Math.abs(f - 0.12) / 0.18) : f > 0.86 ? smooth((f - 0.86) / 0.14) * 0.6 : 0;
      swing.rotation.z = mix(-0.55, 0.55, pull);
      head.rotation.z = -swing.rotation.z;
      swing.position.y = -off * 1.7;
      const near = f > 0.78 ? smooth((f - 0.78) / 0.12) : f < 0.32 ? 1 : 0;
      fuel.visible = near > 0.02 || f < 0.45;
      fuel.position.set(mix(9, 1.2, near), mix(-6, 2.8, near), 2.6);
    }
    rope.position.x = -((t * 0.9) % 38.5) + 19;
    bells.forEach((g, i) => { g.rotation.y = 0.5 * Math.sin(t * 0.7 + i); g.position.z += 0.004 * Math.sin(t * 1.1 + i * 2); });
  });
  // O fio fino anda: os nomes dele vão junto. Dos dois sulcos, aponta para o que está na frente.
  const front = (x: number, r?: number) => [0, Math.PI].map((s) => groove(x, x + 1, 2.4, 0, 0.35 + s, r)[0]).sort((a, b) => b[2] - a[2])[0];
  const thread = front(-9), guard = tn.map((i) => i.p).filter((p) => Math.abs(p[0]) < 24).sort((a, b) => b[2] - a[2])[0];
  const bead = beads.map((i) => i.p).filter((p) => Math.abs(p[0] - 6) < 9).sort((a, b) => b[2] - a[2])[0];
  kit.pin("Actina", rope, bead[0], bead[1] + 0.6, bead[2] + 2.4);
  kit.pin("Cabeça da miosina", list[4].head, 2.4, 3.4, 2.1);
  kit.pin("Tropomiosina", rope, thread[0], thread[1], thread[2] + 0.8);
  if (smoothMuscle) kit.pin("Calmodulina", bells[0], -2.1, 0.6, 0.8);
  else kit.pin("Troponina", rope, guard[0] - 1.6, guard[1], guard[2] + 1.6);
  kit.mark("Miosina", -24, -21, 5);
  kit.pin("ATP", list[4].fuel, 0.6, 0.2, 0.4);
  if (smoothMuscle) { kit.pin("Cálcio", bells[0], 2.9, -0.6, 1.1); kit.pin("Fosfato", list[4].head, -0.4, 0.2, 2); }
  else kit.pin("Cálcio", rope, guard[0] + 1.6, guard[1] + 0.9, guard[2] + 2.5);
  return kit;
}
