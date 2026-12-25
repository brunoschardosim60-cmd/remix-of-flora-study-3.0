import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { crystal, dashes, molecule, point, settle } from "./deepAtoms";
import { shade, skinLine } from "./deepInside";
import { opening } from "./deepMuscle";
import { Kit, blob, curve, honeycomb, mix, packed, redCell, smooth, strand, surface, tube, vary, type Item, type Look, type P2, type P3 } from "./deepKit";

export type Vessel = "arteria" | "aorta" | "veia";
/** Batida do coração: caminho andado pelo sangue e aperto da parede em cada instante. */
const beat = 2 * Math.PI * 1.15;
export const pulse = (t: number) => Math.max(0, Math.sin(t * beat)) ** 2;
const travel = (kind: Vessel, t: number) => (kind === "veia" ? t * 0.5 : t - (0.85 * Math.cos(t * beat)) / beat);

const TAU = Math.PI * 2;
const range = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => mix(a, b, i / n));
/** Direção certa em cada ponto de um tubo de contorno `radius`: assim a emenda da malha não aparece. */
function dress(g: T.BufferGeometry, radius: (a: number) => number, out: 1 | -1) {
  const p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getY(i), p.getZ(i)), r = radius(a), d = (radius(a + 1e-3) - radius(a - 1e-3)) / 2e-3, y = r * Math.sin(a) - d * Math.cos(a), z = r * Math.cos(a) + d * Math.sin(a), l = Math.hypot(y, z) * out;
    n.setXYZ(i, 0, y / l, z / l);
  }
  return g;
}
/** Uma camada da parede com uma janela na frente: os dois lados e a beirada cortada. `half` é a abertura de cada lado (1 em cima, -1 embaixo) em cada ponto do comprimento. */
function coat(whole: number[], open: number[], nv: number, half: (x: number, s?: number) => number, inner: (a: number) => number, outer: (a: number) => number) {
  const at = (x: number, a: number, r: number): P3 => [x, Math.sin(a) * r, Math.cos(a) * r], on = (xs: number[], u: number) => xs[Math.round(u * (xs.length - 1))];
  const skin = (radius: (a: number) => number, out: 1 | -1) => dress(surface(whole.length - 1, nv, (u, v) => { const x = on(whole, u), a = mix(half(x), TAU - half(x, -1), out > 0 ? 1 - v : v); return at(x, a, radius(a)); }), radius, out);
  return {
    skins: [skin(outer, 1), skin(inner, -1)],
    rims: [1, -1].map((s) => surface(open.length - 1, 2, (u, w) => { const x = on(open, u), a = s * half(x, s); return at(x, a, mix(inner(a), outer(a), s > 0 ? 1 - w : w)); })),
    lid: dress(surface(open.length - 1, 20, (u, v) => { const x = on(open, u), a = mix(half(x), -half(x, -1), v); return at(x, a, outer(a)); }), outer, 1),
  };
}
/** O tecido em volta do vaso: um leito frouxo, com gordura, colágeno e vasos pequenos, que segue para fora da tela. O eixo do vaso passa em Y = `oy`, Z = `top`; `side` é onde o vaso encosta no leito, e `dip` é quanto o leito se afasta embaixo, onde o corte desce mais. */
function bed(kit: Kit, radius: number, oy: number, top: number, side: number, dura: boolean, dip = 0) {
  const rnd = kit.rnd, fat = 50e-6 / radius, loose = fat > 0.06, far = (x: number, y: number) => Math.max(0, Math.hypot(x * 0.8, y) - 7);
  // Aqui `y` conta a partir do eixo do vaso.
  const soil = (x: number, y: number) => top - 1.15 * smooth((side + 0.12 + (y < 0 ? dip : 0) - Math.abs(y)) / 0.55) + 0.03 * far(x, y) ** 2
    + smooth((Math.abs(y) - side) / 1.7) * ((dura ? 0.1 : 0.22) + 0.15 * Math.sin(x * 0.55 + y * 0.8) + 0.12 * Math.sin(y * 1.3 - x * 0.35 + 2) + 0.04 * Math.sin(x * 2.1 + y * 1.7));
  const pale = new T.Color(dura ? "#e6d9c4" : "#e7b9a8"), red = new T.Color(dura ? "#c9a78c" : "#bd675d"), gold = new T.Color(dura ? "#efe6d4" : "#e9c48c");
  kit.add(dura ? "Dura-máter" : "Tecido conjuntivo", shade(surface(84, 120, (u, v) => { const x = mix(-20, 20, u), s = mix(1, -1, v), y = 17 * s * Math.abs(s) ** 0.6; return [x, y + oy, soil(x, y)]; }), (x, q) => {
    const y = q - oy;
    return pale.clone().lerp(gold, 0.35 + 0.35 * Math.sin(x * 0.7 + y * 1.1) * Math.sin(y * 0.9 - x * 0.3)).lerp(red, 0.7 * smooth((side + 0.75 - Math.abs(y)) / 0.8));
  }), kit.matter("#ffffff", { grain: 2.4, tone: 0.16, bump: 0.3, soft: 0.5, gloss: 0.2, lines: ["x", 0.1, 0.22] }));
  const ropes: { g: T.BufferGeometry; c: T.Color }[] = [];
  for (let i = 0; i < 330; i++) {
    const a = (rnd() - 0.5) * (dura ? 0.6 : 2.3), l = kit.between(1.2, 3.8), x = kit.between(-10, 10), y = (rnd() < 0.5 ? -1 : 1) * (side + 0.12 + 7.5 * rnd() ** 1.6), w = rnd() * 6, b = kit.between(0.08, 0.26);
    const path = range(-0.5, 0.5, 12).map((f): P3 => { const d = f * l, m = b * Math.sin(d * 2.4 + w) + 0.05 * Math.sin(d * 7 + w * 3), px = x + d * Math.cos(a) - m * Math.sin(a), py = y + d * Math.sin(a) + m * Math.cos(a); return [px, py + oy, soil(px, py) + 0.008]; });
    if (path.every((p) => Math.abs(p[1] - oy) > side + 0.03)) ropes.push({ g: tube(path, kit.between(0.004, 0.013), 4, { cap: 0 }), c: vary("#ffffff", 0.16, rnd) });
  }
  kit.joined("Colágeno", ropes, kit.matter(dura ? "#fbf3e4" : "#f3d2c0", { soft: 0.6, grain: 4, tone: 0.08 }));
  if (dura) return;
  // Gordura: cada bolinha da textura é uma célula do tamanho certo.
  const lumps: Item[] = [];
  for (let n = 0; n < (loose ? 34 : 44); n++) {
    const cx = kit.between(-11, 11), cy = (rnd() < 0.5 ? -1 : 1) * (side + 0.55 + 8.5 * rnd() ** 1.5);
    for (let i = 0; i < (loose ? 8 : 4); i++) {
      const s = loose ? fat * kit.between(0.85, 1.25) : kit.between(0.26, 0.6), a = rnd() * TAU, q = s * (loose ? 2.4 : 1.7) * Math.sqrt(rnd()), x = cx + Math.cos(a) * q * 1.3, y = cy + Math.sin(a) * q;
      if (Math.abs(y) > side + s * 0.85) lumps.push({ p: [x, y + oy, soil(x, y) + s * 0.2], s: [s * 1.2, s, s * 0.75], c: vary("#ffffff", 0.16, rnd) });
    }
  }
  kit.crowd("Gordura", (fine) => blob([1, 1, 1], 0.1, 3, fine ? 18 : 10, fine ? 12 : 7), kit.matter("#f0c565", { pebble: loose ? undefined : [fat * 2, 0.75, 0.32], soft: 0.7, gloss: 0.35, rough: 0.36, grain: 1.2, tone: 0.1 }), lumps, 4.5);
  for (const [y0, w, color, name] of [[side + 1.25, 0.07, "#cf3b35", "Artéria"], [side + 1.55, 0.1, "#6b3a5e", "Veia"], [-side - 1.9, 0.06, "#cf3b35", "Artéria"], [-side - 2.2, 0.085, "#6b3a5e", "Veia"]] as [number, number, string, string][]) {
    const on = (x: number, d = 0): P3 => { const y = y0 + 0.3 * Math.sin(x * 0.5 + (y0 > 0 ? 1 : 4)) + d; return [x, y + oy, soil(x, y) + w * 0.7]; };
    kit.joined(name, [{ g: tube(range(-14, 14, 80).map((x) => on(x)), w, 8) }, ...Array.from({ length: 13 }, (_, i) => { const x = -11 + i * 1.8 + rnd(), s = i % 2 ? 1 : -1, l = s * y0 < 0 ? 0.5 : 1; return { g: tube(curve([on(x), on(x + 0.3, 0.25 * s * l), on(x + 0.8, 0.6 * s * l), on(x + 1.5, 0.95 * s * l)], 16), (k: number) => w * (0.6 - 0.42 * k), 6) }; })], kit.matter(color, { gloss: 0.5, soft: 0.4, grain: 9 }));
  }
}

/** Célula do forro (endotélio), em metros: comprimento, largura e meio núcleo. */
const tile = { long: 42.9e-6, wide: 15.5e-6, core: [4.2e-6, 3e-6] };
/** Forro do vaso: células achatadas, compridas na direção do sangue, com o núcleo no meio. É o mesmo desenho e o mesmo tamanho da cena de dentro, e só aparece quando cabe na tela. */
function pave(kit: Kit, color: string, look: Look, radius: number, ring: number) {
  const m = kit.matter(color, { ...look, pebble: undefined }), first = m.onBeforeCompile;
  const own = { uTile: { value: new T.Vector4(tile.long / radius, tile.wide / radius, ring, 0) }, uCore: { value: new T.Vector2(tile.long / tile.core[0], tile.wide / tile.core[1]) }, uDye: { value: new T.Color("#8c5fb0") } };
  m.onBeforeCompile = (s, r) => {
    first.call(m, s, r);
    Object.assign(s.uniforms, own);
    s.fragmentShader = s.fragmentShader
      .replace("void main() {", "uniform vec4 uTile; uniform vec2 uCore; uniform vec3 uDye; vec3 tileLean=vec3(0.);\nvoid main() {")
      .replace("#include <roughnessmap_fragment>", `{
          float turn=atan(vRoot.y,vRoot.z), w=length(fwidth(vRoot))/uTile.y, seen=1.-smoothstep(.22,.6,w);
          if(seen>0.){ vec2 q=vec2(vRoot.x/uTile.x,turn*uTile.z/uTile.y), b=floor(q), to=vec2(0.); float f1=9., f2=9., luck=0.;
            for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 c=b+vec2(float(i),float(j)), jog=vec2(dHash(vec3(c,3.7)),dHash(vec3(c,8.1)))-.5;
              vec2 o=q-(c+.5+vec2(mod(c.y,2.)*.5-.25,0.)+jog*vec2(.4,.32)); float d=dot(o,o); if(d<f1){ f2=f1; f1=d; to=o; luck=jog.x; } else if(d<f2) f2=d; }
            float edge=1.-smoothstep(.02,.16+w*.4,sqrt(f2)-sqrt(f1)), core=1.-smoothstep(.75-w,1.05+w*1.5,length(to*uCore));
            diffuseColor.rgb*=mix(1.,(1.05+luck*.2)*(1.-.42*edge),seen); diffuseColor.rgb=mix(diffuseColor.rgb,uDye,.62*core*seen);
            tileLean=vec3(to.x,to.y*cos(turn),-to.y*sin(turn))*(.35+.8*core)*seen; } }
        #include <roughnessmap_fragment>`)
      .replace("#include <clearcoat_normal_fragment_begin>", "normal=normalize(normal+normalMatrix*tileLean);\n#include <clearcoat_normal_fragment_begin>");
  };
  m.customProgramCacheKey = () => "flora-lining";
  return m;
}

/** Flor do sangue. De longe é um rio com riscos; chegando perto aparecem manchas, depois um grão cada vez mais nítido e por fim as próprias hemácias, sempre no tamanho real.
 *  `cell` é o raio da hemácia; a distância entre elas dá uns 5 milhões por milímetro cúbico. `long` é o quanto a malha está esticada no comprimento.
 *  Com a medida `aShore` (distância até a parede, em células), a beira do rio termina em células soltas, e não num corte reto. */
function brew(kit: Kit, look: Look, tint: string, cell: number, long = 1, shore = false) {
  const m = kit.matter(tint, look), first = m.onBeforeCompile, step = cell * 1.56;
  m.specularIntensity = 0.6;
  const own = { uCell: { value: new T.Vector4(step, long, 0, 0) } };
  m.onBeforeCompile = (s, r) => {
    first.call(m, s, r);
    Object.assign(s.uniforms, own);
    if (shore) s.vertexShader = s.vertexShader.replace("void main() {", "attribute float aShore; varying float vShore;\nvoid main() {").replace("#include <project_vertex>", "vShore=aShore;\n#include <project_vertex>");
    s.fragmentShader = s.fragmentShader
      .replace("void main() {", `uniform vec4 uCell; vec3 bloodLean=vec3(0.); float bloodSeen=0.;
        ${shore ? "varying float vShore;" : "const float vShore=99.;"}
        // Um monte de discos, cada um virado para um lado: devolve o mais perto (1 = borda), para onde ele olha, a distância do meio dele e um número da sorte.
        float discs(vec3 q,out vec3 lean,out float rim,out float luck){
          vec3 b=floor(q-.5); float best=99.; lean=vec3(0.,0.,1.); rim=1.; luck=.5;
          for(int i=0;i<8;i++){
            vec3 c=b+vec3(float(i&1),float((i>>1)&1),float((i>>2)&1)), id=vec3(c.x-uCell.z,c.yz);
            vec3 h=vec3(dHash(id),dHash(id+7.3),dHash(id+15.1)), o=q-(c+.5+(h-.5)*.6), n=normalize(fract(h.yzx*13.7)-.497);
            float a=dot(o,n), d=dot(o,o)*2.44+a*a*18.;
            if(d<best){ best=d; vec3 e=o-n*a; float l=length(e); rim=l*1.5625; luck=fract(h.x*31.3+h.y);
              lean=n*(dot(n,vSide)<0.?-1.:1.)+e/max(l,1e-4)*(1.8*smoothstep(.55,1.,rim)-.6*smoothstep(0.,.25,rim)*(1.-smoothstep(.35,.6,rim))); } }
          return sqrt(best); }
        void main() {`)
      .replace("#include <roughnessmap_fragment>", `{
          vec3 q=vRoot*vec3(uCell.y,1.,1.)/uCell.x; float w=length(fwidth(q)); q.x-=uCell.w;
          // Manchas: onde passam mais e menos células. Cada tamanho só aparece quando cabe na tela.
          vec3 wide=vec3(q.x-uCell.z,q.yz); float f=0., s=1.-smoothstep(.3,1.,w/3.2);
          if(s>0.) f+=s*(dNoise(wide/vec3(4.4,3.2,3.2))-.5)*.6;
          s=1.-smoothstep(.3,1.,w/10.); if(s>0.) f+=s*(dNoise(wide/vec3(18.,10.,10.)+3.)-.5)*.5;
          s=1.-smoothstep(.3,1.,w/32.); if(s>0.) f+=s*(dNoise(wide/vec3(80.,32.,32.)+9.)-.5)*.45;
          diffuseColor.rgb*=1.+f;
          bloodSeen=1.-smoothstep(.35,1.,w);
          if(w<4.){ vec3 lean; float rim, luck, d=discs(q,lean,rim,luck);
            if(vShore<14.){ float e=vShore+(dNoise(wide/vec3(12.,5.,5.)+21.)-.5)*5.; if(luck>smoothstep(-1.,5.,e)||d>mix(1.04,3.6,smoothstep(2.,11.,e))) discard; }
            diffuseColor.rgb*=1.+(luck-.5)*.7*min(1.,.85/w);
            diffuseColor.rgb*=mix(1.,mix(1.1+.25*(1.-smoothstep(.1,.5,rim)),.5,smoothstep(.85,1.35,d)),bloodSeen);
            bloodLean=lean; }
          else if(vShore<0.) discard; }
        #include <roughnessmap_fragment>
        roughnessFactor=mix(roughnessFactor,.86,bloodSeen);`)
      .replace("#include <clearcoat_normal_fragment_begin>", "if(bloodSeen>0.) normal=normalize(mix(normal,normalize(normalMatrix*(normalize(bloodLean)*vec3(uCell.y,1.,1.))),.7*bloodSeen));\n#include <clearcoat_normal_fragment_begin>");
  };
  m.customProgramCacheKey = () => "flora-blood-" + shore;
  // O número é partido em inteiro e resto: assim o desenho não treme nem depois de horas correndo.
  return { skin: m, pour: (gone: number) => { const n = Math.floor(gone / step); own.uCell.value.z = n % 65536; own.uCell.value.w = gone / step - n; } };
}

/** Onde a viagem faz a primeira parada: na aorta mais perto, para as folhas elásticas aparecerem uma a uma; na veia com valva mais longe, para a valva caber na tela. */
export const firstStop = (kind: Vessel, valve = false) => (kind === "aorta" ? 0.4 : valve ? 0.28 : 0.34);
/** Tecido: o vaso inteiro, deitado no tecido em volta, com uma janela na frente. Uma unidade é o raio de fora do vaso. */
export function vaso(kind: Vessel = "arteria", radius = 1.3e-3, { poor = kind === "veia", valve = kind === "veia", sinus = false, lymph = false } = {}) {
  const kit = new Kit(17), rnd = kit.rnd, vein = kind === "veia";
  kit.unit = radius;
  kit.haze = 9;
  kit.back = lymph ? "#2b2110" : sinus ? "#2a2119" : poor ? "#28151a" : "#2e1512";
  // Raios de cada camada, de fora para dentro. A de dentro é só uma película. Na artéria a do meio é a mais grossa; na veia, a de fora.
  const [r1, r2, r3, r4] = lymph ? [1, 0.94, 0.9, 0.885] : vein ? [1, 0.9, 0.862, 0.854] : kind === "aorta" ? [1, 0.95, 0.82, 0.811] : [1, 0.9, 0.69, 0.68];
  // Na primeira parada o vaso grande não cabe inteiro: nele a câmera olha para a beirada de baixo, onde a parede aparece melhor.
  const view = 14 * (150e-6 / (14 * radius)) ** firstStop(kind, valve && !lymph), big = view < 1.6;
  // A veia é frouxa: a luz é grande e irregular. A artéria mantém a forma redonda.
  const warp = (a: number) => (vein ? 1 + 0.1 * Math.cos(2 * a + 0.6) + 0.05 * Math.cos(3 * a + 1.9) + 0.025 * Math.sin(5 * a) : 1);
  // A viagem segue até o sangue que corre encostado no forro de baixo, 70 µm acima dele: a cena de dentro começa nesse mesmo lugar.
  const sink = r4 * (lymph ? 0.42 : valve ? 0.82 : 0.34), gap = Math.min(70e-6 / radius, 0.3), site = new T.Group(), body = new T.Group(), lid = new T.Group();
  const lining = (a: number): [number, number] => [Math.sin(a) * r4 * warp(a), Math.cos(a) * r4 * warp(a)];
  // É o ponto do forro que olha para cima e um pouco para nós, com a mesma inclinação do forro da cena de dentro.
  let foot = -2, match = -1;
  for (let a = -2.7; a < -1.4; a += 0.005) { const p = lining(a - 1e-3), q = lining(a + 1e-3), d = ((q[1] - p[1]) * 0.9 - (q[0] - p[0]) * 0.436) / Math.hypot(q[0] - p[0], q[1] - p[1]); if (d > match) { match = d; foot = a; } }
  const [wy, wz] = lining(foot), oy = -wy - gap, oz = -wz;
  site.position.set(0, oy, oz);
  kit.root.add(site);
  site.add(body);
  body.add(lid);
  // Janela: nas pontas dela as camadas aparecem uma por uma, e o vaso segue inteiro dos dois lados. Em cima e embaixo o corte é quase reto, para cada camada ter no corte a grossura certa.
  // No vaso grande o corte de baixo desce até perto do sangue: o forro não parece uma camada grossa.
  const x0 = valve ? 0.55 : 0.1, bend = 0.95, long = valve ? [3.35, 3, 2.62] : [2.8, 2.4, 2], wide = lymph ? [1.6, 1.46, 1.32] : valve ? [1.3, 1.28, 1.27] : [1.5, 1.475, 1.46], base = Math.min(vein ? 2.2 : 2.02, -foot - 0.14), low = big ? [base + 0.03, base + 0.01, base] : wide;
  const gate = (k: number) => (x: number, s = 1) => { const q = Math.min(1, (long[k] - Math.abs(x - x0)) / bend); return q <= 0 ? 0 : (s > 0 ? wide : low)[k] * Math.sqrt(1 - (1 - q) ** 2); };
  const open = (k: number, tip = 9, mid = 14) => { const d = range(0, Math.PI / 2, tip).map((t) => bend * (1 - Math.cos(t))), a = x0 - long[k], b = x0 + long[k]; return [...d.map((q) => a + q), ...range(a + bend, b - bend, mid).slice(1, -1), ...d.map((q) => b - q).reverse()]; };
  const looks: [string, string, Look, string][] = vein
    ? [["Túnica externa", "#a88199", { lines: ["x", 0.016, 0.16], grain: 3, tone: 0.1, bump: 0.2, soft: 0.6, gloss: 0.25, rough: 0.4 }, "#c7a3b4"], ["Túnica média", "#b8635f", { lines: ["o", 0.02, 0.35], grain: 5, soft: 0.5 }, "#c4736d"], ["Endotélio", "#e59d95", { grain: 14, soft: 0.7, gloss: 0.35, rough: 0.42, pebble: [24e-6 / radius, 0.18, 0.1] }, "#f3bdb2"]]
    : [["Túnica externa", "#d98577", { lines: ["x", 0.016, 0.16], grain: 3, tone: 0.1, bump: 0.2, soft: 0.6, gloss: 0.25, rough: 0.4 }, "#efb9a6"], ["Túnica média", "#bf4d46", { lines: ["o", 0.02, 0.42], grain: 5, soft: 0.45 }, "#c65a50"], ["Endotélio", "#eda59a", { grain: 14, soft: 0.7, gloss: 0.35, rough: 0.42, pebble: [24e-6 / radius, 0.18, 0.1] }, "#f7c6b8"]];
  // Seio venoso: um canal dentro da dura-máter, sem músculo na parede.
  if (sinus) [0, 1].forEach((k) => { looks[k] = ["Dura-máter", k ? "#d9c8b4" : "#e6dac8", { lines: ["x", 0.02, 0.2], grain: 4, tone: 0.08, bump: 0.25, soft: 0.5, gloss: 0.3, rough: 0.36 }, k ? "#dccdb9" : "#eee4d3"]; });
  // Vaso da linfa: as mesmas camadas da veia, mais finas e claras.
  if (lymph) { looks[0][1] = "#dcc6a2"; looks[0][3] = "#ecdcbf"; looks[1][1] = "#cd9f80"; looks[1][3] = "#d8b092"; looks[2][0] = "Endotélio do vaso da linfa"; looks[2][1] = "#ecd9b2"; looks[2][3] = "#f6ead0"; }
  const gold = kit.matter("#f0cf74", { grain: 9, soft: 0.7, lines: ["x", 0.03, 0.2], gloss: 0.3 });
  [[r1, r2], [r2, r3], [r3, r4]].forEach(([o, i], k) => {
    const [name, color, look, edge] = looks[k], whole = [...range(-16, x0 - long[k], 8).slice(0, -1), ...open(k), ...range(x0 + long[k], 16, 8).slice(1)], skin = kit.matter(color, look), floor = k === 2 && !lymph ? pave(kit, color, look, radius, i) : skin;
    const { skins, rims, lid: cover } = coat(whole, open(k), k === 2 ? 98 : 72, gate(k), (a) => i * warp(a) + (k === 2 && !vein ? 0.006 * Math.sin(a * 14) : 0), (a) => o * warp(a));
    // Na artéria, o lado de fora da camada de dentro é a folha elástica.
    if (k === 2 && !vein) { kit.add("Membrana elástica interna", skins[0], gold, body); kit.add(name, skins[1], floor, body); } else if (floor !== skin) skins.forEach((g, j) => kit.add(name, g, j ? floor : skin, body)); else kit.joined(name, skins.map((g) => ({ g })), skin, body);
    kit.joined(name, rims.map((g) => ({ g })), kit.matter(edge, { lines: ["x", k === 1 ? 0.018 : 0.03, k !== 1 ? 0.16 : kind === "aorta" ? 0.08 : 0.34], grain: 8, tone: 0.1, bump: 0.15, soft: 0.45 }), body);
    kit.add(name, cover, kit.matter(color, { ...look, both: true }), lid);
  });
  if (!vein) {
    // Folhas elásticas vistas no corte: uma na artéria comum, dezenas na aorta.
    const line = (r: number, thin: number, wavy: number, turn: number) => [1, -1].map((s) => ({ g: tube(open(1, 16, 70).slice(1, -1).map((x): P3 => { const a = s * (gate(1)(x, s) - 0.012), q = r + wavy * Math.sin(x * 34 + turn); return [x, Math.sin(a) * q, Math.cos(a) * q]; }), thin, 4, { cap: 0 }) }));
    kit.joined("Membrana elástica interna", line(r3 + 0.003, kind === "aorta" ? 0.002 : 0.006, kind === "aorta" ? 0.001 : 0.005, 0), gold, body);
    if (kind === "aorta") kit.joined("Lâminas elásticas", range(0.05, 0.97, 27).flatMap((q) => line(mix(r3, r2, q), 0.0012, 0.0005, q * 2)), gold, body);
  }
  // Colágeno frouxo e os vasinhos que alimentam a própria parede.
  const left = x0 - long[0] - 0.12, right = x0 + long[0] + 0.12, wool: { g: T.BufferGeometry; c?: T.Color }[][] = [[], []];
  for (let i = 0; i < 170; i++) {
    const inside = i < 60, a = kit.between(-0.6, 0.6) * Math.PI, l = kit.between(0.8, 2), x = inside ? kit.between(left + 0.3, right - l - 0.3) : i % 2 ? kit.between(-11, left - l) : kit.between(right, 10), d = kit.between(-0.3, 0.3);
    if (inside && Math.abs(a) > 1.3) continue;
    const p = Array.from({ length: 9 }, (_, k): P3 => { const f = k / 8, b = a + d * f, r = r1 * warp(b) + 0.004 + 0.012 * Math.sin(f * 9 + i); return [x + l * f, Math.sin(b) * r, Math.cos(b) * r]; });
    wool[inside ? 1 : 0].push({ g: tube(p, 0.003 + rnd() * 0.005, 4), c: vary("#ffffff", 0.2, rnd) });
  }
  wool.forEach((w, k) => kit.joined("Colágeno", w, kit.matter("#f3dccb", { soft: 0.6 }), k ? lid : body));
  const feed = (a: number, w: number, from: number, to: number) => {
    const at = (x: number, da: number): P3 => { const b = a + da, r = r1 * warp(b) + w * 0.5; return [x, Math.sin(b) * r, Math.cos(b) * r]; };
    return [{ g: tube(range(from, to, 50).map((x) => at(x, 0.07 * Math.sin(x * 1.9))), w, 8) }, ...Array.from({ length: Math.round((to - from) / 0.8) }, (_, i) => {
      const x = from + 0.2 + i * 0.8, s = i % 2 ? 1 : -1, d = 0.07 * Math.sin(x * 1.9), end = Math.min(0.95, to - x);
      return { g: tube(curve([at(x, d), at(x + end * 0.26, d + 0.22 * s), at(x + end * 0.7, d + 0.42 * s), at(x + end, d + 0.7 * s)], 14), (k) => w * (0.62 - 0.42 * k), 6) };
    })];
  };
  if (radius > 6e-4 && !lymph) for (const [a, color] of [[0.3, "#cf3b35"], [0.46, "#5f2a52"]] as [number, string][]) {
    const m = { gloss: 0.5, soft: 0.4, grain: 9 };
    kit.joined("Vasos da parede", [...feed(a, 0.017, -11, left), ...feed(a, 0.017, right, 11)], kit.matter(color, m), body);
    kit.joined("Vasos da parede", feed(a, 0.017, left, right), kit.matter(color, m), lid);
  }
  bed(kit, radius, oy, oz, vein ? 1.12 : 1.02, sinus, big ? 0.15 : 0);

  // Sangue: de longe é um rio liso, com riscos que correm; de perto aparecem as células, do tamanho real nas duas distâncias.
  const cell = 3.75e-6 / radius, deep = 60e-6 / radius, wave = 3, stretch = 7, tint = poor ? "#8e1f2f" : "#c8232c";
  let up = r4 * 0.8;
  for (let i = 0; i < 14; i++) up = Math.sqrt(Math.max(0.01, (r4 * warp(Math.atan2(up, wz - deep))) ** 2 - (wz - deep) ** 2));
  const bank = (y: number) => (y < 0 ? y / wy : y / up), level = (y: number) => mix(-sink, wz, smooth((bank(y) - 0.35) / 0.6)) - deep;
  const river = surface(180, 44, (u, v) => {
    const x = mix(-15, 15, u), y = mix(up + 0.03, wy - 0.03, 1 - (1 - v) ** 1.8), swell = 0.5 + 0.28 * Math.sin((x / wave) * TAU + y * 4) + 0.22 * Math.sin((x / wave) * TAU * 2 - y * 7 + 1);
    return [x / stretch, y, level(y) + 0.0015 - 0.05 * swell * smooth((0.86 - bank(y)) / 0.5)];
  }), spots = river.attributes.position, shore = new Float32Array(spots.count);
  for (let i = 0; i < shore.length; i++) { const y = spots.getY(i), z = spots.getZ(i); shore[i] = (r4 * warp(Math.atan2(y, z)) - Math.hypot(y, z)) / (cell * 1.56); }
  river.setAttribute("aShore", new T.BufferAttribute(shore, 1));
  const brim = lymph ? undefined : brew(kit, { grain: 11, tone: 0.3, bump: 0, soft: 0.42, rough: 0.48, gloss: 0.22 }, tint, cell, stretch, true);
  const flow = kit.add(lymph ? "Linfa" : "Sangue", river, brim?.skin ?? kit.matter("#e2d08a", { grain: 6, tone: 0.1, bump: 0.05, soft: 0.85, gloss: 0.5, rough: 0.3 }), site), wet = flow.material as T.MeshPhysicalMaterial;
  flow.scale.x = stretch;
  // Células soltas entre nós e o forro, perto da chegada: tão juntas quanto na cena de dentro, que nasce ali.
  const box = 420e-6 / radius, tall = Math.min(340e-6 / radius, (up - wy) * 0.9), dots: Item[] = [], eye: P3 = [0.525, 0.286, 0.801];
  for (let i = 0; i < (lymph ? 90 : 800); i++) {
    const z = cell * kit.between(2, 23.5) - deep, over = rnd() * tall, p: P3 = [(rnd() - 0.5) * box, cell * 1.4 - gap - 0.484 * z + over, z], s = p[0] * eye[0] + p[1] * eye[1] + p[2] * eye[2], d = Math.hypot(...p);
    if ((over < cell * 5 && rnd() < 0.5) || d < cell * 4 || (s > 0 && d * d - s * s < (cell * 2.6) ** 2)) continue;
    dots.push({ p, x: [rnd() - 0.5, rnd() - 0.5, rnd() - 0.5], c: vary("#ffffff", 0.3, rnd) });
  }
  const drop = lymph ? "Linfócito" : "Hemácia", flesh = lymph ? "#9a80cc" : poor ? "#9b2036" : "#d3242b", coin = { soft: 0.55, gloss: 0.45, rough: 0.34, grain: 0.1, tone: 0 };
  const crowd = kit.many(drop, lymph ? new T.SphereGeometry(cell * 1.1, 12, 9) : redCell(cell, 8, 3), kit.matter(flesh, coin), dots), seats = dots.map((i) => i.p[0]), turned = crowd.instanceMatrix.array.slice();
  const own = kit.add(drop, lymph ? new T.SphereGeometry(cell * 1.15, 24, 18) : redCell(cell, 32).rotateX(Math.PI / 2), kit.matter(flesh, coin));
  own.position.set(0, -2.62e-6 / radius, -1.164e-6 / radius);
  own.frustumCulled = false;
  let leaf: ((open: number) => void) | undefined, hinge: P3 | undefined;
  const flap = lymph ? "Valva do vaso da linfa" : "Valva da veia";
  if (valve) {
    // Valva: duas abas, presas na parede como bolsos, que só deixam o sangue ir para o coração.
    const nu = 14, nv = 22, silk = kit.matter("#ffffff", { both: true, soft: 0.6, grain: 8, gloss: 0.4, tone: 0.1, bump: 0.2, lines: ["x", 0.045, 0.2] }), low = new T.Color("#d4917f"), high = new T.Color("#fde3d5");
    const flaps = [1, -1].map((side) => {
      const at = (u: number, v: number, open: number): P3 => {
        const a = mix(lymph ? 0.42 : 0.41, 1, v) * Math.PI, r = r4 * warp(Math.atan2(side * Math.sin(a), Math.cos(a))) * 0.99, s = Math.sin(a), z = Math.cos(a) * r;
        const free = mix(0.03, 0.82, open) * s * r, belly = Math.sin(u * Math.PI) * s * (0.16 * (1 - open) + 0.06);
        return [lymph ? 2 - 1.35 * s * (1 - u) + 0.1 * u * s - 0.34 * u * u * Math.sin(v * Math.PI) : 1.42 - s * (1 - u) + 0.1 * u * s - 0.22 * u * u * Math.cos((v * Math.PI) / 2) ** 2, side * (mix(s * r, free, u ** 1.25) + belly * r), z];
      };
      if (side < 0 === lymph) hinge = at(0.55, lymph ? 0.06 : 0.14, lymph ? 0.45 : 0.6);
      const g = surface(nu, nv, (u, v) => at(u, v, 1)), dye = new Float32Array((nu + 1) * (nv + 1) * 3);
      for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) low.clone().lerp(high, (i / nu) ** 1.6).toArray(dye, (i * (nv + 1) + j) * 3);
      g.setAttribute("color", new T.BufferAttribute(dye, 3));
      const mesh = kit.add(flap, g, silk, body);
      return (open: number) => {
        const p = mesh.geometry.attributes.position as T.BufferAttribute;
        for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) p.setXYZ(i * (nv + 1) + j, ...at(i / nu, j / nv, open));
        p.needsUpdate = true;
        mesh.geometry.computeVertexNormals();
      };
    });
    leaf = (o) => flaps.forEach((f) => f(o));
    leaf(0.8);
  }
  // O sangue anda sempre a mesma parte da tela por segundo; na chegada quase para, porque se viaja junto com uma célula.
  const seen = (k: number) => 14 * (150e-6 / (14 * radius)) ** k;
  let last = 0, gone = 0;
  kit.ticks.push((t, k) => {
    const now = travel(kind, t);
    gone += Math.min(0.12, Math.max(0, now - last)) * 0.34 * seen(k) * (vein ? 0.7 : 1) * (1 - 0.85 * smooth((k - 0.65) / 0.3));
    last = now;
    const hop = gone % wave;
    flow.position.x = hop;
    wet.userData.uniforms.uShift.value.x = (gone - hop) / stretch;
    if (brim) { brim.pour(gone - hop); wet.clearcoat = 0.22 * (1 - smooth((k - 0.4) / 0.25)); }
    crowd.count = Math.round(seats.length * smooth((k - 0.6) / 0.25));
    crowd.visible = own.visible = k > 0.4;
    if (crowd.visible) {
      const m = crowd.instanceMatrix.array;
      // Na ponta do grupo cada célula encolhe até sumir: nada aparece nem some de repente.
      for (let i = 0; i < crowd.count; i++) {
        const u = ((((seats[i] + gone) / box + 0.5) % 1) + 1) % 1, size = smooth((0.5 - Math.abs(u - 0.5)) / 0.16);
        for (let j = i * 16; j < i * 16 + 11; j++) m[j] = turned[j] * size;
        m[i * 16 + 12] = (u - 0.5) * box;
      }
      crowd.instanceMatrix.needsUpdate = true;
    }
    // Na chegada a parede quase para: a batida de um vaso grande seria maior que a tela.
    if (!vein) { const beat = 1 + 0.022 * pulse(t) * (1 - 0.92 * smooth((k - 0.42) / 0.3)); body.scale.set(1, beat, beat); }
    if (leaf) leaf(0.42 + 0.4 * Math.sin(t * 1.1));
  });
  opening(kit, lid, right + 0.1, left - 0.1);
  // Nomes na beirada cortada, que fica de frente para quem olha.
  const lip = (name: string, k: number, x: number, r: number, s = 1, a = gate(k)(x, s)) => kit.pin(name, body, x, s * Math.sin(a) * r * warp(s * a), Math.cos(a) * r * warp(s * a) + 0.012);
  // Na primeira parada cabem a beirada de cima e o sangue; na veia, também a valva.
  const s0 = big ? -1 : 1, on = valve && !lymph ? 1.9 : 0, aim = big ? (0.36 * view - 0.99) / 0.94 : Math.min(0.3, Math.max(0, (0.83 - 0.37 * view) / 0.94));
  kit.middle = [valve && !lymph ? 1.05 : 0, oy + aim, oz - sink];
  if (sinus) lip("Dura-máter", 0, 0.5, (r1 + r2) / 2, s0);
  else { lip("Túnica externa", 0, on || (big ? 0.02 : -0.55), (r1 + r2) / 2, s0); lip("Túnica média", 1, on ? 2.4 : 0.2, (r2 + r3) / 2, s0); }
  if (!vein) lip("Membrana elástica interna", 1, big ? 0.66 : -0.45, r3 + 0.004, -1);
  if (kind === "aorta") lip("Lâminas elásticas", 1, big ? 0.42 : 0.35, (r2 + r3) / 2, -1);
  lip(looks[2][0], 2, big ? -0.3 : vein && !lymph ? 0.3 : lymph ? -0.05 : 0.75, r4 * 0.99, -1, low[2] + (big ? 0.12 : 0.1));
  const pool = aim + (big ? 0.3 : 0.05);
  kit.pin(lymph ? "Linfa" : "Sangue", site, on ? 1.5 : -0.42, on ? -0.25 : pool, level(on ? -0.25 : pool) + 0.03);
  if (hinge) kit.pin(flap, body, ...hinge);
  if (radius > 6e-4 && !lymph) kit.pin("Vasos da parede", body, left - 0.35, Math.sin(0.33) * warp(0.33) * 1.02, Math.cos(0.33) * warp(0.33) * 1.02);
  return kit;
}

/** Célula: viajando junto com uma hemácia, no sangue que corre encostado no forro do vaso. Unidade: 10 µm. */
export function sangue(kind: Vessel = "arteria", flow = kind) {
  const kit = new Kit(29), rnd = kit.rnd, vein = kind === "veia", R = 0.375, L = 40;
  kit.unit = 1e-5;
  kit.haze = 24;
  kit.back = vein ? "#2b0e19" : "#431110";
  const red = vein ? "#9b2036" : "#d3242b";
  const skin = kit.matter(red, { soft: 0.55, gloss: 0.45, rough: 0.34, grain: 1.6, tone: 0.08, bump: 0.05 });
  // A hemácia que vamos abrir: de frente para nós, com a borda grossa no centro da tela.
  const own = kit.add("Hemácia", redCell(R, 48).rotateX(Math.PI / 2), skin);
  own.position.set(0, -0.262, -0.1164);
  own.frustumCulled = false;
  // O forro passa 70 µm abaixo e sobe para o fundo, do mesmo jeito que na cena de fora.
  const floor = (z: number) => -7 - 0.484 * z, sign: P3 = [-4.4, floor(-2.4) + 0.2, -2.4];
  // Nada fica entre quem olha e a hemácia do meio, nem na frente dos glóbulos brancos.
  const eye: P3 = [0.525, 0.286, 0.801], whites: [P3, number][] = [[[-2.75, 1.7, -1.5], 0.6], [[2.95, -1.9, -1.9], 0.46]], keep: [P3, number][] = [[[0, -0.26, -0.1], 0.5], ...whites, [sign, 0.3]];
  const clear = (p: P3) => keep.every(([c, r]) => { const v = [p[0] - c[0], p[1] - c[1], p[2] - c[2]], s = v[0] * eye[0] + v[1] * eye[1] + v[2] * eye[2], d = v[0] ** 2 + v[1] ** 2 + v[2] ** 2; return s < 0 ? d > (r + 0.42) ** 2 : d - s * s > (r + 0.36) ** 2; });
  const taken: P3[] = [], fill = (count: number, gap: number, spot: () => P3) => {
    const list: Item[] = [];
    for (let i = 0; i < count * 4 && list.length < count; i++) {
      const p = spot(), over = p[1] - floor(p[2]);
      // Junto do forro passam menos células: ali corre mais plasma.
      if (over < 0.55 || (over < 2.2 && rnd() < 0.5) || !clear(p) || taken.some((q) => Math.abs(q[0] - p[0]) < gap && Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) < gap)) continue;
      taken.push(p);
      list.push({ p, x: [rnd() - 0.5, rnd() - 0.5, rnd() - 0.5], c: vary("#ffffff", 0.25, rnd) });
    }
    return list;
  };
  // Perto, cada uma gira devagar no lugar; atrás, a multidão escorre; no fundo, só a massa vermelha.
  const spin = (name: string, g: T.BufferGeometry, m: T.Material, items: Item[]) => {
    const seat = items.map((it) => ({ p: it.p, w: rnd() * 6, q: new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(...it.x!).normalize()), a: new T.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize() })), mesh = kit.many(name, g, m, items);
    const q = new T.Quaternion(), mat = new T.Matrix4(), at = new T.Vector3(), one = new T.Vector3(1, 1, 1);
    kit.ticks.push((t) => {
      const push = 0.1 * Math.sin(travel(flow, t) * 0.9);
      seat.forEach((s, i) => mesh.setMatrixAt(i, mat.compose(at.set(s.p[0] + push + 0.12 * Math.sin(t * 0.4 + s.w), s.p[1] + 0.08 * Math.sin(t * 0.5 + s.w * 2), s.p[2]), q.setFromAxisAngle(s.a, t * 0.22 + s.w).multiply(s.q), one)));
      mesh.instanceMatrix.needsUpdate = true;
    });
    return mesh;
  };
  spin("Hemácia", redCell(R, 16, 5), skin, fill(225, 0.66, () => [kit.between(-14, 14), kit.between(-8.5, 9.5), kit.between(-3.2, 2.8)]));
  const back = fill(1250, 0.54, () => [kit.between(-L / 2, L / 2), kit.between(-6, 15), kit.between(-6.7, -3)]), mass = kit.many("Hemácia", redCell(R, 10, 2), kit.matter(red, { soft: 0.5, gloss: 0.35, rough: 0.4, grain: 1, tone: 0.05, bump: 0 }), back);
  const tide = brew(kit, { grain: 0.5, tone: 0.2, bump: 0, soft: 0.35, rough: 0.5 }, vein ? "#84203a" : "#bd2027", R);
  kit.add("Sangue", surface(46, 46, (u, v) => { const x = mix(-46, 46, u), y = mix(38, -38, v); return [x, y, -7 + 0.3 * Math.sin(x * 0.5) * Math.cos(y * 0.6) + 0.016 * Math.max(0, Math.hypot(x, y) - 12) ** 2]; }), tide.skin);
  kit.ticks.push((t) => {
    const gone = travel(flow, t) * 0.5, m = mass.instanceMatrix.array;
    for (let i = 0; i < back.length; i++) m[i * 16 + 12] = ((((back[i].p[0] - gone) / L + 0.5) % 1) + 1) % 1 * L - L / 2;
    mass.instanceMatrix.needsUpdate = true;
    tide.pour(-gone);
  });
  // Endotélio: uma camada só de células achatadas, compridas na direção do sangue, cada uma com o seu núcleo. O desenho se repete, e por isso pode correr sem fim.
  const long = 2.6, step = tile.long / kit.unit / long, cols = 7, span = cols * step, seeds: [number, number][] = [], ground = new T.Group();
  for (let r = -6; r <= 6; r++) {
    const jog = Array.from({ length: cols }, () => [(rnd() - 0.5) * 0.5, (rnd() - 0.5) * 0.35]);
    for (let c = -2; c <= cols + 1; c++) { const j = jog[(c + cols) % cols]; seeds.push([(c + (r % 2 ? 0.5 : 0) + j[0]) * step, (r + j[1]) * step * 0.94]); }
  }
  const plates = packed(seeds, step * 1.1, { n: 12, gap: 0.02, soft: 1 }).filter((o) => o.at[0] >= 0 && o.at[0] < span);
  ground.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3(0, 0.9, 0.436), new T.Vector3(1, 0, 0), new T.Vector3(0, 0.436, -0.9)));
  ground.scale.y = long;
  kit.root.add(ground);
  const pane = kit.joined("Endotélio", plates.map((o) => ({ g: strand(o, -0.3, 0, { dome: 0.16 }), c: vary("#ffffff", 0.1, rnd) })), kit.matter("#eda59a", { grain: 5, tone: 0.1, bump: 0.12, soft: 0.7, gloss: 0.3, rough: 0.42 }), ground);
  for (const c of [-1, 1]) kit.add("Endotélio", pane.geometry, pane.material as T.Material, ground).position.y = c * span;
  kit.many("Núcleo da célula", blob([0.1, 0.16, 0.3], 0.06, 7, 12, 8), kit.matter("#8c5fb0", { soft: 0.6, grain: 8, tone: 0.2 }), [-1, 0, 1].flatMap((c) => plates.map((o): Item => ({ p: [0.1, o.at[0] + c * span, o.at[1]] }))), ground);
  kit.ticks.push((t) => { ground.position.set(-((travel(flow, t) * 1.1) % (span * long)), -7, 0); });
  const bits = spin("Plaqueta", blob([0.13, 0.05, 0.12], 0.2, 3, 12, 8), kit.matter("#d8b9e4", { grain: 18, tone: 0.3, bump: 0.3, soft: 0.7 }), fill(60, 0.4, () => [kit.between(-9, 9), kit.between(-6, 6), kit.between(-2.6, 1.4)]));
  // Glóbulos brancos: neutrófilo com núcleo em gomos e linfócito com núcleo redondo.
  const white = (name: string, p: P3, r: number, lobes: P3[], nr: number, tint: string) => {
    const g = new T.Group();
    g.position.set(...p);
    kit.root.add(g);
    const coat = kit.add(name, blob([r, r, r], 0.05, p[0], 40, 28), kit.matter(tint, { alpha: 0.6, soft: 1, rough: 0.3, gloss: 0.35, grain: 4, bump: 0.3, tone: 0.1 }), g);
    coat.renderOrder = 3;
    kit.many("Núcleo da célula", blob([nr, nr * 0.86, nr * 0.86], 0.1, 5, 18, 12), kit.matter("#5f38a0", { grain: 12, tone: 0.35, bump: 0.35, soft: 0.6 }), lobes.map((l) => ({ p: l })), g);
    const grains: Item[] = Array.from({ length: name === "Neutrófilo" ? 170 : 26 }, () => { const u = rnd() * 2 - 1, a = rnd() * 6.283, q = r * 0.88 * Math.cbrt(0.3 + 0.7 * rnd()), w = Math.sqrt(1 - u * u); return { p: [q * w * Math.cos(a), q * u, q * w * Math.sin(a)] as P3, s: 0.02 + rnd() * 0.012 }; });
    kit.many("Grânulos", new T.SphereGeometry(1, 6, 5), kit.matter("#d98aa8", { soft: 0.6 }), grains, g);
    kit.ticks.push((t) => { g.rotation.set(t * 0.07, t * 0.1 + p[0], 0); g.position.x = p[0] + 0.08 * Math.sin(t * 0.21 + p[1]); });
  };
  white("Neutrófilo", whites[0][0], 0.6, [[-0.24, 0.1, 0.08], [-0.05, -0.17, 0.12], [0.21, -0.02, 0.06], [0.12, 0.26, -0.08]], 0.18, "#f6e4df");
  white("Linfócito", whites[1][0], 0.46, [[0.03, 0, 0.02]], 0.36, "#d6e4f4");
  kit.mark("Hemácia", 0.02, -0.55, -0.02);
  kit.mark("Neutrófilo", -2.6, 2.1, -1.2);
  kit.mark("Linfócito", 2.95, -1.5, -1.7);
  kit.mark("Plasma", 1.25, 0.75, 0.2);
  kit.mark("Endotélio", ...sign);
  kit.follow("Plaqueta", bits, -1.6, -1.6, 0);
  return kit;
}

/** Face de uma hemácia (raio 37,5) cortada na altura `x`, com o eixo em Z. */
function section(x: number, u: number, v: number): P3 {
  const R = 37.4, w = Math.sqrt(Math.max(0, R * R - x * x)), y = -w * Math.cos(u * Math.PI), q = Math.min(1, Math.hypot(x, y) / R);
  return [x, y, ((v * 2 - 1) * 0.5 * Math.sqrt(Math.max(0, 1 - q * q)) * (0.81 + 7.83 * q * q - 4.39 * q ** 4) * R) / 3.91];
}

/** Quatro partes encostadas, como na hemoglobina. */
function lobes(far: number, make: (x: number, y: number, z: number) => T.BufferGeometry) {
  const parts = [[1, 1, 1], [-1, -1, 1], [-1, 1, -1], [1, -1, -1]].map(([x, y, z]) => make(x, y, z).translate(x * far, y * far, z * far)), g = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  return g;
}

/** Dentro da hemácia: um saco cheio de hemoglobina. Unidade: 100 nm. */
export function hemacia(kind: Vessel = "arteria") {
  const kit = new Kit(37), rnd = kit.rnd, vein = kind === "veia", R = 37.5;
  kit.unit = 1e-7;
  kit.haze = 110;
  kit.back = vein ? "#501729" : "#7b1c1b";
  // O centro da tela cai dentro da borda grossa, um pouco abaixo da membrana.
  const cy = -26.2, thick = (y: number) => { const q = Math.min(1, Math.abs(y - cy) / R); return (0.5 * Math.sqrt(1 - q * q) * (0.81 + 7.83 * q * q - 4.39 * q ** 4) * R) / 3.91; }, cz = 0.66 - thick(0), top = (y: number) => cz + thick(y), red = vein ? "#9b2036" : "#d0252c";
  const half = kit.add("Membrana da hemácia", redCell(R, 72).rotateX(Math.PI / 2), kit.matter(red, { soft: 0.55, gloss: 0.4, rough: 0.36, grain: 0.35, tone: 0.1, bump: 0.08, pebble: [0.5, 0.07, 0.04] }));
  half.position.set(0, cy, cz);
  const lidG = new T.Group();
  kit.root.add(lidG);
  lidG.add(half);
  opening(kit, lidG, 40, 0);
  // `opening` some com a tampa no fim; aqui a metade de trás tem de ficar.
  kit.lids.push(() => { lidG.visible = true; });
  // A face cortada acompanha a tampa enquanto ela se abre.
  const cut = kit.add("Hemoglobina", surface(200, 1, (u, v) => section(0, u, v)), kit.matter(vein ? "#8d1f35" : "#c92a2e", { both: true, grain: 5, tone: 0.3, bump: 0.25, pebble: [0.072, 1, 0.6], soft: 0.3, rough: 0.9 }));
  cut.position.set(0, cy, cz);
  cut.frustumCulled = false;
  const edge = cut.geometry.attributes.position as T.BufferAttribute;
  kit.lids.push((k) => {
    const x = mix(R - 0.05, 0, k);
    for (let i = 0; i <= 200; i++) for (const v of [0, 1]) { const p = section(x, i / 200, v); edge.setXYZ(i * 2 + v, p[0] - 0.05, p[1], p[2]); }
    edge.needsUpdate = true;
  });
  // Hemoglobinas de verdade perto do centro.
  const beads: Item[] = [], plain: Item[] = [], step = 0.068;
  honeycomb(0.85, 0.85, step, 0.25, rnd).forEach(([y, z]) => {
    const d = Math.hypot(y, z);
    if (d > 0.85 || z > top(y) - 0.14) return;
    for (let l = 0; l < (d < 0.42 ? 3 : 2); l++) (d < 0.42 && !l ? beads : plain).push({ p: [-0.012 - l * 0.058 + (rnd() - 0.5) * 0.02 - (d < 0.02 ? 0 : 0.012), y + (l % 2) * step * 0.5, z + (l % 2) * step * 0.29], spin: rnd() * 6, x: [rnd() - 0.5, rnd() - 0.5, rnd() - 0.5], c: vary("#ffffff", 0.35, rnd) });
  });
  const clump = kit.matter(vein ? "#a02a40" : "#dd3a36", { grain: 30, tone: 0.1, soft: 0.5 });
  kit.crowd("Hemoglobina", (fine) => lobes(0.0125, (x, y, z) => blob([0.0192, 0.0184, 0.0188], 0.12, x + 2 * y + z, fine ? 8 : 5, fine ? 6 : 4)), clump, beads, 0.2);
  kit.many("Hemoglobina", new T.SphereGeometry(0.031, 5, 4), clump, plain);
  // Membrana de verdade: duas camadas de gordura, com proteínas e a rede que dá elasticidade.
  const heads: Item[] = [], tails: Item[] = [];
  for (let y = -1.5; y <= 1.5; y += 0.0085) for (let j = 0; j < (Math.abs(y) < 0.75 ? 3 : 2); j++) {
    const x = -0.004 - j * 0.0085 + (rnd() - 0.5) * 0.002, z = top(y);
    heads.push({ p: [x, y, z] }, { p: [x, y, z - 0.044] });
    if (j < 2 && Math.abs(y) < 0.9) tails.push({ p: [x, y, z - 0.012], x: [0, 0, 1] }, { p: [x, y, z - 0.032], x: [0, 0, 1] });
  }
  kit.crowd("Fosfolipídio", (fine) => new T.SphereGeometry(0.0046, 5, fine ? 4 : 3), kit.matter("#f3c76a", { soft: 0.5, tone: 0 }), heads, 0.9);
  kit.many("Cauda de gordura", new T.CylinderGeometry(0.0016, 0.0016, 0.017, 4, 1, true).rotateZ(Math.PI / 2), kit.matter("#e9dcc0", { soft: 0.4, tone: 0 }), tails);
  kit.many("Proteína da membrana", blob([0.04, 0.034, 0.046], 0.2, 4, 10, 8), kit.matter("#8fb4e8", { grain: 40, bump: 0.3, soft: 0.5 }), [...[-2.05, -1.25, -0.62, 0.34, 0.92, 1.7], ...Array.from({ length: 34 }, (_, i) => (i < 20 ? -2.7 - i * 0.62 : 2.5 + (i - 20) * 0.58) + 0.2 * Math.sin(i * 7))].map((y) => ({ p: [-0.02, y, top(y) - 0.022] })));
  kit.joined("Espectrina", Array.from({ length: 36 }, (_, i) => {
    const y = -6.8 + i * 0.38;
    return { g: tube(Array.from({ length: 20 }, (_, k): P3 => { const f = y + (k / 19) * 0.44; return [-0.02 - 0.012 * Math.cos(k * 1.18), f, top(f) - 0.085 - 0.018 * Math.sin(k * 1.05 + i)]; }), 0.0055, 5) };
  }), kit.matter("#7fd3a7", { soft: 0.6, grain: 40 }));
  // A mesma membrana, daí em diante, em volta da célula inteira: duas linhas, uma para cada camada.
  const loop = [...Array.from({ length: 90 }, (_, i): P3 => { const y = cy + R * Math.sin(mix(Math.asin((1.48 - cy) / R), Math.PI / 2, i / 89)); return [-0.004, y, cz + thick(y)]; }), ...Array.from({ length: 90 }, (_, i): P3 => { const y = cy + R * Math.sin(mix(Math.PI / 2, -Math.PI / 2, i / 89)); return [-0.004, y, cz - thick(y)]; }).slice(1), ...Array.from({ length: 90 }, (_, i): P3 => { const y = cy + R * Math.sin(mix(-Math.PI / 2, Math.asin((-1.48 - cy) / R), i / 89)); return [-0.004, y, cz + thick(y)]; }).slice(1)];
  kit.joined("Fosfolipídio", skinLine(loop, 0.02), kit.matter("#f3c76a", { soft: 0.5, tone: 0 }));
  // Em volta, o plasma e as vizinhas, do mesmo tamanho.
  kit.many("Hemácia", redCell(R, 32, 8), kit.matter(vein ? "#8f2036" : "#cb2a2d", { soft: 0.5, gloss: 0.35, rough: 0.4, grain: 0.12, tone: 0.08 }), ([[[26, -34, -62], [0.5, 0.35, 1]], [[70, 30, -95], [1, 0.3, 0.4]], [[10, 48, -84], [0.2, 1, 0.5]], [[-46, 34, -74], [0.3, 1, 0.5]], [[112, -22, -132], [0.6, 1, 0.5]], [[60, -92, -112], [0.5, 1, 0.4]], [[42, 96, -140], [1, 0.4, 0.8]], [[146, 62, -172], [0.4, 0.5, 1]], [[-92, -40, -78], [0.4, 1, 0.9]], [[-78, 34, -34], [1, 0.4, 0.2]]] as [P3, P3][]).map(([p, x]) => ({ p, x, c: vary("#ffffff", 0.14, rnd) })));
  kit.mark("Membrana da hemácia", 0, 1.1, top(1.1));
  kit.mark("Espectrina", 0, -0.7, top(-0.7) - 0.09);
  kit.mark("Hemoglobina", 0.02, -1.9, -3.4);
  return kit;
}

/** Molécula: a hemoglobina medida por raios X (2DN2). Unidade: 1 nm. */
export async function hemoglobina(kind: Vessel = "arteria") {
  const all = await crystal("2DN2"), kit = new Kit(43), rnd = kit.rnd, vein = kind === "veia";
  kit.unit = 1e-9;
  kit.haze = 34;
  kit.back = vein ? "#4a1626" : "#611a1c";
  const irons = all.filter((a) => a.element === "FE"), center = irons.reduce((v, a) => v.add(point(a)), new T.Vector3()).multiplyScalar(1 / irons.length);
  const iron = irons.find((a) => a.chain === "B") ?? irons[0], out = point(iron).sub(center).normalize();
  // A borda do heme aponta para fora da proteína: é por ela que olhamos.
  const heme = all.filter((a) => a.residue === "HEM" && a.chain === iron.chain), edge = heme.filter((a) => /^(CGA|CGD|O1A|O2A|O1D|O2D)$/.test(a.name)).reduce((v, a) => v.add(point(a).sub(point(iron))), new T.Vector3()).normalize();
  const face = edge.clone().add(out.multiplyScalar(0.4)).normalize(), flat = new T.Vector3();
  const n = (name: string) => point(heme.find((a) => a.name === name)!);
  flat.crossVectors(n("NA").sub(n("NC")), n("NB").sub(n("ND"))).normalize();
  const side = flat.clone().cross(face).normalize(), up = face.clone().cross(side).normalize();
  const atoms = settle(all, point(iron), side, up).map((a) => ({ ...a, p: a.p.map((v) => v / 10) as P3 }));
  const ball = new T.SphereGeometry(0.178, 8, 6), plain = new T.SphereGeometry(0.184, 7, 5), back = new T.SphereGeometry(0.2, 4, 3), tints: Record<string, string> = { A: "#e98a78", B: "#d8657d", C: "#f0a184", D: "#c9799f" };
  const mid = settle([{ ...iron, x: center.x, y: center.y, z: center.z }], point(iron), side, up)[0].p.map((v) => v / 10) as P3;
  const front = new T.Group();
  kit.root.add(front);
  // Do lado de cá os átomos são redondos; do lado de lá, mais simples; os do miolo, longe do heme, ninguém vê.
  const facing = (p: P3) => (p[0] - mid[0]) * 0.64 + (p[1] - mid[1]) * 0.34 + (p[2] - mid[2]) * 0.69, core = (p: P3) => Math.hypot(p[0] - mid[0], p[1] - mid[1], p[2] - mid[2]) < 1.7 && Math.hypot(...p) > 1.6;
  const isFront = (p: P3) => p[2] > -0.25 && Math.hypot(p[0], p[1]) < 1.25;
  for (const chain of ["A", "B", "C", "D"]) {
    const list = atoms.filter((a) => a.chain === chain && a.residue !== "HEM"), name = chain === "A" || chain === "C" ? "Globina alfa" : "Globina beta";
    const mat = kit.matter(tints[chain], { grain: 3, tone: 0.08, bump: 0, soft: 0.55, rough: 0.42 }), items = (f: boolean, see = (_: P3) => true) => list.filter((a) => isFront(a.p) === f && see(a.p)).map((a): Item => ({ p: a.p, c: vary("#ffffff", 0.14, rnd) }));
    const near = (p: P3) => Math.hypot(...p) < 1.9;
    for (const [shape, see] of [[ball, near], [plain, (p: P3) => !near(p) && !core(p) && facing(p) > -0.3], [back, (p: P3) => !near(p) && !core(p) && facing(p) <= -0.3]] as const) { const some = items(false, see); if (some.length) kit.many(name, shape, mat, some); }
    for (const [shape, list] of [[ball, items(true, (p) => Math.hypot(p[0], p[1]) < 0.8)], [plain, items(true, (p) => Math.hypot(p[0], p[1]) >= 0.8)]] as const) if (list.length) kit.many(name, shape, mat, list, front);
  }
  const hemes = atoms.filter((a) => a.residue === "HEM");
  kit.many("Heme", ball, kit.matter(vein ? "#8b1130" : "#ff2d1f", { glow: 0.35, tone: 0, soft: 0.6 }), hemes.filter((a) => a.element !== "FE").map((a) => ({ p: a.p, s: 0.86 })));
  kit.many("Ferro", new T.SphereGeometry(0.15, 18, 14), kit.matter("#ffb23e", { glow: 0.5, tone: 0, gloss: 0.5 }), hemes.filter((a) => a.element === "FE").map((a) => ({ p: a.p })));
  // Vizinhas apertadas e água em volta.
  const around: Item[] = [];
  for (let layer = 0; layer < 4; layer++) for (const [a, b] of honeycomb(layer ? 74 : 60, 46, 6.7, 0.25, rnd)) {
    // A pilha recua para os lados e abre espaço na frente da que vamos ver.
    const p: P3 = [mid[0] + a + (layer % 2) * 3.3, mid[1] + b + (layer % 2) * 1.9, mid[2] + 1.5 - layer * 5.6 - 0.02 * a + (rnd() - 0.5) * 1.4], d = Math.hypot(p[0] - mid[0], p[1] - mid[1], p[2] - mid[2]);
    if (d > 6.1 && !(layer === 0 && p[0] > mid[0] - 1 && p[0] < mid[0] + 16 && Math.abs(b) < 9)) around.push({ p, x: [rnd() - 0.5, rnd() - 0.5, rnd() - 0.5], c: vary("#ffffff", 0.2, rnd) });
  }
  const skin = kit.matter(vein ? "#93304a" : "#d5443f", { pebble: [0.42, 0.7, 0.35], soft: 0.45, grain: 1, tone: 0.1 }), away = (i: Item) => { const d = Math.hypot(...i.p); return i.p[2] < mid[2] - 7 || d > 38 ? 2 : d < 17 ? 0 : 1; };
  // As de trás só aparecem nas frestas, e as de longe são pequenas: vão com menos detalhe.
  for (const [k, w, h] of [[0, 9, 6], [1, 6, 4], [2, 4, 3]]) { const list = around.filter((i) => away(i) === k); if (list.length) kit.many("Hemoglobina", lobes(1.2, (x, y, z) => blob([1.88, 1.78, 1.83], 0.12, x + 2 * y + z, w, h)), skin, list); }
  // Oxigênio passeando: dois átomos por molécula.
  const o2 = new T.CapsuleGeometry(0.15, 0.12, 4, 9).rotateZ(Math.PI / 2);
  const gas = kit.many("Oxigênio (O₂)", o2, kit.matter("#ff5b4a", { glow: 0.35, tone: 0, gloss: 0.5 }), Array.from({ length: vein ? 10 : 34 }, () => ({ p: [0, 0, 0] as P3 })));
  const seat = Array.from({ length: gas.count }, () => [rnd() * 6, kit.between(3.4, 9), rnd() * 6, rnd() * 6]), mat = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), at = new T.Vector3(), one = new T.Vector3(1, 1, 1);
  kit.ticks.push((t, k) => {
    seat.forEach(([a, r, b, c], i) => {
      at.set(mid[0] + Math.cos(a + t * 0.12) * r * 1.3, mid[1] + Math.sin(b + t * 0.17) * r * 0.8, mid[2] + 2 + Math.sin(a + t * 0.12) * r * 0.5);
      gas.setMatrixAt(i, mat.compose(at, q.setFromEuler(e.set(t * 0.8 + c, t + a, 0)), one));
    });
    gas.instanceMatrix.needsUpdate = true;
    // A proteína se abre na frente do heme.
    const s = 1 - smooth((k - 0.3) / 0.35);
    front.visible = s > 0.02;
    front.position.z = (1 - s) * 2.2;
    front.scale.setScalar(Math.max(0.02, s));
  });
  kit.mark("Globina alfa", mid[0] - 1.6, mid[1] + 1.9, mid[2] + 2);
  kit.mark("Globina beta", 1.3, 1.5, 0.3);
  kit.mark("Heme", 0.35, 0.05, 0.3);
  kit.mark("Ferro", 0, 0, 0.1);
  return kit;
}

/** Átomos: o heme com o ferro no centro e o oxigênio encaixando. Unidade: 1 Å. */
export async function heme(kind: Vessel = "arteria") {
  const all = await crystal("2DN2"), kit = new Kit(47), vein = kind === "veia";
  kit.unit = 1e-10;
  kit.haze = 24;
  kit.back = "#120b12";
  const ring = all.filter((a) => a.residue === "HEM" && a.chain === "B"), iron = ring.find((a) => a.element === "FE")!, get = (n: string) => point(ring.find((a) => a.name === n)!);
  const x = get("NA").sub(get("NC")), y = get("NB").sub(get("ND")), his = all.filter((a) => a.chain === "B" && a.number === 92 && a.residue === "HIS"), far = all.filter((a) => a.chain === "B" && a.number === 63 && a.residue === "HIS");
  // Eixo Y: do lado da histidina que segura o ferro para o lado do oxigênio.
  const normal = x.clone().cross(y).normalize(), mid = get("NA").add(get("NB")).add(get("NC")).add(get("ND")).multiplyScalar(0.25);
  if (normal.dot(point(his.find((a) => a.name === "NE2")!).sub(mid)) > 0) normal.negate();
  // O anel fica inclinado para nós, para dar para ver o ferro no meio dele.
  const lean = 0.62, across = x.clone().normalize().cross(normal), upward = normal.clone().multiplyScalar(Math.cos(lean)).addScaledVector(across, -Math.sin(lean));
  const put = (list: typeof all) => settle(list, mid, x, upward).map((a) => ({ e: a.e, name: a.name, p: a.p }));
  const flat = put(ring.filter((a) => a !== iron)), hold = put(his), gate = put(far), fe = put([iron])[0];
  molecule(kit, flat, { tint: "#7a5a50" });
  const moving = new T.Group();
  kit.root.add(moving);
  molecule(kit, hold, { tint: "#4f7a72", parent: moving });
  molecule(kit, gate, { tint: "#4f7a72" });
  const metal = kit.add("Ferro", new T.SphereGeometry(0.78, 32, 24), kit.matter("#ef6a2a", { gloss: 0.6, rough: 0.3, tone: 0, glow: 0.15 }), moving);
  metal.position.set(...fe.p);
  const ligands = flat.filter((a) => /^N[ABCD]$/.test(a.name)).map((a): [P3, P3] => [a.p, fe.p]);
  dashes(kit, "Ligação com o ferro", [...ligands, [hold.find((a) => a.name === "NE2")!.p, fe.p]], "#ffd9a0");
  // O₂: ilustração sobre a estrutura medida sem oxigênio. Fe–O 1,8 Å; O–O 1,24 Å; ângulo perto de 156°.
  const gas = new T.Group(), oxy = kit.matter("#ff4c3d", { gloss: 0.6, rough: 0.28, tone: 0, glow: 0.12 });
  const above = new T.Group();
  above.rotation.x = lean;
  kit.root.add(above);
  above.add(gas);
  kit.many("Oxigênio (O₂)", new T.SphereGeometry(0.5, 26, 18), oxy, [{ p: [0, 0, 0] }, { p: [0.5, 1.13, 0.05] }], gas);
  kit.many("Oxigênio (O₂)", new T.CylinderGeometry(0.16, 0.16, 1.24, 12), oxy, [{ p: [0.25, 0.565, 0.025], x: [1.13, -0.5, 0] }], gas);
  kit.ticks.push((t, k) => {
    const f = (t / 9) % 1, on = vein ? 1 - smooth((f - 0.25) / 0.3) * (f < 0.85 ? 1 : 1 - smooth((f - 0.85) / 0.15)) : smooth((f - 0.12) / 0.22) * (1 - smooth((f - 0.86) / 0.14));
    const hold2 = Math.max(on, smooth((k - 0.7) / 0.2));
    // Sem oxigênio o ferro fica um pouco fora do anel; com oxigênio ele entra no plano.
    moving.position.set(0, -fe.p[1] * hold2 * 0.92, -fe.p[2] * hold2 * 0.92);
    gas.position.set(mix(5.5, 0.02, hold2), mix(8, 1.8, hold2), mix(5, 0, hold2));
    gas.rotation.z = (1 - hold2) * 2 + 0.05 * Math.sin(t * 5);
  });
  kit.pin("Ferro", metal, 0, 0, 0.7);
  kit.pin("Oxigênio (O₂)", gas, 0.4, 0.9, 0.4);
  kit.mark("Nitrogênio", ...flat.find((a) => a.name === "NA")!.p);
  kit.pin("Histidina", moving, ...hold.find((a) => a.name === "CG")!.p);
  kit.mark("Heme", ...flat.find((a) => a.name === "CHC")!.p);
  return kit;
}
