import * as T from "three";
import { retreat } from "./deepFibre";
import { Kit, blob, curve, honeycomb, mix, packed, slab, smooth, strand, surface, tube, vary, type Item, type Look, type P2, type P3 } from "./deepKit";
import { band, glands, layers, offset, sheet, vessels, walk, wool, type Depth } from "./deepSlice";

/** Paredes dos órgãos ocos. A luz do órgão fica em cima (+Z), a capa de fora embaixo. Unidade: 1 mm. */
export type Wall = "estomago" | "delgado" | "grosso" | "vesicula" | "esofago" | "boca" | "bexiga" | "ureter" | "uretra" | "traqueia" | "bronquio" | "nasal" | "seio" | "ducto" | "ductoFirme" | "deferente" | "tuba" | "utero" | "coloUtero" | "coloFora" | "vagina";
/** Direção das fibras de músculo vista no corte: "l" ao longo da face, "c" cortadas de topo, "o" cruzadas. */
type Coat = [way: "l" | "c" | "o", thick: number, name?: string, color?: string];
type Spec = {
  /** Espessuras: epitélio, resto da mucosa, músculo fino da mucosa e submucosa. */
  skin: number; mucosa: number; thin: number; sub: number;
  coats: Coat[]; coat: "Serosa" | "Adventícia" | "Periósteo" | "Tecido conjuntivo" | "Perimétrio";
  /** Milímetros por unidade do desenho: as paredes grossas são desenhadas reduzidas. */
  unit?: number;
  /** Pregas altas e recortadas, que correm ao longo do tubo. */
  leafy?: boolean;
  /** Dobras: altura e distância entre elas. */
  fold?: P2;
  villi?: [height: number, width: number, gap: number]; pits?: [step: number, width: number, depth: number];
  /** Epitélio de muitas camadas, com papilas por baixo. */
  thick?: boolean;
  glands?: number; plates?: "aneis" | "placas"; bone?: boolean; vessels?: number; striated?: boolean;
  tone?: string;
};
const specs: Record<Wall, Spec> = {
  estomago: { skin: 0.03, mucosa: 0.95, thin: 0.09, sub: 0.75, coats: [["o", 0.5, "Músculo oblíquo"], ["c", 0.95], ["l", 0.55]], coat: "Serosa", fold: [1.7, 6.2], pits: [0.17, 0.055, 0.86], tone: "#eeb7a4" },
  delgado: { skin: 0.028, mucosa: 0.3, thin: 0.05, sub: 0.55, coats: [["c", 0.62], ["l", 0.34]], coat: "Serosa", fold: [2.2, 7.4], villi: [0.72, 0.17, 0.09], tone: "#e59c94" },
  grosso: { skin: 0.026, mucosa: 0.52, thin: 0.07, sub: 0.65, coats: [["c", 0.7], ["l", 0.42]], coat: "Serosa", fold: [0.7, 8], pits: [0.115, 0.026, 0.46], tone: "#eab0a0" },
  vesicula: { skin: 0.028, mucosa: 0.24, thin: 0, sub: 0, coats: [["o", 0.75]], coat: "Serosa", fold: [0.6, 1.1], tone: "#d9b06c" },
  esofago: { skin: 0.34, mucosa: 0.3, thin: 0.16, sub: 0.75, coats: [["l", 0.85, "Músculo circular"], ["c", 0.85, "Músculo longitudinal"]], coat: "Adventícia", fold: [1.3, 5.6], thick: true, glands: 3, tone: "#efb9b2" },
  boca: { skin: 0.36, mucosa: 0.42, thin: 0, sub: 0.6, coats: [["l", 1.0, "Músculo estriado"], ["c", 1.0, "Músculo estriado"]], coat: "Tecido conjuntivo", fold: [0.35, 1.5], thick: true, glands: 4, striated: true, tone: "#e58f8a" },
  bexiga: { skin: 0.07, mucosa: 0.6, thin: 0, sub: 0, coats: [["l", 0.8], ["c", 1.0], ["o", 0.8]], coat: "Adventícia", fold: [1.5, 4.8], tone: "#edb3a2" },
  ureter: { skin: 0.07, mucosa: 0.36, thin: 0, sub: 0, coats: [["c", 0.42, "Músculo longitudinal"], ["l", 0.5, "Músculo circular"]], coat: "Adventícia", fold: [0.8, 1.9], tone: "#edb3a2" },
  uretra: { skin: 0.06, mucosa: 0.7, thin: 0, sub: 0, coats: [["c", 0.4, "Músculo longitudinal"], ["l", 0.45, "Músculo circular"]], coat: "Adventícia", fold: [0.7, 2.2], glands: 3, tone: "#eba99f" },
  traqueia: { skin: 0.05, mucosa: 0.28, thin: 0, sub: 0.6, coats: [], coat: "Adventícia", glands: 5, plates: "aneis", tone: "#eeb3a6" },
  bronquio: { skin: 0.045, mucosa: 0.24, thin: 0.16, sub: 0.6, coats: [], coat: "Adventícia", fold: [0.3, 1.7], glands: 5, plates: "placas", tone: "#eeb3a6" },
  nasal: { skin: 0.06, mucosa: 0.75, thin: 0, sub: 0, coats: [], coat: "Periósteo", glands: 7, bone: true, vessels: 34, tone: "#e58a86" },
  seio: { skin: 0.04, mucosa: 0.26, thin: 0, sub: 0, coats: [], coat: "Periósteo", glands: 3, bone: true, vessels: 8, tone: "#ecb0a4" },
  ducto: { skin: 0.03, mucosa: 0.34, thin: 0, sub: 0, coats: [["l", 0.3, "Músculo liso"]], coat: "Adventícia", fold: [0.25, 1.4], glands: 2, tone: "#e7bd8e" },
  ductoFirme: { skin: 0.03, mucosa: 0.24, thin: 0, sub: 0, coats: [["o", 0.44, "Tecido conjuntivo", "#ecd2c0"]], coat: "Tecido conjuntivo", fold: [0.2, 1.4], tone: "#e7bd8e" },
  tuba: { skin: 0.03, mucosa: 0.2, thin: 0, sub: 0, coats: [["l", 0.34, "Músculo circular"], ["c", 0.2, "Músculo longitudinal"]], coat: "Serosa", fold: [1.5, 0.62], leafy: true, tone: "#e79a96" },
  utero: { unit: 2.2, skin: 0.014, mucosa: 1.45, thin: 0, sub: 0, coats: [["o", 3.9, "Miométrio"]], coat: "Perimétrio", pits: [0.13, 0.026, 1.3], vessels: 12, tone: "#e08a84" },
  coloUtero: { unit: 2, skin: 0.018, mucosa: 1.9, thin: 0, sub: 0, coats: [["o", 2.6, "Tecido firme do colo", "#d9a994"]], coat: "Adventícia", pits: [0.5, 0.06, 1.5], vessels: 8, tone: "#e3a79c" },
  coloFora: { unit: 2, skin: 0.13, mucosa: 0.5, thin: 0, sub: 0, coats: [["o", 3.4, "Tecido firme do colo", "#d9a994"]], coat: "Tecido conjuntivo", thick: true, vessels: 14, tone: "#e6a29f" },
  vagina: { skin: 0.2, mucosa: 0.6, thin: 0, sub: 0, coats: [["l", 0.45, "Músculo circular"], ["c", 0.75, "Músculo longitudinal"]], coat: "Adventícia", fold: [1.0, 3.2], thick: true, vessels: 18, tone: "#e39a98" },
  deferente: { skin: 0.045, mucosa: 0.2, thin: 0, sub: 0, coats: [["c", 0.3, "Músculo longitudinal"], ["l", 0.95, "Músculo circular"], ["c", 0.6, "Músculo longitudinal"]], coat: "Adventícia", fold: [0.4, 0.9], tone: "#e9b3a2" },
};

/** Perfil de uma vilosidade: altura e meia largura, com a ponta redonda. */
const finger = (u: number): P2 => { const k = 0.87; if (u < 0.5) return [(u / 0.5) * k, 1 - 0.1 * (u / 0.5)]; const a = ((u - 0.5) / 0.5) * Math.PI * 0.499; return [k + (1 - k) * Math.sin(a), 0.9 * Math.cos(a)]; };

/** Raio da curva da parede atrás do corte, em unidades do desenho. Nos órgãos grandes ela é mais fechada do que a de verdade, para o fundo do órgão aparecer na tela. */
const bends: Record<Wall, number> = { estomago: 13, delgado: 11, grosso: 13, vesicula: 10, esofago: 10, boca: 16, bexiga: 13, ureter: 6, uretra: 6, traqueia: 9, bronquio: 7, nasal: 12, seio: 14, ducto: 6, ductoFirme: 6, deferente: 5, tuba: 6, utero: 12, coloUtero: 8, coloFora: 18, vagina: 11 };
/** Órgãos que têm gordura encostada por fora. */
const padded: Wall[] = ["estomago", "delgado", "grosso", "esofago", "bexiga", "ureter", "traqueia"];
/** Os nomes mais úteis para quem começa, na ordem: na tela cabem poucos. Os outros vêm depois. */
/** No estômago o texto fala dos furinhos e das três camadas de músculo: esses nomes vêm primeiro. */
const stomachOrder = ["Glândula do estômago", "Músculo oblíquo", "Músculo circular", "Músculo longitudinal", "Submucosa", "Muscular da mucosa", "Serosa", "Mucosa"];
const order = ["Mucosa", "Cílio", "Epitélio", "Camada que descama", "Camada que fica", "Miométrio", "Músculo oblíquo", "Músculo circular", "Músculo longitudinal", "Músculo cruzado", "Músculo liso", "Músculo estriado", "Cartilagem hialina", "Osso", "Serosa", "Adventícia", "Perimétrio", "Submucosa", "Vilosidade", "Glândula do estômago", "Prega da tuba", "Artéria espiral", "Lâmina própria", "Gordura", "Muscular da mucosa", "Plexo nervoso"];

/** Enrola em volta do espaço de dentro tudo o que fica atrás do corte (x < 0), como a parede de um tubo de raio `R`. A face do corte não muda. */
function roll(parent: T.Object3D, R: number) {
  const done = new Set<T.BufferGeometry>(), turn = (a: { [i: number]: number }, i: number, s: number, c: number) => { const x = a[i], z = a[i + 2]; a[i] = x * c + z * s; a[i + 2] = z * c - x * s; };
  parent.traverse((o) => {
    const mesh = o as T.InstancedMesh, g = mesh.geometry;
    if (!g) return;
    const place = (a: { [i: number]: number }, i: number): P2 => { const t = -a[i] / R, q = R - a[i + 2]; if (t <= 0) return [0, 1]; a[i] = -q * Math.sin(t); a[i + 2] = R - q * Math.cos(t); return [Math.sin(t), Math.cos(t)]; };
    if (mesh.isInstancedMesh) {
      const m = mesh.instanceMatrix.array;
      for (let i = 0; i < mesh.count * 16; i += 16) { const [s, c] = place(m, i + 12); for (let j = 0; j < 12; j += 4) turn(m, i + j, s, c); }
      mesh.instanceMatrix.needsUpdate = true;
      mesh.boundingSphere = null;
      return;
    }
    if (done.has(g)) return;
    done.add(g);
    const { position, normal } = g.attributes;
    if ((mesh.material as T.Material).userData.flat) g.setAttribute("aFlat", position.clone()).setAttribute("aSide", normal.clone());
    for (let i = 0; i < position.count * 3; i += 3) { const [s, c] = place(position.array, i); turn(normal.array, i, s, c); }
    g.boundingSphere = g.boundingBox = null;
  });
}
/** Os furinhos da mucosa seguem a parede enrolada: o desenho usa a posição de antes da curva. */
function unrolled(m: T.Material) {
  const first = m.onBeforeCompile;
  m.userData.flat = true;
  m.onBeforeCompile = (s, r) => {
    first.call(m, s, r);
    s.vertexShader = s.vertexShader.replace("void main() {", "attribute vec3 aFlat, aSide;\nvoid main() {").replace("#include <project_vertex>", "vRoot=aFlat; vSide=aSide;\n#include <project_vertex>");
  };
  m.customProgramCacheKey = () => "flora-unrolled";
}

export function parede(kind: Wall = "estomago") {
  const spec = specs[kind], kit = new Kit(211 + kind.length), rnd = kit.rnd, wide = 6, k = 1 / (spec.unit ?? 1), womb = kind === "utero", cervix = kind === "coloUtero";
  kit.unit = 1e-3 / k;
  kit.haze = 13;
  kit.back = "#5c302a";
  const [amp, gap] = spec.fold ?? [0, 5], lift = spec.villi ? spec.villi[0] : 0;
  const wave = (y: number, x: number) => { const f = 0.5 + 0.5 * Math.cos(((y + 0.12 * gap * Math.sin(x * 0.7)) / gap) * Math.PI * 2 - 0.35); return amp * (f * f * (3 - 2 * f)) ** (spec.leafy ? 3 : 1) * (0.86 + 0.14 * Math.sin(y * 0.9 + x * 0.4)); };
  const level = wave(0, 0) + lift, top: Depth = (x, y) => wave(y, x) - level + 0.012 * Math.sin(y * 5 + x * 3);
  const total = spec.skin + spec.mucosa, under: Depth = (x, y) => (spec.leafy ? 0.03 * Math.sin(y * 3 + x) - level : top(x, y)) - total, thin: Depth = (x, y) => under(x, y) - spec.thin;
  const floor = -level - total - spec.thin - spec.sub, deep: Depth = (x, y) => (spec.sub ? floor + 0.05 * Math.sin(y * 1.7 + x) : Math.min(thin(x, y), floor + (amp ? 0.35 * wave(y, x) : 0)) + 0.03 * Math.sin(y * 2.3));
  // Em parede fina os nomes ficam mais juntos, para caberem no quadro da primeira parada.
  const near = Math.min(1, Math.max(0.4, (amp + total + spec.thin + spec.sub + spec.coats.reduce((a, c) => a + c[1], 0) + (spec.plates || spec.bone ? 1.4 : 0)) / 4.6));
  // Atrás do corte a parede segue e faz a curva em volta do espaço de dentro.
  const R = bends[kind], W = near > 0.7 ? 13 : 9, lid = new T.Group(), detail = Math.min(260, Math.max(130, Math.round((W * 48) / gap)));
  kit.root.add(lid);
  const both = layers(kit, lid, W, -2.4 * R, 13, amp ? detail : 110), cover = layers(kit, lid, W, 0, 13, 70);
  const layer = (name: string, lo: Depth, hi: Depth, color: string, look: Look, fine = false) => {
    if (!fine) return both(name, lo, hi, color, look);
    cover(name, lo, hi, color, look, "tampa");
    return both(name, lo, hi, color, look, "bloco", true);
  };
  const inner = spec.sub ? "Submucosa" : "Lâmina própria", fine = kind === "bronquio" ? "Músculo liso" : "Muscular da mucosa";

  // ---- mucosa: a linha da luz no corte, com vilosidades, criptas ou dobras
  /** Contorno com dobras menores dos lados: uma prega (`h` para cima) ou uma reentrância (para baixo). */
  const leaf = (y: number, z: number, h: number, half: number, lobe: number, each: number, sway: number): P2[] => {
    const tall = Math.abs(h), n = Math.max(26, Math.round((tall / each) * (Math.abs(y) < 1.5 ? 11 : 6))), side = (s: number, turn: number) => Array.from({ length: n + 1 }, (_, i): P2 => {
      const u = i / n, end = u > 0.9 ? Math.sqrt(Math.max(0, 1 - ((u - 0.9) / 0.1) ** 2)) : 1, foot = 1 + 0.9 * Math.max(0, 1 - u / 0.05);
      return [y + sway * Math.sin(u * 2.6) + s * (half + lobe * (0.5 + 0.5 * Math.sin(((u * tall) / each) * Math.PI * 2 + turn)) ** 1.6) * end * foot, z + u * h];
    });
    return [...side(-1, rnd() * 6), ...side(1, rnd() * 6).reverse()];
  };
  const rim: P2[] = [], tips: number[] = [], arms: { y: number; h: number; w: number; z: number }[] = [];
  if (spec.villi) {
    const [H, B, G] = spec.villi, depth = spec.mucosa - 0.06;
    rim.push([-W, top(0, -W)]);
    for (let n = -Math.round(wide / (B + G)); n <= Math.round(wide / (B + G)); n++) {
      const y = n * (B + G) + (n ? (rnd() - 0.5) * 0.05 : 0), h = n ? H * (0.8 + rnd() * 0.4) : H, w = (B / 2) * (n ? 0.85 + rnd() * 0.3 : 1), z = n ? top(0, y) : -lift, bend = n ? (rnd() - 0.5) * 0.16 : 0;
      arms.push({ y, h, w, z });
      for (let i = 0; i <= 16; i++) { const [f, q] = finger(i / 16); rim.push([y + bend * f * f - w * q, z + f * h]); }
      for (let i = 15; i >= 0; i--) { const [f, q] = finger(i / 16); rim.push([y + bend * f * f + w * q, z + f * h]); }
      // Cripta entre duas vilosidades.
      const c = y + (B + G) / 2, k = 0.016, d = depth * (0.8 + rnd() * 0.2), zc = top(0, c);
      for (const [dy, dz] of [[-k * 1.6, 0], [-k, -d * 0.4], [-k, -d * 0.9], [-k * 0.5, -d], [k * 0.5, -d], [k, -d * 0.9], [k, -d * 0.4], [k * 1.6, 0]] as P2[]) rim.push([c + dy, zc + dz]);
    }
    rim.push([W, top(0, W)]);
  } else if (spec.leafy) {
    rim.push([-W, top(0, -W)]);
    for (let n = -Math.round(wide / gap); n <= Math.round(wide / gap); n++) rim.push(...leaf(n * gap, -amp, n ? amp * (0.62 + 0.5 * rnd()) : amp, 0.05, 0.12, 0.27, n ? (rnd() - 0.5) * 0.16 : 0));
    rim.push([W, top(0, W)]);
  } else if (womb || cervix) {
    // Útero: glândulas em tubo, compridas. Colo: reentrâncias largas e recortadas.
    const [step, B, depth] = spec.pits!;
    rim.push([-W, top(0, -W)]);
    for (let n = -Math.round(wide / step); n <= Math.round(wide / step); n++) { const y = (n + 0.5) * step + (Math.abs(n) > 1 ? (rnd() - 0.5) * step * 0.3 : 0); const from = rim.length, path = leaf(y, top(0, y), -depth * (womb ? 0.93 + 0.1 * rnd() : 0.45 + 0.6 * rnd()), B / 2, womb ? 0.012 : 0.1, womb ? 0.13 : 0.42, (rnd() - 0.5) * (womb ? 0.09 : 0.2)); rim.push(...path); tips.push(from + path.length / 2); }
    rim.push([W, top(0, W)]);
  } else if (spec.pits) {
    const [step, B, depth] = spec.pits, stomach = kind === "estomago";
    rim.push([-W, top(0, -W)]);
    for (let n = -Math.round(wide / step); n <= Math.round(wide / step); n++) {
      const y = (n + 0.5) * step + (Math.abs(n) > 1 ? (rnd() - 0.5) * step * 0.25 : 0), z = top(0, y), d = depth * (0.9 + rnd() * 0.12), b = B / 2, neck = stomach ? 0.24 : 0.06, tail = stomach ? 0.0075 : b, way = (rnd() - 0.5) * step * 0.3;
      for (const s of [-1, 1]) {
        const side: P2[] = [[y + s * (b + 0.02), z], [y + s * b, z - 0.03], [y + s * b * 0.9, z - neck], [y + s * tail * 1.6 + way * 0.3, z - neck - 0.06], ...[0.45, 0.65, 0.85, 0.96].map((f): P2 => [y + s * tail * (stomach ? 1 : 0.96) + way * f, z - d * f]), [y + s * tail * 0.5 + way, z - d]];
        rim.push(...(s < 0 ? side : side.reverse()));
      }
    }
    rim.push([W, top(0, W)]);
  } else for (let i = 0; i <= 720; i++) { const y = mix(-W, W, i / 720); rim.push([y, top(0, y)]); }
  // Por baixo do epitélio de muitas camadas há papilas; no simples a linha é paralela.
  const papilla = (y: number) => (spec.thick ? 0.5 + 0.5 * Math.cos((y / (0.24 * k)) * Math.PI * 2 + Math.sin(y * 2)) : 0), base = offset(rim, (p) => spec.skin * (1 - 0.42 * papilla(p[0])));
  const wet = spec.tone ?? "#e9a79c", flesh = "#f1c7ba", skin = spec.thick ? "#d98a92" : "#dc8f98";
  const lining = layer(spec.villi || spec.pits ? "Mucosa" : "Epitélio", (x, y) => top(x, y) - spec.skin, top, wet, { grain: spec.thick ? 7 : 5, tone: 0.1, bump: 0.18, rough: 0.36, soft: 0.55, gloss: 0.45, pebble: spec.villi || spec.pits ? undefined : [0.02 * k, 0.35, 0.18], holes: spec.pits ? [spec.pits[0], kind === "estomago" ? 0.24 : 0.17, 0.62] : spec.villi ? [0.13, 0.17, 0.5] : undefined }, true);
  if (spec.villi || spec.pits) unrolled(lining);
  layer(womb ? "Camada que descama" : "Lâmina própria", under, (x, y) => top(x, y) - spec.skin, womb ? "#eeb0a6" : flesh, { grain: 7, tone: 0.1, bump: 0.2, soft: 0.5, lines: ["y", 0.05, 0.14] }, true);
  if (spec.villi || spec.pits) kit.add(cervix ? "Muco" : womb ? "Luz da glândula" : "Luz da cripta", sheet([...Array.from({ length: 121 }, (_, i): P2 => { const y = mix(-W, W, i / 120); return [y, top(0, y)]; }), ...Array.from({ length: 121 }, (_, i): P2 => { const y = mix(W, -W, i / 120); return [y, under(0, y)]; })], 0.002), cervix ? kit.matter("#cfe0e4", { both: true, soft: 0.8, gloss: 0.6, rough: 0.2, grain: 4, tone: 0.06 }) : kit.matter(womb ? "#8a454b" : "#5a262c", { both: true, soft: 0.2 }));
  const low = Array.from({ length: 121 }, (_, i): P2 => { const y = mix(W, -W, i / 120); return [y, under(0, y)]; });
  if (womb) {
    // Endométrio: em cima, a camada que cresce e descama; no fundo, a que fica e refaz a outra.
    const split = (y: number) => under(0, y) + 0.36 + 0.02 * Math.sin(y * 4), look = { both: true, grain: 9, tone: 0.14, bump: 0.2, soft: 0.45, dots: [0.02, 0.24] as P2 };
    // Uma tira de tecido entre cada par de glândulas: uma figura só, com todas, demoraria demais para montar.
    const strips = (x: number, clip: (p: P2) => P2) => [0, ...tips].map((a, i) => { const part = base.slice(a, (tips[i] ?? base.length - 1) + 1).map(clip), y0 = part[0][0], y1 = part[part.length - 1][0]; return { g: sheet([...part, [y1, under(0, y1)], [y0, under(0, y0)]], x) }; });
    kit.joined("Camada que descama", strips(0.004, (p) => p), kit.matter("#eeb0a6", look));
    kit.joined("Camada que fica", strips(0.0045, (p) => [p[0], Math.min(p[1], split(p[0]))]), kit.matter("#cf7f80", look));
    kit.mark("Camada que descama", 0.01, 0.85, -0.62);
    kit.mark("Camada que fica", 0.01, 1.5, under(0, 1.5) + 0.17);
  } else kit.add("Lâmina própria", sheet([...base, ...low], 0.004), kit.matter(flesh, { both: true, grain: 8, tone: 0.12, bump: 0.2, soft: 0.45, lines: ["y", 0.04, 0.16] }));
  kit.add("Epitélio", band(rim, base, 0.006), kit.matter(skin, { both: true, grain: 14, tone: 0.12, bump: 0.15, soft: 0.4 }));
  // No caminho do ar o forro tem uma franja de cílios, com uma película de muco por cima.
  if (spec.plates || spec.bone) {
    const tips = offset(rim, -0.009);
    kit.add("Cílio", band(tips, rim, 0.007), kit.matter("#f9e4da", { both: true, grain: 30, soft: 0.6, gloss: 0.3, lines: ["z", 0.0016, 0.3] }));
    kit.add("Muco", band(offset(rim, -0.015), tips, 0.008), kit.matter("#cfe3e6", { both: true, soft: 0.7, gloss: 0.8, rough: 0.2, grain: 12 }));
    kit.mark("Mucosa", 0.01, 0.5, under(0, 0.5) + spec.mucosa * 0.5);
    kit.mark("Cílio", 0.012, -0.45, top(0, -0.45) + 0.005);
  }
  // Núcleos das células, do tamanho certo, perto da chegada.
  const cores: Item[] = [], cups: Item[] = [], cup = kind === "grosso" ? 0.34 : spec.villi ? 0.12 : kind === "traqueia" || kind === "nasal" || kind === "bronquio" ? 0.16 : 0;
  walk(rim, 0.0062 * k, (p, n) => {
    const d = Math.hypot(p[0], p[1]);
    if (d > k) return;
    const put = (f: number, s: P3) => cores.push({ p: [0.007, p[0] + n[0] * f + (rnd() - 0.5) * 0.002, p[1] + n[1] * f], x: [0, n[0], n[1]], s: [s[0] * k, s[1] * k, s[2] * k], c: vary("#ffffff", 0.2, rnd) });
    if (spec.thick || spec.skin > 0.055) { const rows = spec.thick ? 14 : 5; for (let k = 0; k < rows; k++) if (rnd() < 0.5) put(spec.skin * (1 - 0.42 * papilla(p[0])) * ((k + 0.6 + rnd() * 0.3) / rows), k < rows * 0.35 ? [0.0014, 0.0034, 0.0034] : [0.0032, 0.0028, 0.0028]); }
    else if (rnd() < cup) cups.push({ p: [0.0075, p[0] + n[0] * spec.skin * 0.36, p[1] + n[1] * spec.skin * 0.36], x: [0, n[0], n[1]], s: [spec.skin * 0.34, 0.0036, 0.0036] });
    else put(spec.skin * (0.6 + rnd() * 0.18), [0.0046, 0.0024, 0.0024]);
  });
  kit.crowd("Núcleo da célula", (fine) => new T.SphereGeometry(1, fine ? 8 : 5, fine ? 5 : 3), kit.matter("#6a4aa6", { soft: 0.5, grain: 60 }), cores, 0.2 * k);
  if (cups.length) kit.crowd("Célula caliciforme", (fine) => new T.SphereGeometry(1, fine ? 10 : 5, fine ? 8 : 4), kit.matter("#cfe3ee", { soft: 0.7, gloss: 0.3 }), cups, 0.2);

  if (spec.villi) {
    // Vilosidades inteiras atrás do corte.
    const [H, B] = spec.villi, body = (up: number, round: number) => surface(up, round, (u, v) => { const [f, q] = finger(u), a = v * Math.PI * 2; return [Math.cos(a) * q * 0.52, -Math.sin(a) * q * 0.43, f]; });
    const near: Item[] = [], mid: Item[] = [], stem = (x: number, y: number, wide: number): Item => ({ p: [x, y, top(x, y) - 0.03], spin: 0, s: [B * wide * (0.85 + rnd() * 0.35), B * wide * (0.85 + rnd() * 0.35), H * (0.75 + rnd() * 0.45)], c: vary("#ffffff", 0.14, rnd) });
    for (const [y, q] of honeycomb(5.6, 2.1, 0.235, 0.45, rnd)) if (q < 2.01) (q > 0.8 && Math.abs(y) < 2.4 ? near : mid).push(stem(q - 2.1, y, 1));
    const far = honeycomb(9.5, 8.5, 0.48, 0.5, rnd).filter(([, q]) => q > -5).map(([y, q]) => stem(q - 12.7, y, 1.75));
    const coat = kit.matter("#e79a93", { both: true, grain: 9, tone: 0.1, bump: 0.12, rough: 0.34, soft: 0.65, gloss: 0.45, pebble: [0.016, 0.3, 0.16] });
    kit.many("Vilosidade", body(10, 10), coat, near);
    kit.many("Vilosidade", body(4, 5), coat, mid);
    kit.many("Vilosidade", body(3, 4), coat, far);
    kit.joined("Vilosidade", arms.map(({ y, h, w, z }) => ({ g: surface(11, 8, (u, v) => { const [f, q] = finger(u), a = v * Math.PI; return [-Math.sin(a) * q * w * 0.9, y + Math.cos(a) * q * w, z + f * h]; }) })), coat);
    // Dentro de cada uma: capilares e, no meio, o vaso que recolhe a gordura.
    const red: { g: T.BufferGeometry }[] = [], blue: { g: T.BufferGeometry }[] = [], milk: { g: T.BufferGeometry }[] = [];
    for (const { y, h, w, z } of arms) {
      if (Math.abs(y) > 2.6) continue;
      const r = w - spec.skin - 0.012, at = (s: number, f: number): P3 => [0.009, y + s * r * (1 - 0.18 * f) * Math.sqrt(1 - Math.max(0, (f - 0.72) / 0.28) ** 2 * 0.9), z + f * h * 0.97 - 0.02 * f];
      red.push({ g: tube(curve([[0.008, y - r, z - 0.32], at(-1, 0), at(-1, 0.4), at(-0.95, 0.75), at(-0.4, 0.93)], 12), 0.0055, 4) });
      blue.push({ g: tube(curve([[0.008, y + r, z - 0.32], at(1, 0), at(1, 0.4), at(0.95, 0.75), at(0.4, 0.93)], 12), 0.0065, 4) });
      for (let k = 1; k < 7; k++) red.push({ g: tube(curve([at(-1, k * 0.13), [0.013, y - r * 0.3, z + h * (k * 0.13 + 0.03)], [0.013, y + r * 0.3, z + h * (k * 0.13 + 0.01)], at(1, k * 0.13 + 0.03)], 8), 0.0028, 4) });
      milk.push({ g: tube(curve([[0.004, y + 0.01, z - 0.3], [0.006, y, z], [0.006, y + 0.006, z + h * 0.45], [0.006, y, z + h * 0.84]], 12), 0.0125, 8) });
    }
    kit.joined("Capilar", red, kit.matter("#de463f", { gloss: 0.4, soft: 0.5 }));
    kit.joined("Capilar", blue, kit.matter("#7a4a90", { gloss: 0.4, soft: 0.5 }));
    kit.joined("Vaso lactífero", milk, kit.matter("#f4e9b4", { gloss: 0.4, soft: 0.7 }));
    kit.mark("Vilosidade", -0.35, -1.6, top(-0.35, -1.6) + H * 0.8);
    const home = arms.find((a) => Math.abs(a.y) < 0.01)!;
    kit.mark("Vaso lactífero", 0.02, home.y, home.z + home.h * 0.4);
    kit.mark("Capilar", 0.02, home.y - home.w + spec.skin + 0.012, home.z + home.h * 0.62);
  }

  // ---- camadas de fora
  if (spec.thin) layer(fine, thin, under, "#b5554f", { grain: 9, tone: 0.12, soft: 0.35, lines: ["y", 0.03, 0.35] });
  if (spec.sub || (amp && !spec.leafy)) layer(inner, deep, thin, "#f2d3c4", { grain: 5, tone: 0.1, bump: 0.25, soft: 0.45, lines: ["y", 0.06, 0.16] });
  const at = (f: number, y: number): P2 => [y, mix(deep(0, y), thin(0, y), f)];
  wool(kit, "Colágeno", spec.villi ? 215 : 330, () => { const y = kit.between(-6, 6), f = rnd(), p = at(0.06 + f * 0.88, y); return [-0.16, 0, 0.16].every((q) => p[1] < under(0, y + q) - 0.05) ? p : null; }, { long: 0.24, thin: 0.008, color: "#fbe6da", swirl: 1.1 });
  let z = 0;
  // As pregas são da mucosa: quanto mais para fora, mais lisa a parede.
  const whole = spec.coats.reduce((a, c) => a + c[1] + 0.025, 0) + (spec.bone ? 1.5 : 0) + 0.16;
  const under2 = (d: number): Depth => (x, y) => mix(deep(x, y), floor + 0.1 * amp, 0.94 * smooth(d / whole)) - d + 0.03 * Math.sin(y * 1.1 + d * 3);
  const names = { l: "Músculo longitudinal", c: "Músculo circular", o: "Músculo cruzado" };
  // No estômago o quadro é mais para dentro: mais acima, o nome do músculo ficaria atrás do cartão.
  const high = kind === "estomago" ? 0.3 : 1.5;
  spec.coats.forEach(([way, thick, name, tint], i) => {
    const color = new T.Color(tint ?? (spec.striated ? "#a8423c" : "#c4665f")).multiplyScalar(1 - i * 0.08).getStyle(), a = z, look = { grain: 7, tone: 0.12, bump: 0.16, rough: 0.6, soft: 0.35, ...(way === "c" ? { dots: [spec.striated ? 0.05 : 0.03, 0.42] as P2, lines: ["x", 0.06, 0.2] as ["x", number, number] } : { lines: [way === "l" ? "y" : "z", 0.045, 0.4] as ["y" | "z", number, number] }) };
    layer(name ?? names[way], under2(a + thick), a ? under2(a) : deep, color, look);
    kit.mark(name ?? names[way], 0.02, (high - i * 0.9) * near, under2(a + thick / 2)(0, (high - i * 0.9) * near));
    z += thick + 0.025;
    if (!spec.unit) return;
    // Parede grossa: feixes que se cruzam em todas as direções, cortados de topo, de lado e de través.
    const looks = [{ dots: [0.024, 0.34] as P2 }, { lines: ["y", 0.04, 0.4] as ["y", number, number] }, { lines: ["z", 0.04, 0.36] as ["z", number, number] }], groups: { g: T.BufferGeometry; c: T.Color }[][] = [[], [], []], mid = -(a + thick / 2), stretch = tint ? 3 : 1.9;
    packed(honeycomb(wide / stretch, thick / 2 - 0.12, 0.3, 0.7, rnd), 0.3, { n: 12, gap: 0.03, soft: 2 }).forEach((o) => {
      const outline = o.r.map((r, q): P2 => { const t = (q / o.r.length) * Math.PI * 2, y = (o.at[0] + Math.cos(t) * r) * stretch; return [y, under2(0)(0, y) + mid + o.at[1] + Math.sin(t) * r]; }), muscle = !tint || rnd() < 0.3;
      groups[Math.floor(rnd() * 3)].push({ g: sheet(outline, 0.003), c: vary(muscle && tint ? "#dba095" : "#ffffff", tint ? 0.07 : 0.13, rnd) });
    });
    groups.forEach((g, n) => { if (g.length) kit.joined(name ?? names[way], g, kit.matter(tint ? "#e4bba6" : "#c96a62", { both: true, grain: 7, tone: 0.12, bump: 0.16, rough: 0.6, soft: 0.35, ...looks[n] })); });
  });
  if (spec.plates) {
    // Cartilagem: anéis em C na traqueia, placas soltas no brônquio.
    const rings = spec.plates === "aneis", list: { g: T.BufferGeometry; c: T.Color }[] = [], front: typeof list = [], rind: typeof list = [], seat: Item[] = [], den: Item[] = [], half = rings ? 1.75 : 1.2, th = rings ? 0.55 : 0.34, mid = -th - 0.12;
    for (let n = -3; n <= 3; n++) {
      const y0 = n * (rings ? 4.7 : 3.1) + (rings ? 0 : 0.5 * Math.sin(n * 3)), z0 = deep(0, y0) + mid + (rings ? 0 : 0.12 * Math.sin(n * 2.2)), o = { at: [y0, z0] as P2, r: Array.from({ length: 56 }, (_, k) => { const a = (k / 56) * Math.PI * 2, c = Math.abs(Math.cos(a)) / half, s = Math.abs(Math.sin(a)) / th; return 1 / (c ** 3.4 + s ** 3.4) ** (1 / 3.4); }) };
      list.push({ g: strand(o, -2.4, 0.004, { dome: 0.012 }), c: vary("#ffffff", 0.05, rnd) });
      front.push({ g: strand(o, 0.004, 2.4, { dome: 0.012 }), c: vary("#ffffff", 0.05, rnd) });
      rind.push({ g: strand({ at: o.at, r: o.r.map((r) => r + 0.045) }, -2.4, 0.001, { dome: 0 }), c: vary("#ffffff", 0.05, rnd) });
      // No miolo as células são redondas e ficam em grupinhos, os grupos isógenos; perto da capa são achatadas e ficam sozinhas.
      if (Math.abs(n) < 2) for (const [a, b] of honeycomb(half, th, rings ? 0.105 : 0.09, 0.6, rnd)) {
        const deepness = (Math.abs(a) / half) ** 3.4 + (Math.abs(b) / th) ** 3.4, tint = vary("#ffffff", 0.25, rnd);
        if (deepness > 0.93) continue;
        if (deepness > 0.5) { const up = (Math.abs(a) / half) ** 2.4 / half > (Math.abs(b) / th) ** 2.4 / th; seat.push({ p: [0.016, y0 + a, z0 + b], s: up ? [0.003, 0.005, 0.012] : [0.003, 0.012, 0.005], c: tint }); continue; }
        const count = 2 + Math.floor(rnd() * 3), turn = rnd() * Math.PI, ring = count === 2 ? 0.0105 : count === 3 ? 0.0125 : 0.0145;
        den.push({ p: [0.0135, y0 + a, z0 + b], s: [0.0025, ring + 0.017, ring + 0.017], c: tint });
        for (let i = 0; i < count; i++) { const t = turn + (i / count) * Math.PI * 2; seat.push({ p: [0.0165, y0 + a + Math.cos(t) * ring, z0 + b + Math.sin(t) * ring], s: [0.003, 0.0088, 0.0088], c: tint }); }
      }
    }
    const gel = { grain: 2.4, tone: 0.05, bump: 0.06, rough: 0.34, soft: 0.6, gloss: 0.35 };
    kit.joined("Cartilagem hialina", list, kit.matter("#c9dbe3", gel));
    kit.joined("Cartilagem hialina", front, kit.matter("#c9dbe3", gel), lid);
    kit.joined("Pericôndrio", rind, kit.matter("#dcb7a8", { grain: 5, tone: 0.1, soft: 0.5 }));
    kit.many("Matriz da cartilagem", new T.SphereGeometry(1, 9, 4).rotateZ(Math.PI / 2), kit.matter("#a9bfdc", { soft: 0.6 }), den);
    kit.many("Condrócito", new T.SphereGeometry(1, 7, 4).rotateZ(Math.PI / 2), kit.matter("#5b64a4", { soft: 0.5 }), seat);
    kit.mark("Cartilagem hialina", 0.02, -0.7 * near, deep(0, -0.7 * near) + mid);
    z = th * 2 + 0.25;
    layer(rings ? "Tecido conjuntivo" : "Tecido conjuntivo", under2(z), deep, "#efc9ba", { grain: 4, tone: 0.12, bump: 0.25, soft: 0.45, lines: ["y", 0.07, 0.2] });
  }
  if (spec.bone) {
    layer("Osso", under2(1.5), deep, "#ead9b6", { grain: 5, tone: 0.1, bump: 0.2, rough: 0.6, soft: 0.35, dots: [0.16, 0.12] });
    kit.mark("Osso", 0.02, -1.6 * near, deep(0, -1.6 * near) - 0.7);
    z = 1.5;
  }
  // A adventícia é tecido frouxo: não acaba numa linha, mistura-se com o que há em volta.
  // A serosa é a última camada: os vasos e a gordura da parede ficam por dentro dela, num tecido fino.
  const loose = spec.coat === "Adventícia", bag = spec.coat === "Serosa" ? 0.38 * Math.max(0.45, near) : 0, out = bag ? 0.07 : 0.16, size = Math.max(0.45, near);
  const ridge = (x: number, y: number) => (bag ? [[3.4, 0.24], [4.2, 0.3]].reduce((a, [q, r]) => Math.max(a, 1.5 * r * size * Math.exp(-(((y - q - 0.5 * Math.sin(x * 0.45)) / (1.25 * r * size)) ** 2))), 0) : 0);
  if (bag) {
    const lo: Depth = (x, y) => under2(z + bag)(x, y) - ridge(x, y);
    layer("Tecido conjuntivo", lo, under2(z), "#efc4b0", { grain: 4, tone: 0.12, bump: 0.25, soft: 0.5, lines: ["y", 0.06, 0.24] });
    const room = bag * 0.4, fat: { g: T.BufferGeometry; c: T.Color }[] = [];
    for (let y = -5.4; y < 5.4; y += kit.between(0.5, 1.3) * size) {
      if ([-1.25, 1.25, 1.75].some((q) => Math.abs(y - q * size) < 0.62 * size) || ridge(0, y) > 0.05) continue;
      const long = kit.between(0.26, 0.5) * size, at: P2 = [y, under2(z + bag * 0.5)(0, y)];
      fat.push({ g: strand({ at, r: Array.from({ length: 18 }, (_, i) => { const a = (i / 18) * Math.PI * 2; return 1 / Math.hypot(Math.cos(a) / long, Math.sin(a) / room); }) }, -0.6, 0.004, { dome: 0.1 }), c: vary("#ffffff", 0.1, rnd) });
    }
    kit.joined("Gordura", fat, kit.matter("#f7d47e", { pebble: [0.09 * k, 0.7, 0.24], soft: 0.7, gloss: 0.08, rough: 0.68, grain: 1.2, tone: 0.1 }));
    z += bag;
  }
  const outer: Depth = (x, y) => under2(z + out)(x, y) - ridge(x, y), belly: Depth = (x, y) => under2(z)(x, y) - ridge(x, y);
  layer(spec.coat, outer, belly, /Serosa|Perim/.test(spec.coat) ? bag ? "#fbe6dc" : "#f0cdbf" : loose ? "#e6b6a3" : "#efd3b8", { grain: 3, tone: 0.1, bump: 0.12, rough: 0.28, soft: 0.55, gloss: /Serosa|Perim/.test(spec.coat) ? 0.4 : 0.15, lines: ["y", 0.05, loose ? 0.24 : 0.12] });
  kit.mark(spec.coat, 0.02, 0.4 * near, under2(z + (loose ? 0.4 * near : out / 2))(0, 0.4 * near));
  // No estômago cabem na tela a face de dentro, com os furinhos das glândulas, e as três camadas de músculo.
  kit.middle = [0, 0, kind === "estomago" ? -2.45 : under2(z + out)(0, 0) / 2 + (kind === "traqueia" ? 0.62 : 0)];

  // Vasos: os maiores correm por fora e na submucosa e mandam ramos para dentro.
  // Onde há serosa eles correm logo por dentro dela e fazem um relevo.
  const sit = (r: number) => (bag ? r * 0.96 : -r * 0.55);
  const pipe = (y: number, r: number, color: string, name: string) => {
    const run = (x0: number, x1: number) => tube(Array.from({ length: 26 }, (_, i): P3 => { const x = mix(x0, x1, i / 25); return [x, y + 0.5 * Math.sin(x * 0.45), outer(x, y) + sit(r)]; }), r, 12), m = kit.matter(color, { gloss: 0.6, soft: 0.45, rough: 0.3 });
    kit.joined(name, [{ g: run(-13, 0.01) }, ...[-9.5, -5.4].map((x, i) => ({ g: tube(curve([[x, y + 0.5 * Math.sin(x * 0.45), outer(x, y) + sit(r)], [x + 0.7, y - 1.5, outer(x, y - 1.5) + (bag ? r * 0.3 : -r * 0.4)], [x + 1.6, y - 3 - i * 0.4, outer(x, y - 3) + (bag ? r * 0.2 : -r * 0.1)], [x + 2, y - 4.4, outer(x, y - 4.4) + 0.12]], 22), (k) => r * (0.5 - 0.3 * k), 8) }))], m);
    kit.add(name, run(0, 13), m, lid);
  };
  if (!spec.bone) { const s = bag ? size : 1; pipe(3.4, 0.24 * s, "#d8463d", "Artéria"); pipe(4.2, 0.3 * s, "#5d4a8c", "Veia"); }
  const skirt = outer, thin2 = bag ? 0.62 : 1, beads = spec.bone ? [] : [{ y: 1.25 * near, r: 0.17 * size * thin2, vein: false }, { y: 1.25 * near + 0.5 * size, r: 0.21 * size * thin2, vein: true }], drop = (r: number, f: number) => (bag ? out + bag * 0.5 : -r * f);
  vessels(kit, beads.map(({ y, r, vein }) => ({ at: [y, skirt(0, y) + drop(r, 0.8)] as P2, r, vein, back: [[-3, y + 0.7, skirt(0, y + 0.7) + drop(r, 0.6)], [-1, y + 0.1, skirt(0, y + 0.1) + drop(r, 0.7)]] as P3[] })));
  const cuts: { at: P2; r: number; vein?: boolean }[] = [], n = spec.vessels ?? 10;
  for (let i = 0; i < n; i++) { const y = -5.4 + (10.8 * (i + 0.2 + rnd() * 0.4)) / n, r = (spec.vessels ? 0.05 : 0.06) + rnd() * 0.05, room = thin(0, y) - deep(0, y); cuts.push(spec.sub ? { at: at(0.3 + 0.4 * rnd(), y), r: Math.min(r, room * 0.3), vein: i % 2 > 0 } : { at: [y, top(0, y) - spec.skin - spec.mucosa * (0.45 + 0.4 * rnd())], r: Math.min(r, spec.mucosa * 0.16), vein: i % 2 > 0 }); }
  vessels(kit, cuts);
  const pick = (vein: boolean, y: number) => cuts.filter((c) => !!c.vein === vein).reduce((a, b) => (Math.abs(b.at[0] - y) < Math.abs(a.at[0] - y) ? b : a));
  for (const [label, c] of [["Artéria", pick(false, -0.8 * near)], ["Veia", pick(true, 1.1 * near)]] as const) kit.mark(label, 0.03, c.at[0], c.at[1]);
  if (womb) {
    // Artérias espirais: sobem do músculo, enroladas como molas, e alimentam a camada que descama.
    const coils: { g: T.BufferGeometry; c?: T.Color }[] = [], first = under(0, 0);
    for (let n = -4; n <= 4; n++) {
      const y0 = n * 1.24 + 0.42 + (n ? (rnd() - 0.5) * 0.3 : 0), z0 = first - 0.75, z1 = -0.3 - 0.25 * rnd(), turns = 7 + Math.round(rnd() * 3), path = Array.from({ length: 170 }, (_, i): P3 => { const f = i / 169, wide = 0.052 * smooth(f / 0.35) * (1 - 0.35 * f), t = f * turns * Math.PI * 2; return [0.024 + wide * 0.6 * (1 + Math.cos(t)), y0 + wide * Math.sin(t) + 0.05 * Math.sin(f * 5 + n), mix(z0, z1, f)]; });
      coils.push({ g: tube(path, (f) => 0.021 * (1 - 0.45 * f), 7), c: vary("#ffffff", 0.08, rnd) });
      for (const s of [-1, 0, 1]) coils.push({ g: tube(curve([path[169], [0.02, y0 + s * 0.07, z1 + 0.1], [0.012, y0 + s * 0.13, Math.min(-0.03, z1 + 0.24)]], 10), 0.0045, 5) });
      if (!n) kit.mark("Artéria espiral", 0.07, path[75][1], path[75][2]);
    }
    kit.joined("Artéria espiral", coils, kit.matter("#d8463d", { gloss: 0.4, soft: 0.45 }));
  }
  if (spec.leafy) kit.mark("Prega da tuba", 0.01, gap * 1.02, -amp * 0.55);
  if (spec.glands) {
    const list = Array.from({ length: spec.glands }, (_, i) => { const y = -4.6 + (9.2 * (i + 0.5)) / spec.glands! + 0.4 * (rnd() - 0.5), c = spec.sub ? at(0.55, y) : [y, top(0, y) - spec.skin - spec.mucosa * 0.55] as P2; return { at: c, size: Math.min(0.32, (spec.sub || spec.mucosa) * 0.36), to: [y + 0.3, top(0, y + 0.3) - spec.skin * 0.4] as P2 }; });
    glands(kit, "Glândula de muco", list, "#b98bc0", 0.05);
    const g = list.reduce((a, b) => (Math.abs(b.at[0] - 1.6) < Math.abs(a.at[0] - 1.6) ? b : a));
    kit.mark("Glândula de muco", 0.05, g.at[0], g.at[1]);
  }
  // Entre as camadas de músculo, os gânglios que comandam o movimento do tubo.
  if (spec.sub && spec.coats.length) {
    const first = spec.coats.length > 2 ? spec.coats[0][1] + spec.coats[1][1] + 0.04 : spec.coats[0][1] + 0.012, knots: Item[] = [], cells: Item[] = [];
    for (let i = -7; i <= 7; i++) { const y = i * 0.83 + 0.3 * Math.sin(i * 2.1), zz = under2(first)(0, y); knots.push({ p: [0, y, zz], s: [0.03, 0.15 + 0.05 * Math.sin(i), 0.045] }); for (let k = 0; k < 5; k++) cells.push({ p: [0.028, y + (k - 2) * 0.045, zz + 0.012 * Math.sin(k * 3 + i)], s: [0.008, 0.014, 0.014] }); }
    const nerves = kind === "boca" ? "Nervo" : "Plexo nervoso";
    kit.many(nerves, blob([1, 1, 1], 0.1, 3, 14, 10), kit.matter("#f0cf62", { soft: 0.6, grain: 9 }), knots);
    if (kind !== "boca") kit.many("Neurônio", new T.SphereGeometry(1, 8, 6), kit.matter("#8a5fb8", { soft: 0.5 }), cells);
    kit.mark(nerves, 0.04, knots[6].p[1], knots[6].p[2]);
  }
  if (kind === "estomago") kit.mark("Mucosa", -0.6, -1.75, top(-0.6, -1.75) + 0.01);
  kit.mark("Epitélio", 0.01, -0.02, -spec.skin * 0.4);
  if (!womb) kit.mark("Lâmina própria", 0.01, 0.62 * near, under(0, 0.62 * near) + spec.mucosa * 0.25);
  if (spec.thin) kit.mark(fine, 0.01, -0.9 * near, under(0, -0.9 * near) - spec.thin / 2);
  if (spec.sub) kit.mark("Submucosa", 0.01, 0.95 * near, mix(deep(0, 0.95 * near), thin(0, 0.95 * near), 0.6));
  if (spec.pits) kit.mark(kind === "estomago" ? "Glândula do estômago" : womb ? "Glândula do útero" : cervix ? "Reentrância do canal" : "Cripta", 0.01, spec.pits[0] * 0.5, top(0, 0) - spec.pits[2] * (cervix ? 0.35 : 0.55));
  retreat(kit, lid);
  roll(kit.root, R);

  // O que fica em volta do órgão: tecido frouxo e, onde há, gordura. Chega junto com o corte; no começo a capa ainda é vista de fora.
  const beside = new T.Group(), serous = /Serosa|Perim/.test(spec.coat), edge = (y: number) => skirt(0, y) - (bag ? 0.16 * size : serous ? 0.09 : 0), fat = padded.includes(kind);
  kit.root.add(beside);
  kit.lids.push((open) => { beside.visible = open > 0.02; beside.scale.x = Math.max(1e-3, open); beside.position.x = -13 * (1 - open); });
  const bed = (lo: (y: number) => number, hi: (y: number) => number, x: number) => slab((u, v, w) => { const y = mix(-W, W, v); return [mix(-13, x, u), y, mix(lo(y), hi(y), w)]; }, 1, 110, 1);
  kit.add("Tecido conjuntivo", bed((y) => edge(y) - 34, edge, -0.02), kit.matter("#e2ae9c", { rough: 0.85, grain: 1.8, tone: 0.18, bump: 0.3, soft: 0.5, lines: ["y", 0.1, 0.24] }), beside);
  // Entre dois órgãos da barriga sobra só uma fresta molhada; o vizinho também tem a sua capa lisa.
  if (serous) kit.add("Peritônio", bed((y) => edge(y) - 0.07, edge, 0), kit.matter("#f3d5c8", { grain: 3, tone: 0.08, soft: 0.6, gloss: 0.7, rough: 0.28 }), beside);
  const roof = (y: number) => edge(y) - 0.14 - (bag ? 0 : 0.55 * smooth((1.4 - Math.abs(y - 3.8)) / 0.5)) - (spec.bone || bag ? 0 : 0.36 * size * smooth((0.75 * size - Math.abs(y - 1.25 * near - 0.25 * size)) / (0.3 * size)));
  if (fat) {
    const lobes = packed(honeycomb(W, 11, 1.95, 0.75, rnd).map(([y, q]): P2 => [y, edge(y) - 11.2 + q]), 1.4, { n: 14, gap: 0.09, soft: 2 }).filter((o) => o.at[1] < roof(o.at[0]) - 0.3);
    for (const o of lobes) o.r = o.r.map((r, i) => { const a = (i / o.r.length) * Math.PI * 2; let q = r; while (q > 0.1 && o.at[1] + Math.sin(a) * q > roof(o.at[0] + Math.cos(a) * q)) q -= 0.05; return q; });
    kit.joined("Gordura", lobes.map((o) => ({ g: strand(o, -1.5, -0.02, { dome: 0.13 }), c: vary("#ffffff", 0.12, rnd) })), kit.matter("#f7d47e", { pebble: [0.1 * k, 0.7, 0.24], soft: 0.7, gloss: 0.08, rough: 0.68, grain: 1.2, tone: 0.1 }), beside);
    const far = (o: { at: P2 }) => Math.hypot(o.at[0] + 1.3, o.at[1] - edge(-1.3) + 1.7), [y, q] = lobes.reduce((a, b) => (far(b) < far(a) ? b : a)).at;
    kit.mark("Gordura", 0.14, y, q);
  }
  kit.joined("Colágeno", Array.from({ length: fat ? 130 : 210 }, () => {
    const y = kit.between(-W, W), a = (rnd() - 0.5) * 1.7, l = kit.between(0.5, 1.5) * Math.max(0.6, near), d = 0.25 + 9 * rnd() ** 1.5, q = roof(y) - d * 1.5, w = 0.12 * (rnd() - 0.5);
    return { g: tube(curve([[0, y - Math.cos(a) * l, q - Math.sin(a) * l], [0.02, y, q + w], [0, y + Math.cos(a) * l, q + Math.sin(a) * l]].map(([x, u, v]): P3 => [x, u, Math.min(v, roof(u))]), 7), kit.between(0.008, 0.026) * Math.max(0.5, near), 4, { cap: 0 }), c: vary("#ffffff", 0.18, rnd) };
  }), kit.matter("#f7ddd0", { rough: 0.75, soft: 0.6, grain: 6 }), beside);
  if (loose) kit.joined("Colágeno", Array.from({ length: 170 }, (_, i) => {
    const y = kit.between(-5.5, 5.5), l = kit.between(0.25, 0.9) * Math.max(0.6, near), a = (rnd() - 0.5) * 1.1, d = kit.between(-out, 0.75 * near), w = 0.09 * near;
    return { g: tube(curve(Array.from({ length: 6 }, (_, k): P3 => { const f = k / 5 - 0.5, v = y + Math.cos(a) * l * f * 2; return [0.012, v, Math.min(edge(v) + out - 0.02, edge(v) - d + Math.sin(a) * l * f * 2 + w * Math.sin(f * 7 + i))]; }), 12), kit.between(0.006, 0.016) * Math.max(0.5, near), 4, { cap: 0 }), c: vary("#ffffff", 0.2, rnd) };
  }), kit.matter("#f3d3c4", { rough: 0.8, soft: 0.6, grain: 6 }), beside);
  const spot = -1.25 * near, rank = (name: string) => { const i = (kind === "estomago" ? stomachOrder : order).indexOf(name); return i < 0 ? order.length : i; };
  if (!fat && !spec.bone && spec.coat !== "Tecido conjuntivo") kit.mark("Tecido conjuntivo", 0.03, spot, edge(spot) - 1.1 * near);
  kit.marks.sort((a, b) => rank(a.name) - rank(b.name));
  return kit;
}
