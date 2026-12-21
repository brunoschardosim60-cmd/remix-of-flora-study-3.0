import { Vector3, MathUtils, CatmullRomCurve3 } from "three";
const V = Vector3;
export const placentaOrigin = new V(-0.0116, 0.1791, 0.1689);
export const insertion = new V(0.584, 0.069, -0.36);
const yAxis = new V(0, 1, 0);
export const navel = new V(0.096, -0.246, 0);
const outlets = [new V(-0.01, 0.1775, 0.169), new V(-0.0148, 0.1791, 0.1714), new V(-0.01, 0.1796, 0.1663)];
export function wallRadius(v: Vector3) {
  return Math.hypot(v.x / 0.95, v.y / 1.11, v.z / 0.91);
}
// Project the reference disc into the curved uterine wall, using the same
// deformation for all three layers and the vessel insertion points.
export function fitPlacenta(v: Vector3, w: number) {
  const p = MathUtils.clamp((w - 4) / 36, 0, 1);
  v.sub(placentaOrigin)
    .multiplyScalar(2.5 + p * 2.1)
    .applyAxisAngle(yAxis, -0.96)
    .add(insertion);
  const radius = wallRadius(v);
  if (radius > 0.855) v.multiplyScalar((0.855 + 0.141 * Math.tanh((radius - 0.855) / 0.141)) / radius);
  return v;
}
export function umbilicalPaths(w: number, start: Vector3) {
  const s = w >= 32 ? 1 : -1;
  const center = new CatmullRomCurve3([
    start,
    new V(0.195, 0.21 * s, 0.046),
    new V(0.398, 0.167 * s, 0.093),
    new V(0.537, 0.176 * s, 0.305),
    new V(0.58, 0.34 * s, 0.18),
    new V(0.485, 0.29 * s, -0.045),
    new V(0.435, 0.038 * s, -0.131),
    insertion.clone(),
  ]);
  const frames = center.computeFrenetFrames(160, false);
  const vessels = outlets.map((out, k) => {
    const end = fitPlacenta(out.clone(), w);
    const points = [];
    for (let j = 0; j <= 160; j++) {
      const t = j / 160,
        a = t * Math.PI * 7 + (k * 2 * Math.PI) / 3;
      const r = 0.022 * (1 - MathUtils.smoothstep(t, 0.89, 1));
      const p = center
        .getPointAt(t)
        .addScaledVector(frames.normals[j], r * Math.cos(a))
        .addScaledVector(frames.binormals[j], r * Math.sin(a));
      p.addScaledVector(end.clone().sub(insertion), MathUtils.smoothstep(t, 0.89, 1));
      points.push(p);
    }
    return points;
  });
  return { center, vessels };
}
