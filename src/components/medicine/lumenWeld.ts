import type { Branch, Dir, Feature, Knot, Landmark, Region, Station, Vec } from "./lumenRoutes";

/**
 * Emenda pedaços de trajeto num caminho só: o esôfago continua no estômago, o rim no ureter, o brônquio no
 * alvéolo. Cada pedaço tem a própria geometria; aqui ela é posta no lugar e ligada à seguinte.
 */
export type Piece = { regions: Region[]; knots: Knot[]; stations: Station[]; landmarks: Landmark[] };

const add = (a: Vec, b: Vec, k = 1): Vec => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: Vec): Vec => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const axes: Record<Dir, Vec> = {
  posterior: [0, 0, -1],
  anterior: [0, 0, 1],
  inferior: [0, -1, 0],
  superior: [0, 1, 0],
  right: [-1, 0, 0],
  left: [1, 0, 0],
};
const opposite: Record<Dir, Dir> = { posterior: "anterior", anterior: "posterior", inferior: "superior", superior: "inferior", right: "left", left: "right" };

/** Tira de um trajeto os trechos pedidos, na ordem dele, e os leva para outro lugar. */
export function piece(route: Piece, ids?: string[], move: Vec = [0, 0, 0]): Piece {
  const has = (id: string) => !ids || ids.includes(id);
  const carry = (r: Region): Region => ({
    ...r,
    room: r.room && { ...r.room, center: add(r.room.center, move) },
    features: r.features?.map((f) => (f.kind === "tuft" ? { ...f, center: add(f.center, move) } : f.kind === "mouth" ? { ...f, at: add(f.at, move) } : f.kind === "bore" && f.path ? { ...f, path: f.path.map((p) => add(p, move)) } : f)),
  });
  return {
    regions: route.regions.filter((r) => has(r.id)).map((r) => (move.some(Boolean) ? carry(r) : r)),
    knots: route.knots.filter((k) => has(k.region)).map((k) => ({ ...k, p: add(k.p, move) })),
    stations: route.stations.filter((s) => has(s.at[0])),
    landmarks: route.landmarks.filter((m) => has(m.at[0])).map((m) => (m.p ? { ...m, p: add(m.p, move) } : m)),
  };
}

/** O mesmo pedaço percorrido no outro sentido. O texto de volta, quando existe, passa a ser o principal. */
export function flip(part: Piece): Piece {
  const turned = (f: Feature): Feature => ("at" in f && typeof f.at === "number" ? ({ ...f, at: 1 - f.at, ...(f.kind === "bore" && f.lean ? { lean: -f.lean } : {}) } as Feature) : f);
  // Um nó marca o começo do seu trecho; ao contrário, quem começa ali é o trecho anterior.
  const knots = part.knots.map((k, i) => ({ ...k, region: part.knots[Math.max(0, i - 1)].region, cut: undefined })).reverse();
  return {
    regions: [...part.regions].reverse().map((r) => ({ ...r, features: r.features?.map(turned) })),
    knots,
    // A primeira parada de cada trecho fica logo no começo dele, para o título não falar do lugar anterior.
    stations: [...part.stations].reverse().map((s, i, all) => ({ ...s, at: [s.at[0], all[i - 1]?.at[0] === s.at[0] ? Math.max(0.15, Math.min(0.9, 1 - s.at[1] - 0.25)) : 0.1], title: s.back?.title ?? s.title, text: s.back?.text ?? s.text })),
    landmarks: part.landmarks.map((m) => ({ ...m, at: [m.at[0], 1 - m.at[1]] })),
  };
}

/** O mesmo trajeto, ampliado: caminhos finos demais ganham tamanho para se ver o que há neles. */
export function enlarge<R extends Piece>(route: R, k: number, scale: string): R {
  const big = (p: Vec): Vec => [p[0] * k, p[1] * k, p[2] * k];
  const grown = (f: Feature): Feature => {
    if (f.kind === "bore") return { ...f, radius: f.radius * k, length: f.length * k, ...(f.lip ? { lip: f.lip * k } : {}), ...(f.path ? { path: f.path.map(big) } : {}) };
    if (f.kind === "mound") return { ...f, height: f.height * k };
    if (f.kind === "chamber") return { ...f, radius: f.radius * k };
    if (f.kind === "villi") return { ...f, length: [f.length[0] * k, f.length[1] * k], spacing: f.spacing * k };
    return f;
  };
  return {
    ...route,
    magnify: k,
    regions: route.regions.map((r) => ({ ...r, scale: r.scale ?? scale, features: r.features?.map(grown) })),
    knots: route.knots.map((n) => ({ ...n, p: big(n.p), r: n.r * k })),
    landmarks: route.landmarks.map((m) => ({ ...m, ...(m.p ? { p: big(m.p) } : {}), ...(m.depth ? { depth: m.depth * k } : {}) })),
  };
}

export const weld = (...parts: Piece[]): Piece => ({
  regions: parts.flatMap((p) => p.regions),
  knots: parts.flatMap((p) => p.knots),
  stations: parts.flatMap((p) => p.stations),
  landmarks: parts.flatMap((p) => p.landmarks),
});

/** Troca dados de trechos pelo id: o texto de uma etapa, o conteúdo, um relevo a mais. */
export function dress(part: Piece, changes: Record<string, Partial<Region>>): Piece {
  return { ...part, regions: part.regions.map((r) => (changes[r.id] ? { ...r, ...changes[r.id] } : r)) };
}

/** Um galho da árvore brônquica (ou arterial) e a divisão em que ele termina. */
export type Limb = {
  id: string;
  name: string;
  color: string;
  length: number;
  r: number;
  up?: Dir;
  features?: Feature[];
  scale?: string;
  /** `toward`: para que lado o caminho segue; o outro ramo aparece e some no escuro. */
  fork?: { name: string; toward: Dir; child: number; other: number; turn: number; away: number; length?: number };
};

/**
 * Faz crescer uma sequência de galhos a partir de um ponto e de uma direção. Em cada divisão o caminho entra
 * num dos ramos e o outro fica à vista. Devolve também onde termina, para emendar o que vier depois.
 */
export function grow(from: Vec, heading: Vec, limbs: Limb[], start?: { toward: Dir; turn: number; r: number }) {
  const regions: Region[] = [],
    knots: Knot[] = [];
  let at = from,
    way = unit(heading),
    next = way,
    mouth = start?.r;
  const sideOf = (toward: Dir) => unit(add(axes[toward], way, -dot(axes[toward], way)));
  const bent = (toward: Dir, turn: number) => unit(add(add([0, 0, 0], way, Math.cos(turn)), sideOf(toward), Math.sin(turn)));
  if (start) next = bent(start.toward, start.turn);
  limbs.forEach((limb, i) => {
    const up = limb.up ?? "anterior";
    const lead = Math.min(0.9 * limb.r, limb.length * 0.2);
    regions.push({ id: limb.id, name: limb.name, color: limb.color, up, features: limb.features, scale: limb.scale });
    // A boca do galho tem o tamanho exato da luz de onde ele sai: a passagem não tem degrau.
    knots.push({ p: at, r: mouth ?? limb.r, region: limb.id, cut: !!limbs[i - 1]?.fork || (!i && !!start) || undefined });
    mouth = undefined;
    knots.push({ p: add(at, way, lead), r: limb.r, region: limb.id });
    const bend = add(at, way, lead);
    knots.push({ p: add(bend, next, (limb.length - lead) * 0.5), r: limb.r, region: limb.id });
    at = add(bend, next, limb.length - lead);
    way = next;
    if (!limb.fork) {
      // O galho seguinte começa neste mesmo ponto.
      if (i === limbs.length - 1) knots.push({ p: at, r: limb.r, region: limb.id });
      return;
    }
    const f = limb.fork,
      id = limb.id + "-divisao",
      long = f.length ?? limb.r * 2.6;
    const stub: Branch = { name: "", toward: opposite[f.toward], angle: f.away, length: limb.r * 4.6 };
    regions.push({ id, name: f.name, color: limb.color, up, scale: limb.scale, features: [{ kind: "split", axis: f.toward, child: f.child, other: f.other }], stubs: [stub] });
    knots.push({ p: at, r: limb.r, region: id }, { p: add(at, way, long * 0.5), r: limb.r, region: id });
    at = add(at, way, long);
    knots.push({ p: at, r: limb.r, region: id });
    // O caminho segue pelo centro da luz escolhida e só depois se inclina para o lado dela.
    at = add(at, sideOf(f.toward), f.child);
    mouth = f.child;
    next = bent(f.toward, f.turn);
  });
  return { regions, knots, end: at, heading: way };
}
