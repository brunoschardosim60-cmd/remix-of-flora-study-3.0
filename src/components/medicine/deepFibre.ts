import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Kit, blob, circle, curve, cutTube, honeycomb, matrixOf, mix, random, redCell, slab, smooth, strand, surface, tube, vary, type Item, type P2, type P3 } from "./deepKit";

export type Fibre = "tendao" | "osso" | "dentina" | "pele" | "cornea" | "disco";

/** Tampa maciça que recua até o corte. */
export function retreat(kit: Kit, group: T.Group) {
  kit.lids.push((k) => {
    group.scale.x = Math.max(1e-3, 1 - k);
    group.visible = k < 0.99;
  });
}
/** Anéis no corte, um dentro do outro, com degraus pequenos. */
function lamellae(at: P2, radii: number[], x: number[], n: number, color: (i: number) => T.Color | string) {
  const parts: { g: T.BufferGeometry; c: T.Color | string }[] = [];
  for (let i = 0; i + 1 < radii.length; i++) {
    const [a, b] = [radii[i], radii[i + 1]];
    parts.push({ g: surface(1, n, (u, v) => { const t = v * Math.PI * 2, r = mix(b, a, u); return [x[i], at[0] + Math.cos(t) * r, at[1] + Math.sin(t) * r]; }), c: color(i) });
    if (i) parts.push({ g: surface(1, n, (u, v) => { const t = v * Math.PI * 2; return [mix(x[i], x[i - 1], u), at[0] + Math.cos(t) * a, at[1] + Math.sin(t) * a]; }), c: color(i) });
  }
  return parts;
}

type Part = { g: T.BufferGeometry; c?: T.Color | string };
const TAU = Math.PI * 2;
const line = (n: number, f: (k: number) => P3) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
/** Posições mais juntas no meio e mais soltas nas pontas, de -1 a 1. */
const eased = (n: number, near = 0.4) => Array.from({ length: n + 1 }, (_, i) => { const u = (i / n) * 2 - 1; return near * u + (1 - near) * u ** 3; });

/**
 * Concha: o que fica longe do meio sobe para quem olha. Vista de lado, a cena segue para fora da tela em vez de acabar numa borda.
 * `up` é o eixo que sobe: 0 na face do corte (X), 2 num chão montado com `deck` (Z).
 */
export function bowl(parent: T.Object3D, from: number, to: number, rise: number, up: 0 | 2 = 0) {
  const [a, b] = up ? [0, 1] : [1, 2], done = new Set<T.BufferGeometry>(), v = [0, 0, 0];
  const far = (p: number, q: number) => Math.min(2, Math.max(0, (Math.hypot(p, q) - from) / (to - from)));
  parent.traverse((o) => {
    const mesh = o as T.InstancedMesh, g = mesh.geometry;
    if (!g) return;
    if (mesh.isInstancedMesh) {
      const m = mesh.instanceMatrix.array;
      for (let i = 0; i < mesh.count; i++) m[i * 16 + 12 + up] += rise * far(m[i * 16 + 12 + a], m[i * 16 + 12 + b]) ** 2;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.boundingSphere = null;
      return;
    }
    if (done.has(g)) return;
    done.add(g);
    const p = g.attributes.position.array, n = g.attributes.normal.array;
    for (let i = 0; i < p.length; i += 3) {
      const q = far(p[i + a], p[i + b]);
      if (!q) continue;
      const slope = q < 2 ? (2 * rise * q) / ((to - from) * Math.hypot(p[i + a], p[i + b])) : 0;
      v[up] = n[i + up]; v[a] = n[i + a] - slope * p[i + a] * n[i + up]; v[b] = n[i + b] - slope * p[i + b] * n[i + up];
      const l = Math.hypot(v[0], v[1], v[2]) || 1;
      p[i + up] += rise * q * q;
      n[i] = v[0] / l; n[i + 1] = v[1] / l; n[i + 2] = v[2] / l;
    }
    g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
    g.boundingSphere = null;
    g.boundingBox = null;
  });
}

/** A cena inteira vira concha, e os nomes sobem junto com o que apontam. */
export function shellUp(kit: Kit, from: number, to: number, rise: number) {
  bowl(kit.root, from, to, rise);
  for (const m of kit.marks) if (!m.on && !m.any) m.p[0] += rise * Math.min(2, Math.max(0, (Math.hypot(m.p[1], m.p[2]) - from) / (to - from))) ** 2;
}

/** Chão da cena: X corre com as fibras, Y atravessa e Z sobe para quem olha. Com `turn` ele fica deitado na face do corte; sem, as fibras seguem o eixo da peça. */
function deck(kit: Kit, turn?: number) {
  const floor = new T.Group(), [c, s] = turn === undefined ? [0.895, 0.446] : [Math.cos(turn), Math.sin(turn)];
  const axes = turn === undefined ? [[1, 0, 0], [0, c, -s], [0, s, c]] : [[0, c, s], [0, -s, c], [1, 0, 0]];
  floor.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(...(axes.map((a) => new T.Vector3(...a)) as [T.Vector3, T.Vector3, T.Vector3])));
  kit.root.add(floor);
  return floor;
}

/** Um cordão comprido, quase paralelo a X. `face` é o lado que se vê (0 = Y, PI/2 = Z) e `span`, quanto da volta é desenhado: o avesso escondido não gasta nada. */
type Cord = { path: P3[]; r: number | ((k: number) => number); sides: number; c: T.Color; face?: number; span?: number; cap?: boolean };
/** Muitos cordões numa malha só. */
function cords(list: Cord[]) {
  let nv = 0, ni = 0;
  for (const { path, sides, span = TAU, cap } of list) { const n = path.length + (cap ? 4 : 0), w = span < TAU ? sides + 1 : sides; nv += n * w; ni += (n - 1) * sides * 6; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), index = new Uint32Array(ni);
  let v = 0, f = 0;
  for (const { path, r, sides, c, face = Math.PI / 2, span = TAU, cap } of list) {
    const open = span < TAU, w = open ? sides + 1 : sides, first = v, last = path.length - 1, rows: [i: number, size: number, shift: number][] = path.map((_, i) => [i, 1, 0]);
    if (cap) { rows.unshift([0, 0.02, -0.62], [0, 0.72, -0.42]); rows.push([last, 0.72, 0.42], [last, 0.02, 0.62]); }
    for (const [i, size, shift] of rows) {
      const a = path[Math.max(0, i - 1)], b = path[Math.min(last, i + 1)], p = path[i], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1;
      const t0 = (b[0] - a[0]) / l, t1 = (b[1] - a[1]) / l, t2 = (b[2] - a[2]) / l, h = Math.hypot(t0, t1) || 1, u0 = -t1 / h, u1 = t0 / h, w0 = -t2 * u1, w1 = t2 * u0, w2 = t0 * u1 - t1 * u0;
      const q = typeof r === "number" ? r : r(i / last), o = shift * q;
      for (let k = 0; k < w; k++) {
        const g = open ? face + span * (k / sides - 0.5) : (k / sides) * TAU, y = Math.cos(g), z = Math.sin(g), n0 = u0 * y + w0 * z, n1 = u1 * y + w1 * z, n2 = w2 * z, e = Math.sign(shift) * (1 - size);
        pos[v * 3] = p[0] + t0 * o + n0 * q * size; pos[v * 3 + 1] = p[1] + t1 * o + n1 * q * size; pos[v * 3 + 2] = p[2] + t2 * o + n2 * q * size;
        nor[v * 3] = n0 + t0 * e * 2; nor[v * 3 + 1] = n1 + t1 * e * 2; nor[v * 3 + 2] = n2 + t2 * e * 2;
        col[v * 3] = c.r; col[v * 3 + 1] = c.g; col[v * 3 + 2] = c.b;
        v++;
      }
    }
    for (let i = 0; i + 1 < rows.length; i++) for (let k = 0; k < sides; k++) {
      const a = first + i * w + k, b = first + i * w + (open ? k + 1 : (k + 1) % sides);
      index[f++] = a; index[f++] = b; index[f++] = b + w; index[f++] = a; index[f++] = b + w; index[f++] = a + w;
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(pos, 3));
  g.setAttribute("normal", new T.BufferAttribute(nor, 3));
  g.setAttribute("color", new T.BufferAttribute(col, 3));
  g.setIndex(new T.BufferAttribute(index, 1));
  return g;
}

/** Cordões deitados na face do corte, com o caminho nas coordenadas da cena: só o lado que se vê é desenhado. */
function onFace(list: Cord[]) {
  const g = cords(list.map((c) => ({ span: 3.7, ...c, face: Math.PI / 2, path: c.path.map(([x, y, z]): P3 => [y, z, x]) })));
  for (const name of ["position", "normal"]) { const p = g.attributes[name].array; for (let i = 0; i < p.length; i += 3) { const a = p[i], b = p[i + 1]; p[i] = p[i + 2]; p[i + 1] = a; p[i + 2] = b; } }
  return g;
}

// ------------------------------------------------------------------ osso
// As medidas do osso valem em todas as escalas: a cena de dentro cai no lugar certo da de fora.

/** Rumo das lamelas e do colágeno na face do corte, no ponto de chegada, contado de Y para Z. */
const boneTurn = -0.73;
/** Espessura de uma lamela, em 10 µm, e as duas cores que se alternam. */
const leaf = 0.62, pale = "#efe0c0", warm = "#e2cb9c";
/** Câmara de uma célula: centro, meio comprimento ao longo da lamela, meia espessura e lado do canal em que fica. */
type Room = { at: P2; r: P2; a: number };
type Osteon = { at: P2; r: number; canal: number; rooms: () => Room[] };
/** Ósteons em volta da chegada, em 10 µm. O primeiro é aquele em que se entra; a chegada fica numa lamela dele, ao lado de uma célula. */
function osteons(halfW = 560, halfH = 340): Osteon[] {
  const rnd = random(531), out: P2 = [-Math.sin(boneTurn), Math.cos(boneTurn)], start = Math.atan2(out[1], out[0]), D = 2.3 + leaf * 6.5, home: P2 = [-out[0] * D, -out[1] * D];
  const rooms = (o: { at: P2; r: number; canal: number }, seed: number, own: boolean) => () => {
    const q = random(900 + seed), list: Room[] = [];
    for (let k = 1.9; o.canal + leaf * k < o.r - 0.45; k += 3.2) {
      const d = o.canal + leaf * k, n = Math.round((d * TAU) / 4.7), first = own && Math.abs(d - 7.48) < 0.3, a0 = first ? start : q() * TAU;
      for (let j = 0; j < n; j++) {
        const it = first && !j, a = a0 + ((j + (it ? 0 : (q() - 0.5) * 0.35)) / n) * TAU, e = it ? D + 1.16 : d + (q() - 0.5) * 0.5;
        list.push({ at: [o.at[0] + Math.cos(a) * e, o.at[1] + Math.sin(a) * e], r: it ? [0.92, 0.42] : [0.7 + q() * 0.2, 0.31 + q() * 0.07], a });
      }
    }
    if (!own) return list;
    // A célula da chegada vem primeiro, e nenhuma outra fica por cima dela nem do ponto onde se entra.
    const h = list.find((l) => l.r[0] === 0.92)!;
    return [h, ...list.filter((l) => l !== h && Math.hypot(l.at[0] - h.at[0], l.at[1] - h.at[1]) > 2.5 && Math.hypot(...l.at) > 2)];
  };
  const seeds = honeycomb(halfW, halfH, 22.5, 0.3, rnd).map(([y, z]) => [y + home[0], z + home[1]] as P2).sort((a, b) => Math.hypot(a[0] - home[0], a[1] - home[1]) - Math.hypot(b[0] - home[0], b[1] - home[1]));
  return seeds.map((at, i) => { const o = i ? { at, r: 8.5 + rnd() * 3, canal: 1.8 + rnd() } : { at: home, r: 2.3 + leaf * 14.5, canal: 2.3 }; return { ...o, rooms: rooms(o, i, !i) }; });
}

/** Matriz do osso: as lamelas de cada ósteon são traçadas ponto a ponto, nítidas de longe e de perto. De perto aparecem os riscos do colágeno. */
function lamellar(kit: Kit, list: Osteon[], unit = 1) {
  const m = kit.matter("#ffffff", { grain: 9 / unit, tone: 0.04, bump: 0.12, rough: 0.6, soft: 0.35, both: true }), first = m.onBeforeCompile, n = list.length;
  const own = { uRings: { value: list.map((o) => new T.Vector4(o.at[0] * unit, o.at[1] * unit, o.canal * unit, o.r * unit)) }, uLeaf: { value: leaf * unit }, uPale: { value: new T.Color(pale) }, uWarm: { value: new T.Color(warm) } };
  m.onBeforeCompile = (s, r) => {
    first.call(m, s, r);
    Object.assign(s.uniforms, own);
    s.fragmentShader = s.fragmentShader
      .replace("void main() {", `uniform vec4 uRings[${n}]; uniform float uLeaf; uniform vec3 uPale, uWarm; vec3 boneTilt=vec3(0.);\nvoid main() {`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        { vec2 q=vRoot.yz; float best=9., next=9.; vec4 o=uRings[0];
          for(int i=0;i<${n};i++){ float d=length(q-uRings[i].xy)/uRings[i].w; if(d<best){ next=best; best=d; o=uRings[i]; } else if(d<next) next=d; }
          float gap=(best-1.)*o.w/uLeaf; vec2 c=o.xy;
          // Entre os ósteons sobra osso mais velho, com lamelas que seguem outro centro.
          if(gap>0.) c+=o.w*2.3*vec2(sin(o.x*3.1),cos(o.y*2.3));
          vec2 v=q-c; float r=length(v), turn=(dNoise(vec3(q/uLeaf*.22,2.))-.5)*.7, k=(r-(gap>0.?0.:o.z))/uLeaf+(best<.35?0.:turn*smoothstep(.45,.8,best)), w=fwidth(k);
          float side=mod(floor(k),2.), e=abs(fract(k)-.5)*2., seen=1.-smoothstep(.45,1.1,w);
          float calm=gap>0.?.45:1.; vec3 tone=mix(uPale,uWarm,mix(.5,side,seen*calm)); tone*=1.-.17*seen*calm*smoothstep(.8-w*2.,1.,e);
          // Linha de cimento em volta de cada ósteon.
          tone*=1.-.3*(1.-smoothstep(.12,.34+w,abs(gap)));
          if(gap>0.) tone*=1.-.26*(1.-smoothstep(.08,.26+w,(next-best)*o.w*.5/uLeaf));
          // Colágeno: deitado numa lamela, de ponta na outra.
          float a=atan(v.y,v.x)*r/uLeaf, fine=1.-smoothstep(.012,.05,w), far=1.-smoothstep(.1,.35,w);
          float rib=side<.5?dNoise(vec3(k*9.,a*.5,1.)):dNoise(vec3(k*7.,a*7.,4.)), hair=side<.5?dNoise(vec3(k*56.,a*1.6,7.)):dNoise(vec3(k*50.,a*50.,9.));
          tone*=1.+(far*(rib-.5)*.16+fine*(hair-.5)*.42)*calm;
          boneTilt=vec3(0.,v/max(r,1e-4))*((rib-.5)*far*.35+(hair-.5)*fine*.9)*(side<.5?1.:.5)*calm;
          diffuseColor.rgb*=tone; }`)
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nnormal=normalize(normal+normalMatrix*boneTilt);");
  };
  m.customProgramCacheKey = () => "flora-lamella-" + n;
  return m;
}

/** Risco chato de 1 de comprimento ao longo de X, virado para a face do corte. */
const ribbon = () => { const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute([-0.5, 0, -0.0007, 0.5, 0, -0.0004, 0.5, 0, 0.0004, -0.5, 0, 0.0007], 3)); g.setAttribute("normal", new T.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
/** Tecido: osso compacto com ósteons por fora e osso esponjoso por dentro. Unidade: 1 mm. */
export function osso() {
  const kit = new Kit(53), rnd = kit.rnd;
  kit.unit = 1e-3;
  kit.haze = 10;
  kit.back = "#2b1a15";
  // A casca compacta é fina aqui, como perto da ponta do osso: as traves e a medula cabem na mesma vista.
  const top = 0.42, low = -0.92, W = 7.5, deep = -12, mm = (p: P2): P2 => [p[0] * 0.01, p[1] * 0.01];
  // Vamos cair ao lado de uma célula do primeiro ósteon: ela e as vizinhas são as mesmas da cena seguinte.
  const field = osteons().filter(({ at }) => at[1] > low * 100 + 6 && at[1] < top * 100 - 14), home = mm(field[0].at);
  const holes: Item[] = [], canals: Item[] = [], rays: Item[] = [], small: Item[] = [], hairs: Item[] = [], rods: Part[] = [], light = new T.Color(pale), dusk = new T.Color(warm);
  for (const o of field) {
    const s = mm(o.at), d = Math.hypot(...s), own = o === field[0], r = o.r * 0.01, canal = o.canal * 0.01, tint = 1 + (own ? 0 : (rnd() - 0.5) * 0.14);
    const count = d < 0.36 ? Math.round((o.r - o.canal) / leaf) : d < 0.9 ? 8 : d < 2 ? 5 : 2, radii = Array.from({ length: count + 1 }, (_, i) => mix(canal, r, i / count));
    rods.push(...lamellae(s, radii, radii.map((_, i) => (d < 2 ? 0.0014 * (i % 2) : 0) + (0.006 / count) * i), own ? 72 : d < 0.36 ? 44 : d < 0.9 ? 26 : d < 2 ? 18 : 10, (i) => (count < 5 ? light.clone().lerp(dusk, 0.5).multiplyScalar(1 - 0.06 * (i % 2)) : (i % 2 ? dusk : light).clone()).multiplyScalar(tint)));
    if (d < 4) canals.push({ p: [-0.26, s[0], s[1]], s: [0.26, canal * 1.02, canal * 1.02] });
    if (d > 2) continue;
    for (const { at, r: size, a } of o.rooms()) {
      const p: P3 = [0.0045, ...mm(at)];
      (d < 0.62 ? holes : small).push({ p, x: [0, -Math.sin(a), Math.cos(a)], spin: a - Math.PI / 2, s: [size[0] * 0.0092, 0.0036, size[1] * 0.0092] });
      // De longe os túneis finos são só riscos, com dois triângulos cada um.
      if (d >= 0.36) for (let j = 0; j < 5; j++) { const b = a + (j % 2 ? Math.PI : 0) + (rnd() - 0.5) * 1.5, l = 0.013 + rnd() * 0.008; hairs.push({ p: [0.0095, p[1] + Math.cos(b) * l * 0.5, p[2] + Math.sin(b) * l * 0.5], x: [0, Math.cos(b), Math.sin(b)], s: [l, 1, 1] }); }
      if (d < 0.36) for (let j = 0; j < 16; j++) {
        const side = j % 2 ? 1 : -1, b = a + (rnd() - 0.5) * 0.9, l = 0.007 + rnd() * 0.006, q = (rnd() - 0.5) * size[0] * 0.018;
        rays.push({ p: [0.0052, p[1] - Math.sin(a) * q + Math.cos(b) * side * l * 0.62, p[2] + Math.cos(a) * q + Math.sin(b) * side * l * 0.62], x: [0, Math.cos(b), Math.sin(b)], s: [l, 0.0003, 0.0003] });
      }
    }
  }
  kit.joined("Ósteon", rods, kit.matter("#ffffff", { grain: 7, tone: 0.1, bump: 0.15, rough: 0.62, soft: 0.3, both: true }));
  kit.many("Canal central", new T.CylinderGeometry(1, 1, 2, 14, 1, true).rotateZ(Math.PI / 2), kit.matter("#6b3f2c", { both: true, grain: 20 }), canals);
  kit.crowd("Osteócito na lacuna", (fine) => new T.SphereGeometry(1, fine ? 10 : 5, fine ? 8 : 4), kit.matter("#7a4a62", { soft: 0.5, tone: 0.1, grain: 60 }), holes, 0.3);
  kit.many("Osteócito na lacuna", new T.SphereGeometry(0.9, 4, 3), kit.matter("#a57d7c", { soft: 0.5, tone: 0.1, grain: 60 }), small);
  kit.many("Canalículo", ribbon(), kit.matter("#cbb48e", { tone: 0, both: true }), hairs);
  kit.many("Canalículo", new T.CylinderGeometry(1, 1, 1, 4, 1, true).rotateZ(Math.PI / 2), kit.matter("#8a6a52", { tone: 0 }), rays);
  // Bloco de osso atrás do corte, mais as lamelas que dão a volta por fora.
  const wave = (y: number, x: number) => 0.05 * Math.sin(y * 0.8 + x * 0.3) + 0.02 * Math.sin(y * 2.3 - x);
  kit.add("Osso compacto", slab((u, v, w) => { const x = mix(-14, -0.006, u), y = mix(-W, W, v); return [x, y, mix(low, top + wave(y, x), w)]; }, 10, 40, 10), kit.matter("#dcc9a5", { grain: 6, tone: 0.16, bump: 0.2, rough: 0.66, soft: 0.25, lines: ["x", 0.05, 0.2] }));
  kit.joined("Lamelas externas", [0, 1, 2, 3].map((i) => ({ g: slab((u, v, w) => { const x = mix(-0.02, 0.004 + 0.004 * i, u), y = mix(-W, W, v), z = top + wave(y, x) - i * 0.034; return [x, y, z - 0.031 * (1 - w)]; }, 1, 60, 1), c: i % 2 ? "#d8c4a0" : "#efe0c2" })), kit.matter("#ffffff", { grain: 9, tone: 0.1, rough: 0.6, soft: 0.3 }));
  // Vasos e nervo dentro dos canais, e os canais que ligam um ósteon ao outro.
  const red: Part[] = [], blue: Part[] = [], wires: Part[] = [];
  for (const o of field) {
    const s = mm(o.at), d = Math.hypot(...s), k = o.canal / 230;
    if (d > 1.95) continue;
    for (const [list, y, z, r, blood] of [[red, 0.55, 0.75, 0.45, "#7a1a20"], [blue, -0.85, -0.3, 0.72, "#6a1c3a"]] as [Part[], number, number, number, string][]) {
      const c = cutTube([[-0.5, s[0] + y * k, s[1] + z * k], [0.004 + rnd() * 0.008, s[0] + y * k, s[1] + z * k]], r * k, d < 0.6 ? 14 : 7);
      list.push({ g: c.wall }, { g: c.blood, c: blood });
    }
    if (d < 0.6) wires.push({ g: tube([[-0.4, s[0] + 0.5 * k, s[1] - 1.05 * k], [0.006, s[0] + 0.5 * k, s[1] - 1.05 * k]], 0.34 * k, 9) });
  }
  // Canais perfurantes: túneis abertos no osso pelo mesmo corte, com um vaso fino dentro. Vão de um canal central a outro e também até a superfície.
  const pores = field.filter((o) => Math.hypot(...mm(o.at)) < 1.9), grooves: Part[] = [], inner: Part[] = [], gates: P3[] = [];
  const dig = (a: P2, b: P2, ra: number, rb: number, i: number) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), d: P2 = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], n: P2 = [-d[1], d[0]], bend = 0.014 * Math.sin(i * 2.3 + 1);
    const way = (t: number): P2 => { const s = mix(ra * 0.7, l - rb * 0.7, t), q = bend * Math.sin(Math.PI * t); return [a[0] + d[0] * s + n[0] * q, a[1] + d[1] * s + n[1] * q]; }, wide = (t: number) => 0.0125 + 0.0015 * Math.sin(t * 9 + i);
    // A calha: fundo escuro no meio e paredes que clareiam até a borda.
    grooves.push({ g: surface(4, 16, (u, v) => { const p = way(v), s = (u - 0.5) * 2 * wide(v); return [0.0096, p[0] + n[0] * s, p[1] + n[1] * s]; }), c: "#6b4632" });
    for (const side of [-1, 1]) grooves.push({ g: surface(1, 16, (u, v) => { const p = way(v), s = side * mix(0.82, 1.12, u) * wide(v); return [0.0099, p[0] + n[0] * s, p[1] + n[1] * s]; }), c: side * d[0] > 0 ? "#fbf0d8" : "#a98a62" });
    inner.push({ g: tube(Array.from({ length: 13 }, (_, k): P3 => { const p = way(k / 12), s = 0.002 * Math.sin(k * 1.1 + i); return [0.0068, p[0] + n[0] * s, p[1] + n[1] * s]; }), 0.0062, 7, { cap: 0 }) });
    gates.push([0.012, ...way(0.5)]);
  };
  // Os escolhidos ficam espalhados, um por região, sempre entre dois vizinhos encostados.
  ([[0.5, 0.05], [-0.62, -0.32], [0.15, -0.62], [1.05, -0.5], [-1.15, 0.02]] as P2[]).forEach((c, i) => {
    const near = [...pores].sort((p, q) => Math.hypot(mm(p.at)[0] - c[0], mm(p.at)[1] - c[1]) - Math.hypot(mm(q.at)[0] - c[0], mm(q.at)[1] - c[1])), one = near[0], two = near.slice(1).sort((p, q) => Math.hypot(p.at[0] - one.at[0], p.at[1] - one.at[1]) - Math.hypot(q.at[0] - one.at[0], q.at[1] - one.at[1]))[0];
    dig(mm(one.at), mm(two.at), one.canal * 0.01, two.canal * 0.01, i);
  });
  for (const y of [-0.45, 0.95]) { const one = [...pores].filter((o) => o.at[1] > 8).sort((p, q) => Math.abs(p.at[0] * 0.01 - y) - Math.abs(q.at[0] * 0.01 - y))[0], s = mm(one.at); dig([s[0] + 0.03, top + 0.02], s, 0, one.canal * 0.01, 7 + y); }
  kit.joined("Canal perfurante", grooves, kit.matter("#ffffff", { grain: 20, tone: 0.1, soft: 0.2, both: true }));
  kit.joined("Vaso do osso", inner, kit.matter("#b8352f", { gloss: 0.3, soft: 0.5 }));
  kit.joined("Vaso do osso", red, kit.matter("#d43a34", { gloss: 0.4, soft: 0.5 }));
  kit.joined("Vaso do osso", blue, kit.matter("#5e3568", { gloss: 0.4, soft: 0.5 }));
  kit.joined("Nervo", wires, kit.matter("#ecc865", { soft: 0.5 }));
  // Osso esponjoso: traves com medula entre elas, até onde a vista alcança.
  const nodes: P3[] = [], cell = 0.62, bars: Part[] = [];
  for (let x = -1; x <= 0; x++) for (let y = -11; y <= 11; y++) for (let z = 0; z < 11; z++) nodes.push([x * cell - 0.08 + (rnd() - 0.5) * 0.32 * (x ? 1 : 0.1), y * cell + (rnd() - 0.5) * 0.34, low - 0.06 - z * cell + (z ? (rnd() - 0.5) * 0.34 : 0)]);
  nodes.forEach((a, i) => {
    // O que cabe na tela é redondo; o que a medula tapa por inteiro não precisa existir.
    const near = Math.abs(a[1]) < 2.5 && a[2] > -2.9, sunk = a[0] < -0.5, tone = vary("#ffffff", 0.1, rnd);
    if (!sunk) bars.push({ g: blob([0.125, 0.125, 0.125], 0.05, i, near ? 22 : 11, near ? 15 : 8).translate(...a), c: tone });
    for (let j = i + 1; j < nodes.length; j++) {
      const b = nodes[j], d = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
      if (d >= cell * 1.24 || rnd() >= 0.95) continue;
      const mid: P3 = [(a[0] + b[0]) / 2 + (rnd() - 0.5) * 0.14, (a[1] + b[1]) / 2 + (rnd() - 0.5) * 0.14, (a[2] + b[2]) / 2 + (rnd() - 0.5) * 0.14], shade = vary("#ffffff", 0.1, rnd);
      if (sunk && b[0] < -0.5) continue;
      // A ponta que mergulha na medula segue grossa: assim ela entra inteira, sem parecer um bico.
      const dive = sunk ? 0 : b[0] < -0.5 ? 1 : 2;
      bars.push({ g: tube(curve([a, mid, b], near ? 17 : 8), (k) => { const s = Math.abs(k * 2 - 1); return dive < 2 && (k > 0.5) === (dive === 1) ? 0.078 : dive < 2 ? 0.078 + 0.031 * s ** 2.2 : 0.06 + 0.049 * s ** 2.2; }, near ? 16 : 8, { cap: 0 }), c: shade });
    }
  });
  kit.joined("Osso esponjoso", bars, kit.matter("#ddc9a4", { grain: 5, tone: 0.16, bump: 0.25, rough: 0.6, soft: 0.35 }));
  kit.add("Medula óssea", slab((u, v, w) => [mix(-14, -0.3, u) - 0.12 * Math.sin(v * 60) * Math.cos(w * 16), mix(-W, W, v), mix(deep, low + 0.02, w)], 1, 60, 24), kit.matter("#9c2f2c", { pebble: [0.09, 0.9, 0.45], grain: 3, tone: 0.3, soft: 0.45 }));
  // Periósteo: a pele do osso, com seus vasinhos.
  const film = (x0: number, x1: number, up: number) => surface(24, 50, (u, v) => { const x = mix(x0, x1, u) + (x1 < 1 ? 0.12 * Math.sin(v * 41) * u : 0), y = mix(-W, W, v); return [x, y, top + wave(y, x) + up]; });
  const membrane = { grain: 4, tone: 0.16, bump: 0.2, rough: 0.35, soft: 0.6, gloss: 0.35, both: true, alpha: 0.86 }, lid = new T.Group();
  kit.root.add(lid);
  kit.add("Periósteo", film(-14, -0.24, 0.035), kit.matter("#d9a593", membrane)).renderOrder = 2;
  kit.add("Osso compacto", slab((u, v, w) => { const x = mix(-0.004, 12, u), y = mix(-W, W, v); return [x, y, mix(deep, top + wave(y, x), w)]; }, 10, 40, 16), kit.matter("#dcc9a5", { grain: 6, tone: 0.16, rough: 0.66, soft: 0.25, dots: [0.22, 0.4], lines: ["x", 0.05, 0.2] }), lid);
  kit.add("Periósteo", film(-0.25, 12, 0.035), kit.matter("#d9a593", membrane), lid).renderOrder = 2;
  const web = (x0: number, x1: number, parent: T.Object3D, color: string, off: number) => kit.joined("Vaso do periósteo", Array.from({ length: 5 }, (_, i) => {
    const y = -5.5 + i * 2.6 + off;
    return { g: tube(Array.from({ length: 40 }, (_, k): P3 => { const x = mix(x0, x1, k / 39), q = y + 0.5 * Math.sin(x * 0.7 + i * 2); return [x, q, top + wave(q, x) + 0.05]; }), 0.022, 6) };
  }), kit.matter(color, { gloss: 0.5, soft: 0.4 }), parent);
  for (const [c, o] of [["#c9443c", 0], ["#5f3263", 0.12]] as [string, number][]) { web(-14, -0.42, kit.root, c, o); web(-0.42, 12, lid, c, o); }
  bowl(kit.root, 1.6, 5.6, 1.1);
  retreat(kit, lid);
  const gapTo = ([y, z]: P2) => Math.min(...nodes.filter((p) => p[0] > -0.4).map((p) => Math.hypot(p[1] - y, p[2] - z))), shore = ([y, z]: P2) => Math.min(...field.map((o) => Math.hypot(o.at[0] * 0.01 - y, o.at[1] * 0.01 - z) - o.r * 0.01));
  const cellAt = mm(field[0].rooms()[0].at);
  kit.mark("Periósteo", -0.52, -0.1, top + wave(-0.1, -0.52) + 0.05);
  kit.mark("Ósteon", 0.01, home[0] + 0.07, home[1] - 0.075);
  kit.mark("Canal central", 0.012, home[0] - 0.012, home[1] + 0.012);
  kit.mark("Osteócito na lacuna", 0.009, ...cellAt);
  // Os nomes caem no osso entre dois cilindros, numa trave do corte e no vão ao lado dela.
  const beam = nodes.filter((p) => p[0] > -0.4).sort((p, q) => Math.hypot(p[1] + 0.5, p[2] - low + 0.5) - Math.hypot(q[1] + 0.5, q[2] - low + 0.5))[0], pit = Array.from({ length: 160 }, (_, i): P2 => [mix(-0.75, 0.25, (i % 16) / 15), low - 0.4 - 0.045 * Math.floor(i / 16)]).sort((p, q) => gapTo(q) - gapTo(p))[0];
  kit.mark("Osso esponjoso", beam[0] + 0.12, beam[1], beam[2]);
  kit.mark("Medula óssea", -0.17, ...pit);
  const [gate] = [...gates].sort((p, q) => Math.hypot(p[1] - 0.45, p[2] - 0.05) - Math.hypot(q[1] - 0.45, q[2] - 0.05)); kit.mark("Canal perfurante", ...gate);
  const between = Array.from({ length: 400 }, (_, i): P2 => [mix(-0.9, 0.2, (i % 20) / 19), mix(-0.75, -0.3, Math.floor(i / 20) / 19)]).sort((p, q) => shore(q) - shore(p))[0]; kit.mark("Osso compacto", 0, ...between);
  kit.middle = [0, 0, -0.42];
  kit.mark("Lamelas externas", 0.02, -0.7, top - 0.04);
  return kit;
}

/** Célula: o osteócito na sua lacuna, dentro do mesmo ósteon da cena de fora. Unidade: 10 µm. */
export function osteocito() {
  const kit = new Kit(59), rnd = kit.rnd, [home, ...others] = osteons(), C = home.at, rooms = home.rooms(), cell = rooms[0];
  kit.unit = 1e-5;
  kit.haze = 20;
  kit.back = "#33241a";
  const around = others.filter((o) => Math.hypot(...o.at) < 32 + o.r);
  // Matriz em lamelas, com as câmaras escavadas. A malha dá a volta no canal e é mais fina perto da célula da chegada.
  const radii = [home.canal];
  while (radii[radii.length - 1] < 37) { const r = radii[radii.length - 1]; radii.push(r + (r > 7.9 && r < 9.1 ? 0.045 : 0.085) + Math.max(0, r - 11.8) * 0.065); }
  const angles = eased(290, 0.3).map((u) => cell.a + u * Math.PI);
  const dent = (y: number, z: number) => {
    let d = 0;
    for (const { at, r, a } of rooms) {
      const dy = y - at[0], dz = z - at[1];
      if (dy * dy + dz * dz > 1) continue;
      const t = -Math.sin(a) * dy + Math.cos(a) * dz, n = Math.cos(a) * dy + Math.sin(a) * dz, k = 1 - (t / r[0]) ** 2 - (n / r[1]) ** 2;
      if (k > 0) d = Math.max(d, Math.sqrt(k));
    }
    return d;
  };
  const ground = surface(radii.length - 1, 290, (u, v) => { const r = radii[Math.round(u * (radii.length - 1))], a = angles[Math.round(v * 290)], y = C[0] + Math.cos(a) * r, z = C[1] + Math.sin(a) * r; return [-dent(y, z) * 0.8, y, z]; });
  const spot = ground.attributes.position, tint = new Float32Array(spot.count * 3), c = new T.Color(), shade = new T.Color("#8a6444"), white = new T.Color("#ffffff");
  for (let i = 0; i < spot.count; i++) { const k = Math.min(1, -spot.getX(i) / 0.62); c.copy(white).lerp(shade, k ** 0.7 * 0.92); tint.set([c.r, c.g, c.b], i * 3); }
  ground.setAttribute("color", new T.BufferAttribute(tint, 3));
  kit.add("Matriz óssea", ground, lamellar(kit, [home, ...around]));
  // Canal central: a parede com a boca dos canalículos, os vasos e o nervo, que seguem para fora da tela.
  const ring = (x: number, r = home.canal) => (k: number): P3 => [x, C[0] + Math.cos(k * TAU) * r, C[1] + Math.sin(k * TAU) * r];
  kit.add("Canal central", surface(6, 60, (u, v) => ring(mix(-12, 0, u))(v)), kit.matter("#c39a6a", { both: true, grain: 3, tone: 0.12, bump: 0.25 }));
  kit.add("Canal central", surface(1, 40, (u, v) => ring(-9, home.canal * u)(v)), kit.matter("#7a4a38", { both: true, grain: 2, tone: 0.3 }));
  kit.many("Canalículo", new T.SphereGeometry(1, 6, 4), kit.matter("#4a2d20", { tone: 0 }), Array.from({ length: 220 }, (): Item => { const k = rnd(), s = 0.022 + rnd() * 0.014; return { p: ring(-0.12 - rnd() * 5, home.canal * 0.997)(k), x: [0, Math.cos(k * TAU), Math.sin(k * TAU)], s: [0.012, s, s] }; }));
  const lane = (y: number, z: number, away: number, w: number) => line(48, (k): P3 => { const x = mix(-13, 17, k), q = Math.max(0, x); return [x, C[0] + y * (1 + 0.012 * q * q * away) + 0.07 * Math.sin(x * 0.55 + w), C[1] + z * (1 + 0.012 * q * q * away) + 0.06 * Math.cos(x * 0.5 + w)]; });
  const tubes: [string, P3[], number, string, string][] = [["Capilar", lane(0.55, 0.75, 1, 0), 0.45, "#ee9a8c", "#cc2630"], ["Vênula", lane(-0.85, -0.3, 0.6, 2), 0.72, "#c08aa0", "#96203a"]];
  for (const [name, path, r, skin, blood] of tubes) {
    kit.add(name, tube(path, r, 20, { cap: 0 }), kit.matter(skin, { alpha: 0.44, soft: 1, both: true, gloss: 0.4 })).renderOrder = 3;
    kit.stream("Hemácia", redCell(0.37, 14, 7), kit.matter(blood, { soft: 0.5, gloss: 0.35 }), path, r < 0.5 ? 30 : 46, r < 0.5 ? 0.02 : -0.014, { spread: r - 0.4 });
  }
  const nerve = lane(0.5, -1.05, 1, 4);
  kit.joined("Nervo", [{ g: tube(nerve, 0.2, 8) }, ...[0, 1, 2, 3, 4, 5].map((i) => ({ g: tube(nerve.map(([x, y, z]): P3 => [x, y + Math.cos(i * 1.047 + x * 0.3) * 0.2, z + Math.sin(i * 1.047 + x * 0.3) * 0.2]), 0.11, 7) }))], kit.matter("#ecc865", { soft: 0.55, grain: 4, tone: 0.08 }));

  // As células e seus braços, que correm pelos canalículos para todos os lados e quase tocam os das vizinhas.
  const flesh = kit.matter("#d58aa0", { soft: 0.85, grain: 3, bump: 0.25, rough: 0.35, gloss: 0.4 }), core = kit.matter("#6a49a4", { grain: 6, tone: 0.3, bump: 0.3, soft: 0.6 });
  const place = (g: T.BufferGeometry, { at, a }: Room, x: number) => g.rotateX(a - Math.PI / 2).translate(x, ...at);
  const bodies: Part[] = [], cores: Part[] = [], arms: Cord[] = [], dry: Cord[] = [];
  let tag: P3 = [0, 0, 0];
  rooms.forEach((room, i) => {
    const { at: [y, z], r, a } = room, own = !i, dir = (t: number, n: number): P2 => [y - Math.sin(a) * t + Math.cos(a) * n, z + Math.cos(a) * t + Math.sin(a) * n];
    const body = place(blob([0.5, r[0] * 0.8, r[1] * 0.76], 0.12, i + 2, own ? 44 : 16, own ? 30 : 12), room, -0.26), heart = place(blob([0.3, r[0] * 0.4, r[1] * 0.44], 0.06, i, own ? 26 : 12, own ? 18 : 9), room, own ? -0.18 : 0);
    // A célula da chegada é translúcida: dá para ver o núcleo dentro dela.
    if (own) { kit.add("Osteócito", body, kit.matter("#d58aa0", { alpha: 0.72, soft: 0.95, grain: 3, bump: 0.25, rough: 0.32, gloss: 0.45 })).renderOrder = 2; kit.add("Núcleo da célula", heart, core); } else { bodies.push({ g: body, c: vary("#ffffff", 0.12, rnd) }); cores.push({ g: heart }); }
    const near = Math.hypot(y, z) < 9, n = own ? 54 : near ? 26 : 15, steps = own ? 28 : near ? 12 : 8, sides = own ? 6 : near ? 4 : 3;
    for (let k = 0; k < n; k++) {
      const b = ((k + rnd() * 0.6) / n) * TAU, s = Math.sin(b), t = Math.cos(b) * r[0], up = Math.sign(s || 1), long = own ? 0.95 + 1.1 * rnd() : 0.65 + 0.7 * rnd(), sway = (rnd() - 0.5) * 0.5, slip = Math.cos(b) * long * 0.6, tilt = 0.3 + 0.7 * Math.abs(s);
      const out = (q: number, w: number) => dir(t * 1.05 + slip * q + sway * w, s * r[1] + up * long * q * tilt);
      // Nenhum túnel passa por cima do ponto em que se entra.
      const clear = (w: P3[]) => w.map(([x, q, e]): P3 => { const l = Math.hypot(q, e), m = l < 0.45 ? 0.45 / (l || 1) : 1; return [x, q * m, e * m]; });
      // O braço sai da célula, cruza o espaço em volta dela e entra no túnel; o túnel segue adiante, até perto dos túneis da vizinha.
      const way = clear(curve([[-0.24, ...dir(t * 0.62, s * r[1] * 0.55)], [-0.07, ...dir(t * 0.96, s * r[1] * 0.96)], [0.008, ...dir(t * 1.05, s * r[1] * 1.05 + up * 0.03)], [0.006, ...out(0.45, -0.4)], [0.005, ...out(1, 1)], [0.004, ...out(1.5, 0.4)]], steps));
      const at = (q: number) => Math.round(q * steps), fat = own ? 0.046 : 0.036;
      arms.push({ path: way.slice(0, at(0.8) + 1), r: (q) => 0.011 + fat * (1 - q) ** 4, sides, c: white });
      dry.push({ path: way.slice(at(0.42)), r: (q) => 0.026 - 0.01 * q, sides: own ? 4 : 2, c: white });
      if (own && Math.abs(k - 0.31 * n) < 0.6) tag = way[at(0.66)];
      if (near && k % 2) {
        const f = way[at(0.58)], q = out(1.1, -2.2), fork = clear(curve([f, [0.005, mix(f[1], q[0], 0.5) + 0.03, mix(f[2], q[1], 0.5)], [0.004, ...q]], own ? 12 : 6));
        arms.push({ path: fork.slice(0, own ? 9 : 5), r: 0.011, sides: own ? 5 : 3, c: white });
        dry.push({ path: fork, r: 0.019, sides: own ? 4 : 2, c: white });
      }
    }
  });
  kit.joined("Osteócito", bodies, flesh);
  kit.joined("Núcleo da célula", cores, core);
  // Nos ósteons vizinhos, as células aparecem mais simples.
  const pits: Item[] = [], small: Item[] = [];
  for (const o of around) for (const { at, r, a } of o.rooms()) {
    const d = Math.hypot(...at);
    if (d > 27) continue;
    const x: P3 = [0, -Math.sin(a), Math.cos(a)];
    pits.push({ p: [0, ...at], x, spin: a - Math.PI / 2, s: [r[0], 0.03, r[1]] });
    small.push({ p: [0.02, ...at], x, spin: a - Math.PI / 2, s: [r[0] * 0.78, 0.2, r[1] * 0.72], c: vary("#ffffff", 0.14, rnd) });
    if (d < 21) for (let k = 0; k < 11; k++) {
      const b = ((k + rnd()) / 11) * TAU, s = Math.sin(b), t = Math.cos(b) * r[0], l = 0.6 + rnd() * 0.7, to = (q: number, e: number): P3 => [0.004, at[0] - Math.sin(a) * q + Math.cos(a) * e, at[1] + Math.cos(a) * q + Math.sin(a) * e];
      dry.push({ path: [to(t * 0.9, s * r[1] * 0.9), to(t * 1.05 + (rnd() - 0.5) * 0.3, s * (r[1] + l * 0.5)), to(t * 1.1 + Math.cos(b) * l * 0.6, s * (r[1] + l))], r: 0.02, sides: 2, c: white });
    }
  }
  kit.many("Osteócito", new T.SphereGeometry(1, 9, 6), flesh, small);
  kit.many("Canalículo", new T.SphereGeometry(1, 14, 6), kit.matter("#7d5a3f", { tone: 0.1 }), pits);
  kit.add("Braço do osteócito", onFace(arms), kit.matter("#d07f98", { soft: 0.8, gloss: 0.3 }));
  kit.add("Canalículo", onFace(dry).scale(0.45, 1, 1), kit.matter("#8b6748", { tone: 0.1 }));
  bowl(kit.root, 10, 21, 6);
  kit.mark("Osteócito", 0.24, cell.at[0] + 0.42, cell.at[1] - 0.3);
  kit.mark("Núcleo da célula", 0.1, ...cell.at);
  kit.mark("Matriz óssea", 0.01, 1.2, -2.1);
  kit.mark("Canalículo", ...tag);
  kit.mark("Canal central", 0, C[0] + home.canal * 0.86, C[1] - home.canal * 0.52);
  kit.mark("Capilar", ...tubes[0][1][27]);
  kit.mark("Nervo", ...nerve[25]);
  return kit;
}

/** Entre as células: fibrilas de colágeno com suas faixas de 67 nanômetros, em feixes compridos que atravessam a tela. Unidade: 100 nm. */
export function fibrilas(kind: Fibre = "tendao") {
  const kit = new Kit(61), rnd = kit.rnd, hard = kind === "osso" || kind === "dentina";
  if (kind === "cornea") return estroma(kit);
  kit.unit = 1e-7;
  kit.haze = hard ? 60 : 44;
  kit.back = hard ? "#33261a" : "#2a221b";
  const floor = deck(kit, hard ? boneTurn : undefined), R = hard ? 11.5 : 15, base = hard ? 0.46 : 0.62, soil = new T.Color(hard ? "#9c7a48" : "#a8977d");
  const mat = kit.matter(hard ? "#ecd6a2" : "#efe5d1", { bands: [0.67, 0.2, hard ? 0.28 : 0.42], grain: 6, tone: 0.05, bump: 0.12, rough: 0.42, soft: 0.5, gloss: 0.2 });
  /** Um feixe: onde passa, para onde pende, sua onda e quanto as fibrilas dão a volta nele. */
  type Rod = { y: number; tilt: number; bow: number; w: number; twist: number; drop: number; detail: 0 | 1 | 2 };
  type Strand = { a: number; r: number; lift: number; w: number };
  const at = (o: Rod, s: Strand, x: number, up = 0, side = 0): P3 => {
    const q = s.a + o.twist * x, e = R + s.lift + 0.1 * Math.cos(x * 0.19 + s.w * 2), g = Math.PI / 2 - q + side, out = s.r + up;
    return [x, o.y + o.tilt * x + o.bow * (Math.sin(x * 0.03 + o.w) - Math.sin(o.w)) + Math.sin(q) * e + 0.14 * (Math.sin(x * 0.23 + s.w) - Math.sin(s.w)) + Math.cos(g) * out, o.drop - R - base + 0.8 * (Math.cos(x * 0.026 + o.w * 2) - Math.cos(o.w * 2)) + Math.cos(q) * e + Math.sin(g) * out];
  };
  // No tendão convivem fibrilas grossas e finas; no osso elas são parecidas.
  const strands = (reach: number): Strand[] => {
    const list: Strand[] = [{ a: 0, r: base, lift: 0, w: 0 }];
    for (const s of [1, -1]) for (let a = 0, was = base; ;) {
      const r = hard ? 0.41 + rnd() * 0.09 : [0.3, 0.55, 0.66, 0.42][Math.floor(rnd() * 4)];
      a += (was + r + (hard ? 0.06 + rnd() * 0.12 : 0.05 + rnd() * 0.1)) / R; was = r;
      if (a > reach) break;
      list.push({ a: s * a, r, lift: (rnd() - 0.6) * 0.5 - Math.max(0, r - base) * 0.5, w: rnd() * 9 });
    }
    return list;
  };
  const span = hard ? [-135, 150] : [-150, 74], xs = [40, 24, 13].map((n) => eased(n, 0.5).map((u) => (u < 0 ? -u * span[0] : u * span[1])));
  const build = (rods: Rod[], tint: number, parent: T.Object3D) => {
    const out: Cord[] = [], fill: Cord[] = [], made = rods.map((o) => ({ o, list: strands([1.95, 1.75, 1.5][o.detail]) }));
    for (const { o, list } of made) {
      for (const s of list) out.push({ path: xs[o.detail].map((x) => at(o, s, x, -s.r)), r: s.r, sides: o === main && Math.abs(s.a) < 0.55 ? 11 : [7, 5, 4][o.detail], face: Math.PI / 2 - s.a, span: [4.2, 3.8, 3.4][o.detail], c: vary("#ffffff", 0.2, rnd).multiplyScalar(tint) });
      fill.push({ path: xs[1].map((x): P3 => { const p = at(o, { a: 0, r: 0, lift: -R, w: 0 }, x); return [p[0], p[1], p[2] - 0.1]; }), r: R - 0.35, sides: 18, span: 4, c: soil });
    }
    kit.add("Fibrila de colágeno", cords(out), mat, parent);
    kit.add("Fibrila de colágeno", cords(fill), kit.matter("#ffffff", { lines: ["x", 0.9, 0.35], grain: 1, soft: 0.3 }), parent);
    return made;
  };
  const rod = (y: number, detail: 0 | 1 | 2, more: Partial<Rod> = {}): Rod => ({ y, tilt: (rnd() - 0.5) * 0.05, bow: 0.8 + rnd() * 1.6, w: rnd() * 6, twist: (rnd() - 0.5) * 0.008, drop: -rnd() * 1.6, detail, ...more });
  const main = rod(0, 0, { tilt: 0, bow: 1.6, w: 0, twist: 0.0032, drop: 0 });
  // No osso sobram dois vãos: por eles se vê a camada de baixo, com os feixes virados, como no compensado.
  const rods = hard
    ? [main, rod(24.4, 0), rod(-24.2, 0), rod(73, 1), rod(97.5, 2), rod(-73.5, 1), rod(-98, 1), rod(-122, 2), rod(-146.5, 2), rod(-171, 2)]
    : [main, rod(31.4, 0), rod(-31.4, 0), rod(63, 1), rod(-63, 1), rod(94.5, 2), rod(-94.5, 2)];
  const made = build(rods, 1, floor);
  if (hard) {
    const under = new T.Group();
    under.rotation.z = 1.08;
    under.position.z = -21;
    floor.add(under);
    build([-96, -72, -48, -24, 0, 24, 48, 72, 96].map((y) => rod(y, Math.abs(y) < 60 ? 1 : 2)), 0.82, under);
    // Fibrilas soltas que passam de um feixe para o outro.
    kit.add("Fibrila de colágeno", cords(Array.from({ length: 34 }, (): Cord => {
      const s = rnd() < 0.5 ? 1 : -1, x0 = kit.between(-75, 75), l = kit.between(26, 46), w = rnd() * 6, from = kit.between(6, 9), to = kit.between(15.5, 18.5);
      return { path: line(16, (k) => { const q = smooth(k), y = mix(from, to, q); return [x0 + (k - 0.5) * l * 2, s * y, -1.6 - 5.2 * Math.exp(-(((y - 12.2) / 3.6) ** 2)) - 3.5 * (Math.abs(k * 2 - 1) ** 4) + 0.3 * Math.sin(k * 9 + w)]; }), r: 0.38, sides: 7, c: vary("#ffffff", 0.2, rnd) };
    })), mat, floor);
    // Cristais de cálcio e fosfato, em plaquinhas deitadas ao longo das fibrilas.
    const plates: Item[] = [], near = made.slice(0, 3), side = made.slice(3).filter((m) => m.o.detail === 1);
    const put = (o: Rod, s: Strand, x: number, turn: number, size: P3) => { const p = at(o, s, x, 0.02 + size[2] / 2, turn), g = Math.PI / 2 - s.a - o.twist * x + turn; plates.push({ p, x: [1, (rnd() - 0.5) * 0.5, (rnd() - 0.5) * 0.24], spin: g - Math.PI / 2, s: size, c: vary("#ffffff", 0.14, rnd) }); };
    while (plates.length < 5200) {
      const k = rnd(), m = k < 0.5 ? near[0] : k < 0.8 ? near[1 + Math.floor(rnd() * 2)] : side[Math.floor(rnd() * side.length)], s = m.list[Math.floor(rnd() * m.list.length)];
      // Mais mineral nos vãos entre as moléculas, que se repetem a cada 67 nanômetros.
      const x = Math.round(((rnd() + rnd() - 1) * (k < 0.5 ? 74 : 92)) / 0.67) * 0.67 + (rnd() - 0.5) * 0.4;
      put(m.o, s, x, (rnd() - 0.5) * 2, [0.32 + rnd() * 0.36, 0.16 + rnd() * 0.1, 0.035]);
    }
    const chip: P2[] = [[-0.5, -0.2], [-0.24, -0.5], [0.34, -0.5], [0.5, 0.12], [0.26, 0.5], [-0.36, 0.5]], top = chip.map(([x, y]): P3 => [x, y, 0.5]), low = chip.map(([x, y]): P3 => [x, y, -0.5]), faces: P3[] = [];
    // A face de baixo fica encostada na fibrila e não precisa ser desenhada.
    for (let i = 1; i < 5; i++) faces.push(top[0], top[i], top[i + 1]);
    for (let i = 0; i < 6; i++) { const j = (i + 1) % 6; faces.push(low[i], low[j], top[j], low[i], top[j], top[i]); }
    const flake = new T.BufferGeometry().setAttribute("position", new T.Float32BufferAttribute(faces.flat(), 3));
    flake.computeVertexNormals();
    kit.many("Cristal de hidroxiapatita", flake, kit.matter("#fff3d6", { soft: 0.6, gloss: 0.7, rough: 0.25, tone: 0 }), plates, floor);
    const best = plates.reduce((a, b) => { const f = (q: Item) => Math.hypot(q.p[0] + 6, q.p[1] - 3.4, q.p[2] * 2); return f(b) < f(a) ? b : a; });
    kit.pin("Cristal de hidroxiapatita", floor, ...best.p);
    bowl(floor, 60, 128, 36, 2);
  } else {
    // Fios finos de proteoglicano entre uma fibrila e outra.
    const ties: Part[] = [], list = [...made[0].list].sort((a, b) => a.a - b.a);
    for (let i = 0; i + 1 < list.length; i++) for (let k = 0; k < 13; k++) {
      const s = list[i], q = list[i + 1], x = Math.round(kit.between(-26, 22) / 0.67) * 0.67 - 0.2;
      if (Math.abs(s.a) > 1.1) continue;
      const a = at(main, s, x, 0, -0.85), b = at(main, q, x, 0, 0.85), h = 0.1 + Math.abs(b[1] - a[1]) * 0.35;
      ties.push({ g: tube(curve([a, [x + 0.05, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2 + h], b], 6), 0.026, 5, { cap: 0 }) });
    }
    kit.joined("Proteoglicano", ties, kit.matter("#6fb7c4", { soft: 0.7 }), floor);
    const p = at(main, list.find((s) => s.a > 0.05)!, -1.95, 0.1, 0.6);
    kit.pin("Proteoglicano", floor, ...p);
    bowl(floor, 60, 130, 16, 2);
  }
  kit.pin("Fibrila de colágeno", floor, ...at(main, made[0].list[0], hard ? 9 : -7, 0));
  kit.pin("Faixas do colágeno", floor, ...at(main, made[0].list[2], hard ? -13 : 5.5, 0));
  return kit;
}

/** O miolo da córnea: cordões finos e iguais, em folhas que se cruzam. Cada folha acaba num degrau ao longo dos próprios cordões, e nenhum aparece cortado. Unidade: 100 nm. */
function estroma(kit: Kit) {
  const rnd = kit.rnd, floor = deck(kit), r = 0.15, gap = 0.62, tall = 0.54;
  kit.unit = 1e-7;
  kit.haze = 26;
  kit.back = "#1d3137";
  const mat = kit.matter("#c8e0e4", { bands: [0.67, 0.2, 0.42], grain: 6, tone: 0.05, bump: 0.1, rough: 0.4, soft: 0.6, gloss: 0.25 });
  const swell = (x: number) => [0.42 * Math.sin(x * 0.09), 0.16 * (Math.cos(x * 0.11) - 1)];
  const leafOf = (y0: number, y1: number, z: number, rows: number, xs: number[], sides: number, tint: number): Cord[] => {
    const list: Cord[] = [];
    for (let k = 0; k < rows; k++) for (let j = Math.ceil(y0 / gap); j * gap < y1; j++) {
      const y = (j + (k % 2) * 0.5) * gap, w = y * 2.1 + k * 3, c = vary("#ffffff", 0.14, rnd).multiplyScalar(tint * (1 - 0.13 * k));
      list.push({ path: xs.map((x): P3 => { const [a, b] = swell(x); return [x, y + a + 0.03 * (Math.sin(x * 0.7 + w) - Math.sin(w)), z - r - k * tall + b]; }), r, sides, span: 4.4, c });
    }
    return list;
  };
  const fine = eased(44, 0.5).map((u) => (u < 0 ? u * 62 : u * 30)), rough = eased(18, 0.6).map((u) => (u < 0 ? u * 62 : u * 34)), cross = eased(20, 0.6).map((u) => u * 58);
  const under = new T.Group();
  under.rotation.z = Math.PI / 2;
  floor.add(under);
  kit.add("Fibrila de colágeno", cords([...leafOf(-7.3, 3.2, 0, 6, fine, 7, 1), ...leafOf(17, 48, 0, 4, rough, 4, 1), ...leafOf(-50, -21, 0, 4, rough, 4, 1)]), mat, floor);
  kit.add("Fibrila de colágeno", cords(leafOf(-34, 64, -6 * tall - 0.25, 3, cross, 5, 0.93)), mat, under);
  const bed = kit.matter("#6f979e", { lines: ["y", 0.6, 0.4], grain: 2, soft: 0.4 });
  kit.add("Fibrila de colágeno", surface(30, 30, (u, v) => { const x = mix(-64, 34, u), y = mix(-60, 60, v); return [x, y, -6 * tall - 0.25 - 3 * tall]; }), bed, floor);
  // Fios finos de proteoglicano mantêm todos os cordões à mesma distância.
  const ties: Part[] = [];
  for (let j = -11; j < 5; j++) for (let k = 0; k < 26; k++) {
    const x = Math.round(kit.between(-13, 11) / 0.67) * 0.67 - 0.2, [a, b] = swell(x), y = j * gap + a, z = b - r;
    ties.push({ g: tube([[x, y + r * 0.8, z], [x + 0.05, y + gap / 2, z + 0.07], [x, y + gap - r * 0.8, z]], 0.02, 5, { cap: 0 }) });
  }
  kit.joined("Proteoglicano", ties, kit.matter("#6fb7c4", { soft: 0.7 }), floor);
  bowl(floor, 26, 56, 8, 2);
  kit.pin("Proteoglicano", floor, ties.length ? -1.54 : 0, gap * 1.5 + swell(-1.54)[0], -0.05);
  kit.pin("Fibrila de colágeno", floor, -5, swell(-5)[0], 0);
  kit.pin("Faixas do colágeno", floor, 3.5, -gap * 3 + swell(3.5)[0], 0);
  return kit;
}

/** Molécula: triplas hélices lado a lado, desencontradas, na superfície de uma fibrila. Unidade: 1 nm. */
export function tropocolageno(kind: Fibre = "tendao") {
  const kit = new Kit(67), rnd = kit.rnd, hard = kind === "osso" || kind === "dentina", eye = kind === "cornea";
  // O tamanho da fibrila e a distância até a vizinha são os mesmos da cena de fora.
  const R = hard ? 46 : eye ? 15 : 62, pitch = hard ? 97 : eye ? 62 : 131, floor = deck(kit, hard ? boneTurn : undefined), top = hard ? -1.4 : 0.15;
  kit.unit = 1e-9;
  kit.haze = hard ? 70 : 60;
  kit.back = hard ? "#33261a" : eye ? "#4d7178" : "#2a221b";
  const bulk = new T.Color(hard ? "#dfbe88" : eye ? "#b9d6dc" : "#e2cda9"), soil = bulk.clone().multiplyScalar(0.5), tint = ["#efbd72", "#e88a74", "#86c3d6"].map((c) => new T.Color(c));
  const from = -175, to = 170, thin = 0.78, step = 1.72, rope: Cord[] = [], plain: Cord[] = [], holes: P3[] = [];
  /** Cada molécula começa 67 nm depois da vizinha; entre uma e a próxima da fila sobra um vão de uns 40 nm. */
  const gapOf = (i: number, k: number) => ((((2 * i + 3 * k + 2) % 5) + 5) % 5) * 67 - 128;
  const bits = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => mix(a, b, i / n));
  for (let j = -4; j <= 4; j++) {
    const own = !j, cy = j * pitch, cz = top - R - (own ? 0 : 1 + 2.5 * ((j * 7) % 3 + 1)), layersN = own ? 3 : 1, wide = own ? 1 : Math.abs(j) === 1 ? 1 : 2;
    for (let k = 0; k < layersN; k++) {
      const q = R - thin * wide - k * 1.5, n = Math.floor((q * TAU) / (step * wide)), reach = k ? 1.1 : 1.75;
      for (let i = -Math.floor(n / 2); i <= n / 2; i++) {
        const a = ((i + (k % 2) * 0.5) / n) * TAU;
        if (Math.abs(a) > reach) continue;
        const y = cy + Math.sin(a) * q, z = cz + Math.cos(a) * q, g = gapOf(i, k), show = own && k < 2 && Math.abs(y) < 9.5, w = rnd() * 6;
        // As moléculas de baixo só aparecem pelos vãos: basta desenhar perto deles.
        const pieces: [number, number][] = own ? (k < 2 ? [[from, g - 20], [g + 20, to]] : [[from, to]]) : [[from, to]];
        if (show && !k && Math.abs(g) < 90) holes.push([g, y, z + thin]);
        for (const [x0, x1] of pieces) {
          if (show && k === 0) for (let s = 0; s < 3; s++) {
            const xs: number[] = [];
            for (let x = x0; x < x1; x += Math.abs(x) < 62 ? 1.25 : 2.1) xs.push(x);
            xs.push(x1);
            const c = tint[s].clone().lerp(bulk, 0.75 * smooth((Math.abs(y) - 4.5) / 5));
            rope.push({ path: xs.map((x): P3 => { const t = (s / 3) * TAU + i + (x / 8.6) * TAU; return [x, y + Math.cos(t) * 0.42, z + Math.sin(t) * 0.42]; }), r: 0.36, sides: 5, c: c.multiplyScalar(0.94 + 0.12 * rnd()), cap: true });
          }
          else plain.push({ path: bits(x0, x1, own ? (k ? 5 : 12) : Math.abs(j) === 1 ? 10 : 7).map((x): P3 => [x, y + 0.1 * Math.sin(x * 0.12 + w), z]), r: thin * wide * (own ? 1 : 1.04), sides: own && !k ? 6 : 4, face: Math.PI / 2 - a, span: 3.9, c: bulk.clone().multiplyScalar((0.9 + 0.2 * rnd()) * (1 - 0.16 * k)), cap: own && !k });
        }
      }
    }
    plain.push({ path: bits(from, to, 12).map((x): P3 => [x, cy, cz]), r: R - layersN * 1.5 - 0.9, sides: 22, span: 4.2, c: soil });
  }
  if (eye) {
    // Na córnea os cordões guardam distância: pelos vãos se veem as fileiras de baixo e os fios que os mantêm afastados.
    for (let k = 1; k <= 4; k++) for (let j = -6; j <= 6; j++) plain.push({ path: bits(from, to, 8).map((x): P3 => [x, (j + (k % 2) * 0.5) * pitch, top - R - k * 50]), r: R, sides: 12, span: 3.8, c: bulk.clone().multiplyScalar(0.95 - 0.13 * k) });
    const ties: Cord[] = [];
    for (let j = -4; j < 4; j++) for (let k = 0; k < 6; k++) for (const down of [0, 1]) {
      const x = Math.round((-150 + k * 52 + rnd() * 30) / 67) * 67 + (rnd() - 0.5) * 16, w = rnd() * 6, a: P2 = [j * pitch + R * 0.8, top - R * 1.5], b: P2 = down ? [(j + 0.5) * pitch, top - R - 50 + R] : [(j + 1) * pitch - R * 0.8, top - R * 1.5];
      ties.push({ path: line(12, (q) => [x + 2.4 * Math.sin(q * 5 + w), mix(a[0], b[0], q), mix(a[1], b[1], q) + 2 * Math.sin(q * 6 + w)]), r: 0.7, sides: 5, c: vary("#ffffff", 0.2, rnd) });
    }
    kit.add("Proteoglicano", cords(ties), kit.matter("#6fb7c4", { soft: 0.7 }), floor);
  }
  kit.add("Tripla hélice de colágeno", cords(rope), kit.matter("#ffffff", { soft: 0.55, grain: 2.4, tone: 0.1, bump: 0.25, rough: 0.4 }), floor);
  kit.add("Tripla hélice de colágeno", cords(plain), kit.matter("#ffffff", { soft: 0.5, grain: 1.2, tone: 0.1, bands: [2.87, 0, 0.2], rough: 0.45 }), floor);
  if (hard) {
    // Plaquinhas de cristal, deitadas ao longo das moléculas: na superfície, nos vãos e entre uma fibrila e outra.
    const shape = new T.Shape([[-0.5, -0.26], [-0.36, -0.5], [0.28, -0.48], [0.5, -0.24], [0.46, 0.3], [0.27, 0.5], [-0.3, 0.46], [-0.48, 0.18]].map(([x, y]) => new T.Vector2(x, y))), flake = new T.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5);
    const plates: Item[] = [{ p: [-19, 4, -1.45], s: [46, 21, 2.8] }];
    const lay = (x: number, a: number, j: number, size: P3, lift = 0) => { const q = R + size[2] * 0.12 + lift; plates.push({ p: [x, j * pitch + Math.sin(a) * q, top - R - (j ? 1 + 2.5 * ((j * 7) % 3 + 1) : 0) + Math.cos(a) * q], x: [1, (rnd() - 0.5) * 0.22, 0], spin: -a + (rnd() - 0.5) * 0.14, s: size, c: vary("#ffffff", 0.1, rnd) }); };
    for (let i = 0; i < 150; i++) {
      const j = i < 46 ? 0 : [1, -1, 1, -1, 2, -2, 3, -3][i % 8], x = Math.round(kit.between(-2.4, 2.4)) * 67 + 6 + (rnd() - 0.5) * 44, a = (rnd() - 0.5) * 2.9, y = Math.sin(a) * R, size: P3 = [30 + rnd() * 28, 15 + rnd() * 10, 2 + rnd()];
      // A trilha de moléculas do meio fica livre, para se ver inteira.
      if (!j && Math.abs(x) < 95 && Math.abs(y - 1) < 12 + size[1] / 2) continue;
      if (plates.some((p) => Math.hypot((p.p[0] - x) / 1.7, p.p[1] - j * pitch - y) < 17)) continue;
      for (let k = 0, n = 1 + Math.floor(rnd() * 2.4); k < n; k++) lay(x + (rnd() - 0.5) * 9 * k, a + k * 0.02, j, size, k * 3.3);
    }
    kit.many("Cristal de hidroxiapatita", flake, kit.matter("#fff3d6", { soft: 0.6, gloss: 0.7, rough: 0.2, grain: 0.25, tone: 0.04, bump: 0.05, pebble: [0.72, 0.3, 0.12] }), plates, floor);
    kit.pin("Cristal de hidroxiapatita", floor, -20, 5, 0);
    kit.pin("Tripla hélice de colágeno", floor, 21, -1.6, top);
  } else {
    const near = holes.reduce((a, b) => (Math.hypot(b[0] - 24, b[1] * 2) < Math.hypot(a[0] - 24, a[1] * 2) ? b : a));
    kit.pin("Vão entre moléculas", floor, near[0], near[1], near[2] - thin);
    kit.pin("Tripla hélice de colágeno", floor, -14, 0, top);
  }
  bowl(floor, hard ? 105 : 120, hard ? 200 : 230, 52, 2);
  return kit;
}

export type Gristle = "hialina" | "elastica" | "fibrosa";

/** Câmaras da cartilagem em volta da chegada, em 10 µm: as mesmas no tecido e na célula. Vêm aos pares, filhas da mesma célula; a chegada fica na matriz entre as duas primeiras. */
function pairs() {
  const rnd = random(733), list: { at: P2; r: P2 }[] = [{ at: [2.2, 1.15], r: [1.3, 1.16] }, { at: [-1.5, -0.15], r: [1.2, 1.1] }];
  for (const [y, z] of honeycomb(26, 26, 6.2, 0.45, rnd)) if (Math.hypot(y - 0.2, z - 0.6) > 5) { const a = rnd() * 6; list.push({ at: [y + Math.cos(a) * 1.25, z + Math.sin(a) * 1.25], r: [1.1, 1.0] }, { at: [y - Math.cos(a) * 1.25, z - Math.sin(a) * 1.25], r: [1.0, 1.12] }); }
  return list;
}

/** Tecido: cartilagem, lisa e sem vasos, com as células presas na matriz. Unidade: 1 mm. */
export function cartilagem(kind: Gristle = "hialina") {
  const kit = new Kit(71), rnd = kit.rnd, disc = kind === "fibrosa", ear = kind === "elastica";
  kit.unit = 1e-3;
  kit.haze = 9;
  kit.back = disc ? "#2f2a20" : ear ? "#2f2a1a" : "#1c2f38";
  const top = 0.5, low = -12, W = 8, tint = disc ? "#d6d3c2" : ear ? "#d8cfa6" : "#c3d8df", wave = (y: number, x: number) => 0.06 * Math.sin(y * 0.7 + 1) + 0.03 * Math.sin(y * 1.9 + x);
  const block = (x0: number, x1: number, parent: T.Object3D, clear: number) => {
    const m = kit.add("Matriz da cartilagem", slab((u, v, w) => { const x = mix(x0, x1, u), y = mix(-W, W, v); return [x, y, mix(low, top + wave(y, x), w)]; }, 8, 40, 18), kit.matter(tint, { alpha: clear, grain: 1.6, tone: 0.05, bump: 0.03, rough: 0.2, soft: 0.8, gloss: 0.8, ...(disc && { lines: ["x", 0.05, 0.3] as ["x", number, number] }) }), parent);
    m.renderOrder = 4;
    return m;
  };
  // Vidro leitoso: dá para ver as células de dentro perto do corte.
  block(-12, -0.0, kit.root, disc ? 0.62 : 0.5);
  kit.add("Matriz da cartilagem", slab((u, v, w) => [mix(-12, -0.75, u), mix(-W, W, v), mix(low, top - 0.1, w)], 1, 30, 18), kit.matter(disc ? "#c9c3ac" : ear ? "#cbbd86" : "#a9c9d4", { grain: 2.2, tone: 0.1, bump: 0.05, soft: 0.5, pebble: [0.11, 0.12, 0.2] }));
  // Perto da superfície as células são achatadas; no fundo, redondas e em grupinhos da mesma mãe.
  const nests: Item[] = [], cells: Item[] = [], cores: Item[] = [], far: Item[] = [], own = pairs().filter(({ at }) => Math.hypot(...at) < 27), near = own[0].at.map((v) => v * 0.01) as P2;
  const put = (p: P3, s: P3) => {
    if (Math.hypot(p[1], p[2]) > 0.8 || p[0] < -0.02) { far.push({ p, s: [s[0] * 1.2, s[1] * 1.2, s[2] * 1.2], c: vary("#ffffff", 0.3, rnd) }); return; }
    nests.push({ p, s: [s[0] * 1.4, s[1] * 1.4, s[2] * 1.4] });
    cells.push({ p, s, c: vary("#ffffff", 0.2, rnd) });
    cores.push({ p: [p[0] + 0.002, p[1], p[2]], s: [s[0] * 0.5, s[1] * 0.45, s[2] * 0.48] });
  };
  const nest = (y: number, z: number, x: number) => {
    const deep = smooth((top - z) / 0.9), n = disc ? 1 + Math.floor(rnd() * 3) : deep < 0.25 ? 1 : 1 + Math.floor(rnd() * 3.4), a0 = disc ? 0 : rnd() * 6;
    for (let i = 0; i < n; i++) {
      const r = disc ? 0.016 * (i - (n - 1) / 2) * 2 : n === 1 ? 0 : 0.0135, a = a0 + (i / n) * TAU;
      put([x + (disc ? r : (rnd() - 0.5) * 0.01), y + (disc ? 0 : Math.cos(a) * r), z + (disc ? 0 : Math.sin(a) * r)], [0.0115, mix(0.017, 0.0118, deep), mix(0.0045, 0.0112, deep)]);
    }
  };
  // As câmaras da cena seguinte, no lugar e no tamanho certos.
  for (const { at, r } of own) put([-0.003, at[0] * 0.01, at[1] * 0.01], [0.0095, r[0] * 0.0088, r[1] * 0.0088]);
  for (const [y, z] of honeycomb(5.4, 3.2, 0.125, 0.75, rnd)) for (let l = 0; l < 4; l++) {
    const zz = z - 2.75 + top, d = Math.hypot(y, zz);
    if (d < (l ? 0.1 : 0.3) || (l > 1 && d > 0.6) || (l > 0 && d > 1.3) || (d > 1.6 && rnd() < (d - 1.6) / 2.4) || zz > top - 0.045 + wave(y, 0)) continue;
    nest(y, zz, l ? 0.04 - l * 0.09 - rnd() * 0.05 : -0.002);
  }
  kit.many("Lacuna", new T.SphereGeometry(1, 9, 6), kit.matter(ear ? "#a5832f" : disc ? "#8d8468" : "#4f86a3", { alpha: 0.5, soft: 0.9, tone: 0.05 }), nests).renderOrder = 2;
  kit.many("Condrócito", new T.SphereGeometry(1, 9, 6), kit.matter("#dd8fa8", { soft: 0.6, grain: 60 }), cells);
  kit.many("Condrócito", new T.SphereGeometry(1, 6, 4), kit.matter("#c47f9c", { soft: 0.6, tone: 0 }), far);
  kit.many("Núcleo da célula", new T.SphereGeometry(1, 6, 4), kit.matter("#6d4aa6", { soft: 0.6 }), cores);
  if (kind !== "hialina") {
    // Fibras: elásticas (ramificadas) na orelha; feixes grossos de colágeno nos discos e meniscos.
    const wires: Part[] = [];
    for (let i = 0; i < 640; i++) {
      const y = kit.between(-4, 4), z = kit.between(-4.4, top - 0.05), x = rnd() < 0.45 ? (disc ? -0.012 : -0.001) : -0.02 - rnd() * 0.5, l = disc ? 1.4 : 0.35, a = disc ? 0 : rnd() * 6.28;
      wires.push({ g: tube(curve([[x - (disc ? l : 0.05), y, z], [x - (disc ? l * 0.6 : 0.02), y + Math.cos(a) * l * 0.3 + 0.03, z + Math.sin(a) * l * 0.3], [x + (disc ? 0 : 0.01), y + Math.cos(a + 0.5) * l * (disc ? 0.03 : 0.8), z + Math.sin(a + 0.5) * l * (disc ? 0.03 : 0.8)]], 6), disc ? 0.012 + rnd() * 0.02 : 0.003 + rnd() * 0.003, 5, { cap: 0 }), c: vary("#ffffff", 0.3, rnd) });
    }
    kit.joined(disc ? "Feixe de colágeno" : "Fibra elástica", wires, kit.matter(disc ? "#efe6d2" : "#c79a35", { soft: 0.6, grain: 9 }));
    kit.mark(disc ? "Feixe de colágeno" : "Fibra elástica", -0.02, 0.5, -0.4);
  }
  // Pericôndrio: a capa que traz os vasos, já que dentro da cartilagem não há nenhum.
  const lid = new T.Group();
  kit.root.add(lid);
  const cap = (x0: number, x1: number, parent: T.Object3D) => kit.add("Pericôndrio", slab((u, v, w) => { const x = mix(x0, x1, u), y = mix(-W, W, v), z = top + wave(y, x); return [x, y, mix(z + 0.004, z + 0.13, w)]; }, 8, 60, 1), kit.matter("#d9a08f", { grain: 6, tone: 0.16, bump: 0.25, rough: 0.4, soft: 0.6, gloss: 0.3, lines: ["x", 0.03, 0.25] }), parent);
  const web = (x0: number, x1: number, parent: T.Object3D) => { for (const [c, o] of [["#cf3f38", 0], ["#5f3263", 0.1]] as [string, number][]) kit.joined("Vaso do pericôndrio", Array.from({ length: 6 }, (_, i) => ({ g: tube(Array.from({ length: 36 }, (_, k): P3 => { const x = mix(x0, x1, k / 35), y = -6 + i * 2.3 + o + 0.35 * Math.sin(x * 0.9 + i * 1.7); return [x, y, top + wave(y, x) + 0.14]; }), 0.018, 6) })), kit.matter(c, { gloss: 0.5, soft: 0.4 }), parent); };
  if (!disc) { cap(-12, -0.02, kit.root); web(-12, 0.02, kit.root); cap(0, 11, lid); web(0, 11, lid); }
  block(0.001, 11, lid, 0.96);
  bowl(kit.root, 1.6, 5.6, 1.1);
  retreat(kit, lid);
  kit.mark("Condrócito", 0.013, near[0] - 0.004, near[1]);
  kit.mark("Matriz da cartilagem", 0.01, -0.35, -0.3);
  if (!disc) kit.mark("Pericôndrio", -0.02, 0.4, top + 0.1);
  return kit;
}

/** Célula: dois condrócitos vizinhos, filhos da mesma célula, na matriz que segue para todos os lados. Unidade: 10 µm. */
export function condrocito(kind: Gristle = "hialina") {
  const kit = new Kit(73), rnd = kit.rnd, ear = kind === "elastica", disc = kind === "fibrosa", rooms = pairs();
  kit.unit = 1e-5;
  kit.haze = 19;
  kit.back = disc ? "#3a3226" : ear ? "#38301c" : "#1c3440";
  const size = 27, n = 210, near = (y: number, z: number) => rooms.reduce((m, { at, r }) => Math.min(m, Math.hypot((y - at[0]) / r[0], (z - at[1]) / r[1])), 9);
  const dist: number[] = [], g = surface(n, n, (u, v) => {
    // Malha mais fina perto do centro.
    const f = (k: number) => { const q = k * 2 - 1; return size * (0.27 * q + 0.73 * q ** 3); }, y = f(v), z = f(u), d = near(y, z), k = 1 - d * d;
    dist.push(d);
    return [-(k > 0 ? Math.min(1, k * 2.2) ** 0.8 : 0) * 0.95 + 0.02 * Math.sin(y * 1.7) * Math.cos(z * 1.4), y, z];
  }), pos = g.attributes.position, tint = new Float32Array(pos.count * 3), c = new T.Color(), plain = new T.Color(disc ? "#efe4cb" : ear ? "#e6dba8" : "#cfe5ec"), rich = new T.Color(disc ? "#c3b68e" : ear ? "#c9ac55" : "#7fb0cc"), dark = new T.Color(disc ? "#7d7460" : "#4c7f9d");
  for (let i = 0; i < pos.count; i++) {
    const d = dist[i];
    // Em volta da célula a matriz é mais rica em proteoglicano: por isso cora mais forte.
    c.copy(plain).lerp(rich, 1 - smooth((d - 1) / 1.1)).lerp(dark, d < 1 ? 0.45 : 0);
    tint.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute("color", new T.BufferAttribute(tint, 3));
  kit.add("Matriz da cartilagem", g, kit.matter("#ffffff", { grain: 14, tone: 0.03, bump: 0.05, rough: 0.3, soft: 0.7, gloss: 0.35, both: true, ...(disc && { lines: ["y", 0.14, 0.3] as ["y", number, number] }) }));
  if (disc) {
    // No anel do disco quase tudo é colágeno: os feixes correm lado a lado e contornam as células.
    const list: Cord[] = [], ys = eased(46, 0.45).map((u) => u * 27);
    for (let z = -26; z < 20; z += kit.between(0.16, 0.42)) {
      const w = rnd() * 6, x = kit.between(-0.02, 0.06);
      list.push({ path: ys.map((y): P3 => { let q = z + 0.12 * Math.sin(y * 0.6 + w) + 0.05 * Math.sin(y * 1.7 + w * 2); for (const { at, r } of rooms) { const k = 1 - ((y - at[0]) / (r[0] * 1.7)) ** 2, e = q - at[1], wide = k > 0 ? r[1] * 1.32 * Math.sqrt(k) : 0; if (Math.abs(e) < wide) q = at[1] + (e < 0 ? -1 : 1) * (wide * 0.72 + Math.abs(e) * 0.28); } return [x, y, q]; }), r: kit.between(0.05, 0.12), sides: 5, face: Math.PI, span: 3.6, c: vary("#ffffff", 0.16, rnd) });
    }
    kit.add("Feixe de colágeno", cords(list), kit.matter("#f3e8d2", { soft: 0.6, grain: 5, tone: 0.08, gloss: 0.2, lines: ["y", 0.05, 0.2] }));
  } else {
    // Fios finos de colágeno aparecendo na superfície do corte.
    kit.joined("Colágeno da cartilagem", Array.from({ length: 460 }, () => { const q = 15 * rnd() ** 0.7, b = rnd() * TAU, y = Math.cos(b) * q, z = Math.sin(b) * q, a = rnd() * TAU, l = 0.35 + rnd() * 0.5; return { g: tube(curve([[0.01, y, z], [0.022, y + Math.cos(a) * l, z + Math.sin(a) * l], [0.012, y + Math.cos(a + 0.6) * l * 2, z + Math.sin(a + 0.6) * l * 2]], 6), 0.011, 4, { cap: 0 }), y, z }; }).filter(({ y, z }) => near(y, z) > 1.5), kit.matter(ear ? "#fff3cf" : "#f1fbff", { soft: 0.7, tone: 0 }));
  }
  const flesh = { alpha: 0.72, soft: 1, grain: 2.4, bump: 0.3, rough: 0.32, gloss: 0.45 }, core = kit.matter("#6a49a4", { grain: 5, tone: 0.3, bump: 0.35, soft: 0.6 }), rough: Part[] = [], drops: Item[] = [], bodies: Part[] = [], cores: Part[] = [];
  rooms.forEach(({ at: [y, z], r }, i) => {
    const own = i < 2, coat = blob([0.82, r[0] * 0.9, r[1] * 0.9], 0.1, i + 1, own ? 44 : 14, own ? 30 : 10).translate(-0.32, y, z), nucleus = blob([0.42, 0.46, 0.44], 0.06, i, own ? 28 : 10, own ? 20 : 7).translate(own ? -0.22 : 0.16, y + 0.18, z + 0.1);
    if (!own) { bodies.push({ g: coat, c: vary("#ffffff", 0.12, rnd) }); cores.push({ g: nucleus }); return; }
    kit.add("Condrócito", coat, kit.matter("#e6a9bd", flesh)).renderOrder = 3;
    kit.add("Núcleo da célula", nucleus, core);
    // Retículo rugoso e gotas de matriz prontas para sair.
    for (let k = 0; k < 9; k++) rough.push({ g: tube(Array.from({ length: 24 }, (_, j): P3 => { const a = 1.6 + k * 0.1 + (j / 23) * 3.4, q = 0.56 + 0.05 * k + 0.03 * Math.sin(j * 1.3 + k); return [0.02 - k * 0.03, y + 0.18 + Math.cos(a) * q * 0.9, z + 0.1 + Math.sin(a) * q * 0.82]; }), 0.018, 5) });
    for (let k = 0; k < 40; k++) { const a = rnd() * TAU, q = 0.4 + rnd() * 0.5; drops.push({ p: [0.12 - rnd() * 0.5, y + Math.cos(a) * q * r[0], z + Math.sin(a) * q * r[1]], s: 0.03 + rnd() * 0.05 }); }
  });
  kit.joined("Condrócito", bodies, kit.matter("#dba0b4", { ...flesh, alpha: 1, soft: 0.8 }));
  kit.joined("Núcleo da célula", cores, core);
  kit.joined("Retículo rugoso", rough, kit.matter("#8f7fd0", { soft: 0.6 }));
  kit.many("Gota de matriz", new T.SphereGeometry(1, 10, 8), kit.matter("#6fc3d8", { soft: 0.9, gloss: 0.5 }), drops);
  if (ear) {
    // Fibras elásticas: uma rede de fios que contorna as câmaras e se ramifica.
    const net: Cord[] = [];
    for (const [y0, z0] of honeycomb(25, 25, 2.1, 0.8, rnd)) {
      if (near(y0, z0) < 1.3 || Math.hypot(y0, z0) < 0.9) continue;
      const a = rnd() * TAU, l = kit.between(3, 6.5), w = rnd() * 6, thick = 0.045 + rnd() * 0.06;
      const run = (a: number, l: number, n: number, from: P2): P3[] => line(n, (k) => { const q = k * l, m = 0.35 * Math.sin(q * 1.1 + w) * k; return [0.02 + 0.03 * Math.sin(q + w), from[0] + Math.cos(a) * q - Math.sin(a) * m, from[1] + Math.sin(a) * q + Math.cos(a) * m]; });
      const stem = run(a, l, 14, [y0, z0]), fork = stem[6], twig = run(a + (rnd() < 0.5 ? 0.6 : -0.6), l * 0.7, 10, [fork[1], fork[2]]), ok = (p: P3) => near(p[1], p[2]) > 1.08 && Math.hypot(p[1], p[2]) > 0.45;
      for (const way of [stem, twig]) { const stop = way.findIndex((p) => !ok(p)), path = stop < 0 ? way : way.slice(0, stop); if (path.length > 4) net.push({ path, r: (k) => thick * (way === twig ? 0.7 : 1) * (1 - 0.75 * smooth((k - 0.5) * 2)), sides: 5, c: vary("#ffffff", 0.2, rnd) }); }
    }
    kit.add("Fibra elástica", onFace(net), kit.matter("#c1901f", { soft: 0.7 }));
  }
  bowl(kit.root, 9, 19, 6);
  kit.mark("Condrócito", 0.3, rooms[0].at[0] + 0.5, rooms[0].at[1] - 0.6);
  kit.mark("Núcleo da célula", 0.2, rooms[1].at[0] + 0.18, rooms[1].at[1] + 0.1);
  kit.mark("Lacuna", 0, rooms[1].at[0] - 1.05, rooms[1].at[1] - 0.45);
  kit.mark("Matriz da cartilagem", 0.02, 0.4, 2.4);
  if (disc) kit.mark("Feixe de colágeno", 0.08, 0.6, -1.9); else kit.mark("Colágeno da cartilagem", 0.02, 0.5, -0.4);
  kit.mark("Retículo rugoso", 0.05, rooms[1].at[0] - 0.55, rooms[1].at[1] + 0.05);
  return kit;
}

/** Muitas cerdas numa malha só. Cada uma é um cone de três lados; com `bends` > 1 ela é curva. */
type Bristle = { from: P3; dir: P3; l: number; r: number; bend: P3; c: T.Color };
function bristles(list: Bristle[], bends = 1) {
  const per = bends * 3 + 1, pos = new Float32Array(list.length * per * 3), nor = pos.slice(), col = pos.slice(), index = new Uint32Array(list.length * (bends * 6 - 3) * 3), d = new T.Vector3(), u = new T.Vector3(), w = new T.Vector3(), n = new T.Vector3();
  let v = 0, f = 0;
  const put = (p: P3, k: number, { l, r, bend, c }: Bristle, angle?: number) => {
    const thin = angle === undefined ? 0 : r * (1 - 0.45 * k);
    if (angle === undefined) n.copy(d); else n.copy(u).multiplyScalar(Math.cos(angle)).addScaledVector(w, Math.sin(angle));
    pos.set([p[0] + d.x * l * k + bend[0] * k * k + n.x * thin, p[1] + d.y * l * k + bend[1] * k * k + n.y * thin, p[2] + d.z * l * k + bend[2] * k * k + n.z * thin], v * 3);
    nor.set([n.x, n.y, n.z], v * 3); col.set([c.r, c.g, c.b], v * 3); v++;
  };
  for (const b of list) {
    const first = v;
    d.set(...b.dir).normalize(); u.set(0.31, 0.22, 0.93).cross(d).normalize(); w.crossVectors(d, u);
    for (let i = 0; i < bends; i++) for (let k = 0; k < 3; k++) put(b.from, i / bends, b, (k / 3) * TAU);
    put(b.from, 1, b);
    for (let i = 0; i < bends; i++) for (let k = 0; k < 3; k++) {
      const p = first + i * 3 + k, q = first + i * 3 + ((k + 1) % 3);
      if (i === bends - 1) { index.set([p, q, v - 1], f); f += 3; } else { index.set([p, q, q + 3, p, q + 3, p + 3], f); f += 6; }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(pos, 3)); g.setAttribute("normal", new T.BufferAttribute(nor, 3)); g.setAttribute("color", new T.BufferAttribute(col, 3));
  g.setIndex(new T.BufferAttribute(index, 1));
  return g;
}
/** Cerdas de uma escova: saem do fio central para todos os lados, a cada `step`. */
function around(core: P3[], bristle: number, step: number, r: number, rnd: () => number, out: Bristle[]) {
  let gone = 0;
  for (let i = 0; i + 1 < core.length; i++) {
    const a = core[i], b = core[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), d: P3 = [(b[0] - a[0]) / l, (b[1] - a[1]) / l, (b[2] - a[2]) / l], h = Math.hypot(d[0], d[1]) || 1, u: P3 = [-d[1] / h, d[0] / h, 0], w: P3 = [-d[2] * u[1], d[2] * u[0], d[0] * u[1] - d[1] * u[0]];
    for (; gone < l; gone += step) {
      const t = rnd() * TAU, c = Math.cos(t), s = Math.sin(t), lean = (rnd() - 0.5) * 0.5, len = bristle * (0.75 + rnd() * 0.4), k = gone / l, side = (rnd() - 0.5) * 0.5 * len;
      out.push({ from: [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)], dir: [u[0] * c + w[0] * s + d[0] * lean, u[1] * c + w[1] * s + d[1] * lean, u[2] * c + w[2] * s + d[2] * lean], l: len, r, bend: [d[0] * side - u[0] * s * side * 0.6, d[1] * side - u[1] * s * side * 0.6, d[2] * side], c: vary("#ffffff", 0.3, rnd) });
    }
    gone -= l;
  }
}
/** Miolo da escova da chegada, em nanômetros: o mesmo desenho nas duas escalas. */
const stalk = (y: number): P3 => [-9 + 4 * Math.sin(y * 0.03), y, -10 + 5 * Math.sin(y * 0.021 + 1)];

/** Entre as células: rede de colágeno fino e escovas que seguram água. Unidade: 100 nm. */
export function matriz() {
  const kit = new Kit(79), rnd = kit.rnd, wide = 84;
  kit.unit = 1e-7;
  kit.haze = 62;
  kit.back = "#2b5361";
  kit.add("Matriz da cartilagem", surface(40, 40, (u, v) => { const y = mix(-wide, wide, v), z = mix(-wide, wide, u); return [-11 + Math.sin(y * 0.16) * Math.cos(z * 0.13), y, z]; }), kit.matter("#4b7f90", { both: true, grain: 0.22, tone: 0.2, bump: 0.1, soft: 0.6 }));
  // Fibrilas de colágeno em todas as direções; as de perto da chegada passam por trás das escovas.
  const net: Cord[] = [];
  for (let i = 0; i < 520; i++) {
    const a = rnd() * Math.PI, y = kit.between(-wide, wide), z = kit.between(-wide, wide), l = kit.between(22, 34), d: P2 = [Math.cos(a), Math.sin(a)], bend = (rnd() - 0.5) * 7, tilt = (rnd() - 0.5) * 3, off = Math.abs(y * d[1] - z * d[0]), x = -(off < 3 ? 3.4 : 1.7) - rnd() ** 0.8 * 7.5;
    net.push({ path: line(12, (k) => { const q = k * 2 - 1, m = bend * (1 - q * q); return [x - Math.abs(tilt) * 0.3 + tilt * 0.3 * q, y + d[0] * l * q - d[1] * m, z + d[1] * l * q + d[0] * m]; }), r: 0.12 + rnd() * 0.12, sides: 5, c: vary("#ffffff", 0.2, rnd).multiplyScalar(mix(1, 0.62, smooth((-x - 2) / 7))) });
  }
  kit.add("Colágeno da cartilagem", onFace(net), kit.matter("#e9e0d0", { soft: 0.6, grain: 5, tone: 0.1, rough: 0.4 }));
  // Agrecano: escovas presas num fio comprido de ácido hialurônico.
  const strings: Cord[] = [], spines: Cord[] = [], fine: Bristle[] = [], mid: Bristle[] = [], plain: Bristle[] = [], white = new T.Color("#ffffff");
  const plant = (from: P3, dir: P3, l: number, far: boolean) => {
    const n = far ? 3 : 7, w = rnd() * 6, size = Math.hypot(...dir), core = line(n, (f) => [from[0] + (dir[0] / size) * l * f + 0.16 * Math.sin(f * 5 + w) * f, from[1] + (dir[1] / size) * l * f + 0.2 * Math.sin(f * 4 + w) * f, from[2] + (dir[2] / size) * l * f + 0.2 * Math.cos(f * 6 + w) * f]);
    spines.push({ path: core, r: far ? 0.035 : 0.024, sides: far ? 3 : 4, c: white });
    around(core, 0.42, far ? 0.21 : 0.1, far ? 0.036 : 0.018, rnd, far ? plain : mid);
  };
  const thread = (way: P3[], every: number, far: boolean) => {
    strings.push({ path: way, r: far ? 0.06 : 0.045, sides: far ? 3 : 5, c: white });
    for (let k = 1, s = rnd() < 0.5 ? 1 : -1; k < way.length - 1; k += every, s = -s) {
      const a = way[k - 1], b = way[k + 1], l = Math.hypot(b[1] - a[1], b[2] - a[2]) || 1, ty = (b[1] - a[1]) / l, tz = (b[2] - a[2]) / l, lean = (rnd() - 0.5) * 0.9;
      plant(way[k], [(rnd() - 0.6) * 0.5, -tz * s + ty * lean, ty * s + tz * lean], 3 + rnd() * 0.9, far);
    }
  };
  // O fio da chegada: a escova dela sai dele e passa bem no meio da tela.
  const string = curve([[-2.4, -13, 9], [-1.5, -7, 3.4], [-0.5, -2.1, -0.12], [-1.2, 1.2, -4.6], [-2, 6, -9.5], [-2.8, 9, -16]], 34);
  thread(string.filter((p) => Math.hypot(p[1], p[2]) > 0), 2, false);
  for (const [y, z] of honeycomb(64, 64, 8.8, 0.5, rnd)) {
    const far = Math.hypot(y, z) > 17, a = rnd() * Math.PI, l = kit.between(5.5, 8), x = kit.between(-4.2, -0.9), w = rnd() * 6;
    if (Math.hypot(y, z) < 5.5) continue;
    thread(line(far ? 8 : 16, (k) => { const q = (k * 2 - 1) * l, m = 0.9 * Math.sin(q * 0.45 + w); return [x + 0.5 * Math.sin(q * 0.4 + w), y + Math.cos(a) * q - Math.sin(a) * m, z + Math.sin(a) * q + Math.cos(a) * m]; }), 1, far);
  }
  const own = line(40, (k) => stalk(mix(-210, 200, k)).map((q) => q / 100) as P3);
  spines.push({ path: own, r: 0.011, sides: 8, c: white });
  around(own, 0.42, 0.013, 0.0042, rnd, fine);
  kit.add("Ácido hialurônico", cords(strings), kit.matter("#f2b04a", { soft: 0.6 }));
  kit.add("Proteoglicano (escova)", cords(spines), kit.matter("#2f7fa3", { soft: 0.6 }));
  const hair = kit.matter("#8fe6f0", { soft: 0.8, glow: 0.08 });
  for (const [list, bends] of [[fine, 5], [mid, 2], [plain, 1]] as [Bristle[], number][]) kit.add("Sulfato de condroitina", bristles(list, bends), hair);
  bowl(kit.root, 24, 62, 17);
  const seen = net.reduce((m, c) => { const p = c.path[6], q = m.path[6]; return Math.hypot(p[1] - 7, p[2] - 3) - p[0] < Math.hypot(q[1] - 7, q[2] - 3) - q[0] ? c : m; }).path[6];
  kit.mark("Colágeno da cartilagem", seen[0] + 0.15, seen[1], seen[2]);
  kit.mark("Proteoglicano (escova)", ...own[26]);
  const hold = string.reduce((m, p) => (Math.abs(p[1] + 4) < Math.abs(m[1] + 4) ? p : m));
  kit.mark("Ácido hialurônico", ...hold);
  kit.mark("Sulfato de condroitina", 0.02, -1.0, 0.12);
  return kit;
}

/** Molécula: o agrecano de perto, com a água encostada nas cerdas. Unidade: 1 nm. */
export function agrecano() {
  const kit = new Kit(83), rnd = kit.rnd, core = line(70, (k) => stalk(mix(-330, 330, k))), white = new T.Color("#ffffff"), hair: Cord[] = [], beads: Item[] = [], minus: Item[] = [];
  kit.unit = 1e-9;
  kit.haze = 210;
  kit.back = "#23525f";
  kit.add("Matriz da cartilagem", surface(30, 30, (u, v) => [-150 + 8 * Math.sin(u * 19) * Math.cos(v * 17), mix(-800, 800, v), mix(-800, 800, u)]), kit.matter("#2d6475", { both: true, grain: 0.03, tone: 0.25, bump: 0.05, soft: 0.6 }));
  // Ao fundo, as fibrilas de colágeno e as escovas vizinhas, do mesmo tamanho.
  const ropes: Cord[] = [];
  for (const [y, z, a, r, x] of [[62, 60, 1.25, 13, -100], [-95, 10, 1.72, 16, -118], [150, -40, 1.42, 14, -112], [30, -210, 0.35, 15, -122], [-10, 175, 2.75, 12, -124], [-200, -120, 1.2, 17, -110]]) ropes.push({ path: line(24, (k) => { const q = (k - 0.5) * 1700, m = 16 * Math.sin(q * 0.006 + z); return [x, y + Math.cos(a) * q - Math.sin(a) * m, z + Math.sin(a) * q + Math.cos(a) * m]; }), r, sides: 9, c: vary("#ffffff", 0.1, rnd) });
  kit.add("Colágeno da cartilagem", onFace(ropes), kit.matter("#7f9c9b", { soft: 0.6, grain: 0.2, tone: 0.12 }));
  const spines: Cord[] = [{ path: core, r: 1.1, sides: 9, c: white }], back: Bristle[] = [];
  for (const [y, z, a, x] of [[0, 78, 0.12, -30], [0, -84, -0.16, -34], [20, 158, -0.2, -14], [0, -160, 0.14, -6], [0, 244, 0.1, 22], [0, -236, -0.1, 34], [-20, -205, 0.5, -40], [60, 34, 0.9, -74], [-60, -40, -0.8, -78]]) {
    const way = line(26, (k) => { const q = (k - 0.5) * 700; return [x + 5 * Math.sin(q * 0.02 + z), y + Math.cos(a) * q, z + Math.sin(a) * q + 6 * Math.sin(q * 0.017 + z)]; });
    spines.push({ path: way, r: 1.2, sides: 6, c: white });
    around(way, 40, 2.2, 0.42, rnd, back);
  }
  kit.add("Proteoglicano (escova)", cords(spines), kit.matter("#3a86a8", { soft: 0.6, grain: 0.6, bump: 0.4 }));
  const path = (from: P3, dir: P3, l: number, seed: number, n = 33) => line(n, (f) => { const w = 1.5 * f; return [from[0] + dir[0] * l * f + w * Math.sin(f * 7 + seed), from[1] + dir[1] * l * f + w * Math.cos(f * 6 + seed * 2), from[2] + dir[2] * l * f + w * Math.sin(f * 5 + seed * 3)]; });
  const chain = (way: P3[], close: boolean) => {
    // Cada conta é um açúcar; um sim, um não, leva um sulfato com carga negativa.
    const l = way.length - 1, n = close ? 74 : 40;
    for (let i = 0; i <= n; i++) {
      const f = (i / n) * l, j = Math.min(l - 1, Math.floor(f)), u = f - j, p = [0, 1, 2].map((q) => mix(way[j][q], way[j + 1][q], u)) as P3, a = i * 2.2;
      beads.push({ p, s: 0.27, c: i % 2 ? "#7fd8e6" : "#c4f0ea" });
      if (i % 2) minus.push({ p: [p[0] + Math.cos(a) * 0.4, p[1] + 0.05, p[2] + Math.sin(a) * 0.4], s: 0.15 });
    }
  };
  for (let k = 0; k < 440; k++) {
    const y = mix(-300, 300, rnd()), a = rnd() * TAU, close = Math.abs(y) < 24, way = path(stalk(y), [Math.cos(a), (rnd() - 0.5) * 0.5, Math.sin(a)], 34 + rnd() * 12, k, close ? 33 : 11);
    if (close) chain(way, false);
    else hair.push({ path: way, r: 0.3, sides: 4, c: vary("#ffffff", 0.2, rnd) });
  }
  // A cadeia da chegada passa bem na frente.
  const own = path([-9, 0, -10], [0.68, 0.02, 0.74], 27, 0), shift = own[18].map((v) => -v) as P3, lead = own.map((p, i): P3 => { const k = smooth(i / 18); return [p[0] + shift[0] * k, p[1] + shift[1] * k, p[2] + shift[2] * k]; });
  chain(lead, true);
  const sugar = kit.matter("#8fdde8", { soft: 0.7 });
  kit.add("Sulfato de condroitina", cords(hair), sugar);
  kit.add("Sulfato de condroitina", bristles(back, 3), sugar);
  kit.crowd("Açúcar da cadeia", (fine) => new T.SphereGeometry(1, fine ? 12 : 5, fine ? 9 : 4), kit.matter("#ffffff", { soft: 0.6, tone: 0, gloss: 0.3 }), beads, 8);
  kit.crowd("Sulfato (carga negativa)", (fine) => new T.SphereGeometry(1, fine ? 10 : 5, fine ? 8 : 3), kit.matter("#ffd84a", { soft: 0.6, tone: 0, glow: 0.2 }), minus, 8);
  // Moléculas de água: um oxigênio e dois hidrogênios. As de longe são só um pontinho.
  const spots: Item[] = [], mist: Item[] = [], clear = (p: P3) => Math.hypot(p[0], p[1]) > 1.3 || p[2] < -1.5, turn = (): P3 => [rnd() - 0.5, rnd() - 0.5, rnd() - 0.5];
  for (let i = 0; i < 520; i++) { const p: P3 = [kit.between(-12, 5), kit.between(-11, 11), kit.between(-10, 9)]; if (clear(p)) spots.push({ p, x: turn(), spin: rnd() * 6 }); }
  for (let i = 0; i < 3300; i++) { const p: P3 = [kit.between(-34, 12), 105 * (rnd() * 2 - 1), 150 * (rnd() * 2 - 1)]; if (Math.hypot(p[1], p[2]) > 10) mist.push({ p, s: 0.17 }); }
  const drop = mergeGeometries([new T.SphereGeometry(0.15, 7, 5), new T.SphereGeometry(0.085, 6, 4).translate(0.1, 0.075, 0), new T.SphereGeometry(0.085, 6, 4).translate(-0.1, 0.075, 0)])!, wet = kit.matter("#cfeeff", { alpha: 0.75, soft: 0.9, gloss: 0.6, tone: 0 }), water = kit.many("Água", drop, wet, spots), mat = new T.Matrix4();
  kit.many("Água", new T.SphereGeometry(1, 5, 3), kit.matter("#cfeeff", { soft: 0.9, tone: 0 }), mist);
  kit.ticks.push((t) => {
    for (let i = 0; i < spots.length; i++) { const s = spots[i]; water.setMatrixAt(i, matrixOf({ ...s, p: [s.p[0] + 0.16 * Math.sin(t * 1.3 + i), s.p[1] + 0.16 * Math.cos(t * 1.1 + i * 2), s.p[2] + 0.12 * Math.sin(t * 0.9 + i * 3)], spin: (s.spin ?? 0) + t * 0.6 }, mat)); }
    water.instanceMatrix.needsUpdate = true;
  });
  const minusAt = minus[minus.length - 6].p;
  kit.mark("Proteoglicano (escova)", ...stalk(14));
  kit.mark("Açúcar da cadeia", 0, 0, 0.25);
  kit.mark("Sulfato (carga negativa)", ...minusAt);
  kit.mark("Água", 2.6, 2.4, 0.4);
  return kit;
}
