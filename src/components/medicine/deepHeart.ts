import * as T from "three";
import { grid, opening, squeeze, strays, threads, toss, type Thread } from "./deepMuscle";
import { Kit, blob, circle, curve, cutTube, honeycomb, mix, packed, redCell, slab, smooth, strand, surface, tube, vary, type Item, type Look, type P2, type P3 } from "./deepKit";

const TAU = Math.PI * 2;
// ---- Medidas do músculo do coração, em µm. A parede e a célula usam as mesmas contas: a mesma célula tem o mesmo tamanho nas duas cenas.
/** Raio da célula, distância entre as fileiras, quanto dela passa na frente da chegada e de quanto em quanto há uma emenda. */
const CELL = 9.5, APART = 23.5, LIFT = 7, SPAN = 92, FAR = 12;
/** Perto da chegada os braços têm lugar marcado: ficam no meio dos vãos ímpares, à vista, e os pares são dos capilares. Começo e direção de cada um. */
const NEAR: Record<number, [number, number][]> = { [-3]: [[-52, 1], [98, -1]], [-2]: [], [-1]: [[-92, -1], [16, 1], [128, 1]], 0: [], 1: [[-128, -1], [-22, 1], [102, 1]], 2: [] };
/** Onde nasce um desses braços, a fileira vizinha se afasta: o vão escuro dos dois lados mostra a célula se dividindo em Y. */
const parted = (i: number, x: number) => (i > 1 ? 9 * Math.exp(-(((x + 2) / 40) ** 2)) : i < 0 ? -17 * Math.exp(-(((x - 38) / 40) ** 2)) : 0);
/** Braço que sai de uma fileira e entra na vizinha: onde começa, comprimento e se sobe (1) ou desce (-1). */
type Arm = { x: number; l: number; up: number };
/**
 * A rede do músculo do coração: fileiras de células emendadas ponta com ponta, com braços que passam de uma fileira para a outra.
 * Vinte vezes maior, o mesmo desenho faz os feixes da parede. `first` é a primeira fileira que existe.
 */
function web(seed = 0, first = -Infinity) {
  const store = new Map<number, Arm[]>(), lines = new Map<number, { q: number; s: number; off: number; low: number; cuts: number[] }>();
  /** O que não muda em cada fileira: desvio, altura e as emendas. */
  const line = (i: number) => {
    let r = lines.get(i);
    if (!r) {
      const q = 0.3 * Math.sin(i * 2.1 + seed), own = i || seed;
      r = { q, s: Math.sin(Math.PI / 2 + q), off: i ? (toss(i, seed, 1) - 0.5) * 2 : 0, low: LIFT - CELL - (i ? 2 * toss(i, seed, 2) : 0), cuts: Array.from({ length: 2 * FAR + 1 }, (_, n) => (own ? toss(i, seed, 5) * SPAN + (toss(i, n - FAR, 6 + seed) - 0.5) * 14 : -34) + (n - FAR) * SPAN) };
      lines.set(i, r);
    }
    return r;
  };
  // Fileiras vizinhas ora se encostam, ora se afastam: entre um encontro e outro fica um vão em forma de lente.
  const axis = (i: number, x: number): P2 => {
    const { q, s, off, low } = line(i), bend = i ? (i % 2 ? 5.5 : -2.5) * Math.sin(0.042 * (x - 14) + q) + off : 1.4 * (Math.cos(0.03 * x) - 1);
    return [i * APART + bend + (seed ? 0 : parted(i, x)), low + 1.2 * (Math.sin(x * 0.024 + Math.PI / 2 + q) - s)];
  };
  /** Emenda número `n` da fileira `i`, e a célula em que um ponto cai. */
  const seam = (i: number, n: number) => line(i).cuts[n + FAR];
  const cell = (i: number, x: number) => { const { cuts } = line(i); let n = Math.max(0, Math.min(2 * FAR - 1, FAR + Math.floor((x - cuts[FAR]) / SPAN))); while (n > 0 && x < cuts[n]) n--; while (n < 2 * FAR - 1 && x >= cuts[n + 1]) n++; return n - FAR; };
  const girth = (i: number, x: number) => { const n = cell(i, x), a = seam(i, n), b = seam(i, n + 1); return CELL * (0.93 + 0.08 * Math.sin((Math.PI * (x - a)) / (b - a))); };
  /** Braços no vão entre a fileira `g` e a de cima. No vão por onde passa o capilar há menos. */
  const arms = (g: number) => {
    let list = store.get(g);
    if (!list) {
      list = [];
      const step = SPAN * (g % 2 ? 1 : 2), spot = seed ? undefined : NEAR[g];
      for (let m = -9; m <= 9; m++) { const x = (m + 0.45 * toss(g, m, 8 + seed) + toss(g, seed, 9)) * step; if (!spot || Math.abs(x + 20) > 190) list.push({ x, l: 44 + 9 * toss(g, m, 11 + seed), up: toss(g, m, 10 + seed) > 0.5 ? 1 : -1 }); }
      for (const [x, up] of spot ?? []) list.push({ x, l: 47, up });
      store.set(g, list);
    }
    return list;
  };
  const arm = (g: number, a: Arm, x: number) => {
    const u = (x - a.x) / a.l;
    if (u < -0.16 || u > 1.16) return null;
    const p = axis(a.up > 0 ? g : g + 1, x), q = axis(a.up > 0 ? g + 1 : g, x), w = Math.min(1, Math.max(0, u)), k = smooth(w), slope = ((q[0] - p[0]) * 6 * w * (1 - w)) / a.l;
    return { y: mix(p[0], q[0], k), z: mix(p[1], q[1], k) - 5 * (1 - smooth((u + 0.16) / 0.16) * smooth((1.16 - u) / 0.16)), r: CELL * (0.56 + 0.24 * (2 * w - 1) ** 2), slope, u };
  };
  const dome = (d: number, r: number) => (d < r ? Math.sqrt(r * r - d * d) : -8 * (d - r));
  /** Altura da superfície num ponto e a célula que está ali: fileira e número. */
  const look = (x: number, y: number): [number, number, number] => {
    let sum = 1e-9, best = -1e9, row = 0, home = 0;
    const put = (h: number, i: number, at: number) => { sum += Math.exp(0.9 * h); if (h > best) { best = h; row = i; home = at; } }, i0 = Math.round(y / APART);
    for (let i = i0 - 1; i <= i0 + 1; i++) {
      if (i >= first) { const [cy, cz] = axis(i, x); put(cz + dome(Math.abs(y - cy), girth(i, x)), i, x); }
      if (i >= first) for (const a of arms(i)) { const b = arm(i, a, x); if (b) { const end = b.u > 0.5; put(b.z + dome(Math.abs(y - b.y) / Math.hypot(1, b.slope), b.r), i + (a.up > 0 === end ? 1 : 0), end ? a.x + a.l : a.x); } }
    }
    // Pelos vãos aparece a camada de baixo.
    for (let j = i0 - 1; j <= i0; j++) if (j + 0.5 >= first) put(LIFT - CELL - 20 + dome(Math.abs(y - (j + 0.5) * APART - 2.6 * Math.sin(x * 0.03 + j)), CELL), j * 7 + 91, x);
    return [Math.log(sum) / 0.9, row, cell(row, home)];
  };
  const top = (x: number, y: number) => look(x, y)[0], tones = new Map<number, T.Color>();
  /** Altura e cor: cada célula tem um tom, e o fundo dos vãos é escuro. */
  const skin = (x: number, y: number): [number, T.Color] => {
    const [z, i, n] = look(x, y), id = i * 4096 + n;
    let c = tones.get(id);
    if (!c) { const f = 0.84 + 0.24 * toss(i, n, 21 + seed), w = 0.06 * toss(i, n, 22 + seed); tones.set(id, (c = new T.Color(f, f * (0.96 + w), f * (0.96 + w)))); }
    return [z, c.clone().multiplyScalar(0.36 + 0.64 * smooth((z + 15) / 17))];
  };
  /** Emenda em degraus: atravessa o cordão inteiro, de um lado ao outro, indo e voltando. `mid` é o meio do cordão e `slope`, a inclinação dele ali. */
  const stairs = (x0: number, y0: number, slope: number, r: number, key: number): P3[] => {
    const n = Math.hypot(1, slope), spot = (o: number, q: number): P2 => [x0 + (o - slope * q * r) / n, y0 + (o * slope + q * r) / n];
    // A emenda desce pelos dois lados até onde o cordão termina ou encosta no vizinho.
    const side = (s: number) => { let far = 0.72, low = top(...spot(0, s * far)); for (let q = 0.75; q < 1; q += 0.03) { const z = top(...spot(0, s * q)); if (z > low - 0.03) break; low = z; far = q; } return far; };
    const down = side(-1), up = side(1), corners: P2[] = [], w = [-1, -0.62, -0.22, 0.2, 0.6, 1].map((v) => v * (v < 0 ? down : up));
    for (let j = 0; j < 5; j++) { const o = (j % 2 ? 1 : -1) * (0.9 + 2.3 * toss(key, j, 13)); corners.push([o, w[j]], [o, w[j + 1]]); }
    // Os cantos dos degraus são redondos.
    const out: P3[] = [];
    corners.forEach(([o, q], i) => {
      const [a, b] = [corners[i - 1], corners[i + 1]], put = (u: number, v: number) => { const [x, y] = spot(u, v); out.push([x, y, top(x, y) + 0.1]); };
      if (a && b) for (const t of [0.2, 0.08]) put(mix(o, a[0], t), mix(q, a[1], t)); else put(o, q);
      if (b) for (const t of a ? [0.08, 0.2, 0.4, 0.6] : [0.2, 0.4, 0.6]) put(mix(o, b[0], t), mix(q, b[1], t));
    });
    return out;
  };
  /** Todas as emendas num retângulo em volta da chegada: as das fileiras e as dos braços. */
  const seams = (wide: number, tall: number) => {
    const out: P3[][] = [];
    for (let i = -Math.ceil(tall / APART); i * APART <= tall; i++) {
      for (let n = -9; n <= 9; n++) { const x = seam(i, n); if (Math.abs(x) < wide) out.push(stairs(x, axis(i, x)[0], 0, girth(i, x), i * 31 + n)); }
      for (const a of arms(i)) { const x = a.x + a.l / 2, b = arm(i, a, x)!; if (Math.abs(x) < wide) out.push(stairs(x, b.y, b.slope, b.r, i * 17 + Math.round(a.x))); }
    }
    return out;
  };
  /** Um núcleo no meio de cada célula. */
  const cores = (wide: number, tall: number) => {
    const out: P3[] = [];
    for (let i = -Math.ceil(tall / APART); i * APART <= tall; i++) for (let n = -9; n <= 9; n++) { const x = (seam(i, n) + seam(i, n + 1)) / 2; if (Math.abs(x) < wide && (i || n)) { const y = axis(i, x)[0]; out.push([x, y, top(x, y)]); } }
    return out;
  };
  /** Capilar que corre inteiro no vão `g`, encostado nas duas fileiras; passa por cima dos braços e dos encontros. */
  const pipe = (g: number) => (x: number): P2 => {
    const a = axis(g, x), b = axis(g + 1, x);
    let z = Math.sqrt(Math.max(0, (CELL + 4.3) ** 2 - ((b[0] - a[0]) / 2) ** 2));
    for (const q of arms(g)) z = Math.max(z, mix(z, 10.8, Math.exp(-(((x - q.x - q.l / 2) / 19) ** 4))));
    return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + z];
  };
  return { axis, girth, top, skin, seams, cores, pipe };
}
/** Passos finos perto do zero e largos longe dele: `f` é a parte fina. */
const paces = (a: number, b: number, n: number, f: number) => Array.from({ length: n + 1 }, (_, i) => { const u = (i / n) * 2 - 1, w = Math.abs(u); return (u < 0 ? a : b) * (f * w + (1 - f) * w ** 3); });
/** Superfície vista de frente, com altura e cor em cada ponto. `skip` tira os quadros de uma janela. */
function relief(xs: number[], ys: number[], at: (x: number, y: number) => [number, T.Color], k = 1, skip?: (x: number, y: number) => boolean) {
  const nx = xs.length, n = nx * ys.length, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), index: number[] = [];
  ys.forEach((y, j) => xs.forEach((x, i) => {
    const [z, c] = at(x, y), v = j * nx + i;
    pos.set([x * k, y * k, z * k], v * 3);
    col.set([c.r, c.g, c.b], v * 3);
    if (i && j && !(skip && skip(x, y) && skip(xs[i - 1], y) && skip(x, ys[j - 1]) && skip(xs[i - 1], ys[j - 1]))) index.push(v - nx - 1, v - nx, v - 1, v - nx, v, v - 1);
  }));
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(pos, 3));
  g.setAttribute("color", new T.BufferAttribute(col, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
const scaled = (path: P3[], k: number) => path.map(([x, y, z]): P3 => [x * k, y * k, z * k]);

/** Tecido: a parede do coração, descascada camada por camada. Em cada uma os feixes viram um pouco. Unidade: 1 mm. */
export function miocardio() {
  const kit = new Kit(151), k = 1e-3, S = 0.5 / APART, lid = new T.Group(), coat = new T.Group();
  kit.unit = 1e-3;
  kit.haze = 11;
  kit.back = "#3d1513";
  kit.middle = [-0.75, 0, 0.4];
  kit.root.add(coat);
  coat.add(lid);
  const red = "#b4483f", meat = (dark: number) => kit.matter(new T.Color(red).multiplyScalar(dark), { grain: 6, tone: 0.14, bump: 0.2, rough: 0.64, soft: 0.35, lines: ["x", APART * k, 0.4] });
  /** Uma camada: feixes que se ramificam. */
  const layer = (seed: number, first?: number) => { const net = web(seed, first), z0 = net.top(0, 0); return Object.assign((x: number, y: number): [number, T.Color] => { const [z, c] = net.skin(x / S, y / S); return [(z - z0) * S * 0.33, c]; }, { net }); };
  // No fundo, a camada da chegada: os feixes correm deitados e seguem para fora da tela.
  const floor = layer(3), WIDE = 760, TALL = 300, far = (x: number, y: number) => Math.hypot(x / WIDE, y / TALL), hem = (x: number, y: number) => smooth((0.96 - far(x, y)) / 0.6) ** 2;
  kit.add("Músculo do coração", relief(paces(-4, 13, 190, 0.2), paces(-3, 7.5, 230, 0.4), (x, y) => { const [z, c] = floor(x, y); return [z + LIFT * k, c]; }, 1, (x, y) => far(x / k, y / k) < 0.9), meat(1));
  // Por cima, as camadas de fora. Cada uma foi descascada ao longo dos próprios feixes, e termina num feixe inteiro.
  const peel = (turn: number, away: number, z0: number, thick: number, seed: number, dark: number) => {
    const bed = layer(seed, 0), across = Array.from({ length: 105 }, (_, i) => { const u = i / 104; return 7 * (0.4 * u + 0.6 * u * u); });
    const m = kit.add("Músculo do coração", relief(paces(-9, 9, 120, 0.4), across, (x, t) => { const [z, c] = bed(x, t - 0.25), q = Math.min(1, t / 0.07); return [mix(-thick - 0.1, z, q), q < 1 ? c.clone().multiplyScalar(0.6 + 0.4 * q) : c]; }), meat(dark));
    m.rotation.z = turn;
    m.position.set(-Math.sin(turn) * away, Math.cos(turn) * away, z0);
    return (x: number, y: number) => { const s = x * Math.cos(turn) + y * Math.sin(turn), t = y * Math.cos(turn) - x * Math.sin(turn) - away; return t < 0 ? -9 : z0 + bed(s, t - 0.25)[0]; };
  };
  const second = peel((150 * Math.PI) / 180, 0.65, 0.42, 0.42, 5, 1.05), third = peel((120 * Math.PI) / 180, 1.6, 0.84, 0.42, 8, 1.1);
  const ground = (x: number, y: number) => Math.max(floor(x, y)[0] + LIFT * k, second(x, y), third(x, y));
  // Células do tamanho certo em volta da chegada, com emendas, núcleos e capilares.
  const net = web(), settle = (x: number, y: number, z: number) => { const h = hem(x, y); return floor(x * k, y * k)[0] + k * (LIFT + (z - LIFT) * h - 1.6 * (1 - h)); };
  const laid = (path: P3[]) => path.map(([x, y, z]): P3 => [x * k, y * k, settle(x, y, z)]);
  kit.add("Cardiomiócito", relief(paces(-WIDE, WIDE, 104, 0.42).map((x) => x * k), paces(-TALL, TALL, 134, 0.62).map((y) => y * k), (x, y) => { const [z, c] = net.skin(x / k, y / k); return [settle(x / k, y / k, z), c.multiplyScalar(1.1).lerp(floor(x, y)[1], 1 - hem(x / k, y / k))]; }), meat(1));
  kit.joined("Disco intercalar", net.seams(280, 110).map((path) => ({ g: tube(laid(path.filter((_, i) => i % 2 === 0)), 0.55 * k, 3, { cap: 0 }) })), kit.matter("#4c1430", { soft: 0.4 }));
  kit.add("Capilar", threads(Array.from({ length: 12 }, (_, g): Thread => { const lane = net.pipe(g * 2 - 12); return { at: (x) => { const [y, z] = lane(x / k); return [y * k, settle(x / k, y, z) - 10 * (1 - hem(x / k, y)) * k]; }, r: 4.2 * k, xs: grid(-0.62, 0.62, 64), sides: 6 }; })), kit.matter("#d4695d", { gloss: 0.2, soft: 0.6 }));
  // Fiapos de colágeno seguram um feixe no outro.
  kit.joined("Perimísio", strays(kit, 80, () => { const x = kit.between(-4, 6), y = kit.between(-3, 4); return Math.hypot(x, y) < 0.7 ? null : [x, y]; }, (x, y) => Math.max(ground(x, y), -0.06), { long: 0.4, thin: 0.0034, turn: 1.4, steps: 10 }), kit.matter("#d9a092", { soft: 0.5, rough: 0.7 }));
  // Por fora: a capa fina, a gordura e os vasos coronários. Esta parte é medida numa folha virada, com o corte em pé (x) e os vasos ao longo dele (y).
  coat.rotation.z = Math.PI / 6;
  const edge = -2.2, face = 0.9, fat = (x: number, y: number) => 0.62 * Math.exp(-(((x + 3.35) / 0.8) ** 2)) * (1 + 0.14 * Math.sin(y * 2.1 + x) + 0.1 * Math.sin(y * 4.7 - x * 3)) * smooth((edge + 0.02 - x) / 0.3), vessels = [[-2.98, 0.36], [-3.88, 0.44]].map(([x0, r], i) => ({ r, at: (y: number): P3 => { const x = x0 + 0.09 * Math.sin(y * 0.9 + i * 2); return [x, y, face + fat(x, y) * 0.75 + r * 0.32]; } }));
  const hill = (x: number, y: number) => Math.max(face + fat(x, y), ...vessels.map(({ r, at }) => { const [a, , z] = at(y), d = Math.abs(x - a) / (r * 2); return d < 1 ? face + (z + r - face) * Math.sqrt(1 - d * d) : 0; })) + 0.035, brim = (y: number) => edge + 0.07 * Math.sin(y * 2.6) + 0.04 * Math.sin(y * 6.1 + 1);
  kit.add("Gordura do coração", surface(34, 110, (u, v) => { const y = mix(9, -9, v), x = mix(-5.6, brim(y), u); return [x, y, face - 0.07 + fat(x, y) + 0.05 * smooth((x + 5.4) / 0.4) - 0.2 * u ** 14]; }), kit.matter("#efc65f", { pebble: [0.12, 0.9, 0.3], soft: 0.5, gloss: 0.25, tone: 0.08, grain: 3 }), coat);
  vessels.forEach(({ r, at }, i) => kit.add(i ? "Veia do coração" : "Artéria coronária", tube(Array.from({ length: 61 }, (_, n) => at(mix(-11, 11, n / 60))), r, 16, { cap: 0 }), kit.matter(i ? "#5a4488" : "#d33f37", { gloss: 0.45, soft: 0.45, rough: 0.34 }), coat));
  const film: Look = { alpha: 0.26, soft: 1, gloss: 0.7, rough: 0.2, both: true, tone: 0.05 };
  kit.add("Epicárdio", surface(44, 90, (u, v) => { const y = mix(10, -10, v), x = mix(-13, brim(y), 1 - (1 - u) ** 1.8); return [x, y, hill(x, y)]; }), kit.matter("#f6d6cc", film), coat).renderOrder = 4;
  kit.add("Epicárdio", tube(Array.from({ length: 150 }, (_, n): P3 => { const y = mix(-10, 10, n / 149), x = brim(y); return [x, y, hill(x, y)]; }), 0.022, 6), kit.matter("#ffe6dc", { soft: 0.7, gloss: 0.3 }), coat);
  // Antes de abrir, a mesma superfície cobre tudo.
  const whole = layer(8), shut = kit.add("Músculo do coração", relief(paces(-15, 15, 48, 0.5), paces(-15, 15, 120, 0.6), (x, y) => whole(x, y)), meat(1.1), lid);
  shut.rotation.z = Math.PI / 2;
  shut.position.z = face;
  kit.add("Epicárdio", surface(20, 40, (u, v) => { const y = mix(10, -10, v), x = mix(edge - 0.1, 15, u); return [x, y, hill(x, y)]; }), kit.matter("#f6d6cc", film), lid).renderOrder = 4;
  opening(kit, lid, 15, edge);
  // Ramos da artéria descem para o músculo; um deles corre no vão entre dois feixes e passa ao lado da chegada.
  const c = Math.cos(Math.PI / 6), s = Math.sin(Math.PI / 6), out = ([x, y, z]: P3): P3 => [x * c - y * s, x * s + y * c, z];
  const cover = (x: number, y: number) => { const a = x * c + y * s, b = y * c - x * s; return a < edge ? face + fat(a, b) : ground(x, y); };
  /** Deita um caminho na superfície, sem degraus bruscos: `up` é a altura do meio do tubo. */
  const hug = (from: P3, spots: P2[], count: number, up: (q: number) => number) => {
    const path = curve([from, ...spots.map(([x, y]): P3 => [x, y, 0])], count), n = path.length;
    let z = path.map(([x, y], i) => (i < 2 ? from[2] : cover(x, y) + up(i / (n - 1))));
    z = z.map((_, i) => Math.max(...z.slice(Math.max(0, i - 1), i + 2)));
    for (let r = 0; r < 3; r++) z = z.map((v, i) => (i && i < n - 1 ? (z[i - 1] + v + z[i + 1]) / 3 : v));
    return path.map(([x, y], i): P3 => [x, y, z[i]]);
  };
  const flat = (p: P3): P2 => [p[0], p[1]], lane = (x: number): P2 => { const [a, b] = [floor.net.axis(0, x / S)[0], floor.net.axis(1, x / S)[0]]; return [x, ((a + b) / 2) * S]; };
  const twigs = [-3.6, -1.6, 3.1, 5.0].map((y0) => { const from = vessels[0].at(y0), [x, y] = from; return hug(out(from), [[0.5, 0.18], [1.0, 0.5], [1.45, 0.62], [2.0, 1.05]].map(([a, b]) => flat(out([x + a, y + b, 0]))), 40, (q) => 0.05 - 0.22 * smooth((q - 0.7) / 0.3)); });
  const long = hug(out(vessels[0].at(0.7)), [flat(out([-2.4, 0.95, 0])), [-1.75, -0.1], [-1.2, 0.12], ...[-0.7, 0, 0.7, 1.6, 2.8, 4.4, 6.5, 9].map(lane)], 150, () => 0.026);
  kit.joined("Artéria coronária", [...twigs.map((path) => ({ g: tube(path, (q: number) => 0.11 * (1 - 0.7 * q), 9) })), { g: tube(long, (q: number) => 0.03 + 0.085 * (1 - q) ** 3, 9) }], kit.matter("#d33f37", { gloss: 0.4, soft: 0.45, rough: 0.36 }));
  // A parede aperta de leve a cada batida.
  kit.ticks.push((t) => { const b = Math.max(0, Math.sin(t * 7.2)) ** 3; kit.root.scale.set(1, 1 - 0.006 * b, 1 + 0.008 * b); });
  const [fx, fy] = out([-3.43, 0.4, 0]), [ex, ey] = out([-2.32, 0.9, 0]), [ax, ay, az] = out(vessels[0].at(1.9)), [vx, vy, vz] = out(vessels[1].at(0.9));
  kit.mark("Cardiomiócito", 0.03, 0, LIFT * k);
  kit.mark("Músculo do coração", 0.25, -1.35, ground(0.25, -1.35));
  kit.mark("Artéria coronária", ax, ay, az + 0.36);
  kit.mark("Veia do coração", vx, vy, vz + 0.44);
  kit.mark("Gordura do coração", fx, fy, face + fat(-3.43, 0.4));
  kit.mark("Epicárdio", ex, ey, hill(-2.32, 0.9));
  return kit;
}

/** Célula: cardiomiócitos ramificados, emendados ponta com ponta, que batem juntos. Unidade: 10 µm. */
export function cardiomiocito() {
  const kit = new Kit(157), rnd = kit.rnd, k = 0.1, net = web(), all = new T.Group(), lid = new T.Group();
  kit.unit = 1e-5;
  kit.haze = 21;
  kit.back = "#3a1315";
  kit.root.add(all);
  all.add(lid);
  const red = "#bf4f45", flesh: Look = { grain: 6, tone: 0.1, bump: 0.16, rough: 0.46, soft: 0.5, gloss: 0.12, bands: [0.22, 0.156, 0.46], lines: ["x", 0.13, 0.18] }, mid = (x: number) => net.axis(0, x);
  // A célula da chegada tem a frente aberta, para mostrar o núcleo no centro e as mitocôndrias entre as miofibrilas.
  const hole = { x: 14, long: 31, wide: 7.7 }, rim = (t: number, big = 0): P2 => { const a = t * TAU, c = Math.cos(a), s = Math.sin(a), x = hole.x + (hole.long + big * 1.8) * Math.sign(c) * Math.abs(c) ** 0.42; return [x, mid(x)[0] + (hole.wide + big) * Math.sign(s) * Math.abs(s) ** 0.42]; };
  const inside = (x: number, y: number) => Math.abs(x - hole.x) < hole.long + 2.6 && Math.abs(y - mid(x)[0]) < hole.wide + 1.25;
  const dyed = (g: T.BufferGeometry) => { const p = g.attributes.position, col = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const [z, c] = net.skin(p.getX(i), p.getY(i)); p.setZ(i, z + 0.03); col.set([c.r, c.g, c.b], i * 3); } g.setAttribute("color", new T.BufferAttribute(col, 3)); g.computeVertexNormals(); return g.scale(k, k, k); };
  kit.add("Cardiomiócito", relief(paces(-275, 275, 210, 0.4), paces(-165, 165, 230, 0.48), net.skin, k, inside), kit.matter(red, flesh), all);
  kit.add("Cardiomiócito", dyed(surface(110, 8, (u, v) => [...rim(u, mix(0, 2.7, v)), 0])), kit.matter(red, flesh), all);
  kit.add("Cardiomiócito", dyed(surface(72, 12, (u, v) => { const [x, y] = rim(u), q = mix(0.001, 1, v), a = hole.x + (x - hole.x) * q; return [a, mid(a)[0] + (y - mid(x)[0]) * q, 0]; })), kit.matter(red, flesh), lid);
  opening(kit, lid, 4.7, -1.9);
  const lip = Array.from({ length: 110 }, (_, i): P3 => { const [x, y] = rim(i / 110); return [x * k, y * k, net.top(x, y) * k]; });
  kit.joined("Cardiomiócito", [{ g: surface(110, 3, (u, v) => { const [x, y] = rim(u); return [x * k, y * k, mix(net.top(x, y), -3.2, v) * k]; }), c: "#c9776c" }, { g: tube(lip, 0.034, 6, { closed: true }), c: "#ffd2c6" }], kit.matter("#ffffff", { soft: 0.5, both: true, grain: 6 }), all);
  // Dentro dela: miofibrilas de ponta a ponta, que se afastam para dar lugar ao núcleo.
  const core = { x: 17, z: -1.3 }, push = (x: number) => Math.exp(-(((x - core.x) / 10.4) ** 6));
  const weave = (y: number, z: number) => (x: number): P2 => { const [ay, az] = mid(x), d = 4.4 * push(x), s = y < -0.01 ? -1 : 1; return [(ay + y * (1 - d / 8.6) + s * d) * k, (z + az - LIFT + CELL - 0.2 * d * (1 - Math.abs(y) / 9)) * k]; };
  const cord: Look = { grain: 9, tone: 0.12, bump: 0.12, rough: 0.46, soft: 0.45, bands: [0.22, 0.156, 0.55], dots: [0.0125, 0.3] }, rods: Thread[] = [], steps: { g: T.BufferGeometry; c: T.Color }[] = [], ends: P3[] = [], pills: Item[] = [], step = 1.28, r = 0.61;
  // As da beirada ficariam para fora da casca da célula, que ali já desce.
  for (let j = 0; j < 2; j++) for (let i = -6; i <= 6; i++) if (Math.abs(i + j * 0.5) * step < 7.3) rods.push({ at: weave((i + j * 0.5) * step, -0.22 - j * 1.11), r: (x) => r * k * (1 - 0.3 * push(x / k)), xs: grid(-1.95, 4.75, 32), sides: 9, arc: [-2.2, 2.2], c: i || j ? vary("#ffffff", 0.2, rnd) : undefined });
  for (let l = 1; l < 7; l++) for (let i = -6; i <= 6; i++) {
    const y = (i + (l % 2) * 0.5) * step, z = -0.22 + l * 1.11;
    if (Math.hypot(y, z - LIFT + CELL) > CELL - r - 0.7) continue;
    const x = -5.2 - 8.6 * (l / 6) ** 0.8 + (rnd() - 0.5) * 1.6;
    steps.push({ g: strand(circle(r * k, 7, [y * k, z * k]), -2, x * k, { dome: 0.3, steps: 1 }), c: vary("#ffffff", 0.2, rnd) });
    ends.push([x, y, z]);
  }
  kit.add("Miofibrila", threads(rods), kit.matter("#bd574c", cord), all);
  kit.joined("Miofibrila", steps, kit.matter("#bd574c", cord), all);
  // Mitocôndrias em fila em cada vão: o coração nunca descansa.
  for (let i = -6; i < 6; i++) for (let x = -4.6 + rnd() * 2; x < 44; x += 2.5 + rnd() * 0.5) {
    const y = (i + 0.5) * step;
    if (Math.hypot(x, y) < 2.6 || (Math.abs(x - core.x) < 8.4 && Math.abs(y) < 2.4)) continue;
    const [a, b] = weave(y, 0.34)(x);
    pills.push({ p: [x * k, a, b], s: [0.1 + rnd() * 0.03, 0.042, 0.04], c: vary("#ffffff", 0.2, rnd) });
  }
  for (const s of [-1, 1]) for (let i = 0; i < 13; i++) { const q = rnd(); pills.push({ p: [(core.x + s * (7.4 + q * 3.4)) * k, mid(core.x)[0] * k + (rnd() - 0.5) * 0.36 * (1.1 - q), 0.02 + rnd() * 0.05], x: [1, (rnd() - 0.5) * 0.7, 0], s: [0.085, 0.04, 0.04], c: vary("#ffffff", 0.2, rnd) }); }
  for (const [x, y, z] of ends) pills.push({ p: [(x - 0.6 - rnd()) * k, (y + step / 2) * k, (z + 0.4) * k], s: [0.1, 0.04, 0.04], c: vary("#ffffff", 0.2, rnd) });
  kit.many("Mitocôndria", blob([1, 1, 1], 0.05, 2, 12, 8), kit.matter("#ef9f45", { soft: 0.6, grain: 9 }), pills, all);
  const heart = kit.matter("#6a4aa6", { grain: 5, tone: 0.3, bump: 0.3, soft: 0.6 });
  kit.add("Núcleo da célula", blob([0.7, 0.33, 0.32], 0.02, 4, 30, 20), heart, all).position.set(core.x * k, mid(core.x)[0] * k, core.z * k);
  // Nas células fechadas o núcleo não aparece por fora: ele fica bem no meio, no fundo da célula. Núcleo na beirada é do músculo do esqueleto.
  const cores = net.cores(170, 100);
  // Discos intercalares: a emenda em degraus entre uma célula e a outra.
  kit.joined("Disco intercalar", net.seams(200, 110).map((path) => ({ g: tube(scaled(path, k), 0.055, 8) })), kit.matter("#4a1230", { soft: 0.45, gloss: 0.25 }), all);
  // Quase toda célula tem um capilar ao lado.
  const glass = () => kit.matter("#f0a49a", { alpha: 0.36, soft: 1, both: true, gloss: 0.4 }), blood = () => kit.matter("#cb2530", { soft: 0.5, gloss: 0.35 });
  const lanes = [0, -2, 2, -4, 4].map((g) => { const at = net.pipe(g); return Array.from({ length: 101 }, (_, i): P3 => { const x = mix(-250, 250, i / 100), [y, z] = at(x); return [x * k, y * k, z * k]; }); });
  lanes.forEach((lane, i) => kit.stream("Hemácia", redCell(0.36, 24, 9), blood(), lane, 24, 0.012 + (i % 3) * 0.002, { spread: 0.03, loose: 0.12, parent: all }));
  // Um capilar liga o outro, passando por cima das células.
  const [ya, za] = net.pipe(-2)(12), [yb, zb] = net.pipe(-4)(74), tie = curve(Array.from({ length: 13 }, (_, i): P3 => { const q = i / 12, x = mix(12, 74, q), y = mix(ya, yb, q); return [x * k, y * k, (i && i < 12 ? Math.max(net.top(x, y), 1) + 3.4 : i ? zb : za) * k]; }), 50);
  kit.stream("Hemácia", redCell(0.33, 24, 9), blood(), tie, 7, 0.04, { spread: 0.02, loose: 0.12, parent: all });
  kit.joined("Capilar", [...lanes.map((lane) => ({ g: tube(lane, 0.42, 20, { cap: 0 }) })), { g: tube(tie, 0.38, 20, { cap: 0 }) }], glass(), all).renderOrder = 3;
  // Fiapos de colágeno em volta das células.
  kit.joined("Endomísio", strays(kit, 70, () => { const x = kit.between(-15, 17), y = kit.between(-9, 9); return inside(x / k, y / k) ? null : [x, y]; }, (x, y) => Math.max(net.top(x / k, y / k), -3) * k, { long: 2.2, thin: 0.012, turn: 1.1, steps: 12 }), kit.matter("#e3b9ab", { soft: 0.5, grain: 5 }), all);
  // A batida: todas encurtam juntas, porque o sinal passa pelas emendas.
  kit.ticks.push((t) => { const s = squeeze(t * 4.6); all.scale.set(1 - 0.05 * s, 1 + 0.02 * s, 1 + 0.02 * s); });
  const seam = [58, mid(58)[0] + 3.5], other = cores.reduce((a, b) => (Math.hypot(b[0] - 40, b[1] - 28) < Math.hypot(a[0] - 40, a[1] - 28) ? b : a)), [cy, cz] = net.pipe(0)(38);
  kit.pin("Cardiomiócito", all, other[0] * k - 1.6, other[1] * k, net.top(other[0] - 16, other[1]) * k);
  kit.pin("Disco intercalar", all, seam[0] * k, seam[1] * k, net.top(seam[0], seam[1]) * k + 0.05);
  kit.pin("Núcleo da célula", all, core.x * k, mid(core.x)[0] * k, 0.17);
  kit.pin("Mitocôndria", all, pills[8].p[0], pills[8].p[1], pills[8].p[2] + 0.04);
  kit.pin("Capilar", all, 3.8, cy * k, cz * k + 0.42);
  return kit;
}

/** Tecido: músculo liso em camadas cruzadas. Unidade: 1 mm. */
export function liso(tone = "#c06a62") {
  const kit = new Kit(163), rnd = kit.rnd;
  kit.unit = 1e-3;
  kit.haze = 10;
  kit.back = "#1a0e10";
  const W = 9, bundle: { g: T.BufferGeometry; c: T.Color }[] = [], lidB: typeof bundle = [], sheet: { g: T.BufferGeometry }[] = [], step = 0.62;
  const seeds = honeycomb(W, 7, step, 0.35, rnd).map(([y, z]) => [y, z - 2.6] as P2).filter(([, z]) => z < 0.62), shapes = packed(seeds, step * 0.75, { n: 16, gap: 0.035, soft: 2 });
  shapes.forEach((o, i) => {
    const [y, z] = o.at, deep = z < -1.6, c = vary("#ffffff", 0.24, rnd);
    if (!deep) { bundle.push({ g: strand(o, -11, kit.between(-0.1, 0) - (Math.hypot(y, z) < 0.5 ? 0.02 : 0), { dome: 0.06, steps: 9, sway: 0.09, seed: i }), c }); lidB.push({ g: strand(o, -0.1, 12, { dome: 0, steps: 8, sway: 0.09, seed: i }), c }); }
    if (!deep && Math.hypot(y, z) < 3) sheet.push({ g: tube(o.r.map((r, k): P3 => { const a = (k / o.r.length) * Math.PI * 2; return [-0.02, y + Math.cos(a) * (r + 0.012), z + Math.sin(a) * (r + 0.012)]; }), 0.012, 5, { closed: true }) });
  });
  const m = { grain: 7, tone: 0.12, bump: 0.3, rough: 0.4, soft: 0.5, gloss: 0.25, lines: ["x", 0.03, 0.26] as ["x", number, number], dots: [0.0075, 0.4] as [number, number] };
  kit.joined("Feixe de músculo liso", bundle, kit.matter(tone, m));
  const lid = new T.Group();
  kit.root.add(lid);
  kit.joined("Feixe de músculo liso", lidB, kit.matter(tone, { ...m, both: true }), lid);
  // Camada de baixo com as fibras cruzadas.
  kit.joined("Feixe de músculo liso", Array.from({ length: 26 }, (_, i) => ({ g: slab((u, v, w) => [Math.min(0, i * 0.4 - 9.8 + u * 0.36), mix(-W, W, v), mix(-8, -1.9 + 0.1 * Math.sin(v * 9 + i) + 0.09 * Math.sin(u * Math.PI), w)], 5, 30, 1), c: vary("#e9cfca", 0.16, rnd) })).filter((_, i) => i < 25), kit.matter(tone, { grain: 7, tone: 0.12, bump: 0.3, rough: 0.4, soft: 0.5, gloss: 0.25, lines: ["y", 0.03, 0.26] }));
  kit.joined("Colágeno entre os feixes", sheet, kit.matter("#f3d8cc", { soft: 0.6 }));
  const fibre: { g: T.BufferGeometry; c: T.Color }[] = [], cells = honeycomb(0.32, 0.26, 0.0078, 0.4, rnd), mid = cells.reduce((a, b) => (Math.hypot(...b) < Math.hypot(...a) ? b : a));
  mid[0] = 0;
  mid[1] = 0;
  packed(cells, 0.005, { n: 7, gap: 0.0004, soft: 1 }).forEach((o) => fibre.push({ g: strand(o, -0.3, Math.hypot(...o.at) < 0.002 ? 0 : kit.between(-0.02, 0.006), { dome: 0.5 }), c: vary("#ffffff", 0.32, rnd) }));
  kit.joined("Célula de músculo liso", fibre, kit.matter("#cd756c", { soft: 0.5, grain: 90, tone: 0.1, rough: 0.42 }));
  opening(kit, lid, 12);
  for (const [y, z, c] of [[0.36, 0.3, "#d43a34"], [0.5, 0.22, "#5d3a78"]] as [number, number, string][]) { const { wall, blood } = cutTube(curve([[-11, y, z], [-3, y + 0.05, z], [0.18, y, z]], 20), 0.055, 12); kit.joined("Vaso", [{ g: wall }, { g: blood, c: "#6d1a22" }], kit.matter(c, { gloss: 0.5, soft: 0.4 })); }
  kit.mark("Célula de músculo liso", 0, 0.03, 0.02);
  kit.mark("Feixe de músculo liso", 0, -0.75, 0);
  kit.mark("Vaso", 0.2, 0.36, 0.33);
  return kit;
}

/** Célula: fusos de músculo liso, que apertam torcendo. Unidade: 10 µm. */
export function celulaLisa() {
  const kit = new Kit(167), rnd = kit.rnd;
  kit.unit = 1e-5;
  kit.haze = 17;
  kit.back = "#6b3835";
  const L = 6.4, spindle = (r: number, seg: number, n: number) => tube(Array.from({ length: n }, (_, k): P3 => [mix(-L, L, k / (n - 1)), 0.05 * Math.sin(k * 0.8), 0]), (k) => r * Math.sin(Math.PI * Math.min(0.985, Math.max(0.015, k))) ** 0.75, seg), coat = kit.matter("#d27b72", { grain: 2.4, tone: 0.08, bump: 0.2, rough: 0.36, soft: 0.6, gloss: 0.35, lines: ["x", 0.16, 0.2] });
  const own = new T.Group();
  kit.root.add(own);
  own.position.set(0, 0, -0.42);
  // A célula da frente é transparente: dá para ver a rede que puxa e o núcleo no meio.
  const skin = kit.add("Célula de músculo liso", spindle(0.46, 26, 70), kit.matter("#e39a90", { alpha: 0.42, soft: 1, gloss: 0.5, rough: 0.28, grain: 2.4 }), own);
  skin.renderOrder = 3;
  kit.add("Núcleo da célula", blob([0.95, 0.2, 0.2], 0.05, 2), kit.matter("#6a4aa6", { grain: 5, tone: 0.3, bump: 0.3, soft: 0.6 }), own).position.set(-1.7, 0, 0);
  const bodies: Item[] = [], ropes: { g: T.BufferGeometry; c: string }[] = [], rad = (x: number) => 0.44 * Math.sin(Math.PI * (x + L) / (2 * L)) ** 0.75;
  for (let x = -5.6; x < 5.7; x += 0.55) for (let k = 0; k < 7; k++) {
    const a = k * 0.9 + x * 0.9, r = rad(x), b = a + 1.1, r2 = rad(x + 1.05);
    bodies.push({ p: [x, Math.cos(a) * r, Math.sin(a) * r], s: [0.075, 0.038, 0.038] });
    if (x < 4.6) ropes.push({ g: tube([[x, Math.cos(a) * r * 0.98, Math.sin(a) * r * 0.98], [x + 0.52, Math.cos((a + b) / 2) * r * 0.7, Math.sin((a + b) / 2) * r * 0.7], [x + 1.05, Math.cos(b) * r2 * 0.98, Math.sin(b) * r2 * 0.98]], 0.014, 5), c: k % 3 ? "#ef9a4b" : "#8f63c9" });
  }
  kit.many("Corpo denso", new T.SphereGeometry(1, 10, 8), kit.matter("#59306a", { soft: 0.5 }), bodies, own);
  kit.joined("Actina e miosina", ropes, kit.matter("#ffffff", { soft: 0.6 }), own);
  const pack: Item[] = [];
  for (const [y, z] of honeycomb(8, 7, 0.86, 0.12, rnd)) for (let k = -2; k <= 1; k++) { const x = k * 8.6 + ((Math.round(y / 0.43) % 3) * 2.9) + rnd(), zz = z - 2.4; if (Math.hypot(y, zz + 0.42) < 0.8 || (zz > 0.1 && Math.abs(y) < 1.6) || zz > 1.6) continue; pack.push({ p: [x, y, zz], c: vary("#ffffff", 0.22, rnd) }); }
  // As de trás levam menos lados: só se vê o dorso delas.
  const rest = kit.many("Célula de músculo liso", spindle(0.47, 7, 11), coat, pack);
  // O aperto: a célula encurta e engorda.
  kit.ticks.push((t) => { const s = squeeze(t * 0.8); own.scale.set(1 - 0.22 * s, 1 + 0.13 * s, 1 + 0.13 * s); own.rotation.x = s * 0.5; rest.scale.set(1 - 0.03 * s, 1, 1); });
  kit.joined("Junção comunicante", [[-0.9, 0.55], [1.6, 0.6], [2.9, -0.55]].map(([x, y]) => ({ g: blob([0.22, 0.09, 0.16], 0.05, 3, 12, 8).translate(x, y, -0.6) })), kit.matter("#f2d36b", { soft: 0.6 }));
  kit.pin("Célula de músculo liso", own, 3.6, 0, 0);
  kit.pin("Núcleo da célula", own, -1.7, 0.1, -0.25);
  kit.pin("Corpo denso", own, bodies[73].p[0], bodies[73].p[1], bodies[73].p[2] - 0.42);
  kit.pin("Actina e miosina", own, 0.05, 0.05, 0);
  return kit;
}

/** Dentro: fios finos presos nos corpos densos e fios grossos no meio deles. Unidade: 100 nm. */
export function fiosLisos() {
  const kit = new Kit(173), rnd = kit.rnd, P = 21, reach = 8.2, thick = 12.6;
  kit.unit = 1e-7;
  kit.haze = 40;
  kit.back = "#4a2a38";
  const actin = kit.matter("#ef9a4b", { soft: 0.6, grain: 1.2, tone: 0.06 }), myosin = kit.matter("#8f63c9", { soft: 0.6, grain: 1.2, tone: 0.1 }), dense = kit.matter("#5b2f74", { soft: 0.45, grain: 1.6, tone: 0.2, bump: 0.35 });
  const moving: { g: T.Group; way: P3 }[] = [];
  let grip: T.Group | undefined, middle: T.Group | undefined;
  // Duas famílias de cordões que se cruzam: quando encurtam, a célula aperta e torce.
  for (const s of [1, -1]) {
    const a = 0.2 * s, way: P3 = [Math.cos(a), Math.sin(a), 0], side: P3 = [-Math.sin(a), Math.cos(a), 0], rows: { y: number; z: number; shift: number }[] = [];
    if (s > 0) rows.push({ y: 0, z: 0, shift: 0 });
    for (const [y, z] of honeycomb(24, 15, 4.5, 0.3, rnd)) {
      const zz = z - 11.5 - (s > 0 ? 0 : 1.9), y0 = y + (s > 0 ? 0 : 1.6);
      // Nada na frente do cordão da chegada.
      if (Math.hypot(y0, zz) < 3 || (zz > -2.4 && Math.abs(y0) < 6.5)) continue;
      rows.push({ y: y0, z: zz, shift: rnd() * P });
    }
    const at = (r: (typeof rows)[number], x: number, u = 0, v = 0): P3 => [way[0] * x + side[0] * (r.y + u), way[1] * x + side[1] * (r.y + u), r.z + v];
    for (let u = -2; u <= 1; u++) {
      const ends = new T.Group(), core = new T.Group(), thin: { g: T.BufferGeometry; c: T.Color }[] = [], bold: { g: T.BufferGeometry; c: T.Color }[] = [], knots: Item[] = [];
      kit.root.add(ends, core);
      moving.push({ g: ends, way: [way[0] * (u + 0.5) * P, way[1] * (u + 0.5) * P, 0] }, { g: core, way: [way[0] * u * P, way[1] * u * P, 0] });
      for (const r of rows) {
        const c = u * P + r.shift, near = Math.hypot(r.y, r.z) < 5, n = near ? 13 : 4, dusk = new T.Color("#ffffff").multiplyScalar(near ? 1.12 : mix(0.82, 0.42, Math.min(1, -r.z / 22)));
        // No fundo os fios passam da beirada da tela; na frente param antes, para não tapar a chegada.
        const stop = r.z < -4.5 ? 34 : 14;
        if (c - P / 2 > stop - 2 || c + P < -46) continue;
        const x0 = c + P / 2;
        if (x0 < stop - 1) knots.push({ p: at(r, x0), x: way, s: [1.5, 0.52, 0.5], c: vary("#ffffff", 0.2, rnd) });
        for (let i = 0; i < n; i++) {
          const b = (i / n) * 6.283 + 0.3 * rnd(), q = 0.72 + 0.28 * (i % 2), w: P2 = [Math.cos(b) * q, Math.sin(b) * q];
          for (const d of [-1, 1]) { const far = x0 + d * (reach + 0.9 * rnd()); if (Math.max(x0, far) < stop) thin.push({ g: tube([at(r, x0, w[0] * 0.3, w[1] * 0.3), at(r, x0 + d * 1.7, w[0], w[1]), at(r, far, w[0], w[1])], 0.052, near ? 7 : 4, { cap: 0 }), c: dusk }); }
        }
        if (c + thick / 2 < stop) for (let i = 0; i < (near ? 4 : 2); i++) {
          const b = (i / (near ? 4 : 2)) * 6.283 + 0.4, w: P2 = [Math.cos(b) * 0.36, Math.sin(b) * 0.36], long = [at(r, c - thick / 2, ...w), at(r, c, ...w), at(r, c + thick / 2, ...w)];
          bold.push({ g: tube(long, (k) => 0.1 * Math.min(1, 0.3 + 12 * Math.min(k, 1 - k)), near ? 9 : 5), c: dusk });
          if (near) for (let h = 0; h < 34; h++) { const x = c - thick / 2 + 0.4 + (h * (thick - 0.8)) / 33, e = h * 2.1; bold.push({ g: tube([at(r, x, ...w), at(r, x + 0.12, w[0] + Math.cos(e) * 0.24, w[1] + Math.sin(e) * 0.24)], 0.05, 5), c: dusk }); }
        }
      }
      if (thin.length) kit.joined("Actina · filamento fino", thin, actin, ends);
      if (knots.length) kit.many("Corpo denso", blob([1, 1, 1], 0.1, 4, 10, 6), dense, knots, ends);
      if (bold.length) kit.joined("Miosina · filamento grosso", bold, myosin, core);
      if (s > 0 && u === 0) middle = core;
      if (s > 0 && u === -1) grip = ends;
    }
  }
  // Mais fundo, o resto da célula.
  kit.add("Citoplasma", surface(1, 1, (u, v) => [mix(-130, 70, u), mix(-90, 70, v), -29]), kit.matter("#8a4f63", { both: true, soft: 0.4, grain: 0.4, tone: 0.3, bump: 0.5, pebble: [2.4, 0.8, 0.4] }));
  // Fios intermediários: amarram um corpo denso no outro e passam a força para a célula toda.
  kit.joined("Filamento intermediário", Array.from({ length: 60 }, () => { const y = kit.between(-24, 24), z = -3 - rnd() * 20, x = kit.between(-34, 6), l = 5 + rnd() * 7, a = (rnd() - 0.5) * 2.6; return { g: tube(curve([[x - Math.cos(a) * l, y - Math.sin(a) * l, z + (rnd() - 0.5) * 3], [x, y, z], [x + Math.cos(a) * l * 0.5, y + Math.sin(a) * l * 0.7, z + (rnd() - 0.5) * 3]], 12), 0.045, 4) }; }), kit.matter("#d8c7a4", { soft: 0.6 }));
  // A membrana foi puxada para trás. As covinhas dela são por onde entra cálcio.
  const pits = honeycomb(15, 30, 2.1, 0.5, rnd).map(([x, y]) => [x - 27, y] as P2).filter(([x]) => x < -14.5), roof = (x: number, y: number) => 6.4 + 0.35 * Math.sin(x * 0.21 + y * 0.13) + 0.25 * Math.sin(y * 0.37), edge = (y: number) => -12.6 + 0.8 * Math.sin(y * 0.5) + 0.35 * Math.sin(y * 1.7);
  const skin = (lift: number) => surface(80, 124, (u, v) => { const y = mix(-34, 34, v), x = mix(edge(y), -46, u); let z = roof(x, y) + lift; for (const [px, py] of pits) { const d = Math.hypot(x - px, y - py); if (d < 0.62) z -= 1.05 * smooth(1 - d / 0.62); } return [x, y, z]; });
  kit.add("Membrana da célula", skin(0), kit.matter("#e8a79a", { both: true, soft: 0.7, gloss: 0.4, grain: 1.5, tone: 0.06, bump: 0.1 }));
  kit.joined("Membrana da célula", [{ g: tube(Array.from({ length: 160 }, (_, i): P3 => { const y = mix(-34, 34, i / 159); return [edge(y), y, roof(edge(y), y)]; }), 0.09, 6) }], kit.matter("#8c2f3f", { soft: 0.4 }));
  // Cavéolas na borda, vistas de lado, e a reserva de cálcio logo abaixo.
  const flasks: Item[] = Array.from({ length: 13 }, (_, i) => { const y = -20 + i * 3.4 + (rnd() - 0.5) * 1.2; return { p: [edge(y) - 0.1, y, roof(edge(y), y) - 0.62] as P3, s: 0.42 }; });
  kit.many("Cavéola", new T.SphereGeometry(1, 18, 14), kit.matter("#d97f74", { soft: 0.7, gloss: 0.4 }), flasks);
  kit.joined("Retículo sarcoplasmático", Array.from({ length: 9 }, (_, i) => { const y = -18 + i * 4.4; return { g: tube(curve([[-14, y, 4.3], [-17, y + 1.5, 4.7], [-21, y + 0.4, 4.2], [-26, y + 2, 4.6]], 18), 0.36, 8) }; }), kit.matter("#e9c46a", { soft: 0.7, gloss: 0.3 }));
  const ions = kit.many("Cálcio que entra", new T.SphereGeometry(0.085, 8, 6), kit.matter("#7df06d", { glow: 0.5, tone: 0 }), Array.from({ length: 150 }, () => ({ p: [0, 0, 0] as P3 }))), seat = Array.from({ length: ions.count }, () => [kit.between(-13, 3), kit.between(-13, 13), rnd(), 3 + rnd() * 9]), mat = new T.Matrix4();
  kit.ticks.push((t) => {
    // O cálcio entra primeiro; depois os fios deslizam e os corpos densos se aproximam.
    const s = squeeze(t * 0.8), k = -0.17 * s;
    for (const { g, way } of moving) g.position.set(way[0] * k, way[1] * k, 0);
    seat.forEach(([x, y, h, deep], i) => { const f = (t * 0.09 + h) % 1; ions.setMatrixAt(i, mat.makeTranslation(x + Math.sin(t + i) * 0.3, y + Math.cos(t * 0.8 + i) * 0.3, mix(6.2, -deep, f))); });
    ions.instanceMatrix.needsUpdate = true;
  });
  kit.pin("Miosina · filamento grosso", middle!, -2.4, -0.45, 0.35);
  kit.pin("Actina · filamento fino", grip!, -5.6, -1.1, 0.75);
  kit.pin("Corpo denso", grip!, -P / 2, -2.1, 0.55);
  kit.mark("Membrana da célula", -17, 4, 6.7);
  kit.mark("Cavéola", flasks[6].p[0] + 0.4, flasks[6].p[1], flasks[6].p[2]);
  kit.follow("Cálcio que entra", ions, -4, 5, 2);
  return kit;
}
