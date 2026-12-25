import * as T from "three";
import { angleOf, pointOn, ringWall, vectorOf, waveEdge, type Feature, type FlowState, type PreparedRoute, type Region } from "./lumenRoutes";
import { insideRoom } from "./lumenRoom";
import { mix, smooth } from "./lumenShapes";

/**
 * Aberturas de verdade: a parede é recortada e atrás dela existe um tubo, que segue em curva até sumir no escuro.
 * Serve aos ramos por onde a câmera não passa: outro cálice, ducto cístico, abertura lateral, óstio do ureter.
 */
export type BoreFeature = Extract<Feature, { kind: "bore" }>;
export type Bore = {
  f: BoreFeature;
  region: Region;
  /** Centro da abertura, na parede, e para onde o tubo sai. */
  root: T.Vector3;
  dir: T.Vector3;
  /** Raio do recorte: nunca menor que a malha da parede consegue mostrar. */
  cut: number;
  /** Largura do tubo de onde ele sai. */
  reach: number;
  ring: number;
  inside: (p: T.Vector3) => number;
  state: FlowState;
};
const RADIAL = 96;
/** Até onde, ao longo do caminho, o tubo de uma abertura fica à mostra. Além disso as curvas já o escondem. */
export const SLEEVE_SIGHT = 14;
/** A parede adiante aparece até 26 cm à frente: um tubo e uma parede separados por isto ainda podem ser vistos juntos. */
export const SLEEVE_REACH = SLEEVE_SIGHT + 26;

/** Parede sem as ondas, que a placa de vídeo aplica por conta própria. */
const kept = new WeakMap<PreparedRoute, Map<number, (theta: number) => number>>();
function wallRadius(P: PreparedRoute, i: number, theta: number, state: FlowState) {
  let rings = kept.get(P);
  if (!rings) kept.set(P, (rings = new Map()));
  let wall = rings.get(i);
  if (!wall) rings.set(i, (wall = ringWall(P, i, state, true)));
  return wall(theta);
}

export function boresOf(P: PreparedRoute, state: FlowState): Bore[] {
  return P.route.regions.flatMap((region, index) =>
    (region.features ?? []).flatMap((f): Bore[] => {
      if (f.kind !== "bore") return [];
      const i = Math.min(P.rings.length - 1, Math.round(P.sAt(region.id, f.at) / P.step)),
        ring = P.rings[i],
        out = new T.Vector3();
      if (region.room) {
        const room = region.room,
          center = new T.Vector3(...room.center);
        out.copy(vectorOf(f.toward));
        let lo = 0,
          hi = Math.max(...room.radii) * 1.6;
        for (let k = 0; k < 40; k++) {
          const mid = (lo + hi) / 2;
          if (insideRoom(room, center.clone().addScaledVector(out, mid)) > 0) lo = mid;
          else hi = mid;
        }
        const mean = (room.radii[0] + room.radii[1] + room.radii[2]) / 3;
        return [{ f, region, root: center.addScaledVector(out, lo), dir: out, cut: Math.max(f.radius * 1.4, mean * 0.05), reach: mean, ring: i, inside: (p) => insideRoom(room, p), state }];
      }
      const theta = angleOf(ring, vectorOf(f.toward)),
        rho = wallRadius(P, i, theta, state);
      pointOn(ring, theta, 1, out).sub(ring.c);
      const lean = f.lean ?? 0,
        dir = out.clone().multiplyScalar(Math.cos(lean)).addScaledVector(ring.t, Math.sin(lean)).normalize();
      const cut = Math.max((f.radius * 1.4) / Math.cos(lean) ** 0.5, 2.4 * Math.max(P.step, (2 * Math.PI * rho) / RADIAL));
      const window = Math.ceil((cut * 2 + rho) / P.step);
      const arm = new T.Vector3();
      const inside = (p: T.Vector3) => {
        let best = i,
          near = Infinity;
        const usable = (k: number) => k >= 0 && k < P.rings.length && (P.rings[k].region === index || !P.route.regions[P.rings[k].region].room);
        const along = (k: number) => arm.copy(p).sub(P.rings[k].c).dot(P.rings[k].t);
        for (let k = Math.max(0, i - window); k <= Math.min(P.rings.length - 1, i + window); k++) {
          if (!usable(k)) continue;
          const d = Math.abs(along(k));
          if (d < near) {
            near = d;
            best = k;
          }
        }
        const gap = (k: number) => {
          const d = along(k);
          return wallRadius(P, k, angleOf(P.rings[k], arm), state) - Math.sqrt(Math.max(0, arm.lengthSq() - d * d));
        };
        // Entre dois anéis a parede é a reta que os liga: sem isto a borda sairia em degraus.
        const here = along(best),
          next = best + (here > 0 ? 1 : -1);
        if (!usable(next)) return gap(best);
        const there = along(next);
        return here * there >= 0 ? gap(best) : mix(gap(best), gap(next), here / (here - there));
      };
      return [{ f, region, root: pointOn(ring, theta, rho), dir, cut, reach: rho, ring: i, inside, state }];
    }),
  );
}
/** Quanto o ponto da parede está dentro do recorte (positivo no vão). */
export function insideBore(bore: Bore, p: T.Vector3) {
  const x = p.x - bore.root.x,
    y = p.y - bore.root.y,
    z = p.z - bore.root.z;
  const along = x * bore.dir.x + y * bore.dir.y + z * bore.dir.z;
  // A parede do outro lado do tubo também cruza o eixo da abertura: só vale a deste lado.
  if (along < -bore.reach * 0.8) return -1;
  return (bore.cut - Math.sqrt(Math.max(0, x * x + y * y + z * z - along * along))) / bore.cut;
}

/** Mede a folga entre um tubo que passa por um ponto e a parede dos outros trechos (negativa: atravessou). */
function clearance(P: PreparedRoute, { f, ring: from, reach, root, state }: Bore) {
  const home = P.rings[from].region,
    r = f.radius * 1.08,
    band = r + 0.1;
  const near = P.rings.flatMap((ring, i) => {
    if (i % 2 || P.route.regions[ring.region].room || Math.abs(i - from) * P.step > SLEEVE_REACH) return [];
    /** A parede de onde o tubo sai: ele nasce nela e só depois tem de ficar do lado de fora. */
    const own = ring.region === home && Math.abs(i - from) * P.step < reach * 1.3;
    const far = ring.c.distanceTo(root) - f.length * 1.4 - band;
    if (far > ring.r * 5) return [];
    const wall = ringWall(P, i, state, true),
      wide = Math.max(...Array.from({ length: 12 }, (_, k) => wall((k / 12) * Math.PI * 2))) * 1.08 + band;
    return far > wide ? [] : [{ ring, wide, wall, own }];
  });
  const arm = new T.Vector3();
  return (p: T.Vector3, gone: number) => {
    let room = f.length;
    for (const { ring, wide, wall, own } of near) {
      if (own && gone < r * 3) continue;
      const along = arm.copy(p).sub(ring.c).dot(ring.t);
      if (Math.abs(along) > band) continue;
      const away = arm.addScaledVector(ring.t, -along).length();
      if (away - wide > room) continue;
      room = Math.min(room, away - wall(angleOf(ring, arm)) - Math.sqrt(Math.max(0, band * band - along * along)));
    }
    return room;
  };
}
/**
 * O caminho do tubo cresce aos poucos: segue a curva pedida, desvia da parede dos outros trechos
 * e para onde não cabe mais. Nunca fica menor que uma boca de túnel (umas duas larguras).
 */
function growPath(bore: Bore, begin: T.Vector3, bend: T.Vector3, room: (p: T.Vector3, gone: number) => number) {
  const { f, dir } = bore,
    step = f.radius * 0.5,
    path = [begin.clone()],
    way = dir.clone(),
    want = new T.Vector3(),
    probe = new T.Vector3();
  for (let gone = 0; gone < f.length; gone += step) {
    const at = path[path.length - 1],
      side = new T.Vector3(0, Math.abs(way.y) < 0.9 ? 1 : 0, Math.abs(way.y) < 0.9 ? 0 : 1).cross(way).normalize(),
      other = new T.Vector3().crossVectors(way, side);
    // Entra reto antes de virar: virando logo na boca, a parede do próprio tubo taparia a entrada.
    want.copy(dir).lerp(bend, smooth((gone - f.radius * 2) / (f.length * 0.7))).normalize();
    let best = -Infinity,
      pick = way.clone(),
      free = 0;
    for (const tilt of [0, 0.17, 0.36])
      for (let k = 0; k < (tilt ? 10 : 1); k++) {
        const a = (k / 10) * Math.PI * 2,
          turn = way.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(side, Math.sin(tilt) * Math.cos(a)).addScaledVector(other, Math.sin(tilt) * Math.sin(a));
        const next = room(probe.copy(at).addScaledVector(turn, step), gone + step),
          later = room(probe.copy(at).addScaledVector(turn, step * 4), gone + step * 4),
          score = Math.min(next, f.radius * 0.5) * 3 + Math.min(later, f.radius) * 2 + turn.dot(want) * f.radius * 0.8;
        if (score > best) [best, pick, free] = [score, turn, next];
      }
    if (free < 0 && gone > f.radius * 2.2) break;
    way.copy(pick);
    path.push(at.clone().addScaledVector(way, step));
  }
  return path;
}

/** O tubo da abertura: a borda acompanha a parede, afunda num funil arredondado e segue pela curva. */
export function boreSleeve(P: PreparedRoute, bore: Bore) {
  const { f, root, dir, cut, region } = bore,
    helper = Math.abs(dir.y) < 0.9 ? new T.Vector3(0, 1, 0) : new T.Vector3(0, 0, 1);
  const e1 = helper.sub(dir.clone().multiplyScalar(helper.dot(dir))).normalize(),
    e2 = new T.Vector3().crossVectors(dir, e1);
  const cols = 44,
    funnel = 12,
    tube = 34,
    rows = funnel + tube;
  const r = f.radius,
    fall = Math.max(cut - r, r * 0.35);
  // Cada anel do funil parte da altura exata da parede naquele ponto, medida ao longo do eixo.
  const p = new T.Vector3();
  const heightAt = (rho: number, a: number) => {
    const base = root.clone().addScaledVector(e1, rho * Math.cos(a)).addScaledVector(e2, rho * Math.sin(a));
    let lo = -bore.reach * 0.95,
      hi = bore.reach * 1.1;
    if (bore.inside(p.copy(base).addScaledVector(dir, lo)) <= 0) return 0;
    for (let k = 0; k < 18; k++) {
      const mid = (lo + hi) / 2;
      if (bore.inside(p.copy(base).addScaledVector(dir, mid)) > 0) lo = mid;
      else hi = mid;
    }
    return lo;
  };
  /** Além do recorte a borda passa por trás da parede: quem aparece ali é a parede, sem serrilhado. */
  const wide = cut * 1.22,
    // Câmara que bate muda de tamanho: ali a borda fica mais atrás, para não furar a parede.
    hide = (region.features?.some((x) => x.kind === "chamber" && x.squeeze) ? 0.09 : 0.035) * cut;
  const begin = root.clone().addScaledVector(dir, fall);
  const bend = f.bend ? vectorOf(f.bend) : e1;
  const points = f.path ? [begin, ...f.path.map((q) => new T.Vector3(...q))] : growPath(bore, begin, bend, clearance(P, bore));
  const curve = new T.CatmullRomCurve3(points, false, "centripetal");
  const count = (rows + 1) * (cols + 1);
  const position = new Float32Array(count * 3),
    colors = new Float32Array(count * 3),
    depth = new Float32Array(count);
  const near = new T.Color(f.color ?? region.color),
    around = new T.Color(region.color),
    /** O ramo de um túbulo microscópico também é um mosaico de células, e a boca dele tem a cor da parede. */
    cells = region.features?.some((x) => x.kind === "cells") ? new Float32Array(count * 4) : undefined,
    turnCells = Math.max(14, Math.round((2 * Math.PI * r) / 0.1)),
    rim = near.clone().lerp(new T.Color("#c96d68"), cells ? 0 : 0.28),
    dark = new T.Color("#160707"),
    tint = new T.Color();
  let n1 = e1.clone(),
    n2 = e2.clone(),
    way = dir.clone();
  const center = new T.Vector3(),
    long = curve.getLength();
  for (let a = 0; a <= rows; a++) {
    const v = a <= funnel ? 0 : (a - funnel) / tube;
    if (a > funnel) {
      const next = curve.getTangentAt(v).normalize(),
        turn = new T.Quaternion().setFromUnitVectors(way, next);
      n1 = n1.clone().applyQuaternion(turn);
      n2 = n2.clone().applyQuaternion(turn);
      way = next;
      curve.getPointAt(v, center);
    }
    const k = Math.min(1, a / funnel),
      rho = a <= funnel ? r + (wide - r) * (1 - Math.sin((k * Math.PI) / 2)) : r * (f.blind && v > 0.8 ? Math.sqrt(Math.max(0, 1 - ((v - 0.8) / 0.2) ** 2)) : 1) * (f.folds ? 1 - f.folds * Math.max(0, Math.sin(v * long * 7)) ** 2 : 1);
    /** 0 na borda do recorte e 1 onde o funil vira tubo. */
    const sink = Math.min(1, Math.max(0, (cut - rho) / Math.max(1e-4, cut - r)));
    for (let j = 0; j <= cols; j++) {
      const n = a * (cols + 1) + j,
        w = (j / cols) * Math.PI * 2;
      if (a <= funnel) {
        const wall = heightAt(rho, w) * (1 - smooth(sink)) + hide * (1 - smooth(sink * 4)) + 0.05 * cut * Math.max(0, (rho - cut) / (wide - cut)) ** 2;
        p.copy(root)
          .addScaledVector(e1, rho * Math.cos(w))
          .addScaledVector(e2, rho * Math.sin(w))
          .addScaledVector(dir, wall + fall * (1 - Math.sqrt(Math.max(0, 1 - sink * sink))) - (f.lip ?? (cells ? 0.02 : 0.1) * r) * Math.sin(Math.PI * sink) * smooth(sink * 3));
      } else p.copy(center).addScaledVector(n1, rho * Math.cos(w)).addScaledVector(n2, rho * Math.sin(w));
      position.set([p.x, p.y, p.z], n * 3);
      depth[n] = a <= funnel ? k * 0.5 : 0.5 + v;
      if (cells) cells.set([1, turnCells, (a <= funnel ? k * (wide - r + fall) : wide - r + fall + v * long) / 0.085, j / cols], n * 4);
      // Na borda vale a cor da parede em volta; a cor do ramo só entra no funil.
      tint.copy(around).lerp(near, a > funnel ? 1 : smooth(sink * 1.6)).lerp(rim, Math.sin(Math.PI * sink) * 0.8 + (a > funnel ? 0.4 : 0));
      if (a > funnel) tint.lerp(dark, f.blind ? 0.2 + 0.4 * smooth(v / 0.6) : cells ? 0.42 + 0.5 * smooth((v * long) / r / 4) : 0.62 + 0.36 * smooth((v * long) / r / 1.7));
      // A sombra já começa no funil: olhada de lado, a entrada é só o que se vê do ramo.
      else tint.lerp(dark, (f.blind ? 0.2 : cells ? 0.42 : 0.62) * (cells ? smooth(sink * 1.8) : sink ** 1.5));
      colors.set([tint.r, tint.g, tint.b], n * 3);
    }
  }
  const index: number[] = [];
  for (let a = 0; a < rows; a++)
    for (let b = 0; b < cols; b++) {
      const k = a * (cols + 1) + b;
      index.push(k, k + cols + 1, k + 1, k + cols + 1, k + cols + 2, k + 1);
    }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(position, 3));
  g.setAttribute("color", new T.BufferAttribute(colors, 3));
  if (cells) g.setAttribute("aCell", new T.BufferAttribute(cells, 4));
  // Parede com ondas: a borda acompanha o movimento e o fundo fica parado.
  const wave = region.features?.find((x): x is Extract<Feature, { kind: "peristalsis" | "segments" }> => x.kind === "peristalsis" || x.kind === "segments");
  if (wave) {
    const mid = new Float32Array(count * 3),
      tan = new Float32Array(count * 3),
      along = new Float32Array(count),
      move = new Float32Array(count * 4);
    for (let n = 0; n < count; n++) {
      p.fromArray(position, n * 3);
      const shift = p.clone().sub(P.rings[bore.ring].c).dot(P.rings[bore.ring].t),
        ring = P.rings[Math.min(P.rings.length - 1, Math.max(0, bore.ring + Math.round(shift / P.step)))];
      mid.set([ring.c.x, ring.c.y, ring.c.z], n * 3);
      tan.set([ring.t.x, ring.t.y, ring.t.z], n * 3);
      along[n] = P.rings[bore.ring].s + shift;
      move.set([wave.depth * waveEdge(ring.u) * (1 - smooth((depth[n] - 0.5) / 0.5)), wave.width, wave.spacing, wave.kind === "segments" ? -wave.rate : wave.speed], n * 4);
    }
    g.setAttribute("aMid", new T.BufferAttribute(mid, 3));
    g.setAttribute("aTan", new T.BufferAttribute(tan, 3));
    g.setAttribute("aS", new T.BufferAttribute(along, 1));
    g.setAttribute("aMove", new T.BufferAttribute(move, 4));
  }
  g.setIndex(index);
  g.computeVertexNormals();
  return { geometry: g, end: curve.getPointAt(1), radius: r * 0.86, at: P.rings[bore.ring].s };
}
