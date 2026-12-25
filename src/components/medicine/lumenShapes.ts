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

/** Junta as normais da emenda (primeira e última coluna) e, com `poles`, as do polo do fim ou dos dois: sem isto aparece um risco ou uma estrela. */
export function closeSeam(g: T.BufferGeometry, rows: number, cols: number, poles?: "end" | "both") {
  const n = g.attributes.normal as T.BufferAttribute,
    a = new T.Vector3(),
    b = new T.Vector3();
  for (let r = 0; r <= rows; r++) {
    const first = r * (cols + 1),
      last = first + cols;
    a.fromBufferAttribute(n, first).add(b.fromBufferAttribute(n, last)).normalize();
    n.setXYZ(first, a.x, a.y, a.z);
    n.setXYZ(last, a.x, a.y, a.z);
  }
  for (const row of poles === "both" ? [0, rows] : poles ? [rows] : []) {
    a.set(0, 0, 0);
    // A volta ao lado do polo diz para onde ele aponta.
    const near = row ? row - 1 : 1;
    for (let c = 0; c < cols; c++) a.add(b.fromBufferAttribute(n, near * (cols + 1) + c));
    a.normalize();
    for (let c = 0; c <= cols; c++) n.setXYZ(row * (cols + 1) + c, a.x, a.y, a.z);
  }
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

/**
 * Alças de um novelo de capilares (o glomérulo): todas saem do mesmo polo, dão a volta e se afastam
 * umas das outras até sobrar espaço entre elas. `thick` é o raio do vasinho, em fração do raio do novelo.
 */
export function tuftLoops(count: number, thick: number, seed = 29) {
  const rand = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
  const steps = 26,
    gap = thick * 2.25;
  const loops = Array.from({ length: count }, (_, n) => {
    // Direções espalhadas por igual em volta do novelo, menos em cima, onde está o polo.
    const y = 0.72 - (1.68 * (n + 0.5)) / count,
      a = n * 2.39996 + 0.4 * rand(),
      way = new T.Vector3(Math.cos(a) * Math.sqrt(1 - y * y), y, Math.sin(a) * Math.sqrt(1 - y * y));
    const pole = new T.Vector3(0, 1, 0),
      side = new T.Vector3().crossVectors(pole, way).normalize(),
      twist = 0.5 * (rand() - 0.5),
      far = 0.62 + 0.3 * rand();
    return Array.from({ length: steps }, (_, k) => {
      const t = (k / steps) * Math.PI * 2;
      return pole
        .clone()
        .multiplyScalar(0.5 + 0.5 * Math.cos(t))
        .addScaledVector(way, 0.5 - 0.5 * Math.cos(t))
        .addScaledVector(side, 0.42 * Math.sin(t) + twist * Math.sin(2 * t))
        .normalize()
        .multiplyScalar(far * (0.8 - 0.2 * Math.cos(t)));
    });
  });
  const push = new T.Vector3();
  for (let pass = 0; pass < 90; pass++) {
    for (let a = 0; a < count; a++)
      for (let b = a; b < count; b++)
        for (let i = 0; i < steps; i++)
          for (let j = 0; j < steps; j++) {
            if (a === b && (j <= i || Math.min(j - i, steps - j + i) < 5)) continue;
            // São milhões de pares: quase todos saem já na primeira diferença, sem raiz quadrada.
            const p = loops[a][i],
              q = loops[b][j],
              x = p.x - q.x;
            if (x >= gap || x <= -gap) continue;
            const y = p.y - q.y;
            if (y >= gap || y <= -gap) continue;
            const d = push.set(x, y, p.z - q.z).length();
            if (d >= gap || d < 1e-6) continue;
            // Perto do polo todas se encontram: é por ali que o sangue entra e sai.
            push.multiplyScalar((0.5 * (gap - d)) / d);
            if (i) p.add(push);
            if (j) q.sub(push);
          }
    for (const loop of loops) {
      const old = loop.map((p) => p.clone());
      for (let i = 1; i < steps; i++) {
        loop[i].lerp(push.addVectors(old[i - 1], old[(i + 1) % steps]).multiplyScalar(0.5), pass < 80 ? 0.22 : 0.06);
        const l = loop[i].length();
        if (l > 0.95) loop[i].multiplyScalar(0.95 / l);
      }
    }
  }
  return loops;
}
