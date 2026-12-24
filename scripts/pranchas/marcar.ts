/**
 * Calcula, sobre cada prancha, o ponto de cada estrutura do atlas 2D: o lugar em que a peça do boneco mais aparece.
 * O que não aparece fica com o lugar projetado e a marca de escondido.
 */
import { Box3, Vector3 } from "three";
import { targets, type Target } from "./alvos";
import { closeStomach, dress, female, give, H, load, look, pieces, spot, W, whoIsWhere, type Piece } from "./desenhar";
import { recipes } from "./gerar";
import type { Side, Stratum } from "./receitas";

/** Lugares que o boneco não tem como peça, em milímetros (x negativo é a direita da pessoa). `of`: peça que se vê ali. */
type Hand = { at: [number, number, number]; of?: RegExp; views?: "a" | "p" | "ap" };
const byHand: Record<string, Hand> = {
  // pele: vale para o corpo todo ou fica dentro dela
  skin: { at: [66, 1398, 90], of: /./ },
  "abdominal-region": { at: [62, 1078, 110], of: /./, views: "a" },
  "acromial-region": { at: [-166, 1408, 0], of: /./ },
  "axillary-region": { at: [-142, 1335, 40], views: "a" },
  epidermis: { at: [216, 1238, 40], of: /./ },
  dermis: { at: [226, 1178, 40] },
  hypodermis: { at: [104, 720, 60] },
  "hair-follicle": { at: [44, 1664, 60] },
  "sebaceous-gland": { at: [158, 1396, 40] },
  "sweat-gland": { at: [282, 812, 60], views: "a" },
  "plantar-region": { at: [-74, 6, 0], views: "p" },
  // as três partes do osso do quadril
  ilium: { at: [-98, 966, 0], of: /^hip bone/i },
  ischium: { at: [-54, 818, 0], of: /^hip bone/i },
  pubis: { at: [-28, 852, 40], of: /^hip bone/i, views: "a" },
  // nervos que o boneco não tem
  "greater-occipital-nerve": { at: [-26, 1600, -90], views: "p" },
  "cervical-plexus": { at: [-36, 1492, -14], views: "a" },
  "lumbar-plexus": { at: [-48, 1030, -20], views: "ap" },
  "sacral-plexus": { at: [-34, 925, -48], views: "p" },
  "phrenic-nerve": { at: [-46, 1325, 20], views: "a" },
  "inferior-gluteal-nerve": { at: [-68, 898, -60], views: "p" },
  // vísceras
  cornea: { at: [-31, 1591, 76], of: /^iris[.]/i, views: "a" },
  "oral-cavity": { at: [0, 1524, 90], of: /gingiva|tongue|oropharynx/i, views: "a" },
  bronchioles: { at: [-84, 1318, 40], views: "a" },
  alveoli: { at: [-112, 1262, 40], views: "a" },
  pleura: { at: [-128, 1212, 20], views: "a" },
  pericardium: { at: [56, 1262, 60], views: "a" },
  "anal-canal": { at: [0, 818, -60], of: /^rectum/i, views: "p" },
  "bulbourethral-glands": { at: [-9, 818, -4], views: "a" },
  scrotum: { at: [0, 748, 30], views: "a" },
};
/** Onde a peça é grande ou cruza outras, o lugar que melhor a mostra. */
const better: Record<string, readonly [number, number]> = { "external-oblique": [-118, 1072], "transversus-abdominis": [84, 1072], "rib-9": [-126, 1119] };

type Mark = { x: number; y: number; area: number };
/** Distância de cada pixel da forma até a borda dela (em pixels), dentro da caixa da forma. */
function depth(mask: Uint8Array, w: number, h: number) {
  const d = new Float32Array(w * h), diag = Math.SQRT2;
  for (let i = 0; i < d.length; i++) d[i] = mask[i] ? 1e6 : 0;
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : d[y * w + x]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (d[i]) d[i] = Math.min(d[i], at(x - 1, y) + 1, at(x, y - 1) + 1, at(x - 1, y - 1) + diag, at(x + 1, y - 1) + diag); }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) { const i = y * w + x; if (d[i]) d[i] = Math.min(d[i], at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + diag, at(x - 1, y + 1) + diag); }
  return d;
}

/** Nas costelas, o meio da metade que está virada para quem olha. */
function nearHalf(own: Piece[], side: Side) {
  const p = own.find((one) => /[.]r$/.test(one.raw)) ?? own[0], pos = p.mesh.geometry.attributes.position, box = new Box3().setFromObject(p.mesh), v = new Vector3(), sum = new Vector3();
  const middle = (box.min.z + box.max.z) / 2 + side * 0.12 * (box.max.z - box.min.z); let n = 0;
  for (let i = 0; i < pos.count; i++) if ((v.fromBufferAttribute(pos, i).applyMatrix4(p.mesh.matrixWorld).z - middle) * side > 0) { sum.add(v); n++; }
  return sum.divideScalar(n);
}

/** O melhor pixel: no meio da parte grossa da peça, longe dos pontos já marcados. */
function choose(pixels: number[], taken: Mark[], aim?: readonly number[]): Mark | null {
  let x0 = W, x1 = 0, y0 = H, y1 = 0, cx = 0, cy = 0;
  for (const p of pixels) { const x = p % W, y = (p / W) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; cx += x; cy += y; }
  cx /= pixels.length; cy /= pixels.length;
  if (aim) { cx = (aim[0] / 100) * W; cy = (aim[1] / 100) * H; }
  const w = x1 - x0 + 1, h = y1 - y0 + 1, mask = new Uint8Array(w * h);
  for (const p of pixels) mask[((p / W) | 0) * w - y0 * w + (p % W) - x0] = 1;
  const d = depth(mask, w, h);
  let most = 0; for (const v of d) if (v > most) most = v;
  if (most < 1.4 && pixels.length < 120) return null;
  const enough = Math.min((aim ? 0.3 : 0.5) * most, 13), cap = Math.min(most, 26), size = Math.max(30, Math.hypot(w, h) / 2), room = 36;
  let best: Mark | null = null, top = -Infinity;
  for (const p of pixels) {
    const x = p % W, y = (p / W) | 0, deep = d[(y - y0) * w + x - x0];
    if (deep < enough) continue;
    let score = 0.55 * Math.min(1, deep / cap) - Math.hypot(x - cx, y - cy) / size;
    for (const t of taken) { const far = Math.hypot(x - t.x, y - t.y); if (far < room) score -= 1.6 * (1 - far / room); }
    if (score > top) { top = score; best = { x, y, area: pixels.length }; }
  }
  return best;
}

/** Desenho em miniatura (100 × 178 quadradinhos) do que a prancha cobre, uma linha de texto por fileira. */
function shape(strata: Stratum[], who: Uint16Array) {
  const cover = Uint8Array.from(who, (v) => +!!v), cols = 100, rows = 178, out: string[] = [];
  for (const s of strata) if (s.glass || (s.see ?? 1) < 0.85) { dress(s.pick); whoIsWhere().forEach((v, i) => { if (v) cover[i] = 1; }); }
  for (let r = 0; r < rows; r++) {
    let line = "";
    for (let c = 0; c < cols; c += 4) {
      let four = 0;
      for (let k = 0; k < 4; k++) {
        const x0 = Math.floor(((c + k) * W) / cols), x1 = Math.floor(((c + k + 1) * W) / cols), y0 = Math.floor((r * H) / rows), y1 = Math.floor(((r + 1) * H) / rows);
        let any = false;
        for (let y = y0; y < y1 && !any; y += 2) for (let x = x0; x < x1 && !any; x += 2) any = !!cover[y * W + x];
        if (any) four |= 8 >> k;
      }
      line += four.toString(16);
    }
    out.push(line);
  }
  return out.join("");
}

export default async function run({ plates, least = 45 }: { plates: string[]; least?: number }) {
  const all: Record<string, Record<string, { a?: number[]; p?: number[] }>> = {}, notes: string[] = [], areas: string[] = [], shapes: Record<string, string> = {};
  for (const name of plates) for (const f of [...recipes[name].files, ...(name.startsWith("organs") ? ["ear"] : [])]) await load(f);
  closeStomach();
  const v = new Vector3();
  for (const name of plates) {
    const { strata, woman } = recipes[name], layer = name.replace("-female", "");
    female(!!woman);
    const named = (await targets(woman)).filter((t) => t.layer === layer), parts = new Map<Target, Piece[]>(named.map((t) => [t, pieces.filter((p) => t.is(p))]));
    const main = new Set([...parts.values()].flat()), out: Record<string, { a?: number[]; p?: number[] }> = (all[name] = {});
    const seen = new Map<string, { a?: Mark; p?: Mark }>(named.map((t) => [t.id, {}]));
    for (const side of [1, -1] as Side[]) {
      look(side);
      const key = side > 0 ? "a" : "p", who = new Uint16Array(W * H);
      for (const s of strata(side, (p) => main.has(p))) {
        if (s.glass || (s.see ?? 1) < 0.85) continue;
        dress(s.pick);
        // Na parte que some aos poucos, vale o que está atrás.
        const top = whoIsWhere(), end = s.fade ? Math.round(((s.fade.from + s.fade.to) / 200) * H) * W : who.length;
        for (let i = 0; i < end; i++) if (top[i]) who[i] = top[i];
      }
      shapes[`${name}-${key}`] = shape(strata(side, () => true), who);
      const lists = new Map<number, number[]>();
      for (let i = 0; i < who.length; i++) if (who[i]) (lists.get(who[i]) ?? lists.set(who[i], []).get(who[i])!).push(i);
      const jobs = named.map((t) => {
        const hand = byHand[t.id];
        if (hand) return { t, pixels: [] as number[] };
        const own = parts.get(t)!, pick = (test: (p: Piece) => boolean) => own.filter(test).flatMap((p) => lists.get(p.id) ?? []);
        const paired = own.some((p) => /[.]r$|_R$/.test(p.raw)) && own.some((p) => /[.]l$|_L$/.test(p.raw));
        if (!paired) {
          // Nomes com "right"/"left": também vale o lado direito, se aparecer bem.
          const r = pick((p) => /\bright\b|_right_/i.test(p.raw)), l = pick((p) => /\bleft\b|_left_/i.test(p.raw));
          if (r.length && l.length && !/heart|coronary|valve/.test(t.id)) return { t, pixels: r.length >= 0.4 * l.length ? r : l };
          return { t, pixels: pick(() => true) };
        }
        const r = pick((p) => !/[.]l$|_L$/.test(p.raw)), l = pick((p) => /[.]l$|_L$/.test(p.raw));
        return { t, pixels: r.length >= 0.4 * l.length ? r : l };
      });
      const taken: Mark[] = [];
      // Os pequenos escolhem primeiro: têm menos espaço.
      for (const { t, pixels } of jobs.sort((a, b) => a.pixels.length - b.pixels.length)) {
        areas.push(`${name} ${key} ${t.id} ${pixels.length}`);
        const hand = byHand[t.id];
        if (hand) {
          if (!(hand.views ?? "ap").includes(key) || !hand.of) continue;
          const [x, y] = spot(v.set(...hand.at).multiplyScalar(0.001)), px = (x / 100) * W, py = (y / 100) * H; let there = false;
          for (let a = -14; a <= 14; a += 2) for (let b = -14; b <= 14; b += 2) { const p = pieces[who[(Math.round(py) + b) * W + Math.round(px) + a] - 1]; if (p && hand.of.test(p.raw)) there = true; }
          if (there) { const mark = { x: px, y: py, area: 400 }; seen.get(t.id)![key] = mark; taken.push(mark); }
          continue;
        }
        const good = better[t.id], mark = pixels.length >= least ? choose(pixels, taken, good && side > 0 ? spot(v.set(good[0], good[1], 0).multiplyScalar(0.001)) : /^rib-/.test(t.id) ? spot(nearHalf(parts.get(t)!, side)) : undefined) : null;
        if (mark) { seen.get(t.id)![key] = mark; taken.push(mark); }
      }
    }
    const placed: Record<"a" | "p", number[][]> = { a: [], p: [] };
    for (const { a, p } of seen.values()) { if (a) placed.a.push([(a.x / W) * 100, (a.y / H) * 100]); if (p) placed.p.push([(p.x / W) * 100, (p.y / H) * 100]); }
    for (const t of named) {
      const { a, p } = seen.get(t.id)!, most = Math.max(a?.area ?? 0, p?.area ?? 0), put = (m: Mark) => [+((m.x + 0.5) / W * 100).toFixed(1), +((m.y + 0.5) / H * 100).toFixed(1)];
      const entry: { a?: number[]; p?: number[] } = {};
      if (a && a.area >= 0.25 * most) entry.a = put(a);
      if (p && p.area >= 0.25 * most) entry.p = put(p);
      if (!entry.a && !entry.p) {
        // Escondida nas duas vistas: o lugar projetado, com um terceiro número (0) que avisa.
        const hand = byHand[t.id], own = parts.get(t)!, right = own.filter((p2) => !/[.]l$|_L$|\bleft\b/i.test(p2.raw)), box = new Box3(), body = right.length ? right : own;
        body.forEach((p2) => box.expandByObject(p2.mesh));
        if (!hand && box.isEmpty()) { notes.push(`${name}: ${t.id} (${t.name}) sem peça`); continue; }
        if (hand) v.set(...hand.at).multiplyScalar(0.001); else box.getCenter(v);
        const middle = v.clone();
        for (const side of [1, -1] as Side[]) {
          const key = side > 0 ? "a" : "p";
          if (!(hand ? hand.views ?? "ap" : "a").includes(key)) continue;
          look(side);
          const [x, y] = spot(middle), near = placed[key], half = Math.max(1.2, (Math.hypot(...box.getSize(v).toArray()) * 100) / 1.79 / 2);
          let best = [x, y], top = -Infinity;
          const tryOut = (a: number, b: number) => { let score = -Math.hypot(a - x, (b - y) * 1.78) / half; for (const [c, d] of near) { const far = Math.hypot(a - c, (b - d) * 1.78); if (far < 1.5) score -= 2 * (1 - far / 1.5); } if (score > top) { top = score; best = [a, b]; } };
          tryOut(x, y);
          if (!hand) for (const p2 of body) { const pos = p2.mesh.geometry.attributes.position, step = Math.max(1, Math.floor(pos.count / 400)); for (let i = 0; i < pos.count; i += step) { const [a, b] = spot(v.fromBufferAttribute(pos, i).applyMatrix4(p2.mesh.matrixWorld)); tryOut(a, b); } }
          entry[key] = [+best[0].toFixed(1), +best[1].toFixed(1), 0];
          near.push([best[0], best[1]]);
        }
        notes.push(`${name}: ${t.id} (${t.name}) escondida`);
      }
      if (entry.a && entry.p && entry.a.length === 2 && entry.p.length === 2 && p!.area > 1.5 * a!.area) (entry as { best?: string }).best = "p";
      out[t.id] = entry;
    }
  }
  give("marcas.json", JSON.stringify(all));
  give("silhuetas.json", JSON.stringify(shapes));
  give("areas.txt", areas.join("\n"));
  give("marcas.txt", notes.join("\n"));
}
