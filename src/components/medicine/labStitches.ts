import {
  Vector3,
  Mesh,
  InstancedMesh,
  MeshStandardMaterial,
  SphereGeometry,
  MathUtils,
  Object3D,
  Color,
  MeshBasicMaterial,
  type BufferGeometry,
} from "three";
import type { CutNode } from "./labIncision";

export type CutData = {
  nodes: CutNode[];
  pairs: [number, number][];
  length: number;
  parents: [number, number, number, number][];
};
export type Stitch = {
  left: CutNode;
  right: CutNode;
  station: number;
  time: number;
  order: number;
  tension?: number;
};

// Each pair has a common rest position and opposite displacement from the cut.
// Place guides along the original arc, choosing the outermost pair at each stop.
export function stitches(mesh: Mesh) {
  const g = mesh.geometry;
  const { nodes, pairs, length, parents } = g.userData.cut as CutData;
  const depth: Vector3 = g.userData.depthAxis;
  const byIndex = new Map(nodes.map((n) => [n.i, n]));
  const count = MathUtils.clamp(Math.round(length / 0.126), 1, 14);
  const slots: Stitch[] = [];
  const pos = g.attributes.position;
  const v = new Vector3();
  for (let k = 0; k < count; k++) {
    const center = (k + 0.5) / count;
    let best = Infinity,
      choice: Stitch | undefined;
    for (const [i, j] of pairs) {
      const left = byIndex.get(i)!,
        right = byIndex.get(j)!;
      if (Math.min(count - 1, Math.floor((left.station / length) * count)) !== k) continue;
      const score =
        Math.abs(left.station / length - center) * length + 0.8 * v.fromBufferAttribute(pos, i).dot(depth);
      if (score < best) {
        best = score;
        choice = { left, right, station: left.station, time: 0, order: 0 };
      }
    }
    if (choice) slots.push(choice);
  }
  const gap = length / Math.max(slots.length, 1);
  function closedAt(station: number) {
    if (!slots.length) return 0;
    const hi = slots.findIndex((s) => s.station >= station);
    if (hi < 0) return slots[slots.length - 1].time;
    if (hi === 0) return slots[0].time;
    const lo = slots[hi - 1],
      next = slots[hi];
    const t = MathUtils.smoothstep(station, lo.station, next.station);
    return MathUtils.lerp(lo.time, next.time, t);
  }
  const atVertex = (i: number) => closedAt(byIndex.get(i)?.station ?? 0);
  const marker = new InstancedMesh(
    new SphereGeometry(1, 12, 8),
    new MeshBasicMaterial({ color: 0x9cffe0 }),
    count,
  );
  const thread = new InstancedMesh(
    new SphereGeometry(1, 10, 7),
    new MeshStandardMaterial({ roughness: 0.36 }),
    count * 18,
  );
  marker.frustumCulled = thread.frustumCulled = false;
  marker.count = thread.count = 0;
  mesh.add(marker, thread);
  const a = new Vector3(),
    b = new Vector3(),
    mid = new Vector3(),
    dir = new Vector3(),
    outward = depth.clone().negate();
  const start = new Vector3(),
    end = new Vector3(),
    prev = new Vector3(),
    tip = new Vector3();
  const dummy = new Object3D(),
    up = new Vector3(0, 1, 0),
    ink = new Color("#14283c"),
    glint = new Color("#255778");
  function segment(p: Vector3, q: Vector3, r: number, highlight = false) {
    v.subVectors(q, p);
    dummy.position.lerpVectors(p, q, 0.5);
    dummy.scale.set(r, v.length() * 0.55 + r * 0.35, r);
    if (v.lengthSq() > 1e-10) dummy.quaternion.setFromUnitVectors(up, v.normalize());
    dummy.updateMatrix();
    thread.setMatrixAt(thread.count, dummy.matrix);
    thread.setColorAt(thread.count++, highlight ? glint : ink);
  }
  function center(s: Stitch) {
    mesh.getVertexPosition(s.left.i, a);
    mesh.getVertexPosition(s.right.i, b);
    return mid.lerpVectors(a, b, 0.5).addScaledVector(outward, 0.012);
  }
  const margin = Math.min(0.047, gap * 0.45);
  function display(guides: boolean) {
    marker.count = thread.count = 0;
    const planes = (mesh.material as MeshStandardMaterial).clippingPlanes;
    thread.material.clippingPlanes = marker.material.clippingPlanes = planes;
    for (const slot of slots) {
      center(slot);
      if (!slot.order && guides) {
        dummy.position
          .copy(a)
          .addScaledVector(dir.copy(slot.left.delta).normalize(), margin)
          .addScaledVector(outward, 0.009);
        dummy.scale.setScalar(Math.min(0.018, gap * 0.2));
        dummy.updateMatrix();
        marker.setMatrixAt(marker.count++, dummy.matrix);
      }
      if (slot.time <= 0 || slot.tension !== undefined) continue;
      dir.copy(slot.left.delta).normalize();

      start.copy(a).addScaledVector(dir, margin).addScaledVector(outward, 0.008);
      end.copy(b).addScaledVector(dir, -margin).addScaledVector(outward, 0.008);
      prev.copy(start);
      for (let i = 1; i <= 12; i++) {
        const t = i / 12;
        tip
          .lerpVectors(start, end, t)
          .addScaledVector(outward, Math.sin(t * Math.PI) * (0.018 + (1 - slot.time) * 0.055));
        segment(prev, tip, 0.0058, i % 4 === 0);
        prev.copy(tip);
      }
      const knot = start.clone().lerp(end, 0.28).addScaledVector(outward, 0.016);
      segment(knot, knot, 0.013, true);
      const tangent = v.crossVectors(dir, outward).normalize().clone();
      segment(knot, tip.copy(knot).addScaledVector(tangent, 0.035).addScaledVector(outward, 0.023), 0.004);
      segment(
        knot,
        tip
          .copy(knot)
          .addScaledVector(tangent, -0.026)
          .addScaledVector(dir, 0.027)
          .addScaledVector(outward, 0.018),
        0.004,
      );
    }
    marker.instanceMatrix.needsUpdate = thread.instanceMatrix.needsUpdate = true;
    if (thread.instanceColor) thread.instanceColor.needsUpdate = true;
  }
  function deform(dt: number) {
    let moving = false;
    for (const s of slots) {
      if (s.tension !== undefined) {
        s.time = s.tension;
        continue;
      }
      const target = s.order ? 1 : 0;
      if (s.time === target) continue;
      s.time = MathUtils.clamp(s.time + (target ? 1 : -1) * dt * 2.35, 0, 1);
      moving = true;
    }
    const attr = mesh.geometry.attributes.seamShift;
    // Interpolate previous sutures into vertices introduced by this cut.
    for (const [i, a, b, t] of parents)
      attr.setXYZ(
        i,
        MathUtils.lerp(attr.getX(a), attr.getX(b), t),
        MathUtils.lerp(attr.getY(a), attr.getY(b), t),
        MathUtils.lerp(attr.getZ(a), attr.getZ(b), t),
      );
    const pull = mesh.morphTargetInfluences?.at(-1) ?? 0;
    for (const { i, station, delta } of nodes) {
      const t = closedAt(station);
      const weight = pull * t * t * (3 - 2 * t);
      if (weight)
        attr.setXYZ(
          i,
          attr.getX(i) - delta.x * weight,
          attr.getY(i) - delta.y * weight,
          attr.getZ(i) - delta.z * weight,
        );
    }
    return moving;
  }
  return {
    mesh,
    slots,
    outward,
    margin,
    center,
    deform,
    display,
    atVertex,
    dispose() {
      for (const obj of [marker, thread]) {
        obj.removeFromParent();
        obj.geometry.dispose();
        obj.material.dispose();
        obj.dispose();
      }
    },
  };
}

export function prepareStitchPicking(mesh: Mesh) {
  const read = mesh.getVertexPosition.bind(mesh);
  const offset = new Vector3();
  mesh.getVertexPosition = (i: number, target: Vector3) => {
    read(i, target);
    const attr = mesh.geometry.attributes.seamShift;
    if (attr) target.add(offset.fromBufferAttribute(attr, i));
    return target;
  };
}

export function clearShifts(g: BufferGeometry) {
  const shift = g.attributes.seamShift;
  if (shift) {
    shift.array.fill(0);
    shift.needsUpdate = true;
  }
}
