import * as T from "three";

/** Peças do "Esquema" do modo em movimento: tubos em corte, formas orgânicas com espessura, marcas que correm e setas. */
export type P3 = readonly [number, number, number];
export const TAU = Math.PI * 2;
export const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** Sobe de 0 a 1 entre `a` e `b`. */
export const ramp = (a: number, b: number, x: number) => smooth((x - a) / (b - a));
/** 1 entre `a` e `b`, com subida e descida suaves de largura `e`. */
export const during = (a: number, b: number, x: number, e = 0.03) => ramp(a, a + e, x) * (1 - ramp(b - e, b, x));
export const vec = (p: P3) => new T.Vector3(p[0], p[1], p[2]);
export function random(seed: number) {
  let s = seed % 2147483647 || 1;
  return () => (s = (s * 48271) % 2147483647) / 2147483647;
}

// ---------- Material ----------
/** `at`: em que etapas o nome aparece (0 a 3); sem isso, em todas. `side`: força o lado da etiqueta. */
export type Mark = { name: string; at: T.Vector3; steps?: readonly number[]; side?: "left" | "right" };
type Look = { glass?: number; rough?: number; grain?: number; bump?: number; both?: boolean; glow?: number };
/** Fosco, com textura fina e luz que entra um pouco pela borda, como tecido. */
export function flesh(color: T.ColorRepresentation, { glass, rough = 0.72, grain = 0.1, bump = 0.12, both = false, glow = 0 }: Look = {}) {
  const m = new T.MeshStandardMaterial({ color, vertexColors: false, roughness: rough, metalness: 0, transparent: glass !== undefined, opacity: glass ?? 1, depthWrite: glass === undefined, side: both ? T.DoubleSide : T.FrontSide });
  const lit = { value: new T.Color(0, 0, 0) };
  m.userData.lit = lit;
  if (glow) m.emissive.set(color).multiplyScalar(glow);
  m.onBeforeCompile = (s) => {
    s.uniforms.lit = lit;
    s.uniforms.grain = { value: new T.Vector2(grain, bump) };
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vRaw;").replace("#include <begin_vertex>", "#include <begin_vertex>\n#ifdef USE_INSTANCING\nvRaw = position + instanceMatrix[3].xyz * 7.0;\n#else\nvRaw = position * 9.0;\n#endif");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>
        varying vec3 vRaw; uniform vec3 lit; uniform vec2 grain;
        float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
        float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
      .replace("#include <color_fragment>", "#include <color_fragment>\nfloat speck = n3(vRaw) * .6 + n3(vRaw * 2.7) * .4; diffuseColor.rgb *= 1. + (speck - .5) * 2. * grain.x;")
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nnormal = normalize(normal + (vec3(n3(vRaw * 1.9), n3(vRaw * 1.9 + 7.), n3(vRaw * 1.9 + 13.)) - .5) * grain.y);")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\nfloat edge = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.); totalEmissiveRadiance += diffuseColor.rgb * edge * .28 + lit;");
  };
  m.customProgramCacheKey = () => "flora-esquema";
  return m;
}

// ---------- Tubo em corte ----------
export type Zone = "fora" | "corte" | "dentro";
type Shape = { radius: (u: number) => number; wall?: number | ((u: number) => number); /** Meia abertura da janela, em radianos (0 = fechado). */ open?: (u: number) => number; front?: T.Vector3 };
/** Tubo liso ao longo de `path`: cheio e arredondado nas pontas, ou com parede e uma janela que deixa ver por dentro. */
export class Sweep {
  readonly geometry = new T.BufferGeometry();
  private rings: { i: number; off: number; k: number }[] = [];
  private per: number;
  private n: number;
  private pos: Float32Array;
  private nor: Float32Array;
  private N: T.Vector3[] = [];
  private B: T.Vector3[] = [];
  private D: T.Vector3[] = [];
  constructor(public path: T.Vector3[], public shape: Shape, sides: number, paint: Partial<Record<Zone, string>> & { fora: string }, tint?: (u: number, zone: Zone, out: T.Color, angle: number) => void) {
    const hollow = !!shape.wall, L = path.length;
    this.n = sides;
    this.per = hollow ? (sides + 1) * 2 + 4 : sides + 1;
    if (!hollow) for (let k = 0; k < 5; k++) this.rings.push({ i: 0, off: -Math.cos((k / 5) * Math.PI / 2), k: Math.sin((k / 5) * Math.PI / 2) });
    for (let i = 0; i < L; i++) this.rings.push({ i, off: 0, k: 1 });
    if (!hollow) for (let k = 4; k >= 0; k--) this.rings.push({ i: L - 1, off: Math.cos((k / 5) * Math.PI / 2), k: Math.sin((k / 5) * Math.PI / 2) });
    const R = this.rings.length, count = R * this.per + (hollow ? 4 * (sides + 1) : 0);
    this.pos = new Float32Array(count * 3);
    this.nor = new Float32Array(count * 3);
    const col = new Float32Array(count * 3), index: number[] = [], c = new T.Color(), base = { fora: new T.Color(paint.fora), corte: new T.Color(paint.corte ?? paint.fora), dentro: new T.Color(paint.dentro ?? paint.fora) };
    const dye = (k: number, zone: Zone, u: number, a: number) => { c.copy(base[zone]); tint?.(u, zone, c, a); col.set([c.r, c.g, c.b], k * 3); };
    const S = sides + 1;
    for (let r = 0; r < R; r++) {
      const u = this.rings[r].i / (L - 1), o = r * this.per, p = o + this.per;
      for (let j = 0; j < S; j++) dye(o + j, "fora", u, j / sides);
      if (hollow) { for (let j = 0; j < S; j++) dye(o + S + j, "dentro", u, j / sides); for (let j = 0; j < 4; j++) dye(o + 2 * S + j, "corte", u, j / 3); }
      if (r === R - 1) break;
      for (let j = 0; j < sides; j++) {
        index.push(o + j, o + j + 1, p + j, o + j + 1, p + j + 1, p + j);
        if (hollow) index.push(o + S + j, p + S + j, o + S + j + 1, o + S + j + 1, p + S + j, p + S + j + 1);
      }
      if (hollow) { const a = o + 2 * S, b = p + 2 * S; index.push(a, a + 1, b, a + 1, b + 1, b, a + 2, b + 2, a + 3, a + 3, b + 2, b + 3); }
    }
    if (hollow) for (const end of [0, 1]) {
      const o = R * this.per + end * 2 * S;
      for (let j = 0; j < 2 * S; j++) dye(o + j, "corte", end, 0.5);
      for (let j = 0; j < sides; j++) { const a = o + j, b = o + S + j; if (end) index.push(a, a + 1, b, a + 1, b + 1, b); else index.push(a, b, a + 1, a + 1, b, b + 1); }
    }
    const g = this.geometry;
    g.setAttribute("position", new T.BufferAttribute(this.pos, 3));
    g.setAttribute("normal", new T.BufferAttribute(this.nor, 3));
    g.setAttribute("color", new T.BufferAttribute(col, 3));
    g.setIndex(index);
    for (let i = 0; i < L; i++) { this.N.push(new T.Vector3()); this.B.push(new T.Vector3()); this.D.push(new T.Vector3()); }
    this.update();
  }
  /** Refaz os pontos depois de mudar `path` ou o que `shape.radius` devolve. Não cria nada. */
  update() {
    const { path, shape, N, B, D, pos, nor, n, per } = this, L = path.length, front = shape.front ?? FRONT, hollow = !!shape.wall, S = n + 1, thick = (u: number) => (typeof shape.wall === "function" ? shape.wall(u) : shape.wall ?? 0);
    for (let i = 0; i < L; i++) {
      const d = D[i].copy(path[Math.min(L - 1, i + 1)]).sub(path[Math.max(0, i - 1)]).normalize(), lean = d.dot(front);
      N[i].copy(front).addScaledVector(d, -lean);
      const w = 1 - Math.abs(lean) ** 6;
      if (i) { tmp.copy(N[i - 1]).addScaledVector(d, -d.dot(N[i - 1])).normalize(); N[i].multiplyScalar(w).addScaledVector(tmp, 1 - w); }
      if (N[i].lengthSq() < 1e-9) N[i].set(d.y, -d.x, 0);
      N[i].normalize();
      B[i].crossVectors(d, N[i]);
    }
    const put = (k: number, c: T.Vector3, x: number, y: number, z: number, nx: number, ny: number, nz: number) => { k *= 3; pos[k] = c.x + x; pos[k + 1] = c.y + y; pos[k + 2] = c.z + z; nor[k] = nx; nor[k + 1] = ny; nor[k + 2] = nz; };
    const arc = (at: number, i: number, r: number, open: number, sign: number, off: number, slope: number, cap: number) => {
      const c = path[i], a0 = open, a1 = TAU - open, d = D[i], P = N[i], Q = B[i];
      for (let j = 0; j < S; j++) {
        const a = a0 + ((a1 - a0) * j) / n, s = Math.sin(a), q = Math.cos(a), x = q * P.x + s * Q.x, y = q * P.y + s * Q.y, z = q * P.z + s * Q.z;
        let nx, ny, nz;
        if (cap) { const e = Math.sqrt(Math.max(0, 1 - cap * cap)); nx = x * e + d.x * cap; ny = y * e + d.y * cap; nz = z * e + d.z * cap; }
        else { const l = sign / Math.hypot(1, slope); nx = (x - d.x * slope) * l; ny = (y - d.y * slope) * l; nz = (z - d.z * slope) * l; }
        put(at + j, c, x * r + d.x * off, y * r + d.y * off, z * r + d.z * off, nx, ny, nz);
      }
    };
    this.rings.forEach(({ i, off, k }, r) => {
      const u = i / (L - 1), rad = shape.radius(u), o = r * per, a = Math.max(0, i - 1), b = Math.min(L - 1, i + 1), step = path[a].distanceTo(path[b]) || 1, slope = off ? 0 : clamp((shape.radius(b / (L - 1)) - shape.radius(a / (L - 1))) / step, -2, 2);
      if (!hollow) return arc(o, i, rad * k, 0, 1, off * rad, slope, off);
      const w = thick(u), open = shape.open?.(u) ?? 0;
      arc(o, i, rad + w, open, 1, 0, slope, 0);
      arc(o + S, i, rad, open, -1, 0, slope, 0);
      for (let e = 0; e < 2; e++) {
        const an = e ? TAU - open : open, s = Math.sin(an), q = Math.cos(an), P = N[i], Q = B[i], x = q * P.x + s * Q.x, y = q * P.y + s * Q.y, z = q * P.z + s * Q.z, f = e ? 1 : -1, nx = f * (-s * P.x + q * Q.x), ny = f * (-s * P.y + q * Q.y), nz = f * (-s * P.z + q * Q.z), at = o + 2 * S + e * 2;
        put(at, path[i], x * rad, y * rad, z * rad, nx, ny, nz);
        put(at + 1, path[i], x * (rad + w), y * (rad + w), z * (rad + w), nx, ny, nz);
      }
    });
    if (hollow) for (const end of [0, 1]) {
      const i = end * (L - 1), rad = shape.radius(end), open = shape.open?.(end) ?? 0, o = this.rings.length * per + end * 2 * S, f = end ? 1 : -1;
      arc(o, i, rad, open, 1, 0, 0, 0);
      arc(o + S, i, rad + thick(end), open, 1, 0, 0, 0);
      for (let j = 0; j < 2 * S; j++) { const k = (o + j) * 3; nor[k] = D[i].x * f; nor[k + 1] = D[i].y * f; nor[k + 2] = D[i].z * f; }
    }
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.normal.needsUpdate = true;
  }
  /** Um ponto da parede: `side` -1 ou 1 é uma das duas bordas cortadas; `angle` é qualquer outro lugar da volta. `depth`: 0 por dentro, 1 por fora. */
  wallAt(i: number, side: -1 | 1 | null, depth: number, out: T.Vector3, angle = 0, normal?: T.Vector3) {
    const u = i / (this.path.length - 1), w = typeof this.shape.wall === "function" ? this.shape.wall(u) : this.shape.wall ?? 0, a = side === null ? angle : side * (this.shape.open?.(u) ?? 0), s = Math.sin(a), q = Math.cos(a);
    tmp.set(q * this.N[i].x + s * this.B[i].x, q * this.N[i].y + s * this.B[i].y, q * this.N[i].z + s * this.B[i].z);
    normal?.copy(tmp);
    return out.copy(this.path[i]).addScaledVector(tmp, this.shape.radius(u) + w * depth);
  }
}
const FRONT = new T.Vector3(0, 0, 1), tmp = new T.Vector3();
/** Curva lisa por alguns pontos, em passos iguais. */
export function curve(points: readonly P3[], count: number, closed = false) {
  const c = new T.CatmullRomCurve3(points.map(vec), closed, "centripetal");
  c.arcLengthDivisions = Math.max(200, count * 3);
  return c.getSpacedPoints(count);
}
/** Ponto a `u` (0 a 1) de uma lista igualmente espaçada. */
export function along(path: readonly T.Vector3[], u: number, out: T.Vector3) {
  const x = clamp(u) * (path.length - 1), k = Math.min(path.length - 2, Math.floor(x));
  return out.lerpVectors(path[k], path[k + 1], x - k);
}

// ---------- Formas orgânicas por campo de distância ----------
/** Tamanho de um vetor: bem mais rápido que Math.hypot, e esta conta roda um milhão de vezes por cena. */
export const root = (x: number, y: number, z: number) => Math.sqrt(x * x + y * y + z * z);
export const smin = (a: number, b: number, k: number) => { const h = clamp(0.5 + (0.5 * (b - a)) / k); return b + (a - b) * h - k * h * (1 - h); };
export const smax = (a: number, b: number, k: number) => -smin(-a, -b, k);
export const ball = (x: number, y: number, z: number, c: P3, r: number) => root(x - c[0], y - c[1], z - c[2]) - r;
export function egg(x: number, y: number, z: number, c: P3, r: P3, turn = 0) {
  let dx = x - c[0], dy = y - c[1];
  if (turn) { const s = Math.sin(turn), q = Math.cos(turn), a = dx * q + dy * s; dy = dy * q - dx * s; dx = a; }
  const dz = z - c[2], k0 = root(dx / r[0], dy / r[1], dz / r[2]), k1 = root(dx / (r[0] * r[0]), dy / (r[1] * r[1]), dz / (r[2] * r[2]));
  return k1 < 1e-9 ? -Math.min(r[0], r[1], r[2]) : (k0 * (k0 - 1)) / k1;
}
export function rod(x: number, y: number, z: number, a: P3, b: P3, ra: number, rb = ra) {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2], h = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz));
  return root(px - bx * h, py - by * h, pz - bz * h) - ra - (rb - ra) * h;
}
/** Distância a uma linha de vários pontos, com raio por ponto. */
export function pipe(x: number, y: number, z: number, pts: readonly P3[], r: readonly number[] | number, k = 0.02) {
  let d = 1e9;
  for (let i = 1; i < pts.length; i++) { const e = rod(x, y, z, pts[i - 1], pts[i], typeof r === "number" ? r : r[i - 1], typeof r === "number" ? r : r[i]); d = d > 1e8 ? e : smin(d, e, k); }
  return d;
}
type Field = (x: number, y: number, z: number) => number;
type Carve = { body: Field; min: P3; max: P3; cell: number; /** Tudo na frente deste z é tirado: a face do corte. */ cut?: number; paint: (p: T.Vector3, zone: "corte" | "pele", out: T.Color, n: T.Vector3) => void; shade?: number };
/** Malha lisa de um campo de distância (negativo = cheio), com a quina do corte nítida e a sombra dos cantos já pintada. */
export function carve({ body, min, max, cell, cut = Infinity, paint, shade = 0.55 }: Carve) {
  const nx = Math.ceil((max[0] - min[0]) / cell) + 1, ny = Math.ceil((max[1] - min[1]) / cell) + 1, nz = Math.ceil((max[2] - min[2]) / cell) + 1;
  const f = (x: number, y: number, z: number) => Math.max(body(x, y, z), z - cut);
  const grid = new Float32Array(nx * ny * nz);
  // Primeiro de 4 em 4: longe da superfície não há o que calcular.
  const far = cell * 4 * 1.05;
  for (let K = 0; K < nz; K += 4) for (let J = 0; J < ny; J += 4) for (let I = 0; I < nx; I += 4) {
    const v = f(min[0] + (I + 1.5) * cell, min[1] + (J + 1.5) * cell, min[2] + (K + 1.5) * cell), full = Math.abs(v) < far;
    for (let k = K; k < Math.min(nz, K + 4); k++) for (let j = J; j < Math.min(ny, J + 4); j++) for (let i = I, q = I + j * nx + k * nx * ny; i < Math.min(nx, I + 4); i++, q++) grid[q] = full ? f(min[0] + i * cell, min[1] + j * cell, min[2] + k * cell) : v;
  }
  const id = new Int32Array(nx * ny * nz).fill(-1), pos: number[] = [], face: boolean[] = [], sx = 1, sy = nx, sz = nx * ny, e = cell * 0.2;
  const corner = [0, sx, sy, sx + sy, sz, sx + sz, sy + sz, sx + sy + sz];
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const g = [0, 0, 0], grad = (F: Field, x: number, y: number, z: number, h: number) => { g[0] = (F(x + h, y, z) - F(x - h, y, z)) / (2 * h); g[1] = (F(x, y + h, z) - F(x, y - h, z)) / (2 * h); g[2] = (F(x, y, z + h) - F(x, y, z - h)) / (2 * h); };
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const q = i + j * sy + k * sz;
    let m = 0;
    for (let c = 0; c < 8; c++) if (grid[q + corner[c]] < 0) m |= 1 << c;
    if (m === 0 || m === 255) continue;
    let x = 0, y = 0, z = 0, n = 0;
    for (const [a, b] of edges) {
      if (((m >> a) & 1) === ((m >> b) & 1)) continue;
      const va = grid[q + corner[a]], w = va / (va - grid[q + corner[b]]);
      x += mix(a & 1, b & 1, w); y += mix((a >> 1) & 1, (b >> 1) & 1, w); z += mix(a >> 2, b >> 2, w); n++;
    }
    x = min[0] + (i + x / n) * cell; y = min[1] + (j + y / n) * cell; z = min[2] + (k + z / n) * cell;
    const flat = z > cut - cell * 0.75, X = x, Y = y, Z = z;
    if (flat) z = cut;
    // Na borda do corte o ponto vai para a linha exata; no resto, para a superfície exata.
    if (!flat || Math.abs(body(x, y, z)) < cell * 0.75) for (let r = 0; r < 2; r++) {
      const v = body(x, y, z);
      g[0] = (body(x + e, y, z) - v) / e; g[1] = (body(x, y + e, z) - v) / e; g[2] = (body(x, y, z + e) - v) / e;
      if (flat) g[2] = 0;
      const l = g[0] * g[0] + g[1] * g[1] + g[2] * g[2];
      if (l < 0.04) break;
      x = clamp(x - (g[0] * v) / l, X - cell, X + cell); y = clamp(y - (g[1] * v) / l, Y - cell, Y + cell); z = clamp(z - (g[2] * v) / l, Z - cell, Z + cell);
    }
    id[q] = face.length;
    face.push(flat);
    pos.push(x, y, z);
  }
  const index: number[] = [], quad = (a: number, b: number, c: number, d: number, flip: boolean) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) index.push(a, c, b, b, c, d); else index.push(a, b, c, b, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const q = i + j * sy + k * sz, s = grid[q] < 0;
    if (s !== grid[q + sx] < 0) quad(id[q - sy - sz], id[q - sz], id[q - sy], id[q], !s);
    if (s !== grid[q + sy] < 0) quad(id[q - sx - sz], id[q - sx], id[q - sz], id[q], !s);
    if (s !== grid[q + sz] < 0) quad(id[q - sx - sy], id[q - sy], id[q - sx], id[q], !s);
  }
  const count = face.length, nor = new Float32Array(count * 3), col = new Float32Array(count * 3), c = new T.Color(), p = new T.Vector3(), N = new T.Vector3();
  for (let v = 0; v < count; v++) {
    p.set(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]);
    if (face[v]) { N.set(0, 0, 1); if (Math.abs(body(p.x, p.y, p.z)) < cell * 0.3) { grad(body, p.x, p.y, p.z, e); N.set(g[0] * 0.6, g[1] * 0.6, 1).normalize(); } }
    else { grad(body, p.x, p.y, p.z, e); N.set(g[0], g[1], g[2]).normalize(); }
    nor.set([N.x, N.y, N.z], v * 3);
    paint(p, face[v] ? "corte" : "pele", c, N);
    let dark = 0;
    for (const h of [0.1, 0.24, 0.5]) dark += clamp((h - f(p.x + N.x * h, p.y + N.y * h, p.z + N.z * h)) / h, 0, 1) / 3;
    const k = 1 - shade * dark;
    col.set([c.r * k, c.g * Math.pow(k, 1.25), c.b * Math.pow(k, 1.12)], v * 3);
  }
  const out = new T.BufferGeometry();
  out.setAttribute("position", new T.BufferAttribute(new Float32Array(pos), 3));
  out.setAttribute("normal", new T.BufferAttribute(nor, 3));
  out.setAttribute("color", new T.BufferAttribute(col, 3));
  out.setIndex(index);
  return out;
}

// ---------- Bancada ----------
/** O que corre: muitas peças iguais, postas a cada quadro sem criar nada. */
export class Flow {
  private k = 0;
  private m = new T.Matrix4();
  private s = new T.Vector3();
  private q = new T.Quaternion();
  constructor(readonly mesh: T.InstancedMesh) {}
  start() { this.k = 0; }
  put(p: T.Vector3, r: number, turn?: T.Quaternion) {
    if (this.k >= this.mesh.instanceMatrix.count || r < 1e-4) return;
    this.mesh.setMatrixAt(this.k++, this.m.compose(p, turn ?? this.q, this.s.setScalar(r)));
  }
  end() { this.mesh.count = this.k; this.mesh.visible = this.k > 0; this.mesh.instanceMatrix.needsUpdate = true; }
}
export type Frame = { at: P3; half: readonly [number, number] };
export class Bench {
  readonly root = new T.Group();
  readonly marks: Mark[] = [];
  readonly meshes: T.Mesh[] = [];
  private mats = new Set<T.Material>();
  /** Enquadramento de cada etapa: o centro e a meia largura e meia altura que têm de caber. */
  frames: [Frame, Frame, Frame, Frame] = Array(4).fill({ at: [0, 0, 0], half: [2, 2] }) as never;
  /** De onde se olha no começo. */
  eye: P3 = [0, 0.12, 1];
  update: (t: number, step: number, level: number) => void = () => {};
  mark(name: string, at: P3 | T.Vector3, steps?: readonly number[], side?: Mark["side"]) {
    const m = { name, at: at instanceof T.Vector3 ? at : vec(at), steps, side };
    this.marks.push(m);
    return m.at;
  }
  /** `name` pode mudar com o ponto tocado: uma malha só, várias estruturas. */
  add(name: string | ((p: T.Vector3) => string), geometry: T.BufferGeometry, material: T.ColorRepresentation | T.MeshStandardMaterial, look?: Look & { parent?: T.Object3D }) {
    const m = material instanceof T.MeshStandardMaterial ? material : flesh(material, look);
    m.vertexColors = !!geometry.attributes.color;
    this.mats.add(m);
    const mesh = new T.Mesh(geometry, m);
    this.adopt(mesh, name, look?.parent);
    return mesh as T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>;
  }
  private adopt(mesh: T.Mesh, name: string | ((p: T.Vector3) => string), parent: T.Object3D = this.root) {
    const m = mesh.material as T.MeshStandardMaterial;
    mesh.userData.name = name;
    mesh.castShadow = !m.transparent;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    if (m.transparent) mesh.renderOrder = 5;
    parent.add(mesh);
    this.meshes.push(mesh);
  }
  tube(name: string, path: T.Vector3[], shape: Shape, paint: ConstructorParameters<typeof Sweep>[3], { sides = 16, tint, ...look }: { sides?: number; tint?: ConstructorParameters<typeof Sweep>[4] } & Look & { parent?: T.Object3D } = {}) {
    const sweep = new Sweep(path, shape, sides, paint, tint);
    return Object.assign(sweep, { mesh: this.add(name, sweep.geometry, "#ffffff", look) });
  }
  many(name: string, geometry: T.BufferGeometry, color: T.ColorRepresentation, count: number, look?: Look) {
    const m = flesh(color, { grain: 0.05, bump: 0.05, glow: 0.12, ...look });
    m.vertexColors = !!geometry.attributes.color;
    this.mats.add(m);
    const mesh = new T.InstancedMesh(geometry, m, count);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.adopt(mesh, name);
    return new Flow(mesh);
  }
  /** Peças iguais que ficam paradas: núcleos, vilos, células. */
  crowd(name: string, geometry: T.BufferGeometry, color: T.ColorRepresentation, items: { p: T.Vector3; s: T.Vector3 | number; q?: T.Quaternion; c?: T.Color }[], look?: Look) {
    const flow = this.many(name, geometry, color, Math.max(1, items.length), { glow: 0, grain: 0.1, bump: 0.12, ...look }), m = new T.Matrix4(), s = new T.Vector3(), id = new T.Quaternion();
    items.forEach((it, i) => { flow.mesh.setMatrixAt(i, m.compose(it.p, it.q ?? id, typeof it.s === "number" ? s.setScalar(it.s) : it.s)); if (it.c) flow.mesh.setColorAt(i, it.c); });
    return flow.mesh;
  }
  /** Seta curva e fosca. `grow` de 0 a 1 a faz nascer da base para a ponta. */
  arrow(name: string, points: readonly P3[], color: string, r = 0.035) {
    const path = curve(points, 30), head = 0.3, thin = 1 - head;
    let grow = 1;
    const sweep = this.tube(name, path.map((p) => p.clone()), { radius: (u) => Math.max(1e-4, (u < thin ? r : r * 2.6 * (1 - (u - thin) / head)) * clamp(grow * 4)) }, { fora: color }, { sides: 11, grain: 0.02, bump: 0, glow: 0.18 });
    const show = (k: number) => {
      sweep.mesh.visible = k > 0.02;
      if (!sweep.mesh.visible || k === grow) return;
      grow = k;
      sweep.path.forEach((p, i) => along(path, (i / (path.length - 1)) * k, p));
      sweep.update();
    };
    show(0.99);
    return { mesh: sweep.mesh, show };
  }
  get triangles() {
    return this.meshes.reduce((n, m) => n + ((m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3) * (m instanceof T.InstancedMesh ? m.instanceMatrix.count : 1), 0);
  }
  dispose() {
    this.root.removeFromParent();
    for (const g of new Set(this.meshes.map((m) => m.geometry))) g.dispose();
    for (const m of this.meshes) { if (m instanceof T.InstancedMesh) m.dispose(); }
    for (const m of this.mats) m.dispose();
  }
}
/** Acende uma peça: o destaque da etapa. */
export function light(mesh: T.Mesh, k: number, color = "#ffb27a") {
  const lit = (mesh.material as T.Material).userData.lit as { value: T.Color } | undefined;
  lit?.value.set(color).multiplyScalar(0.3 * k);
}
