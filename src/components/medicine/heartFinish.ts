import { BufferAttribute, BufferGeometry, Mesh, Vector3, type Object3D } from "three";
import { soften, weldFacets } from "./atlasSmooth";
import { grow } from "./renalParts";

/** Paredes do coração: de perto, os triângulos de 4 mm serrilhavam a borda da gordura. */
const wall = /^(left|right) (atrium|ventricle)$/i;
/** Grandes vasos: no arquivo são canos de dez lados, e as pontas cortadas não têm espessura. */
const pipe = /^(ascending aorta|aortic arch|brachiocephalic trunk|left common carotid artery|left subclavian artery|pulmonary trunk|bifurcation of pulmonary trunk|(left|right) pulmonary artery|(left|right) (superior|inferior) pulmonary vein|superior vena cava|inferior vena cava \((thoracic|abdominal) part\))$/i;

type Mouth = { points: Vector3[]; normals: Vector3[]; into: Vector3; center: Vector3; radius: number };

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
      points, center, into: into.normalize(), radius: points.reduce((sum, p) => sum + p.distanceTo(center), 0) / ring.length,
      normals: ring.map((i) => new Vector3().fromBufferAttribute(normal, i).transformDirection(mesh.matrixWorld)),
    });
  }
  return found;
}

/** O lábio de uma boca: a borda arredondada, com a espessura da parede, e o forro que entra no cano. */
export function lip({ points, normals, into, radius }: Mouth) {
  const count = points.length, thick = Math.min(0.0016, Math.max(0.0007, radius * 0.14));
  // Quanto cada volta entra na parede e quanto avança pelo cano, em espessuras de parede.
  const turns = [[0, 0], [0.12, -0.28], [0.5, -0.42], [0.88, -0.28], [1, 0], [1, (radius * 0.45) / thick], [1, (radius * 0.9) / thick]];
  const position: number[] = [], index: number[] = [];
  for (const [deep, along] of turns) points.forEach((p, i) => {
    const out = normals[i].clone().addScaledVector(into, -normals[i].dot(into)).normalize(), v = p.clone().addScaledVector(out, -deep * thick).addScaledVector(into, along * thick);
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

/** Arredonda o coração e os grandes vasos e dá espessura às pontas cortadas. O arquivo do modelo continua igual. */
export function finishHeart(root: Object3D) {
  const pipes: Mesh[] = [];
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
  });
  // Onde um cano continua no outro não há ponta: o lábio é só das bocas que ficam à vista.
  const open = pipes.map((mesh) => ({ mesh, list: mouths(mesh) }));
  const alone = (mouth: Mouth) => !open.some(({ list }) => list.some((other) => other !== mouth && other.center.distanceTo(mouth.center) < Math.max(0.004, mouth.radius * 0.5)));
  for (const { mesh, list } of open.map(({ mesh, list }) => ({ mesh, list: list.filter(alone) }))) for (const mouth of list) grow(mesh, lip(mouth));
}
