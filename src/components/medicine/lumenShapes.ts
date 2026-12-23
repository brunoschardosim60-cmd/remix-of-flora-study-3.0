import * as T from "three";

/** Superfícies feitas à mão para o "Por dentro": grades, cores por ponto e formas orgânicas. */

export const smooth = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** Valor de uma lista de pontos igualmente espaçados, com v de 0 a 1. */
export const sample = (list: number[], v: number) => {
  const x = Math.min(list.length - 1.0001, Math.max(0, v * (list.length - 1))),
    i = Math.floor(x);
  return mix(list[i], list[i + 1], x - i);
};

/** Superfície em grade: `rows` × `cols` pontos dados por `at(v, w)`, com v e w de 0 a 1. `tint` pinta cada ponto. */
export function sheet(rows: number, cols: number, at: (v: number, w: number, out: T.Vector3) => void, tint?: (v: number, w: number, out: T.Color, p: T.Vector3) => void) {
  const count = (rows + 1) * (cols + 1),
    position = new Float32Array(count * 3),
    colors = tint && new Float32Array(count * 3),
    p = new T.Vector3(),
    c = new T.Color(),
    index: number[] = [];
  for (let a = 0; a <= rows; a++)
    for (let b = 0; b <= cols; b++) {
      const k = a * (cols + 1) + b;
      at(a / rows, b / cols, p);
      position.set([p.x, p.y, p.z], k * 3);
      if (tint) {
        tint(a / rows, b / cols, c, p);
        colors!.set([c.r, c.g, c.b], k * 3);
      }
      if (a < rows && b < cols) index.push(k, k + cols + 1, k + 1, k + cols + 1, k + cols + 2, k + 1);
    }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(position, 3));
  if (colors) g.setAttribute("color", new T.BufferAttribute(colors, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Pinta a peça, para usar o mesmo material das paredes. */
export function painted<G extends T.BufferGeometry>(geometry: G, tint: string | ((p: T.Vector3, out: T.Color) => void)) {
  const at = geometry.attributes.position,
    colors = new Float32Array(at.count * 3),
    c = new T.Color(),
    p = new T.Vector3();
  if (typeof tint === "string") c.set(tint);
  for (let k = 0; k < at.count; k++) {
    if (typeof tint !== "string") tint(p.fromBufferAttribute(at, k), c);
    colors.set([c.r, c.g, c.b], k * 3);
  }
  geometry.setAttribute("color", new T.BufferAttribute(colors, 3));
  return geometry;
}

/** Bolota de superfície irregular: tonsila, pedaço de alimento, fezes. */
export function lump(radii: [number, number, number], rough: number, detail = 40, seed = 0) {
  const g = new T.SphereGeometry(1, detail, Math.round(detail * 0.75));
  const at = g.attributes.position as T.BufferAttribute;
  for (let k = 0; k < at.count; k++) {
    const x = at.getX(k),
      y = at.getY(k),
      z = at.getZ(k);
    const swell =
      1 +
      rough * (0.55 * Math.sin(x * 4.1 + seed + 1.3 * Math.sin(y * 3.3)) * Math.sin(y * 4.7 + seed * 2 + z * 2.1) + 0.3 * Math.sin(z * 8.3 + x * 5.1 + seed) * Math.sin(y * 9.1) + 0.15 * Math.sin(x * 17 + z * 13 + seed));
    at.setXYZ(k, x * radii[0] * swell, y * radii[1] * swell, z * radii[2] * swell);
  }
  g.computeVertexNormals();
  return g;
}
