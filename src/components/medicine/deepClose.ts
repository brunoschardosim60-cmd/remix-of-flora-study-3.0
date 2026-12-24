import * as T from "three";
import { skinLine } from "./deepInside";
import { blob, curve, Kit, matrixOf, mix, smooth, surface, tube, vary, type Item, type P2, type P3 } from "./deepKit";
import { vesselLane } from "./deepOrgans";
import { band, wool } from "./deepSlice";

/** Cenas que só aparecem quando se entra num nome: o vaso, o canal, o túnel e a usina, vistos de perto. */
type Part = { g: T.BufferGeometry; c?: T.Color };
const TAU = Math.PI * 2;
const begin = (seed: number, unit: number, haze: number, back: string) => { const kit = new Kit(seed); kit.unit = unit; kit.haze = haze; kit.back = back; return kit; };
const line = (n: number, f: (k: number) => P3) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
/** Pinta cada ponto de uma malha pela posição dele. */
function shade(g: T.BufferGeometry, color: (x: number, y: number, z: number) => T.Color) {
  const p = g.attributes.position, out = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const c = color(p.getX(i), p.getY(i), p.getZ(i)); out.set([c.r, c.g, c.b], i * 3); }
  g.setAttribute("color", new T.BufferAttribute(out, 3));
  return g;
}

/** Concha: o que está longe do centro sobe para a frente. Vista de lado, a cena não acaba dentro da tela. `sag` põe na mesma curva o que se move. */
function shell(from: number, to: number, rise: number) {
  const far = (y: number, z: number) => Math.max(0, (Math.hypot(y, z) - from) / (to - from)), lift = (y: number, z: number) => rise * Math.min(2, far(y, z)) ** 2;
  const bend = (kit: Kit) => {
    const done = new Set<T.BufferGeometry>();
    kit.root.traverse((o) => {
      const mesh = o as T.InstancedMesh, g = mesh.geometry;
      if (!g) return;
      if (mesh.isInstancedMesh) {
        const m = mesh.instanceMatrix.array;
        for (let i = 0; i < mesh.count; i++) m[i * 16 + 12] += lift(m[i * 16 + 13], m[i * 16 + 14]);
        mesh.instanceMatrix.needsUpdate = true; mesh.boundingSphere = null;
        return;
      }
      if (done.has(g)) return;
      done.add(g);
      const p = g.attributes.position as T.BufferAttribute, n = g.attributes.normal as T.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        const y = p.getY(i), z = p.getZ(i), q = far(y, z);
        if (!q) continue;
        const slope = q < 2 ? (2 * rise * q) / ((to - from) * Math.hypot(y, z)) : 0, x = n.getX(i), b = n.getY(i) - slope * y * x, c = n.getZ(i) - slope * z * x, l = Math.hypot(x, b, c) || 1;
        p.setX(i, p.getX(i) + lift(y, z)); n.setXYZ(i, x / l, b / l, c / l);
      }
      p.needsUpdate = n.needsUpdate = true; g.boundingSphere = null; g.boundingBox = null;
    });
  };
  return { bend, sag: ([x, y, z]: P3): P3 => [x + lift(y, z), y, z] };
}

/** Hemácia dobrada como um paraquedas, do jeito que passa no vaso mais fino. A frente fica em +X. */
function folded(fine = 1) {
  const side = curve([[2.5, 0, 0], [2.3, 1.4, 0], [1.5, 2.6, 0], [0.1, 3.3, 0], [-1.5, 3.5, 0], [-2.5, 3.25, 0], [-2.6, 2.75, 0], [-1.6, 2.1, 0], [-0.3, 1.3, 0], [0.4, 0.5, 0], [0.5, 0, 0]], Math.round(30 * fine)), n = side.length - 1;
  return surface(n, Math.round(26 * fine), (u, v) => { const [x, r] = side[Math.round(u * n)], q = Math.max(0.002, r); return [x, q * Math.cos(v * TAU), q * Math.sin(v * TAU)]; });
}

/** Hemácias em fila num vaso que corre em Y, `gap` entre uma e outra. Quando a câmera chega, uma delas para na origem. */
function queue(kit: Kit, shape: T.BufferGeometry, lane: (y: number) => P3, gap: number, side: number, speed: number) {
  const n = side * 2, items = Array.from({ length: n }, (): Item => ({ p: [0, 0, 0], c: vary("#ffffff", 0.12, kit.rnd) })), turn = items.map(() => kit.rnd() * TAU), mat = new T.Matrix4();
  const mesh = kit.many("Hemácia", shape, kit.matter("#cf2832", { soft: 0.55, gloss: 0.4, tone: 0.05 }), items);
  let last = 0, gone = 0;
  kit.ticks.push((t, k) => {
    const dt = Math.min(0.1, Math.max(0, t - last)), hold = smooth((k - 0.45) / 0.3);
    last = t;
    gone += dt * speed * (1 - hold) + (Math.round(gone / gap) * gap - gone) * hold * Math.min(1, dt * 4);
    for (let i = 0; i < n; i++) { const y = ((i * gap + gone) % (n * gap)) - side * gap, a = lane(y - gap / 20), b = lane(y + gap / 20); mesh.setMatrixAt(i, matrixOf({ p: lane(y), x: [b[0] - a[0], b[1] - a[1], b[2] - a[2]], spin: turn[i], s: 1 + 0.02 * Math.sin(t * 3 + i) }, mat)); }
    mesh.instanceMatrix.needsUpdate = true;
  });
  return mesh;
}

/** Capilar aberto: a parede de uma célula de espessura e as hemácias em fila. Unidade: 1 µm. */
export function capilar() {
  const kit = begin(1201, 1e-6, 105, "#1b0f12"), rnd = kit.rnd, R = 4.1, thick = 0.36, gap = 9.5, W = 165, { sag, bend } = shell(55, 137, 27);
  const lane = (y: number): P3 => [-0.6 + 0.5 * Math.sin(y * 0.05 + 1), y, 1.5 * Math.sin(y * 0.05)];
  const point = (y: number, a: number, r: number): P3 => { const c = lane(y); return [c[0] + Math.cos(a) * r, y, c[2] + Math.sin(a) * r]; };
  // Janela aberta na frente: primeiro some a folha de apoio, depois a célula da parede.
  const window = (y: number, half: number, wide: number) => wide * smooth((half - Math.abs(y + 1)) / 9), hole = (y: number) => window(y, 25, 1.3), slit = (y: number) => window(y, 31, 1.75);
  const seats: P2[] = [[-10, 2.75], [14, 3.75], [-35, 0.7], [36, 5.4], [-58, 3.9], [61, 0.5], [-80, 1.6], [84, 4.6], [-104, 3.2], [108, 1], [-128, 0.9], [131, 3.9], [-151, 2.4], [154, 5.2]], round = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
  const swell = (y: number, a: number) => seats.reduce((m, [q, b]) => Math.max(m, Math.exp(-(((y - q) / 4.6) ** 2) - (round(a - b) / 0.45) ** 2)), 0);
  const wall = (r: (s: number) => number) => surface(220, 40, (u, v) => { const y = mix(-W, W, u), h = hole(y), a = mix(h, TAU - h, v); return point(y, a, r(swell(y, a))); });
  const pink = new T.Color("#ef9f95"), dusk = new T.Color("#9a6fae"), tone = (x: number, y: number, z: number) => { const c = lane(y); return pink.clone().lerp(dusk, 0.75 * smooth((swell(y, Math.atan2(z - c[2], x - c[0])) - 0.45) / 0.3)); };
  const flesh = kit.matter("#ffffff", { both: true, soft: 0.7, grain: 0.7, tone: 0.08, bump: 0.16, gloss: 0.3 });
  kit.add("Endotélio", shade(wall((s) => R + thick + 0.4 * s), tone), flesh);
  kit.add("Endotélio", shade(wall((s) => R - 0.55 * s), tone), flesh);
  kit.joined("Endotélio", [1, -1].map((s) => ({ g: tube(line(70, (k) => { const y = mix(-25.6, 23.6, k); return point(y, s * hole(y), R + thick / 2); }), thick * 0.62, 8) })), kit.matter("#f7bdb0", { soft: 0.7, gloss: 0.3 }));
  const core = kit.matter("#6f4fae", { soft: 0.6, grain: 0.9, tone: 0.25, bump: 0.25 }), egg = new T.SphereGeometry(1, 22, 16);
  kit.many("Núcleo da célula", egg, core, [...seats.map(([y, a]): Item => ({ p: point(y, a, R - 0.08), x: [Math.cos(a), 0, Math.sin(a)], s: [0.72, 3.9, 1.7] })), { p: point(6.5, hole(6.5), R + 0.1), x: [Math.cos(hole(6.5)), 0, Math.sin(hole(6.5))], s: [0.85, 3.7, 0.75] }]);
  // Onde uma célula da parede encosta na vizinha.
  const seams: Part[] = [-47, -17, 20, 49, 72].map((q) => { const h = hole(q) + 0.04; return { g: tube(line(70, (k) => { const a = mix(h, TAU - h, k); return point(q + 1.6 * Math.sin(a * 3 + q) + 0.7 * Math.sin(a * 7), a, R - 0.02); }), 0.1, 5, { cap: 0 }) }; });
  kit.joined("Junção entre células", seams, kit.matter("#8c3f4c", { soft: 0.4 }));
  // Folha de apoio por fora e a célula que abraça o vaso.
  kit.add("Membrana basal", surface(200, 34, (u, v) => { const y = mix(-W, W, u), h = slit(y); return point(y, mix(h, TAU - h, v), R + thick + 0.5 + 0.06 * Math.sin(y * 1.1 + v * 20)); }), kit.matter("#e9cf97", { both: true, soft: 0.6, grain: 1.2, tone: 0.1, bump: 0.2 }));
  const out = R + thick + 0.95, hug: Part[] = [{ g: tube(line(30, (k) => point(mix(24, 48, k), 1.05 + 0.15 * Math.sin(k * 5), out + 0.35 * Math.sin(k * Math.PI))), (k) => 0.3 + 1.75 * Math.sin(k * Math.PI) ** 2, 14) }];
  for (const [y, s, far] of [[31.5, 1, 3.6], [34.5, -1, 3.2], [38, 1, 3.9], [41, -1, 3], [33, -1, 1.8], [43.5, 1, 2.6]]) hug.push({ g: tube(line(40, (k) => point(y + (y - 36) * 0.5 * k + 0.5 * Math.sin(k * 6), 1.05 + s * k * far, out - 0.25)), (k) => 0.75 - 0.55 * k, 8) });
  kit.joined("Pericito", hug, kit.matter("#6fae9f", { soft: 0.6, grain: 0.6, tone: 0.12, bump: 0.2, gloss: 0.3 }));
  kit.many("Núcleo da célula", egg, core, [{ p: point(36, 1.02, out + 0.75), x: [Math.cos(1.02), 0, Math.sin(1.02)], s: [1.25, 3.4, 1.35] }]);
  const reds = queue(kit, folded(), (y) => sag(lane(y)), gap, 17, 7);
  kit.stream("Plasma", new T.SphereGeometry(0.15, 7, 5), kit.matter("#f6e2a4", { soft: 0.6, glow: 0.15 }), line(110, (k) => sag(lane(mix(-W, W, k)))), 160, 7 / (2 * W), { spread: R - 0.5 });
  // O oxigênio atravessa a parede e entra no tecido.
  const air = kit.matter("#a9e0ff", { soft: 0.4, glow: 0.45 }), dot = new T.SphereGeometry(0.24, 9, 7);
  for (const [y, s] of [[-13, 1], [-5, -1], [3.5, 1], [11, -1], [17, 1]]) kit.stream("Oxigênio (O₂)", dot, air, curve([[0.6, y, s * 1.2], [1.1, y + 0.6, s * 3.2], [1.0, y + 1.2, s * 4.6], [0.2, y + 2.4, s * 8], [-2.5, y + 4, s * 15]], 30), 5, 0.09, { spread: 0.25 });
  // Em volta, tecido de apoio frouxo.
  kit.add("Tecido conjuntivo", surface(90, 90, (u, v) => { const y = mix(-W, W, u), z = mix(W, -W, v); return [-7.4 + 0.8 * Math.sin(y * 0.19 + z * 0.12) + 0.6 * Math.sin(z * 0.27 - y * 0.08), y, z]; }), kit.matter("#c98d83", { grain: 0.35, tone: 0.16, bump: 0.3, soft: 0.5 }));
  const rope = (count: number, x: number, turn: number, free: number): Part[] => Array.from({ length: count }, (): Part | null => {
    const y = kit.between(-150, 150), z = kit.between(-150, 150), a = (rnd() - 0.5) * turn, l = kit.between(22, 48), w = rnd() * 6, b = kit.between(0.4, 1.1);
    if (Math.abs(z - lane(y)[2]) < free) return null;
    return { g: tube(line(18, (k) => { const q = (k - 0.5) * l, m = b * Math.sin(q * 0.45 + w) + 0.6 * b * Math.sin(q * 0.2 + w * 2); return [x + 0.5 * Math.sin(q * 0.3 + w), y + q * Math.cos(a) - m * Math.sin(a), z + q * Math.sin(a) + m * Math.cos(a)]; }), kit.between(0.2, 0.55), 6), c: vary("#ffffff", 0.16, rnd) };
  }).filter((p): p is Part => !!p);
  kit.joined("Colágeno", [...rope(430, -5.9, 2.6, 0), ...rope(190, -3.2, 0.7, 11)], kit.matter("#f3dacb", { soft: 0.6, grain: 1.4, tone: 0.08 }));
  const makers: Part[] = [], hearts: Item[] = [];
  for (const [y, z, a] of [[-27, 15.5, 0.25], [15, -16, -0.2], [-13, -25, 0.5], [44, 22, -0.35], [-62, -20, 0.1], [64, -24, 0.3]]) {
    makers.push({ g: tube(line(34, (k) => { const q = (k - 0.5) * 34; return [-2.6, y + q * Math.cos(a), z + q * Math.sin(a) + 1.1 * Math.sin(k * 7 + y)]; }), (k) => 0.16 + 1.7 * Math.sin(k * Math.PI) ** 4, 12) });
    hearts.push({ p: [-1.6, y, z + 1.1 * Math.sin(3.5 + y)], s: [0.95, 3.2, 1.05], c: vary("#ffffff", 0.1, rnd) });
  }
  kit.joined("Fibroblasto", makers, kit.matter("#c79bc9", { soft: 0.7, grain: 0.6, tone: 0.1 }));
  kit.many("Núcleo da célula", egg, core, hearts);
  bend(kit);
  kit.follow("Hemácia", reds, 0, 0, 0);
  kit.mark("Endotélio", ...point(-15, hole(-15), R + thick / 2)); kit.mark("Núcleo da célula", ...point(6.5, hole(6.5), R + 0.9)); kit.mark("Plasma", 0.5, -4.7, -1.6); kit.mark("Oxigênio (O₂)", 0.2, 5.8, 8.6);
  kit.mark("Membrana basal", ...point(-29, 0.95, R + thick + 0.55)); kit.mark("Pericito", ...point(30, 1.05, out + 1.2)); kit.mark("Colágeno", -5.3, -4, -13); kit.mark("Fibroblasto", -1.2, 13, -16);
  return kit;
}

/** Osso cortado ao longo de um túnel: a face de cima, a calha e a face de baixo, numa malha só. `d` é a distância até a borda do túnel. */
function gutter(W: number, H: number, nu: number, steps: [flat: number, arc: number], edge: (y: number) => number, axis: (y: number) => number, face: (y: number, z: number, d: number) => number) {
  const [flat, arc] = steps, total = flat * 2 + arc;
  return surface(nu, total, (u, v) => {
    const y = mix(-W, W, u), i = Math.round(v * total), r = edge(y), c = axis(y);
    if (i > flat && i < flat + arc) { const a = ((i - flat) / arc) * Math.PI; return [-r * Math.sin(a), y, c + r * Math.cos(a)]; }
    const s = i <= flat ? 1 : -1, d = (H - r) * (s > 0 ? 1 - i / flat : (i - flat - arc) / flat) ** 1.4, z = c + s * (r + d);
    return [face(y, z, d), y, z];
  });
}

/** Canal central aberto ao comprido, com os vasos e o nervo que passam por ele. Unidade: 10 µm. */
export function canalCentral() {
  const kit = begin(1213, 1e-5, 17, "#15100e"), rnd = kit.rnd, R = 2.15, W = 22, H = 24, leaf = 0.6, { sag, bend } = shell(8, 20, 4);
  const edge = (y: number) => R + 0.06 * Math.sin(y * 0.8) + 0.04 * Math.sin(y * 1.9 + 1);
  const rooms: { at: P2; r: P2 }[] = [];
  for (const s of [1, -1]) for (const [row, d] of [0.92, 2.1, 3.35, 4.7, 6.2, 8, 10, 12.3, 14.8, 17.4, 20].entries()) for (let y = -W + 1 + rnd() * 2; y < W - 1; y += 2.35 + rnd() * 0.9 + (row > 5 ? 1.2 : 0)) rooms.push({ at: [y, s * (R + d + (rnd() - 0.5) * 0.25)], r: [0.72 + rnd() * 0.24, (row ? 0.25 : 0.27) + rnd() * 0.07] });
  const dent = (y: number, z: number) => rooms.reduce((m, { at, r }) => { const k = 1 - ((y - at[0]) / r[0]) ** 2 - ((z - at[1]) / r[1]) ** 2; return k > 0 ? Math.max(m, Math.sqrt(k)) : m; }, 0);
  // Osso em folhas paralelas ao canal, com a câmara de cada célula escavada.
  const bone = gutter(W, H, 210, [130, 34], edge, () => 0, (y, z, d) => -0.3 * dent(y, z) - 0.02 * smooth(Math.abs(((d / leaf) % 1) * 2 - 1) * 1.6 - 0.3)), pale = new T.Color("#efe0c0"), warm = new T.Color("#e3cc9d"), deep = new T.Color("#b98f62");
  kit.add("Matriz óssea", shade(bone, (x, y, z) => { const d = Math.abs(z) - edge(y); return d < -0.02 ? warm.clone().lerp(deep, smooth(-x / R)) : (Math.floor(d / leaf) % 2 ? pale : warm).clone().multiplyScalar(Math.max(0.35, 1 + Math.min(0, x + 0.04) * 2.1)); }), kit.matter("#ffffff", { grain: 9, tone: 0.04, bump: 0.16, rough: 0.6, soft: 0.35, both: true }));
  // Osteócitos e os braços que vão até o canal.
  const body: Item[] = [], core: Item[] = [], arms: Part[] = [], dry: Part[] = [];
  for (const { at: [y, z], r } of rooms) {
    body.push({ p: [-0.08, y, z], s: [0.17, r[0] * 0.8, r[1] * 0.78], c: vary("#ffffff", 0.1, rnd) }); core.push({ p: [0.02, y + 0.05, z], s: [0.1, r[0] * 0.36, r[1] * 0.42] });
    const near = Math.abs(y) < 9 && Math.abs(z) < 6, count = near ? 13 : 4;
    for (let k = 0; k < count; k++) {
      const b = (k / count) * TAU + rnd() * 0.35, side = Math.sign(Math.sin(b) || 1), y0 = y + Math.cos(b) * r[0] * 0.8, z0 = z + Math.sin(b) * r[1] * 0.8, reach = 0.45 + 0.75 * rnd(), home = z > 0 ? edge(y0) : -edge(y0);
      const z1 = z0 + side * reach * (0.4 + 0.6 * Math.abs(Math.sin(b))), stop = z > 0 ? Math.max(home, z1) : Math.min(home, z1), way = curve([[-0.02, y0, z0], [0.012, y0 + Math.cos(b) * 0.2, mix(z0, stop, 0.45)], [0.004, y0 + Math.cos(b) * 0.4 + (rnd() - 0.5) * 0.3, stop]], near ? 9 : 5);
      arms.push({ g: tube(way, (q) => 0.028 * (1.4 - q), near ? 5 : 4, { cap: near ? 0.6 : 0 }) }); if (near) dry.push({ g: tube(way, 0.034, 4, { cap: 0 }).scale(0.4, 1, 1) });
    }
  }
  kit.crowd("Osteócito", (fine) => new T.SphereGeometry(1, fine ? 18 : 9, fine ? 12 : 6), kit.matter("#d58aa0", { soft: 0.8, grain: 3, bump: 0.25, gloss: 0.4 }), body, 8);
  kit.crowd("Núcleo da célula", (fine) => new T.SphereGeometry(1, fine ? 14 : 7, fine ? 10 : 5), kit.matter("#6a49a4", { grain: 6, tone: 0.3, soft: 0.6 }), core, 8);
  kit.joined("Braço do osteócito", arms, kit.matter("#cf7f97", { soft: 0.8, gloss: 0.3 })); kit.joined("Canalículo", dry, kit.matter("#8b6748", { tone: 0.1 }));
  // Bocas dos túneis na parede do canal.
  const inside = (y: number, a: number, r = R): P3 => [-Math.sin(a) * r, y, Math.cos(a) * r], facing = (a: number): P3 => [Math.sin(a), 0, -Math.cos(a)];
  kit.many("Canalículo", new T.SphereGeometry(1, 7, 4), kit.matter("#4a2d20", { tone: 0 }), Array.from({ length: 760 }, (): Item => { const y = kit.between(-W, W), a = kit.between(0.06, Math.PI - 0.06), s = 0.03 + rnd() * 0.022; return { p: inside(y, a, edge(y) * 0.997), x: facing(a), s: [0.014, s, s] }; }));
  // Atalho que chega de outro canal, trazendo um vaso.
  const gate = Math.PI - 0.17, py = -2.15, at = inside(py, gate, R * 0.985);
  kit.many("Canal perfurante", new T.SphereGeometry(1, 26, 10), kit.matter("#2a1812", { tone: 0 }), [{ p: at, x: facing(gate), s: [0.03, 0.36, 0.33] }]);
  kit.add("Canal perfurante", tube(line(40, (k) => { const b = k * TAU; return inside(py + Math.cos(b) * 0.38, gate + (Math.sin(b) * 0.34) / R, R * 0.985); }).slice(0, -1), 0.06, 8, { closed: true }), kit.matter("#d9bd8b", { grain: 6, bump: 0.2, soft: 0.35 }));
  wool(kit, "Tecido frouxo", 300, () => [kit.between(-W, W), kit.between(-1.45, 1.45)], { long: 0.85, thin: 0.018, color: "#f3e2cf", swirl: 2.4, x: -1.45 });
  bend(kit);
  // Vasos e nervo, cada um no seu lugar, que seguem para fora da tela dos dois lados.
  const along = (n: number, f: (y: number) => P3) => line(n, (k) => f(mix(-W - 1, W + 1, k))), main = (y: number): P3 => { const k = 1 - Math.exp(-((y / 7) ** 2)); return sag([-0.6 * k, y, k * (0.05 * Math.sin(y * 0.9) - 0.3)]); }, red = along(100, main);
  const cells = queue(kit, folded(0.75).scale(0.1, 0.1, 0.1), main, 0.95, 24, 0.55), dark = vesselLane(kit, along(36, (y) => sag([-0.76 + 0.04 * Math.cos(y * 0.35), y, 1.06 + 0.04 * Math.cos(y * 0.4)])), 0.72, { count: 56, speed: -0.012, name: "Vênula", dark: true });
  kit.add("Capilar", tube(red, 0.45, 20, { cap: 0 }), kit.matter("#f0a093", { alpha: 0.36, soft: 1, both: true, gloss: 0.4 })).renderOrder = 3;
  // O vaso do atalho passa pela frente do nervo e se junta ao do meio.
  vesselLane(kit, [[-1.3, py - 0.25, -3.4], at, [0.02, py + 0.15, -1.4], [0, py + 0.5, -0.3]], 0.27, { count: 3, speed: 0.07 });
  const nuclei: Item[] = [];
  for (const [path, r, step] of [[red, 0.44, 5], [dark, 0.72, 4]] as [P3[], number, number][]) for (let i = 3; i < path.length - 2; i += step) { const a = kit.between(-1.3, 1.3), [x, y, z] = path[i]; nuclei.push({ p: [x + Math.cos(a) * r, y + rnd() * 0.3, z + Math.sin(a) * r], x: [Math.cos(a), 0, Math.sin(a)], s: [0.045, 0.34, 0.13] }); }
  kit.many("Núcleo da célula", new T.SphereGeometry(1, 14, 10), kit.matter("#7a5ab4", { soft: 0.6, grain: 6, tone: 0.2 }), nuclei);
  const cable = (dy: number, a: number, r: number): Part => ({ g: tube(line(70, (k) => { const y = mix(-W - 1, W + 1, k), q = a + y * 0.35; return sag([-0.68 + Math.cos(q) * dy, y, -1.36 + 0.04 * Math.sin(y * 0.6) + Math.sin(q) * dy]); }), r, 9, { cap: 0 }) });
  kit.joined("Nervo", [cable(0, 0, 0.2), ...[0, 1, 2, 3, 4, 5].map((k) => cable(0.19, (k / 6) * TAU, 0.105))], kit.matter("#ecc865", { soft: 0.55, grain: 4, tone: 0.08 }));
  kit.follow("Hemácia", cells, 0, 0, 0); kit.mark("Capilar", 0.42, 1.7, 0.1); kit.mark("Vênula", -0.02, 0.9, 1.25); kit.mark("Nervo", -0.38, 1.9, -1.3); kit.mark("Canal perfurante", at[0] + 0.03, at[1] - 0.36, at[2] + 0.04); kit.mark("Canalículo", ...inside(2.7, Math.PI - 0.35, R * 0.98));
  const near = rooms.reduce((a, b) => (Math.hypot(b.at[0] + 1.4, b.at[1] - 3.1) < Math.hypot(a.at[0] + 1.4, a.at[1] - 3.1) ? b : a));
  kit.mark("Osteócito", 0.1, ...near.at); kit.mark("Matriz óssea", 0.02, 2.2, -2.75); kit.mark("Tecido frouxo", -1.4, -0.9, 0.3);
  return kit;
}

/** Um canalículo aberto ao comprido: o túnel no osso e, dentro dele, os braços de duas células que se tocam. Unidade: 100 nm. */
export function canaliculo() {
  const kit = begin(1223, 1e-7, 42, "#17110f"), rnd = kit.rnd, W = 54, H = 59, R = 1.58, r = 0.72, axis = (y: number) => -r + 0.32 * Math.sin(y * 0.17), up = (y: number) => axis(y) + R, low = (y: number) => axis(y) - R, { sag, bend } = shell(20, 49, 9.8);
  kit.add("Canalículo", gutter(W, H, 200, [14, 30], () => R, axis, () => -0.3), kit.matter("#b9905c", { grain: 1.6, tone: 0.14, bump: 0.3, soft: 0.35, both: true }));
  // Osso em volta: cordões de colágeno que o túnel atravessa, cobertos de cristais.
  const cords: Part[] = [], plates: Item[] = [];
  for (let y = -W; y <= W; y += 0.9) for (const s of [1, -1]) {
    const from = s > 0 ? up(y) + 0.04 : low(y) - 0.04, bow = rnd() * 6;
    cords.push({ g: tube(line(34, (k) => { const z = mix(from, s * H, k ** 1.3); return [-0.28 + 0.05 * Math.sin(z * 0.8 + bow), y + 0.1 * (Math.sin(z * 0.35 + bow) - Math.sin(from * 0.35 + bow)), z]; }), 0.44, Math.abs(y) < 15 ? 12 : 7, { cap: 0.25 }), c: vary("#ffffff", 0.12, rnd) });
  }
  kit.joined("Fibrila de colágeno", cords, kit.matter("#ecd6a2", { lines: ["z", 0.67, 0.28], soft: 0.45, grain: 2, tone: 0.06 }));
  while (plates.length < 4600) { const wide = plates.length > 3000, y = kit.between(-1, 1) * (wide ? W : 34), z = kit.between(-1, 1) * (wide ? 48 : 32), a = (rnd() - 0.5) * 0.5; if (z < up(y) + 0.22 && z > low(y) - 0.22) continue; plates.push({ p: [0.14 + rnd() * 0.05, y, z], x: [1, a, a], s: [1, 0.7 + rnd() * 0.8, 0.7 + rnd() * 0.8], c: vary("#ffffff", 0.14, rnd) }); }
  kit.many("Cristal de hidroxiapatita", new T.BoxGeometry(0.045, 0.23, 0.5), kit.matter("#fdf6e3", { rough: 0.25, gloss: 0.6, tone: 0 }), plates);
  // Braços: inteiros nas pontas e abertos no meio, onde um encosta no outro.
  const L = -7.5, J = 5, Q = 12.5, skin = kit.matter("#d27f98", { soft: 0.7, grain: 1.4, tone: 0.1, bump: 0.25, gloss: 0.3, both: true }), whole = (a: number, b: number) => tube(line(50, (k) => { const y = mix(a, b, k); return [0, y, axis(y)]; }), r, 24, { cap: 0 });
  const half = (a: number, b: number) => surface(60, 14, (u, v) => { const y = mix(a, b, u), q = mix(0.5, 1.5, v) * Math.PI; return [Math.cos(q) * r, y, axis(y) + Math.sin(q) * r]; });
  kit.joined("Braço do osteócito", [whole(-W, L), whole(Q, W), half(L, J), half(J, Q)].map((g) => ({ g })), skin);
  const jelly = kit.matter("#efbcc6", { grain: 2.4, tone: 0.14, bump: 0.2, soft: 0.6, both: true }), face = (a: number, b: number) => { const top = line(40, (k) => [0, mix(a, b, k), 0]).map(([, y]): P2 => [y, axis(y) + r]); return band(top, top.map(([y]): P2 => [y, axis(y) - r]), -0.05); };
  kit.joined("Braço do osteócito", [face(L, J - 0.05), face(J + 0.05, Q)].map((g) => ({ g })), jelly);
  kit.many("Braço do osteócito", new T.SphereGeometry(1, 24, 10), jelly, [{ p: [0, L, axis(L)], s: [r * 0.985, 0.03, r * 0.985] }, { p: [0, Q, axis(Q)], s: [r * 0.985, 0.03, r * 0.985] }]);
  const loop = (a: number, b: number, tip: number): P3[] => [...line(46, (k): P3 => { const y = mix(a, b, k); return [0, y, axis(y) + r]; }), ...line(12, (k): P3 => { const q = k * Math.PI; return [0, b + tip * Math.sin(q) ** 0.6, axis(b) + r * Math.cos(q)]; }).slice(1, -1), ...line(46, (k): P3 => { const y = mix(b, a, k); return [0, y, axis(y) - r]; })];
  kit.joined("Membrana da célula", [...skinLine(loop(L, J - 0.32, 0.26), 0.026), ...skinLine(loop(Q, J + 0.32, -0.26), 0.026)], kit.matter("#8e2f4d", { soft: 0.4, gloss: 0.3 }));
  kit.joined("Junção comunicante", Array.from({ length: 9 }, (_, i) => { const z = axis(J) + mix(-0.5, 0.5, i / 8); return { g: tube([[0.03, J - 0.13, z], [0.03, J + 0.13, z]], 0.034, 8) }; }), kit.matter("#58c4bb", { soft: 0.5, gloss: 0.4, glow: 0.12 }));
  kit.joined("Fio de actina", [[L, J - 0.5], [J + 0.5, Q]].flatMap(([a, b]) => Array.from({ length: 8 }, (_, i): Part => { const h = mix(-0.5, 0.5, i / 7), w = rnd() * 6; return { g: tube(line(30, (k) => { const y = mix(a, b, k); return [-0.02, y, axis(y) + h + 0.03 * Math.sin(y * 1.3 + w)]; }), 0.032, 6), c: vary("#ffffff", 0.15, rnd) }; })), kit.matter("#b8435f", { soft: 0.5 }));
  // O espaço em volta do braço: líquido, com fios que prendem o braço à parede.
  const ties: Part[] = [];
  for (let i = 0; i < 430; i++) { const y = kit.between(-36, 36), a = mix(0.5, 1.5, rnd()) * Math.PI, c = axis(y), g = (q: number, dy: number, da = 0): P3 => [Math.cos(a + da) * q, y + dy, c + Math.sin(a + da) * q], lean = (rnd() - 0.5) * 0.5; ties.push({ g: tube(curve([g(r, 0), g(1.05, lean * 0.4, 0.1), g(1.3, lean, -0.06), g(R, lean * 1.2)], 7), 0.017, 4, { cap: 0 }) }, { g: tube([g(1.1, lean * 0.6), g(1.25, lean * 0.6 + 0.16, 0.1)], 0.012, 4, { cap: 0 }) }); }
  kit.joined("Proteoglicano", ties, kit.matter("#a7d9c6", { soft: 0.6, tone: 0 }));
  const flow = kit.matter("#ffe9a6", { soft: 0.6, glow: 0.2 }), bead = new T.SphereGeometry(0.055, 12, 9);
  for (const s of [1, -1]) kit.stream("Proteína dissolvida", bead, flow, line(110, (k) => { const y = mix(-W, W, k); return sag([-0.1, y, axis(y) + s * 1.15]); }), 85, 0.0085, { spread: 0.26 });
  // Outro túnel, visto de frente, com o braço que passa por ele.
  const [ay, az] = [8.6, 5.4], coin = new T.SphereGeometry(1, 30, 10), ring = (q: number, x: number) => line(44, (k): P3 => [x, ay + Math.cos(k * TAU) * q, az + Math.sin(k * TAU) * q]).slice(0, -1);
  kit.many("Canalículo", coin, kit.matter("#3a2418", { tone: 0.1, grain: 2 }), [{ p: [0.16, ay, az], s: [0.05, R, R] }]); kit.add("Canalículo", tube(ring(R, 0.17), 0.1, 8, { closed: true }), kit.matter("#d6b378", { soft: 0.4, grain: 2 }));
  kit.many("Braço do osteócito", coin, jelly, [{ p: [0.2, ay + 0.15, az - 0.1], s: [0.06, r, r] }]);
  bend(kit);
  kit.mark("Membrana da célula", 0.03, 0, 0); kit.mark("Braço do osteócito", 0.7, -10, axis(-10)); kit.mark("Canalículo", 0.2, ay - R * 0.72, az + R * 0.72); kit.mark("Junção comunicante", 0.06, J, axis(J) - 0.25); kit.mark("Fio de actina", 0.02, -4.2, axis(-4.2) - 0.22);
  kit.mark("Proteoglicano", 0, 2.6, axis(2.6) - 1.15); kit.mark("Fibrila de colágeno", 0.16, -5.4, 4.6); kit.mark("Cristal de hidroxiapatita", 0.18, 3.2, -4.8); kit.mark("Proteína dissolvida", 0, -2, axis(-2) + 1.12);
  return kit;
}

/** Mitocôndria aberta ao comprido: duas membranas, as dobras e as máquinas de ATP. Unidade: 10 nm. */
export function mitocondria() {
  const kit = begin(1229, 1e-8, 250, "#1d0f0b"), rnd = kit.rnd, W = 350, cut = -60, R = 33, Q = 31.2, step = 6.6, half = 1.25, wave = (y: number) => 5 * Math.sin(y * 0.012), put = ([x, y, z]: P3): P3 => [x, y, z + wave(y)], { bend } = shell(118, 294, 59);
  const gold = kit.matter("#dc9145", { both: true, soft: 0.5, grain: 0.3, tone: 0.1, bump: 0.15 }), rust = kit.matter("#8f4517", { soft: 0.45, gloss: 0.3 }), hide = kit.matter("#cf7f3f", { both: true, soft: 0.5, grain: 0.16, tone: 0.12, bump: 0.2, gloss: 0.3 });
  // Dobras: a membrana de dentro entra e volta, ora de cima, ora de baixo. Falta uma, onde fica o DNA.
  type Fold = { y: number; s: number; tip: number; w: number };
  const folds: Fold[] = [];
  for (let i = -8; -half + i * step < W - 6; i++) if (i !== -4) folds.push({ y: -half + i * step, s: i % 2 ? -1 : 1, tip: i ? -kit.between(6, 21) : -15, w: i ? rnd() * 6 : 0 });
  const bent = (f: Fold, z: number) => f.y + (f.w ? 0.55 * Math.sin(z * 0.15 + f.w) : 0);
  /** Contorno de uma dobra, em `z` contado do lado em que ela nasce. */
  const outline = (f: Fold): P2[] => [...line(20, (k) => [0, 0, mix(Q - 0.9, f.tip + half, k)]).map(([, , z]): P2 => [bent(f, z) - half, z * f.s]), ...line(10, (k) => [0, k * Math.PI, 0]).slice(1, -1).map(([, a]): P2 => [bent(f, f.tip + half) - Math.cos(a) * half, (f.tip + half - Math.sin(a) * half) * f.s]), ...line(20, (k) => [0, 0, mix(f.tip + half, Q - 0.9, k)]).map(([, , z]): P2 => [bent(f, z) + half, z * f.s])];
  const skins: Part[] = [], sides: Part[] = [], fill: Part[] = [], heads: Item[] = [], stalks: Item[] = [], pumps: Item[] = [];
  for (const s of [1, -1]) {
    const path: P2[] = [[cut, Q * s]];
    for (const f of folds.filter((q) => q.s === s)) { const o = outline(f), a = o[0][0], b = o[o.length - 1][0]; path.push([a - 1.4, Q * s], [a - 0.5, (Q - 0.25) * s], ...o, [b + 0.5, (Q - 0.25) * s], [b + 1.4, Q * s]); }
    path.push([W, Q * s]);
    const n = path.length - 1;
    skins.push(...skinLine(path.map(([y, z]) => put([0, y, z])), 0.24));
    sides.push({ g: surface(n, 4, (u, v) => { const [y, z] = path[Math.round(u * n)], d = Math.min(12, Math.sqrt(Math.max(0.04, (Q + 0.2) ** 2 - z * z))); return put([-v * d, y + 0.35 * v * Math.sin(z * 0.3 + y), z]); }) });
  }
  for (const f of folds) {
    const zs = line(20, (k) => [0, 0, mix(Q - 0.5, f.tip + 0.2, k)]).map((p) => p[2]), slim = (z: number) => half * Math.sqrt(Math.max(0, 1 - Math.max(0, (f.tip + half - z) / half) ** 2));
    const strip = band(zs.map((z): P2 => [bent(f, z) - slim(z), z * f.s + wave(f.y)]), zs.map((z): P2 => [bent(f, z) + slim(z), z * f.s + wave(f.y)]), -0.9);
    fill.push({ g: strip, c: vary("#ffffff", 0.08, rnd) });
    if (Math.abs(f.y) > 82) continue;
    const spot = (z: number, side: number, x: number, off: number): P3 => put([x, bent(f, z) + side * (half + off), z * f.s]);
    for (const [row, x] of [-0.7, -3.1, -5.5].entries()) {
      for (const side of [-1, 1]) for (let z = f.tip + half + (row % 2) * 0.75; z < f.tip + 34; z += 1.55) { heads.push({ p: spot(z, side, x, 1.32), s: 0.5, c: vary("#ffffff", 0.14, rnd) }); stalks.push({ p: spot(z, side, x, 0.6), x: [0, side, 0], s: [0.8, 0.13, 0.13] }); }
      for (const a of [0.7, 1.57, 2.44]) { const z = f.tip + half - Math.sin(a) * (half + 1.32); heads.push({ p: put([x, bent(f, f.tip + half) - Math.cos(a) * (half + 1.32), z * f.s]), s: 0.5 }); }
    }
    for (const side of [-1, 1]) for (let z = f.tip + 36; z < Q - 3; z += 2.7) for (const x of [-0.4, -3.4]) pumps.push({ p: spot(z, side, x, 0.05), s: [0.75, 0.62, 0.95], c: vary("#ffffff", 0.2, rnd) });
  }
  kit.joined("Crista da mitocôndria", sides, gold); kit.joined("Crista da mitocôndria", fill, kit.matter("#f6d79a", { soft: 0.6, grain: 0.5, tone: 0.08, both: true })); kit.joined("Membrana de dentro", skins, rust);
  kit.crowd("ATP sintase", (fine) => new T.SphereGeometry(1, fine ? 12 : 6, fine ? 9 : 4), kit.matter("#ffd75e", { soft: 0.5, gloss: 0.35, tone: 0 }), heads, 26);
  kit.many("ATP sintase", new T.CylinderGeometry(1, 1, 1, 5, 1, true).rotateZ(Math.PI / 2), kit.matter("#e2a63a", { tone: 0 }), stalks);
  kit.many("Proteína da membrana", new T.SphereGeometry(1, 9, 7), kit.matter("#7fa3d8", { soft: 0.5, gloss: 0.3 }), pumps);
  // Miolo, com o DNA e os ribossomos da própria mitocôndria.
  kit.add("Matriz da mitocôndria", surface(150, 34, (u, v) => { const y = mix(cut, W, u), z = mix(29.4, -29.4, v); return put([-7.6 + 0.5 * Math.sin(y * 0.7 + z * 0.4) + 0.4 * Math.sin(z * 0.9), y, z]); }), kit.matter("#8c4a22", { grain: 0.8, tone: 0.25, bump: 0.45, soft: 0.4 }));
  const nest = -half - 4 * step, loop = curve(Array.from({ length: 30 }, (_, i): P3 => { const a = i * 2.4, q = 0.35 + 0.65 * rnd(); return put([-1.6 - rnd() * 2.6, nest + Math.cos(a) * 3.4 * q, -4 + Math.sin(a) * 9.5 * q]); }), 420, true).slice(0, -1);
  kit.add("DNA da mitocôndria", tube(loop, 0.17, 6, { closed: true }), kit.matter("#86c2ff", { soft: 0.5, glow: 0.15 }));
  const beads: Item[] = [];
  for (const f of folds) if (rnd() < 0.7 && f.y < 120) beads.push({ p: put([-1.7, f.y + step / 2, kit.between(-24, 24)]), s: [1.1, 1.05, 1.3], c: vary("#ffffff", 0.15, rnd) });
  kit.many("Ribossomo", blob([1, 1, 1], 0.16, 4, 14, 10), kit.matter("#a48fe0", { soft: 0.6, grain: 1.2, tone: 0.15 }), beads);
  // Capa de fora: aberta à direita e inteira à esquerda.
  const arc = (y0: number, y1: number, q: number) => surface(70, 26, (u, v) => { const a = mix(0.5, 1.5, v) * Math.PI; return put([Math.cos(a) * q, mix(y0, y1, u), Math.sin(a) * q]); });
  kit.joined("Membrana de fora", [{ g: arc(cut, W, R) }, { g: tube(line(60, (k) => put([0, mix(-W, cut, k), 0])), R, 56, { cap: 0 }) }], hide);
  kit.joined("Membrana de fora", [...[1, -1].flatMap((s) => skinLine(line(90, (k) => put([0, mix(cut, W, k), s * R])), 0.24)), { g: tube(line(60, (k) => put([Math.cos(k * TAU) * R, cut, Math.sin(k * TAU) * R])).slice(0, -1), 0.4, 6, { closed: true }) }], rust);
  const disk = (q: number) => new T.SphereGeometry(1, 48, 8).scale(q, 0.25, q).translate(0, cut, wave(cut));
  kit.add("Membrana de dentro", disk(R - 0.4), gold);
  const face: Item[] = [];
  for (let i = 0; i < 330; i++) { const a = i * 2.39996, q = Math.sqrt(i / 330) * 29; if (Math.cos(a) * q > -1) face.push({ p: put([Math.cos(a) * q, cut + 1.1, Math.sin(a) * q]), s: 0.55 }); }
  kit.many("ATP sintase", new T.SphereGeometry(1, 8, 6), kit.matter("#ffd75e", { soft: 0.5, gloss: 0.35, tone: 0 }), face);
  // O hidrogênio sai da dobra pela máquina, e do outro lado sai ATP.
  const spark = kit.matter("#fff3b0", { glow: 0.5 }), fuel = kit.matter("#8fe07c", { glow: 0.35, soft: 0.4 }), home = folds.find((f) => Math.abs(f.y + half) < 0.01)!;
  for (const [z, side] of [[1.9, 1], [-6.2, 1], [8.4, 1], [-2.4, -1], [5.5, -1], [13, -1]]) {
    const from = put([0.35, home.y, z + 6]), gate = put([-0.1, home.y + side * half, z]), head = put([0.2, home.y + side * (half + 1.35), z]);
    kit.stream("Hidrogênio (H⁺)", new T.SphereGeometry(0.2, 8, 6), spark, curve([from, put([0.35, home.y, z + 1.4]), gate, head, put([0.8, home.y + side * (half + 2.6), z - 1.5])], 26), 4, 0.16);
    kit.stream("ATP", new T.IcosahedronGeometry(0.34, 1), fuel, curve([head, put([0.9, home.y + side * 3.4, z + 1.6]), put([1.6, home.y + side * 4, z + 7]), put([2, home.y + side * 3.7, z + 15])], 22), 2, 0.07);
  }
  // Em volta, a célula: o miolo e um trilho.
  kit.add("Citoplasma", surface(80, 80, (u, v) => { const y = mix(-W, W, u), z = mix(W, -W, v); return [-30 + 2 * Math.sin(y * 0.09 + z * 0.05) + 1.6 * Math.sin(z * 0.13), y, z]; }), kit.matter("#b9776f", { grain: 0.22, tone: 0.2, bump: 0.35, soft: 0.5 }));
  kit.joined("Microtúbulo", [[-49, 0.02], [58, -0.03]].map(([z, a]): Part => ({ g: tube(line(60, (k) => { const y = mix(-W, W, k); return [-13, y, z + y * a + 3 * Math.sin(y * 0.02)]; }), 1.25, 13, { cap: 0 }) })), kit.matter("#8fc3a5", { lines: ["y", 0.8, 0.25], soft: 0.5 }));
  bend(kit);
  kit.mark("Crista da mitocôndria", 0.2, home.y, 14); kit.mark("ATP sintase", 0.3, home.y + half + 1.4, 1.9 + wave(0)); kit.mark("Membrana de dentro", 0.2, ...((p: P3): P2 => [p[1], p[2]])(put([0, 26, Q]))); kit.mark("Membrana de fora", 0.2, ...((p: P3): P2 => [p[1], p[2]])(put([0, 40, R]))); kit.mark("DNA da mitocôndria", ...put([-1, nest, -4]));
  kit.mark("Matriz da mitocôndria", -6.6, 16.4, -23); kit.mark("Hidrogênio (H⁺)", 0.6, home.y, 5); kit.mark("ATP", 1.7, home.y + 5.2, 9); kit.mark("Citoplasma", -27, -18, 44); const r0 = beads.reduce((a, b) => (Math.abs(b.p[1] + 14) < Math.abs(a.p[1] + 14) ? b : a)); kit.mark("Ribossomo", -0.6, r0.p[1], r0.p[2]);
  return kit;
}
