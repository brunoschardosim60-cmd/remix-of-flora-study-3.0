import { BufferAttribute, BufferGeometry, Mesh, Vector3, type Object3D } from "three";
import { grow } from "./renalParts";

/** Meio da janela que o modelo deixou aberta na frente do estômago, para mostrar a mucosa. Em metros. */
const pane = new Vector3(0.0602, 1.1526, 0.081);

/** A borda aberta mais perto de um ponto, na ordem em que a parede a percorre, com a normal da parede em cada vértice. */
export function rimNear(mesh: Mesh, spot: Vector3) {
  mesh.updateWorldMatrix(true, false);
  const { position, normal } = mesh.geometry.attributes, index = mesh.geometry.index!.array, v = new Vector3();
  const known = new Map<string, number>(), own: number[] = [], points: Vector3[] = [], normals: Vector3[] = [];
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
    const key = [v.x, v.y, v.z].map((n) => Math.round(n * 1e5)).join();
    if (!known.has(key)) { known.set(key, points.length); points.push(v.clone()); normals.push(new Vector3()); }
    own.push(known.get(key)!);
    normals[own[i]].add(v.fromBufferAttribute(normal, i).transformDirection(mesh.matrixWorld));
  }
  const edges = new Map<string, [number, number]>();
  for (let k = 0; k < index.length; k++) {
    const a = own[index[k]], b = own[index[k % 3 === 2 ? k - 2 : k + 1]];
    if (a !== b && !edges.delete(b + "/" + a)) edges.set(a + "/" + b, [a, b]);
  }
  const next = new Map(edges.values()), rims: number[][] = [];
  while (next.size) {
    const rim: number[] = [];
    for (let at = next.keys().next().value as number | undefined; at !== undefined && next.has(at);) { rim.push(at); const to: number = next.get(at)!; next.delete(at); at = to; }
    rims.push(rim);
  }
  const middle = (rim: number[]) => rim.reduce((sum, i) => sum.add(points[i]), new Vector3()).divideScalar(rim.length);
  const rim = rims.filter((r) => r.length > 2).sort((a, b) => middle(a).distanceTo(spot) - middle(b).distanceTo(spot))[0];
  return rim && { center: middle(rim), points: rim.map((i) => points[i]), normals: rim.map((i) => normals[i].normalize()) };
}

/** Fecha a abertura com uma parede que continua a curva da que existe em volta. */
export function patch({ center, points, normals }: NonNullable<ReturnType<typeof rimNear>>, rings = 10) {
  const count = points.length, out = normals.reduce((sum, n) => sum.add(n), new Vector3()).normalize();
  // Para onde a parede segue na borda, rumo ao meio; e quanto o meio sobe, se a curva for a de uma bola.
  const lean = points.map((p, i) => { const d = center.clone().sub(p); return d.addScaledVector(normals[i], -d.dot(normals[i])).normalize(); });
  const rise = points.reduce((sum, p, i) => sum + p.distanceTo(center) * Math.tan(Math.asin(Math.max(-0.95, Math.min(0.95, lean[i].dot(out)))) / 2), 0) / count;
  const top = center.clone().addScaledVector(out, rise), position: number[] = [], index: number[] = [], v = new Vector3(), flat = new Vector3();
  for (let k = 0; k < rings; k++) for (let i = 0; i < count; i++) {
    const t = k / rings, p = points[i], far = p.distanceTo(top);
    flat.copy(top).sub(p).addScaledVector(out, -flat.dot(out)).normalize();
    v.copy(p).multiplyScalar(2 * t ** 3 - 3 * t ** 2 + 1).addScaledVector(lean[i], far * (t ** 3 - 2 * t ** 2 + t)).addScaledVector(top, 3 * t ** 2 - 2 * t ** 3).addScaledVector(flat, far * (t ** 3 - t ** 2));
    position.push(v.x, v.y, v.z);
  }
  position.push(top.x, top.y, top.z);
  for (let k = 0; k < rings; k++) for (let i = 0; i < count; i++) {
    const a = k * count + i, b = k * count + ((i + 1) % count);
    if (k === rings - 1) index.push(b, a, rings * count);
    else index.push(b, a, a + count, b, a + count, b + count);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(position), 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  normals.forEach((n, i) => geometry.attributes.normal.setXYZ(i, n.x, n.y, n.z));
  return geometry;
}

/** O estômago do boneco vem com uma janela na frente, e a mucosa aparecia nela como uma mancha. Por fora a parede é inteira. */
export function closeStomach(root: Object3D) {
  root.updateMatrixWorld(true);
  root.traverse((object) => {
    if (!(object instanceof Mesh) || object.userData.anatomyName !== "Stomach") return;
    const rim = rimNear(object, pane);
    if (rim && rim.center.distanceTo(pane) < 0.01) grow(object, patch(rim));
  });
}
