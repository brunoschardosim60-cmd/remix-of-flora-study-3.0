import * as T from "three";
import { clamp, type P3 } from "./schemeKit";

/** Um órgão oco em corte que aperta e relaxa: cada ponto da malha se aproxima ou se afasta do meio do tubo. */
export class Soft {
  private rest: Float32Array;
  private near: Uint16Array;
  private at: T.BufferAttribute;
  readonly scale: Float32Array;
  constructor(mesh: T.Mesh, readonly path: T.Vector3[]) {
    this.at = mesh.geometry.attributes.position as T.BufferAttribute;
    this.at.setUsage(T.DynamicDrawUsage);
    this.rest = Float32Array.from(this.at.array);
    this.near = new Uint16Array(this.at.count);
    this.scale = new Float32Array(path.length).fill(1);
    for (let i = 0; i < this.at.count; i++) {
      const x = this.rest[i * 3], y = this.rest[i * 3 + 1], z = this.rest[i * 3 + 2];
      let best = 1e9;
      for (let k = 0; k < path.length; k++) { const p = path[k], d = (p.x - x) ** 2 + (p.y - y) ** 2 + (p.z - z) ** 2; if (d < best) { best = d; this.near[i] = k; } }
    }
  }
  /** `f` diz quanto o tubo abre em cada ponto do caminho (1 = parado). */
  set(f: (u: number) => number) {
    const n = this.path.length - 1, out = this.at.array as Float32Array;
    for (let k = 0; k <= n; k++) this.scale[k] = f(k / n);
    for (let i = 0, j = 0; i < this.near.length; i++, j += 3) {
      const k = this.near[i], p = this.path[k], s = this.scale[k];
      out[j] = p.x + (this.rest[j] - p.x) * s;
      out[j + 1] = p.y + (this.rest[j + 1] - p.y) * s;
      out[j + 2] = p.z + (this.rest[j + 2] - p.z) * (0.5 + 0.5 * s);
    }
    this.at.needsUpdate = true;
  }
  open(u: number) { return this.scale[Math.round(clamp(u) * (this.path.length - 1))]; }
}
/** Distância a um caminho e em que altura dele (0 a 1) está o ponto mais perto. */
export function alongPath(pts: readonly P3[]) {
  const long = pts.map(() => 0);
  for (let i = 1; i < pts.length; i++) long[i] = long[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]);
  const all = long[long.length - 1], out = { d: 0, u: 0 };
  return (x: number, y: number, z: number) => {
    let best = 1e9;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], bx = pts[i][0] - a[0], by = pts[i][1] - a[1], bz = pts[i][2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2];
      const h = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)), d = (px - bx * h) ** 2 + (py - by * h) ** 2 + (pz - bz * h) ** 2;
      if (d < best) { best = d; out.u = (long[i - 1] + h * (long[i] - long[i - 1])) / all; }
    }
    out.d = Math.sqrt(best);
    return out;
  };
}
