/** Fecha a janela que o modelo abre na frente do estômago: na prancha ele aparece inteiro, por fora. */
import { BufferAttribute, BufferGeometry, Mesh, Vector3 } from "three";
import type { Piece } from "./desenhar";

/** Emenda lisa sobre a borda aberta mais perto de `near`: continua a curva da parede até o meio. */
export function patch(piece: Piece, near: Vector3) {
  const { geometry, matrixWorld } = piece.mesh, position = geometry.attributes.position, index = geometry.index!;
  const place: Vector3[] = [], known = new Map<string, number>(), same: number[] = [];
  for (let i = 0; i < position.count; i++) {
    const v = new Vector3().fromBufferAttribute(position, i).applyMatrix4(matrixWorld), key = v.toArray().map((n) => Math.round(n * 2e5)).join();
    place.push(v);
    if (!known.has(key)) known.set(key, i);
    same.push(known.get(key)!);
  }
  // Borda: lados que pertencem a um triângulo só, com o canto oposto dele.
  const sides = new Map<string, { a: number; b: number; far: number; n: number }>();
  for (let k = 0; k < index.count; k += 3) {
    const t = [0, 1, 2].map((j) => same[index.getX(k + j)]);
    for (let j = 0; j < 3; j++) {
      const a = t[j], b = t[(j + 1) % 3], key = a < b ? a + "/" + b : b + "/" + a, old = sides.get(key);
      if (old) old.n++; else sides.set(key, { a, b, far: t[(j + 2) % 3], n: 1 });
    }
  }
  const next = new Map<number, number[]>(), inward = new Map<number, Vector3>();
  for (const { a, b, far, n } of sides.values()) {
    if (n !== 1 || a === b) continue;
    (next.get(a) ?? next.set(a, []).get(a)!).push(b);
    (next.get(b) ?? next.set(b, []).get(b)!).push(a);
    const along = place[b].clone().sub(place[a]).normalize(), out = place[a].clone().add(place[b]).multiplyScalar(0.5).sub(place[far]);
    out.addScaledVector(along, -out.dot(along)).normalize();
    for (const i of [a, b]) (inward.get(i) ?? inward.set(i, new Vector3()).get(i)!).add(out);
  }
  let start = -1, best = Infinity;
  for (const i of next.keys()) { const d = place[i].distanceTo(near); if (d < best) { best = d; start = i; } }
  const ring = [start];
  for (let before = -1, at = start; ;) { const go = next.get(at)!.find((i) => i !== before && (i === start || !ring.includes(i))); if (go === undefined || go === start) break; ring.push(go); before = at; at = go; }

  const centre = ring.reduce((sum, i) => sum.add(place[i]), new Vector3()).divideScalar(ring.length), up = new Vector3(), arm = new Vector3();
  ring.forEach((i, k) => up.add(arm.copy(place[i]).sub(centre).cross(place[ring[(k + 1) % ring.length]].clone().sub(centre))));
  up.normalize(); if (up.z < 0) up.negate();
  const starts = ring.map((i) => inward.get(i)!.clone().normalize());
  const rise = ring.reduce((sum, i, k) => sum + centre.distanceTo(place[i]) * starts[k].dot(up), 0) / ring.length / 2;
  const top = centre.clone().addScaledVector(up, rise), rows = 14, points: number[] = [], faces: number[] = [];
  for (let r = 0; r < rows; r++) {
    const t = r / rows, t2 = t * t, t3 = t2 * t;
    ring.forEach((i, k) => {
      const from = place[i], long = from.distanceTo(top), end = top.clone().sub(from); end.addScaledVector(up, -end.dot(up)).normalize();
      new Vector3().addScaledVector(from, 2 * t3 - 3 * t2 + 1).addScaledVector(starts[k], (t3 - 2 * t2 + t) * long).addScaledVector(top, -2 * t3 + 3 * t2).addScaledVector(end, (t3 - t2) * long).toArray(points, points.length);
    });
  }
  const n = ring.length, last = rows * n;
  top.toArray(points, points.length);
  for (let r = 0; r < rows; r++) for (let k = 0; k < n; k++) {
    const a = r * n + k, b = r * n + ((k + 1) % n);
    if (r === rows - 1) faces.push(a, b, last); else faces.push(a, b, a + n, b, b + n, a + n);
  }
  const lid = new BufferGeometry();
  lid.setAttribute("position", new BufferAttribute(new Float32Array(points), 3));
  lid.setIndex(faces);
  lid.computeVertexNormals();
  // Na emenda, a mesma direção da parede em volta, para a luz não marcar a borda.
  const normal = geometry.attributes.normal, v = new Vector3(), mine = lid.attributes.normal;
  ring.forEach((i, k) => { v.fromBufferAttribute(normal, i).transformDirection(matrixWorld); if (v.dot(arm.fromBufferAttribute(mine, k)) < 0) v.negate(); mine.setXYZ(k, v.x, v.y, v.z); });
  return new Mesh(lid);
}
