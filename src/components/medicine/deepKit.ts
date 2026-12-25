import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** Peças básicas das cenas microscópicas do zoom sem fim: formas, materiais e repetição de peças. */
export type P2 = [number, number];
export type P3 = [number, number, number];
/** Um nome e onde ele aponta. `on` é a peça que se mexe (o ponto anda com ela); `any`, peças iguais em movimento: o nome segue uma. */
export type Mark = { name: string; p: P3; on?: T.Object3D; any?: T.InstancedMesh; pick?: number; when?: number };
type Paint = string | T.Color;

export const smooth = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const TAU = Math.PI * 2;

/** Sorteio repetível: a mesma peça sai sempre igual. */
export function random(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------- material

export type Look = {
  rough?: number;
  /** Frequência do grão, na unidade da cena. */
  grain?: number;
  /** Quanto o grão muda a cor e o relevo. */
  tone?: number;
  bump?: number;
  /** Luz que atravessa as bordas: tecido úmido e translúcido. */
  soft?: number;
  alpha?: number;
  glow?: number;
  both?: boolean;
  gloss?: number;
  /** Faixas claras e escuras ao longo de X: passo, deslocamento e quanto escurece. */
  bands?: [step: number, shift: number, dark: number];
  /** Pontinhos nas faces cortadas (viradas para X): passo e quanto escurece. */
  dots?: [step: number, dark: number];
  /** Riscos finos ao longo de um eixo, como fibras. "o" dá a volta em X, como os anéis de um tubo. */
  lines?: [axis: "x" | "y" | "z" | "o", step: number, dark: number];
  /** Bolinhas encostadas em toda a superfície: tamanho, relevo e quanto escurece entre elas. */
  pebble?: [step: number, lift: number, dark: number];
  /** Furinhos nas faces viradas para cima (Z), como a boca das glândulas: passo, raio (0 a 0,5) e quanto escurece. */
  holes?: [step: number, radius: number, dark: number];
  /** Balanço de hastes em pé (de Z = 0 a 1): amplitude, batidas e tamanho da onda. */
  sway?: [amount: number, speed: number, wave: number];
};

const noise = `
varying vec3 vRoot; varying vec3 vSide;
uniform vec4 uGrain; uniform vec3 uBands; uniform vec2 uDots; uniform vec3 uLines; uniform vec3 uPebble; uniform vec3 uShift; uniform vec3 uHoles;
float dHash(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
float dNoise(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(dHash(i),dHash(i+vec3(1.,0.,0.)),f.x),mix(dHash(i+vec3(0.,1.,0.)),dHash(i+vec3(1.,1.,0.)),f.x),f.y),
    mix(mix(dHash(i+vec3(0.,0.,1.)),dHash(i+vec3(1.,0.,1.)),f.x),mix(dHash(i+vec3(0.,1.,1.)),dHash(i+vec3(1.)),f.x),f.y),f.z); }
float hexDot(vec2 p){ const vec2 s=vec2(1.,1.7320508); vec4 c=floor(vec4(p,p-vec2(.5,1.))/s.xyxy)+.5;
  vec4 h=vec4(p-c.xy*s,p-(c.zw+.5)*s); return sqrt(min(dot(h.xy,h.xy),dot(h.zw,h.zw))); }
#ifdef DEEP_PEBBLE
vec4 pebble(vec3 p){ vec3 b=floor(p-.5); float best=9.; vec3 to=vec3(0.);
  for(int i=0;i<8;i++){ vec3 c=b+vec3(float(i&1),float((i>>1)&1),float((i>>2)&1));
    vec3 o=p-(c+.5+(vec3(dHash(c),dHash(c+7.3),dHash(c+15.1))-.5)*.62); float d=dot(o,o); if(d<best){ best=d; to=o; } }
  return vec4(to,sqrt(best)); }
#endif
`;

/** Material orgânico: grão, relevo fino e borda macia, sem imagem de textura. */
export function matter(color: Paint, look: Look = {}) {
  const { rough = 0.52, grain = 1, tone = 0.16, bump = 0.12, soft = 0.4, alpha = 1, glow = 0, both, gloss = 0 } = look;
  const m = new T.MeshPhysicalMaterial({
    color, roughness: rough, metalness: 0, clearcoat: gloss, clearcoatRoughness: 0.25,
    transparent: alpha < 1, opacity: alpha, depthWrite: alpha > 0.55, side: both ? T.DoubleSide : T.FrontSide,
    emissive: glow ? color : "#000000", emissiveIntensity: glow,
  });
  const axis = { x: 0, y: 1, z: 2, o: 3 };
  const uniforms = {
    uGrain: { value: new T.Vector4(grain, tone, bump, soft) },
    uBands: { value: new T.Vector3(...(look.bands ?? [0, 0, 0])) },
    uDots: { value: new T.Vector2(...(look.dots ?? [0, 0])) },
    uLines: { value: new T.Vector3(look.lines ? axis[look.lines[0]] : 0, look.lines?.[1] ?? 0, look.lines?.[2] ?? 0) },
    uPebble: { value: new T.Vector3(...(look.pebble ?? [1, 0, 0])) },
    uShift: { value: new T.Vector3() },
    uHoles: { value: new T.Vector3(...(look.holes ?? [1, 0, 0])) },
    uSway: { value: new T.Vector4(...(look.sway ?? [0, 0, 0]), 0) },
  };
  m.defines = { ...m.defines, ...(look.bands && { DEEP_BANDS: 1 }), ...(look.dots && { DEEP_DOTS: 1 }), ...(look.lines && { DEEP_LINES: 1 }), ...(look.pebble && { DEEP_PEBBLE: 1 }), ...(look.holes && { DEEP_HOLES: 1 }), ...(look.sway && { DEEP_SWAY: 1 }) };
  m.userData.uniforms = uniforms;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vRoot; varying vec3 vSide; uniform vec4 uSway;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        #ifdef DEEP_SWAY
        { vec3 org=vec3(0.);
          #ifdef USE_INSTANCING
            org=(instanceMatrix*vec4(0.,0.,0.,1.)).xyz;
          #endif
          // Batida: vai depressa e esticado, volta devagar e dobrado.
          float ph=uSway.w*uSway.y-(org.y+org.x*.4)*uSway.z, s=sin(ph+.7*sin(ph)), k=transformed.z*transformed.z, back=.5-.5*cos(ph);
          transformed.y+=uSway.x*k*s; transformed.x+=uSway.x*.35*k*back; transformed.z-=abs(uSway.x)*k*(.28*s*s+.22*back); }
        #endif`)
      .replace("#include <project_vertex>", `vRoot=transformed; vSide=objectNormal;
        #ifdef USE_INSTANCING
          vRoot=(instanceMatrix*vec4(transformed,1.)).xyz; vSide=normalize(mat3(instanceMatrix)*objectNormal);
        #endif
        #include <project_vertex>`);
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform mat3 normalMatrix;" + noise)
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec3 gp=(vRoot-uShift)*uGrain.x;
        float gn=dNoise(gp)*.62+dNoise(gp*2.9+5.)*.38;
        diffuseColor.rgb*=1.+uGrain.y*(gn-.5)*2.;
        #ifdef DEEP_BANDS
        { float b=abs(fract((vRoot.x+uBands.y)/uBands.x)-.5)*2.;
          float w=fwidth(b)+.05; float dark=1.-smoothstep(.72-w,.72+w,b); float z=smoothstep(.95-w,.98,b);
          float far=1.-smoothstep(.35,.9,fwidth(vRoot.x)/uBands.x*2.);
          diffuseColor.rgb*=mix(1.,mix(1.12,1.-uBands.z,max(dark,z*.9)),far); }
        #endif
        #ifdef DEEP_DOTS
        { float f=smoothstep(.6,.85,abs(vSide.x)); float d=hexDot(vRoot.yz/uDots.x);
          float far=1.-smoothstep(.16,.42,fwidth(vRoot.y)/uDots.x+fwidth(vRoot.z)/uDots.x);
          diffuseColor.rgb*=1.-uDots.y*f*far*smoothstep(.3,.5,d); }
        #endif
        #ifdef DEEP_LINES
        { vec3 q=vRoot/uLines.y; vec3 stretch=uLines.x<.5?vec3(.06,1.,1.):uLines.x<1.5?vec3(1.,.06,1.):uLines.x<2.5?vec3(1.,1.,.06):vec3(1.,.07,.07);
          float l=dNoise(q*stretch); diffuseColor.rgb*=1.-uLines.z*smoothstep(.42,.72,l); }
        #endif
        #ifdef DEEP_HOLES
        { float f=smoothstep(.45,.75,vSide.z); vec2 hp=vRoot.xy/uHoles.x; hp+=(vec2(dNoise(vec3(hp*.7,1.)),dNoise(vec3(hp*.7,9.)))-.5)*.5; float d=hexDot(hp);
          float w=length(fwidth(vRoot.xy))/uHoles.x, far=1.-smoothstep(.3,.8,w);
          diffuseColor.rgb*=1.-uHoles.z*f*far*(1.-smoothstep(uHoles.y-.05-w,uHoles.y+.07+w,d)); diffuseColor.rgb*=1.+.12*f*far*smoothstep(uHoles.y+.1,.5,d); }
        #endif
        #ifdef DEEP_PEBBLE
        vec4 pb=pebble((vRoot-uShift)/uPebble.x); float pbSize=length(fwidth(vRoot))/uPebble.x, pbNear=(1.-smoothstep(.22,.6,pbSize))*smoothstep(.0012,.005,pbSize);
        diffuseColor.rgb*=1.-uPebble.z*pbNear*smoothstep(.3,.72,pb.w);
        #endif`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        if(uGrain.z>0.){ float e=.07; float n0=dNoise(gp);
          vec3 dg=(vec3(dNoise(gp+vec3(e,0.,0.)),dNoise(gp+vec3(0.,e,0.)),dNoise(gp+vec3(0.,0.,e)))-n0)/e;
          float near=1.-smoothstep(.4,1.4,length(fwidth(gp)));
          normal=normalize(normal-uGrain.z*near*(normalMatrix*dg)); }
        #ifdef DEEP_PEBBLE
        { vec3 out3=normalize(normalMatrix*pb.xyz+normal*.12); normal=normalize(mix(normal,normalize(normal*.55+out3),uPebble.y*pbNear*smoothstep(.05,.45,pb.w))); }
        #endif`)
      .replace("#include <opaque_fragment>", `float edge=pow(1.-saturate(dot(normal,normalize(vViewPosition))),2.4);
        outgoingLight+=diffuseColor.rgb*edge*uGrain.w;
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => "flora-deep";
  return m;
}

// ------------------------------------------------------------------ formas

/** Anéis de pontos ligados numa superfície só. As pontas podem ser fechadas. */
export function loft(rings: P3[][], closeStart = true, closeEnd = true, open = false) {
  const n = rings[0].length;
  const pos: number[] = [], index: number[] = [];
  for (const ring of rings) for (const p of ring) pos.push(p[0], p[1], p[2]);
  const last = open ? n - 1 : n;
  for (let r = 0; r + 1 < rings.length; r++)
    for (let k = 0; k < last; k++) {
      const a = r * n + k, b = r * n + ((k + 1) % n), c = a + n, d = b + n;
      index.push(a, b, d, a, d, c);
    }
  const cap = (r: number, flip: boolean) => {
    const c = pos.length / 3, m = [0, 0, 0];
    for (const p of rings[r]) for (let i = 0; i < 3; i++) m[i] += p[i] / n;
    pos.push(m[0], m[1], m[2]);
    for (let k = 0; k < n; k++) {
      const a = r * n + k, b = r * n + ((k + 1) % n);
      if (flip) index.push(c, b, a);
      else index.push(c, a, b);
    }
  };
  if (closeStart && !open) cap(0, true);
  if (closeEnd && !open) cap(rings.length - 1, false);
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Contorno em volta de um centro: raio para cada direção. Serve para células e fibras espremidas. */
export type Outline = { at: P2; r: number[] };
export const circle = (r: number, n = 12, at: P2 = [0, 0]): Outline => ({ at, r: Array(n).fill(r) });

function clip(poly: P2[], a: P2, b: P2): P2[] {
  const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, nx = b[0] - a[0], ny = b[1] - a[1];
  const side = (p: P2) => (p[0] - mx) * nx + (p[1] - my) * ny;
  const out: P2[] = [];
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length], sp = side(p), sq = side(q);
    if (sp <= 0) out.push(p);
    if (sp < 0 !== sq < 0) {
      const t = sp / (sp - sq);
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
  });
  return out;
}

/** Divide o plano entre pontos vizinhos, como células encostadas umas nas outras. */
export function packed(seeds: P2[], reach: number, { n = 14, gap = 0, soft = 2 } = {}): Outline[] {
  return seeds.map((s) => {
    let poly: P2[] = Array.from({ length: 10 }, (_, k) => [s[0] + reach * Math.cos((k / 10) * TAU), s[1] + reach * Math.sin((k / 10) * TAU)]);
    const near = seeds
      .filter((q) => q !== s && Math.abs(q[0] - s[0]) < reach * 2 && Math.abs(q[1] - s[1]) < reach * 2)
      .sort((a, b) => Math.hypot(a[0] - s[0], a[1] - s[1]) - Math.hypot(b[0] - s[0], b[1] - s[1]))
      .slice(0, 16);
    for (const q of near) poly = clip(poly, s, q);
    const c: P2 = [0, 0];
    for (const p of poly) { c[0] += p[0] / poly.length; c[1] += p[1] / poly.length; }
    let r = Array.from({ length: n }, (_, k) => {
      const dx = Math.cos((k / n) * TAU), dy = Math.sin((k / n) * TAU);
      let best = reach;
      poly.forEach((p, i) => {
        const q = poly[(i + 1) % poly.length], ex = q[0] - p[0], ey = q[1] - p[1], den = dx * ey - dy * ex;
        if (Math.abs(den) < 1e-9) return;
        const t = ((p[0] - c[0]) * ey - (p[1] - c[1]) * ex) / den, u = ((p[0] - c[0]) * dy - (p[1] - c[1]) * dx) / den;
        if (t > 0 && u > -1e-6 && u < 1 + 1e-6) best = Math.min(best, t);
      });
      return Math.max(best - gap, best * 0.3);
    });
    for (let k = 0; k < soft; k++) r = r.map((v, i) => Math.min(v, v * 0.5 + 0.25 * (r[(i + 1) % n] + r[(i + n - 1) % n])));
    return { at: c, r };
  });
}

/** Pontos em colmeia, com um pouco de desordem. */
export function honeycomb(halfW: number, halfH: number, step: number, jitter = 0, rnd = random(3)): P2[] {
  const out: P2[] = [], dy = step * 0.866;
  const rows = Math.ceil(halfH / dy), cols = Math.ceil(halfW / step) + 1;
  for (let j = -rows; j <= rows; j++)
    for (let i = -cols; i <= cols; i++) {
      const x = (i + (Math.abs(j) % 2) * 0.5) * step + (rnd() - 0.5) * jitter * step, y = j * dy + (rnd() - 0.5) * jitter * step;
      if (Math.abs(x) <= halfW && Math.abs(y) <= halfH) out.push([x, y]);
    }
  return out;
}

const ringAt = (o: Outline, scale: number, put: (a: number, b: number) => P3) =>
  o.r.map((r, k) => put(o.at[0] + Math.cos((k / o.r.length) * TAU) * r * scale, o.at[1] + Math.sin((k / o.r.length) * TAU) * r * scale));

/** Fibra ao longo de X, com a ponta cortada levemente abaulada em `x1`. */
export function strand(o: Outline, x0: number, x1: number, { dome = 0.25, steps = 1, sway = 0, seed = 1 } = {}) {
  const mean = o.r.reduce((a, b) => a + b, 0) / o.r.length, rings: P3[][] = [];
  const at = (x: number): P2 => (sway ? [sway * Math.sin(x * 0.7 + seed), sway * Math.cos(x * 0.53 + seed * 2.1)] : [0, 0]);
  for (let i = 0; i <= steps; i++) {
    const x = mix(x0, x1, i / steps), w = at(x);
    rings.push(ringAt(o, 1, (y, z) => [x, y + w[0], z + w[1]]));
  }
  const w = at(x1);
  for (const a of [0.5, 0.95, 1.3]) rings.push(ringAt(o, Math.cos(a), (y, z) => [x1 + dome * mean * Math.sin(a), y + w[0], z + w[1]]));
  return loft(rings);
}

/** Célula em pé (ao longo de Y), com cantos arredondados em cima e embaixo. */
export function pillar(o: Outline, y0: number, y1: number, { round = 0.2, belly = 0, top = 0 } = {}) {
  const h = y1 - y0, mean = o.r.reduce((a, b) => a + b, 0) / o.r.length, c = Math.min(round, h * 0.48, mean * 0.8);
  const rings: P3[][] = [];
  const put = (y: number, s: number) => rings.push(ringAt(o, s, (x, z): P3 => [x, y, z]).reverse());
  const bend = (y: number) => 1 + belly * Math.sin(((y - y0) / h) * Math.PI);
  for (const a of [0.15, 0.6, 1.1, 1.57]) put(y0 + c * (1 - Math.cos(a)), (mean - c + c * Math.sin(a)) / mean);
  const mid = Math.max(1, Math.round(h / mean / 1.4));
  for (let i = 1; i < mid; i++) put(mix(y0 + c, y1 - c, i / mid), bend(mix(y0 + c, y1 - c, i / mid)));
  for (const a of [1.57, 1.1, 0.6, 0.15]) put(y1 - c * (1 - Math.cos(a)) + top * Math.cos(a) * mean, (mean - c + c * Math.sin(a)) / mean);
  return loft(rings);
}

/** Célula em pé ao longo de Z: a base em `z0`, o topo em `z1`. */
export function column(o: Outline, z0: number, z1: number, { round = 0.2, top = 0, waist = 0, lean = [0, 0] as P2, steps = 0 } = {}) {
  const h = z1 - z0, mean = o.r.reduce((a, b) => a + b, 0) / o.r.length, c = Math.min(round, h * 0.48, mean * 0.8), rings: P3[][] = [];
  const put = (z: number, s: number) => { const f = (z - z0) / h; rings.push(ringAt(o, s * (1 - waist * Math.sin(Math.min(1, Math.max(0, f)) * Math.PI)), (x, y): P3 => [x + lean[0] * f, y + lean[1] * f, z])); };
  for (const a of [0.15, 0.6, 1.1, 1.57]) put(z0 + c * (1 - Math.cos(a)), (mean - c + c * Math.sin(a)) / mean);
  const mid = steps || Math.max(1, Math.round(h / mean / 1.6));
  for (let i = 1; i < mid; i++) put(mix(z0 + c, z1 - c, i / mid), 1);
  for (const a of [1.57, 1.1, 0.6, 0.15]) put(z1 - c * (1 - Math.cos(a)) + top * Math.cos(a) * mean, (mean - c + c * Math.sin(a)) / mean);
  return loft(rings);
}

/** Tubo por um caminho, com raio que pode mudar e pontas redondas. */
export function tube(path: P3[], radius: number | ((k: number) => number), sides = 8, { cap = 0.6, closed = false } = {}) {
  const pts = path.map((p) => new T.Vector3(...p)), n = pts.length, rings: P3[][] = [];
  const dir = (i: number) => {
    const a = pts[closed ? (i + n - 1) % n : Math.max(0, i - 1)], b = pts[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
    return b.clone().sub(a).normalize();
  };
  const t = dir(0), u = new T.Vector3(Math.abs(t.y) < 0.9 ? 0 : 1, Math.abs(t.y) < 0.9 ? 1 : 0, 0).cross(t).normalize(), v = new T.Vector3();
  const ring = (c: T.Vector3, d: T.Vector3, r: number, shift = 0) => {
    u.addScaledVector(d, -u.dot(d)).normalize();
    v.crossVectors(d, u);
    rings.push(Array.from({ length: sides }, (_, k) => {
      const a = (k / sides) * TAU, p = c.clone().addScaledVector(d, shift).addScaledVector(u, Math.cos(a) * r).addScaledVector(v, Math.sin(a) * r);
      return [p.x, p.y, p.z] as P3;
    }));
  };
  const size = (i: number) => (typeof radius === "number" ? radius : radius(n > 1 ? i / (n - 1) : 0));
  if (!closed && cap) for (const a of [1.3, 0.8]) ring(pts[0], dir(0), size(0) * Math.cos(a), -size(0) * cap * Math.sin(a));
  for (let i = 0; i < n; i++) ring(pts[i], dir(i), size(i));
  if (closed) ring(pts[0], dir(0), size(0));
  else if (cap) for (const a of [0.8, 1.3]) ring(pts[n - 1], dir(n - 1), size(n - 1) * Math.cos(a), size(n - 1) * cap * Math.sin(a));
  return loft(rings, !closed, !closed);
}

/** Vaso cortado: parede e, na ponta, o sangue aparecendo. */
export function cutTube(path: P3[], radius: number, sides = 12) {
  const n = path.length, a = path[n - 2], b = path[n - 1], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), d = [0, 1, 2].map((i) => (b[i] - a[i]) / l), out = (k: number): P3 => [b[0] + d[0] * k, b[1] + d[1] * k, b[2] + d[2] * k];
  return { wall: tube(path, radius, sides, { cap: 0 }), blood: tube([out(-radius * 0.2), out(radius * 0.05)], radius * 0.7, sides, { cap: 0 }) };
}

/** Curva suave por alguns pontos. */
export const curve = (points: P3[], count = 40, closed = false): P3[] =>
  new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)), closed, "centripetal").getPoints(count).map((p) => [p.x, p.y, p.z]);

/** Bolha irregular: núcleo, proteína, gota. */
export function blob(radii: P3, rough = 0.12, seed = 1, w = 20, h = 14) {
  const g = new T.SphereGeometry(1, w, h), p = g.attributes.position as T.BufferAttribute, v = new T.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = 1 + rough * (Math.sin(v.x * 3.1 + seed) * Math.cos(v.y * 2.7 + seed * 1.7) + 0.6 * Math.sin(v.z * 4.3 + v.x * 2.2 + seed * 2.3) + 0.35 * Math.cos(v.y * 6.1 - v.z * 5.2 + seed));
    p.setXYZ(i, v.x * k * radii[0], v.y * k * radii[1], v.z * k * radii[2]);
  }
  g.computeVertexNormals();
  // A emenda da esfera fica lisa: os dois lados usam a mesma direção.
  const nrm = g.attributes.normal as T.BufferAttribute;
  for (let r = 0; r <= h; r++) {
    const a = r * (w + 1), b = a + w;
    v.set(nrm.getX(a) + nrm.getX(b), nrm.getY(a) + nrm.getY(b), nrm.getZ(a) + nrm.getZ(b)).normalize();
    nrm.setXYZ(a, v.x, v.y, v.z);
    nrm.setXYZ(b, v.x, v.y, v.z);
  }
  return g;
}

/** Superfície por fórmula, `u` e `v` de 0 a 1. */
export function surface(nu: number, nv: number, at: (u: number, v: number) => P3) {
  return loft(Array.from({ length: nu + 1 }, (_, i) => Array.from({ length: nv + 1 }, (_, j) => at(i / nu, j / nv))), false, false, true);
}

/** Bloco deformado: seis faces com quinas vivas. `u`, `v` e `w` vão de 0 a 1. */
export function slab(at: (u: number, v: number, w: number) => P3, nu = 1, nv = 1, nw = 1) {
  const a = at(0.5, 0.5, 0.5), e = 0.01, step = (p: P3) => new T.Vector3(p[0] - a[0], p[1] - a[1], p[2] - a[2]);
  const right = step(at(0.5 + e, 0.5, 0.5)).cross(step(at(0.5, 0.5 + e, 0.5))).dot(step(at(0.5, 0.5, 0.5 + e))) > 0;
  const face = (n: number, m: number, f: (s: number, t: number) => P3, flip: boolean) => surface(n, m, flip !== right ? f : (s, t) => f(1 - s, t));
  const parts = [
    face(nu, nv, (s, t) => at(s, t, 1), true), face(nu, nv, (s, t) => at(s, t, 0), false),
    face(nv, nw, (s, t) => at(1, s, t), true), face(nv, nw, (s, t) => at(0, s, t), false),
    face(nw, nu, (s, t) => at(t, 1, s), true), face(nw, nu, (s, t) => at(t, 0, s), false),
  ];
  const out = mergeGeometries(parts);
  for (const g of parts) g.dispose();
  return out;
}

/** Hemácia: disco bicôncavo com o perfil medido (Evans e Fung). `r` é o raio; o eixo fica em Y. */
export function redCell(r = 1, segments = 28, steps = 12) {
  const half: T.Vector2[] = [];
  for (let i = 0; i <= steps; i++) {
    const x = Math.sin((i / steps) * Math.PI / 2), y = (0.5 * Math.sqrt(Math.max(0, 1 - x * x)) * (0.81 + 7.83 * x * x - 4.39 * x ** 4)) / 3.91;
    half.push(new T.Vector2(x * r, -y * r));
  }
  const top = half.slice(0, -1).reverse().map((p) => new T.Vector2(p.x, -p.y));
  const g = new T.LatheGeometry([...half, ...top], segments);
  g.computeVertexNormals();
  return g;
}

/** Mesma forma, outra cor em cada cópia: junta tudo numa malha só. */
export function join(parts: { g: T.BufferGeometry; c?: Paint }[]) {
  const color = new T.Color();
  const list = parts.map(({ g, c }) => {
    const out = g.index ? g : g.clone();
    if (!out.index) out.setIndex([...Array(out.attributes.position.count).keys()]);
    for (const k of Object.keys(out.attributes)) if (k !== "position" && k !== "normal") out.deleteAttribute(k);
    color.set(c ?? "#ffffff");
    const n = out.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) a.set([color.r, color.g, color.b], i * 3);
    out.setAttribute("color", new T.BufferAttribute(a, 3));
    return out;
  });
  const merged = mergeGeometries(list);
  for (const g of new Set([...list, ...parts.map((p) => p.g)])) g.dispose();
  return merged;
}

/** Varia a cor sem sair do tom. */
export function vary(color: Paint, amount: number, rnd: () => number) {
  const c = new T.Color(color), h = { h: 0, s: 0, l: 0 };
  c.getHSL(h);
  return c.setHSL(h.h + (rnd() - 0.5) * amount * 0.12, Math.min(1, h.s * (1 + (rnd() - 0.5) * amount)), Math.min(0.95, h.l * (1 + (rnd() - 0.5) * amount * 1.1)));
}

// --------------------------------------------------------------- montagem

/** Uma cópia: onde fica, para onde aponta o X dela, tamanho e cor. */
export type Item = { p: P3; x?: P3; spin?: number; s?: number | P3; c?: Paint };
const X = new T.Vector3(1, 0, 0), q1 = new T.Quaternion(), q2 = new T.Quaternion(), v1 = new T.Vector3(), v2 = new T.Vector3(), v3 = new T.Vector3();
export function matrixOf({ p, x, spin = 0, s = 1 }: Item, out = new T.Matrix4()) {
  q1.setFromAxisAngle(X, spin);
  if (x) q1.premultiply(q2.setFromUnitVectors(X, v1.set(...x).normalize()));
  if (typeof s === "number") v3.setScalar(s);
  else v3.set(...s);
  return out.compose(v2.set(...p), q1, v3);
}

/** Toda forma leva uma cor por ponto (branco se não tiver): assim o mesmo material serve para todas. */
function paint(g: T.BufferGeometry) {
  if (!g.attributes.color) g.setAttribute("color", new T.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3));
  return g;
}

const stepOf = (path: P3[], k: number, out: T.Vector3, dir: T.Vector3) => {
  const f = Math.min(0.99999, Math.max(0, k)) * (path.length - 1), i = Math.floor(f), a = path[i], b = path[i + 1], u = f - i;
  dir.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
  return out.set(mix(a[0], b[0], u), mix(a[1], b[1], u), mix(a[2], b[2], u));
};

export class Kit {
  /** Quantos metros vale uma unidade da cena. */
  unit = 1;
  /** Até que profundidade se enxerga, em unidades, e a cor do fundo. */
  haze = 12;
  back: Paint = "#0d1517";
  root = new T.Group();
  /** Onde a câmera mira na primeira parada, para a peça caber inteira. Depois ela vai para a chegada, na origem. */
  middle?: P3;
  marks: Mark[] = [];
  /** Chamado a cada quadro: tempo em segundos e quanto já se entrou nesta escala (0 a 1). */
  ticks: ((t: number, k: number) => void)[] = [];
  /** Tampa que some quando a câmera chega: o corte se abre (0 fechado, 1 aberto). */
  lids: ((open: number) => void)[] = [];
  rnd: () => number;
  private trash = new Set<{ dispose(): void }>();
  constructor(seed = 7) {
    this.rnd = random(seed);
  }
  between(a: number, b: number) {
    return a + (b - a) * this.rnd();
  }
  matter(color: Paint, look?: Look) {
    const m = matter(color, look);
    this.trash.add(m);
    if (look?.sway) this.ticks.push((t) => { m.userData.uniforms.uSway.value.w = t; });
    return m;
  }
  add(name: string, g: T.BufferGeometry, m: T.Material, parent: T.Object3D = this.root) {
    (m as T.MeshPhysicalMaterial).vertexColors = true;
    const mesh = new T.Mesh(paint(g), m);
    mesh.name = name;
    this.trash.add(g).add(m);
    parent.add(mesh);
    return mesh;
  }
  many(name: string, g: T.BufferGeometry, m: T.Material, items: Item[], parent: T.Object3D = this.root) {
    (m as T.MeshPhysicalMaterial).vertexColors = true;
    const mesh = new T.InstancedMesh(paint(g), m, Math.max(1, items.length)), mat = new T.Matrix4(), color = new T.Color();
    mesh.name = name;
    mesh.count = items.length;
    const tinted = items.some((i) => i.c);
    items.forEach((it, i) => {
      mesh.setMatrixAt(i, matrixOf(it, mat));
      if (tinted) mesh.setColorAt(i, color.set(it.c ?? "#ffffff"));
    });
    this.trash.add(g).add(m).add(mesh);
    mesh.frustumCulled = false;
    parent.add(mesh);
    return mesh;
  }
  /** Muitas peças iguais: as de perto da chegada com capricho, as de longe com forma simples. */
  crowd(name: string, shape: (fine: boolean) => T.BufferGeometry, m: T.Material, items: Item[], reach = 5, parent?: T.Object3D) {
    const close = (i: Item) => Math.hypot(i.p[0], i.p[1], i.p[2]) < reach;
    for (const fine of [true, false]) { const list = items.filter((i) => close(i) === fine); if (list.length) this.many(name, shape(fine), m, list, parent); }
  }
  joined(name: string, parts: { g: T.BufferGeometry; c?: Paint }[], m: T.Material, parent?: T.Object3D) {
    return this.add(name, join(parts), m, parent);
  }
  /** Peças que andam por um caminho sem parar. `spread` espalha em volta dele; `speed` são voltas por segundo; `loose`, quanto a distância entre elas varia (em fila apertada, pouco: senão uma entra na outra). */
  stream(name: string, g: T.BufferGeometry, m: T.Material, path: P3[], count: number, speed: number | ((t: number) => number), { spread = 0, tumble = 0.4, size = 1, loose = 0.7, parent, colors }: { spread?: number; loose?: number; tumble?: number; size?: number; parent?: T.Object3D; colors?: Paint[] } = {}) {
    const items = Array.from({ length: count }, (_, i): Item => ({ p: [0, 0, 0], c: colors?.[i % colors.length] })), mesh = this.many(name, g, m, items, parent);
    const seat = items.map((_, i) => ({ k: (i + this.rnd() * loose) / count, a: this.rnd() * TAU, r: spread * Math.sqrt(this.rnd()), w: this.rnd() * TAU }));
    const at = new T.Vector3(), dir = new T.Vector3(), side = new T.Vector3(), up = new T.Vector3(), q = new T.Quaternion(), tilt = new T.Quaternion(), one = new T.Vector3().setScalar(size), mat = new T.Matrix4(), y = new T.Vector3(0, 1, 0);
    this.ticks.push((t) => {
      const gone = typeof speed === "number" ? t * speed : speed(t);
      seat.forEach((s, i) => {
        stepOf(path, (((s.k + gone) % 1) + 1) % 1, at, dir);
        side.set(0, 0, 1).cross(dir).normalize();
        up.crossVectors(dir, side);
        at.addScaledVector(side, Math.cos(s.a) * s.r).addScaledVector(up, Math.sin(s.a) * s.r);
        q.setFromUnitVectors(y, side).premultiply(tilt.setFromAxisAngle(dir, s.w + t * tumble)).multiply(tilt.setFromAxisAngle(X, Math.sin(s.w * 3 + t * tumble * 1.3) * 0.9));
        mesh.setMatrixAt(i, mat.compose(at, q, one));
      });
      mesh.instanceMatrix.needsUpdate = true;
    });
    return mesh;
  }
  mark(name: string, ...p: P3) {
    this.marks.push({ name, p });
  }
  /** Nome preso a uma peça que se mexe; o ponto está no sistema dela. */
  pin(name: string, on: T.Object3D, ...p: P3) {
    this.marks.push({ name, p, on });
  }
  /** Nome que segue uma de muitas peças iguais, a que estiver mais perto de `p`. */
  follow(name: string, any: T.InstancedMesh, ...p: P3) {
    this.marks.push({ name, p, any });
  }
  own<D extends { dispose(): void }>(d: D) {
    this.trash.add(d);
    return d;
  }
  dispose() {
    for (const d of this.trash) d.dispose();
    this.trash.clear();
    this.root.clear();
  }
}
