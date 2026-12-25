import * as T from "three";
import { retreat, shellUp } from "./deepFibre";
import { Kit, curve, honeycomb, mix, packed, slab, surface, tube, vary, type Item, type Look, type P2, type P3 } from "./deepKit";
import { dome } from "./deepCells";
import { band, layers, offset, round, sheet, vessels, wool, type Depth } from "./deepSlice";

/** Folhas, olho, dente, pelo, unha e fibras do cérebro em corte. A superfície fica em +Z. Unidade: 1 mm. */
export type Sheet = "fascia" | "dura" | "valva" | "esclera" | "cornea" | "pleura" | "sinovia" | "iris" | "cristalino" | "zonula" | "retina" | "vitreo" | "humor" | "dente" | "unha" | "branca" | "ganglio" | "ependima" | "plexo" | "liso" | "timpano" | "amnio";
type Part = { g: T.BufferGeometry; c?: T.Color | string };
const wet: Look = { grain: 3, tone: 0.1, bump: 0.14, rough: 0.32, soft: 0.5, gloss: 0.45 };
/** Fibras deitadas (ao longo do corte) ou cortadas de topo. */
const along: Look = { lines: ["y", 0.05, 0.45], grain: 4, tone: 0.1, soft: 0.45, bump: 0.2 }, across: Look = { pebble: [0.075, 0.9, 0.4], grain: 4, tone: 0.1, soft: 0.45 };

export function lamina(kind: Sheet = "fascia") {
  const kit = new Kit(601 + kind.length * 5), rnd = kit.rnd, W = 9, lid = new T.Group();
  kit.unit = 1e-3;
  kit.haze = 13;
  kit.back = "#170d0f";
  kit.root.add(lid);
  const wide = ["dente", "valva", "cristalino", "retina"].includes(kind), layer = layers(kit, lid, W, -13, 13, 120, 0, wide ? 0.3 : 0), bow = (y: number, x: number, k = 1) => 0.09 * k * (Math.sin(y * 0.6 + 0.4) - Math.sin(0.4)) + 0.04 * k * Math.sin(x * 0.8 + y);
  /** Camadas empilhadas a partir da altura `z`: cada uma com sua grossura. */
  const pile = (z: number, list: [name: string, thick: number, color: string, look: Look][], wave = 1) => {
    const at: [number, number][] = [];
    for (const [name, thick, color, look] of list) { const hi = z, lo = z - thick; layer(name, (x, y) => lo + bow(y, x, wave), (x, y) => hi + bow(y, x, wave), color, look); at.push([lo, hi]); z = lo; }
    return at;
  };
  const flat = (name: string, parts: Part[], color: string, look: Look = {}) => { if (parts.length) kit.joined(name, parts, kit.matter(color, { both: true, grain: 9, tone: 0.1, bump: 0.12, soft: 0.45, ...look })); };
  const dots = (name: string, items: Item[], color: string, look: Look = {}, detail: [number, number] = [8, 6], half = false) => { if (items.length) kit.crowd(name, (fine) => (half && !fine ? dome(3, detail[1] > 5 ? 4 : 3) : new T.SphereGeometry(1, fine ? detail[0] : 5, fine ? detail[1] : 4)), kit.matter(color, { soft: 0.5, ...look }), items, 0.22); };
  /** Núcleos achatados entre as folhas: as células que fabricaram o colágeno. */
  const seeds = (name: string, lo: number, hi: number, count: number, reach = 1.2, size = 0.012) => dots(name, Array.from({ length: count }, () => { const y = kit.between(-reach, reach); return { p: [0.003, y, kit.between(lo, hi) + bow(y, 0)] as P3, x: [0, 1, 0.1 * (rnd() - 0.5)] as P3, s: [size, size * 0.3, size * 0.3] as P3 }; }), "#6a4aa6");
  const name = (n: string, y: number, z: number, x = 0.02) => kit.mark(n, x, y, z + bow(y, 0));

  if (kind === "amnio") {
    // Folha fina: uma camada de células virada para o líquido, sobre um tecido firme e sem vasos.
    const bend = (y: number, x: number) => bow(y, x, 2.6), at = pile(0.008, [["Célula do âmnio", 0.014, "#eab9a8", { ...wet, pebble: [0.012, 0.6, 0.22] }], ["Membrana basal", 0.004, "#f3e3b8", wet], ["Tecido conjuntivo", 0.13, "#f0e4d8", { ...wet, soft: 0.8, gloss: 0.6, lines: ["y", 0.014, 0.26] }]], 2.6);
    layer("Líquido amniótico", (x, y) => 0.009 + bend(y, x), () => 1.2, "#efe7bf", { alpha: 0.13, soft: 1, rough: 0.06, gloss: 0.9, grain: 0.4, tone: 0.04, bump: 0.03 });
    dots("Núcleo da célula", Array.from({ length: 210 }, (_, i) => { const y = (i - 105) * 0.0115; return { p: [0.002, y, 0.001 + bend(y, 0)] as P3, s: [0.003, 0.0034, 0.003] as P3 }; }), "#6a4aa6");
    dots("Fibroblasto", Array.from({ length: 60 }, () => { const y = kit.between(-1.3, 1.3); return { p: [0.002, y, kit.between(at[2][0] + 0.01, at[2][1] - 0.01) + bend(y, 0)] as P3, x: [0, 1, 0.1] as P3, s: [0.009, 0.0026, 0.0026] as P3 }; }), "#a5698a");
    ([["Célula do âmnio", 0.09, 0], ["Membrana basal", -0.05, 1], ["Tecido conjuntivo", 0.03, 2]] as [string, number, number][]).forEach(([n, y, i]) => kit.mark(n, 0.004, y, (at[i][0] + at[i][1]) / 2 + bend(y, 0)));
    kit.mark("Líquido amniótico", 0.004, -0.1, 0.09 + bend(-0.1, 0));
    // Por baixo, o âmnio encosta na placa coriônica: é nela que correm os vasos do bebê. Depois vem o sangue da mãe, com as vilosidades.
    const plate = -1.25, low = at[2][0];
    kit.back = "#8a5348";
    layer("Placa coriônica", (x, y) => plate + bend(y, x), (x, y) => low + bend(y, x), "#dcb7aa", { ...wet, lines: ["y", 0.05, 0.22], tone: 0.14, bump: 0.2 });
    layer("Sangue da mãe", () => -11, (x, y) => plate + bend(y, x), "#8f2028", { grain: 3, tone: 0.18, bump: 0.2, soft: 0.5, gloss: 0.5, pebble: [0.03, 0.7, 0.35] });
    const tubes: Parameters<typeof vessels>[1] = [[-2.5, 0.2, 1], [-1.72, 0.13, 0], [-0.62, 0.21, 0], [0.12, 0.13, 1], [1.05, 0.12, 1], [1.62, 0.22, 0], [2.7, 0.14, 1]].map(([y, r, vein]) => { const z = -0.7 + 0.1 * Math.sin(y * 4); return { at: [y, z + bend(y, 0)], r, vein: !!vein, back: [[-4, y + 0.9, z + bend(y, -4)], [-1.6, y + 0.35, z + bend(y, -1.6)], [-0.5, y + 0.05, z + bend(y, 0)]] }; });
    vessels(kit, tubes, 0.012, ["Veia do bebê", "Artéria do bebê"]);
    wool(kit, "Colágeno", 420, () => { const y = kit.between(-3, 3), z = kit.between(plate + 0.06, low - 0.06); return tubes.some((t) => Math.hypot(t.at[0] - y, t.at[1] - bend(y, 0) - z) < t.r + 0.12) ? null : [y, z + bend(y, 0)]; }, { long: 0.13, thin: 0.005, color: "#f3dccf" });
    flat("Vilosidade da placenta", Array.from({ length: 150 }, (_, i) => ({ g: sheet(round([kit.between(-4, 4), plate - 0.12 - 2.4 * rnd() ** 1.3], 0.045 + 0.08 * rnd() ** 2, 16, 0.06, i), 0.004 + 0.0001 * (i % 9)), c: vary("#ffffff", 0.12, rnd) })), "#e3a19b", { pebble: [0.02, 0.5, 0.16] });
    kit.mark("Placa coriônica", 0.01, -0.28, -0.42 + bend(-0.28, 0));
    kit.mark("Veia do bebê", 0.03, ...tubes[2].at);
  } else if (kind === "timpano") {
    // Uma película de um décimo de milímetro, com ar dos dois lados.
    const at = pile(0.052, [["Pele do tímpano", 0.034, "#ecd3c0", { ...wet, pebble: [0.012, 0.5, 0.2] }], ["Fibras em raio", 0.022, "#e9e0d0", along], ["Fibras em círculo", 0.022, "#d9cdb9", across], ["Mucosa do ouvido médio", 0.012, "#eeb1a0", wet]], 2.6), wave = (y: number, x: number) => bow(y, x, 2.6), z = (i: number) => (at[i][0] + at[i][1]) / 2;
    // Do outro lado há ar e, logo adiante, a parede de dentro do ouvido médio: osso forrado pela mesma mucosa.
    const wall: Depth = (x, y) => -1.9 + 0.1 * Math.sin(y * 1.3 + 0.6) + 0.14 * Math.sin(x * 1.1 + y * 0.5);
    kit.back = "#8d5f52";
    layer("Mucosa do ouvido médio", (x, y) => wall(x, y) - 0.05, wall, "#eeb1a0", { ...wet, pebble: [0.03, 0.4, 0.16] });
    layer("Osso compacto", () => -9, (x, y) => wall(x, y) - 0.05, "#e6d3b1", { grain: 4, tone: 0.12, bump: 0.2, rough: 0.55, soft: 0.35 });
    dots("Núcleo da célula", Array.from({ length: 150 }, () => { const y = kit.between(-1.5, 1.5); return { p: [0.002, y, kit.between(at[0][0] + 0.004, at[0][1] - 0.006) + wave(y, 0)] as P3, s: [0.004, 0.005, 0.003] as P3 }; }), "#6a4aa6");
    const lanes = Array.from({ length: 9 }, (_, i): Parameters<typeof vessels>[1][number] => { const y = -3.7 + i * 0.93; const z0 = at[0][0] + 0.006; return { at: [y, z0 + wave(y, 0)], r: 0.007, vein: i % 2 > 0, back: [-0.6, -0.4, -0.2].map((x): P3 => [x, y, z0 + wave(y, x)]) }; });
    vessels(kit, lanes);
    ([["Pele do tímpano", 0.09], ["Fibras em raio", -0.05], ["Fibras em círculo", 0.03], ["Mucosa do ouvido médio", -0.12]] as [string, number][]).forEach(([n, y], i) => kit.mark(n, 0.004, y, z(i) + wave(y, 0)));
    kit.mark("Artéria", 0.012, ...lanes[4].at);
  } else if (kind === "fascia" || kind === "dura" || kind === "esclera" || kind === "valva") {
    // Folhas de colágeno empilhadas, cada uma puxando para um lado.
    const spec = { fascia: { t: 0.8, n: 5, tone: "#efe2cf", top: "Tecido frouxo", low: "Tecido frouxo" }, dura: { t: 0.95, n: 6, tone: "#e6d6c4", top: "", low: "" }, esclera: { t: 0.8, n: 7, tone: "#f3ece0", top: "Conjuntiva", low: "Coroide" }, valva: { t: 0.5, n: 3, tone: "#efe3d2", top: "", low: "" } }[kind];
    const list: Parameters<typeof pile>[1] = [], label = kind === "dura" ? "Dura-máter" : kind === "valva" ? "Miolo da valva" : kind === "esclera" ? "Esclera" : "Folha de colágeno";
    if (spec.top) list.push([spec.top, kind === "esclera" ? 0.16 : 0.42, kind === "esclera" ? "#eec3b2" : "#f0cdb0", { grain: 3, tone: 0.16, bump: 0.35, soft: 0.5 }]);
    if (kind === "valva") list.push(["Endocárdio", 0.03, "#efb7a8", wet]);
    const first = list.length;
    for (let i = 0; i < spec.n; i++) list.push([label, (spec.t / spec.n) * (0.85 + rnd() * 0.3), i % 2 ? "#e9d8c2" : spec.tone, i % 2 ? across : along]);
    if (kind === "valva") { list[first + 1][2] = "#e8d7da"; list[first + 1][3] = { grain: 2, tone: 0.12, bump: 0.3, soft: 0.6 }; list.push(["Endocárdio", 0.03, "#efb7a8", wet]); }
    if (spec.low) list.push([spec.low, kind === "esclera" ? 0.22 : 0.5, kind === "esclera" ? "#7c3f3a" : "#f0cdb0", { grain: 3, tone: 0.2, bump: 0.35, soft: 0.45 }]);
    const upper = list.slice(0, first).reduce((a, l) => a + l[1], 0), at = pile(upper + list[first][1] * 0.5, list), end = at[at.length - 1];
    if (kind === "fascia") layer("Músculo", () => -9, (x, y) => end[0] + bow(y, x), "#a53d38", { grain: 4, tone: 0.12, pebble: [0.09, 1, 0.4], soft: 0.4 });
    if (kind === "esclera") { layer("Retina", (x, y) => end[0] - 0.24 + bow(y, x), (x, y) => end[0] + bow(y, x), "#ecc4a8", { lines: ["y", 0.035, 0.35], grain: 6, soft: 0.5 }); name("Retina", 0.25, end[0] - 0.12); }
    // Lá dentro, o gel transparente que enche o olho.
    if (kind === "esclera") { kit.back = "#93a9a8"; layer("Humor vítreo", () => -11, (x, y) => end[0] - 0.24 + bow(y, x), "#bcd3d2", { grain: 1.2, tone: 0.1, bump: 0.06, soft: 0.9, gloss: 0.7, rough: 0.14 }); wool(kit, "Fibra de colágeno", 220, () => { const y = kit.between(-4, 4); return [y, end[0] - 0.8 - 3.2 * rnd() + bow(y, 0)]; }, { long: 0.36, thin: 0.004, color: "#eef6f4", swirl: 6 }); name("Humor vítreo", 0.1, end[0] - 0.5); }
    // Debaixo da dura-máter: o líquor, com fios finos que o atravessam, e o cérebro com a sua capa.
    if (kind === "dura") {
      kit.back = "#8f7c79";
      const brain: Depth = (x, y) => end[0] - 0.62 + 0.1 * Math.sin(y * 1.4 + x * 0.6);
      layer("Líquor", (x, y) => brain(x, y), (x, y) => end[0] + bow(y, x), "#a9c6cc", { grain: 1.4, tone: 0.08, bump: 0.06, soft: 0.9, gloss: 0.7, rough: 0.14 });
      layer("Pia-máter", (x, y) => brain(x, y) - 0.03, brain, "#e9b7ab", wet);
      layer("Substância cinzenta", () => -11, (x, y) => brain(x, y) - 0.03, "#c9a39c", { grain: 6, tone: 0.14, bump: 0.2, soft: 0.45, pebble: [0.03, 0.5, 0.2] });
      wool(kit, "Colágeno", 260, () => { const y = kit.between(-4, 4); return [y, mix(brain(0, y), end[0], 0.2 + 0.6 * rnd())]; }, { long: 0.2, thin: 0.006, color: "#f3e6dc", swirl: 3 });
      kit.mark("Líquor", 0.02, 0.3, end[0] - 0.3); kit.mark("Substância cinzenta", 0.02, -0.2, brain(0, -0.2) - 0.3);
    }
    // Dos dois lados do folheto corre sangue.
    if (kind === "valva") layer("Sangue", () => -11, (x, y) => end[0] - 0.004 + bow(y, x), "#8f1d24", { grain: 5, tone: 0.16, bump: 0.2, soft: 0.5, gloss: 0.5, pebble: [0.05, 0.7, 0.35] });
    const z = (i: number) => (at[i][0] + at[i][1]) / 2;
    seeds("Núcleo da célula", at[first + spec.n - 1][0], at[first][1], 190);
    const lanes: Parameters<typeof vessels>[1] = [];
    if (kind === "fascia") for (const y of [-2.7, -0.75, 1.6, 3.9]) lanes.push({ at: [y, z(0) + bow(y, 0)], r: 0.06 }, { at: [y + 0.17, z(0) - 0.02 + bow(y, 0)], r: 0.075, vein: true });
    if (kind === "esclera") for (let i = 0; i < 26; i++) lanes.push({ at: [-4.6 + i * 0.36, z(at.length - 1) + 0.03 * Math.sin(i * 2) + bow(-4.6 + i * 0.36, 0)], r: 0.045 + 0.02 * (i % 3), vein: i % 3 > 0 });
    if (kind === "dura") for (const y of [-3.1, 0.62, 2.9]) lanes.push({ at: [y, z(1) + bow(y, 0)], r: 0.085 });
    vessels(kit, lanes);
    if (kind === "fascia") { wool(kit, "Colágeno", 340, () => { const y = kit.between(-3, 3); return [y, kit.between(at[0][0] + 0.03, at[0][1] - 0.03) + bow(y, 0)]; }, { long: 0.13, thin: 0.006 }); name("Tecido frouxo", 0.35, z(0)); name("Músculo", 0.3, end[0] - 0.35); }
    if (kind === "esclera") { name(spec.top, 0.4, z(0)); name("Coroide", -0.45, z(at.length - 1) - 0.04); }
    if (kind === "valva") { name("Endocárdio", 0.3, z(0)); name("Endocárdio", -0.3, z(at.length - 1)); }
    if (lanes.length) kit.mark("Artéria", 0.03, ...lanes.filter((l) => !l.vein).reduce((a, b) => (Math.abs(b.at[0]) < Math.abs(a.at[0]) ? b : a)).at);
    name(label, 0.12, z(first)); name("Núcleo da célula", -0.12, z(first + 1));
  } else if (kind === "pleura" || kind === "sinovia" || kind === "ependima") {
    const fluid = { pleura: "Líquido pleural", sinovia: "Líquido sinovial", ependima: "Líquor" }[kind], top = { pleura: "Pleura", sinovia: "Membrana sinovial", ependima: "Epêndima" }[kind], thin = kind === "sinovia" ? 0.045 : 0.014;
    const folds = kind === "sinovia" ? 1 : 0.25, rise = (y: number, x: number) => folds * (0.34 * Math.max(0, Math.sin(y * 2.1 + 0.8 + 0.4 * Math.sin(x))) ** 2 + 0.12 * Math.sin(y * 4.3 + x)) + bow(y, x), zero = rise(0, 0), roof: Depth = (x, y) => rise(y, x) - zero;
    layer(fluid, (x, y) => roof(x, y) + 0.001, (x, y) => 0.75 + 0.05 * Math.sin(y + x), kind === "ependima" ? "#cfe9f2" : "#f2e2ae", { alpha: 0.22, soft: 1, rough: 0.06, gloss: 0.9, grain: 0.4, tone: 0.04, bump: 0.03 });
    layer(top, (x, y) => roof(x, y) - thin, roof, kind === "ependima" ? "#d9a9a4" : "#eeb6a2", { ...wet, pebble: [0.011, 0.5, 0.2] });
    layer(kind === "ependima" ? "Tecido do cérebro" : "Tecido frouxo", (x, y) => roof(x, y) - thin - (kind === "pleura" ? 0.16 : 0.6), (x, y) => roof(x, y) - thin, kind === "ependima" ? "#dcb8a9" : "#f0c9b2", { grain: 4, tone: 0.16, bump: 0.35, soft: 0.5 });
    const low: Depth = (x, y) => roof(x, y) - thin - (kind === "pleura" ? 0.16 : 0.6);
    if (kind === "pleura") layer("Alvéolos", () => -9, low, "#d9938b", { pebble: [0.2, 1, 0.6], grain: 5, tone: 0.12, soft: 0.4 });
    else if (kind === "sinovia") { layer("Cápsula de colágeno", (x, y) => low(x, y) * 0.3 - 1.2, low, "#ecdcc6", along); layer("Tecido frouxo", () => -9, (x, y) => low(x, y) * 0.3 - 1.2, "#e9bf8e", { grain: 3, tone: 0.16, soft: 0.5, pebble: [0.12, 0.9, 0.35] }); }
    else layer("Substância branca", () => -9, low, "#efe2d3", { grain: 3, tone: 0.1, soft: 0.5, lines: ["y", 0.06, 0.2] });
    const lanes = Array.from({ length: kind === "sinovia" ? 40 : 14 }, (_, i): Parameters<typeof vessels>[1][number] => { const y = -4.2 + (i * 8.4) / (kind === "sinovia" ? 40 : 14) + 0.1 * Math.sin(i * 3); return { at: [y + 0.09, roof(0, y + 0.09) - thin - (kind === "pleura" ? 0.075 : 0.08 + rnd() * 0.3)], r: kind === "sinovia" ? 0.02 + rnd() * 0.03 : 0.022, vein: i % 2 > 0 }; });
    vessels(kit, lanes);
    if (kind !== "ependima") wool(kit, "Colágeno", 420, () => { const y = kit.between(-1.7, 1.7); return [y, roof(0, y) - thin - rnd() * (kind === "pleura" ? 0.14 : 0.5) - 0.01]; }, { long: 0.07, thin: 0.0035 });
    kit.mark(fluid, 0.0, 0.3, 0.32); kit.mark(top, 0.004, 0.04, roof(0, 0.04) - thin * 0.4); kit.mark(kind === "ependima" ? "Tecido do cérebro" : "Tecido frouxo", 0.01, -0.3, roof(0, -0.3) - (kind === "pleura" ? 0.09 : 0.3));
    kit.mark("Artéria", 0.03, ...lanes.filter((l) => !l.vein).reduce((a, b) => (Math.abs(b.at[0] - 0.3) < Math.abs(a.at[0] - 0.3) ? b : a)).at);
    if (kind === "pleura") kit.mark("Alvéolos", 0.01, 0.25, -0.55); if (kind === "sinovia") kit.mark("Cápsula de colágeno", 0.01, 0.4, -0.95); if (kind === "ependima") kit.mark("Substância branca", 0.01, 0.4, -1.0);
  } else if (kind === "cornea") {
    const glass: Look = { grain: 1, tone: 0.05, bump: 0.06, rough: 0.12, gloss: 0.8, soft: 0.8 }, at = pile(0.2, [["Lágrima", 0.012, "#cfeefa", { ...glass, alpha: 0.35 }], ["Epitélio da córnea", 0.052, "#e3c0cf", { ...glass, pebble: [0.012, 0.6, 0.25] }], ["Membrana de Bowman", 0.014, "#f0f1ea", glass], ["Estroma da córnea", 0.5, "#cfe2ea", { ...glass, lines: ["y", 0.012, 0.22] }], ["Endotélio da córnea", 0.012, "#e6b7c4", glass]], 1.4);
    layer("Humor aquoso", () => -3.4, (x, y) => at[4][0] + bow(y, x, 1.4), "#a9d3e6", { alpha: 0.16, soft: 1, gloss: 0.9, rough: 0.05 });
    kit.add("Íris", slab((u, v, q) => { const y = mix(-W, W, v), x = mix(-13, 0, u); return [x, y, mix(-4.1, -3.4, q) + 0.05 * Math.sin(y * 9 + 0.4 * Math.sin(x * 3))]; }, 8, 160, 1), kit.matter("#6d8f9c", { grain: 3, tone: 0.2, bump: 0.3, soft: 0.4 }));
    seeds("Ceratócito", at[3][0] + 0.02, at[3][1] - 0.02, 260, 1.0, 0.014);
    const z = (i: number) => (at[i][0] + at[i][1]) / 2, m = (n: string, i: number, y: number) => kit.mark(n, 0.01, y, z(i) + bow(y, 0, 1.4));
    m("Epitélio da córnea", 1, 0.12); m("Estroma da córnea", 3, 0.16); m("Endotélio da córnea", 4, -0.14); m("Membrana de Bowman", 2, -0.2); kit.mark("Humor aquoso", 0, 0.25, -1.1); kit.mark("Íris", 0.02, 0.4, -3.6);
  } else if (kind === "iris") {
    // Por cima, o tecido colorido; por baixo, o músculo e a camada preta.
    const f = (y: number, x: number) => 0.12 * Math.sin(y * 3.1 + 0.6 * Math.sin(x * 2)) + 0.05 * Math.sin(y * 8 + x), zero = f(0, 0), top: Depth = (x, y) => 0.32 + f(y, x) - zero;
    layer("Humor aquoso", top, () => 2.2, "#a9d3e6", { alpha: 0.13, soft: 1, gloss: 0.9, rough: 0.05 });
    layer("Estroma da íris", (x, y) => 0.055 + 0.2 * (top(x, y) - 0.32), top, "#8a6a4a", { grain: 6, tone: 0.3, bump: 0.45, soft: 0.45, lines: ["y", 0.05, 0.25] });
    layer("Músculo da íris", (x, y) => -0.075 + 0.2 * (top(x, y) - 0.32), (x, y) => 0.055 + 0.2 * (top(x, y) - 0.32), "#c4665f", across);
    layer("Camada pigmentada", (x, y) => -0.15 + 0.2 * (top(x, y) - 0.32), (x, y) => -0.075 + 0.2 * (top(x, y) - 0.32), "#2c1c16", { grain: 8, tone: 0.2, bump: 0.3, soft: 0.3, pebble: [0.02, 0.8, 0.3] });
    layer("Humor aquoso", () => -1.7, (x, y) => -0.15 + 0.2 * (top(x, y) - 0.32), "#a9d3e6", { alpha: 0.13, soft: 1, gloss: 0.9, rough: 0.05 });
    layer("Cristalino", () => -9, () => -1.7, "#e9e2c6", { grain: 1, tone: 0.05, soft: 0.8, gloss: 0.7, rough: 0.15, alpha: 0.75 });
    const arms: Part[] = []; for (let i = 0; i < 260; i++) { const y = kit.between(-2.4, 2.4), z = mix(0.08, top(0, y) - 0.02, rnd()), a = rnd() * 6.28; for (const s of [-1, 1]) arms.push({ g: tube([[0.004, y, z], [0.006, y + Math.cos(a) * 0.016 * s, z + Math.sin(a) * 0.012 * s], [0.003, y + Math.cos(a + 0.3) * 0.038 * s, z + Math.sin(a + 0.3) * 0.026 * s]], (k) => 0.006 * (1 - 0.8 * k), 5), c: vary("#ffffff", 0.3, rnd) }); }
    kit.joined("Melanócito", arms, kit.matter("#4a2c1a", { soft: 0.4 }));
    const lanes = Array.from({ length: 12 }, (_, i) => { const y = -3.4 + i * 0.6; return { at: [y, mix(0.08, top(0, y), 0.45)] as P2, r: 0.028, vein: i % 2 > 0 }; });
    vessels(kit, lanes);
    kit.mark("Músculo da íris", 0.01, 0.03, 0.0); kit.mark("Estroma da íris", 0.01, 0.16, 0.2); kit.mark("Camada pigmentada", 0.01, -0.12, -0.11); kit.mark("Melanócito", 0.012, arms.length ? -0.2 : 0, 0.18); kit.mark("Humor aquoso", 0, 0.3, 0.9); kit.mark("Artéria", 0.03, ...lanes[6].at);
  } else if (kind === "cristalino") {
    const clear: Look = { grain: 0.8, tone: 0.04, bump: 0.04, rough: 0.1, gloss: 0.9, soft: 0.9 }, at = pile(0.55, [["Cápsula do cristalino", 0.02, "#dfeaf0", clear], ["Epitélio do cristalino", 0.02, "#dfb6cc", { ...clear, pebble: [0.013, 0.6, 0.25] }]], 1.4);
    // Fibras em camadas, como as de uma cebola.
    for (let i = 0; i < 26; i++) { const z0 = at[1][0] - i * 0.18, tone = new T.Color("#e9f0e4").lerp(new T.Color("#ead9a0"), Math.min(1, i / 16)); layer("Fibras do cristalino", (x, y) => z0 - 0.18 + bow(y, x, 1.4 * (1 - i / 30)), (x, y) => z0 + bow(y, x, 1.4 * (1 - i / 30)) - 0.004, "#" + tone.getHexString(), { ...clear, lines: ["y", 0.011, 0.2], tone: 0.06 }); }
    layer("Humor aquoso", (x, y) => 0.55 + bow(y, x, 1.4), () => 2.6, "#a9d3e6", { alpha: 0.13, soft: 1, gloss: 0.9, rough: 0.05 });
    kit.mark("Cápsula do cristalino", 0.01, 0.2, at[0][0] + 0.01 + bow(0.2, 0, 1.4)); kit.mark("Epitélio do cristalino", 0.01, -0.12, at[1][0] + 0.01 + bow(-0.12, 0, 1.4)); kit.mark("Fibras do cristalino", 0.01, 0.1, 0.05); kit.mark("Humor aquoso", 0, 0.4, 1.2);
  } else if (kind === "zonula") {
    // A beirada da lente (embaixo) presa ao músculo em volta (em cima) por fios finos. A chegada é num deles.
    const clear: Look = { grain: 0.8, tone: 0.04, bump: 0.04, rough: 0.1, gloss: 0.9, soft: 0.9 }, rim = (y: number) => -0.42 - 0.34 * y * y, ring = (x: number, y: number) => 0.78 + 0.1 * Math.sin(x * 7.5 + 0.6) + 0.12 * y * y;
    layer("Corpo ciliar", ring, (x, y) => 3.4 + 0.05 * y * x * 0.2, "#b9605a", { grain: 4, tone: 0.14, bump: 0.3, soft: 0.45, lines: ["y", 0.06, 0.3] });
    layer("Cápsula do cristalino", (_, y) => rim(y) - 0.022, (_, y) => rim(y), "#dfeaf0", clear);
    layer("Epitélio do cristalino", (_, y) => rim(y) - 0.044, (_, y) => rim(y) - 0.022, "#dfb6cc", { ...clear, pebble: [0.013, 0.6, 0.25] });
    for (let i = 0; i < 18; i++) layer("Fibras do cristalino", (_, y) => rim(y) - 0.05 - (i + 1) * 0.17, (_, y) => rim(y) - 0.05 - i * 0.17 - 0.004, "#" + new T.Color("#e9f0e4").lerp(new T.Color("#ead9a0"), i / 17).getHexString(), { ...clear, lines: ["y", 0.011, 0.2], tone: 0.06 });
    layer("Humor aquoso", (_, y) => rim(y), ring, "#a9d3e6", { alpha: 0.1, soft: 1, gloss: 0.9, rough: 0.05 }, "bloco");
    const ropes: Part[] = [], feet: Part[] = [], thread = (x: number, y: number, r: number, home = false) => {
      const b = home ? 0.05 : y * 0.42 + kit.between(-0.16, 0.16), foot: P3 = [x, y, rim(y)], hi: P3 = [x, b, ring(x, b) + 0.04], mid: P3 = home ? [0, 0, 0] : [x, mix(b, y, 0.55), mix(hi[2], foot[2], 0.6)];
      ropes.push({ g: tube(curve([hi, mid, foot], home ? 30 : 14), r, home ? 14 : 6, { cap: 0 }), c: vary("#ffffff", 0.1, rnd) });
      // Perto da lente o fio se abre em fiozinhos, que grudam na cápsula.
      for (let k = 0; k < 4; k++) feet.push({ g: tube([[x, mix(mid[1], y, 0.62), mix(mid[2], foot[2], 0.62)], [x - 0.01 * k, y + (k - 1.5) * 0.045, rim(y + (k - 1.5) * 0.045) + 0.002]], r * 0.36, 5, { cap: 0 }) });
    };
    thread(0, -0.06, 0.01, true);
    for (let i = 0; i < 210; i++) thread(-0.03 - rnd() * 3.4, kit.between(-1.45, 1.45), kit.between(0.006, 0.013));
    for (const y of [-1.2, -0.82, -0.45, 0.3, 0.62, 0.95, 1.3]) thread(-0.012, y, 0.011);
    flat("Fibra zonular", [...ropes, ...feet], "#eef4f6", { gloss: 0.6, rough: 0.25, soft: 0.8, tone: 0.03 });
    kit.mark("Fibra zonular", 0.012, 0, 0); kit.mark("Corpo ciliar", 0.01, 0.35, 1.15); kit.mark("Cápsula do cristalino", 0.01, 0.42, rim(0.42)); kit.mark("Fibras do cristalino", 0.01, -0.2, -0.95);
  } else if (kind === "retina") {
    // De dentro do olho (em cima) para fora: a luz atravessa tudo e só é captada no fundo.
    const list: Parameters<typeof pile>[1] = [["Fibras do nervo óptico", 0.03, "#f0dcb4", { lines: ["y", 0.007, 0.4], grain: 9, soft: 0.6 }], ["Células ganglionares", 0.03, "#d9b3dc", { pebble: [0.02, 0.9, 0.35], soft: 0.5 }], ["Camada de contatos", 0.04, "#f0dcd2", { grain: 20, tone: 0.12, soft: 0.6 }], ["Neurônios do meio", 0.045, "#9a7fce", { pebble: [0.0095, 1, 0.4], soft: 0.5 }], ["Camada de contatos", 0.018, "#f0dcd2", { grain: 20, tone: 0.12, soft: 0.6 }], ["Núcleos dos fotorreceptores", 0.045, "#7d62bd", { pebble: [0.0078, 1, 0.4], soft: 0.5 }], ["Cones e bastonetes", 0.055, "#eebf8f", { lines: ["y", 0.0042, 0.5], soft: 0.6 }], ["Epitélio pigmentado", 0.015, "#3a241c", { pebble: [0.014, 0.8, 0.3], soft: 0.3 }], ["Coroide", 0.24, "#8a3a36", { grain: 5, tone: 0.2, bump: 0.35, soft: 0.45 }], ["Esclera", 0.8, "#efe6d8", along]], depth = list.slice(0, 6).reduce((a, l) => a + l[1], 0) + 0.02, at = pile(depth, list);
    layer("Humor vítreo", (x, y) => depth + bow(y, x), () => 3, "#bfe0ea", { alpha: 0.12, soft: 1, gloss: 0.9, rough: 0.05 });
    const mid = (i: number) => (at[i][0] + at[i][1]) / 2, lanes = Array.from({ length: 34 }, (_, i) => { const y = -4.2 + i * 0.25; return { at: [y, mid(8) + 0.05 * Math.sin(i * 2) + bow(y, 0)] as P2, r: 0.045 + 0.02 * (i % 3), vein: i % 3 > 0 }; });
    // Atrás do branco do olho vem a gordura da órbita, que acolchoa o olho.
    layer("Gordura", () => -13, (x, y) => at[at.length - 1][0] - 0.004 + bow(y, x), "#efc96a", { pebble: [0.075, 0.9, 0.3], soft: 0.5, gloss: 0.25, tone: 0.08, grain: 6 });
    vessels(kit, [...lanes, ...[-1.3, 0.55, 2.2].map((y, i) => ({ at: [y, mid(1) + 0.004 + bow(y, 0)] as P2, r: 0.02, vein: i === 1 }))]);
    for (const [i, y] of [[0, 0.12], [1, -0.11], [3, 0.1], [5, -0.13], [6, 0.05], [7, -0.07], [8, 0.2], [9, -0.15]]) name(list[i][0], y, mid(i));
    kit.mark("Humor vítreo", 0, 0.3, 0.75);
    dots("Células ganglionares", Array.from({ length: 80 }, (_, i) => { const y = -1 + i * 0.026; return { p: [0.002, y, mid(1) + bow(y, 0)] as P3, s: 0.0085 }; }), "#8a64c0");
  } else if (kind === "vitreo" || kind === "humor") {
    const gel = kind === "vitreo";
    layer(gel ? "Humor vítreo" : "Humor aquoso", () => -9, (x, y) => 1.2 + bow(y, x), gel ? "#cfe6ea" : "#bfe2f0", { alpha: 0.2, soft: 1, gloss: 1, rough: 0.04, grain: 0.3, tone: 0.05, bump: 0.03 }).depthWrite = false;
    if (gel) { const threads: Part[] = []; for (let i = 0; i < 420; i++) { const y = kit.between(-4, 4), z = kit.between(-4, 1), a = rnd() * 6.28, x = -5 * rnd() ** 1.6, l = 0.5 + rnd(); threads.push({ g: tube(curve([[x, y, z], [x - 0.1, y + Math.cos(a) * l * 0.5, z + Math.sin(a) * l * 0.5 + 0.1], [x + 0.05, y + Math.cos(a + 0.2) * l, z + Math.sin(a + 0.2) * l]], 12), 0.0035, 4, { cap: 0 }) }); } kit.joined("Fibra de colágeno", threads, kit.matter("#f4fbff", { soft: 0.9, glow: 0.12, alpha: 0.65 })); kit.mark("Fibra de colágeno", 0, 0.06, 0.02); dots("Célula do vítreo", Array.from({ length: 34 }, () => ({ p: [-rnd() * 1.5, kit.between(-3, 3), kit.between(-3, 0.9)] as P3, s: [0.007, 0.012, 0.008] as P3 })), "#a08ad0"); }
    else { const motes: Item[] = Array.from({ length: 260 }, () => ({ p: [-rnd() * 5, kit.between(-4, 4), kit.between(-4, 1)] as P3, s: 0.004 + rnd() * 0.004 })); dots("Proteína dissolvida", motes, "#f3fbff", { glow: 0.4 }); kit.add("Íris", slab((u, v, q) => { const y = mix(-W, W, v), x = mix(-13, 0, u); return [x, y, mix(-4.3, -3.4, q) + 0.06 * Math.sin(y * 9 + 0.4 * Math.sin(x * 3))]; }, 8, 160, 1), kit.matter("#6d8f9c", { grain: 3, tone: 0.2, bump: 0.3, soft: 0.4 })); kit.mark("Íris", 0.02, 0.4, -3.6); }
    kit.mark(gel ? "Humor vítreo" : "Humor aquoso", 0, 0.25, 0.4);
  } else if (kind === "dente") {
    // Coroa do dente: esmalte, dentina e, no fundo, a polpa viva.
    const top: Depth = (x, y) => 0.75 + 0.16 * Math.sin(y * 0.9) + 0.1 * Math.sin(x * 0.7), mid: Depth = (_, y) => -0.55 + 0.24 * Math.sin(y * 1.1 + 0.3) + 0.03 * Math.sin(y * 9), low: Depth = (_, y) => -3.3 + 0.35 * Math.sin(y * 0.9);
    layer("Esmalte", mid, top, "#f6f3ea", { grain: 1.4, tone: 0.05, bump: 0.05, rough: 0.14, gloss: 0.9, soft: 0.65, lines: ["z", 0.055, 0.1] });
    layer("Dentina", low, mid, "#ecd9ae", { grain: 2, tone: 0.09, bump: 0.12, rough: 0.4, soft: 0.5, lines: ["z", 0.03, 0.26] });
    layer("Polpa", () => -18, low, "#d9776e", { grain: 4, tone: 0.18, bump: 0.35, soft: 0.5 });
    const lanes = [-3.4, -1.1, 0.9, 3.1].flatMap((y, i) => [{ at: [y, -4.4 - 0.3 * (i % 2)] as P2, r: 0.14 }, { at: [y + 0.42, -4.6] as P2, r: 0.18, vein: true }]);
    vessels(kit, lanes);
    flat("Nervo", [-2.2, 0.1, 2.2].map((y) => ({ g: sheet(round([y, -4.7], 0.16, 20, 0.06, y), 0.012) })), "#f0cf62");
    // Células que fabricam a dentina, em fila na beira da polpa.
    dots("Célula que faz dentina", Array.from({ length: 330 }, (_, i) => { const y = -4.9 + i * 0.03; return { p: [0.004, y, low(0, y) - 0.03] as P3, x: [0, 0, 1] as P3, s: [0.03, 0.01, 0.01] as P3 }; }), "#b0587a");
    kit.mark("Esmalte", 0.01, 0.2, 0.2); kit.mark("Dentina", 0.01, -0.35, -1.5); kit.mark("Polpa", 0.01, 0.5, -3.9); kit.mark("Nervo", 0.03, 0.1, -4.7); kit.mark("Artéria", 0.03, 0.9, -4.7); kit.mark("Célula que faz dentina", 0.01, -0.6, low(0, -0.6) - 0.03);
  } else if (kind === "unha") {
    const at = pile(0.48, [["Lâmina da unha", 0.5, "#f2dccb", { grain: 2, tone: 0.06, bump: 0.08, rough: 0.2, gloss: 0.7, soft: 0.7, lines: ["y", 0.014, 0.2] }], ["Leito da unha", 0.055, "#d98a90", { pebble: [0.014, 0.8, 0.3], soft: 0.5 }]], 1.6);
    layer("Derme", () => -2.4, (x, y) => at[1][0] + bow(y, x, 1.6), "#efc0ad", { grain: 4, tone: 0.16, bump: 0.35, soft: 0.5 });
    layer("Osso do dedo", () => -9, () => -2.4, "#ecdcc0", { grain: 2, tone: 0.12, bump: 0.25, soft: 0.45, pebble: [0.3, 0.7, 0.4] });
    const lanes = Array.from({ length: 24 }, (_, i) => { const y = -4.4 + i * 0.38; return { at: [y, at[1][0] - 0.16 - rnd() * 0.9 + bow(y, 0, 1.6)] as P2, r: 0.03 + rnd() * 0.04, vein: i % 2 > 0 }; });
    vessels(kit, lanes);
    wool(kit, "Colágeno", 380, () => [kit.between(-2.4, 2.4), kit.between(-1.9, at[1][0] - 0.05)], { long: 0.16, thin: 0.008 });
    kit.mark("Lâmina da unha", 0.01, 0.12, 0.1); kit.mark("Leito da unha", 0.01, -0.2, at[1][0] + 0.028 + bow(-0.2, 0, 1.6)); kit.mark("Derme", 0.01, 0.35, -1.0); kit.mark("Osso do dedo", 0.01, 0.2, -2.8); kit.mark("Artéria", 0.03, ...lanes[12].at);
  } else if (kind === "branca" || kind === "ganglio" || kind === "liso") {
    const nerve = kind === "branca", gang = kind === "ganglio";
    layer(nerve ? "Pia-máter" : gang ? "Cápsula" : "Serosa", (x, y) => 0.92 + bow(y, x), (x, y) => (nerve ? 0.96 : 1.02) + bow(y, x), "#e8c2ae", wet);
    layer(nerve ? "Substância branca" : gang ? "Gânglio" : "Músculo liso", () => -9, (x, y) => 0.92 + bow(y, x), nerve ? "#f0e6d8" : gang ? "#e4bd9c" : "#c4665f", nerve ? { pebble: [0.05, 0.7, 0.25], grain: 5, tone: 0.08, soft: 0.6 } : gang ? { grain: 5, tone: 0.14, bump: 0.25, soft: 0.5, lines: ["y", 0.05, 0.2] } : { pebble: [0.06, 0.9, 0.35], grain: 5, tone: 0.1, soft: 0.45 });
    const inside = (p: P2, g = 0.05) => p[1] < 0.9 + bow(p[0], 0) - g;
    if (nerve || kind === "liso") {
      // Milhares de fios cortados de topo, em feixes.
      const cells = packed(honeycomb(5.4, 5, 0.85, 0.5, rnd).map(([y, z]) => [y, z - 3.6] as P2).filter((p) => inside(p, 0.3)), 0.62, { n: 18, gap: 0.03, soft: 2 }), seams: Part[] = [];
      for (const o of cells) { const a = o.r.map((r, k): P2 => { const q = (k / o.r.length) * 6.2832; return [o.at[0] + Math.cos(q) * r, Math.min(0.9, o.at[1] + Math.sin(q) * r)]; }); a.push(a[0]); seams.push({ g: band(a, offset(a, -0.02), 0.004) }); }
      flat(nerve ? "Tecido de apoio" : "Tecido conjuntivo", seams, nerve ? "#d9b9ae" : "#efcdb8");
      const list: Item[] = [], cores: Item[] = [], step = nerve ? 0.0115 : 0.0092;
      for (const [y, z] of honeycomb(0.62, 0.5, step, 0.3, rnd)) if (Math.hypot(y / 0.6, z / 0.48) < 0.8 + rnd() * 0.2) { const s = step * (nerve ? 0.32 + rnd() * 0.2 : 0.46); list.push({ p: [0.001, y, z], s: [s * 0.5, s, s], c: vary("#ffffff", 0.16, rnd) }); if (nerve) cores.push({ p: [0.0012 + s * 0.42, y, z], s: [s * 0.2, s * 0.55, s * 0.55] }); }
      dots(nerve ? "Axônio com mielina" : "Célula de músculo liso", list, nerve ? "#fbf3df" : "#d98078", {}, nerve ? [7, 5] : [8, 6], true);
      dots("Axônio", cores, "#e0a43a", {}, [6, 4], true);
      vessels(kit, [[-0.95, -0.35], [1.25, 0.2], [0.55, -1.7], [-2.6, -0.9], [2.9, -1.6]].map(([y, z], i) => ({ at: [y, z] as P2, r: 0.045 + 0.02 * (i % 3), vein: i % 2 > 0 })));
      kit.mark(nerve ? "Axônio com mielina" : "Célula de músculo liso", 0.006, 0.01, 0.0); const beside = cells.reduce((a, b) => (Math.hypot(b.at[0] + 0.6, b.at[1] + 0.3) < Math.hypot(a.at[0] + 0.6, a.at[1] + 0.3) ? b : a)); kit.mark(nerve ? "Tecido de apoio" : "Tecido conjuntivo", 0.01, beside.at[0] + beside.r[0], beside.at[1]); kit.mark("Artéria", 0.03, -0.95, -0.35); kit.mark("Veia", 0.03, 1.25, 0.2);
    } else {
      // Corpos grandes de neurônios, em grupos, com fios passando entre eles.
      const seats = honeycomb(3.6, 3.4, 0.085, 0.45, rnd).map(([y, z]) => [y, z - 2.6] as P2).filter((p) => inside(p, 0.06) && Math.sin(p[0] * 2.3 + 1) + Math.cos(p[1] * 2.1) > -0.55), h = seats.reduce((a, b) => (Math.hypot(...b) < Math.hypot(...a) ? b : a)), [hy, hz] = h;
      for (const p of seats) { p[0] -= hy; p[1] -= hz; }
      const tone = kit.matter("#e7a75f", { soft: 0.6, grain: 30, tone: 0.14 }), close = (p: P2) => Math.hypot(...p) < 0.7;
      for (const near of [true, false]) kit.many("Corpo do neurônio", near ? dome(9, 12) : dome(3, 5), tone, seats.filter((p) => close(p) === near).map((p) => { const s = 0.026 + rnd() * 0.011; return { p: [-0.004, ...p] as P3, s: [s * 0.7, s, s], c: vary("#ffffff", 0.18, rnd) }; }));
      dots("Núcleo da célula", seats.filter((p) => Math.hypot(...p) < 1.6).map((p) => ({ p: [0.0145, ...p] as P3, s: 0.0105 })), "#8f74c8", { soft: 0.7 });
      const threads: Part[] = []; for (let i = 0; i < 380; i++) { const y = kit.between(-3.4, 3.4), z = kit.between(-4.5, 0.6), l = 0.35 + rnd() * 0.5; threads.push({ g: tube(curve([[0.004, y - l, z], [0.006, y, z + 0.05 * Math.sin(i)], [0.004, y + l, z + 0.06 * Math.cos(i)]], 12), 0.004, 4, { cap: 0 }), c: vary("#ffffff", 0.2, rnd) }); }
      kit.joined("Axônio", threads, kit.matter("#f2dc9a", { soft: 0.6 }));
      vessels(kit, [[-0.8, -0.5], [1.1, -0.2], [0.2, -1.8]].map(([y, z], i) => ({ at: [y, z] as P2, r: 0.045, vein: i === 1 })));
      kit.mark("Corpo do neurônio", 0.016, 0.02, 0.012); kit.mark("Axônio", 0.01, -0.2, 0.3); kit.mark("Artéria", 0.03, -0.8, -0.5); kit.mark("Veia", 0.03, 1.1, -0.2);
    }
    name(nerve ? "Pia-máter" : gang ? "Cápsula" : "Serosa", 0.3, nerve ? 0.94 : 0.97);
  } else if (kind === "plexo") {
    // Franjas cor-de-rosa, cheias de capilares, soltas no líquor.
    layer("Líquor", () => -9, () => 1.6, "#cfe9f2", { alpha: 0.14, soft: 1, rough: 0.05, gloss: 0.9 }).depthWrite = false;
    const skins: Part[] = [], faces: Part[] = [], beads: Part[] = [], cells: Item[] = [];
    const frond = (y0: number, z0: number, w: number, h: number, x: number, seed: number, cut: boolean) => {
      const wob = (a: number) => 1 + 0.16 * Math.sin(a * 7 + seed) + 0.09 * Math.sin(a * 13 + seed * 2), edge = (k: number): P2 => { const a = (k / 70) * Math.PI * 2, q = wob(a); return [y0 + Math.cos(a) * w * q, z0 + Math.sin(a) * h * q]; };
      skins.push({ g: surface(cut ? 14 : 22, 70, (u, v) => { const a = u * Math.PI * (cut ? 0.5 : 1), p = edge(v * 70), c = Math.cos(a), s = cut ? c : Math.sin(a); return [cut ? x - Math.sin(a) * w * 1.1 : x + c * w * 1.1, mix(y0, p[0], Math.max(0.001, s)), mix(z0, p[1], Math.max(0.001, s))]; }), c: vary("#ffffff", 0.1, rnd) });
      if (!cut) return;
      const out = Array.from({ length: 70 }, (_, k) => edge(k)), inn = out.map((p): P2 => { const l = Math.hypot(p[0] - y0, p[1] - z0); return [mix(p[0], y0, 0.018 / l), mix(p[1], z0, 0.018 / l)]; });
      faces.push({ g: sheet(inn, x + 0.004) });
      cells.push(...Array.from({ length: 150 }, (_, k): Item => { const f = (k / 150) * 70, a = Math.floor(f), p = out[a % 70], q = out[(a + 1) % 70], i = f % 1; return { p: [x + 0.004, mix(mix(p[0], q[0], i), y0, 0.05), mix(mix(p[1], q[1], i), z0, 0.05)], s: 0.0125, c: vary("#ffffff", 0.16, rnd) }; }));
      for (let i = 0; i < 9; i++) { const a = rnd() * 6.28, r = Math.sqrt(rnd()) * 0.62; beads.push({ g: tube([[x - 0.3, y0 + Math.cos(a) * w * r, z0 + Math.sin(a) * h * r], [x + 0.012, y0 + Math.cos(a) * w * r, z0 + Math.sin(a) * h * r]], 0.03 + rnd() * 0.02, 10) }); }
    };
    // A franja da chegada tem a beirada de cima exatamente na origem.
    const w0 = 0.3, h0 = 0.42, top = 1 + 0.16 * Math.sin((Math.PI / 2) * 7 + 2) + 0.09 * Math.sin((Math.PI / 2) * 13 + 4);
    frond(0, -h0 * top + 0.009, w0, h0, 0, 2, true);
    for (const [y, z, s] of [[-0.95, -0.7, 1.1], [0.95, -0.55, 1], [-0.45, -1.6, 1.2], [0.6, -1.75, 1.15], [1.95, -1.3, 1.2], [-2.0, -1.5, 1.2], [1.5, -2.9, 1.3], [-1.2, -2.9, 1.3], [0.1, -3.0, 1.2], [3.0, -2.4, 1.2], [-3.1, -2.7, 1.2]] as P3[]) frond(y, z, 0.32 * s, 0.44 * s, kit.between(-0.12, 0), y * 3 + z, true);
    for (let i = 0; i < 60; i++) { const y = kit.between(-4.4, 4.4), z = kit.between(-4, 0.6 - Math.abs(y) * 0.25); frond(y, z, 0.3 + rnd() * 0.12, 0.38 + rnd() * 0.2, -0.9 - rnd() * 4, i, false); }
    kit.joined("Plexo corioideo", skins, kit.matter("#e59a92", { ...wet, both: true, pebble: [0.05, 0.6, 0.25] }));
    flat("Tecido frouxo", faces, "#f0bba8");
    dots("Célula do plexo", cells, "#d9808a", { pebble: [0.01, 0.4, 0.2] }, [9, 7]);
    kit.joined("Capilar", beads, kit.matter("#cf3a35", { gloss: 0.4 }));
    kit.mark("Célula do plexo", 0.012, 0.02, -0.002); kit.mark("Tecido frouxo", 0.01, -0.06, -0.3); kit.mark("Líquor", 0, 0.35, 0.35); kit.mark("Plexo corioideo", -1.6, -0.5, -0.2);
  }
  if (kind === "dente") { kit.back = "#5a2a28"; shellUp(kit, 4.6, 13, 4.6); }
  if (kind === "valva") { kit.back = "#4a1014"; shellUp(kit, 1.6, 6, 2.2); }
  if (kind === "cristalino") { kit.back = "#8f8458"; shellUp(kit, 1.2, 4.7, 2.6); }
  if (kind === "retina") { kit.back = "#8a6c34"; shellUp(kit, 1.4, 6, 2.4); }
  if (lid.children.length) retreat(kit, lid);
  return kit;
}

/** Fios de cabelo: a capa em telhas e, no corte, o miolo. Unidade: 1 mm. */
export function pelos() {
  const kit = new Kit(677), rnd = kit.rnd, R = 0.042, hair = (y: number, z: number, x0: number, x1: number, r: number, tilt: number, c: T.Color, fine = true) => ({ g: tube(Array.from({ length: fine ? 60 : 22 }, (_, i): P3 => { const x = mix(x0, x1, i / (fine ? 59 : 21)); return [x, y + tilt * (x - x1) + 0.03 * Math.sin(x * 1.1 + y * 3), z + 0.05 * Math.sin(x * 0.7 + y * 5)]; }), (k) => { const f = (k * 59 * 1.7) % 1; return r * (1 + 0.035 * f); }, fine ? 14 : 8, { cap: 0 }), c });
  kit.unit = 1e-3;
  kit.haze = 5;
  kit.back = "#3a2418";
  const list: Part[] = [], ends: { at: P2; r: number; x: number }[] = [], lid = new T.Group(), lost: Part[] = [];
  kit.root.add(lid);
  for (let i = 0; i < 120; i++) { const near = i < 6, y = near ? [0.17, -0.2, 0.36, -0.42, 0.6, -0.66][i] : kit.between(-4, 4), z = near ? [-0.1, -0.13, -0.18, -0.12, -0.2, -0.2][i] : -0.16 - rnd() * 1.6; list.push(hair(y, z, -7, kit.between(-0.5, near ? -0.03 : 0.0), R * (0.85 + rnd() * 0.3), (rnd() - 0.5) * 0.12, vary("#ffffff", 0.24, rnd), i < 36)); }
  // Atrás dos primeiros, a cabeleira continua, cada vez mais fechada e mais na sombra.
  for (let i = 0; i < 460; i++) { const z = -0.7 - 5 * (i / 460) ** 1.2; list.push(hair(kit.between(-5, 5), z, -9, kit.between(-0.4, 0.5), R * (0.95 + rnd() * 0.5), (rnd() - 0.5) * 0.16, vary("#ffffff", 0.24, rnd).multiplyScalar(mix(0.85, 0.42, Math.min(1, -z / 4))), false)); }
  // O fio da chegada está cortado de topo.
  const main = hair(0, -R - 0.05 * 0, -7, 0, R, 0, new T.Color("#ffffff")), shift = main.g; shift.translate(0, 0, 0);
  list.push(main);
  lost.push(hair(0, -R, 0.001, 7, R, 0, new T.Color("#ffffff")));
  kit.joined("Fio de cabelo", list, kit.matter("#8a5b38", { soft: 0.45, gloss: 0.5, rough: 0.34, grain: 12, tone: 0.16, lines: ["x", 0.03, 0.4] }));
  kit.joined("Fio de cabelo", lost, kit.matter("#8a5b38", { soft: 0.45, gloss: 0.5, rough: 0.34, grain: 12, tone: 0.16, lines: ["x", 0.03, 0.4] }), lid);
  ends.push({ at: [0, -R], r: R, x: 0.002 });
  for (const e of ends) {
    kit.add("Córtex do pelo", sheet(round(e.at, e.r, 40), e.x), kit.matter("#9a6a44", { grain: 90, tone: 0.2, bump: 0.2, soft: 0.45, pebble: [0.0045, 0.8, 0.3] }));
    kit.joined("Cutícula do pelo", [0, 1, 2, 3].map((k) => ({ g: band([...round(e.at, e.r * (1.02 - k * 0.012), 40), round(e.at, e.r * (1.02 - k * 0.012), 40)[0]], [...round(e.at, e.r * (1.011 - k * 0.012), 40), round(e.at, e.r * (1.011 - k * 0.012), 40)[0]], e.x + 0.0006), c: k % 2 ? "#ffffff" : "#d9c2a8" })), kit.matter("#e2c090", { both: true, soft: 0.6 }));
    kit.add("Medula do pelo", sheet(round(e.at, e.r * 0.2, 24, 0.12, 3), e.x + 0.0008), kit.matter("#4a2c1c", { grain: 60, tone: 0.3, soft: 0.4 }));
  }
  kit.mark("Córtex do pelo", 0.004, 0.018, -R + 0.012); kit.mark("Medula do pelo", 0.004, 0, -R); kit.mark("Cutícula do pelo", 0.004, -0.03, -R + 0.03); kit.mark("Fio de cabelo", -0.4, 0.17, -0.06);
  kit.lids.push((k) => { lid.visible = k < 0.995; lid.position.x = 2.4 * k * k; });
  // A chegada fica no córtex, na metade de cima do fio.
  for (const o of kit.root.children) o.position.z += R * 0.5;
  for (const m of kit.marks) m.p[2] += R * 0.5;
  return kit;
}
