import { mapPlates } from "./lumenMapData";
import type { LumenRoute, PreparedRoute, RouteId } from "./lumenRoutes";

export type PlateId = keyof typeof mapPlates;
type P2 = readonly [number, number];
/** Um pedaço da viagem desenhado numa imagem do corpo. */
export type MapLeg = { region: string; name: string; plate: PlateId; from: number; to: number; pts: P2[] };

/** `zoom`: altura da janela pequena, em milímetros; `body`: onde a imagem fica na pessoa inteira, em milímetros. */
export const plateInfo: Record<PlateId, { place: string; view: "de lado" | "de frente"; zoom: number; body: [number, number, number, number] }> = {
  corpo: { place: "Corpo", view: "de frente", zoom: 1740, body: [0, 0, 640, 1740] },
  cabeca: { place: "Cabeça e garganta", view: "de lado", zoom: 300, body: [215, 10, 210, 340] },
  peito: { place: "Peito e pulmões", view: "de frente", zoom: 420, body: [160, 270, 320, 340] },
  digestao: { place: "Do esôfago ao ânus", view: "de frente", zoom: 430, body: [170, 270, 300, 700] },
  bile: { place: "Fígado e vesícula", view: "de frente", zoom: 220, body: [200, 460, 210, 230] },
  figado: { place: "Fígado", view: "de frente", zoom: 330, body: [200, 430, 230, 300] },
  coracao: { place: "Coração e pulmões", view: "de frente", zoom: 215, body: [215, 300, 230, 240] },
  rim: { place: "Rim esquerdo", view: "de frente", zoom: 160, body: [320, 570, 110, 150] },
  rins: { place: "Rins, ureteres e bexiga", view: "de frente", zoom: 330, body: [205, 570, 230, 350] },
  "pelve-homem": { place: "Bexiga e uretra", view: "de lado", zoom: 240, body: [245, 800, 150, 210] },
  "pelve-mulher": { place: "Bexiga e uretra", view: "de lado", zoom: 240, body: [245, 800, 150, 210] },
  cerebro: { place: "Cérebro", view: "de lado", zoom: 175, body: [235, 25, 170, 180] },
};
/** Trechos microscópicos: o mapa chega mais perto. */
const tiny = /^(bronquiolo|terminal|respiratorio|ducto|saco|arteriola|capilar|venula|glomerulo|capsula|proximal|distal|coletor|alca-|calice|colo-do-calice|vilosidade|sinusoide|valva-ileocecal)/;

/** Pulmão e lobo de cada ramo da via aérea. */
const lungOf = (id: string) => (id.endsWith("esquerda-superior") ? "superior-esquerdo" : id.endsWith("esquerda") ? "inferior-esquerdo" : id.endsWith("medio") ? "medio-direito" : id.endsWith("superior") ? "superior-direito" : "inferior-direito");

/** Curva suave que passa pelos pontos dados. */
function soften(pts: P2[], each = 6): P2[] {
  if (pts.length < 3) return pts;
  const out: P2[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b, c, d] = [pts[Math.max(0, i - 1)], pts[i], pts[i + 1], pts[Math.min(pts.length - 1, i + 2)]];
    for (let k = 0; k < each; k++) {
      const t = k / each;
      out.push([0, 1].map((n) => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t * t * t)) as [number, number]);
    }
  }
  return [...out, pts[pts.length - 1]];
}

/** Liga cada trecho da viagem ao lugar dele no corpo. */
export function mapLegs(id: RouteId, route: Pick<LumenRoute, "regions">, P: Pick<PreparedRoute, "spans">): MapLeg[] {
  const has = (region: string) => route.regions.some((r) => r.id === region);
  const prefixes = [...(has("labios") ? ["boca/"] : []), ...(has("esofago") ? ["comida/"] : []), ...(has("traqueia") ? [lungOf(id) + "/"] : []), ""];
  const order: PlateId[] = ["cabeca", ...(id === "vias-biliares" ? ["bile" as const] : []), "peito", "digestao", "figado", "coracao", "rim", "rins", id.endsWith("feminina") ? "pelve-mulher" : "pelve-homem", "cerebro"];
  const legs: MapLeg[] = [];
  let waiting: { id: string; name: string; from: number; to: number }[] = [];
  for (const { id: region, name } of route.regions) {
    const span = P.spans[region];
    if (!span) continue;
    let pts: P2[] | undefined, plate: PlateId | undefined;
    for (const p of order) {
      const lines = mapPlates[p].lines as Record<string, number[][]>;
      const key = prefixes.map((x) => x + region).find((k) => lines[k]?.length);
      if (!key) continue;
      pts = soften(lines[key] as unknown as P2[]);
      plate = p;
      break;
    }
    if (!pts || !plate) {
      waiting.push({ id: region, name, from: span[0], to: span[1] });
      continue;
    }
    // Trechos curtos sem desenho próprio (as divisões) ligam o anterior ao seguinte.
    const before = legs[legs.length - 1];
    for (const w of waiting) legs.push({ region: w.id, name: w.name, plate: before?.plate === plate || !before ? plate : before.plate, from: w.from, to: w.to, pts: before && before.plate === plate ? [before.pts[before.pts.length - 1], pts[0]] : [before ? before.pts[before.pts.length - 1] : pts[0]] });
    // Na mesma imagem o caminho é contínuo: o trecho começa onde o anterior acabou.
    const last = legs[legs.length - 1]?.pts.slice(-1)[0];
    if (last && before.plate === plate && Math.hypot(last[0] - pts[0][0], last[1] - pts[0][1]) > 0.5) pts = [last, ...pts];
    waiting = [];
    legs.push({ region, name, plate, from: span[0], to: span[1], pts });
  }
  const end = legs[legs.length - 1];
  for (const w of waiting) if (end) legs.push({ region: w.id, name: w.name, plate: end.plate, from: w.from, to: w.to, pts: [end.pts[end.pts.length - 1]] });
  return legs;
}

/** Ponto a uma fração do comprimento da linha, e a linha já percorrida até ali. */
export function along(pts: P2[], u: number): { at: P2; done: P2[] } {
  const steps = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]));
  let left = Math.min(1, Math.max(0, u)) * steps.reduce((a, b) => a + b, 0);
  for (let i = 0; i < steps.length; i++) {
    if (left <= steps[i] && steps[i] > 0) {
      const k = left / steps[i],
        at: P2 = [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k];
      return { at, done: [...pts.slice(0, i + 1), at] };
    }
    left -= steps[i];
  }
  return { at: pts[pts.length - 1], done: pts };
}

export type MapSpot = { leg: MapLeg; at: P2; done: P2[]; /** Altura da janela em milímetros. */ zoom: number };
export function mapSpot(legs: MapLeg[], s: number): MapSpot | undefined {
  const leg = legs.find((l) => s < l.to) ?? legs[legs.length - 1];
  if (!leg) return;
  const { at, done } = along(leg.pts, (s - leg.from) / (leg.to - leg.from || 1));
  const base = plateInfo[leg.plate].zoom;
  return { leg, at, done, zoom: tiny.test(leg.region) ? base * (leg.plate === "coracao" ? 0.85 : 0.55) : base };
}
