import {
  BufferGeometry,
  Float32BufferAttribute,
  Mesh,
  MeshStandardMaterial,
  Vector3,
  MathUtils,
} from "three";
import { biologicalMaterial, type cuttingSurface } from "./labTissue";

// Local triangular prisms: the existing cut mesh supplies the upper nodes.
// Newly split edges are no longer shared, so each lip has its own deep nodes.
export function volumeZone(v: Vector3) {
  return v.y > 0.28 && v.y < 2.32 && Math.abs(v.x) < 0.62 && v.z > 0.26;
}
export function tissueVolume(mesh: Mesh, windows?: ReturnType<typeof cuttingSurface>) {
  const g = mesh.geometry,
    index = g.index,
    thickness: number = mesh.userData.thickness;
  if (!index || !g.userData.cut || !thickness) return;
  const position = g.attributes.position;
  const ids = new Map<number, number>(),
    rest: Vector3[] = [],
    surface: Vector3[] = [];
  const boundary = new Map<number, [number, number]>();
  const triangles: { a: number; b: number; c: number; area: number }[] = [];
  const v = new Vector3(),
    u = new Vector3();
  function area(points: Vector3[], a: number, b: number, c: number) {
    return v.subVectors(points[b], points[a]).cross(u.subVectors(points[c], points[a])).length();
  }
  function node(id: number) {
    let i = ids.get(id);
    if (i !== undefined) return i;
    i = rest.length;
    ids.set(id, i);
    rest.push(new Vector3().fromBufferAttribute(position, id));
    surface.push(new Vector3());
    return i;
  }
  function edge(a: number, b: number) {
    const key = Math.min(a, b) * position.count + Math.max(a, b);
    if (!boundary.delete(key)) boundary.set(key, [a, b]);
  }
  const base = g.userData.baseCount;
  for (let k = 0; k < index.count; k += 3) {
    const x = index.getX(k),
      y = index.getX(k + 1),
      z = index.getX(k + 2);
    if (!g.userData.budget[x] && !g.userData.budget[y] && !g.userData.budget[z]) continue;
    if (mesh.userData.partId === 0 && !volumeZone(v.fromBufferAttribute(position, x))) continue;
    const a = node(x),
      b = node(y),
      c = node(z);
    const size = area(rest, a, b, c);
    if (size < 1e-10) continue;
    triangles.push({ a, b, c, area: size });
    edge(x, y);
    edge(y, z);
    edge(z, x);
  }
  if (!triangles.length) return;
  const n = ids.size;
  const geo = new BufferGeometry(),
    faces: number[] = [];
  const points = new Float32BufferAttribute(new Float32Array(n * 9), 3);
  const colors = new Float32BufferAttribute(new Float32Array(n * 9), 3);
  const fat = mesh.userData.partId === 1;
  for (let i = 0; i < n; i++) {
    const grain = 0.88 + 0.12 * Math.sin(i * 42.7);
    colors.setXYZ(i, 1.25, 0.94, 0.89);
    colors.setXYZ(i + n, grain, 0.64 * grain, 0.52 * grain);
    colors.setXYZ(i + 2 * n, 0.5, 0.26, 0.22);
  }
  for (const { a, b, c } of triangles) faces.push(c + 2 * n, b + 2 * n, a + 2 * n);
  for (const [x, y] of boundary.values()) {
    if (x < base || y < base) continue;
    for (const offset of [0, n]) {
      const a = ids.get(x)! + offset,
        b = ids.get(y)! + offset;
      faces.push(a, a + n, b, b, a + n, b + n);
    }
  }
  geo.setAttribute("seamShift", new Float32BufferAttribute(new Float32Array(n * 9), 3));
  geo.setAttribute("position", points);
  geo.setAttribute("color", colors);
  geo.setIndex(faces);
  const material = biologicalMaterial(
    fat ? "#e5a755" : mesh.userData.partId === 0 ? "#c77e67" : "#9d4140",
    fat ? "viscera" : "muscle",
    3,
    windows,
  );
  material.vertexColors = true;
  const shell = new Mesh(geo, material);
  shell.frustumCulled = false;
  mesh.add(shell);
  const weights = new Float32Array(n),
    depths = new Float32Array(n);
  function update() {
    const parent = mesh.material as MeshStandardMaterial;
    shell.visible = parent.opacity === 1;
    if (!mesh.visible || !shell.visible) return;
    material.clippingPlanes = parent.clippingPlanes;
    weights.fill(0);
    depths.fill(0);
    for (const [id, i] of ids) mesh.getVertexPosition(id, surface[i]);
    // Approximate volume conservation bounded for sliver triangles and crossed incisions.
    for (const t of triangles) {
      const actual = area(surface, t.a, t.b, t.c);
      const depth = MathUtils.clamp(t.area / Math.max(actual, 1e-10), 0.64, 1.08);
      for (const i of [t.a, t.b, t.c]) {
        depths[i] += depth * t.area;
        weights[i] += t.area;
      }
    }
    for (const [id, i] of ids) {
      const p = surface[i],
        r = rest[i];
      const d = thickness * (weights[i] ? depths[i] / weights[i] : 1);
      // A deep attachment resists lateral traction. Subtract breathing from shear.
      v.subVectors(p, r);
      const morph = g.morphAttributes.position ?? [];
      for (let j = 0; j < morph.length - 1; j++)
        v.addScaledVector(u.fromBufferAttribute(morph[j], id), -(mesh.morphTargetInfluences?.[j] ?? 0));
      v.clampLength(0, thickness * 1.5);
      points.setXYZ(i, p.x, p.y, p.z);
      points.setXYZ(i + n, p.x - v.x * 0.14, p.y - v.y * 0.14, p.z - 0.4 * d);
      points.setXYZ(i + 2 * n, p.x - v.x * 0.55, p.y - v.y * 0.55, p.z - d - Math.max(0, v.z) * 0.45);
    }
    points.needsUpdate = true;
    geo.computeVertexNormals();
  }
  return {
    shell,
    update,
    triangles,
    dispose() {
      shell.removeFromParent();
      geo.dispose();
      material.dispose();
    },
  };
}
