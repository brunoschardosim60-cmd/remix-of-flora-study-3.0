import {
  Box3,
  BufferAttribute,
  BufferGeometry,
  Float32BufferAttribute,
  MathUtils,
  Mesh,
  Vector3,
  type Intersection,
} from "three";
import type { LabPart } from "./labModels";

// Map a hit on the animated triangles back to its reference coordinates.
export function restPoint(part: LabPart, hit: Intersection) {
  const { face, barycoord } = hit;
  if (!face || !barycoord) return part.mesh.worldToLocal(hit.point.clone());
  const pos = (hit.object instanceof Mesh ? hit.object : part.mesh).geometry.attributes.position;
  const p = new Vector3(),
    v = new Vector3();
  for (const k of ["a", "b", "c"] as const) {
    p.addScaledVector(
      v.fromBufferAttribute(pos, face[k]),
      barycoord[k === "a" ? "x" : k === "b" ? "y" : "z"],
    );
  }
  return p;
}

export type Stroke = { points: Vector3[]; toward: Vector3 };
type Offset = { sign: number; delta: Vector3; station: number };
export type CutNode = { i: number; station: number; delta: Vector3 };

// Duplicate the two sides of each crossed edge. Reuse the interpolation
// weights for all physiological morph targets so the wound moves with the organ.
export function incise(g: BufferGeometry, stroke: Stroke, body = false) {
  const { toward } = stroke;
  const points = stroke.points.map((p, i, all) =>
    !i || i === all.length - 1
      ? p
      : p
          .clone()
          .multiplyScalar(0.5)
          .addScaledVector(all[i - 1], 0.25)
          .addScaledVector(all[i + 1], 0.25),
  );
  if (points.length < 2) return null;
  const bounds = new Box3().setFromPoints(points).expandByScalar(0.28);
  let length = 0;
  const segments = points.slice(1).map((end, i) => {
    const from = points[i],
      dir = end.clone().sub(from),
      len = dir.length(),
      start = length;
    length += len;
    const side = dir.clone().cross(toward).normalize();
    return { from, dir: dir.normalize(), len, start, side };
  });
  const start = points[0];
  const fine = body && (start.y > 2.4 || start.y < -2.8 || (Math.abs(start.x) > 0.7 && start.y < 0.55));
  if (length < (fine ? 0.025 : 0.045)) return null;
  const reach = fine ? 0.106 : body ? 0.195 : 0.27;
  const amp = Math.min(fine ? 0.067 : 0.174, length * 0.32);
  // Blend the normals on either side of a bend to keep the two lips continuous.
  const sides = points.map((_, i) =>
    segments[Math.max(0, i - 1)].side
      .clone()
      .add(segments[Math.min(i, segments.length - 1)].side)
      .normalize(),
  );
  const blend = new Vector3();
  const temp = new Vector3();
  function field(p: Vector3): Offset {
    let closest = Infinity,
      sign = 1,
      station = 0,
      nearest = 0,
      mix = 0;
    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i];
      const x = MathUtils.clamp(temp.subVectors(p, seg.from).dot(seg.dir), 0, seg.len);
      temp.addScaledVector(seg.dir, -x);
      const dist = temp.lengthSq();
      if (dist >= closest) continue;
      closest = dist;
      station = seg.start + x;
      nearest = i;
      mix = x / (seg.len || 1);
    }
    const seg = segments[nearest];
    const side = blend.lerpVectors(sides[nearest], sides[nearest + 1], mix).normalize();
    sign = temp
      .subVectors(p, seg.from)
      .addScaledVector(seg.dir, -seg.len * mix)
      .dot(side);
    const inward = Math.sqrt(Math.max(0, closest - sign * sign));
    const taper = Math.sin(Math.PI * Math.min(1, station / length)) ** 0.72;
    const weight =
      amp *
      taper *
      (1 - MathUtils.smoothstep(Math.abs(sign), 0, reach)) *
      (1 - MathUtils.smoothstep(inward, fine ? 0.014 : 0.026, fine ? 0.044 : 0.086));
    return { station, sign, delta: side.clone().multiplyScalar(weight) };
  }
  const position = g.attributes.position,
    normal = g.attributes.normal;
  const colors = g.attributes.color;
  const morphs = g.morphAttributes.position ?? [];
  const previous = g.userData.retract ? morphs[morphs.length - 1] : null;
  // Spend a bounded displacement budget per vertex, even on repeated passes.
  const budget: number[] = g.userData.budget?.slice() ?? new Array(position.count).fill(0);
  const severed = new Set<string>(g.userData.severed);
  const parents: [number, number, number, number][] = [];
  const damp = (used: number) => 1 - MathUtils.smoothstep(used, 0.015, 0.153);
  const nodes: CutNode[] = [];
  const pairs: [number, number][] = [];
  const fields = new Map<number, Offset>();
  const pos = Array.from(position.array),
    norm = Array.from(normal.array);
  const shade = colors ? Array.from(colors.array) : new Array<number>(pos.length).fill(1);
  const targets = morphs.slice(0, morphs.length - (previous ? 1 : 0)).map((m) => Array.from(m.array));
  // Sombra e película do coração por dentro: acompanham os vértices novos.
  const film = g.attributes.shade as BufferAttribute | undefined,
    films = film ? Array.from(film.array) : [];
  const pull = previous ? Array.from(previous.array) : new Array<number>(pos.length).fill(0);
  const indices: number[] = [];
  const edges: [number, number][] = [];
  const point = new Vector3(),
    faceNormal = new Vector3();
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i);
    if (!bounds.containsPoint(point)) continue;
    if (body && faceNormal.fromBufferAttribute(normal, i).dot(toward) < -0.1) continue;
    const f = field(point);
    f.delta.multiplyScalar(damp(budget[i]));
    fields.set(i, f);
    const margin =
      (1 - MathUtils.smoothstep(Math.abs(f.sign), 0, 0.063)) * Math.min(1, f.delta.length() / 0.06);
    shade[i * 3 + 1] *= 1 - 0.38 * margin;
    shade[i * 3 + 2] *= 1 - 0.32 * margin;
    const s = f.sign < 0 ? -1 : 1;
    if (f.delta.lengthSq() > 1e-10)
      nodes.push({ i, station: f.station, delta: f.delta.clone().multiplyScalar(s) });
    pull[i * 3] += s * f.delta.x;
    pull[i * 3 + 1] += s * f.delta.y;
    pull[i * 3 + 2] += s * f.delta.z;
  }
  const edgeCache = new Map<string, number>();
  function seam(a: number, b: number, side: number) {
    const key = Math.min(a, b) + "/" + Math.max(a, b) + "/" + side;
    if (edgeCache.has(key)) return edgeCache.get(key)!;
    const fa = fields.get(a)!,
      fb = fields.get(b)!;
    const t = fa.sign / (fa.sign - fb.sign);
    const idx = pos.length / 3;
    parents.push([idx, a, b, t]);
    severed.add(Math.min(a, b) + "/" + Math.max(a, b));
    const val = (arr: ArrayLike<number>, k: number) => MathUtils.lerp(arr[a * 3 + k], arr[b * 3 + k], t);
    const loc = new Vector3(val(pos, 0), val(pos, 1), val(pos, 2));
    const { delta, station } = field(loc);
    const used = MathUtils.lerp(budget[a], budget[b], t);
    delta.multiplyScalar(damp(used));
    budget.push(used + delta.length());
    nodes.push({ i: idx, station, delta: delta.clone().multiplyScalar(side) });
    const partner = edgeCache.get(Math.min(a, b) + "/" + Math.max(a, b) + "/" + -side);
    if (partner !== undefined && delta.lengthSq() > 1e-8) pairs.push([idx, partner]);
    const roll = Math.min(1, delta.length() / 0.04);
    for (let k = 0; k < 3; k++) {
      pos.push(loc.getComponent(k));
      norm.push(val(norm, k) - side * delta.getComponent(k) * 3);
      shade.push(val(shade, k) * (1 - roll * (k === 0 ? 0.24 : 0.68)));
      pull.push((previous ? val(previous.array, k) : 0) + side * delta.getComponent(k));
      for (const target of targets) target.push(val(target, k));
    }
    if (film) for (let k = 0; k < 4; k++) films.push(Math.round(MathUtils.lerp(films[a * 4 + k], films[b * 4 + k], t)));
    edgeCache.set(key, idx);
    return idx;
  }
  const index = g.index;
  for (let i = 0; i < (index?.count ?? position.count); i += 3) {
    const a = index ? index.getX(i) : i,
      b = index ? index.getX(i + 1) : i + 1,
      c = index ? index.getX(i + 2) : i + 2;
    if (!fields.has(a) || !fields.has(b) || !fields.has(c)) {
      indices.push(a, b, c);
      continue;
    }
    const tri = [a, b, c];
    const signs = tri.map((n) => (fields.get(n)!.sign < 0 ? -1 : 1));
    if (signs.every((s) => s === signs[0]) || tri.every((n) => fields.get(n)!.delta.lengthSq() < 1e-10)) {
      indices.push(a, b, c);
      continue;
    }
    // Reject false sign changes away from the traced line (folds or a tight U-turn).
    const crossings = tri.filter((_, j) => signs[j] !== signs[(j + 1) % 3]);
    if (
      crossings.some((n) => {
        const m = tri[(tri.indexOf(n) + 1) % 3],
          u = fields.get(n)!,
          v = fields.get(m)!;
        const d = point.fromBufferAttribute(position, n).distanceTo(temp.fromBufferAttribute(position, m));
        return (
          Math.abs(u.sign - v.sign) > d * 1.75 + 0.003 || Math.abs(u.station - v.station) > d * 3 + 0.025
        );
      })
    ) {
      indices.push(a, b, c);
      continue;
    }
    for (const side of [-1, 1]) {
      const poly: number[] = [];
      for (let j = 0; j < 3; j++) {
        const k = (j + 1) % 3;
        if (signs[j] === side) poly.push(tri[j]);
        if (signs[j] !== signs[k]) poly.push(seam(tri[j], tri[k], side));
      }
      const rim = poly.filter((n) => n >= position.count);
      if (
        rim.length === 2 &&
        new Vector3().fromArray(pos, rim[0] * 3).distanceToSquared(new Vector3().fromArray(pos, rim[1] * 3)) >
          1e-10
      )
        edges.push([rim[0], rim[1]]);
      for (let k = 2; k < poly.length; k++) indices.push(poly[0], poly[k - 1], poly[k]);
    }
  }
  if (!pairs.length || !edges.length) return null;
  for (const node of nodes) if (node.i < position.count) budget[node.i] += node.delta.length();
  const next = new BufferGeometry();
  next.setIndex(indices);
  next.setAttribute("position", new Float32BufferAttribute(pos, 3));
  next.setAttribute("normal", new Float32BufferAttribute(norm, 3));
  next.setAttribute("color", new Float32BufferAttribute(shade, 3));
  if (film) next.setAttribute("shade", new BufferAttribute(new Uint8Array(films), 4, true));
  next.morphTargetsRelative = true;
  next.morphAttributes.position = [...targets, pull].map(
    (arr) => new BufferAttribute(new Float32Array(arr), 3),
  );
  next.setAttribute("seamShift", new BufferAttribute(new Float32Array(pos.length), 3));
  next.userData.baseCount = g.userData.baseCount ?? position.count;
  next.userData.cut = { nodes, pairs, length, parents };
  next.userData.budget = budget;
  next.userData.severed = severed;
  next.userData.retract = true;
  next.userData.edges = edges;
  next.userData.depthAxis = toward.clone().negate();
  next.computeBoundingSphere();
  return next;
}
