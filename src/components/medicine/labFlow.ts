import {
  CatmullRomCurve3,
  Color,
  Group,
  InstancedMesh,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  Plane,
  SphereGeometry,
  Vector3,
} from "three";
import { interiorFlow } from "./heartInterior";

const smooth = MathUtils.smoothstep;

// Schematic streamlines through the chambers and vessels of the interior heart.
// Travel across each valve advances only during its open phase.
export function circulation() {
  const root = new Group();
  const paths = interiorFlow.map((p) => ({ ...p, curve: new CatmullRomCurve3(p.points) }));
  // Biconcave markers, enlarged for visibility.
  const cell = new SphereGeometry(1, 24, 16);
  const attr = cell.attributes.position;
  for (let i = 0; i < attr.count; i++) {
    const r2 = attr.getX(i) ** 2 + attr.getZ(i) ** 2;
    attr.setY(i, attr.getY(i) * (0.115 + 0.62 * r2));
  }
  cell.computeVertexNormals();
  const perPath = 36;
  const cells = new InstancedMesh(
    cell,
    new MeshStandardMaterial({ roughness: 0.32, emissive: 0x420507 }),
    paths.length * perPath,
  );
  cells.frustumCulled = false;
  root.add(cells);
  const dummy = new Object3D(),
    point = new Vector3();
  const samples = paths.map(({ curve }) => {
    const frames = curve.computeFrenetFrames(200, false);
    return { ...frames, points: curve.getSpacedPoints(200) };
  });
  paths.forEach(({ rich }, j) => {
    for (let i = 0; i < perPath; i++)
      cells.setColorAt(
        j * perPath + i,
        new Color(rich ? "#ff492d" : "#aa153a").multiplyScalar(0.82 + (i % 4) * 0.1),
      );
  });
  function tick(t: number, eye?: Vector3) {
    const filling = smooth(t, 0.62, 0.99) * 0.7 + smooth(t, 0, 0.11) * 0.3;
    const ejection = smooth(t, 0.21, 0.47);
    paths.forEach(({ kind }, j) => {
      const advance = kind === 2 ? ejection : kind === 1 ? filling : t;
      const { points, normals, binormals } = samples[j];
      for (let i = 0; i < perPath; i++) {
        const u = (i / perPath + advance) % 1;
        const k = Math.min(199, Math.floor(200 * u));
        const r = (kind === 1 ? 0.035 : 0.062) * Math.sqrt(((i * 71) % 37) / 37),
          angle = i * 2.4 + u * 3;
        point.lerpVectors(points[k], points[k + 1], u * 200 - k);
        dummy.position
          .copy(point)
          .addScaledVector(normals[k], r * Math.cos(angle))
          .addScaledVector(binormals[k], r * Math.sin(angle));
        const near = eye?.distanceTo(point);
        const size = near === undefined ? 1 : 0.46 * smooth(near, 0.05, 0.2);
        const gate =
          kind === 1
            ? 1 - smooth(t, 0.09, 0.165) + smooth(t, 0.56, 0.64)
            : kind === 2 && u < 0.27
              ? smooth(t, 0.19, 0.24) - smooth(t, 0.44, 0.51)
              : 1;
        dummy.scale.setScalar(
          Math.max(0.00001, size * (0.017 + 0.002 * (i % 5)) * smooth(Math.min(u, 1 - u), 0, 0.065) * gate),
        );
        dummy.rotation.set(angle + 4 * u, i + u * 4, 0.5 * Math.sin(i + u * 5));
        dummy.updateMatrix();
        cells.setMatrixAt(j * perPath + i, dummy.matrix);
      }
    });
    cells.instanceMatrix.needsUpdate = true;
  }
  function clip(plane: Plane | null) {
    (cells.material as MeshStandardMaterial).clippingPlanes = plane && [plane];
  }
  function dispose() {
    cells.dispose();
    root.children.forEach((obj) => {
      if (obj instanceof Mesh) {
        obj.geometry.dispose();
        obj.material.dispose();
      }
    });
  }
  return { root, tick, dispose, clip };
}
