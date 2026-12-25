import * as T from "three";
import { Kit, blob, curve, honeycomb, matrixOf, mix, slab, smooth, surface, tube, vary, type Item, type P2, type P3 } from "./deepKit";
import { sheet } from "./deepSlice";

/** Pinta cada ponto de uma malha pela posição dele. */
export function shade(g: T.BufferGeometry, color: (x: number, y: number, z: number) => T.Color) {
  const p = g.attributes.position, out = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const c = color(p.getX(i), p.getY(i), p.getZ(i)); out.set([c.r, c.g, c.b], i * 3); }
  g.setAttribute("color", new T.BufferAttribute(out, 3));
  return g;
}
const flip = new T.Matrix4(), one = new T.Matrix4(), seat = new T.Vector3();
/**
 * O corte continua além de onde foi desenhado: o que está entre `z0` e `z0 + span` se repete do outro lado de `z0`, como num espelho,
 * e vem subindo para a frente (`rise`), como o fundo de uma tigela. A tela fica cheia até a beirada, nítida, sem desenhar tudo de novo.
 * `fall` faz o trecho novo descer, como a vista desce.
 */
export function beyond(kit: Kit, z0: number, { span = 12, fall = 0.22, rise = 0.8, lid }: { span?: number; fall?: number; rise?: number; lid?: T.Object3D } = {}) {
  kit.root.updateMatrixWorld(true);
  const list: T.Mesh[] = [];
  kit.root.traverse((o) => { if ((o as T.Mesh).isMesh) list.push(o as T.Mesh); });
  flip.set(1, 0, rise, -rise * z0, 0, 1, -fall, fall * z0, 0, 0, -1, 2 * z0, 0, 0, 0, 1);
  const put = (mesh: T.Mesh, from: T.Mesh, parent: T.Object3D) => { mesh.name = from.name; mesh.renderOrder = from.renderOrder; mesh.matrixAutoUpdate = false; mesh.matrix.multiplyMatrices(flip, from.matrixWorld); parent.add(mesh); };
  for (const from of list) {
    const parent = from.parent === lid && lid ? lid : kit.root, g = from.geometry, many = from as T.InstancedMesh;
    if (many.isInstancedMesh) {
      const keep: number[] = [];
      let moving = many.count > 1;
      for (let i = 0; i < many.count; i++) { many.getMatrixAt(i, one); seat.setFromMatrixPosition(one); if (seat.lengthSq()) moving = false; seat.applyMatrix4(from.matrixWorld); if (seat.z >= z0 && seat.z < z0 + span) keep.push(i); }
      // O que anda sem parar usa os mesmos lugares da peça original.
      if (moving) { const copy = new T.InstancedMesh(g, from.material, 0); copy.instanceMatrix = many.instanceMatrix; copy.instanceColor = many.instanceColor; copy.count = many.count; copy.frustumCulled = false; put(kit.own(copy), from, parent); continue; }
      if (!keep.length) continue;
      // De longe, basta a forma simples: a mesma que a cena já usa nas peças iguais que ficam na beirada.
      const size = (q: T.BufferGeometry) => q.index?.count ?? q.attributes.position.count;
      let shape = list.reduce((a, m) => ((m as T.InstancedMesh).isInstancedMesh && m.name === from.name && m.material === from.material && size(m.geometry) < size(a) ? m.geometry : a), g);
      if (shape === g && g.type === "SphereGeometry" && g.index!.count > 190 || g.type === "CapsuleGeometry" && g.index!.count > 300) {
        g.computeBoundingBox();
        const half = g.boundingBox!.getSize(new T.Vector3()).multiplyScalar(0.5), mid = g.boundingBox!.getCenter(new T.Vector3());
        shape = kit.own(new T.SphereGeometry(1, 8, 4).scale(half.x, half.y, half.z).translate(mid.x, mid.y, mid.z));
        shape.setAttribute("color", new T.BufferAttribute(new Float32Array(shape.attributes.position.count * 3).fill(1), 3));
      }
      const copy = kit.own(new T.InstancedMesh(shape, from.material, keep.length)), tone = new T.Color();
      keep.forEach((i, k) => { many.getMatrixAt(i, one); copy.setMatrixAt(k, one); if (many.instanceColor) { many.getColorAt(i, tone); copy.setColorAt(k, tone); } });
      copy.frustumCulled = false;
      put(copy, from, parent);
      continue;
    }
    const p = g.attributes.position, z = new Float32Array(p.count), order = g.index, index: number[] = [];
    for (let i = 0; i < p.count; i++) z[i] = seat.fromBufferAttribute(p as T.BufferAttribute, i).applyMatrix4(from.matrixWorld).z;
    for (let i = 0, n = order ? order.count : p.count; i < n; i += 3) {
      const [a, b, c] = order ? [order.getX(i), order.getX(i + 1), order.getX(i + 2)] : [i, i + 1, i + 2];
      if (Math.max(z[a], z[b], z[c]) > z0 + 1e-4 && Math.min(z[a], z[b], z[c]) < z0 + span) index.push(a, b, c);
    }
    if (!index.length) continue;
    const part = kit.own(new T.BufferGeometry());
    for (const k of ["position", "normal", "color"]) if (g.attributes[k]) part.setAttribute(k, g.attributes[k]);
    part.setIndex(index);
    put(new T.Mesh(part, from.material), from, parent);
  }
}
/** Membrana em corte: duas linhas escuras com um miolo claro, seguindo um caminho no plano YZ. Unidade: 100 nm. */
export function skinLine(path: P3[], thick = 0.035) {
  const sides = [-1, 1].map((s) => tube(path.map((p, i): P3 => { const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)], l = Math.hypot(b[1] - a[1], b[2] - a[2]) || 1; return [p[0], p[1] + ((b[2] - a[2]) / l) * s * thick, p[2] - ((b[1] - a[1]) / l) * s * thick]; }), thick * 0.62, 5));
  return sides.map((g) => ({ g }));
}
/** Mitocôndria aberta: capa e dobras por dentro. */
export function mito(kit: Kit, at: P3, size: P3, turn = 0, seed = 1) {
  const g = new T.Group(), n = 9, face = (k: number): P2[] => Array.from({ length: 40 }, (_, i) => { const a = (i / 40) * Math.PI * 2, w = 1 + 0.035 * Math.sin(a * 5 + seed); return [Math.cos(a) * size[1] * k * w, Math.sin(a) * size[2] * k * w]; });
  g.position.set(...at);
  g.rotation.x = turn;
  kit.root.add(g);
  kit.add("Mitocôndria", sheet(face(1), 0.03), kit.matter("#a85a22", { soft: 0.4 }), g);
  kit.add("Mitocôndria", sheet(face(0.93), 0.05), kit.matter("#eeb163", { soft: 0.5, grain: 3, tone: 0.12 }), g);
  kit.add("Mitocôndria", surface(26, 20, (u, v) => { const a = u * Math.PI, b = Math.PI * (0.5 + v), w = 1 + 0.05 * Math.sin(a * 4 + seed); return [Math.sin(a) * Math.cos(b) * size[0] * w, -Math.cos(a) * size[1], Math.sin(a) * Math.sin(b) * size[2] * w]; }), kit.matter("#d9873a", { both: true, soft: 0.5, grain: 3, tone: 0.1 }), g);
  kit.joined("Crista da mitocôndria", Array.from({ length: n }, (_, i) => { const y = ((i + 0.5) / n) * 2 - 1, w = Math.sqrt(1 - y * y) * 0.86, s = i % 2 ? 1 : -1; return { g: tube(curve(Array.from({ length: 6 }, (_, k): P3 => { const v = k / 5; return [0.07, (y + 0.03 * Math.sin(v * 5 + i)) * size[1], mix(-w * s, w * s * 0.5, v) * size[2]]; }), 14), Math.min(size[1], size[2]) * 0.035, 6) }; }), kit.matter("#a85a22", { soft: 0.5 }), g);
  return g;
}

export type Edge = "escova" | "lisa" | "muco" | "acida";
/** Dentro: a borda de cima de duas células vizinhas. Unidade: 100 nm. */
export function borda(kind: Edge = "escova") {
  const kit = new Kit(353 + kind.length), rnd = kit.rnd, pumps = kind === "acida", brush = kind === "escova" || pumps, W = 34, X0 = -26, base = brush ? -10 : 0;
  kit.unit = 1e-7;
  kit.haze = 44;
  kit.back = "#1a0f13";
  const flesh = kit.matter("#d98a80", { grain: 0.9, tone: 0.1, bump: 0.18, soft: 0.5, rough: 0.46 }), seam = 9.2, bed = (y: number) => base + (brush ? 0 : 0.7 * Math.sin(y * 0.21) + 0.25 * Math.sin(y * 0.63) - 0.7 * 0) - 1.4 * Math.exp(-(((y - seam) / 1.1) ** 2)), zero = brush ? 0 : bed(0);
  const side = (z: number) => seam + 0.5 * Math.sin(z * 0.32) + 0.3 * Math.sin(z * 0.8);
  for (const s of [0, 1]) kit.add("Citoplasma", slab((u, v, q) => { const z0 = mix(-44, 0, q), y = s ? mix(side(z0) + 0.14, W, v) : mix(-W, side(z0) - 0.14, v); return [mix(X0, 0, u), y, q === 1 ? bed(y) - zero : mix(-44, bed(y) - zero, q)]; }, 8, 90, 26), flesh);
  // Membrana de cada célula, com as duas camadas, e a costura que fecha o espaço entre elas.
  const skin: { g: T.BufferGeometry }[] = [];
  for (const s of [-1, 1]) skin.push(...skinLine(Array.from({ length: 60 }, (_, i): P3 => { const z0 = mix(-42, -1.2, i / 59); return [0.03, side(z0) + s * 0.12, z0 + base]; })));
  if (!brush) skin.push(...skinLine(Array.from({ length: 130 }, (_, i): P3 => { const y = mix(-W, W, i / 129); return [0.03, y, bed(y) - zero]; })));
  const seal: Item[] = [], rivet: Item[] = [], hair: { g: T.BufferGeometry }[] = [], z1 = base - (brush ? 0 : zero);
  for (let i = 0; i < 9; i++) seal.push({ p: [0.06, side(z1 - 1.6 - i * 0.42), z1 - 1.6 - i * 0.42], s: [0.1, 0.2, 0.1] });
  for (const z0 of [z1 - 9.5, z1 - 17]) {
    for (const s of [-1, 1]) rivet.push({ p: [0.03, side(z0) + s * 0.42, z0], s: [0.12, 0.16, 1.3] });
    for (let i = 0; i < 14; i++) { const s = i % 2 ? 1 : -1, z2 = z0 + (i - 6.5) * 0.17; hair.push({ g: tube(curve([[0.05, side(z0) + s * 0.5, z2], [0.12, side(z0) + s * 2.4, z2 + (rnd() - 0.5) * 1.5], [0.04, side(z0) + s * 5, z2 + (rnd() - 0.5) * 5]], 12), 0.05, 5) }); }
  }
  kit.joined("Membrana da célula", skin, kit.matter("#6a2338", { soft: 0.4 }));
  kit.many("Junção apertada", new T.SphereGeometry(1, 9, 7), kit.matter("#f0c94f", { soft: 0.6 }), seal);
  kit.many("Desmossomo", new T.SphereGeometry(1, 10, 8), kit.matter("#8e4a73", { soft: 0.5 }), rivet);
  kit.joined("Fio de queratina", hair, kit.matter("#e8b48e", { soft: 0.6 }));
  if (brush) {
    // Microvilosidades: dedos da membrana, com um feixe de actina dentro.
    const step = pumps ? 1.9 : 1.32, whole: Item[] = [], cuts: { g: T.BufferGeometry }[] = [], core: { g: T.BufferGeometry }[] = [], fuzz: Item[] = [], doors: Item[] = [], shell: { g: T.BufferGeometry }[] = [];
    for (const [y, x] of honeycomb(W - 4, 24, step, 0.05, rnd)) { if (x > -0.9 || Math.abs(y - side(base)) < 0.9) continue; whole.push({ p: [x, y, base - 0.3], s: [1, 1, 0.97 + rnd() * 0.07], c: vary("#ffffff", 0.08, rnd) }); }
    const body = tube(Array.from({ length: 6 }, (_, i): P3 => [0, 0, (i / 5) * 9.8]), 0.5, 9, { cap: 1 });
    kit.many("Microvilosidade", body, kit.matter("#efae9b", { soft: 0.75, gloss: 0.35, tone: 0.05, grain: 3, bump: 0.12 }), whole);
    for (let n = -Math.round(28 / step); n <= Math.round(28 / step); n++) {
      const y = n * step, tip = n ? -rnd() * (pumps ? 3 : 0.5) : 0;
      if (Math.abs(y - side(base)) < 0.9) continue;
      // As da frente estão cortadas ao meio.
      shell.push({ g: surface(26, 10, (u, v) => { const a = Math.PI * (0.5 + v), up = u * (10.2 + tip) - 0.2, r = 0.5 * (up > 9.5 + tip ? Math.sqrt(Math.max(0, 1 - ((up - 9.5 - tip) / 0.5) ** 2)) : 1); return [Math.cos(a) * r, y + Math.sin(a) * r, base + up]; }) });
      cuts.push(...skinLine(Array.from({ length: 34 }, (_, i): P3 => { const f = (i / 33) * 2 - 1, a = Math.abs(f), up = a > 0.12 ? 9.5 * (1 - (a - 0.12) / 0.88) : 9.5 + 0.5 * Math.cos((a / 0.12) * (Math.PI / 2)), w = a > 0.12 ? 0.47 : 0.47 * Math.sin((a / 0.12) * (Math.PI / 2)); return [0.03, y + Math.sign(f) * w, base + up + tip]; }), 0.03));
      if (Math.abs(n) < 12) for (let q = 0; q < 6; q++) core.push({ g: tube([[-0.02 - (q % 2) * 0.05, y - 0.25 + q * 0.1, base + 9.4 + tip], [-0.02, y - 0.25 + q * 0.1, base - 4.5 - rnd()]], 0.034, 5) });
      if (Math.abs(n) < 7) for (let q = 0; q < 46; q++) { const up = rnd() * 9.6, s = rnd() < 0.5 ? -1 : 1; if (up < 9.5 + tip) doors.push({ p: [0.0, y + s * 0.48, base + up], s: pumps ? [0.14, 0.11, 0.12] : [0.09, 0.07, 0.09] }); }
      if (Math.abs(n) < 9) for (let q = 0; q < 26; q++) { const a = (rnd() - 0.5) * 2.6, r = 0.52; fuzz.push({ p: [-rnd() * 0.3, y + Math.sin(a) * r, base + 9.5 + tip + Math.cos(a) * r], x: [(rnd() - 0.5) * 0.4, Math.sin(a) + (rnd() - 0.5) * 0.4, Math.cos(a)], s: [0.3 + rnd() * 0.4, 1, 1] }); }
    }
    kit.joined("Microvilosidade", shell, kit.matter("#f4c3b2", { both: true, soft: 0.6, tone: 0.04, grain: 3 }));
    kit.joined("Membrana da célula", cuts, kit.matter("#7c2b42", { soft: 0.4 }));
    kit.joined("Fio de actina", core, kit.matter("#ef9a4b", { soft: 0.6 }));
    kit.many(pumps ? "Bomba de ácido" : "Proteína da membrana", new T.SphereGeometry(1, 8, 6), kit.matter(pumps ? "#4a7fd8" : "#5fa8e8", { soft: 0.5 }), doors);
    kit.many("Capa de açúcar", new T.CylinderGeometry(0.016, 0.01, 1, 4).rotateZ(Math.PI / 2).translate(0.5, 0, 0), kit.matter("#bfe3b4", { soft: 0.8 }), fuzz);
    // Trama que segura os feixes embaixo.
    kit.joined("Trama de sustentação", Array.from({ length: 90 }, () => { const y = kit.between(-26, 7), z = base - 2.4 - rnd() * 2.4, l = 1.5 + rnd() * 3; return { g: tube(curve([[0.0, y - l, z + (rnd() - 0.5)], [0.06, y, z], [0.0, y + l, z + (rnd() - 0.5)]], 8), 0.035, 4) }; }), kit.matter("#d9a07c", { soft: 0.6 }));
    kit.mark("Microvilosidade", 0.03, -3 * step + 0.2, base + 6.5);
    kit.mark("Fio de actina", 0.03, 2 * step, base + 3.5);
    kit.mark("Trama de sustentação", 0.04, -5.5, base - 3.4);
    kit.mark("Capa de açúcar", 0, 1.32, 0.45);
    kit.mark(pumps ? "Bomba de ácido" : "Proteína da membrana", 0.05, 0.48, -2);
  }
  // Organelas: bolsas pequenas, mitocôndrias e, no muco, os grãos prontos para sair.
  const sacs: Item[] = [], deep0 = z1 - (brush ? 7 : 2);
  for (let i = 0; i < (kind === "muco" ? 0 : 46); i++) { const y = kit.between(-24, 26), z = deep0 - 1 - rnd() * 24; if (Math.abs(y - seam) > 1.8 && Math.hypot(y + 9, (z - z1 + 19) / 1.4) > 7 && Math.hypot(y - 19, (z - z1 + 17) / 1.6) > 6.5) sacs.push({ p: [0, y, z], s: 0.42 + rnd() * 0.5, c: vary("#ffffff", 0.18, rnd) }); }
  if (kind === "muco") {
    const drops: Item[] = honeycomb(15, 17, 4.6, 0.35, rnd).map(([y, z]) => ({ p: [-1.1 - rnd() * 0.6, y - 7.5, z - 20], s: 2.3 + rnd() * 0.5, c: vary("#ffffff", 0.12, rnd) }));
    kit.many("Grão de muco", new T.SphereGeometry(1, 24, 18), kit.matter("#cfe0f0", { soft: 0.9, gloss: 0.5, grain: 1.4, tone: 0.08 }), drops);
    kit.mark("Grão de muco", 1.2, drops[Math.floor(drops.length * 0.7)].p[1], drops[Math.floor(drops.length * 0.7)].p[2]);
  } else {
    kit.many("Vesícula", new T.SphereGeometry(1, 16, 12), kit.matter("#f2cfa0", { soft: 0.7, gloss: 0.3 }), sacs);
    mito(kit, [0.05, -9, z1 - 19], [2.4, 7.5, 2.7], 0.7, 2);
    mito(kit, [0.05, 19, z1 - 17], [2.4, 7, 2.6], -1.0, 5);
    // A célula que faz ácido gasta muita energia: é cheia de mitocôndrias.
    if (pumps) for (const [y, z, a] of [[-20, 14, 0.2], [1, 27, -0.4], [-21, 27, 1.1], [-1, 12, 0.1], [15, 30, 0.4], [27, 10, 0.8]]) mito(kit, [0.05, y, z1 - z], [2.2, 6, 2.4], a, y);
    kit.mark("Mitocôndria", 0.3, -9, z1 - 19);
    kit.mark("Vesícula", 0.6, sacs[3].p[1], sacs[3].p[2]);
  }
  kit.mark("Junção apertada", 0.15, seam, z1 - 3);
  kit.mark("Desmossomo", 0.2, side(z1 - 9.5) + 0.4, z1 - 9.5);
  kit.mark("Membrana da célula", 0.05, brush ? side(z1 - 6) : -2.6, brush ? z1 - 6 : bed(-2.6) - zero);
  return kit;
}

/** Dentro: cílios cortados, com os nove pares de tubos em volta de dois. Unidade: 100 nm. */
export function cilio() {
  const kit = new Kit(367), rnd = kit.rnd, R = 1.24, ring = 0.86;
  kit.unit = 1e-7;
  kit.haze = 30;
  kit.back = "#6d4844";
  const coat = kit.matter("#f1c1ae", { soft: 0.7, gloss: 0.35, grain: 1.6, tone: 0.06, bump: 0.12 }), seats: { y: number; z: number; end: number; home: boolean; turn: number }[] = [];
  for (const [y, z] of honeycomb(22, 18, 3.5, 0.12, rnd)) { const zz = z - ring, home = Math.hypot(y, z) < 0.6, d = Math.hypot(y, z); if (!home && zz > 5.4 && Math.abs(y) < 9) continue; seats.push({ y: home ? 0 : y, z: home ? -ring : zz, end: home ? 0 : kit.between(-3.4, 0.4) + (d < 5 ? -0.8 : 0), home, turn: home ? 0 : rnd() * 0.7 }); }
  const walls: { g: T.BufferGeometry; c: T.Color }[] = [], rims: { g: T.BufferGeometry }[] = [], pairs: { g: T.BufferGeometry; c: string }[] = [], mid: { g: T.BufferGeometry }[] = [], spokes: { g: T.BufferGeometry }[] = [], arms: Item[] = [], sap: { g: T.BufferGeometry }[] = [];
  const pipe = (y: number, z: number, r: number, x0: number, x1: number, n = 11) => surface(1, n, (u, v) => { const a = v * Math.PI * 2; return [mix(x1, x0, u), y + Math.cos(a) * r, z + Math.sin(a) * r]; }), rim = (y: number, z: number, r: number, t: number, x: number, n = 12) => surface(1, n, (u, v) => { const a = v * Math.PI * 2, q = r - t * u; return [x, y + Math.cos(a) * q, z + Math.sin(a) * q]; });
  for (const s of seats) {
    // A capa do cílio da chegada foi aberta: os tubos saem para a frente.
    const x1 = s.home ? -2.3 : s.end, bare = s.home ? 0 : s.end + 0.02;
    walls.push({ g: tube(Array.from({ length: 9 }, (_, i): P3 => [mix(-34, x1, i / 8), s.y, s.z]), R, 26, { cap: 0 }), c: vary("#ffffff", 0.1, rnd) });
    rims.push({ g: rim(s.y, s.z, R + 0.01, 0.028, x1 + 0.012, 30) }, { g: rim(s.y, s.z, R - 0.05, 0.028, x1 + 0.012, 30) });
    sap.push({ g: surface(1, 26, (u, v) => { const a = v * Math.PI * 2, q = (R - 0.03) * u; return [x1 + 0.004, s.y + Math.cos(a) * q, s.z + Math.sin(a) * q]; }) });
    if (Math.hypot(s.y, s.z) > 15) continue;
    // Visto da ponta para a base, o tubo B fica no sentido do relógio e os braços de dineína apontam no sentido contrário. Vale igual em `microtubulo`.
    for (let i = 0; i < 9; i++) {
      const a = Math.PI / 2 + s.turn + (i / 9) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), A: P2 = [s.y + ca * ring, s.z + sa * ring], b = a - 0.25, B: P2 = [s.y + Math.cos(b) * (ring + 0.035), s.z + Math.sin(b) * (ring + 0.035)], n = s.home ? 22 : 9;
      pairs.push({ g: pipe(...A, 0.125, x1 - 0.5, bare, n), c: "#5fb58a" }, { g: rim(...A, 0.127, 0.045, bare + 0.002, n), c: "#a4e0bd" }, { g: pipe(...B, 0.12, x1 - 0.5, bare, n), c: "#4b9fc0" }, { g: rim(...B, 0.122, 0.045, bare + 0.002, n), c: "#a0d8ea" });
      const steps = s.home ? 9 : 1;
      for (let k = 0; k < steps; k++) {
        const x = bare - 0.05 - k * 0.24, c = a + 0.17;
        spokes.push({ g: tube([[x, s.y + ca * (ring - 0.13), s.z + sa * (ring - 0.13)], [x, s.y + ca * 0.36, s.z + sa * 0.36]], 0.018, 5) });
        // Braços de dineína: seguram o par vizinho e puxam.
        for (const q of [ring + 0.05, ring - 0.075]) arms.push({ p: [x, s.y + Math.cos(c) * q, s.z + Math.sin(c) * q], x: [0, -Math.sin(c), Math.cos(c)], s: [0.062, 0.04, 0.036], spin: k });
      }
    }
    for (const d of [-1, 1]) mid.push({ g: pipe(s.y + d * 0.155, s.z, 0.125, x1 - 0.5, bare, s.home ? 22 : 9) }, { g: rim(s.y + d * 0.155, s.z, 0.127, 0.045, bare + 0.002, s.home ? 22 : 9) });
  }
  kit.joined("Membrana do cílio", walls, coat);
  kit.joined("Membrana do cílio", rims, kit.matter("#7c2b42", { both: true, soft: 0.4 }));
  kit.joined("Interior do cílio", sap, kit.matter("#54262c", { both: true, soft: 0.2 }));
  kit.joined("Par de microtúbulos", pairs, kit.matter("#ffffff", { both: true, soft: 0.5, grain: 12, tone: 0.06, bump: 0.1 }));
  kit.joined("Par central", mid, kit.matter("#e9b34c", { both: true, soft: 0.5, grain: 12, tone: 0.06 }));
  kit.joined("Raio", spokes, kit.matter("#d98f86", { soft: 0.6 }));
  const pull = kit.many("Dineína", blob([1, 1, 1], 0.2, 4, 12, 9), kit.matter("#e25d78", { soft: 0.6, grain: 9 }), arms), m = new T.Matrix4();
  kit.ticks.push((t) => { arms.forEach((it, i) => { const k = 0.5 + 0.5 * Math.sin(t * 3.2 - it.p[0] * 5 + Math.floor(i / 2) * 0.7); pull.setMatrixAt(i, matrixOf({ ...it, p: [it.p[0] + 0.03 * k, it.p[1], it.p[2]] }, m)); }); pull.instanceMatrix.needsUpdate = true; });
  const at = (i: number, r = ring): P3 => { const a = Math.PI / 2 + (i / 9) * Math.PI * 2; return [0.01, Math.cos(a) * r, -ring + Math.sin(a) * r]; };
  kit.mark("Par de microtúbulos", ...at(7));
  kit.mark("Par central", 0.02, 0.155, -ring);
  const arm = Math.PI / 2 + (3 / 9) * Math.PI * 2 + 0.17; kit.mark("Dineína", 0.0, Math.cos(arm) * (ring + 0.05), -ring + Math.sin(arm) * (ring + 0.05));
  kit.mark("Raio", -0.05, at(5, 0.55)[1], at(5, 0.55)[2]);
  kit.mark("Membrana do cílio", -2.28, -R * 0.72, -ring + R * 0.7);
  return kit;
}

/** Molécula: o par de microtúbulos feito de tubulina. Unidade: 1 nm. */
export function microtubulo() {
  const kit = new Kit(373), rnd = kit.rnd, R = 11.2, step = 4.05;
  kit.unit = 1e-9;
  kit.haze = 150;
  kit.back = "#7d4c50";
  const alpha: Item[] = [], beta: Item[] = [], farA: Item[] = [], farB: Item[] = [], turn = (Math.PI * 2) / 13;
  const wall = (cy: number, cz: number, from: number, count: number, lone: boolean) => {
    for (let p = 0; p < count; p++) for (let k = 0; k < 44; k++) {
      const a = Math.PI / 2 + (p + from) * turn, x = -1.4 - k * step - ((p * 3 * step) / 13) % (step * 2) + (p === 0 && lone ? 0 : (rnd() - 0.5) * 0.2), y = cy + Math.cos(a) * R, z = cz + Math.sin(a) * R, near = Math.hypot(x, y, z) < 26;
      (k % 2 ? (near ? beta : farB) : near ? alpha : farA).push({ p: [x, y, z], spin: rnd() * 6.28, c: vary("#ffffff", 0.14, rnd) });
    }
  };
  wall(0, -R, 0, 13, true);
  // O segundo tubo encosta no primeiro e divide parte da parede com ele.
  wall(19.4, -R + 2.5, 4.5 + 6.5 - 13 / 2 + 5.2, 10, false);
  const lookA = kit.matter("#5fb58a", { grain: 0.9, tone: 0.18, bump: 0.45, soft: 0.5 }), lookB = kit.matter("#4b9fc0", { grain: 0.9, tone: 0.18, bump: 0.45, soft: 0.5 });
  // O resto do cílio, no lugar certo: os outros pares em roda, os dois tubos do meio, os raios e, por fora de tudo, a membrana.
  const mid = -R - 86, ring = 86, coarse = (seed: number) => blob([2.35, 2.5, 2.4], 0.1, seed, 6, 4), more: [Item[], Item[]] = [[], []], core: Item[] = [], spokes: { g: T.BufferGeometry }[] = [];
  const barrel = (cy: number, cz: number, r: number, count: number, from: number, long: number, put: (k: number) => Item[]) => { for (let p = 0; p < count; p++) for (let k = 0; k < long; k++) { const a = from + p * turn; put(k).push({ p: [-1.4 - k * step - ((p * 3 * step) / 13) % (step * 2) - 3 * rnd(), cy + Math.cos(a) * r, cz + Math.sin(a) * r], c: vary("#ffffff", 0.14, rnd) }); } };
  for (let i = 0; i < 9; i++) {
    const a = Math.PI / 2 + (i / 9) * Math.PI * 2, b = a - 0.22, near = Math.sin(a) > -0.2;
    for (let k = 0; k < (near ? 6 : 3); k++) { const x = -12 - k * 24; spokes.push({ g: tube(curve([[x, Math.cos(a) * (ring - R - 2), mid + Math.sin(a) * (ring - R - 2)], [x - 2, Math.cos(a) * 58, mid + Math.sin(a) * 58], [x, Math.cos(a) * 38, mid + Math.sin(a) * 38]], 8), 1.9, 7) }, { g: blob([3.6, 4.4, 4.4], 0.2, i + k, 9, 7).translate(x, Math.cos(a) * 36, mid + Math.sin(a) * 36) }); }
    if (!i) continue;
    barrel(Math.cos(a) * ring, mid + Math.sin(a) * ring, R, 13, 0, near ? 20 : 10, (k) => more[k % 2]);
    barrel(Math.cos(b) * (ring + 3), mid + Math.sin(b) * (ring + 3), R, 10, b - 2.2, near ? 20 : 10, (k) => more[k % 2]);
  }
  for (const s of [-1, 1]) barrel(s * 15.5, mid, R, 13, 0, 30, () => core);
  kit.many("Tubulina alfa", coarse(3), lookA, more[0]);
  kit.many("Tubulina beta", coarse(8), lookB, more[1]);
  kit.many("Par central", coarse(5), kit.matter("#e9b34c", { grain: 0.9, tone: 0.18, bump: 0.4, soft: 0.5 }), core);
  kit.joined("Raio", spokes, kit.matter("#d98f86", { grain: 0.7, tone: 0.16, bump: 0.3, soft: 0.6 }));
  kit.add("Membrana do cílio", surface(30, 60, (u, v) => { const a = Math.PI / 2 + mix(1.25, Math.PI * 2 - 1.25, v); return [mix(-420, 30, u), Math.cos(a) * 124, mid + Math.sin(a) * 124]; }), kit.matter("#e0a896", { both: true, pebble: [1.1, 0.8, 0.3], grain: 0.12, tone: 0.16, bump: 0.2, soft: 0.6 }));
  const loose: Item[] = [];
  for (let i = 0; i < 700; i++) { const a = rnd() * Math.PI * 2, r = 118 * Math.sqrt(rnd()), y = Math.cos(a) * r, z = mid + Math.sin(a) * r, d = Math.abs(r - ring); if (d < 17 || Math.abs(z - mid) < 14 && Math.abs(y) < 30 || z > -26) continue; loose.push({ p: [-rnd() * 150, y, z], x: [rnd() - 0.5, rnd() - 0.5, rnd() - 0.5], s: 0.8 + rnd() * 0.9, c: vary("#ffffff", 0.2, rnd) }); }
  kit.many("Proteína dissolvida", blob([2.1, 1.7, 1.6], 0.2, 4, 7, 5), kit.matter("#c98a7e", { grain: 0.8, tone: 0.16, bump: 0.3, soft: 0.6 }), loose);
  kit.many("Tubulina alfa", blob([2.35, 2.5, 2.4], 0.13, 3, 14, 10), lookA, alpha);
  kit.many("Tubulina beta", blob([2.35, 2.5, 2.4], 0.13, 8, 14, 10), lookB, beta);
  kit.many("Tubulina alfa", blob([2.35, 2.5, 2.4], 0.13, 3, 10, 7), lookA, farA);
  kit.many("Tubulina beta", blob([2.35, 2.5, 2.4], 0.13, 8, 10, 7), lookB, farB);
  // Dineína: presa no tubo A, alcança o tubo B do par vizinho e caminha nele gastando ATP. É isso que dobra o cílio.
  const rose = kit.matter("#e25d78", { grain: 0.7, tone: 0.18, bump: 0.4, soft: 0.55 }), walkers = [-14, -38, -62, -86].map((x, i) => {
    const g = new T.Group();
    g.scale.setScalar(0.8);
    kit.root.add(g);
    kit.joined("Dineína", [...Array.from({ length: 6 }, (_, k) => { const a = (k / 6) * Math.PI * 2; return { g: blob([2.5, 2.4, 2.3], 0.16, k + i, 16, 12).translate(Math.cos(a) * 3.7, 0, Math.sin(a) * 3.7) }; }), { g: tube(curve([[2, 0, -3.6], [3.4, 1.4, -7.4], [2.4, 0.4, -11.4]], 14), 0.95, 8) }, { g: blob([1.9, 1.7, 1.6], 0.15, i + 9, 14, 10).translate(2.4, 0.4, -12.6) }, { g: tube(curve([[-3, 0, 2.6], [-7, 1.5, 6], [-10, 0.6, 11]], 14), 1.2, 8) }], rose, g);
    return { g, x, i };
  });
  kit.ticks.push((t) => { for (const { g, x, i } of walkers) { const f = (t * 0.22 + i * 0.27) % 1, s = f < 0.6 ? 0 : smooth((f - 0.6) / 0.4); g.position.set(x + 8.1 * (s - 0.5), -19.5 + 1.8 * Math.sin(s * Math.PI), -13.6); g.rotation.set(0.17 - Math.PI / 2, 0.12 * Math.sin(t + i), 0); } });
  const a = alpha.reduce((p, q) => (Math.hypot(...q.p) < Math.hypot(...p.p) ? q : p)), b = beta.reduce((p, q) => (Math.hypot(q.p[0] + 9, q.p[1] - 5, q.p[2] + 1) < Math.hypot(p.p[0] + 9, p.p[1] - 5, p.p[2] + 1) ? q : p));
  kit.mark("Tubulina alfa", a.p[0] + 1, a.p[1] - 0.6, a.p[2] + 2.2);
  kit.mark("Tubulina beta", b.p[0], b.p[1], b.p[2] + 2.4);
  kit.pin("Dineína", walkers[0].g, 3, -2.8, -2);
  kit.mark("Raio", -12, 0, -R - 24); kit.mark("Par central", -2, 15.5, mid + R + 1);
  return kit;
}
