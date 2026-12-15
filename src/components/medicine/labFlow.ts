import {
  CatmullRomCurve3,
  Color,
  DoubleSide,
  Group,
  InstancedMesh,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  SphereGeometry,
  TubeGeometry,
  Vector3,
} from "three";
import type { LabGroup } from "./labModels";

const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
const smooth = MathUtils.smoothstep;

// Schematic streamlines in the normalized HRA heart reference frame.
// Travel across each valve advances only during its open phase.
export function circulation(model: LabGroup) {
  const root = new Group();
  const at = (key: string) => model.items.find((p) => p.raw === "VH_F_" + key)!.center.clone();
  const ra = at("right_cardiac_atrium"),
    la = at("left_cardiac_atrium");
  const rv = v(0.045, -0.21, 0.445),
    lv = at("left_ventricle");
  const ao = at("aortic_valve"),
    pa = at("pulmonary_valve");
  const arch = [
    v(-0.35, 0.53, 0.05),
    v(-0.21, 0.87, -0.04),
    v(0.15, 0.94, -0.2),
    v(0.35, 0.71, -0.47),
    v(0.31, 0.13, -0.75),
  ];
  const trunk = [v(-0.24, 0.79, 0.35), v(-0.02, 0.88, 0.19), v(0.55, 0.76, -0.12), v(1.09, 0.65, -0.28)];
  const vena = [v(-0.91, 0.96, -0.14), v(-0.87, 0.61, -0.12), v(-0.82, 0.32, -0.12)];
  const lower = [v(-0.83, -0.96, -0.23), v(-0.83, -0.69, -0.18), v(-0.8, -0.44, -0.135)];
  const pv = [v(0.97, 0.4, -0.76), v(0.46, 0.39, -0.66), v(-0.15, 0.4, -0.56)];
  const pulsatile: Mesh[] = [];
  const tube = (path: Vector3[], size: number, rich: boolean, artery = false) => {
    const g = new TubeGeometry(new CatmullRomCurve3(path), 56, size, 24, false);
    const mat = new MeshStandardMaterial({
      color: rich ? "#e66655" : "#843649",
      roughness: 0.32,
      transparent: true,
      opacity: 0.29,
      depthWrite: false,
      side: DoubleSide,
    });
    if (artery) {
      const pulse = g.attributes.normal.clone();
      for (let i = 0; i < pulse.count; i++) {
        const radius = size * 0.075;
        pulse.setXYZ(i, pulse.getX(i) * radius, pulse.getY(i) * radius, pulse.getZ(i) * radius);
      }
      g.morphTargetsRelative = true;
      g.morphAttributes.position = [pulse];
    }
    const m = new Mesh(g, mat);
    if (artery) pulsatile.push(m);
    m.renderOrder = 2;
    root.add(m);
  };
  tube(vena, 0.113, false);
  tube(lower, 0.11, false);
  tube(pv, 0.09, true);
  tube([ao, ...arch], 0.122, true, true);
  tube([pa, ...trunk], 0.114, false, true);
  const paths = [
    { points: [...vena, ra], rich: false, kind: 0 },
    { points: [...lower, ra], rich: false, kind: 0 },
    { points: [...pv, la], rich: true, kind: 0 },
    { points: [ra, at("tricuspid_valve"), rv], rich: false, kind: 1 },
    { points: [la, at("mitral_valve").add(v(-0.008, -0.052, -0.033)), lv], rich: true, kind: 1 },
    { points: [rv, v(-0.04, 0.13, 0.47), pa, ...trunk], rich: false, kind: 2 },
    { points: [lv, v(0.08, -0.05, -0.13), ao, ...arch], rich: true, kind: 2 },
  ].map((p) => ({ ...p, curve: new CatmullRomCurve3(p.points) }));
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
    for (const vessel of pulsatile) {
      vessel.morphTargetInfluences![0] = smooth(t, 0.21, 0.34) - smooth(t, 0.34, 0.79);
    }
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
  function dispose() {
    cells.dispose();
    root.children.forEach((obj) => {
      if (obj instanceof Mesh) {
        obj.geometry.dispose();
        obj.material.dispose();
      }
    });
  }
  return { root, tick, dispose };
}
