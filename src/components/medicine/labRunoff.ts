import { Vector3, Ray, MathUtils } from "three";
export type Suction = { ray: Ray; radius: number; end: number; point: Vector3 };
export function suctionAt(p: Vector3, offset: Vector3, s?: Suction) {
  if (!s) return 0;
  const world = tmp.addVectors(p, offset);
  if (world.distanceTo(s.ray.origin) > s.end) return 0;
  return 1 - MathUtils.smoothstep(s.ray.distanceToPoint(world) / s.radius, 0.22, 1);
}
const tmp = new Vector3();
export function channel(size: number) {
  const volume = new Float32Array(size);
  const slope = new Float32Array(size);
  const suction = new Float32Array(size);
  const falling: { point: Vector3; velocity: number; size: number }[] = [];
  function step(dt: number, source: number, points: Vector3[], offset: Vector3, nozzle?: Suction) {
    let removed = 0;
    for (let i = 0; i < size; i++) {
      suction[i] = suctionAt(points[i], offset, nozzle);
      if (i === size - 1) continue;
      const a = points[i],
        b = points[i + 1];
      slope[i] = MathUtils.clamp((a.y - b.y) / Math.max(0.015, a.distanceTo(b)), 0, 1);
    }
    // Transfer between neighboring surface samples using bounded substeps.
    // Amounts and time constants are in display units.
    for (let t = 0; t < dt; t += 0.016) {
      const h = Math.min(0.016, dt - t);
      volume[0] += h * source;
      for (let i = size - 1; i >= 0; i--) {
        const drain = Math.min(volume[i], h * suction[i] * (5 + 10 * volume[i]));
        volume[i] -= drain;
        removed += drain;
        if (i < size - 1) {
          const transfer = Math.max(0, volume[i] - 0.014) * h * (2.5 + 8 * slope[i]);
          volume[i] -= transfer;
          volume[i + 1] += transfer;
        } else if (volume[i] > 0.51) {
          if (falling.length < 6) falling.push({ point: points[i].clone(), velocity: 0.025, size: 0.012 });
          volume[i] -= 0.39;
        }
      }
    }
    for (let i = falling.length - 1; i >= 0; i--) {
      const drop = falling[i];
      drop.velocity += dt * 1.85;
      drop.point.y -= drop.velocity * dt;
      drop.point.z += 0.012 * dt;
      if (suctionAt(drop.point, offset, nozzle) > 0.25) {
        removed += 0.39;
        falling.splice(i, 1);
      } else if (drop.point.y < -1.45) falling.splice(i, 1);
    }
    return removed;
  }
  return { volume, falling, step };
}
