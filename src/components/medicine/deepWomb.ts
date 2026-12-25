import * as T from "three";
import { nuclei } from "./deepCells";
import { Kit, curve, honeycomb, mix, packed, slab, strand, tube, vary, type Item, type P2, type P3 } from "./deepKit";
import { band, layers, round, sheet, vessels, wool, type Depth } from "./deepSlice";
import { bench, type Part } from "./deepSolid";
import { beyond } from "./deepInside";
import { vesselLane } from "./deepOrgans";

/** Ovário em corte, com os folículos em várias fases. Uma unidade são 2 mm: a fatia inteira cabe na primeira parada. */
export function ovario() {
  const hill = (x: number, y: number) => 0.5 * Math.exp(-(((y + 2.9) / 1.3) ** 2) - (x / 1.5) ** 2) + 0.3 * Math.exp(-(((y - 3.1) / 1.5) ** 2) - (x / 1.9) ** 2), zero = hill(0, 0);
  const roof: Depth = (x, y) => 0.42 + 0.07 * Math.sin(y * 0.8 + x * 0.5) + hill(x, y) - zero - 0.1 * (y / 5) ** 2;
  const { kit, rnd, lid, cap, skin, layer, top, flat, ring, dots, done } = bench({ cap: 0.03, shell: "Superfície do ovário", skin: "#ecd3c9", flesh: "#dba79d", look: {}, down: 0.42, back: "#95655a", coat: { pebble: [0.02, 0.35, 0.16] } }, 701, roof);
  kit.unit = 2e-3;
  const floor: Depth = (x, y) => -1.55 + 0.16 * Math.sin(y * 1.1 + x * 0.4) - 0.5 * Math.exp(-(((y + 2.9) / 1.4) ** 2)) - 1.1 * Math.exp(-(((y - 3.1) / 1.5) ** 2));
  // Do outro lado o córtex se repete, menos onde os vasos entram.
  const far: Depth = (x, y) => -8.9 + 0.045 * y * y + 0.03 * x * x + 0.08 * Math.sin(y * 1.3 + x), gate = 0.9, door = (y: number) => 1 - Math.exp(-(((y - gate) / 1.05) ** 4)), rind: Depth = (x, y) => far(x, y) + (1.25 + 0.14 * Math.sin(y * 1.7 + 1)) * door(y);
  const stroma = { grain: 5, tone: 0.12, bump: 0.2, soft: 0.45, rough: 0.55, lines: ["y", 0.045, 0.16] as ["y", number, number] };
  layer("Córtex do ovário", floor, (x, y) => skin(x, y) - cap, "#e2b0a4", stroma);
  layer("Medula do ovário", rind, floor, "#cf857c", { grain: 3, tone: 0.12, bump: 0.18, soft: 0.45, rough: 0.55 });
  layer("Córtex do ovário", (x, y) => far(x, y) + cap * door(y), rind, "#e2b0a4", stroma);
  layer("Superfície do ovário", far, (x, y) => far(x, y) + cap * door(y), "#ecd3c9", { grain: 3, gloss: 0.4 });
  // Do lado por onde entram os vasos, o ovário se prende a uma dobra de tecido frouxo, com gordura. Ela segue para fora da tela.
  const edge: Depth = (x, y) => far(x, Math.max(-9, Math.min(9, y))) - 0.02;
  layers(kit, lid, 26, -13, 13, 120)("Tecido conjuntivo", () => -16, edge, "#e6bfa9", { grain: 2.4, tone: 0.14, bump: 0.3, soft: 0.5, rough: 0.55, lines: ["z", 0.09, 0.2] });
  const fat: Part[] = [];
  for (const [y, z, r] of [[-3.1, -11.4, 1.5], [4.6, -11.6, 1.45], [-6.9, -10.4, 1.7], [-1.6, -14.8, 1.4], [3.9, -15.4, 1.6], [-5.6, -14.6, 1.7], [-9.6, -13.8, 1.9], [-10.6, -10.2, 1.5], [-13.4, -13.2, 1.8], [7.8, -13.4, 1.7]] as P3[]) fat.push({ g: sheet(round([y, z], r * 0.93, 40, 0.07, y + z).map(([a, b]): P2 => [a, Math.max(-16, b)]), 0.012), c: vary("#ffffff", 0.1, rnd) });
  flat("Gordura", fat, "#f3cf79", { pebble: [0.05, 0.9, 0.34], soft: 0.7, grain: 2, tone: 0.1 });

  const theca: Part[] = [], nest: Part[] = [], clear: Part[] = [], eggs: Item[] = [], germ: Item[] = [], cores: Item[] = [], egg = 0.036;
  /** Folículo ainda fechado: o óvulo no meio, as células em volta e uma capa por fora. */
  const bud = (c: P2, r: number, seed: number) => {
    const yolk = Math.min(egg, r * 0.6);
    theca.push({ g: sheet(round(c, r * 1.24, 30, 0.03, seed), 0.004), c: vary("#ffffff", 0.1, rnd) });
    nest.push({ g: sheet(round(c, r, 30, 0.02, seed), 0.006), c: vary("#ffffff", 0.1, rnd) });
    clear.push({ g: sheet(round(c, yolk * 1.17, 26), 0.008) });
    eggs.push({ p: [0.004, ...c], s: [yolk * 0.32, yolk, yolk], c: vary("#ffffff", 0.06, rnd) });
    germ.push({ p: [yolk * 0.28, c[0] + yolk * (seed === 1 ? 0 : 0.2), c[1]], s: [yolk * 0.12, yolk * 0.26, yolk * 0.26] });
    for (let q = yolk * 1.3; q < r; q += 0.0062) { const n = Math.round((q * 6.283) / 0.0066); for (let k = 0; k < n; k++) { const a = (k / n) * 6.283 + q * 90; cores.push({ p: [0.0075, c[0] + Math.cos(a) * q, c[1] + Math.sin(a) * q], s: 0.0019 + rnd() * 0.0005 }); } }
  };
  bud([0, 0], 0.105, 1);
  ([[-0.78, 0.12, 0.052], [0.52, 0.14, 0.044], [-0.98, -0.28, 0.085], [0.24, -0.66, 0.064], [1.62, 0.12, 0.05], [-0.42, -1.02, 0.095], [1.1, 0.02, 0.036], [-1.4, 0.16, 0.04]] as [number, number, number][]).forEach(([y, z, r], i) => bud([y, z], r, i + 2));

  // Folículos primordiais: aos montes, logo abaixo da superfície, cada um com uma camada só de células.
  const rest: Item[] = [], coat: Item[] = [];
  for (let i = 0; i < 330; i++) { const y = kit.between(-4.8, 4.8), z = top(y) - 0.045 - 0.2 * rnd() ** 1.5; if (Math.hypot(y, z) < 0.16) continue; rest.push({ p: [0.006, y, z], s: [0.004, 0.0085, 0.0085] }); coat.push({ p: [0.003, y, z], s: [0.003, 0.0125, 0.0125] }); }
  for (let i = 0; i < 200; i++) { const y = kit.between(-4.8, 4.8); if (door(y) < 0.98) continue; const z = far(0, y) + cap + 0.05 + 0.2 * rnd() ** 1.5; rest.push({ p: [0.006, y, z], s: [0.004, 0.0085, 0.0085] }); coat.push({ p: [0.003, y, z], s: [0.003, 0.0125, 0.0125] }); }
  dots("Folículo primordial", coat, "#8f6fb8");
  dots("Folículo primordial", rest, "#f6dcc4");

  // Folículos com uma bolsa de líquido: as células ficam na parede, e o óvulo, num montinho.
  const water: Item[] = [], pool = (c: P2, r: number, seed: number, turn: number) => {
    theca.push(ring(c, r + 0.075, 0.09, 0.005, seed, 0.012, 60));
    nest.push({ g: sheet(round(c, r, 64, 0.012, seed), 0.007) });
    const inn = r - 0.055, m: P2 = [c[0] + Math.cos(turn) * (inn - 0.07), c[1] + Math.sin(turn) * (inn - 0.07)];
    water.push({ p: [0.004, ...c], s: [r * 0.12, inn, inn] });
    const x = r * 0.12 * 0.75;
    nest.push({ g: sheet(round(m, 0.125, 30, 0.06, seed), x) });
    clear.push({ g: sheet(round(m, egg * 1.17, 24), x + 0.004) });
    eggs.push({ p: [x + 0.004, ...m], s: [egg * 0.32, egg, egg] });
    germ.push({ p: [x + 0.004 + egg * 0.28, m[0] + 0.008, m[1]], s: [0.004, 0.0095, 0.0095] });
    return m;
  };
  const wide: P2 = [-2.72, -0.92], small: P2 = [0.86, -1.12], cumulus = pool(wide, 1.38, 3, -0.7);
  pool(small, 0.46, 8, 2.4);
  pool([-2.3, far(0, -2.3) + 0.75], 0.42, 5, 0.6);
  bud([3.1, far(0, 3.1) + 0.5], 0.09, 12); bud([2.5, far(0, 2.5) + 0.3], 0.055, 13); bud([-1.35, far(0, -1.35) + 0.36], 0.07, 14);
  flat("Células da teca", theca, "#d98d84", { grain: 12, lines: ["y", 0.012, 0.2] });
  flat("Células da granulosa", nest, "#a982c4", { pebble: [0.0075, 0.8, 0.35] });
  flat("Zona pelúcida", clear, "#f8eef0", { soft: 0.8, gloss: 0.4 });
  kit.many("Líquido do folículo", new T.SphereGeometry(1, 40, 28), kit.matter("#efd998", { soft: 0.9, gloss: 0.9, rough: 0.1, grain: 1.4, tone: 0.05, bump: 0.03 }), water);
  kit.crowd("Óvulo", (fine) => new T.SphereGeometry(1, fine ? 26 : 12, fine ? 18 : 8), kit.matter("#f5d2b2", { soft: 0.75, gloss: 0.3, grain: 60, tone: 0.06 }), eggs, 0.3);
  dots("Núcleo da célula", germ, "#7d5bb4");
  dots("Núcleo da célula", cores.filter((c) => Math.hypot(c.p[1], c.p[2]) < 0.5), "#5e3f96");

  // Corpo lúteo: o que sobra do folículo depois da ovulação, com a parede grossa, amarela e dobrada.
  // Ele cresce depois da ovulação, até perto de 1,5 cm: aqui tem 9 mm, bem maior que o folículo com líquido.
  const luteum: P2 = [3.85, -2.12], G = 2.2 / 1.38, fold = (a: number) => 1 + 0.03 * Math.sin(a * 5 + 1), rim: P2[] = [], core: P2[] = [];
  for (let i = 0; i < 180; i++) { const a = (i / 180) * 6.283, d: P2 = [Math.cos(a), Math.sin(a)], r = 2.2 * fold(a), q = G * (0.5 + 0.34 * Math.abs(Math.sin(a * 4.5 + 0.4)) ** 0.7 + 0.04 * Math.sin(a * 13)); rim.push([luteum[0] + d[0] * r, luteum[1] + d[1] * r]); core.push([luteum[0] + d[0] * q, luteum[1] + d[1] * q]); }
  flat("Tecido conjuntivo", [ring(luteum, 2.28, 0.1, 0.005, 1, 0.02, 60)], "#e9c3b0");
  flat("Corpo lúteo", [{ g: sheet(rim, 0.007) }], "#e6b64f", { pebble: [0.02, 0.85, 0.3], soft: 0.6 });
  flat("Tecido conjuntivo", [{ g: sheet(core, 0.009) }], "#eed2c4", { grain: 4, tone: 0.16 });
  const veins: Part[] = [];
  for (let i = 0; i < 70; i++) { const a = (i / 70) * 6.283 + rnd() * 0.08, k = (r: number, o = 0): P3 => [0.012, luteum[0] + Math.cos(a + o) * r, luteum[1] + Math.sin(a + o) * r]; veins.push({ g: tube(curve([k(2.18), k(1.95, 0.03), k(1.65, -0.02), k(1.38, 0.02)], 9), 0.008, 5) }); }
  kit.joined("Capilar", veins, kit.matter("#d8413c", { gloss: 0.4, soft: 0.5 }));
  // Cicatriz branca de um corpo lúteo antigo.
  const scar: P2 = [-0.75, -3.0];
  flat("Cicatriz do corpo lúteo", [{ g: sheet(round(scar, 0.46, 60, 0.2, 2), 0.006) }], "#f4ebe2", { grain: 4, tone: 0.12, lines: ["y", 0.05, 0.16] });

  // Medula: artérias enroladas e veias largas, que entram pelo lado de baixo.
  const coils: Part[] = [], wideVeins: Part[] = [];
  const spring = (path: P3[], r: number, wind: number, turns: number, thin = 0.4) => { const line = curve(path, 150); return { g: tube(line.map((p, k): P3 => { const f = k / 150, t = f * turns * 6.283, q = line[Math.min(150, k + 1)], o = line[Math.max(0, k - 1)], l = Math.hypot(q[1] - o[1], q[2] - o[2]) || 1; return [0.02 + wind * 0.6 * Math.cos(t), p[1] - ((q[2] - o[2]) / l) * wind * Math.sin(t), p[2] + ((q[1] - o[1]) / l) * wind * Math.sin(t)]; }), (f) => r * (1 - thin * f), 9), c: vary("#ffffff", 0.08, rnd) }; };
  for (const s of [-1, 1]) {
    // Entram juntas pelo lado de trás e se abrem em leque até o córtex.
    coils.push(spring([[0, gate + s * 0.16, -9.9], [0, gate + s * 0.25, -8.4], [0, gate + s * 0.6, -6.7], [0, gate + s * 1.3, -5]], 0.12, 0.13, 6, 0.25));
    wideVeins.push({ g: tube(curve([[0, gate + s * 0.55, -9.9], [0, gate + s * 0.62, -8.3], [0, gate + s * 1.05, -6.5], [0, gate + s * 1.9, -5]], 30), (f) => 0.2 * (1 - 0.3 * f), 13) });
  }
  for (let i = 0; i < 9; i++) {
    const y0 = -3.9 + i * 0.95 + 0.25 * Math.sin(i * 2.3), z1 = Math.min(floor(0, y0) - 0.15, Math.abs(y0 - luteum[0]) < 2.3 ? luteum[1] - Math.sqrt(2.36 ** 2 - (y0 - luteum[0]) ** 2) : 0), s = y0 > gate ? 1 : -1, z0 = Math.min(-4.6 - 0.2 * (i % 3), z1 - 0.5);
    if (Math.abs(y0 - scar[0]) < 0.75) continue;
    coils.push(spring([[0, mix(gate + s * 1.2, y0, 0.35), z0 - 0.5], [0, mix(gate + s * 1.2, y0, 0.85), mix(z0, z1, 0.45)], [0, y0, z1]], 0.07, 0.085, 5 + (i % 3)));
    if (i % 2) wideVeins.push({ g: tube(curve([[0, mix(gate + s * 1.6, y0, 0.4), z0 - 0.6], [0.02, y0 + 0.3, mix(z0, z1, 0.4)], [-0.06, y0 + 0.46, z1 - 0.1]], 24), (f) => 0.12 * (1 - 0.45 * f), 11) });
  }
  // Antes de entrar no ovário, os vasos vêm por dentro dessa dobra.
  for (const s of [-1, 1]) {
    coils.push(spring([[0, gate + s * 0.16, -9.7], [0, gate + s * 0.3 - 0.4, -13], [0, gate + s * 0.25 - 0.7, -16]], 0.13, 0.12, 5, 0));
    wideVeins.push({ g: tube(curve([[0, gate + s * 0.55, -9.7], [0, gate + s * 0.72 - 0.4, -13], [0, gate + s * 0.66 - 0.7, -16]], 24), 0.21, 13) });
  }
  kit.joined("Artéria", coils, kit.matter("#d8463d", { gloss: 0.4, soft: 0.45 }));
  kit.joined("Veia", wideVeins, kit.matter("#6b4788", { gloss: 0.4, soft: 0.45 }));

  kit.mark("Folículo em crescimento", 0.02, 0.02, 0.085);
  kit.mark("Óvulo", 0.03, 0, 0);
  kit.mark("Folículo com líquido", 0.02, wide[0] + 0.5, wide[1] + 1.3);
  kit.mark("Óvulo", 0.2, ...cumulus);
  kit.mark("Líquido do folículo", 0.2, wide[0] - 0.2, wide[1] + 0.1);
  kit.mark("Corpo lúteo", 0.02, luteum[0] - 0.9, luteum[1] - 1.55);
  kit.mark("Cicatriz do corpo lúteo", 0.02, scar[0], scar[1] + 0.1);
  kit.mark("Córtex do ovário", 0.01, 0.45, -0.32);
  kit.mark("Medula do ovário", 0.01, 0.35, -2.45);
  const seat = rest.reduce((a, b) => (Math.abs(b.p[1] - 0.24) + Math.abs(b.p[2] - 0.2) < Math.abs(a.p[1] - 0.24) + Math.abs(a.p[2] - 0.2) ? b : a));
  kit.mark("Folículo primordial", 0.02, seat.p[1], seat.p[2]);
  beyond(kit, -16, { span: 6.8, fall: 0.3, rise: 0.9, lid });
  kit.middle = [0, 0, -4.2];
  return done(0.9);
}

/** Folículo em crescimento, aberto no meio do óvulo. Unidade: 10 µm. */
export function foliculoOvario() {
  const kit = new Kit(719), rnd = kit.rnd, R = 6.5, zona = 7.55, wall = 13.1, outer = 16.6;
  kit.unit = 1e-5;
  kit.haze = 26;
  kit.back = "#8a5a52";
  kit.add("Córtex do ovário", slab((u, v, w) => [mix(-14, -0.05, u), mix(-46, 34, v), mix(-84, 34, w)], 1, 60, 80), kit.matter("#dfa99d", { grain: 1.2, tone: 0.18, bump: 0.35, soft: 0.5, lines: ["y", 0.5, 0.2] }));
  wool(kit, "Colágeno", 850, () => { const z = kit.between(-66, 32), p: P2 = [kit.between(-21, 21) + Math.min(0, z * 0.24), z]; return Math.hypot(...p) > outer + 0.4 ? p : null; }, { long: 1.7, thin: 0.12, color: "#f2cdbf", swirl: 6, x: 0.02 });

  // Óvulo: uma célula enorme, com o núcleo grande e redondo.
  kit.add("Óvulo", sheet(round([0, 0], R, 120, 0.004, 2), 0), kit.matter("#f0cfae", { both: true, grain: 1.1, tone: 0.16, bump: 0.25, soft: 0.6 }));
  const seeds: Item[] = [];
  for (let i = 0; i < 620; i++) { const a = rnd() * 6.283, r = Math.sqrt(kit.between(0.09, 0.93)) * R; seeds.push({ p: [0.03, Math.cos(a) * r, Math.sin(a) * r], x: [0, Math.cos(a * 7), Math.sin(a * 7)], s: [0.14 + rnd() * 0.05, 0.085, 0.085], c: vary("#ffffff", 0.18, rnd) }); }
  kit.crowd("Mitocôndria", (fine) => new T.SphereGeometry(1, fine ? 9 : 6, fine ? 7 : 4), kit.matter("#dc8f3c", { soft: 0.5, tone: 0.1 }), seeds);
  const loop = (r: number, x: number, w: number, n = 110) => tube(Array.from({ length: n + 1 }, (_, i): P3 => [x, Math.cos((i / n) * 6.2832) * r, Math.sin((i / n) * 6.2832) * r]), w, 6, { cap: 0 });
  kit.joined("Membrana da célula", [{ g: loop(R, 0.05, 0.05) }], kit.matter("#a8584f", { soft: 0.5 }));
  kit.add("Núcleo do óvulo", sheet(round([0, 0], 1.55, 60), 0.06), kit.matter("#a288cf", { both: true, grain: 3, tone: 0.18, bump: 0.2, soft: 0.6 }));
  kit.joined("Núcleo do óvulo", [{ g: loop(1.55, 0.08, 0.05, 60) }], kit.matter("#5b3b90", { soft: 0.5 }));
  const knots: Part[] = [];
  for (let i = 0; i < 26; i++) { const a = rnd() * 6.283, r = 0.25 + rnd() * 1.05, y = Math.cos(a) * r, z = Math.sin(a) * r, t = rnd() * 6.283; knots.push({ g: tube(curve([[0.08, y, z], [0.11, y + 0.13 * Math.cos(t), z + 0.13 * Math.sin(t)], [0.08, y + 0.24 * Math.cos(t + 0.9), z + 0.24 * Math.sin(t + 0.9)]], 8), 0.035, 5) }); }
  kit.joined("Fio de DNA", knots, kit.matter("#6a49a8", { soft: 0.5 }));
  kit.many("Nucléolo", new T.SphereGeometry(1, 16, 12), kit.matter("#3f2470", { soft: 0.4 }), [{ p: [0.08, 0.62, 0.55], s: 0.34 }]);

  // Zona pelúcida: uma capa clara em volta do óvulo, atravessada por braços finos das vizinhas.
  const circle = (r: number, n = 120): P2[] => Array.from({ length: n + 1 }, (_, i) => [Math.cos((i / n) * 6.2832) * r, Math.sin((i / n) * 6.2832) * r]);
  kit.add("Zona pelúcida", band(circle(zona), circle(R + 0.05), 0.04), kit.matter("#f6edf3", { both: true, soft: 0.9, gloss: 0.6, rough: 0.16, grain: 2, tone: 0.05 }));
  const arms: Part[] = [];
  for (let i = 0; i < 150; i++) { const a = (i / 150) * 6.283 + rnd() * 0.03; arms.push({ g: tube([[0.05, Math.cos(a) * (zona + 0.1), Math.sin(a) * (zona + 0.1)], [0.07, Math.cos(a + 0.012) * 7, Math.sin(a + 0.012) * 7], [0.05, Math.cos(a) * (R - 0.05), Math.sin(a) * (R - 0.05)]], 0.025, 4) }); }
  kit.joined("Células da granulosa", arms, kit.matter("#b78fcd", { soft: 0.6 }));

  // Granulosa: várias camadas de células, com pocinhas de líquido entre elas.
  const pools: [P2, number][] = [[[-6.2, -8.6], 1.15], [[8.6, 6.6], 0.95], [[-3.4, 10.4], 0.8], [[9.9, -4.2], 0.85]], spots: P2[] = [], own: boolean[] = [];
  for (let r = zona - 0.5, k = 0; r < wall + 1.2; r += 1.02, k++) { const n = Math.round((r * 6.283) / 1.08), real = k > 0 && r < wall; for (let i = 0; i < n; i++) { const a = ((i + (k % 2) * 0.5) / n) * 6.283, p: P2 = [Math.cos(a) * r + (real ? (rnd() - 0.5) * 0.3 : 0), Math.sin(a) * r + (real ? (rnd() - 0.5) * 0.3 : 0)]; if (real && pools.some(([c, q]) => Math.hypot(p[0] - c[0], p[1] - c[1]) < q)) continue; spots.push(p); own.push(real); } }
  const cells: Part[] = [], cores: Item[] = [];
  packed(spots, 1, { n: 12, gap: 0.045, soft: 2 }).forEach((o, i) => { if (!own[i]) return; const x = kit.between(-0.12, 0.1); cells.push({ g: strand(o, -0.9, x, { dome: 0.09 }), c: vary("#ffffff", 0.14, rnd) }); cores.push({ p: [x + 0.09, ...o.at], s: 0.27, c: vary("#ffffff", 0.18, rnd) }); });
  kit.joined("Células da granulosa", cells, kit.matter("#c89ccb", { grain: 2.6, tone: 0.1, bump: 0.18, rough: 0.4, soft: 0.6, gloss: 0.25 }));
  kit.many("Líquido do folículo", new T.SphereGeometry(1, 20, 14), kit.matter("#efd998", { soft: 0.9, gloss: 0.9, rough: 0.1 }), pools.map(([c, q]) => ({ p: [-0.25, ...c] as P3, s: [0.3, q * 0.98, q * 0.98] as P3 })));
  kit.joined("Membrana basal", [{ g: loop(wall + 0.12, 0.05, 0.075) }], kit.matter("#f3e3b8", { soft: 0.7 }));

  // Teca: células compridas em volta de tudo, com gotas de gordura, e os capilares.
  const husk: Item[] = [], fat: Item[] = [];
  for (let k = 0; k < 4; k++) { const r = wall + 0.65 + k * 0.82, n = Math.round((r * 6.283) / 2.7); for (let i = 0; i < n; i++) { const a = ((i + (k % 2) * 0.5) / n) * 6.283 + (rnd() - 0.5) * 0.04, p: P3 = [-0.02, Math.cos(a) * r, Math.sin(a) * r], x: P3 = [0, -Math.sin(a), Math.cos(a)]; husk.push({ p, x, s: [1.34, 0.3, 0.4], c: vary("#ffffff", 0.16, rnd) }); cores.push({ p: [0.24, p[1], p[2]], x, s: [0.4, 0.13, 0.15] }); for (let q = 0; q < 5; q++) { const f = (rnd() - 0.5) * 1.9; if (Math.abs(f) > 0.4) fat.push({ p: [0.2, p[1] + x[1] * f, p[2] + x[2] * f], s: 0.075 + rnd() * 0.035 }); } } }
  kit.many("Células da teca", new T.SphereGeometry(1, 14, 9), kit.matter("#dc8f84", { soft: 0.6, grain: 3 }), husk);
  kit.many("Gota de gordura", new T.SphereGeometry(1, 7, 5), kit.matter("#f7da7a", { soft: 0.8, gloss: 0.5 }), fat);
  nuclei(kit, cores);
  const arc = (r: number, a0: number, a1: number): P3[] => Array.from({ length: 40 }, (_, i) => { const a = mix(a0, a1, i / 39); return [0.5, Math.cos(a) * (r + 0.25 * Math.sin(a * 6)), Math.sin(a) * (r + 0.25 * Math.sin(a * 6))]; });
  vesselLane(kit, arc(outer - 0.7, 2.2, 5.6), 0.46, { count: 50 });
  vesselLane(kit, arc(outer - 0.5, 0.15, 1.9), 0.46, { count: 26 });

  kit.mark("Núcleo do óvulo", 0.12, -0.5, -0.4);
  kit.mark("Óvulo", 0.05, -2.6, 3.1);
  kit.mark("Mitocôndria", 0.1, seeds[40].p[1], seeds[40].p[2]);
  kit.mark("Zona pelúcida", 0.08, 1.2, 6.95);
  kit.mark("Células da granulosa", 0.2, 3.2, -9.4);
  kit.mark("Líquido do folículo", 0.1, ...pools[0][0]);
  kit.mark("Células da teca", 0.3, -2.4, -14.3);
  kit.mark("Capilar", 0.9, Math.cos(4.3) * (outer - 0.7), Math.sin(4.3) * (outer - 0.7));
  return kit;
}

/** Lobo da mama em corte: cachos de células, ductos, tecido firme e gordura. Unidade: 1 mm. */
export function mama() {
  const { kit, rnd, low, lid, body, inside, flat, ring, dots, done } = bench({ cap: 0.1, shell: "Tecido conjuntivo", skin: "#f0d6c5", flesh: "#efcfbd", look: { grain: 3, tone: 0.14, bump: 0.35, lines: ["y", 0.08, 0.2] }, down: 0.95, back: "#94695a" }, 727);
  body("Tecido conjuntivo");
  // Gordura: ilhas de células amarelas no meio do tecido firme.
  const oil = kit.matter("#f6cf6c", { soft: 0.7, gloss: 0.5, rough: 0.28, tone: 0.04 }), drops: Item[] = [];
  const isles: [number, number, number][] = [[-3.5, -0.35, 1.05], [3.5, -0.2, 0.95], [-1.75, -3.45, 1.35], [2.35, -3.5, 1.2], [5.7, -2.2, 1.2], [-5.6, -2.7, 1.3], [0.3, -5.9, 1.2], [-3.2, -7.2, 1.3], [3.6, -7, 1.3], [-6.8, -6.4, 1.1], [0.2, -8.6, 0.9]];
  const far: Part[] = [];
  isles.forEach(([y, z, r], n) => { if (z < -5) far.push({ g: sheet(round([y, z], r * 1.12, 40, 0.07, n), 0.006), c: vary("#ffffff", 0.08, rnd) }); else for (const [a, b] of honeycomb(r * 1.3, r, 0.1, 0.35, rnd)) if ((a / (r * 1.3)) ** 2 + (b / r) ** 2 < 0.92 + 0.12 * Math.sin(Math.atan2(b, a) * 3 + n) && inside([y + a, z + b], 0.05)) drops.push({ p: [-0.012, y + a, z + b], s: [0.044, 0.05 + rnd() * 0.006, 0.05 + rnd() * 0.006], c: vary("#ffffff", 0.14, rnd) }); });
  kit.many("Célula de gordura", new T.SphereGeometry(1, 5, 4, Math.PI / 2, Math.PI), oil, drops);
  flat("Célula de gordura", far, "#f6cf6c", { pebble: [0.1, 1, 0.36], soft: 0.7, gloss: 0.4, rough: 0.3 });

  // Lóbulos: cachos de ácinos num tecido mais frouxo, cada um com o seu ducto.
  const lobes: P2[] = [[0, 0], [1.95, -0.75], [-1.85, -1.15], [0.5, -2.15], [4.3, -3.1], [-3.9, -4.1], [-0.6, -4.3]], loose: Part[] = [], sacs: Item[] = [], holes: Item[] = [], size = 0.052, main: P3[] = curve([[0.0, -6.8, -1.9], [0.0, -3.4, -2.2], [0.0, -0.9, -1.75], [0.0, 1.4, -1.7], [0.0, 3.6, -1.75], [0.0, 6.8, -1.1]], 90), pipes: Part[] = [];
  lobes.forEach((c, n) => {
    loose.push({ g: sheet(round(c, 0.66, 44, 0.07, n * 2), 0.003), c: vary("#ffffff", 0.06, rnd) });
    const pack = honeycomb(0.56, 0.56, size * 2.35, 0.4, rnd);
    if (!n) { const h = pack.reduce((a, b) => (Math.hypot(...b) < Math.hypot(...a) ? b : a)), [dy, dz] = h; for (const p of pack) { p[0] -= dy; p[1] -= dz - 0.0162; } }
    for (const p of pack) { if (Math.hypot(...p) > 0.54 + 0.06 * Math.sin(Math.atan2(p[1], p[0]) * 4 + n)) continue; const own = !n && Math.hypot(...p) < 0.02, k = size * (own ? 0.6 : 0.82 + rnd() * 0.3); sacs.push({ p: [-k * 0.5, c[0] + p[0], c[1] + p[1]], s: k, c: vary("#ffffff", 0.2, rnd) }); holes.push({ p: [k * 0.4, c[0] + p[0], c[1] + p[1]], s: [k * 0.1, k * 0.3, k * 0.3] }); }
    const to = main.reduce((a, b) => (Math.hypot(b[1] - c[0] - 0.4, b[2] - c[1]) < Math.hypot(a[1] - c[0] - 0.4, a[2] - c[1]) ? b : a));
    pipes.push({ g: tube(curve([[0.0, c[0] + 0.12, c[1] - 0.3], [0.02, mix(c[0], to[1], 0.5) + 0.12, mix(c[1], to[2], 0.6)], to], 24), 0.045, 9) });
  });
  flat("Lóbulo da mama", loose, "#f7e2d8", { grain: 5, tone: 0.1 });
  kit.crowd("Ácino", (fine) => new T.SphereGeometry(1, fine ? 20 : 12, fine ? 14 : 8), kit.matter("#d0859a", { pebble: [0.0125, 0.8, 0.3], soft: 0.5, grain: 9, tone: 0.08 }), sacs, 0.7);
  dots("Luz do ácino", holes, "#6a2f4a");
  pipes.push({ g: tube(main, 0.11, 14) });
  kit.joined("Ducto", pipes, kit.matter("#d98a94", { soft: 0.55, gloss: 0.3, grain: 6, pebble: [0.016, 0.5, 0.16] }));
  const cut: P2 = [1.05, -0.95];
  flat("Ducto", [ring(cut, 0.15, 0.045, 0.012, 3, 0.05, 30)], "#d98a94");
  flat("Luz do ducto", [{ g: sheet(round(cut, 0.108, 24, 0.05, 3), 0.011) }], "#6a2f36");
  vessels(kit, [{ at: [-0.95, -0.35], r: 0.06 }, { at: [-1.12, -0.42], r: 0.075, vein: true }, { at: [3.1, -1.35], r: 0.07 }, { at: [-2.9, -1.9], r: 0.09, vein: true }, { at: [1.5, -2.8], r: 0.06 }], 0.03);
  kit.mark("Lóbulo da mama", 0.02, 0.42, 0.36);
  kit.mark("Ácino", 0.03, 0.01, 0.03);
  kit.mark("Ducto", 0.03, cut[0], cut[1] + 0.13);
  kit.mark("Célula de gordura", 0.04, 2.95, 0.05);
  kit.mark("Artéria", 0.05, -0.95, -0.35);
  kit.mark("Tecido conjuntivo", 0.01, -0.55, -0.95);
  beyond(kit, low, { span: 5, lid });
  return done(-1.4);
}
