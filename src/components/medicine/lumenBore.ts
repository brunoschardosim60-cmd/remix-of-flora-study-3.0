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
  wall: (ring: number, theta: number) => number;
};
const RADIAL = 96;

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
        return [{ f, region, root: center.addScaledVector(out, lo), dir: out, cut: Math.max(f.radius * 1.4, mean * 0.05), reach: mean, ring: i, inside: (p) => insideRoom(room, p), wall: (k, a) => wallRadius(P, k, a, state) }];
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
        for (let k = Math.max(0, i - window); k <= Math.min(P.rings.length - 1, i + window); k++) {
          if (P.rings[k].region !== index && P.route.regions[P.rings[k].region].room) continue;
          const d = Math.abs(arm.copy(p).sub(P.rings[k].c).dot(P.rings[k].t));
          if (d < near) {
            near = d;
            best = k;
          }
        }
        arm.copy(p).sub(P.rings[best].c);
        return wallRadius(P, best, angleOf(P.rings[best], arm), state) - Math.sqrt(Math.max(0, arm.lengthSq() - arm.dot(P.rings[best].t) ** 2));
      };
      return [{ f, region, root: pointOn(ring, theta, rho), dir, cut, reach: rho, ring: i, inside, wall: (k, a) => wallRadius(P, k, a, state) }];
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
    hide = 0.035 * cut;
  const begin = root.clone().addScaledVector(dir, fall);
  const path = f.path?.map((q) => new T.Vector3(...q));
  const openingRegion = P.rings[bore.ring].region,
    collisionRings = P.rings.flatMap((ring, i) => {
      if (i % 2 !== 0 || P.route.regions[ring.region].room || (ring.region === openingRegion && Math.abs(i - bore.ring) * P.step < bore.reach * 1.3)) return [];
      return [{ ring, i, radius: ring.r * 2 }];
    });
  const maxRadius = collisionRings.reduce((max, entry) => Math.max(max, entry.radius), 0),
    cellSize = Math.max(1, (maxRadius * 2 + r + 0.1) * 2),
    cells = new Map<string, typeof collisionRings>();
  const cellKey = (x: number, y: number, z: number) => `${Math.floor(x / cellSize)},${Math.floor(y / cellSize)},${Math.floor(z / cellSize)}`;
  for (const entry of collisionRings) {
    const key = cellKey(entry.ring.c.x, entry.ring.c.y, entry.ring.c.z),
      cell = cells.get(key);
    if (cell) cell.push(entry);
    else cells.set(key, [entry]);
  }
  const makeCurve = (bend: T.Vector3) =>
    new T.CatmullRomCurve3(
      path
        ? [begin, ...path]
        : [
            begin,
            begin.clone().addScaledVector(dir, f.length * 0.16).addScaledVector(bend, f.length * 0.12),
            begin.clone().addScaledVector(dir, f.length * 0.4).addScaledVector(bend, f.length * 0.5),
            begin.clone().addScaledVector(dir, f.length * 0.58).addScaledVector(bend, f.length),
          ],
      false,
      "centripetal",
    );
  const hitsWall = (curve: T.CatmullRomCurve3) => {
    const point = new T.Vector3(),
      radial = new T.Vector3(),
      samples = Math.max(tube * 2, 96);
    for (let sample = 1; sample <= samples; sample++) {
      const v = sample / samples;
      curve.getPointAt(v, point);
      const [cx, cy, cz] = [Math.floor(point.x / cellSize), Math.floor(point.y / cellSize), Math.floor(point.z / cellSize)];
      for (let xCell = cx - 1; xCell <= cx + 1; xCell++)
        for (let yCell = cy - 1; yCell <= cy + 1; yCell++)
          for (let zCell = cz - 1; zCell <= cz + 1; zCell++)
            for (const { ring, i, radius } of cells.get(`${xCell},${yCell},${zCell}`) ?? []) {
              const x = point.x - ring.c.x,
                y = point.y - ring.c.y,
                z = point.z - ring.c.z,
                along = x * ring.t.x + y * ring.t.y + z * ring.t.z,
                clearance = ring.r * 0.08;
              if (Math.abs(along) > r + clearance + 0.1) continue;
              const radialSq = x * x + y * y + z * z - along * along,
                broad = radius + r + clearance + 0.1;
              if (radialSq > broad * broad) continue;
              radial.set(x, y, z).addScaledVector(ring.t, -along);
              const wall = bore.wall(i, angleOf(ring, radial));
              if (radial.length() < wall + clearance + r) return Math.max(0, (sample - 2) / samples);
            }
    }
    return 1;
  };
  let curve: T.CatmullRomCurve3, endAt: number;
  curve = makeCurve(f.bend ? vectorOf(f.bend) : e1);
  endAt = hitsWall(curve);
  if (!path && curve.getLength() * endAt < r * 2) {
    let bestLength = curve.getLength() * endAt;
    for (let k = 0; k < 8; k++) {
      const angle = (k / 8) * Math.PI * 2,
        bend = e1.clone().multiplyScalar(Math.cos(angle)).addScaledVector(e2, Math.sin(angle)),
        candidate = makeCurve(bend),
        safeAt = hitsWall(candidate),
        safeLength = candidate.getLength() * safeAt;
      if (safeLength > bestLength) {
        curve = candidate;
        endAt = safeAt;
        bestLength = safeLength;
      }
    }
  }
  const count = (rows + 1) * (cols + 1);
  const position = new Float32Array(count * 3),
    colors = new Float32Array(count * 3),
    depth = new Float32Array(count);
  const near = new T.Color(f.color ?? region.color),
    rim = near.clone().lerp(new T.Color("#c96d68"), 0.28),
    dark = new T.Color("#160707"),
    tint = new T.Color();
  let n1 = e1.clone(),
    n2 = e2.clone(),
    way = dir.clone();
  const center = new T.Vector3(),
    long = curve.getLength() * endAt;
  for (let a = 0; a <= rows; a++) {
    const v = a <= funnel ? 0 : (a - funnel) / tube;
    if (a > funnel) {
      const next = curve.getTangentAt(v * endAt).normalize(),
        turn = new T.Quaternion().setFromUnitVectors(way, next);
      n1 = n1.clone().applyQuaternion(turn);
      n2 = n2.clone().applyQuaternion(turn);
      way = next;
      curve.getPointAt(v * endAt, center);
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
          .addScaledVector(dir, wall + fall * (1 - Math.sqrt(Math.max(0, 1 - sink * sink))) - (f.lip ?? 0.1 * r) * Math.sin(Math.PI * sink) * smooth(sink * 3));
      } else p.copy(center).addScaledVector(n1, rho * Math.cos(w)).addScaledVector(n2, rho * Math.sin(w));
      position.set([p.x, p.y, p.z], n * 3);
      depth[n] = a <= funnel ? k * 0.5 : 0.5 + v;
      tint.copy(near).lerp(rim, Math.sin(Math.PI * sink) * 0.8 + (a > funnel ? 0.4 : 0));
      if (a > funnel) tint.lerp(dark, (f.blind ? 0.55 + 0.45 * smooth((v - 0.7) / 0.3) : 0.97 + 0.03 * smooth((v - 0.7) / 0.3)) * smooth((v - 0.04) / 0.62));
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
  return { geometry: g, end: curve.getPointAt(endAt), radius: mix(r, r * 1.05, 1), at: P.rings[bore.ring].s };
}
