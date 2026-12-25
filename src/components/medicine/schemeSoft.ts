import * as T from "three";
import { clamp, type P3 } from "./schemeKit";

/** Um órgão oco em corte que aperta e relaxa: cada ponto da malha se aproxima ou se afasta do meio do tubo. */
export class Soft {
  private rest: Float32Array;
  private near: Uint16Array;
  private at: T.BufferAttribute;
  private light: T.BufferAttribute;
  private face: Float32Array;
  /** Direção do tubo em cada ponto do caminho e a distância entre os vizinhos dele. */
  private way: T.Vector3[];
  private gap: number[];
  readonly scale: Float32Array;
  constructor(mesh: T.Mesh, readonly path: T.Vector3[]) {
    this.at = mesh.geometry.attributes.position as T.BufferAttribute;
    this.at.setUsage(T.DynamicDrawUsage);
    this.rest = Float32Array.from(this.at.array);
    this.light = mesh.geometry.attributes.normal as T.BufferAttribute;
    this.light.setUsage(T.DynamicDrawUsage);
    this.face = Float32Array.from(this.light.array);
    const sides = path.map((_, k) => [path[Math.max(0, k - 1)], path[Math.min(path.length - 1, k + 1)]]);
    this.way = sides.map(([a, b]) => b.clone().sub(a).normalize());
    this.gap = sides.map(([a, b]) => a.distanceTo(b) || 1);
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
    const n = this.path.length - 1, out = this.at.array as Float32Array, lit = this.light.array as Float32Array, face = this.face;
    for (let k = 0; k <= n; k++) this.scale[k] = f(k / n);
    for (let i = 0, j = 0; i < this.near.length; i++, j += 3) {
      const k = this.near[i], p = this.path[k], s = this.scale[k];
      const deep = 0.5 + 0.5 * s, rx = this.rest[j] - p.x, ry = this.rest[j + 1] - p.y, rz = this.rest[j + 2] - p.z;
      out[j] = p.x + rx * s;
      out[j + 1] = p.y + ry * s;
      out[j + 2] = p.z + rz * deep;
      // A luz acompanha: a parede inclina onde o tubo afina ou alarga ao longo do caminho.
      const w = this.way[k], slope = (this.scale[Math.min(n, k + 1)] - this.scale[Math.max(0, k - 1)]) / this.gap[k];
      const axial = face[j] * w.x + face[j + 1] * w.y + face[j + 2] * w.z;
      const nx = (face[j] - axial * w.x) / s, ny = (face[j + 1] - axial * w.y) / s, nz = (face[j + 2] - axial * w.z) / deep;
      const run = axial - slope * (rx * nx + ry * ny + 0.5 * rz * nz);
      const x = nx + run * w.x, y = ny + run * w.y, z = nz + run * w.z, l = Math.sqrt(x * x + y * y + z * z) || 1;
      lit[j] = x / l; lit[j + 1] = y / l; lit[j + 2] = z / l;
    }
    this.at.needsUpdate = this.light.needsUpdate = true;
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
