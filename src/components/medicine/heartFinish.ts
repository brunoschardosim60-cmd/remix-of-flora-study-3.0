import { BufferAttribute, BufferGeometry, Line3, Mesh, Plane, Vector3, type Object3D } from "three";
import { soften, weldFacets } from "./atlasSmooth";
import { archBranch, archCut, lungCut } from "./outerHeart";
import { grow } from "./renalParts";

/** Paredes do coração: de perto, os triângulos de 4 mm serrilhavam a borda da gordura. */
const wall = /^(left|right) (atrium|ventricle)$/i;
/** Grandes vasos: no arquivo são canos de dez lados, e as pontas cortadas não têm espessura. */
const pipe = /^(ascending aorta|aortic arch|brachiocephalic trunk|left common carotid artery|left subclavian artery|pulmonary trunk|bifurcation of pulmonary trunk|(left|right) pulmonary artery|(left|right) (superior|inferior) pulmonary vein|superior vena cava|inferior vena cava \((thoracic|abdominal) part\))$/i;

type Mouth = { ids: number[]; points: Vector3[]; normals: Vector3[]; into: Vector3; center: Vector3; radius: number };

/** As bocas de um cano, no espaço do corpo: a volta de pontos, a luz de cada um e para que lado fica o resto do cano. */
export function mouths(mesh: Mesh): Mouth[] {
  mesh.updateWorldMatrix(true, false);
  const { position, normal } = mesh.geometry.attributes, index = mesh.geometry.index!.array, count = position.count;
  const at = (i: number) => new Vector3().fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
  const edges = new Map<number, [number, number, number]>();
  for (let f = 0; f < index.length; f += 3) for (let k = 0; k < 3; k++) {
    const a = index[f + k], b = index[f + ((k + 1) % 3)];
    if (!edges.delete(b * count + a)) edges.set(a * count + b, [a, b, index[f + ((k + 2) % 3)]]);
  }
  const next = new Map([...edges.values()].map(([a, b, c]) => [a, { b, c }])), found: Mouth[] = [];
  while (next.size) {
    const ring: number[] = [], into = new Vector3();
    for (let i = next.keys().next().value as number | undefined; i !== undefined && next.has(i);) {
      const { b, c } = next.get(i)!;
      ring.push(i);
      into.add(at(c)).addScaledVector(at(i), -0.5).addScaledVector(at(b), -0.5);
      next.delete(i);
      i = b;
    }
    if (ring.length < 6) continue;
    const points = ring.map(at), center = points.reduce((sum, p) => sum.add(p), new Vector3()).divideScalar(ring.length);
    found.push({
      ids: ring, points, center, into: into.normalize(), radius: points.reduce((sum, p) => sum + p.distanceTo(center), 0) / ring.length,
      normals: ring.map((i) => new Vector3().fromBufferAttribute(normal, i).transformDirection(mesh.matrixWorld)),
    });
  }
  return found;
}

/** No coração isolado, estes vasos longos são cortados por um plano: o corte também precisa mostrar a espessura da parede. */
export const cuts: [RegExp, Plane][] = [
  [archBranch, new Plane(new Vector3(0, -1, 0), archCut)],
  [/^left pulmonary artery$/i, new Plane(new Vector3(...lungCut.normal), lungCut.constant)],
];

/** A volta em que um plano corta o cano. Quem fica é o lado para onde o plano aponta. */
export function sliceMouth(mesh: Mesh, plane: Plane): Mouth[] {
  mesh.updateWorldMatrix(true, false);
  const { position, normal } = mesh.geometry.attributes, index = mesh.geometry.index!.array, count = position.count;
  const p = Array.from({ length: count }, (_, i) => new Vector3().fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld)), d = p.map((v) => plane.distanceToPoint(v));
  const spots = new Map<number, { p: Vector3; n: Vector3 }>(), next = new Map<number, number>();
  const cross = (a: number, b: number) => {
    const key = Math.min(a, b) * count + Math.max(a, b), t = d[a] / (d[a] - d[b]);
    if (!spots.has(key)) spots.set(key, { p: p[a].clone().lerp(p[b], t), n: new Vector3().fromBufferAttribute(normal, a).lerp(new Vector3().fromBufferAttribute(normal, b), t).transformDirection(mesh.matrixWorld) });
    return key;
  };
  for (let f = 0; f < index.length; f += 3) {
    let from: number | undefined, to: number | undefined;
    for (let k = 0; k < 3; k++) {
      const a = index[f + k], b = index[f + ((k + 1) % 3)];
      if (d[a] >= 0 && d[b] < 0) from = cross(a, b);
      else if (d[a] < 0 && d[b] >= 0) to = cross(a, b);
    }
    if (from !== undefined && to !== undefined) next.set(from, to);
  }
  const found: Mouth[] = [];
  while (next.size) {
    const ring: number[] = [];
    for (let i = next.keys().next().value as number | undefined; i !== undefined && next.has(i);) { ring.push(i); const to: number = next.get(i)!; next.delete(i); i = to; }
    if (ring.length < 6) continue;
    const points = ring.map((i) => spots.get(i)!.p), center = points.reduce((sum, q) => sum.add(q), new Vector3()).divideScalar(points.length);
    // O cano pode chegar deitado ao plano: o forro segue a direção do cano, tirada da volta das normais.
    const normals = ring.map((i) => spots.get(i)!.n), into = new Vector3(), turn = new Vector3();
    normals.forEach((n, i) => into.add(turn.crossVectors(n, normals[(i + 1) % normals.length])));
    if (into.normalize().dot(plane.normal) < 0) into.negate();
    found.push({ ids: ring, points, normals, into, center, radius: points.reduce((sum, q) => sum + q.distanceTo(center), 0) / points.length });
  }
  return found;
}

/** O lábio de uma boca: a borda arredondada (ou reta, onde um plano corta), com a espessura da parede, e o forro que entra no cano. */
export function lip({ points, normals, into, radius }: Mouth, flat?: Plane) {
  const count = points.length, thick = Math.min(0.0016, Math.max(0.0007, radius * 0.14));
  // Quanto cada volta entra na parede e quanto avança pelo cano, em espessuras de parede.
  const edge = flat ? [[0, 0.03], [0.5, 0.03], [1, 0.03]] : [[0, 0], [0.12, -0.28], [0.5, -0.42], [0.88, -0.28], [1, 0]];
  const turns = [...edge, [1, (radius * 0.45) / thick], [1, (radius * 0.9) / thick]];
  const position: number[] = [], index: number[] = [];
  for (const [deep, along] of turns) points.forEach((p, i) => {
    const out = normals[i].clone().addScaledVector(into, -normals[i].dot(into)).normalize(), v = p.clone().addScaledVector(out, -deep * thick).addScaledVector(into, along * thick);
    if (flat && along < 0.1) v.addScaledVector(into, -(flat.distanceToPoint(v) - along * thick) / Math.max(0.3, into.dot(flat.normal)));
    position.push(v.x, v.y, v.z);
  });
  for (let k = 0; k < turns.length - 1; k++) for (let i = 0; i < count; i++) {
    const a = k * count + i, b = k * count + ((i + 1) % count);
    index.push(b, a, a + count, b, a + count, b + count);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(position), 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** Costura a boca de um cano na do seguinte: os pontos encostam e a luz passa de um para o outro sem risco. */
function sew(a: { mesh: Mesh; mouth: Mouth }, b: { mesh: Mesh; mouth: Mouth }) {
  const edge = new Line3(), foot = new Vector3(), { points, normals } = b.mouth, shared = new Vector3(), count = points.length;
  const light = b.mouth.ids.map(() => new Vector3()), set = (mesh: Mesh, id: number, n: Vector3) => { n.normalize().transformDirection(mesh.matrixWorld.clone().invert()); mesh.geometry.attributes.normal.setXYZ(id, n.x, n.y, n.z); };
  a.mouth.points.forEach((p, i) => {
    let least = Infinity, at = 0, part = 0;
    for (let k = 0; k < count; k++) {
      const t = edge.set(points[k], points[(k + 1) % count]).closestPointToPointParameter(p, true), d = edge.at(t, foot).distanceToSquared(p);
      if (d < least) { least = d; at = k; part = t; }
    }
    if (least > 0.003 ** 2) return;
    const other = (at + 1) % count, id = a.mouth.ids[i];
    foot.copy(points[at]).lerp(points[other], part).applyMatrix4(a.mesh.matrixWorld.clone().invert());
    a.mesh.geometry.attributes.position.setXYZ(id, foot.x, foot.y, foot.z);
    shared.copy(normals[at]).lerp(normals[other], part).add(a.mouth.normals[i]);
    light[part < 0.5 ? at : other].add(shared);
    set(a.mesh, id, shared.clone());
  });
  light.forEach((n, k) => { if (n.lengthSq()) set(b.mesh, b.mouth.ids[k], n); });
}

/** Dá espessura à ponta que um plano reto deixa no cano. */
export function edge(mesh: Mesh, plane: Plane) {
  for (const mouth of sliceMouth(mesh, plane)) grow(mesh, lip(mouth, plane));
}

/** Arredonda o coração e os grandes vasos e dá espessura às pontas cortadas. O arquivo do modelo continua igual. */
export function finishHeart(root: Object3D) {
  const pipes: Mesh[] = [], muscle: Vector3[] = [];
  root.updateMatrixWorld(true);
  root.traverse((object) => {
    const raw = String(object.userData.anatomyName);
    if (!(object instanceof Mesh) || !(wall.test(raw) || pipe.test(raw))) return;
    const old = object.geometry;
    for (const key of Object.keys(old.attributes)) if (key !== "position" && key !== "normal") old.deleteAttribute(key);
    weldFacets(old, true);
    object.geometry = soften(old, old.index!.count / 3 < 4000 ? 2 : 1);
    old.dispose();
    if (pipe.test(raw)) pipes.push(object);
    else for (let i = 0, { position } = object.geometry.attributes; i < position.count; i++) muscle.push(new Vector3().fromBufferAttribute(position, i).applyMatrix4(object.matrixWorld));
  });
  // Onde um cano continua no outro não há ponta: o lábio é só das bocas que ficam à vista.
  const open = pipes.map((mesh) => ({ mesh, list: mouths(mesh) }));
  const alone = (mouth: Mouth) => !open.some(({ list }) => list.some((other) => other !== mouth && other.center.distanceTo(mouth.center) < Math.max(0.004, mouth.radius * 0.5)));
  // A boca colada no coração também não aparece, e o forro dela furava a raiz do vaso, que estreita logo acima.
  const planted = ({ points }: Mouth) => points.filter((p) => muscle.some((q) => q.distanceToSquared(p) < 0.0035 ** 2)).length > points.length * 0.6;
  const ends = open.flatMap(({ mesh, list }) => list.map((mouth) => ({ mesh, mouth })));
  ends.forEach((a, i) => { const b = ends.slice(i + 1).find((other) => other.mesh !== a.mesh && other.mouth.center.distanceTo(a.mouth.center) < 0.004 && Math.abs(other.mouth.radius - a.mouth.radius) < 0.003); if (b) sew(a, b); });
  for (const { mesh, list } of open.map(({ mesh, list }) => ({ mesh, list: list.filter((mouth) => alone(mouth) && !planted(mouth)) }))) for (const mouth of list) grow(mesh, lip(mouth));
  for (const mesh of pipes) for (const [raw, plane] of cuts) if (raw.test(String(mesh.userData.anatomyName))) edge(mesh, plane);
}
