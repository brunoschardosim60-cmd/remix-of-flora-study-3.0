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

/**
 * Fecha a abertura com uma parede que continua a curva da que existe em volta, como uma chapa fina presa na borda.
 * A borda vira uma soma de ondas, e cada onda some rumo ao meio na medida exata para a chapa ficar lisa também ali.
 */
export function patch({ center, points, normals }: NonNullable<ReturnType<typeof rimNear>>, rings = 12) {
  const count = points.length, out = normals.reduce((sum, n) => sum.add(n), new Vector3()).normalize();
  const waves = Math.min(16, Math.floor((count - 1) / 2)), turn = (m: number, i: number) => (m * i * 2 * Math.PI) / count;
  /** As ondas de um valor medido em cada ponto da borda: a parte cosseno e a parte seno. */
  const split = (value: Vector3[]) => Array.from({ length: waves + 1 }, (_, m) => {
    const part = [new Vector3(), new Vector3()], size = (m ? 2 : 1) / count;
    value.forEach((v, i) => { part[0].addScaledVector(v, size * Math.cos(turn(m, i))); part[1].addScaledVector(v, size * Math.sin(turn(m, i))); });
    return part;
  });
  const join = (parts: Vector3[][], i: number, scale: (m: number) => number) => parts.reduce((sum, [c, s], m) => sum.addScaledVector(c, scale(m) * Math.cos(turn(m, i))).addScaledVector(s, scale(m) * Math.sin(turn(m, i))), new Vector3());
  // No plano da abertura a borda encolhe até o meio; na altura, a chapa sai da borda na inclinação da parede.
  const tall = points.map((p) => out.clone().multiplyScalar(p.clone().sub(center).dot(out))), plan = split(points.map((p, i) => p.clone().sub(center).sub(tall[i])));
  const slope = normals.map((n, i) => { const way = join(plan, i, (m) => m); return out.clone().multiplyScalar(-way.dot(n) / Math.max(0.2, n.dot(out))); });
  const height = split(tall), rise = split(slope), position: number[] = [], index: number[] = [];
  for (let k = 0; k <= rings; k++) for (let i = 0; i < (k < rings ? count : 1); i++) {
    const r = 1 - k / rings, bend = (r * r - 1) / 2;
    const v = k ? join(plan, i, (m) => r ** m).add(join(height, i, (m) => r ** m * (1 - m * bend))).add(join(rise, i, (m) => r ** m * bend)).add(center) : points[i];
    position.push(v.x, v.y, v.z);
  }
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
