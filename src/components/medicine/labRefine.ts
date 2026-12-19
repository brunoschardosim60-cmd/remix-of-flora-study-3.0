import { BufferGeometry, Float32BufferAttribute } from "three";

// Conforming head refinement. Split shared edges once, including the transition
// ring at the neck, so the original surgical torso keeps its connectivity.
export function refineHead(g: BufferGeometry) {
  const p = g.attributes.position,
    index = g.index;
  if (!index) return;
  const coords = Array.from(p.array),
    faces: number[] = [],
    split = new Map<number, number>();
  const near = (i: number) => p.getY(i) > 2.39 && Math.abs(p.getX(i)) < 0.48;
  function mid(a: number, b: number) {
    if (!near(a) || !near(b)) return -1;
    const key = Math.min(a, b) * p.count + Math.max(a, b);
    let id = split.get(key);
    if (id === undefined) {
      id = coords.length / 3;
      split.set(key, id);
      for (let k = 0; k < 3; k++) coords.push((coords[a * 3 + k] + coords[b * 3 + k]) * 0.5);
    }
    return id;
  }
  const neighbors = new Map<number, Set<number>>();
  function face(a: number, b: number, c: number) {
    faces.push(a, b, c);
    for (const i of [a, b, c]) {
      if (coords[i * 3 + 1] < 2.42) continue;
      if (!neighbors.has(i)) neighbors.set(i, new Set());
      neighbors.get(i)!.add(a).add(b).add(c).delete(i);
    }
  }
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i),
      b = index.getX(i + 1),
      c = index.getX(i + 2);
    const ab = mid(a, b),
      bc = mid(b, c),
      ca = mid(c, a);
    if (ab >= 0 && bc >= 0 && ca >= 0) {
      face(a, ab, ca);
      face(ab, b, bc);
      face(ca, bc, c);
      face(ab, bc, ca);
    } else if (ab >= 0) {
      face(a, ab, c);
      face(ab, b, c);
    } else if (bc >= 0) {
      face(b, bc, a);
      face(bc, c, a);
    } else if (ca >= 0) {
      face(c, ca, b);
      face(ca, a, b);
    } else faces.push(a, b, c);
  }
  for (const factor of [0.55, 0.48, -0.27, 0.45, -0.22]) {
    const old = coords.slice();
    for (const [i, ring] of neighbors) {
      if (!ring.size) continue;
      for (let k = 0; k < 3; k++) {
        let sum = 0;
        for (const j of ring) sum += old[j * 3 + k];
        coords[i * 3 + k] += factor * (sum / ring.size - old[i * 3 + k]);
      }
    }
  }
  g.setAttribute("position", new Float32BufferAttribute(coords, 3));
  g.deleteAttribute("normal");
  g.setIndex(faces);
}
