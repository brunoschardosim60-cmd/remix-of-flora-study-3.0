import {
  BoxGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  type Intersection,
} from "three";
import type { LabPart } from "./labModels";
import { restPoint } from "./labIncision";
import { suctionAt, type Suction } from "./labRunoff";
export type VesselKind = "artery" | "vein";
export type VesselStatus = { key: number; partId: number; kind: VesselKind; name: string; clamped: boolean };
export function isVessel(part: LabPart): part is LabPart & { system: VesselKind } {
  return part.system === "artery" || part.system === "vein";
}
// Illustrative relative output only. No patient-specific pressure or flow units.
export function flowAt(kind: VesselKind, seconds: number, source: number, closed: boolean) {
  if (closed) return 0;
  const phase = (seconds * 1.2) % 1;
  const wave = kind === "artery" ? 0.14 + 0.86 * Math.exp(-(((phase - 0.18) / 0.115) ** 2)) : 0.38;
  return wave * Math.min(1, Math.max(0, source));
}
export function vesselInjury(part: LabPart & { system: VesselKind }, hit: Intersection, key: number) {
  const { mesh, system: kind, windows } = part;
  if (!windows || !hit.face || !hit.barycoord || windows.count.value >= windows.centers.value.length) return;
  const rest = restPoint(part, hit),
    radius = 0.014;
  for (let i = 0; i < windows.count.value; i++) {
    const { x, y, z, w } = windows.centers.value[i];
    if (rest.distanceTo(new Vector3(x, y, z)) < w + radius) return;
  }
  const slot = windows.count.value++;
  windows.centers.value[slot].set(rest.x, rest.y, rest.z, radius);
  const status: VesselStatus = { key, partId: part.id, kind, name: part.name, clamped: false };
  const { a, b, c } = hit.face,
    bary = hit.barycoord.clone();
  const position = new Vector3(),
    normal = hit.face.normal.clone().normalize(),
    tmp = new Vector3();
  const root = new Group(),
    clip = new Group();
  const steel = new MeshStandardMaterial({ color: 0xb7e1dd, metalness: 0.6, roughness: 0.3 });
  const bar = new BoxGeometry(1, 1, 1),
    ring = new TorusGeometry(0.014, 0.003, 8, 22);
  for (const side of [-1, 1]) {
    const jaw = new Mesh(bar, steel);
    jaw.scale.set(0.006, 0.124, 0.008);
    jaw.rotation.z = side * 0.145;
    jaw.position.set(-side * 0.003, 0.059, 0);
    const handle = new Mesh(ring, steel);
    handle.position.set(-side * 0.021, 0.13, 0);
    clip.add(jaw, handle);
  }
  clip.rotation.z = -0.78;
  clip.position.z = 0.007;
  const red = new MeshStandardMaterial({ color: kind === "artery" ? 0xec2734 : 0x790f24, roughness: 0.21 });
  const sphere = new SphereGeometry(1, 10, 7),
    lip = new Mesh(sphere, red);
  lip.scale.set(0.016, 0.016, 0.013);
  const particles = new InstancedMesh(sphere, red, 48);
  particles.frustumCulled = false;
  particles.count = 0;
  const mat = new Matrix4(),
    scale = new Vector3(),
    quat = new Quaternion(),
    up = new Vector3(0, 1, 0);
  const drops = Array.from({ length: 48 }, () => ({ p: new Vector3(), v: new Vector3(), age: 1, size: 0 }));
  let cursor = 0,
    carry = 0;
  root.add(clip, lip);
  mesh.add(root, particles);
  function locate() {
    position.setScalar(0);
    for (const [i, k] of [
      [a, bary.x],
      [b, bary.y],
      [c, bary.z],
    ])
      position.addScaledVector(mesh.getVertexPosition(i, tmp), k);
    root.position.copy(position);
  }
  locate();
  function tick(dt: number, time: number, rate: number, enabled: boolean, nozzle?: Suction) {
    locate();
    const visible =
      mesh.visible &&
      mesh.layers.isEnabled(0) &&
      !(mesh.material as MeshStandardMaterial).clippingPlanes?.some(
        (p) => p.distanceToPoint(tmp.copy(position).add(mesh.position)) < 0,
      );
    root.visible = visible;
    clip.visible = status.clamped;
    lip.visible = enabled && !status.clamped;
    dt = Math.max(0, Math.min(0.09, dt));
    const flux = flowAt(kind, time, rate, status.clamped);
    const emitting = enabled && visible && flux > 0;
    if (emitting) {
      const frequency = 48 + flux * 34;
      carry += dt * frequency;
      while (carry >= 1) {
        carry--;
        const drop = drops[cursor++ % drops.length];
        drop.p.copy(position);
        drop.age = carry / frequency - dt;
        const pressure = flowAt(kind, time - carry / frequency, rate, status.clamped);
        drop.size = 0.006 + 0.011 * pressure;
        drop.v.copy(normal).multiplyScalar(kind === "artery" ? 0.24 + pressure * 1.4 : 0.085);
        drop.v.y -= 0.16;
        drop.v.x += Math.sin(cursor * 4.23) * 0.035;
      }
    } else carry = 0;
    let count = 0;
    for (const drop of drops) {
      if (!enabled || !visible || suctionAt(drop.p, mesh.position, nozzle) > 0.15) drop.age = 1;
      if (drop.age >= 0.58) continue;
      const step = dt + Math.min(0, drop.age);
      drop.age += dt;
      drop.p.addScaledVector(drop.v, step);
      drop.p.y -= 1.325 * step * step;
      drop.v.y -= step * 2.65;
      const r = drop.size * (1 - (drop.age / 0.62) ** 4);
      scale.set(r, r + 0.016 * drop.v.length(), r);
      quat.setFromUnitVectors(up, tmp.copy(drop.v).normalize());
      particles.setMatrixAt(count++, mat.compose(drop.p, quat, scale));
    }
    particles.count = count;
    particles.instanceMatrix.needsUpdate = true;
    return emitting || count > 0;
  }
  function dispose() {
    // Undo pops cuts in reverse order, including ordinary window cuts.
    if (windows.count.value === slot + 1) windows.count.value--;
    root.removeFromParent();
    particles.removeFromParent();
    particles.dispose();
    for (const item of [sphere, bar, ring, steel, red]) item.dispose();
  }
  return { status, position, mesh, tick, dispose };
}
