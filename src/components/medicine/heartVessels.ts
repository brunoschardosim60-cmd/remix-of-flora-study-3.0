import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Vector3 } from "three";
import traced from "./heartVessels.json";

/**
 * Três vasos do coração que faltam no modelo Z-Anatomy: o ramo interventricular posterior, a veia cardíaca parva e as
 * veias anteriores. Foram traçados sobre a superfície do próprio modelo, seguindo os sulcos e os vasos vizinhos
 * (OpenStax 19.1 descreve o trajeto de cada um). Pontos em milímetros, com a origem 1,30 m acima dos pés.
 */
type Tube = { r: number[]; points: number[][]; /** Começa na boca de outro vaso, sem fechar em ponta. */ joined?: boolean };
type Traced = { raw: string; tubes: Tube[] };

/** Tubos que vão de `r[0]` a `r[1]` e fecham em ponta. */
export function tubes(list: Tube[], around = 9) {
  const position: number[] = [], normal: number[] = [], index: number[] = [];
  for (const { r, points, joined } of list) {
    const curve = new CatmullRomCurve3(points.map(([x, y, z]) => new Vector3(x / 1000, 1.3 + y / 1000, z / 1000)));
    const steps = points.length * 4, { normals, binormals } = curve.computeFrenetFrames(steps), first = position.length / 3, n = new Vector3();
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, c = curve.getPointAt(t), end = Math.min(1, Math.sqrt(Math.min(joined ? steps : i, steps - i) / 3 + 0.02));
      const radius = ((r[0] + (r[1] - r[0]) * t) / 1000) * end;
      for (let j = 0; j < around; j++) {
        const a = (j / around) * 2 * Math.PI;
        n.copy(normals[i]).multiplyScalar(Math.cos(a)).addScaledVector(binormals[i], Math.sin(a));
        position.push(c.x + n.x * radius, c.y + n.y * radius, c.z + n.z * radius);
        normal.push(n.x, n.y, n.z);
        if (i === steps) continue;
        const here = first + i * around + j, side = first + i * around + ((j + 1) % around);
        index.push(here, side, here + around, side, side + around, here + around);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(position), 3));
  geometry.setAttribute("normal", new BufferAttribute(new Float32Array(normal), 3));
  geometry.setIndex(index);
  return geometry;
}

/** A veia parva corre no sulco: um pouco mais para fora, ela aparece inteira em cima da gordura, e não aos pedaços. */
const middle = [24, -14, 27];
const lifted = ({ r, points, ...rest }: Tube, by: number): Tube => ({ ...rest, r: r.map((n) => n * 1.15), points: points.map((p) => { const d = p.map((n, i) => n - middle[i]), size = Math.hypot(...d); return p.map((n, i) => n + (d[i] / size) * by); }) });
export const heartVessels = () => (traced as Traced[]).map(({ raw, tubes: list }) => ({ raw, geometry: tubes(/^small cardiac/i.test(raw) ? list.map((t) => lifted(t, 1.1)) : list) }));
