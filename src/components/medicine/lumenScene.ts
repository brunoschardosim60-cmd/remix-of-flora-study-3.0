import * as T from "three";
import {
  airflowAt,
  angleOf,
  bloodPush,
  breathAt,
  cardiac,
  contraction,
  insideOpening,
  landmarkPoint,
  openingRim,
  pointOn,
  prepareRoute,
  pumpAt,
  relaxAt,
  ringWall,
  squeezeAt,
  startAt,
  valveOpen,
  vectorOf,
  wallColor,
  wallRadius,
  waveEdge,
  type Annex,
  type Cargo,
  type Feature,
  type Dir,
  type FlowState,
  type Landmark,
  type LumenRoute,
  type Mode,
  type PreparedRoute,
  type Region,
  type Room,
} from "./lumenRoutes";
import { boreSleeve, boresOf, insideBore, SLEEVE_SIGHT } from "./lumenBore";
import { insideRoom, roomSwell, stretched, urineLevel } from "./lumenRoom";
import { contentName, partAt, readName } from "./lumenNames";
import { bounce, chewAt, plate, swallowLoop } from "./lumenLoad";
import { lookBehind, riseOf } from "./lumenLook";
import { colliculusShape } from "./lumenColliculus";
import { larynxCollar } from "./lumenLarynx";
import { hiddenInMouth, mouthPieces, withJaw, jawHinge } from "./lumenMouth";
import { lumenSound } from "./lumenSound";
import { closesIn, stepCells, type Barrier, type Cell } from "./lumenCells";
import { leafAt, leafPoint, valveLeaves, valveReach, valvesOf, type Valve } from "./lumenValve";
import { blushAt, doorMargin, doorPatch, doorsOf } from "./lumenDoor";
import { sacWall } from "./lumenSac";
import { closeSeam, lump, mix, painted, sheet, smooth, tuftLoops } from "./lumenShapes";
import {
  FUR_BUDGET,
  FUR_FAR,
  FUR_NEAR,
  createFurLayer,
  createFurScratch,
  detailedFinger,
  fillFurRing,
  baldAt,
  furGrown,
  furHalf,
  furMaterial,
  simpleFinger,
  updateFurLayer,
  type VilliFeature,
} from "./lumenFur";

/** `sign`: placa maior, com uma frase embaixo do nome. `soft`: nome do próprio trecho, mais discreto. */
export type LumenLabel = { name: string; x: number; y: number; sign?: string; soft?: boolean };
/** O que a pessoa tocou: o nome da estrutura e o trecho em que ela está. */
export type LumenPick = { name: string; region: string };
export type LumenFrame = {
  s: number;
  length: number;
  stop: number;
  /** A câmera está voltando pelo mesmo caminho. */
  back: boolean;
  /** Chegou ao fim (ou, na ida e volta, de novo ao começo). */
  done: boolean;
  /** Sentido do ar: 1 entrando, -1 saindo. */
  air: number;
  beat: number;
  labels: LumenLabel[];
  /** Onde está, na tela, a estrutura tocada. */
  pin?: { x: number; y: number };
  /** A câmera está olhando para trás. */
  behind: boolean;
};

const RADIAL = 96;
/** Anéis por pedaço de parede. Os pedaços são feitos perto da câmera e descartados longe. */
const SPAN = 48;
const up = {
  posterior: new T.Vector3(0, 0, -1),
  anterior: new T.Vector3(0, 0, 1),
  inferior: new T.Vector3(0, -1, 0),
  superior: new T.Vector3(0, 1, 0),
  right: new T.Vector3(-1, 0, 0),
  left: new T.Vector3(1, 0, 0),
};

/** Textura de mucosa com capilares finos. Desenhada repetida nas bordas para não deixar emenda. */
let mucosaCanvas: HTMLCanvasElement | undefined;
function mucosaTexture() {
  // O desenho é o mesmo em todos os trajetos: feito uma vez, a troca de caminho não trava.
  mucosaCanvas ??= drawMucosa();
  const texture = new T.CanvasTexture(mucosaCanvas);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.colorSpace = T.NoColorSpace;
  texture.anisotropy = 4;
  return texture;
}
function drawMucosa() {
  const size = 512,
    canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const g = canvas.getContext("2d")!;
  // Mapa de dados linear. R é a altura, G é o pigmento e B é a rede capilar.
  // O relevo não acompanha o desenho dos vasos, evitando sulcos artificiais.
  g.fillStyle = "#000";
  g.fillRect(0, 0, size, size);
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const tile = (count: number) => {
    const values = Float32Array.from({ length: count * count }, () => rand() - .5);
    const ease = (v: number) => v * v * (3 - 2 * v);
    return (x: number, y: number) => {
      const sx = x * count / size, sy = y * count / size;
      const i = Math.floor(sx), j = Math.floor(sy);
      const u = ease(sx - i), v = ease(sy - j);
      const line = (row: number) => values[row * count + i] * (1 - u) + values[row * count + (i + 1) % count] * u;
      return line(j) * (1 - v) + line((j + 1) % count) * v;
    };
  };
  const low = tile(6), medium = tile(19), grain = tile(62), pores = tile(184);
  g.lineCap = "round";
  function branch(x: number, y: number, angle: number, width: number, depth: number) {
    const n = 8 + depth * 5;
    for (let j = 0; j < n; j++) {
      angle += (rand() - .5) * .58;
      const x1 = x + Math.cos(angle) * 7, y1 = y + Math.sin(angle) * 7;
      const r = width * (1 - j / n * .69);
      for (const offsetX of [-size, 0, size]) for (const offsetY of [-size, 0, size]) {
        const px = x + offsetX, py = y + offsetY;
        if (px < -18 || px > size + 18 || py < -18 || py > size + 18) continue;
        g.beginPath();
        g.moveTo(px, py);
        g.lineTo(x1 + offsetX, y1 + offsetY);
        g.lineWidth = r * 3.4;
        g.strokeStyle = "rgba(0,0,255,.10)";
        g.stroke();
        g.lineWidth = r;
        g.strokeStyle = "rgba(0,0,255,.53)";
        g.stroke();
      }
      x = x1; y = y1;
      if (depth && (j === 4 || j === 11))
        branch(x, y, angle + (j === 4 ? .77 : -.64), width * .59, depth - 1);
    }
  }
  for (let i = 0; i < 10; i++) branch(rand() * size, rand() * size, rand() * Math.PI * 2, 1.45 + rand() * 1.35, 2);
  const pixels = g.getImageData(0, 0, size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const k = (y * size + x) * 4;
    const a = low(x, y), b = medium(x, y), c = grain(x, y), d = pores(x, y);
    pixels.data[k] = 128 + 56 * b + 65 * c + 40 * d;
    pixels.data[k + 1] = 128 + 130 * a + 65 * b + 44 * c + 16 * d;
  }
  g.putImageData(pixels, 0, 0);
  return canvas;
}


// ───────────── Ondas na parede ─────────────

type Wave = Extract<Feature, { kind: "peristalsis" | "segments" }>;
const waveOf = (region: Region) => region.features?.find((f): f is Wave => f.kind === "peristalsis" || f.kind === "segments");
/**
 * As ondas são feitas na placa de vídeo: cada ponto é puxado para o centro do anel. Assim a parede inteira
 * se mexe em todos os quadros sem refazer a malha. A conta é a mesma de `squeezeAt`.
 * `move` = profundidade, largura, espaço entre ondas e velocidade (negativa: segmentação; espaço 0: respiração).
 */
const waves = `
uniform float uTime;
uniform float uBreath;
float squeeze(float s, vec4 move) {
  if (move.z <= 0.0) return -move.x * uBreath;
  if (move.w < 0.0) {
    float k = floor(s / move.z + 0.5);
    float d = (s - k * move.z) / move.y;
    return move.x * exp(-d * d) * max(0.0, sin(-uTime * move.w + k * 3.14159265));
  }
  float ahead = mod(s - uTime * move.w, move.z);
  float near = min(ahead, move.z - ahead) / move.y;
  return move.x * exp(-near * near);
}
`;

const probe = new T.Vector3(),
  probeColor = new T.Color();

/** Células em cada volta do túbulo naquele anel: poucas e largas onde são achatadas; 0 onde a parede não é um mosaico. */
const FLAT_AROUND = 9;
export function cellsOf(P: PreparedRoute, ring: PreparedRoute["rings"][number] | undefined) {
  const f = ring && P.route.regions[ring.region].features?.find((x): x is Extract<Feature, { kind: "cells" }> => x.kind === "cells");
  return f ? (ring!.u < (f.flat ?? 0) ? FLAT_AROUND : f.around) : 0;
}
/**
 * Desenho da parede naquele anel, por volta: relevo, células por volta, fileira e volta.
 * Onde há vilosidades o segundo número é negativo: quanto a parede embaixo delas mostra o tapete. Onde o tipo de célula muda, o relevo some.
 */
export function skinRing(P: PreparedRoute, i: number, villusOf: (VilliFeature | undefined)[]): ((turn: number) => [number, number, number, number]) | undefined {
  const ring = P.rings[i],
    n = cellsOf(P, ring);
  if (villusOf[ring.region]) {
    const grown = furGrown(P, i, villusOf),
      bald = baldAt(P, i);
    return (turn) => [0, -grown * (bald ? smooth((bald(turn * Math.PI * 2) - 0.86) / 0.2) : 1), 0, turn];
  }
  if (!n) return;
  const same = cellsOf(P, P.rings[i - 1] ?? ring) === n && cellsOf(P, P.rings[i + 1] ?? ring) === n;
  return (turn) => [same ? 1 : 0, n, ring.s / (n === FLAT_AROUND ? 0.27 : 0.085), turn];
}

/** Partículas de cada função: tamanho, cor e brilho. */
const flowLook = {
  air: { radius: 0.006, color: "#dff3ff", emissive: "#6c8fa6", opacity: 0.42, count: 110 },
  urine: { radius: 0.02, color: "#f2cf5b", emissive: "#6e5410", opacity: 0.85, count: 150 },
  blood: { radius: 0.05, color: "#ffffff", emissive: "#000000", opacity: 1, count: 230 },
  bile: { radius: 0.016, color: "#9a9a32", emissive: "#3b3a08", opacity: 0.9, count: 140 },
  csf: { radius: 0.014, color: "#d6efff", emissive: "#5d86a6", opacity: 0.6, count: 150 },
} as const;
type Stream = keyof typeof flowLook;

/** Espaço entre hemácias em fila no capilar (cm): sempre maior que 1,2× o comprimento de uma. */
export const SINGLE_GAP = 0.62;
const SINGLE_STRIDE = 11;
const SINGLE_COUNT = Math.ceil(flowLook.blood.count / SINGLE_STRIDE);

/** Posição ao longo do tubo de uma hemácia na fila do capilar. */
export function singleFileS(slot: number, count: number, lo: number, offset: number, gap = SINGLE_GAP) {
  const base = Math.floor((lo - offset) / gap);
  const k = base + ((((slot - base) % count) + count) % count);
  return offset + k * gap;
}

/** Velocidade natural da viagem: num tubo largo a câmera anda mais, para a parede passar no mesmo ritmo. */
export const cruise = (region: Region, r: number) => region.speed ?? Math.min(2.2, Math.max(0.75, 0.5 + 0.75 * r));

export function lumenScene(
  canvas: HTMLCanvasElement,
  route: LumenRoute,
  report: (frame: LumenFrame) => void,
  start?: string | number | null,
  options: { back?: boolean; onPick?: (pick: LumenPick | undefined) => void } = {},
) {
  const P: PreparedRoute = prepareRoute(route);
  const floor = 0.05;
  const renderer = new T.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(1.5, devicePixelRatio));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.outputColorSpace = T.SRGBColorSpace;
  const scene = new T.Scene();
  scene.background = new T.Color("#050304");
  scene.fog = new T.FogExp2("#050304", 0.07);
  const camera = new T.PerspectiveCamera(80, 1, 0.004, 60);
  const vascular = route.mode === "blood";
  const lamp = new T.PointLight("#ffebdc", .64, 0, 1.65);
  const fill = new T.PointLight(vascular ? "#ffc3b7" : "#ffddd2", .58, 0, 0);
  // Cone amplo com penumbra. A luz acompanha inclusive a rotação livre da câmera.
  const beam = new T.SpotLight("#fff2e6", 2.2, 14, .98, .84, .7);
  beam.position.set(-.035, .018, 0);
  beam.target.position.set(.08, -.04, -3);
  camera.add(lamp, fill, beam, beam.target);
  lamp.position.set(-.035, .04, .02);
  fill.position.set(.15, -.09, -.18);
  const sky = new T.HemisphereLight("#ffede5", "#e1a397", .28);
  scene.add(camera, sky);

  const map = mucosaTexture();
  const clock = { uTime: { value: 0 }, uBreath: { value: 0 } };
  // Na saída do corpo, a parede perto da boca recebe luz do dia e suaviza a borda até o tom da abertura.
  const exit = (() => {
    if (!route.opensOut) return;
    const ring = P.rings[P.rings.length - 1],
      base = new T.Color(route.regions[ring.region].color);
    const slit = route.regions[ring.region].features?.find((f): f is Extract<Feature, { kind: "slit" }> => f.kind === "slit");
    // Na fenda só a beira dos lábios clareia; o resto da parede continua rosado.
    const pucker = route.regions[ring.region].features?.find((f): f is Extract<Feature, { kind: "pucker" }> => f.kind === "pucker");
    // A luz de fora atravessa a beirada fina da mucosa: ela acende em rosa vivo, não em branco.
    const rim = slit ? base.clone().multiply(new T.Color(0.95, 0.6, 0.5)) : base.clone().multiply(new T.Color(0.6, 0.42, 0.36));
    return { pos: ring.c.clone(), dir: ring.t.clone(), rad: ring.r, glow: pucker ? ring.r * pucker.open * 2 : ring.r, rim, slit, pucker };
  })();
  const exitUniforms = {
    uExitPos: { value: exit ? exit.pos : new T.Vector3() },
    uExitDir: { value: exit ? exit.dir : new T.Vector3(0, 0, 1) },
    uExitRad: { value: exit ? exit.glow : 0 },
    uExitRim: { value: exit ? exit.rim : new T.Color() },
    uExitLip: { value: exit?.slit ? 0.45 : 1.15 },
    /** Teto da cor da parede: nem a parede colada na lâmpada passa dele. */
    uTop: { value: vascular ? 0.52 : 0.56 },
    /** Vasos à vista na mucosa: a rede ramificada é marca do cólon; no estômago quase não aparece. */
    uVeins: { value: vascular ? 0.12 : 0.5 },
    /** Vasos grandes e ramificados, só no intestino grosso. */
    uBroad: { value: 0 },
    /** Tamanho das vilosidades pintadas na parede, embaixo das que têm volume. */
    uPile: { value: route.magnify ?? 1 },
  };
  const material = new T.MeshPhysicalMaterial({
    vertexColors: true,
    map,
    bumpMap: map,
    bumpScale: vascular ? .46 : .78,
    roughness: vascular ? .32 : .38,
    clearcoat: vascular ? .55 : .44,
    clearcoatRoughness: .27,
    side: T.DoubleSide,
  });
  // Projeção triplanar: a textura é lida pela posição no espaço, sem costura e sem estrela no fundo da bexiga.
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, clock, exitUniforms);
    shader.vertexShader =
      "varying vec3 vTri;\nvarying vec3 vTriN;\nattribute float aOpen;\nvarying float vOpen;\nattribute vec3 aMid;\nattribute vec3 aTan;\nattribute float aS;\nattribute vec4 aMove;\nattribute vec4 aCell;\nvarying vec4 vCell;\n" +
      waves +
      shader.vertexShader
        .replace(
          "#include <beginnormal_vertex>",
          `#include <beginnormal_vertex>
  float wall = 1.0;
  vTriN = objectNormal;
  if (aMove.x != 0.0) {
    float g = squeeze(aS, aMove);
    float slope = (squeeze(aS + 0.02, aMove) - squeeze(aS - 0.02, aMove)) / 0.04;
    wall = 1.0 - g;
    vec3 arm = position - aMid;
    float along = dot(objectNormal, aTan);
    vec3 flat_ = objectNormal - aTan * along;
    objectNormal = normalize(flat_ + aTan * (wall * along + slope * dot(arm, flat_)));
  }`,
        )
        .replace("#include <begin_vertex>", "#include <begin_vertex>\n  vTri = position;\n  vOpen = aOpen;\n  vCell = aCell;\n  if (aMove.x != 0.0) transformed = aMid + (position - aMid) * wall;");
    const tri = `varying vec3 vTri;
varying vec3 vTriN;
varying float vOpen;
varying vec4 vCell;
uniform vec3 uExitPos;
uniform vec3 uExitDir;
uniform float uExitRad;
uniform vec3 uExitRim;
uniform float uExitLip;
uniform float uTop;
uniform float uVeins;
uniform float uBroad;
uniform float uPile;
float tuft(vec2 p) {
  vec2 g = p / (0.052 * uPile);
  g.y += 0.5 * mod(floor(g.x), 2.0);
  return 1.0 - smoothstep(0.12, 0.62, length(fract(g) - 0.5));
}
float carpet() {
  vec3 w = pow(abs(normalize(vTriN)), vec3(4.0));
  w /= w.x + w.y + w.z;
  float fine = 1.0 - smoothstep(0.012, 0.045, length(fwidth(vTri)) / uPile);
  return mix(0.45, tuft(vTri.yz) * w.x + tuft(vTri.xz) * w.y + tuft(vTri.xy) * w.z, fine);
}
float cellRise = 0.0;
/** Mosaico de células do túbulo: distância até a divisa (x), até o núcleo (y) e o sorteio de cada célula (z). */
vec3 cellAt(vec2 p, float n) {
  vec2 id = floor(p), f = fract(p);
  float a = 8.0, b = 8.0, who = 0.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 g = vec2(float(i), float(j)), c = id + g;
    c.x = mod(c.x, n);
    vec2 h = fract(sin(vec2(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)))) * 43758.5453);
    vec2 r = g + vec2(0.25 + 0.5 * mod(c.y, 2.0), 0.5) + (h - 0.5) * 0.42 - f;
    float d = dot(r, r);
    if (d < a) { b = a; a = d; who = h.x; } else if (d < b) b = d;
  }
  return vec3(sqrt(b) - sqrt(a), sqrt(a), who);
}
vec4 tri(sampler2D t) {
  vec3 w = pow(abs(normalize(vTriN)), vec3(4.0));
  w /= w.x + w.y + w.z;
  return texture2D(t, vTri.yz * 0.5) * w.x + texture2D(t, vTri.xz * 0.5) * w.y + texture2D(t, vTri.xy * 0.5) * w.z;
}
float triBroad(sampler2D t) {
  vec3 w = pow(abs(normalize(vTriN)), vec3(4.0));
  w /= w.x + w.y + w.z;
  return texture2D(t, vTri.yz * 0.17 + 0.31).b * w.x + texture2D(t, vTri.xz * 0.17 + 0.62).b * w.y + texture2D(t, vTri.xy * 0.17).b * w.z;
}
`;
    const bump = T.ShaderChunk.bumpmap_pars_fragment.replace(
      /vec2 dHdxy_fwd\(\) \{[\s\S]*?return vec2\( dBx, dBy \);\s*\}/,
      "vec2 dHdxy_fwd() { float h = bumpScale * tri( bumpMap ).x * (1.0 - 0.8 * vCell.x) + cellRise; return vec2( dFdx( h ), dFdy( h ) ); }",
    );
    shader.fragmentShader = (tri + shader.fragmentShader)
      .replace("#include <bumpmap_pars_fragment>", bump)
      // O vão de uma abertura é recortado ponto a ponto, com a borda lisa. Peças sem `aOpen` valem 0 e ficam inteiras.
      .replace("#include <map_fragment>", `
        if (vOpen > 0.0) discard;
        vec3 tissue = tri(map).rgb;
        float pigment = tissue.g - .5;
        float network = tissue.b * uVeins;
        if (uBroad > 0.01) network += triBroad(map) * uBroad;
        float furWall = clamp(-vCell.y, 0.0, 1.0);
        network *= 1.0 - 0.85 * furWall;
        // Num túbulo microscópico a parede é uma camada de células: não há vaso desenhado nela.
        if (vCell.y > 0.5) network = 0.0;
        vec3 cellTint = vec3(1.0);
        vec2 cellP = vec2(vCell.w * floor(vCell.y + 0.5), vCell.z);
        float cellFine = 1.0 - smoothstep(0.22, 0.75, length(fwidth(cellP)));
        if (vCell.x > 0.01) {
          bool thin = vCell.y < 14.0;
          vec3 cell = cellAt(cellP, floor(vCell.y + 0.5));
          float body = smoothstep(0.0, thin ? 0.08 : 0.26, cell.x), core = exp(-cell.y * cell.y * (thin ? 16.0 : 9.0));
          cellRise = vCell.x * cellFine * (thin ? 0.006 * body + 0.02 * core : 0.03 * body * (1.0 - 0.55 * cell.y) + 0.004 * core);
          vec3 seam = thin ? vec3(0.72, 0.56, 0.52) : vec3(0.62, 0.45, 0.4);
          cellTint = mix(seam, vec3(1.0 + 0.2 * (cell.z - 0.5)), body);
          cellTint = mix(cellTint, cellTint * (thin ? vec3(0.86, 0.72, 0.76) : vec3(1.16, 1.12, 1.1)), core * 0.7);
          cellTint = mix(vec3(1.0), mix(vec3(thin ? 0.95 : 0.9), cellTint, cellFine), vCell.x);
        }
        diffuseColor.rgb *= 1. + pigment * vec3(.42,.69,.73) - network * vec3(.46,1.,.86);
        diffuseColor.rgb *= cellTint;
      `)
      // Embaixo das vilosidades com volume a parede tem a cor e o desenho delas: nenhuma falha vira mucosa lisa.
      .replace("#include <color_fragment>", `
        #include <color_fragment>
        if (furWall > 0.01) diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.5, 0.21, 0.15), vec3(0.9, 0.52, 0.4), carpet()), 0.95 * furWall);
      `)
      .replace("#include <roughnessmap_fragment>", `
        #include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + pigment*.22 + (tissue.r-.5)*.17,.26,.64);
      `)
      // Na quina de uma abertura a normal interpolada vira para longe do olho e a borda sairia preta.
      .replace("#include <normal_fragment_maps>", `
        #include <normal_fragment_maps>
        vec3 toEye = normalize(vViewPosition);
        float facing = dot(normal, toEye);
        if (facing < 0.16) normal = normalize(normal + toEye * (0.16 - facing));
      `)
      // Luz de endoscópio: a cor do tecido encosta macio num teto, sem virar branco, e o brilho úmido é pequeno.
      .replace("#include <opaque_fragment>", `
        vec3 lit = totalDiffuse;
        float litPeak = max(lit.r, max(lit.g, lit.b));
        lit *= uTop * (1.0 - exp(-litPeak / uTop)) / max(litPeak, 0.0001);
        lit = max(vec3(0.0), mix(vec3(dot(lit, vec3(0.2126, 0.7152, 0.0722))), lit, ${vascular ? "1.0" : "1.14"}));
        vec3 wet = max(vec3(0.0), outgoingLight - totalDiffuse);
        float wetPeak = max(wet.r, max(wet.g, wet.b));
        float shine = ${vascular ? "0.07" : "0.15"} * (1.0 - exp(-max(0.0, wetPeak - 0.22) / 0.6));
        outgoingLight = lit + mix(diffuseColor.rgb, vec3(1.0), 0.45) * shine;
        #include <opaque_fragment>
      `)
      .replace("#include <tonemapping_fragment>", `
        if (uExitRad > 0.0) {
          vec3 exitDelta = vTri - uExitPos;
          float exitAlong = -dot(exitDelta, uExitDir);
          float exitRad = length(exitDelta + uExitDir * exitAlong);
          float exitWindow = smoothstep(-uExitRad * 0.3, 0.0, exitAlong) * (1.0 - smoothstep(uExitRad * 1.4, uExitRad * 3.5, exitRad));
          float exitSpill = (1.0 - smoothstep(0.0, uExitRad * 3.2, exitAlong)) * exitWindow;
          gl_FragColor.rgb += diffuseColor.rgb * vec3(1.0, 0.94, 0.88) * (exitSpill * exitSpill * 0.65);
          float exitLip = pow(1.0 - smoothstep(0.0, uExitRad * uExitLip, exitAlong), 2.0) * exitWindow;
          gl_FragColor.rgb = mix(gl_FragColor.rgb, max(gl_FragColor.rgb, uExitRim), exitLip);
        }
        #include <tonemapping_fragment>
      `);
  };

  const state: FlowState = { breath: 0.5, voiding: 0, beat: 0.6, time: 0 };
  const color = new T.Color(),
    point = new T.Vector3();
  const regionAt = (i: number) => route.regions[P.rings[i].region];
  /** Parede em repouso: as aberturas são recortadas nela e acompanham o movimento. */
  const rest: FlowState = { breath: 0.5, voiding: 0, beat: 0.6, time: 0 };
  const bores = boresOf(P, rest);
  /** Aberturas dos tubos vizinhos (as tubas auditivas vistas da boca). */
  const portsOf = new Map([[P, bores]]);

  // ───────────── Paredes ─────────────

  const cos = Array.from({ length: RADIAL + 1 }, (_, j) => Math.cos((j / RADIAL) * Math.PI * 2)),
    sin = Array.from({ length: RADIAL + 1 }, (_, j) => Math.sin((j / RADIAL) * Math.PI * 2));
  /** O anel i+1 começa outro tubo. */
  const seamsOf = (P: PreparedRoute) => {
    const cuts = new Set(P.route.knots.filter((k) => k.cut).map((k) => k.region));
    return (i: number) => i + 1 < P.rings.length && P.rings[i].region !== P.rings[i + 1].region && cuts.has(P.route.regions[P.rings[i + 1].region].id);
  };

  /** Salas do trajeto e o quanto cada anel está dentro delas. */
  const rooms = route.regions.flatMap((region, index) => (region.room ? [{ room: region.room, index, region }] : []));
  // O tubo é recortado onde entra na sala. Um tubo que passa por dentro dela (o capilar no glomérulo) fica inteiro.
  const clips = route.regions.map((_, index) =>
    rooms
      .filter((r) => {
        if (r.index === index) return true;
        if (Math.abs(r.index - index) > 1) return false;
        const own = P.rings.filter((ring) => ring.region === index);
        return own.filter((ring) => insideRoom(r.room, ring.c) > 0).length < own.length / 2;
      })
      .map((r) => r.room),
  );
  /** Portas das salas, com a borda exata. No ceco os lábios da valva ileocecal entram na sala: ali a borda já é outra. */
  const doors = rooms.map(({ room, index, region }) => region.id === "ceco" ? [] : doorsOf(P, room, (region) => Math.abs(region - index) <= 1 && clips[region].includes(room), { ...rest, voiding: 1 }));
  const isSac = (region: number) => !!route.regions[region].features?.some((f) => f.kind === "sphere");
  // O capilar do glomérulo termina escondido dentro do novelo, sem ponta aberta na cápsula.
  const tuftClip = route.regions.map((_, index) => {
    const next = route.regions[index + 1];
    const f = next?.room ? next.features?.find((x): x is Extract<Feature, { kind: "tuft" }> => x.kind === "tuft") : undefined;
    return f ? { center: new T.Vector3(...f.center), radius: f.radius * 0.62 } : undefined;
  });

  function buildWall(P: PreparedRoute, from: number, to: number, own: boolean, geo?: T.BufferGeometry) {
    const seam = seamsOf(P),
      cols = RADIAL + 1,
      rows = to - from + 1;
    // Uma linha a mais de cada lado dá a inclinação da parede na borda: os pedaços se encontram sem emenda.
    const first = from > 0 && !seam(from - 1) ? from - 1 : from,
      last = to < P.rings.length - 1 && !seam(to) ? to + 1 : to;
    const wide = new Float32Array((last - first + 1) * cols * 3),
      radius = new Float32Array((last - first + 1) * cols);
    for (let i = first; i <= last; i++) {
      const ring = P.rings[i],
        wall = ringWall(P, i, state, true);
      for (let j = 0; j < cols; j++) {
        // Fecha a costura entre j = 0 e j = RADIAL mesmo se o relevo não repetir em 2π.
        const rho = wall(((j % RADIAL) / RADIAL) * Math.PI * 2),
          k = (i - first) * cols + j,
          a = rho * cos[j],
          b = rho * sin[j];
        radius[k] = rho;
        wide[k * 3] = ring.c.x + ring.n.x * a + ring.b.x * b;
        wide[k * 3 + 1] = ring.c.y + ring.n.y * a + ring.b.y * b;
        wide[k * 3 + 2] = ring.c.z + ring.n.z * a + ring.b.z * b;
      }
    }
    const count = rows * cols,
      positions = new Float32Array(count * 3),
      normals = new Float32Array(count * 3);
    for (let i = from; i <= to; i++) {
      const t = P.rings[i].t,
        r0 = (Math.max(first, i - 1) - first) * cols,
        r1 = (Math.min(last, i + 1) - first) * cols,
        here = (i - first) * cols;
      for (let j = 0; j < cols; j++) {
        const k = ((i - from) * cols + j) * 3,
          w = (here + j) * 3;
        positions[k] = wide[w];
        positions[k + 1] = wide[w + 1];
        positions[k + 2] = wide[w + 2];
        const a = (r0 + j) * 3,
          b = (r1 + j) * 3,
          c = (here + (j ? j - 1 : RADIAL - 1)) * 3,
          d = (here + (j < RADIAL ? j + 1 : 1)) * 3;
        const sx = wide[b] - wide[a],
          sy = wide[b + 1] - wide[a + 1],
          sz = wide[b + 2] - wide[a + 2],
          x = wide[d] - wide[c],
          y = wide[d + 1] - wide[c + 1],
          z = wide[d + 2] - wide[c + 2];
        let nx = sy * z - sz * y,
          ny = sz * x - sx * z,
          nz = sx * y - sy * x;
        const l = Math.hypot(nx, ny, nz);
        if (l > 1e-9) {
          nx /= l;
          ny /= l;
          nz /= l;
        } else {
          nx = -t.x;
          ny = -t.y;
          nz = -t.z;
        }
        normals[k] = nx;
        normals[k + 1] = ny;
        normals[k + 2] = nz;
      }
    }
    if (geo) {
      (geo.attributes.position as T.BufferAttribute).copyArray(positions).needsUpdate = true;
      (geo.attributes.normal as T.BufferAttribute).copyArray(normals).needsUpdate = true;
      return geo;
    }
    const colors = new Float32Array(count * 3),
      open = new Float32Array(count),
      mid = new Float32Array(count * 3),
      tan = new Float32Array(count * 3),
      along = new Float32Array(count),
      move = new Float32Array(count * 4);
    let moving = false;
    const furs = P.route.regions.map((r) => r.features?.find((f): f is VilliFeature => f.kind === "villi")),
      cells = P.rings.slice(from, to + 1).some((ring) => furs[ring.region] || cellsOf(P, ring)) ? new Float32Array(count * 4) : undefined;
    for (let i = from; i <= to; i++) {
      const ring = P.rings[i],
        region = P.route.regions[ring.region],
        wave = waveOf(region),
        breath = region.features?.find((f): f is Extract<Feature, { kind: "alveoli" }> => f.kind === "alveoli")?.breath;
      const holes = !!region.features?.some((f) => f.kind === "opening"),
        inside = own ? clips[ring.region] : [],
        hide = own ? tuftClip[ring.region] : undefined,
        ports = !region.room ? (portsOf.get(P) ?? []).filter((b) => b.region === region && Math.abs(P.rings[b.ring].s - ring.s) < b.cut * 2 + b.reach) : [],
        calm = ports.length ? ringWall(P, i, rest, true) : undefined;
      const edge = wave ? wave.depth * waveEdge(ring.u) : breath ? breath * smooth(ring.u / 0.3) : 0;
      if (edge) moving = true;
      const skin = cells && skinRing(P, i, furs);
      for (let j = 0; j < cols; j++) {
        const k = (i - from) * cols + j,
          theta = ((j % RADIAL) / RADIAL) * Math.PI * 2;
        wallColor(P, i, theta, radius[(i - first) * cols + j], color);
        colors.set([color.r, color.g, color.b], k * 3);
        // Longe de qualquer abertura o valor é bem negativo, para a borda dos triângulos nunca passar de zero.
        open[k] = holes ? Math.max(-1, insideOpening(P, i, theta)) : -1;
        if (calm) {
          pointOn(ring, theta, calm(theta), point);
          for (const port of ports) open[k] = Math.max(open[k], insideBore(port, point));
        }
        for (const room of inside) open[k] = Math.max(open[k], insideRoom(room, point.fromArray(positions, k * 3)) + 0.004);
        if (hide && ring.u > 0.5) open[k] = Math.max(open[k], point.fromArray(positions, k * 3).distanceTo(hide.center) - hide.radius);
        mid.set([ring.c.x, ring.c.y, ring.c.z], k * 3);
        tan.set([ring.t.x, ring.t.y, ring.t.z], k * 3);
        along[k] = ring.s;
        if (skin) cells!.set(skin(j / RADIAL), k * 4);
        if (edge) move.set(wave ? [edge, wave.width, wave.spacing, wave.kind === "segments" ? -wave.rate : wave.speed] : [edge, 1, 0, 0], k * 4);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(positions, 3));
    g.setAttribute("normal", new T.BufferAttribute(normals, 3));
    g.setAttribute("color", new T.BufferAttribute(colors, 3));
    g.setAttribute("aOpen", new T.BufferAttribute(open, 1));
    if (cells) g.setAttribute("aCell", new T.BufferAttribute(cells, 4));
    if (moving) {
      g.setAttribute("aMid", new T.BufferAttribute(mid, 3));
      g.setAttribute("aTan", new T.BufferAttribute(tan, 3));
      g.setAttribute("aS", new T.BufferAttribute(along, 1));
      g.setAttribute("aMove", new T.BufferAttribute(move, 4));
    }
    const index: number[] = [];
    for (let i = 0; i < rows - 1; i++) {
      if (P.route.regions[P.rings[from + i].region].bare && P.route.regions[P.rings[from + i + 1].region].bare) continue;
      // O saco alveolar é uma peça inteira, feita à parte.
      if (own && isSac(P.rings[from + i].region) && isSac(P.rings[from + i + 1].region)) continue;
      for (let j = 0; j < RADIAL; j++) {
        const a = i * cols + j,
          b = a + cols;
        // Bem dentro de uma abertura não há parede.
        if (Math.min(open[a], open[b], open[a + 1], open[b + 1]) > 0.12) continue;
        index.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    g.setIndex(index);
    return g;
  }

  /** Só a contração das câmaras mexe neste pedaço: as formas em repouso e apertada são feitas uma vez e misturadas a cada quadro. */
  type Beating = { still: Float32Array; pull: Partial<Record<"atrial" | "ventricular", Float32Array>> };
  const beatPeak = { atrial: (cardiac.atrial[0] + cardiac.atrial[1]) / 2, ventricular: (cardiac.ventricular[0] + cardiac.ventricular[1]) / 2 };
  function beatingShapes(part: Part): Beating {
    const beat = state.beat,
      shape = (at: number) => {
        state.beat = at;
        const g = buildWall(P, part.from, part.to, true),
          p = g.attributes.position.array,
          n = g.attributes.normal.array,
          all = new Float32Array(p.length + n.length);
        all.set(p);
        all.set(n, p.length);
        g.dispose();
        return all;
      };
    const still = shape(0.9),
      pull: Beating["pull"] = {};
    for (const chamber of ["atrial", "ventricular"] as const) {
      const used = P.rings.slice(part.from, part.to + 1).some((r) => route.regions[r.region].features?.some((f) => f.kind === "chamber" && f.squeeze === chamber));
      if (!used) continue;
      const tight = shape(beatPeak[chamber]);
      pull[chamber] = tight.map((x, k) => x - still[k]);
    }
    state.beat = beat;
    return { still, pull };
  }
  const beaten = new Float32Array((SPAN + 1) * (RADIAL + 1) * 6);
  function beatWall(part: Part, g: T.BufferGeometry) {
    const { still, pull } = (part.beating ??= beatingShapes(part)),
      out = beaten.subarray(0, still.length);
    out.set(still);
    for (const chamber of ["atrial", "ventricular"] as const) {
      const move = pull[chamber],
        k = contraction(state.beat ?? 0.6, chamber);
      if (move && k) for (let n = 0; n < out.length; n++) out[n] += move[n] * k;
    }
    const half = still.length / 2,
      at = g.attributes.position as T.BufferAttribute,
      normal = g.attributes.normal as T.BufferAttribute;
    (at.array as Float32Array).set(out.subarray(0, half));
    (normal.array as Float32Array).set(out.subarray(half));
    at.needsUpdate = normal.needsUpdate = true;
    // O pedaço quase não muda de tamanho: a esfera que o envolve é a mesma, com folga.
    if (!g.boundingSphere) g.computeBoundingSphere();
  }

  type Part = { beating?: Beating; from: number; to: number; mirror: boolean; meshes: T.Mesh[]; reads: Set<"breath" | "beat" | "gate">; gates: number[]; built: string };
  const parts: Part[] = [];
  {
    const seam = seamsOf(P);
    let from = 0;
    for (let i = 1; i < P.rings.length; i++) {
      const breaks = seam(i - 1),
        mirror = !!regionAt(i).mirror !== !!regionAt(i - 1).mirror;
      const full = i - from >= SPAN,
        over = i === P.rings.length - 1;
      if (!breaks && !mirror && !full && !over) continue;
      const to = breaks ? i - 1 : i;
      if (to > from) {
        const inside = [...new Set(P.rings.slice(from, to + 1).map((r) => r.region))].map((k) => route.regions[k]);
        const reads: Part["reads"] = new Set(),
          gates: number[] = [];
        for (const region of inside)
          for (const f of region.features ?? []) {
            if (f.kind === "glottis") reads.add("breath");
            if (f.kind === "chamber" && f.squeeze) reads.add("beat");
            if (f.kind === "sphincter") gates.push(P.sAt(region.id, f.at));
            if (f.kind === "sphincter" || f.kind === "folds") reads.add("gate");
          }
        parts.push({ from, to, mirror: !!regionAt(Math.floor((from + to) / 2)).mirror, meshes: [], reads, gates, built: "" });
      }
      from = breaks ? i : to;
    }
  }
  const keyOf = (part: Part) =>
    [part.reads.has("breath") ? state.breath.toFixed(2) : "", part.reads.has("beat") ? (state.beat ?? 0).toFixed(3) : "", part.reads.has("gate") ? [state.voiding, ...part.gates.map((g) => relaxAt(g, state))].map((x) => x.toFixed(2)).join() : ""].join("|");
  const drop = (part: Part) => {
    for (const mesh of part.meshes) {
      scene.remove(mesh);
      mesh.geometry.dispose();
    }
    part.meshes = [];
    part.built = "";
  };
  /** Faz as paredes perto da câmera, desfaz as distantes e atualiza as que mudam com a função. */
  function tendWalls(s: number, sense: number, all: boolean, around: boolean) {
    // Olhando para os lados ou para trás, as paredes de trás também são feitas.
    const lo = s - (around ? 22 : sense > 0 ? 9 : 26),
      hi = s + (around ? 22 : sense > 0 ? 26 : 9);
    const queue = parts
      .map((part) => ({ part, a: P.rings[part.from].s, b: P.rings[part.to].s }))
      .filter(({ part, a, b }) => {
        if (b < lo - 4 || a > hi + 4) {
          if (part.meshes.length) drop(part);
          return false;
        }
        return b >= lo && a <= hi;
      })
      .sort((x, y) => Math.abs(x.a + x.b - 2 * s) - Math.abs(y.a + y.b - 2 * s));
    let fresh = all ? 99 : 1;
    for (const { part, a, b } of queue) {
      const key = keyOf(part);
      if (!part.meshes.length) {
        // Os mais próximos primeiro; os distantes esperam a vez, para não travar a imagem.
        if (fresh-- <= 0 && (a > s + 9 || b < s - 9)) continue;
        const geometry = buildWall(P, part.from, part.to, true);
        part.meshes = [new T.Mesh(geometry, material)];
        if (part.mirror) {
          // A outra narina: o mesmo tubo, em espelho.
          const twin = geometry.clone(),
            at = twin.attributes.position as T.BufferAttribute,
            n = twin.attributes.normal as T.BufferAttribute;
          for (let k = 0; k < at.count; k++) {
            at.setX(k, -at.getX(k));
            // O espelho inverte a face; a normal acompanha.
            n.setXYZ(k, n.getX(k), -n.getY(k), -n.getZ(k));
          }
          part.meshes.push(new T.Mesh(twin, material));
        }
        scene.add(...part.meshes);
        part.built = key;
      } else if (part.reads.size && part.built !== key && b > s - (sense > 0 && !around ? 3 : 12) && a < s + (sense > 0 || around ? 12 : 3)) {
        const geometry = part.meshes[0].geometry;
        if (part.reads.size === 1 && part.reads.has("beat")) beatWall(part, geometry);
        else {
          buildWall(P, part.from, part.to, true, geometry);
          geometry.computeBoundingSphere();
        }
        part.built = key;
      }
    }
  }

  /** `name`: o nome que aparece quando a pessoa toca na peça. */
  const keep = <O extends T.Object3D>(o: O, name?: string) => {
    if (name) o.userData.name = name;
    scene.add(o);
    return o;
  };

  let bladder: { room: Room; wall: T.Mesh; water: T.Mesh; span: [number, number]; shored: number } | undefined;
  // Salas: bexiga, ceco e cápsula. O elipsoide é aberto onde os tubos chegam e saem.
  route.regions.forEach((region, index) => {
    if (isSac(index)) keep(new T.Mesh(sacWall(P, index, region.color, rest), material));
  });
  rooms.forEach(({ room, index, region }, order) => {
    for (const door of doors[order]) for (const g of doorPatch(room, region, door)) keep(new T.Mesh(g, material));
    const doorNear = (i: number) => doors[order].find((d) => Math.abs(d.ring - i) * P.step < d.r * 2.4 + 0.4);
    /** Furos com remendo abrem um pouco mais: quem desenha a borda é o remendo. */
    const margin = (i: number) => {
      const door = doorNear(i);
      return door ? doorMargin(door.r) : -0.04;
    };
    const around = P.rings.map((ring, i) => ({ ring, i })).filter(({ ring }) => Math.abs(ring.region - index) <= 1 && clips[ring.region].includes(room) && Math.abs(insideRoom(room, ring.c)) < ring.r + 0.6);
    const q = new T.Vector3(),
      arm = new T.Vector3(),
      walls = around.map(({ i }) => ringWall(P, i, { ...state, voiding: 1 }, true));
    const rows = 150,
      cols = 220,
      count = (rows + 1) * (cols + 1);
    const open = new Float32Array(count),
      colors = new Float32Array(count * 3);
    let n = 0;
    const g = sheet(rows, cols, (v, w, out) => {
      const a = v * Math.PI,
        b = w * Math.PI * 2;
      q.set(Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b));
      color.set(region.color);
      const swell = roomSwell(room, q, color);
      out.set(room.center[0] + q.x * room.radii[0] * swell, room.center[1] + q.y * room.radii[1] * swell, room.center[2] + q.z * room.radii[2] * swell);
      let gap = -9,
        before = 0,
        space: number | undefined,
        beyond = -0.04,
        by = -1;
      around.forEach(({ ring, i }, k) => {
        arm.copy(out).sub(ring.c);
        const along = arm.dot(ring.t);
        // O ponto fica entre este anel e o anterior: na curva os anéis se abrem em leque do lado de fora.
        const follows = k > 0 && around[k - 1].i === i - 1,
          between = follows && before * along <= 0,
          far = Math.sqrt(Math.max(0, arm.lengthSq() - along * along)),
          near = far <= ring.r * 1.5 + 0.2,
          last = before,
          lastSpace = space;
        before = along;
        space = near ? walls[k](angleOf(ring, arm)) - far : undefined;
        if (space === undefined || (!between && Math.abs(along) > P.step * 0.56)) return;
        // Entre dois anéis vale a média dos dois: de anel em anel a borda da porta sairia em dentes.
        const found = between && lastSpace !== undefined && last !== along ? mix(lastSpace, space, last / (last - along)) : !follows || !around[k + 1] || around[k + 1].i !== i + 1 ? space : -9;
        if (found > gap) {
          gap = found;
          beyond = margin(i);
          by = i;
        }
      });
      // O tubo acaba na parede da sala; sem remendo, a sala avança um pouco para dentro dele, para não abrir fresta.
      open[n] = Math.max(gap + beyond, -0.6);
      // Fora do tubo, a folga só vale junto da borda: onde o tubo passa rente à parede antes de sair, ela fica inteira.
      let away = -gap;
      if (gap < 0 && gap > -0.5 && by >= 0) {
        const door = doorNear(by);
        if (door) {
          away = Math.sqrt(Math.min(...door.rim.map((edge) => edge.distanceToSquared(out))));
          open[n] = Math.min(open[n], Math.max(-0.6, beyond - away));
        }
      }
      for (const port of bores) if (port.region === region) open[n] = Math.max(open[n], insideBore(port, out));
      // Um anel mais vermelho em volta de cada porta.
      if (gap > -0.5) color.lerp(new T.Color("#c9706a"), blushAt(away));
      colors.set([color.r, color.g, color.b], n * 3);
      n++;
    });
    g.setAttribute("color", new T.BufferAttribute(colors, 3));
    g.setAttribute("aOpen", new T.BufferAttribute(open, 1));
    closeSeam(g, rows, cols, "both");
    if (region.id !== "bexiga") return keep(new T.Mesh(g, material));
    // Bexiga cheia: a mesma parede, esticada e com as pregas alisadas, guardada como segunda forma.
    const taut = { ...room, folds: room.folds * 0.15 };
    const full = sheet(rows, cols, (v, w, out) => {
      const a = v * Math.PI,
        b = w * Math.PI * 2;
      q.set(Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b));
      const swell = roomSwell(q.y > -0.45 ? taut : room, q);
      stretched(room, out.set(room.center[0] + q.x * room.radii[0] * swell, room.center[1] + q.y * room.radii[1] * swell, room.center[2] + q.z * room.radii[2] * swell), 1);
    });
    closeSeam(full, rows, cols, "both");
    g.morphAttributes = { position: [full.attributes.position], normal: [full.attributes.normal] };
    const wall = keep(new T.Mesh(g, material));
    wall.frustumCulled = false;
    const water = keep(new T.Mesh(new T.RingGeometry(0.001, 1, 96, 28).rotateX(-Math.PI / 2), new T.MeshPhysicalMaterial({ color: "#e6b534", vertexColors: true, transparent: true, opacity: 0.55, roughness: 0.08, clearcoat: 0.7, side: T.DoubleSide, depthWrite: false })), "@urine");
    const spots = water.geometry.attributes.position;
    water.geometry.setAttribute("color", new T.BufferAttribute(new Float32Array(spots.count * 4).fill(1), 4));
    bladder = { room, wall, water, span: P.spans[region.id], shored: -1 };
  });

  /** A urina é funda no meio e rala na beira: a cor some aos poucos onde ela encosta na parede. */
  function shore(fullness: number, level: { y: number; x: number; z: number }) {
    if (!bladder || Math.abs(bladder.shored - fullness) < 0.02) return;
    bladder.shored = fullness;
    const { room, water } = bladder,
      at = water.geometry.attributes.position,
      tint = water.geometry.attributes.color as T.BufferAttribute,
      low = 1 - smooth(fullness / 0.2),
      p = new T.Vector3();
    for (let k = 0; k < at.count; k++) {
      const x = at.getX(k),
        z = at.getZ(k),
        rho = Math.hypot(x, z);
      const brim = smooth((1 - rho) / 0.3),
        deep = low ? smooth(insideRoom(room, p.set(room.center[0] + x * level.x * 1.03, level.y, room.center[2] + z * level.z * 1.03)) / 0.5) : 0;
      tint.setW(k, mix(brim, deep, low));
    }
    tint.needsUpdate = true;
  }

  // Aberturas laterais: o tubo de verdade atrás de cada recorte.
  const sleeves = bores.map((bore) => {
    const { geometry, end, radius } = boreSleeve(P, bore);
    const mesh = keep(new T.Mesh(geometry, material));
    // O tubo tem o nome da abertura: tocar no fundo dele também explica.
    const titled = route.landmarks
      .map((m) => ({ name: m.name, far: landmarkPoint(P, m, rest).point.distanceTo(bore.root) }))
      .sort((a, b) => a.far - b.far)[0];
    mesh.userData.name = bore.f.name ?? (titled && titled.far < bore.reach + bore.cut ? titled.name : undefined);
    if (!bore.f.blind) mesh.add(new T.Mesh(new T.SphereGeometry(radius * 1.2, 16, 12).translate(end.x, end.y, end.z), new T.MeshBasicMaterial({ color: "#050304" })));
    // Na câmara que contrai, a abertura vai e volta com a parede.
    const chamber = bore.region.features?.find((f): f is Extract<Feature, { kind: "chamber" }> => f.kind === "chamber" && !!f.squeeze);
    const at = geometry.attributes.position as T.BufferAttribute;
    return { mesh, bore, chamber, loose: chamber && at.array.slice(), pull: chamber && bore.root.clone().sub(P.rings[bore.ring].c).multiplyScalar(-0.2 * Math.sin(Math.PI * P.rings[bore.ring].u) ** 0.6), at: P.rings[bore.ring].s, built: 0 };
  });
  const stays: { o: T.Object3D; a: number; b: number }[] = [];
  function tendSleeves(s: number) {
    for (const { o, a, b } of stays) o.visible = s > a - 28 && s < b + 28;
    for (const sleeve of sleeves) {
      sleeve.mesh.visible = Math.abs(sleeve.at - s) < SLEEVE_SIGHT;
      if (!sleeve.mesh.visible || !sleeve.chamber || !sleeve.loose || !sleeve.pull) continue;
      const k = contraction(state.beat ?? 0.6, sleeve.chamber.squeeze!);
      if (Math.abs(k - sleeve.built) < 0.01) continue;
      sleeve.built = k;
      const at = sleeve.mesh.geometry.attributes.position as T.BufferAttribute;
      for (let n = 0; n < at.count; n++) at.setXYZ(n, sleeve.loose[n * 3] + sleeve.pull.x * k, sleeve.loose[n * 3 + 1] + sleeve.pull.y * k, sleeve.loose[n * 3 + 2] + sleeve.pull.z * k);
      at.needsUpdate = true;
      // O fundo escuro vai junto com o tubo.
      for (const end of sleeve.mesh.children) end.position.copy(sleeve.pull).multiplyScalar(k);
    }
  }

  // ───────────── Peças ─────────────

  /** Lugares claros perto da câmera: a lâmpada baixa quando ela chega neles. */
  const nearby: T.Vector3[] = [];
  /** Valvas do trajeto: fechadas, entram na conta de `nearby` para a parede não estourar. */
  const valves = valvesOf(P, rest).map((v) => {
    const leaves = valveLeaves(v),
      meshes = leaves.leaves.map((g) => keep(new T.Mesh(g, material), v.region.name));
    return { v, s: v.s, type: v.f.type, point: v.at(0, 0, 0, new T.Vector3()), set: leaves.set, meshes, open: 0 };
  });
  /** Quanto a valva está aberta: segue o batimento e nunca fecha em cima da câmera. */
  const openOf = (v: Valve) => Math.max(valveOpen(state.beat ?? 0, v.f.type), 1 - smooth((Math.abs(s - v.s - 0.15 * v.r) - 0.22) / 0.3));
  function tendValves() {
    for (const valve of valves) {
      const near = Math.abs(valve.s - s) < 16;
      for (const mesh of valve.meshes) mesh.visible = near;
      if (!near) continue;
      valve.open = openOf(valve.v);
      valve.set(valve.open);
    }
  }
  /** Peças que se movem na deglutição: epiglote, palato mole e úvula. */
  const folding: { of: "palate" | "leaf"; shape: (fold: number) => void; built: number }[] = [];
  function foldable(of: "palate" | "leaf", geometry: T.BufferGeometry, rows: number, cols: number, at: (fold: number) => (v: number, w: number, out: T.Vector3) => void) {
    folding.push({
      of,
      built: 0,
      shape(fold) {
        const next = sheet(rows, cols, at(fold));
        (geometry.attributes.position as T.BufferAttribute).copyArray(next.attributes.position.array).needsUpdate = true;
        (geometry.attributes.normal as T.BufferAttribute).copyArray(next.attributes.normal.array).needsUpdate = true;
        geometry.computeBoundingSphere();
        next.dispose();
      },
    });
  }

  /** Ponto do nome da epiglote: ele vai com a folha quando ela se dobra. */
  let lid: ((fold: number, out: T.Vector3) => void) | undefined;
  type Leaf = Extract<Feature, { kind: "leaf" }>;
  /** Epiglote: folha de borda arredondada, côncava para trás, que sobe da parede da frente. Na deglutição se dobra sobre a glote. */
  function epiglottis(f: Leaf, root: T.Vector3, along: T.Vector3, outward: T.Vector3, rho: number) {
    const lateral = new T.Vector3().crossVectors(along, outward).normalize(),
      rise = along.clone().negate(),
      back = outward.clone().negate();
    const at = (fold: number) => {
      const phi = mix(f.lean ?? 0, f.swallow ?? 0, fold);
      const main = rise.clone().multiplyScalar(Math.cos(phi)).addScaledVector(back, Math.sin(phi));
      const curl = back.clone().multiplyScalar(Math.cos(phi)).addScaledVector(rise, -Math.sin(phi));
      return (v: number, w: number, out: T.Vector3) => {
        const angle = w * Math.PI * 2;
        const c = Math.cos(angle);
        const x = Math.sign(c) * Math.abs(c) ** 0.8;
        // Estreita na base (pecíolo), larga no meio e redonda na ponta.
        const wide = (f.width / 2) * (v < 0.6 ? 0.5 + 0.5 * Math.sin((Math.PI / 2) * (v / 0.6)) : Math.sqrt(Math.max(0, 1 - ((v - 0.6) / 0.4) ** 2)));
        const thick = 0.075 * Math.min(1, Math.sqrt(Math.max(0, 1 - v)) * 2.4);
        out
          .copy(root)
          .addScaledVector(main, f.length * v)
          .addScaledVector(curl, 0.32 * rho * v * v + 0.24 * x * x * wide * v + thick * Math.sin(angle))
          .addScaledVector(lateral, wide * x);
      };
    };
    const body = painted(sheet(34, 44, at(0)), f.color ?? "#e2ab9a");
    keep(new T.Mesh(body, material), "Epiglote");
    for (const v of [0.6, 0.98]) {
      const p = new T.Vector3();
      at(0)(v, 0.25, p);
      nearby.push(p);
    }
    if (f.swallow && route.mode === "chyme") {
      foldable("leaf", body, 34, 44, at);
      lid = (fold, out) => void at(fold)(0.62, 0.3, out);
    }
  }

  const enamel = new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.16, side: T.DoubleSide });
  const skin = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, side: T.DoubleSide });
  /** Boca que mastiga: a mandíbula leva os dentes de baixo, a gengiva e a língua; os lábios acompanham. */
  let jaw: { hinge: T.Group; origin: T.Vector3; lips: T.Mesh[]; shut: number; side: number; reach: number; from: number; to: number } | undefined;
  /** O que, dentro da boca, pode ficar na frente de outra coisa. */
  const veils: T.Object3D[] = [];
  /** Dentes, gengivas, língua, palato mole e lábios. */
  function mouth(f: Extract<Feature, { kind: "mouth" }>, face = true) {
    const set = mouthPieces(!!f.lips),
      group = keep(new T.Group()),
      hinge = new T.Group(),
      lower = new T.Group();
    group.position.set(...f.at);
    // Tudo o que está em `lower` gira em volta da dobradiça.
    hinge.position.set(0, jawHinge.y, jawHinge.z);
    lower.position.set(0, -jawHinge.y, -jawHinge.z);
    group.add(hinge.add(lower));
    const add = (g: T.BufferGeometry, m: T.Material, to = group) => {
      const mesh = new T.Mesh(g, m);
      mesh.userData.name = g.name;
      to.add(mesh);
      return mesh;
    };
    for (const g of set.soft) {
      const mesh = add(g, material);
      if (g.name === "Gengiva") veils.push(mesh);
    }
    for (const g of set.jaw) veils.push(add(g, material, lower));
    for (const m of set.moving) {
      add(m.geometry, material);
      if (f.swallow) foldable("palate", m.geometry, m.rows, m.cols, m.shape);
    }
    for (const t of set.teeth) {
      const row = new T.InstancedMesh(t.geometry, enamel, t.matrices.length);
      t.matrices.forEach((m, n) => row.setMatrixAt(n, m));
      row.userData.name = t.geometry.name;
      (t.jaw ? lower : group).add(row);
      veils.push(row);
    }
    const lips = set.lips ? [add(set.lips.red, material), ...(face ? [add(set.lips.skin, skin)] : [])] : [];
    // Só mastiga quem come: a água passa direto.
    if (f.swallow && P.spans.labios && !route.regions[0].cargo?.clear) jaw = { hinge, origin: group.position.clone(), lips, shut: 0, side: 0, reach: 0, from: P.spans.labios[1], to: P.spans["cavidade-oral"][1] };
    group.updateMatrixWorld(true);
    nearby.push(...set.near.map((p) => p.clone().add(group.position)));
  }

  /** Glomérulo: novelo de alças de capilares em volta de um centro. */
  function tuft(f: Extract<Feature, { kind: "tuft" }>) {
    const center = new T.Vector3(...f.center),
      warm = new T.Color("#d2564f"),
      deep = new T.Color("#8e2529"),
      thick = 0.078;
    for (const loop of tuftLoops(24, thick)) {
      const path = loop.map((p) => p.multiplyScalar(f.radius).add(center));
      const g = new T.TubeGeometry(new T.CatmullRomCurve3(path, true), 110, f.radius * thick, 12, true);
      keep(new T.Mesh(painted(g, (p, out) => out.copy(deep).lerp(warm, smooth((p.distanceTo(center) / f.radius - 0.55) / 0.45))), material), "Glomérulo");
    }
  }

  /** Ramos que ficam para trás numa divisão: seguem até a curva e somem no escuro. */
  function stubs(P: PreparedRoute, region: Region) {
    const split = region.features?.find((f): f is Extract<Feature, { kind: "split" }> => f.kind === "split" && !f.merge);
    const index = P.route.regions.indexOf(region);
    let end = P.rings.length - 1;
    while (end > 0 && P.rings[end].region !== index) end--;
    if (!split || !region.stubs) return;
    const final = P.rings[end];
    for (const branch of region.stubs) {
      const r = branch.toward === split.axis ? split.child : (split.other ?? split.child);
      const side = pointOn(final, angleOf(final, up[branch.toward]), 1).sub(final.c).normalize();
      const from = final.c.clone().addScaledVector(side, r + (split.gap ?? 0));
      const heading = final.t.clone().multiplyScalar(Math.cos(branch.angle)).addScaledVector(side, Math.sin(branch.angle));
      const bend = from.clone().addScaledVector(final.t, r * 0.9);
      const path = new T.CatmullRomCurve3([from, bend, bend.clone().addScaledVector(heading, branch.length * 0.5), bend.clone().addScaledVector(heading, branch.length).addScaledVector(final.t, -branch.length * 0.12)]);
      const tint = new T.Color(region.color),
        far = path.getLength();
      if (branch.light) {
        const dark = new T.Color("#1b0a0a");
        const tube = new T.TubeGeometry(path, 60, r, 48, false);
        // A cavidade nasal é alta e estreita: o tubo reto ganha a altura da coana.
        const at = tube.attributes.position;
        for (let k = 0; k < at.count; k++) {
          const axis = final.c.y + ((at.getZ(k) - final.c.z) * final.t.y) / final.t.z;
          at.setY(k, axis + (at.getY(k) - axis) * final.aspect);
        }
        tube.computeVertexNormals();
        keep(new T.Mesh(painted(tube, (p, out) => out.copy(tint).lerp(dark, smooth((p.distanceTo(from) / far - 0.08) / 0.55))), material), branch.name || undefined);
        // No fundo, a narina: um ponto de luz do dia.
        daylight(path.getPoint(0.97), final.t, r * 0.5);
        continue;
      }
      // Escurece aos poucos até um vermelho bem escuro e fecha em cúpula suave, sem tampa preta dura.
      const steps = 60,
        sides = 48,
        frames = path.computeFrenetFrames(steps, false),
        centers = Array.from({ length: steps + 1 }, (_, i) => path.getPointAt(i / steps)),
        rad = r * final.aspect ** 0.5,
        // O outro ramo também é um tubo de mucosa: quem o escurece é a distância, não a tinta.
        deepRed = new T.Color("#32080c").lerp(tint, 0.35);
      const tube = sheet(
        steps,
        sides,
        (v, w, out) => {
          const i = Math.round(v * steps),
            ang = w * Math.PI * 2,
            taper = v >= 1 ? 0 : v > 0.8 ? Math.max(0, Math.cos(((v - 0.8) / 0.2) * (Math.PI / 2))) : 1,
            rho = rad * taper;
          out
            .copy(centers[i])
            .addScaledVector(frames.normals[i], rho * Math.cos(ang))
            .addScaledVector(frames.binormals[i], rho * Math.sin(ang));
        },
        (v, _w, out) => out.copy(tint).lerp(deepRed, smooth((v - 0.06) / 0.84)),
      );
      const normal = tube.attributes.normal as T.BufferAttribute,
        tipDir = frames.tangents[steps];
      for (let b = 0; b <= sides; b++) normal.setXYZ(steps * (sides + 1) + b, -tipDir.x, -tipDir.y, -tipDir.z);
      keep(new T.Mesh(tube, material), branch.name || undefined);
    }
  }

  /** A crista entre os dois ramos de uma divisão: um cordão redondo por cima do vinco em que as duas paredes se encontram. */
  function carina(P: PreparedRoute, region: Region) {
    const split = region.features?.find((f): f is Extract<Feature, { kind: "split" }> => f.kind === "split" && !f.merge);
    if (!split || split.gap) return;
    const index = P.route.regions.indexOf(region),
      own = P.rings.map((ring, i) => ({ ring, i })).filter(({ ring }) => ring.region === index && ring.u > 0.3),
      path: { p: T.Vector3; thick: number; t: T.Vector3 }[] = [];
    const sideOf = (turn: number) =>
      own.map(({ ring, i }) => {
        const theta = angleOf(ring, up[split.axis]) + turn,
          rho = wallRadius(P, i, theta, rest),
          // Para os lados o vinco se abre e some na parede: o cordão afina e afunda nela.
          out = Math.min(1, rho / (0.8 * ring.r)),
          thick = 0.032 * ring.r * smooth((ring.u - 0.35) / 0.5) * (1 - 0.8 * smooth(out));
        return { p: pointOn(ring, theta, rho + thick * (0.35 + 0.75 * smooth(out * 1.3))), thick, t: ring.t, rho };
      });
    const [a, b] = [sideOf(Math.PI / 2), sideOf(-Math.PI / 2)].map((side) => side.filter((x) => x.rho > x.thick * 0.5));
    path.push(...a, ...b.reverse());
    if (path.length < 6) return;
    const curve = new T.CatmullRomCurve3(path.map((x) => x.p), false, "centripetal"),
      rows = 64,
      way = new T.Vector3(),
      e1 = new T.Vector3(),
      e2 = new T.Vector3();
    const cord = sheet(
      rows,
      12,
      (v, w, out) => {
        const x = v * (path.length - 1),
          k = Math.min(path.length - 2, Math.floor(x)),
          thick = mix(path[k].thick, path[k + 1].thick, x - k);
        curve.getTangent(v, way);
        e1.copy(path[k].t).addScaledVector(way, -path[k].t.dot(way)).normalize();
        e2.crossVectors(way, e1);
        curve.getPoint(v, out).addScaledVector(e1, 1.5 * thick * Math.cos(w * Math.PI * 2)).addScaledVector(e2, thick * Math.sin(w * Math.PI * 2));
      },
      (_v, _w, tint) => tint.set(region.color),
    );
    keep(new T.Mesh(closeSeam(cord, rows, 12), material));
  }

  /** Luz do dia nas aberturas para fora do corpo. */
  function daylight(center: T.Vector3, facing: T.Vector3, radius: number, edge = "#e4cec2", fall = 1) {
    const disc = painted(new T.RingGeometry(0, radius, 40, 12), (p, out) =>
      out.set("#fffaf3").lerp(probeColor.set(edge), smooth(Math.hypot(p.x, p.y) / (radius * fall))),
    );
    disc.applyQuaternion(new T.Quaternion().setFromUnitVectors(up.anterior, facing)).translate(center.x, center.y, center.z);
    keep(new T.Mesh(disc, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, fog: false })));
  }
  /** O que se vê de fora pela abertura final: só a claridade. A forma do orifício é da própria parede (`slit` ou `pucker`). */
  function daylightPortal(center: T.Vector3, facing: T.Vector3, radius: number, rim: T.Color, slit?: Extract<Feature, { kind: "slit" }>, pucker = false) {
    const mat = new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: {
        uRad: { value: slit ? new T.Vector2(slit.wide, slit.long) : new T.Vector2(radius, radius) },
        uRim: { value: rim.clone() },
        uCenter: { value: slit ? new T.Color(1.25, 0.94, 0.7) : new T.Color(0.85, 0.5, 0.33) },
      },
      vertexShader: `
        varying vec2 vLocal;
        void main() {
          vLocal = position.xy;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec2 uRad;
        uniform vec3 uRim;
        uniform vec3 uCenter;
        varying vec2 vLocal;
        void main() {
          float d = length(vLocal / uRad);
          ${
            slit
              ? `// Os lábios têm espessura: a beirada rosada afunda numa sombra fina antes da claridade de fora.
          float open_ = length(vLocal / (uRad * vec2(0.62, 0.8)));
          vec3 lip = uRim * mix(1.0, 0.5, 1.0 - smoothstep(1.0, 1.24, open_));
          vec3 sky = mix(uCenter, uCenter * vec3(0.8, 0.56, 0.44), smoothstep(0.2, 1.0, open_));
          vec3 seen = mix(sky, lip, smoothstep(0.93, 1.05, open_));`
              : pucker
                // As pregas quase fecham o orifício: um ponto de claridade redondo no fundo, já escuro onde elas começam.
                ? "vec3 seen = mix(uCenter, uRim * 0.16, smoothstep(0.02, 0.3, d));"
                : "vec3 seen = mix(uCenter, uRim, smoothstep(0.0, 1.0, d));"
          }
          gl_FragColor = vec4(seen, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    const mesh = new T.Mesh(new T.CircleGeometry(slit ? slit.long * 1.6 : radius * 1.6, 48), mat);
    mesh.position.copy(center);
    if (slit) mesh.up.copy(up[slit.toward]);
    mesh.lookAt(center.clone().add(facing));
    keep(mesh);
  }
  if (route.outside) {
    const ring = P.rings[0],
      bare = !!route.regions[0].bare;
    const at = ring.c.clone().addScaledVector(ring.t, bare ? -2.6 : -0.12);
    daylight(at, ring.t, bare ? 10 : ring.r * 1.5, bare ? "#4e6268" : "#e4cec2", bare ? 0.7 : 1);
    if (route.regions[0].mirror) daylight(at.clone().setX(-at.x), ring.t.clone().setX(-ring.t.x), ring.r * 1.5);
  }
  if (exit) {
    // Luz suave vinda de fora para iluminar as pregas em volta da saída.
    const sun = new T.PointLight("#fff3e2", (exit.slit ? 0.25 : 0.5) * exit.rad * exit.rad, exit.rad * 6, 2);
    // Na fenda ela fica mais longe, para não marcar duas manchas claras no meio dos lábios.
    sun.position.copy(exit.pos).addScaledVector(exit.dir, exit.slit ? 0.32 : exit.rad * 0.45);
    keep(sun);
    daylightPortal(exit.pos.clone().addScaledVector(exit.dir, exit.rad * 0.04), exit.dir, exit.glow, exit.rim, exit.slit, !!exit.pucker);
  }
  // Borda de trás do septo (vômer), onde as duas cavidades nasais se juntam.
  route.regions.forEach((region, index) => {
    const f = region.features?.find((x) => x.kind === "split" && x.merge);
    const ring = P.rings.find((r) => r.region === index);
    if (!f || f.kind !== "split" || !ring) return;
    const edge = new T.SphereGeometry(1, 32, 40).scale((f.gap ?? 0) + 0.055, f.child * ring.aspect * 0.8, 0.2);
    edge.translate(ring.c.x, ring.c.y, ring.c.z - 0.02);
    keep(new T.Mesh(painted(edge, "#e6a79d"), material), "Septo · vômer");
  });

  for (const region of route.regions) {
    const before = scene.children.length;
    stubs(P, region);
    carina(P, region);
    // Um ramo só existe perto do trecho dele: a artéria pulmonar não pode atravessar a aorta mais adiante.
    for (const o of scene.children.slice(before)) stays.push({ o, a: P.spans[region.id][0], b: P.spans[region.id][1] });
    for (const f of region.features ?? []) {
      if (f.kind === "mouth") mouth(f);
      else if (f.kind === "tuft") tuft(f);
      else if (f.kind === "leaf") {
        const i = Math.round(P.sAt(region.id, f.at) / P.step),
          ring = P.rings[i];
        const theta = angleOf(ring, vectorOf(f.toward ?? { anterior: 1 }));
        const rho = wallRadius(P, i, theta, state);
        epiglottis(f, pointOn(ring, theta, rho * 0.97), ring.t, pointOn(ring, theta, 1).sub(ring.c).normalize(), rho);
      } else if (f.kind === "larynx") {
        const i = Math.round(P.sAt(region.id, f.at) / P.step),
          ring = P.rings[i],
          theta = angleOf(ring, vectorOf({ anterior: 1 })),
          root = pointOn(ring, theta, wallRadius(P, i, theta, state)),
          collar = keep(new T.Mesh(larynxCollar(root, ring.t, ring.c.clone().sub(root).normalize()), material), "Entrada da laringe");
        // Ao engolir, a laringe sobe ao encontro da epiglote, que sobe com ela.
        const flap = scene.children.filter((o) => o.userData.name === "Epiglote");
        folding.push({
          of: "leaf",
          built: 0,
          shape: (fold) => [collar, ...flap].forEach((o) => o.position.copy(ring.t).multiplyScalar(-f.rise * fold)),
        });
      } else if (f.kind === "colliculus") {
        const i = Math.round(P.sAt(region.id, f.at) / P.step),
          ring = P.rings[i],
          behind = angleOf(ring, up.posterior),
          root = pointOn(ring, behind, wallRadius(P, i, behind, state) + 0.05),
          inward = ring.c.clone().sub(root).normalize();
        keep(new T.Mesh(colliculusShape(root, ring.t, inward, region.color), material), "Colículo seminal");
        nearby.push(root.clone().addScaledVector(inward, 0.2));
        // Ductos da próstata: pontinhos escuros no fundo dos sulcos.
        const dots = keep(new T.InstancedMesh(new T.SphereGeometry(0.013, 10, 8), new T.MeshStandardMaterial({ color: "#4a1614", roughness: 0.6 }), 12), "Seio prostático");
        for (let n = 0; n < 12; n++) {
          const k = i + Math.round((((n >> 1) - 2.5) * 0.13) / P.step),
            theta = behind + (n % 2 ? 1 : -1) * (0.78 + 0.09 * Math.sin(n * 2.4));
          dots.setMatrixAt(n, new T.Matrix4().setPosition(pointOn(P.rings[k], theta, wallRadius(P, k, theta, state))));
        }
      } else if (f.kind === "hairs") {
        // Pelos do vestíbulo: apontam para a narina, como um filtro na entrada.
        const index = route.regions.indexOf(region);
        const rings = P.rings.map((r, i) => [r, i] as const).filter(([r]) => r.region === index && r.u < 0.85);
        const hair = new T.CylinderGeometry(0.00045, 0.0041, 1, 6, 10).translate(0, 0.5, 0);
        const shaft = hair.attributes.position;
        for (let j = 0; j < shaft.count; j++) {
          const u = shaft.getY(j);
          shaft.setX(j, shaft.getX(j) + 0.037 * u * u);
          shaft.setZ(j, shaft.getZ(j) + 0.009 * Math.sin(3.14 * u));
        }
        hair.computeVertexNormals();
        const mesh = keep(new T.InstancedMesh(hair, new T.MeshStandardMaterial({ color: "#56392e", roughness: 0.64 }), f.count), "Pelos do vestíbulo");
        let seed = 11;
        const rand = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
        const m = new T.Matrix4(),
          q = new T.Quaternion();
        for (let h = 0; h < f.count; h++) {
          const [ring, i] = rings[Math.floor(rand() * rings.length)];
          const theta = rand() * Math.PI * 2;
          const rho = wallRadius(P, i, theta, state);
          const root = pointOn(ring, theta, rho * 1.02);
          const inward = root.clone().sub(ring.c).normalize().negate();
          const dir = inward.multiplyScalar(0.75).addScaledVector(ring.t, -0.65).add(new T.Vector3(0, -0.15, 0)).normalize();
          q.setFromUnitVectors(up.superior, dir);
          const length = Math.min(rho * 0.85, 0.22 + rand() * 0.38),
            width = 0.62 + 0.48 * rand();
          q.multiply(new T.Quaternion().setFromAxisAngle(up.superior, rand() * 6.28));
          m.compose(root, q, new T.Vector3(width, length, width));
          mesh.setMatrixAt(h, m);
        }
      }
    }
  }

  // Tubos vizinhos: a boca vista da faringe, a nasofaringe vista da boca e o outro brônquio principal.
  function neighbour(annex: Annex) {
    const A = prepareRoute({ regions: annex.regions, knots: annex.knots, stop: [annex.regions[annex.regions.length - 1].id, 1] });
    const seam = seamsOf(A);
    const ports = boresOf(A, rest);
    portsOf.set(A, ports);
    for (const port of ports) {
      const { geometry, end, radius } = boreSleeve(A, port);
      const mesh = keep(new T.Mesh(geometry, material), port.f.name);
      mesh.add(new T.Mesh(new T.SphereGeometry(radius * 1.2, 16, 12).translate(end.x, end.y, end.z), new T.MeshBasicMaterial({ color: "#050304" })));
    }
    for (let from = 0, i = 1; i < A.rings.length; i++)
      if (seam(i - 1) || i === A.rings.length - 1) {
        keep(new T.Mesh(buildWall(A, from, seam(i - 1) ? i - 1 : i, false), material));
        from = i;
      }
    const teeth = annex.regions.flatMap((r) => r.features ?? []).find((f): f is Extract<Feature, { kind: "mouth" }> => f.kind === "mouth");
    if (teeth) mouth(teeth, false);
    annex.regions.forEach((r) => stubs(A, r));
    const end = A.rings[A.rings.length - 1];
    if (annex.open) daylight(end.c.clone().addScaledVector(end.t, teeth?.lips ? 2.6 : 0.12), end.t, end.r * (teeth?.lips ? 3 : 1.6));
    if (annex.lamp) {
      const light = new T.PointLight("#ffeadd", annex.lamp, 0, 2);
      light.position.copy(A.rings[Math.round(A.rings.length * 0.42)].c).y += 0.35;
      keep(light);
    }
    for (const region of route.regions)
      for (const f of region.features ?? []) {
        if (f.kind !== "opening" || f.annex !== annex.id) continue;
        // Passagem entre a borda da abertura e o começo do tubo vizinho.
        const first = A.rings[0],
          outward = vectorOf(f.toward),
          tube = new T.Color(annex.regions[0].color),
          rim = new T.Color("#c96d68");
        const p0 = new T.Vector3(),
          p1 = new T.Vector3();
        const flange = { ...f, width: f.width * 1.1, spread: f.spread * 1.1 };
        const sleeve = sheet(
          19,
          96,
          (row, w, out) => {
            // A primeira volta é uma aba por trás da parede: sem ela sobra uma fresta preta fina na borda.
            if (!row) return void openingRim(P, region.id, flange, w * Math.PI * 2, state, out).addScaledVector(outward, 0.05);
            const v = (row * 19 - 1) / 18;
            openingRim(P, region.id, f, w * Math.PI * 2, state, p0);
            const theta = angleOf(first, p0.clone().sub(first.c));
            pointOn(first, theta, wallRadius(A, 0, theta, state), p1);
            const reach = p0.distanceTo(p1) * 0.6;
            out
              .copy(p0)
              .lerp(p1, smooth(v))
              .addScaledVector(outward, reach * v * (1 - v) ** 2)
              .addScaledVector(first.t, -reach * v * v * (1 - v));
          },
          (v, _w, out) => out.copy(rim).lerp(tube, Math.max(0, (v * 19 - 1) / 18)),
        );
        keep(new T.Mesh(sleeve, material));
        if (annex.id === "nasofaringe") nose(A, region.id, f);
      }
  }
  /** Coanas vistas de baixo, com o vômer no meio e as pontas das conchas, e o palato que as fecha na deglutição. */
  function nose(A: PreparedRoute, region: string, f: Extract<Feature, { kind: "opening" }>) {
    const end = A.rings[A.rings.length - 1];
    const split = A.route.regions[end.region].features?.find((x): x is Extract<Feature, { kind: "split" }> => x.kind === "split");
    if (split) {
      const tall = split.child * end.aspect;
      const edge = new T.SphereGeometry(1, 24, 40).scale((split.gap ?? 0) + 0.05, tall * 0.98, 0.18).translate(end.c.x, end.c.y, end.c.z);
      keep(new T.Mesh(painted(edge, "#e6a79d"), material), "Septo · vômer");
      for (const side of [-1, 1])
        for (const [name, y, size] of [
          ["Concha inferior", -0.5, 0.3],
          ["Concha média", 0.12, 0.24],
        ] as const) {
          const tail = lump([size * 0.72, size, 1.5], 0.07, 28, y).translate(end.c.x + side * (split.child * 2 - 0.14), end.c.y + y * tall, end.c.z + 1.35);
          keep(new T.Mesh(painted(tail, "#d0716c"), material), name);
        }
    }
    if (route.mode !== "chyme") return;
    // Da borda da frente até a de trás: o palato mole sobe, vai para trás e tampa a passagem.
    const cols = 40,
      from: T.Vector3[] = [],
      to: T.Vector3[] = [];
    for (let k = 0; k <= cols; k++) {
      const psi = Math.PI * (1 - k / cols);
      from.push(openingRim(P, region, f, -psi, rest, new T.Vector3()));
      to.push(openingRim(P, region, f, psi, rest, new T.Vector3()));
    }
    const away = vectorOf(f.toward);
    const shelf = (fold: number) => (v: number, w: number, out: T.Vector3) => {
      const k = Math.round(w * cols),
        round = Math.sin(Math.PI * w);
      // A borda livre avança no meio e é um pouco grossa. Fechada, ela encosta na parede de trás e entra nela, sem fresta.
      const lip = Math.max(0, (v - 0.86) / 0.14),
        shut = smooth((fold - 0.6) / 0.4),
        u = v < 0.86 ? v / 0.86 : 1 + lip * mix(-0.07, 0.12, shut),
        go = Math.min(1, fold * (0.75 + 0.35 * round) + 0.25 * shut);
      out.copy(from[k]).lerp(to[k], u * go);
      out.y += fold * round * (-0.16 * Math.sin(Math.PI * Math.min(1, u * mix(0.62, 1, shut))) + (lip ? 0.16 * (1 - shut) : 0));
      out.addScaledVector(away, shut * round * (lip ? mix(-0.05, 0.1, lip) : -0.05 * smooth((v - 0.55) / 0.31)));
    };
    const cover = painted(sheet(26, cols, shelf(0)), "#cf7671");
    keep(new T.Mesh(cover, material), "Palato mole");
    foldable("palate", cover, 26, cols, shelf);
  }
  for (const annex of route.annexes ?? []) neighbour(annex);

  // ───────────── Vilosidades ─────────────

  const villusOf = route.regions.map((r) => r.features?.find((f): f is VilliFeature => f.kind === "villi"));
  /** Duas malhas simétricas em volta da câmera: perto (detalhada) e longe (simples, por dentro). */
  const furZoom = route.magnify ?? 1,
    furNear = furHalf(FUR_NEAR.reach * furZoom, P.step),
    furBack = furHalf(FUR_FAR.reach * furZoom, P.step),
    furAhead = furBack;
  let perRing = 0;
  P.rings.forEach((ring) => {
    const f = villusOf[ring.region];
    if (f) perRing = Math.max(perRing, Math.round((2 * Math.PI * ring.r) / f.spacing));
  });
  const hashOf = (a: number, b: number) => {
    const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return x - Math.floor(x);
  };
  const furScratch = createFurScratch();
  const fur = (() => {
    if (!perRing) return;
    const camS = { value: 0 };
    const near = createFurLayer(detailedFinger(), furMaterial(clock, camS, "near", waves, furZoom), furNear, perRing);
    const far = createFurLayer(simpleFinger(), furMaterial(clock, camS, "far", waves, furZoom), furAhead, perRing);
    keep(near.mesh, "Vilosidades");
    keep(far.mesh, "Vilosidades");
    return { near, far, camS };
  })();
  function tendFur(s: number, all = false) {
    if (!fur) return;
    fur.camS.value = s;
    const here = Math.round(s / P.step);
    const fill = (layer: ReturnType<typeof createFurLayer>) => (slot: number, i: number) => {
      const has = fillFurRing(layer, slot, i, P, villusOf, waveOf, state, perRing, hashOf, furScratch);
      if (!has) return 0;
      const ringRooms = clips[P.rings[i].region];
      if (!ringRooms.length) return 1;
      // As microvilosidades começam um pouco depois da boca, para nenhuma ficar espetada para fora dela.
      const first = slot * perRing;
      let kept = 0;
      for (let k = 0; k < perRing; k++) {
        const idx = first + k;
        if (layer.along.getX(idx) < -1e5) continue;
        layer.mesh.getMatrixAt(idx, furScratch.m);
        furScratch.root.setFromMatrixPosition(furScratch.m);
        if (ringRooms.some((room) => insideRoom(room, furScratch.root) > -0.1)) {
          layer.mesh.setMatrixAt(idx, furScratch.m.makeScale(0, 0, 0));
          layer.along.setX(idx, -1e6);
          layer.move.setXYZW(idx, 0, 1, 1, 0);
        } else kept = 1;
      }
      return kept;
    };
    updateFurLayer(fur.near, here, true, Infinity, fill(fur.near));
    updateFurLayer(fur.far, here, all, FUR_BUDGET, fill(fur.far));
  }

  // ───────────── O que passa por dentro ─────────────

  let seed = 3;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const spinner = () => new T.Quaternion().setFromEuler(new T.Euler(rand() * 6.3, rand() * 6.3, 0));
  const modeAt = (i: number): Mode => regionAt(i).mode ?? route.mode;
  /** Partículas: ar, urina, bile, líquor ou hemácias. Uma viagem pode ter mais de um tipo (a água vira sangue e depois urina). */
  const streams = [...new Set(route.regions.map((r) => r.mode ?? route.mode))]
    .filter((mode): mode is Stream => mode !== "chyme")
    .map((mode) => {
      const look = flowLook[mode];
      let geometry: T.BufferGeometry = mode === "urine" ? new T.SphereGeometry(look.radius, 14, 10) : new T.SphereGeometry(look.radius, 8, 6);
      if (mode === "blood") {
        // Hemácia: disco bicôncavo de baixo para cima, mantendo as normais viradas para fora.
        const outline: T.Vector2[] = [];
        for (let k = 0; k <= 12; k++) {
          const x = k / 12;
          outline.push(new T.Vector2(look.radius * x, -(look.radius * 0.3 * (0.35 + 1.4 * x * x) * Math.sqrt(1 - x * x) + 0.001)));
        }
        for (let k = 12; k >= 0; k--) outline.push(new T.Vector2(outline[k].x, -outline[k].y));
        geometry = new T.LatheGeometry(outline, 18);
      }
      const mesh = keep(
        new T.InstancedMesh(
          geometry,
          new T.MeshStandardMaterial({ color: look.color, emissive: look.emissive, transparent: look.opacity < 1, opacity: look.opacity, roughness: mode === "blood" ? 0.45 : 0.2, side: T.DoubleSide }),
          look.count,
        ),
        "@" + mode,
      );
      mesh.frustumCulled = false;
      const motes = Array.from({ length: look.count }, () => ({ s: rand() * P.length, theta: rand() * Math.PI * 2, f: rand() * 0.7, speed: 0.7 + rand() * 0.6, spin: spinner(), bolus: 0.3 + rand() * 0.4 }));
      if (mode === "blood") motes.forEach((_, n) => mesh.setColorAt(n, color.set("#a3121b")));
      const cells: Cell[] = mode === "blood" ? motes.map((m) => ({ s: m.s, x: 0, y: 0, speed: 0.85 + rand() * 0.3, hold: rand(), show: 0 })) : [];
      return { mode, mesh, motes, cells };
    });
  // Onde o fluxo pode ser barrado: valvas cardíacas e o esfíncter da ampola.
  const gates = route.regions.flatMap((region) =>
    (region.features ?? []).flatMap((f) =>
      f.kind === "sphincter" && route.pump === "meal" ? [{ s: P.sAt(region.id, f.at), open: () => state.voiding }] : [],
    ),
  );
  const tints = route.regions.map((r) => [new T.Color(r.tint ?? "#a3121b"), new T.Color(r.tintTo ?? r.tint ?? "#a3121b")]);

  /** Alimento: pedaços que vão à frente da câmera, batem nas paredes e mudam de aspecto a cada trecho. */
  const load = (() => {
    const first = route.regions.find((r) => r.cargo)?.cargo;
    if (!first) return;
    const cap = 20,
      clear = !!first.clear;
    const many = (geometry: T.BufferGeometry, look: T.MeshPhysicalMaterialParameters, count: number, name: string) => {
      const mesh = keep(new T.InstancedMesh(geometry, new T.MeshPhysicalMaterial(look), count), name);
      mesh.frustumCulled = false;
      for (let n = 0; n < count; n++) {
        mesh.setMatrixAt(n, new T.Matrix4().makeScale(0, 0, 0));
        mesh.setColorAt(n, color.set(first.color));
      }
      return mesh;
    };
    const drops = 260,
      crumbs = clear ? 0 : 80;
    return {
      cap,
      drops,
      crumbs,
      clear,
      mesh: many(clear ? lump([1, 1, 1], 0.08, 24) : lump([1, 1, 1], 0.17, 40, 2), clear ? { roughness: 0.05, transparent: true, opacity: 0.5, clearcoat: 1, emissive: "#3d7d99", emissiveIntensity: 0.5 } : { roughness: 0.55, clearcoat: 0.45, clearcoatRoughness: 0.35 }, cap, "@meal"),
      /** O líquido que corre junto: gotas soltas e fios que escorrem pela parede. */
      juice: many(new T.SphereGeometry(1, 10, 8), clear ? { roughness: 0.04, transparent: true, opacity: 0.45, clearcoat: 1, emissive: "#3d7d99", emissiveIntensity: 0.6 } : { roughness: 0.12, transparent: true, opacity: 0.72, clearcoat: 1, clearcoatRoughness: 0.08 }, drops, "@juice"),
      /** Restos presos à parede, por onde o alimento já passou. */
      rest: crumbs ? many(lump([1, 1, 1], 0.12, 22, 5), { roughness: 0.5, clearcoat: 0.5, clearcoatRoughness: 0.3 }, crumbs, "@residue") : undefined,
      // Tudo muda aos poucos de um trecho para o outro.
      now: { ...first, sink: first.sink ?? 0, mixed: first.mixed ?? 0, cluster: first.cluster ?? 0, wet: first.wet ?? 0, rear: first.rear ?? 0, part: first.part ?? 0, front: 1.4, show: 0 },
      tint: new T.Color(first.color),
      tints: route.regions.map((r) => new T.Color((r.cargo ?? first).color)),
      phase: 0,
      /** O quanto a comida já foi mastigada, de 0 a 1. */
      chewed: 0,
      bits: Array.from({ length: cap }, (_, n) => {
        // Direções espalhadas por igual numa esfera: juntos, os pedaços formam o bolo.
        const y = 1 - (2 * (n + 0.5)) / cap,
          turn = n * 2.399963,
          flat = Math.sqrt(1 - y * y);
        return { at: ((n + 1) * 0.618034) % 1, seed: rand(), big: 0.78 + rand() * 0.44, spin: spinner(), axis: new T.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize(), way: new T.Vector3(flat * Math.cos(turn), y, flat * Math.sin(turn)), origin: new T.Color(plate[n % plate.length]), shade: 0.88 + rand() * 0.24 };
      }),
      wetBits: Array.from({ length: drops }, () => ({ s: rand() * P.length, theta: rand() * Math.PI * 2, f: rand(), speed: 0.7 + rand() * 0.6, big: 0.55 + rand() * 0.75, shade: 0.85 + rand() * 0.4 })),
    };
  })();

  // Cordas tendíneas: fios finos e levemente curvos dos folhetos até a ponta dos músculos papilares.
  type Chord = { valve: Valve; cusp: number; a: number; valveRing: number; tipRing: number; tipTheta: number; fan: number };
  const chords: Chord[] = [];
  route.regions.forEach((region, index) =>
    (region.features ?? []).forEach((f) => {
      if (f.kind !== "valve" || !f.papillary) return;
      // As cordas nascem na borda livre dos folhetos, do lado do ventrículo.
      const valveRing = Math.round(P.sAt(region.id, f.at + f.width * 0.6) / P.step);
      const next = route.regions[index + 1];
      for (const combo of f.papillary) {
        const mound = next?.features?.find((m) => m.kind === "mound" && m.height > 0 && JSON.stringify(m.toward) === JSON.stringify(combo));
        if (!next || !mound || mound.kind !== "mound") continue;
        const tipRing = Math.round(P.sAt(next.id, mound.at) / P.step);
        const tipTheta = angleOf(P.rings[tipRing], vectorOf(combo));
        const theta0 = angleOf(P.rings[valveRing], vectorOf(combo));
        const valve = valves.find((x) => x.v.region === region)!.v;
        for (const d of [-0.42, -0.2, 0, 0.2, 0.42]) {
          const { cusp, a } = leafAt(valve, theta0 + d);
          chords.push({ valve, cusp, a: Math.max(-0.92, Math.min(0.92, a)), valveRing, tipRing, tipTheta: tipTheta + d * 0.15, fan: d });
        }
      }
    }),
  );
  let strung = "";
  const CHORD_SEGS = 10,
    CHORD_SIDES = 6,
    chordVerts = (CHORD_SEGS + 1) * CHORD_SIDES;
  const chordCos = Array.from({ length: CHORD_SIDES }, (_, j) => Math.cos((j / CHORD_SIDES) * Math.PI * 2)),
    chordSin = Array.from({ length: CHORD_SIDES }, (_, j) => Math.sin((j / CHORD_SIDES) * Math.PI * 2)),
    chordPts = Array.from({ length: CHORD_SEGS + 1 }, () => new T.Vector3()),
    chordDists = new Float32Array(CHORD_SEGS + 1);
  const cFrom = new T.Vector3(),
    cTo = new T.Vector3(),
    cMid = new T.Vector3(),
    cCtrl = new T.Vector3(),
    cAxis = new T.Vector3(),
    cOut = new T.Vector3(),
    cSide = new T.Vector3(),
    cTan = new T.Vector3(),
    cN = new T.Vector3(),
    cB = new T.Vector3();
  const tendons = (() => {
    if (!chords.length) return;
    const count = chords.length * chordVerts;
    const pos = new Float32Array(count * 3),
      norm = new Float32Array(count * 3),
      col = new Float32Array(count * 3),
      fade = new Float32Array(count);
    const leaflet = new T.Color("#cfa095"),
      midTint = new T.Color("#d8aba0"),
      muscle = new T.Color("#b86b65");
    const index: number[] = [];
    for (let c = 0; c < chords.length; c++) {
      const base = c * chordVerts;
      for (let i = 0; i <= CHORD_SEGS; i++) {
        const t = i / CHORD_SEGS;
        // Creme rosado acompanhando o tecido em volta, do folheto ao músculo papilar.
        const tone = t < 0.5 ? probeColor.copy(leaflet).lerp(midTint, t * 2) : probeColor.copy(midTint).lerp(muscle, (t - 0.5) * 2);
        for (let j = 0; j < CHORD_SIDES; j++) col.set([tone.r, tone.g, tone.b], (base + i * CHORD_SIDES + j) * 3);
        if (i < CHORD_SEGS)
          for (let j = 0; j < CHORD_SIDES; j++) {
            const a = base + i * CHORD_SIDES + j,
              b = base + i * CHORD_SIDES + ((j + 1) % CHORD_SIDES),
              a1 = a + CHORD_SIDES,
              b1 = b + CHORD_SIDES;
            // Face para fora: ao contrário a luz não pega e o fio sai preto.
            index.push(a, b, a1, b, b1, a1);
          }
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(pos, 3));
    g.setAttribute("normal", new T.BufferAttribute(norm, 3));
    g.setAttribute("color", new T.BufferAttribute(col, 3));
    g.setAttribute("aFade", new T.BufferAttribute(fade, 1));
    g.setIndex(index);
    const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.48, transparent: true, depthWrite: false, side: T.DoubleSide });
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader = "attribute float aFade;\nvarying float vFade;\n" + shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n  vFade = aFade;");
      shader.fragmentShader =
        "varying float vFade;\n" + shader.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\n  diffuseColor.a *= vFade;\n  if (diffuseColor.a < 0.01) discard;");
    };
    const mesh = keep(new T.Mesh(g, mat), "Cordas tendíneas");
    mesh.frustumCulled = false;
    return { mesh, pos, norm, fade };
  })();

  // Troca de gases: no alvéolo o oxigênio vai do ar para a parede; no capilar ele vem da parede para o sangue.
  const trade = route.regions.find((r) => r.features?.some((f) => f.kind === "gas") || (r.features?.some((f) => f.kind === "alveoli") && r.features.some((f) => f.kind === "sphere")));
  const gasSeeds = Array.from({ length: trade ? 110 : 0 }, (_, n) => ({ oxygen: n % 2 === 0, s: mix(P.spans[trade!.id][0], P.spans[trade!.id][1], rand()), theta: rand() * Math.PI * 2, phase: rand() }));
  const gas = trade ? keep(new T.InstancedMesh(new T.SphereGeometry(0.018, 8, 6), new T.MeshBasicMaterial({ transparent: true, opacity: 0.9 }), gasSeeds.length), "@gas") : undefined;
  if (gas) {
    gas.frustumCulled = false;
    gasSeeds.forEach((g, n) => gas.setColorAt(n, color.set(g.oxygen ? "#59b8ff" : "#c08cff")));
  }
  const inBlood = !!trade && (trade.mode ?? route.mode) === "blood";

  // Jato de urina do outro óstio, dentro da bexiga.
  const spout = route.landmarks.find((m) => m.name === "Óstio ureteral direito" && m.p);
  const jets = spout ? keep(new T.InstancedMesh(new T.SphereGeometry(0.035, 8, 6), new T.MeshStandardMaterial({ color: "#f5d877", emissive: "#7a5c12", transparent: true, opacity: 0.85 }), 60), "@urine") : undefined;
  if (jets) jets.frustumCulled = false;
  const jetSeeds = Array.from({ length: 60 }, () => [rand() - 0.5, rand() - 0.5, rand()]);

  // ───────────── Viagem ─────────────

  let s = startAt(P, start),
    target = s,
    /** Voltando pelo mesmo caminho; `facing` vai de 0 (olhando para a frente) a 1 (virada para trás). */
    back = !!(route.roundTrip && options.back),
    facing = back ? 1 : 0,
    hold = 0,
    yaw = 0,
    pitch = 0,
    /** Para onde o olhar volta sozinho: 0 é a frente e π é para trás. */
    home = 0,
    /** Segundos desde que a pessoa parou de arrastar. */
    idle = 9,
    homing = false,
    picked: { name: string; region: string; point: T.Vector3 } | undefined,
    playing = false,
    // A velocidade sobe e desce aos poucos: sem arranque nem freada.
    drive = 0,
    pace = 1,
    working = route.pump !== "meal",
    slow = true,
    beatTime = 0.48,
    names = true,
    time = 0,
    singleFlow = 0,
    veil = 0,
    leap: { to: number; back: boolean } | undefined,
    last = performance.now(),
    frame = 0,
    disposed = false,
    reported = 0,
    air = 0,
    /** Ver só o líquido, sem os pedaços; `juicy` passa de um para o outro. */
    liquid = false,
    juicy = 0,
    /** Bexiga: quanto se quer dela cheia, quanto ela já encheu e se a câmera está dentro da urina. */
    wanted = 0,
    filled = 0,
    drowned = 0,
    sound: ReturnType<typeof lumenSound>,
    /** Deglutição: o palato fecha o nariz e a epiglote fecha a laringe, cada um no seu tempo. */
    palate = 0,
    leaf = 0,
    /** Quanto o bolo já desceu depois que a epiglote se fechou. */
    dive = 0,
    loop = 0,
    /** O quanto o olhar ainda procura o caminho do nariz, antes de engolir. */
    seeking = 1,
    /** Altura da câmera atrás do palato, de 0 a 1. */
    peek = 0;
  let drag: { x: number; y: number; id: number; far: number } | undefined;
  const camUp = new T.Vector3(0, 1, 0);
  const m4 = new T.Matrix4(),
    size3 = new T.Vector3(1, 1, 1),
    still = new T.Quaternion(),
    turned = new T.Quaternion();
  /** Ângulo entre -π e π. */
  const wrapped = (x: number) => x - Math.PI * 2 * Math.floor((x + Math.PI) / (Math.PI * 2));
  /** Para que lado do caminho a câmera olha: 1 para o fim, -1 para o começo. */
  const viewSense = () => (facing > 0.5 ? -1 : 1) * (Math.cos(yaw) < 0 ? -1 : 1);
  const lastLook = new T.Vector3();
  let fresh = true;
  // Alcance da parede em cada anel: a luz e a névoa acompanham, como num endoscópio que se ajusta à cavidade.
  const reach = P.rings.map((ring, i) => {
    const region = route.regions[ring.region];
    if (region.room) return Math.min(...region.room.radii);
    if (region.bare) return 2.4;
    const wall = ringWall(P, i, state);
    let most = 0;
    for (let k = 0; k < 12; k++) most = Math.max(most, wall((k / 12) * Math.PI * 2));
    return most;
  });
  // A luz responde ao espaço logo à frente: ao entrar na bexiga ela já abre.
  const span = Math.round(3.6 / P.step);
  const ahead = [1, -1].map((sense) => reach.map((_, i) => Math.max(...(sense > 0 ? reach.slice(i, i + span) : reach.slice(Math.max(0, i - span), i + 1)))));
  let glow = 0,
    murk = 0.1;
  /** Largura média em volta da câmera. */
  const near = (at: number) => {
    const i = ringAt(at).i,
      a = Math.max(0, i - 5),
      b = Math.min(reach.length, i + 9);
    let sum = 0;
    for (let k = a; k < b; k++) sum += reach[k];
    return sum / (b - a);
  };
  const marks: (Landmark & { s: number; point: T.Vector3; soft?: boolean; filled?: number; hidden?: number; looked?: number; walled?: boolean })[] = route.landmarks.map((m) => ({ ...m, ...landmarkPoint(P, m, state) }));
  // O nome do trecho se repete ao longo dele, na parede livre: há sempre algo escrito adiante.
  const named = marks.length;
  for (const region of route.regions) {
    const span = P.spans[region.id];
    if (!span || region.bare || region.room || region.id.endsWith("-divisao")) continue;
    // A valva já tem o nome preso no folheto.
    if (region.features?.some((f) => f.kind === "valve")) continue;
    // Em tubos finos e curvos o nome discreto se repete mais perto, para não sumir atrás da curva.
    const midRing = P.rings[Math.min(P.rings.length - 1, Math.round((span[0] + span[1]) / 2 / P.step))];
    const stepLen = Math.min(6, Math.max(1.5, midRing.r * 5));
    const long = span[1] - span[0],
      times = Math.max(1, Math.round(long / stepLen));
    for (let k = 0; k < times; k++) {
      const u = (k + 0.62) / times,
        spots = (["left", "right", "anterior", "posterior", "superior", "inferior"] as Dir[]).map((d) => {
          const mark: Landmark = { name: region.name, at: [region.id, u], toward: { [d]: 1 } };
          const place = landmarkPoint(P, mark, state),
            across = 1 - Math.abs(P.rings[Math.min(P.rings.length - 1, Math.round(place.s / P.step))].t.dot(up[d]));
          const room = Math.min(3, ...marks.slice(0, named).map((m) => m.point.distanceTo(place.point)));
          return { mark, ...place, score: across > 0.3 ? room + (d === "left" || d === "right" ? 0.4 : 0) : -1 };
        });
      const best = spots.sort((a, b) => b.score - a.score)[0];
      // Um trecho curto que já tem o próprio nome escrito não precisa de outro.
      if (best.score > 0.25 && !marks.some((m) => m.name === region.name && Math.abs(m.s - best.s) < Math.min(1.6, stepLen * 0.65))) marks.push({ ...best.mark, s: best.s, point: best.point, soft: true });
    }
  }
  const sight = new T.Raycaster();
  // Na digestão a câmera vai com o bolo: o palato sobe e a epiglote se dobra enquanto ela passa pela faringe.
  const gulp = folding.length && P.spans.istmo && P.spans["esfincter-superior"] ? [P.spans.istmo[0] + 0.3, P.spans["esfincter-superior"][1]] : undefined;
  /** Paradas da viagem: a câmera espera até a pessoa ver a mastigação, o palato e a epiglote. */
  const holds = (route.holds ?? []).map((h) => ({ ...h, s: P.sAt(...h.at), left: h.seconds }));
  const holdFor = (why: "nose" | "leaf") => holds.find((h) => h.why === why);

  function ringAt(value: number) {
    const x = Math.min(P.rings.length - 1.001, Math.max(0, value / P.step));
    const i = Math.floor(x);
    return { i, k: x - i, a: P.rings[i], b: P.rings[i + 1] ?? P.rings[i] };
  }
  /** Lugar da câmera, entre dois anéis. */
  function eyeAt(value: number, out = new T.Vector3()) {
    const { a, b, k } = ringAt(value);
    return out.copy(a.eye).lerp(b.eye, k);
  }
  const glances = (route.glances ?? []).map((g) => ({ ...g, s: P.sAt(...g.at), home: P.sAt(g.at[0], g.back ?? g.at[1]), dir: vectorOf(g.toward) }));
  /** Olhar antes de engolir: a câmera sobe atrás do palato, como o espelho do exame, e vê as coanas. */
  const search = glances.find((g) => g.before);
  function resize() {
    const w = canvas.clientWidth || 1,
      h = canvas.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Em tela estreita o campo abre: senão, no celular, só se vê um pedaço da parede.
    camera.fov = w < h ? 92 : 80;
    camera.updateProjectionMatrix();
  }
  const resizer = new ResizeObserver(resize);
  resizer.observe(canvas);
  resize();

  /** Para onde se olha andando num sentido: a média de três pontos à frente, para a cabeça girar antes da curva. */
  function lookAlong(sense: number, center: T.Vector3) {
    const look = new T.Vector3(),
      p = new T.Vector3();
    for (const d of [0.5, 0.95, 1.4]) look.add(eyeAt(Math.max(0, Math.min(P.length, s + d * sense)), p).sub(center));
    if (look.lengthSq() < 1e-4) look.copy(ringAt(s).a.t).multiplyScalar(sense);
    return look.normalize();
  }
  function place() {
    const { a } = ringAt(s);
    const center = eyeAt(s);
    const look = lookAlong(facing > 0.5 ? -1 : 1, center);
    const wanted = up[route.regions[a.region].up].clone();
    if (facing > 0 && facing < 1) {
      // Meia-volta: gira em torno do "para cima" da câmera.
      look.copy(lookAlong(1, center)).applyAxisAngle(camUp, facing * Math.PI);
      wanted.copy(camUp);
    }
    wanted.sub(look.clone().multiplyScalar(wanted.dot(look)));
    // Olhando quase na direção do "para cima" do trecho, o alvo fica instável: a câmera só acompanha a curva.
    const steady = wanted.lengthSq() > 0.12;
    if (fresh) {
      if (!steady) wanted.copy(up.superior).sub(look.clone().multiplyScalar(look.y));
      if (wanted.lengthSq() < 0.02) wanted.copy(up.anterior).sub(look.clone().multiplyScalar(look.z));
      camUp.copy(wanted.normalize());
    } else {
      // A orientação acompanha a curva do tubo (sem girar sozinha) e se ajeita devagar para o lado do trecho.
      camUp.applyQuaternion(new T.Quaternion().setFromUnitVectors(lastLook, look));
      camUp.sub(look.clone().multiplyScalar(camUp.dot(look))).normalize();
      if (steady) camUp.lerp(wanted.normalize(), 0.035).normalize();
    }
    lastLook.copy(look);
    fresh = false;
    const above = camUp.clone();
    if (search && !back) {
      // Quem se vira para trás olha para a boca, e não para o nariz.
      const weight = seeking * Math.exp(-(((s - search.s) / search.width) ** 2)) * (1 - smooth((Math.abs(wrapped(yaw)) - 1.2) / 1));
      if (weight > 0.01) {
        const see = vectorOf(search.see ?? search.toward),
          turn = lookBehind(look, mix(riseOf(search.dir), riseOf(see), peek), weight);
        look.applyQuaternion(turn);
        above.applyQuaternion(turn);
        // O alto da pessoa fica em cima da tela, mesmo para quem abriu a viagem já na garganta.
        const upright = up.superior.clone().addScaledVector(look, -look.y);
        if (upright.lengthSq() > 0.01) above.applyAxisAngle(look, Math.atan2(probe.crossVectors(above, upright).dot(look), above.dot(upright)) * smooth(weight * 1.05));
        if (search.peek) center.lerp(probe.set(...search.peek), peek * smooth(weight * 1.05));
      }
    }
    const right = new T.Vector3().crossVectors(look, above).normalize();
    const swing = wrapped(yaw);
    // Olhando para trás, a cabeça segue a curva do caminho que ficou para trás, e não a reta oposta.
    const behind = smooth((Math.abs(swing) - 1.3) / 1.5);
    const dir = look.clone().applyAxisAngle(above, -yaw);
    if (behind > 0) {
      const back = lookAlong(facing > 0.5 ? 1 : -1, center),
        straight = look.clone().negate();
      dir.applyQuaternion(still.identity().slerp(turned.setFromUnitVectors(straight, back), behind));
      still.identity();
    }
    dir.applyAxisAngle(right.copy(dir).cross(above).normalize(), pitch).normalize();
    // Quem está olhando em volta manda na câmera: ela só vira a cabeça sozinha para quem olha para a frente.
    const free = 1 - smooth((Math.hypot(swing, pitch) - 0.15) / 0.5);
    for (const g of glances) {
      if (g.before) continue;
      const weight = free * Math.exp(-(((s - (back ? g.home : g.s)) / g.width) ** 2));
      if (weight < 0.01) continue;
      const axis = dir.clone().cross(g.dir);
      if (axis.lengthSq() > 1e-4) dir.applyAxisAngle(axis.normalize(), Math.min(g.turn, dir.angleTo(g.dir)) * weight);
    }
    camera.position.copy(center);
    camera.up.copy(above);
    camera.lookAt(center.clone().add(dir));
  }


  // Parede em repouso, medida uma vez por anel: basta para as hemácias não encostarem nela.
  const SIDES = 24,
    calmWalls: (Float32Array | undefined)[] = [],
    squeezes = route.regions.map((r) => r.features?.find((f): f is Extract<Feature, { kind: "chamber" }> => f.kind === "chamber" && !!f.squeeze)?.squeeze);
  function calmWall(at: number, theta: number) {
    const i = Math.max(0, Math.min(P.rings.length - 1, Math.round(at / P.step)));
    let table = calmWalls[i];
    if (!table) {
      const wall = ringWall(P, i, rest, true);
      table = calmWalls[i] = Float32Array.from({ length: SIDES }, (_, k) => wall((k / SIDES) * Math.PI * 2));
    }
    const x = ((theta / (Math.PI * 2) + 2) % 1) * SIDES,
      k = Math.floor(x) % SIDES,
      chamber = squeezes[P.rings[i].region];
    return Math.min(table[k], table[(k + 1) % SIDES]) * (chamber ? 1 - 0.2 * contraction(state.beat ?? 0.6, chamber) : 1);
  }
  let spreadCells = true;
  /** Hemácias: cada uma no seu lugar, sem atravessar outra, a parede ou uma valva fechada. */
  function flowBlood(stream: (typeof streams)[number], dt: number, lo: number, hi: number) {
    const { mesh, cells } = stream,
      beat = state.beat ?? 0,
      quick = working ? bloodPush(beat) * (slow ? 1.2 : 4) : 0;
    singleFlow += quick * 0.53 * dt;
    if (!mesh.visible) return;
    const barriers: Barrier[] = valves
      .filter((v) => v.s > lo - 3 && v.s < hi + 3)
      .map((v) => {
        const [before, after] = valveReach[v.type],
          // Com a câmera dentro dela, a valva fica aberta: não há pressa.
          kept = v.open > 0.8 && valveOpen(beat, v.type) < 0.8;
        return { s: v.s, before: (before + 0.12) * v.v.r, after: (after + 0.12) * v.v.r, closed: 1 - v.open, left: kept || !working ? Infinity : closesIn(beat, v.type, slow ? 0.3 : 1) };
      });
    const radius = flowLook.blood.radius;
    stepCells(cells, { lo, hi, radius, rand, barriers, wall: calmWall, speed: (at) => quick * Math.min(1, 0.35 + ringAt(at).a.r * 0.7) }, dt, spreadCells);
    spreadCells = false;
    cells.forEach((cell, n) => {
      let pos = cell.s,
        queued = false;
      // Hemácias num capilar vão em fila, sem encostar uma na outra.
      if (n % SINGLE_STRIDE === 0) {
        const qS = singleFileS(n / SINGLE_STRIDE, SINGLE_COUNT, lo, singleFlow, SINGLE_GAP);
        if (qS >= lo && qS <= hi) {
          const qHit = ringAt(qS);
          if (qHit.a.r < 0.32 && modeAt(qHit.i) === "blood") {
            pos = qS;
            queued = true;
          }
        }
      }
      const { i, a: ring } = ringAt(pos),
        single = ring.r < 0.32,
        far = Math.abs(pos - s);
      let scale = pos >= lo && pos <= hi && modeAt(i) === "blood" ? smooth((far - (single ? 1 : 0.55)) / 0.35) * smooth(Math.min(pos - lo, hi - pos) / 0.3) : 0;
      // Onde o vaso afina, as soltas somem aos poucos e a fila começa.
      if (single) scale *= queued ? ((ring.r * 0.74) / radius) * smooth((0.325 - ring.r) / 0.03) : 0;
      else scale *= cell.show * smooth((ring.r - 0.32) / 0.1);
      if (single) point.copy(ring.c);
      else {
        const theta = Math.atan2(cell.y, cell.x),
          { a, b, k } = ringAt(pos),
          rho = calmWall(pos, theta) * Math.hypot(cell.x, cell.y);
        pointOn(a, theta, rho, point).lerp(pointOn(b, theta, rho, probe), k);
      }
      const hide = tuftClip[ring.region];
      if (hide && ring.u > 0.5 && point.distanceTo(hide.center) > hide.radius) scale = 0;
      mesh.setMatrixAt(n, m4.compose(point, stream.motes[n].spin, size3.setScalar(scale)));
      if (scale) mesh.setColorAt(n, color.copy(tints[ring.region][0]).lerp(tints[ring.region][1], ring.u));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  /** Partículas do trecho em que a câmera está. */
  function flowMotes(dt: number) {
    const sense = viewSense();
    const lo = Math.max(0, s - (sense < 0 ? 7 : 1.5)),
      hi = Math.min(P.length, s + (sense < 0 ? 1.5 : 7));
    const near = modeAt(ringAt(s).i),
      far = modeAt(ringAt(sense < 0 ? lo : hi).i);
    for (const stream of streams) {
      const { mode, mesh, motes } = stream;
      mesh.visible = mode === near || mode === far;
      if (mode === "blood") {
        flowBlood(stream, dt, lo, hi);
        continue;
      }
      if (!mesh.visible) continue;
      motes.forEach((mote, n) => {
        const { a: prevRing } = ringAt(mote.s);
        const region = route.regions[prevRing.region],
          wave = waveOf(region),
          push = wave?.kind === "peristalsis" ? wave : undefined;
        let speed = 0;
        if (mode === "air") speed = air * 5;
        else if (mode === "bile") speed = 0.5 + 1.6 * state.voiding;
        else if (mode === "urine") speed = push ? push.speed : region.room ? 0.5 : 1.5;
        else speed = 0.6;
        if (!working && mode !== "bile") speed = 0;
        let next = mote.s + speed * (push ? 1 : mote.speed) * dt;
        // Uma valva fechada ou o esfíncter em jejum seguram o que chega até eles.
        for (const gate of gates) if (mote.s < gate.s && next >= gate.s - 0.12 && gate.open() < 0.35) next = Math.min(next, Math.max(mote.s, gate.s - 0.12 - mote.f * 0.4));
        mote.s = next;
        // Depois de um salto da câmera, as partículas se espalham de novo em volta dela.
        if (mote.s < lo - 1 || mote.s > hi + 1) mote.s = lo + rand() * (hi - lo);
        if (mote.s < lo) mote.s = hi - rand() * 0.5;
        if (mote.s > hi) {
          mote.s = lo + rand() * 0.5;
          // No ureter, a urina viaja em bolos entre duas ondas de contração.
          const w = waveOf(regionAt(ringAt(mote.s).i));
          if (w?.kind === "peristalsis") {
            const phase = (((mote.s - (state.time ?? 0) * w.speed) % w.spacing) + w.spacing) % w.spacing;
            mote.s += mote.bolus * w.spacing - phase;
            if (mote.s < lo) mote.s += w.spacing;
          }
        }
        const pos = mote.s;
        const { i, a: ring } = ringAt(pos);
        // Na saída as gotas continuam à vista até deixarem o corpo.
        let scale = Math.abs(pos - s) > (mode === "urine" && route.opensOut && pos > P.length - 1.2 ? 0.2 : 0.7) && pos >= lo && pos <= hi && modeAt(i) === mode ? 1 : 0;
        if (mode === "urine") scale *= Math.min(1.4, 0.5 + ring.r) * Math.min(1, Math.abs(pos - s) / 0.9);
        pointOn(ring, mote.theta, wallRadius(P, i, mote.theta, state) * mote.f, point);
        const hide = tuftClip[ring.region];
        if (hide && ring.u > 0.5 && point.distanceTo(hide.center) > hide.radius) scale = 0;
        mesh.setMatrixAt(n, m4.compose(point, still, size3.setScalar(scale)));
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  const ballAt = new T.Vector3(),
    ballTwin = new T.Vector3(),
    way = new T.Vector3(),
    roll = new T.Quaternion();
  /** Quanto o tubo está aberto na distância `at`, contando a onda e os esfíncteres. */
  function gapAt(at: number) {
    const { i, a, b, k } = ringAt(at);
    const region = route.regions[a.region],
      wave = waveOf(region),
      half = mix(a.r, b.r, k) * Math.min(1, a.aspect);
    let room = half * (wave ? 1 - squeezeAt(wave, at, state.time ?? 0) * waveEdge(a.u) : 1);
    if (region.features?.some((f) => f.kind === "sphincter")) {
      const wall = ringWall(P, i, state);
      for (let j = 0; j < 6; j++) room = Math.min(room, wall((j / 6) * Math.PI * 2));
    }
    return { half, room };
  }
  /** O alimento à frente da câmera: pedaços que se mastigam, se juntam num bolo, se desfazem e engrossam de novo. */
  function carryLoad(dt: number, snap: boolean) {
    if (!load) return;
    const lastRing = P.rings.length - 1;
    // Menor raio real da parede numa janela longitudinal e angular, para nada cruzar pregas nem haustros.
    const clearWall = (idx: number, theta: number, reachRings: number, spreadTheta: number) => {
      let minR = Infinity;
      const half = Math.floor(reachRings / 2);
      const offsets = reachRings > 1 ? [-reachRings, -half, 0, half, reachRings] : reachRings === 1 ? [-1, 0, 1] : [0];
      for (const di of offsets) {
        const ri = Math.max(0, Math.min(lastRing, idx + di));
        const wall = ringWall(P, ri, state);
        minR = Math.min(minR, wall(theta));
        if (spreadTheta > 0) minR = Math.min(minR, wall(theta - spreadTheta), wall(theta + spreadTheta));
      }
      return minR;
    };
    const { i: hereAt, a: here } = ringAt(s);
    const place = regionAt(ringAt(Math.min(P.stop, s + (regionAt(hereAt).bare ? 0 : 1.2))).i),
      want = place.cargo;
    const now = load.now,
      k = snap ? 1 : Math.min(1, dt * 1.6);
    now.show += ((want ? 1 : 0) - now.show) * k;
    // Diante da epiglote em pé, o bolo espera em cima; ela se dobra e só então ele desce. Aberta de novo, chega outro bolo.
    if (gulp) {
      const waited = dive;
      dive = leaf > 0.6 ? Math.min(1, dive + dt / 1.1) : leaf < 0.25 ? 0 : dive;
      if (waited > 0.5 && !dive) now.show = 0;
    }
    const front = gulp && s > P.spans.istmo[1] && s < gulp[1] ? mix(Math.min(now.front, 1.1), now.front, smooth(dive)) : now.front,
      part = now.part * (gulp ? smooth(dive * 1.6) : 1);
    if (want) {
      for (const key of ["count", "size", "gap", "stray"] as const) now[key] += (want[key] - now[key]) * k;
      for (const key of ["sink", "mixed", "cluster", "wet", "rear", "part"] as const) now[key] += ((want[key] ?? 0) - now[key]) * k;
      now.front += ((want.front ?? 0.95 + here.r * Math.min(1, here.aspect) * (0.55 + 0.9 * now.size)) - now.front) * k;
      load.tint.lerp(color.set(want.color), k);
    }
    const clockNow = state.time ?? 0,
      shown0 = now.show * (1 - juicy);
    juicy += ((liquid ? 1 : 0) - juicy) * (snap ? 1 : Math.min(1, dt * 4));
    load.mesh.visible = shown0 > 0.02;
    const chewed = place.id === "labios" ? load.chewed : 0,
      count = now.count + 9 * chewed,
      size = now.size * (1 - 0.5 * chewed),
      mixed = now.mixed * (1 - 0.3 * chewed);
    const long = Math.max(0.3, now.count * now.gap);
    if (load.mesh.visible) {
      // Poucos pedaços vão juntos com a câmera; o quimo e a pasta escorrem devagar.
      if (working) load.phase += (dt * 0.22 * smooth((now.count - 4) / 5) * (1 - now.cluster)) / long;
      // O bolo: uma bola só, que encosta numa parede e na outra.
      const mid = Math.min(P.length - 0.05, s + front + 0.25),
        tube = gapAt(mid),
        ring = ringAt(mid).a;
      const ball = Math.min(tube.half * size, tube.room * 0.88) * (1 - 0.28 * part),
        longer = Math.min(1.7, (tube.half * size) / Math.max(1e-3, ball));
      const [bx, by] = bounce(clockNow, 0.37);
      eyeAt(mid, ballAt);
      const sway = now.stray * Math.max(0, tube.room - ball) * 0.96;
      ballAt.addScaledVector(ring.n, bx * sway).addScaledVector(ring.b, by * sway);
      ballAt.addScaledVector(up.posterior, now.rear * Math.max(0, tube.room - ball));
      ballAt.y -= now.sink * tube.half * now.cluster;
      load.bits.forEach((bit, n) => {
        const u = (((bit.at + load.phase) % 1) + 1) % 1,
          at = s + front + u * long;
        const { a, b, k: between } = ringAt(at),
          region = route.regions[a.region],
          oral = region.id === "labios" || region.id === "cavidade-oral";
        const { half, room } = gapAt(at);
        const full = half * size * bit.big,
          fit = Math.min(full, room * 0.9),
          stretch = Math.min(1.7, full / Math.max(1e-3, fit));
        const edge = smooth(u / 0.1) * smooth((1 - u) / 0.12),
          shown = shown0 * smooth(count - n) * mix(oral ? 1 : edge, 1, now.cluster) * (at < P.length - 0.1 ? 1 : 0);
        point.copy(a.c).lerp(b.c, between);
        const [x, y] = bounce(clockNow * (oral ? 1.6 : 1), bit.seed);
        if (oral) {
          // Em cima da língua e entre os molares; a língua joga a comida de um lado para o outro.
          point.x += x * now.stray * Math.max(0, mix(a.r, b.r, between) * 0.6 - fit);
          point.y += -now.sink * half + 0.1 * half * Math.abs(y);
        } else {
          const off = now.stray * Math.max(0, room - fit);
          point.addScaledVector(a.n, x * off).addScaledVector(a.b, y * off);
          point.y -= now.sink * half;
        }
        roll.setFromAxisAngle(bit.axis, clockNow * (0.5 + bit.seed)).multiply(bit.spin);
        // Dentro do bolo, cada pedaço tem o seu lugar, e o conjunto rola.
        way.copy(bit.way);
        // Dividido em volta da laringe, uma metade é o espelho da outra.
        if (part > 0.01 && n % 2) way.lerp(ballTwin.copy(load.bits[n - 1].way).setX(-load.bits[n - 1].way.x), part);
        way.applyQuaternion(turned.setFromAxisAngle(up.right, clockNow * 0.5));
        const along = way.dot(ring.t);
        way.multiplyScalar(ball * 0.5 * (1 - 0.35 * part)).addScaledVector(ring.t, along * ball * 0.5 * (longer - 1)).add(ballAt);
        // A laringe fica no meio: metade do bolo passa por um recesso piriforme e metade pelo outro.
        if (part > 0.01) way.x += (n % 2 ? 1 : -1) * part * Math.max(0, tube.room - ball) * 0.92;
        point.lerp(way, now.cluster);
        if (jaw && jaw.shut + Math.abs(jaw.side) > 0 && s < jaw.to) {
          point.sub(jaw.origin);
          if (point.z > 2) withJaw(point, jaw.shut, jaw.side * 0.4);
          point.add(jaw.origin);
        }
        const wide = mix(fit, ball * 0.62 * (part > 0.5 && n % 2 ? load.bits[n - 1].big : bit.big), now.cluster);
        let scaleR = wide * mix(stretch, 1, 0.5);
        const nearExit = !!exit && !exit.pucker && !load.clear && at > P.length - exit.rad * 1.4;
        if (!oral && !region.bare && !region.room && shown > 0.01 && !nearExit) {
          // Mantém o conteúdo inteiro dentro da luz real do tubo, sem cruzar pregas nem haustros.
          const { i: ri, a: ra } = ringAt(part > 0.01 ? mid : at);
          way.copy(point).sub(ra.c);
          way.addScaledVector(ra.t, -way.dot(ra.t));
          const dist = way.length(),
            theta = dist > 1e-4 ? angleOf(ra, way) : 0;
          const reachRings = Math.min(8, Math.max(1, Math.ceil((scaleR * 1.18) / P.step)));
          const wall = clearWall(ri, theta, reachRings, 0.45);
          const ringFn = ringWall(P, ri, state);
          let ringMin = wall;
          for (let j = 0; j < 6; j++) ringMin = Math.min(ringMin, ringFn((j / 6) * Math.PI * 2));
          scaleR = Math.min(scaleR, Math.max(0.01, ringMin * 0.72));
          const limit = Math.max(0, wall - scaleR * 1.24);
          if (dist > limit && dist > 1e-4) point.addScaledVector(way, (limit - dist) / dist);
        }
        load.mesh.setMatrixAt(n, m4.compose(point, roll, size3.setScalar(nearExit ? 0 : scaleR * shown)));
        load.mesh.setColorAt(n, color.copy(load.tint).multiplyScalar(bit.shade).lerp(bit.origin, mixed));
      });
      load.mesh.instanceMatrix.needsUpdate = true;
      if (load.mesh.instanceColor) load.mesh.instanceColor.needsUpdate = true;
    }

    // Líquido: gotas que correm no meio e fios que escorrem pela parede.
    const wet = now.show * mix(now.wet, Math.max(0.85, now.wet), juicy),
      sense = viewSense(),
      lo = Math.max(0, s - (sense < 0 ? 7 : 1.5)),
      hi = Math.min(P.length, s + (sense < 0 ? 1.5 : 7));
    load.juice.visible = wet > 0.02;
    if (load.juice.visible) {
      load.wetBits.forEach((drop, n) => {
        const onWall = n % 5 < 2;
        if (working) drop.s += (onWall ? 0.35 : 0.8) * drop.speed * dt;
        if (drop.s < lo - 1 || drop.s > hi + 1) drop.s = lo + rand() * (hi - lo);
        if (drop.s < lo) drop.s = hi - rand() * 0.5;
        if (drop.s > hi) drop.s = lo + rand() * 0.5;
        const { i, a } = ringAt(drop.s),
          region = route.regions[a.region];
        // No intestino grosso e canal anal o conteúdo já está firme: sem fios achatados que atravessam a parede.
        const dry = !load.clear && /^(ceco|ascendente|flexura-(direita|esquerda)|transverso|descendente|sigmoide|reto|canal-anal)$/.test(region.id);
        const noDrops = !load.clear && region.id === "canal-anal";
        const nearExit = !!route.opensOut && drop.s > P.length - (exit ? Math.max(0.6, exit.rad * 2.8) : 0.6);
        const alive = region.cargo && !region.bare && !(onWall && dry) && !noDrops && !nearExit && Math.abs(drop.s - s) > 0.6 ? smooth(wet * load.drops - n) : 0;
        const wide = (0.012 + 0.013 * Math.min(2.6, a.r)) * drop.big * mix(1, 1.35, juicy);
        const reachRings = alive && onWall ? Math.min(4, Math.max(1, Math.ceil((wide * 4.5) / P.step))) : 1;
        const rWall = alive ? clearWall(i, drop.theta, reachRings, onWall ? 0.25 : 0.15) : 0;
        const radial = alive ? (onWall ? Math.max(0, rWall - wide * 0.55) : Math.min(rWall * 0.84 * Math.sqrt(drop.f), Math.max(0, rWall - wide * 1.45))) : 0;
        pointOn(a, drop.theta, radial, point);
        if (onWall) {
          // Fio achatado contra a parede, comprido no sentido em que escorre.
          way.copy(a.c).sub(point).normalize();
          m4.makeBasis(probe.crossVectors(way, a.t).normalize(), way, a.t).scale(size3.set(wide * 1.1, wide * 0.28, wide * (2.2 + 3.5 * drop.f)).multiplyScalar(alive)).setPosition(point);
        } else m4.compose(point, still, size3.setScalar(wide * alive));
        load.juice.setMatrixAt(n, m4);
        load.juice.setColorAt(n, color.copy(load.tints[a.region]).multiplyScalar(drop.shade));
      });
      load.juice.instanceMatrix.needsUpdate = true;
      if (load.juice.instanceColor) load.juice.instanceColor.needsUpdate = true;
    }

    // Resquícios: cada pedacinho tem lugar fixo na parede e só aparece onde o alimento já passou.
    if (load.rest) {
      const step = 0.17,
        first = Math.floor((s - (sense < 0 ? 9 : 3)) / step),
        reachOf = s + now.front + long * 0.6,
        tailCut = exit ? Math.max(0.55, exit.rad * 3.0) : 0.55;
      for (let n = 0; n < load.crumbs; n++) {
        const id = first + n,
          at = id * step,
          slot = ((id % load.crumbs) + load.crumbs) % load.crumbs;
        const { i, a } = ringAt(at),
          region = route.regions[a.region],
          tailFade = route.opensOut ? smooth((P.length - tailCut - at) / 0.4) : 1,
          stay = at > 0 && at < P.length - 0.2 && hashOf(id, 3) < (region.cargo?.trace ?? 0) ? smooth((reachOf - at) / 0.8) * smooth((Math.abs(at - s) - 0.35) / 0.35) * tailFade : 0;
        if (!stay) {
          load.rest.setMatrixAt(slot, m4.makeScale(0, 0, 0));
          continue;
        }
        const theta = hashOf(id, 11) * Math.PI * 2,
          wide = Math.min(0.14, a.r * 0.065) * (0.45 + hashOf(id, 17));
        const reachRings = Math.min(4, Math.max(1, Math.ceil((wide * 1.4) / P.step)));
        const spreadTheta = Math.min(0.45, (wide * 1.25) / Math.max(0.15, a.r));
        const rWall = clearWall(i, theta, reachRings, spreadTheta);
        // Encosta por dentro da parede sem cruzar a mucosa nem as pregas.
        const fit = Math.min(wide, Math.max(0, rWall * 0.18));
        if (fit < 0.004) {
          load.rest.setMatrixAt(slot, m4.makeScale(0, 0, 0));
          continue;
        }
        pointOn(a, theta, Math.max(0, rWall - fit * 0.92), point);
        way.copy(a.c).sub(point).normalize();
        roll.setFromUnitVectors(up.superior, way).multiply(turned.setFromAxisAngle(up.superior, hashOf(id, 23) * 6.28));
        load.rest.setMatrixAt(slot, m4.compose(point, roll, size3.set(fit, fit * 0.48, fit * (0.9 + 0.25 * hashOf(id, 31))).multiplyScalar(stay * now.show)));
        load.rest.setColorAt(slot, color.copy(load.tints[a.region]).multiplyScalar(0.95 + 0.4 * hashOf(id, 29)));
      }
      load.rest.instanceMatrix.needsUpdate = true;
      if (load.rest.instanceColor) load.rest.instanceColor.needsUpdate = true;
    }
  }

  function smallParts() {
    if (tendons) {
      const nearAny = chords.some((c) => Math.abs(P.rings[c.valveRing].s - s) < 12 || Math.abs(P.rings[c.tipRing].s - s) < 12);
      tendons.mesh.visible = nearAny;
      // Com a valva, a câmara e a câmera paradas, os fios já estão no lugar.
      const pose = [...valves.map((v) => v.open), contraction(state.beat ?? 0.6, "ventricular"), camera.position.x, camera.position.y, camera.position.z].map((x) => x.toFixed(3)).join();
      if (nearAny && pose !== strung) {
        strung = pose;
        const { pos, norm, fade } = tendons;
        chords.forEach((c, idx) => {
          const base = idx * chordVerts;
          if (Math.abs(P.rings[c.valveRing].s - s) > 12 && Math.abs(P.rings[c.tipRing].s - s) > 12) {
            for (let k = 0; k < chordVerts; k++) {
              fade[base + k] = 0;
              pos[(base + k) * 3] = pos[(base + k) * 3 + 1] = pos[(base + k) * 3 + 2] = 0;
            }
            return;
          }
          // O fio nasce na borda do folheto e vai com ele quando a valva se mexe.
          leafPoint(c.valve, c.cusp, c.a, 0.97, openOf(c.valve), cFrom);
          pointOn(P.rings[c.tipRing], c.tipTheta, wallRadius(P, c.tipRing, c.tipTheta, state) * 0.97, cTo);
          cAxis.subVectors(cTo, cFrom);
          const long = cAxis.length();
          if (long < 1e-4) {
            for (let k = 0; k < chordVerts; k++) fade[base + k] = 0;
            return;
          }
          cAxis.divideScalar(long);
          cMid.copy(cFrom).add(cTo).multiplyScalar(0.5);
          // Curva discreta para o meio da câmara: para o outro lado ela furaria a parede em volta da valva.
          const midRing = P.rings[Math.round((c.valveRing + c.tipRing) / 2)];
          cOut.subVectors(cMid, midRing.c);
          cOut.addScaledVector(cAxis, -cOut.dot(cAxis));
          if (cOut.lengthSq() < 1e-6) {
            const ref = Math.abs(cAxis.y) < 0.9 ? up.superior : up.anterior;
            cOut.copy(ref).addScaledVector(cAxis, -ref.dot(cAxis));
          }
          cOut.normalize();
          cSide.crossVectors(cAxis, cOut).normalize();
          cCtrl.copy(cMid).addScaledVector(cOut, long * -0.05).addScaledVector(cSide, long * c.fan * 0.06);

          let dMin = Infinity;
          for (let i = 0; i <= CHORD_SEGS; i++) {
            const t = i / CHORD_SEGS,
              u = 1 - t,
              p = chordPts[i];
            p.set(
              u * u * cFrom.x + 2 * u * t * cCtrl.x + t * t * cTo.x,
              u * u * cFrom.y + 2 * u * t * cCtrl.y + t * t * cTo.y,
              u * u * cFrom.z + 2 * u * t * cCtrl.z + t * t * cTo.z,
            );
            const d = p.distanceTo(camera.position);
            chordDists[i] = d;
            if (d < dMin) dMin = d;
          }
          const chordFade = smooth((dMin - 0.25) / 0.65);
          for (let i = 0; i <= CHORD_SEGS; i++) {
            const t = i / CHORD_SEGS,
              u = 1 - t;
            cTan.set(
              2 * u * (cCtrl.x - cFrom.x) + 2 * t * (cTo.x - cCtrl.x),
              2 * u * (cCtrl.y - cFrom.y) + 2 * t * (cTo.y - cCtrl.y),
              2 * u * (cCtrl.z - cFrom.z) + 2 * t * (cTo.z - cCtrl.z),
            );
            if (cTan.lengthSq() > 1e-8) cTan.normalize();
            else cTan.copy(cAxis);
            cN.copy(cOut).addScaledVector(cTan, -cOut.dot(cTan));
            if (cN.lengthSq() < 1e-6) cN.copy(cSide).addScaledVector(cTan, -cSide.dot(cTan));
            cN.normalize();
            cB.crossVectors(cTan, cN).normalize();
            const ptFade = smooth((chordDists[i] - 0.32) / 0.68),
              alpha = ptFade * (0.3 + 0.7 * chordFade);
            // Afina e some aos poucos quando passa muito perto da câmera.
            const rad = alpha > 0.01 ? 0.006 * (1.2 - 0.32 * Math.sin(Math.PI * t)) * (0.12 + 0.88 * alpha) : 0;
            const p = chordPts[i];
            for (let j = 0; j < CHORD_SIDES; j++) {
              const v = base + i * CHORD_SIDES + j,
                nx = cN.x * chordCos[j] + cB.x * chordSin[j],
                ny = cN.y * chordCos[j] + cB.y * chordSin[j],
                nz = cN.z * chordCos[j] + cB.z * chordSin[j];
              pos[v * 3] = p.x + nx * rad;
              pos[v * 3 + 1] = p.y + ny * rad;
              pos[v * 3 + 2] = p.z + nz * rad;
              norm[v * 3] = nx;
              norm[v * 3 + 1] = ny;
              norm[v * 3 + 2] = nz;
              fade[v] = alpha;
            }
          }
        });
        const g = tendons.mesh.geometry;
        (g.attributes.position as T.BufferAttribute).needsUpdate = true;
        (g.attributes.normal as T.BufferAttribute).needsUpdate = true;
        (g.attributes.aFade as T.BufferAttribute).needsUpdate = true;
        g.boundingSphere = null;
      }
    }
    if (gas) {
      gasSeeds.forEach((g, n) => {
        const life = (time * 0.35 + g.phase) % 1;
        const i = Math.round(g.s / P.step);
        // No alvéolo o oxigênio sai para a parede; no sangue ele chega por ela. O gás carbônico faz o contrário.
        const outward = g.oxygen !== inBlood;
        const f = outward ? 0.25 + 0.75 * life : 1 - 0.75 * life;
        pointOn(P.rings[i], g.theta, wallRadius(P, i, g.theta, state) * f, point);
        gas.setMatrixAt(n, m4.compose(point, still, size3.setScalar(working && Math.abs(g.s - s) < 4 && Math.abs(g.s - s) > 0.4 ? Math.sin(Math.PI * life) * (inBlood ? 0.55 : 1) : 0)));
      });
      gas.instanceMatrix.needsUpdate = true;
    }
    if (jets && spout?.p) {
      const inBladder = !!P.spans.bexiga && s > P.spans.bexiga[0] && s < P.spans.bexiga[1];
      const room = rooms.find((r) => r.region.id === "bexiga")?.room;
      const from = new T.Vector3(...spout.p),
        way = room ? new T.Vector3(...room.center).sub(from).normalize() : up.anterior;
      jetSeeds.forEach(([dx, dy, delay], n) => {
        const life = ((time % 4.6) - delay * 0.7) / 1.5,
          on = inBladder && working && life > 0 && life < 1;
        point.copy(from);
        if (on) point.addScaledVector(way, life * 2.4).add(probe.set(dx, -0.9 * life + dy * 0.4, dy).multiplyScalar(life * 0.8));
        jets.setMatrixAt(n, m4.compose(point, still, size3.setScalar(on ? 1.1 - life * 0.6 : 0)));
      });
      jets.instanceMatrix.needsUpdate = true;
    }
  }

  /** O vão recortado de uma abertura não conta: o olhar passa por ele. */
  function throughGap(h: T.Intersection) {
    const open = (h.object as T.Mesh).geometry.attributes.aOpen as T.BufferAttribute | undefined;
    return !!open && !!h.face && (open.getX(h.face.a) + open.getX(h.face.b) + open.getX(h.face.c)) / 3 > 0;
  }
  /** De dentro de uma sala, só se vê o tubo de fora pela porta: o resto fica atrás da parede. */
  function behindRoomWall(point: T.Vector3) {
    const step = new T.Vector3();
    return rooms.some(({ room }, order) => {
      if (!doors[order].length || insideRoom(room, camera.position) <= 0 || insideRoom(room, point) > 0) return false;
      let lo = 0,
        hi = 1;
      for (let k = 0; k < 14; k++) {
        const half = (lo + hi) / 2;
        if (insideRoom(room, step.lerpVectors(camera.position, point, half)) > 0) lo = half;
        else hi = half;
      }
      return !doors[order].some((door) => door.center.distanceTo(step) < door.r * 1.15);
    });
  }
  /** Nomes das estruturas que a câmera enxerga agora. */
  function visibleNames() {
    const labels: LumenLabel[] = [],
      landing = veil > 0;
    let looks = 0;
    if (!names || (facing > 0 && facing < 1) || veil > 0.3) return labels;
    const w = canvas.clientWidth,
      h = canvas.clientHeight,
      sense = viewSense();
    const toward = new T.Vector3(),
      gaze = camera.getWorldDirection(new T.Vector3());
    // Só as placas da próxima divisão: as da seguinte esperam a vez.
    const ahead = marks.filter((m) => m.sign && (m.s - s) * sense > -0.4).map((m) => (m.s - s) * sense),
      nearest = Math.min(...ahead);
    // Num tubo largo se enxerga mais longe.
    const range = 4.5 + 4 * glow;
    const order = marks
      .map((mark, n) => ({ mark, n, front: (mark.s - s) * sense }))
      .filter(({ mark, front }) => front > -5 && front < 9 && toward.copy(mark.point).sub(camera.position).dot(gaze) > 0)
      // Primeiro as estruturas, depois os nomes de trecho; as mais próximas antes.
      .sort((a, b) => +!!a.mark.soft - +!!b.mark.soft || Math.abs(a.front) - Math.abs(b.front));
    for (const { mark, n, front } of order) {
      if (labels.length > (w < 760 ? 5 : 8)) break;
      const markRegion = route.regions[P.rings[Math.min(P.rings.length - 1, Math.round(mark.s / P.step))].region],
        inRoom = !!markRegion.room,
        // Dentro da mesma sala nada tapa; de fora dela, a parede do tubo tapa, menos onde foi recortada.
        together = inRoom && (regionAt(ringAt(s).i) === markRegion || insideRoom(markRegion.room!, camera.position) > 0);
      if (mark.near && front > mark.near) continue;
      if (front < (inRoom ? -5 : -1.2) || front > (mark.sign ? 5 : inRoom ? 7 : range) || (mark.sign && front > nearest + 1.2)) continue;
      // Paredes que se movem (esfíncteres, glote) levam o ponto junto.
      if (!mark.p && !mark.soft) Object.assign(mark, landmarkPoint(P, route.landmarks[n], state));
      // O nome da valva fica preso a um folheto, aberta ou fechada.
      const gate = valves.find((v) => v.v.region.name === mark.name);
      if (gate) leafPoint(gate.v, 0, 0, 0.62, gate.open, mark.point);
      if (bladder && mark.p && filled !== mark.filled && route.regions[P.rings[Math.min(P.rings.length - 1, Math.round(mark.s / P.step))].region].id === "bexiga") {
        // Ao encher, a parede leva os nomes com ela.
        stretched(bladder.room, mark.point.set(...mark.p), smooth(filled));
        mark.filled = filled;
      }
      if (lid && mark.name === "Epiglote") lid(smooth(leaf), mark.point);
      // Tampada, a entrada da laringe não está à vista.
      if (lid && leaf > 0.4 && mark.name === "Entrada da laringe") continue;
      // A língua sobe e desce com a mandíbula.
      if (jaw && mark.p && mark.name === "Língua") withJaw(mark.point.set(...mark.p).sub(jaw.origin), jaw.shut, jaw.side).add(jaw.origin);
      const p = mark.point.clone().project(camera);
      // De perto, o centro de uma das entradas sai da tela antes dela: a placa fica na beira.
      if (mark.sign && front > 0.4 && Math.abs(p.x) < 1.5 && Math.abs(p.y) < 1.7) {
        p.x = Math.max(-0.8, Math.min(0.8, p.x));
        p.y = Math.max(-0.8, Math.min(0.8, p.y));
      }
      if (p.z > 1 || Math.abs(p.x) > 0.95 || Math.abs(p.y) > 0.92) continue;
      // Só nomeia o que a câmera enxerga: um esfíncter fechado ou uma curva escondem o que vem depois.
      toward.copy(mark.point).sub(camera.position);
      const far = toward.length();
      // Com o palato erguido, a úvula está encostada na faringe e não à vista.
      if (far < 0.25 || (palate > 0.3 && /^(Úvula|Coana|Para a nasofaringe)/.test(mark.name))) continue;
      sight.set(camera.position, toward.normalize());
      sight.near = 0.02;
      sight.far = far * 0.95;
      const lo = Math.min(s, mark.s) - 0.5,
        hi = Math.max(s, mark.s) + 0.5;
      const walls = parts.filter((c) => P.rings[c.to].s >= lo && P.rings[c.from].s <= hi).flatMap((c) => c.meshes.slice(0, 1));
      // Uma valva no caminho do olhar também tapa: fechada, esconde as cordas; o nome dela mesma não conta.
      const doorsShut = valves.filter((v) => v !== gate && v.meshes[0].visible && v.s > lo - 0.5 && v.s < hi + 0.5).flatMap((v) => v.meshes);
      // Conferir se há parede no meio custa caro: poucos nomes por vez são conferidos de novo, e os outros guardam a última resposta.
      const old = mark.looked !== undefined && !landing && reported - mark.looked < 700;
      if (!old || (looks < 2 && reported - mark.looked! > 180)) {
        looks++;
        mark.looked = reported;
        mark.walled = sight.intersectObjects(together ? [] : [...walls, ...doorsShut], false).some((h) => !inRoom || !throughGap(h));
      }
      if (mark.walled) continue;
      if (!inRoom && behindRoomWall(mark.point)) continue;
      // Na boca, os dentes escondem o que está atrás. Na mastigação, o nome só volta depois de uma mordida inteira sem ser tapado.
      if (veils.length && P.spans.istmo && mark.s <= P.spans.istmo[1] + 0.5) {
        // A comida que passa na frente também tapa. As peças se movem: a esfera que as envolve é refeita.
        const food = load?.mesh.visible ? [load.mesh] : [];
        food.forEach((m) => (m.boundingSphere = null));
        if (hiddenInMouth(veils, camera.position, mark.point, sight) || hiddenInMouth(food, camera.position, mark.point, sight, 0.1)) mark.hidden = reported;
        if (mark.hidden !== undefined && reported - mark.hidden < 1300) continue;
      }
      else if (gulp && s < gulp[1] && mark.soft && load?.mesh.visible) {
        // O nome do trecho não fica escrito em cima do bolo.
        load.mesh.boundingSphere = null;
        if (hiddenInMouth([load.mesh], camera.position, mark.point, sight, 0.1)) continue;
      }
      const x = ((p.x + 1) / 2) * w,
        y = ((1 - p.y) / 2) * h;
      // As duas tonsilas têm o mesmo nome: perto uma da outra, basta uma vez.
      if (labels.some((l) => l.name === mark.name && Math.hypot(l.x - x, l.y - y) < 260)) continue;
      // Com a placa da divisão à vista, o ramo já tem nome.
      if (mark.soft && front > nearest && labels.some((l) => l.sign)) continue;
      // O nome do trecho só entra onde sobra espaço.
      if (mark.soft && labels.some((l) => mark.name.startsWith(l.name) || (Math.abs(l.x - x) < 190 && Math.abs(l.y - y) < 42))) continue;
      labels.push({ name: mark.name, x, y, sign: back || sense < 0 ? undefined : mark.sign, soft: mark.soft });
    }
    // Em trechos curvos sem nenhum marco à vista, posiciona o nome discreto do trecho num ponto visível logo à frente.
    if (!labels.length) {
      const dirs: Dir[] = ["superior", "left", "right", "anterior", "posterior", "inferior"];
      for (const dist of [0.85, 1.25, 0.55, 1.75, 0.35]) {
        const probeS = s + dist * sense;
        if (probeS <= 0 || probeS >= P.length) continue;
        const ri = Math.min(P.rings.length - 1, Math.max(0, Math.round(probeS / P.step)));
        const ring = P.rings[ri],
          reg = route.regions[ring.region];
        if (reg.bare || reg.room || reg.id.endsWith("-divisao")) continue;
        const lo = Math.min(s, ring.s) - 0.5,
          hi = Math.max(s, ring.s) + 0.5;
        const walls = parts.filter((c) => P.rings[c.to].s >= lo && P.rings[c.from].s <= hi).flatMap((c) => c.meshes.slice(0, 1));
        for (const d of dirs) {
          if (Math.abs(ring.t.dot(up[d])) > 0.72) continue;
          const theta = angleOf(ring, up[d]);
          const rho = wallRadius(P, ri, theta, state);
          const pt = pointOn(ring, theta, rho * 0.92, new T.Vector3());
          toward.copy(pt).sub(camera.position);
          const far = toward.length();
          if (far < 0.25 || toward.dot(gaze) <= 0) continue;
          const proj = pt.clone().project(camera);
          if (proj.z > 1 || Math.abs(proj.x) > 0.84 || Math.abs(proj.y) > 0.82) continue;
          sight.set(camera.position, toward.normalize());
          sight.near = 0.02;
          sight.far = far * 0.94;
          if (sight.intersectObjects(walls, false).length) continue;
          labels.push({ name: reg.name, x: ((proj.x + 1) / 2) * w, y: ((1 - proj.y) / 2) * h, soft: true });
          return labels;
        }
      }
    }
    return labels;
  }

  /** Onde a estrutura escolhida está na tela. */
  function pinned() {
    if (!picked) return;
    const p = picked.point.clone().project(camera);
    if (p.z > 1 || Math.abs(p.x) > 1 || Math.abs(p.y) > 1) return;
    return { x: ((p.x + 1) / 2) * canvas.clientWidth, y: ((1 - p.y) / 2) * canvas.clientHeight };
  }
  /** O que está no ponto tocado da tela: a peça, a estrutura mais próxima ou o próprio trecho. */
  function probeAt(x: number, y: number): LumenPick | undefined {
    sight.setFromCamera(new T.Vector2(x, y), camera);
    sight.near = 0.01;
    sight.far = 40;
    const seen: T.Object3D[] = [];
    scene.traverseVisible((o) => {
      if (o instanceof T.Mesh && !((o.material instanceof T.MeshBasicMaterial || o.material instanceof T.ShaderMaterial) && !o.userData.name)) seen.push(o);
    });
    const hit = sight.intersectObjects(seen, false).find((h) => !throughGap(h));
    if (!hit) return (picked = undefined);
    const p = hit.point,
      own = readName(hit.object);
    // Anel mais próximo do ponto, para saber o trecho.
    let i = 0,
      near = Infinity;
    for (let k = Math.max(0, Math.round((s - 26) / P.step)); k < Math.min(P.rings.length, (s + 26) / P.step); k++) {
      const d = P.rings[k].c.distanceToSquared(p);
      if (d < near) {
        near = d;
        i = k;
      }
    }
    const ring = P.rings[i],
      region = route.regions[ring.region],
      wide = region.room ? Math.min(...region.room.radii) * 0.4 : Math.max(0.22, Math.min(1.1, Math.sqrt(near) * 0.55));
    // Coisas que passam têm o nome do que são naquele trecho.
    const goods = own?.startsWith("@") ? contentName(own.slice(1), region) : own;
    const mark = goods ? undefined : marks.filter((m) => !m.soft && m.point.distanceTo(p) < wide * (m.sign ? 1.4 : 1)).sort((a, b) => a.point.distanceTo(p) - b.point.distanceTo(p))[0];
    const name = goods ?? mark?.name ?? partAt(P, i, angleOf(ring, p.clone().sub(ring.c))) ?? region.name;
    picked = { name, region: region.id, point: p.clone() };
    return { name, region: region.id };
  }

  const ended = () => (route.roundTrip ? back && s <= floor + 0.06 : s >= P.stop - 0.06);
  /** Vai para outro ponto: perto, a câmera anda até lá; longe, a imagem escurece e reabre no lugar novo. */
  function goTo(value: number, wantBack = back) {
    const to = Math.max(floor, Math.min(P.stop, value)),
      turn = !!route.roundTrip && wantBack;
    hold = 0;
    if (turn === back && !leap && Math.abs(to - s) < 4) target = to;
    else {
      leap = { to, back: turn };
      drive = 0;
    }
  }

  function tick(now: number) {
    if (disposed) return;
    frame = requestAnimationFrame(tick);
    if (document.hidden) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    time += dt;
    let landed = false;
    if (leap) {
      veil = Math.min(1, veil + dt / 0.16);
      if (veil >= 1) {
        s = target = leap.to;
        back = leap.back;
        facing = back ? 1 : 0;
        yaw = home = pitch = 0;
        picked = undefined;
        fresh = landed = spreadCells = true;
        leap = undefined;
      }
    } else veil = Math.max(0, veil - dt / 0.35);

    // Ida e volta: no fim a câmera espera um pouco, dá meia-volta e segue sozinha.
    const { a: ring } = ringAt(s);
    const region = route.regions[ring.region];
    const arrived = route.roundTrip && !back && s >= P.stop - 0.05;
    if (playing && arrived) {
      hold += dt;
      if (hold > 2.6) facing = Math.min(1, facing + dt / 2.4);
      if (facing >= 1) {
        back = true;
        hold = 0;
      }
    } else if (!back && facing > 0) facing = Math.max(0, facing - dt);
    const sense = back ? -1 : 1;
    const moving = playing && !leap && !(arrived && !back);
    // Diante de uma valva fechada a câmera espera, como o sangue, e passa com ela aberta.
    let brake = 1,
      crossing = false;
    for (const v of valves) {
      const far = (v.s - target) * sense,
        stand = (valveReach[v.type][sense > 0 ? 0 : 1] + 0.25) * v.v.r;
      if (!moving || !working || far > stand + 0.5 || far < -stand) continue;
      if (far > stand - 0.1 && valveOpen(state.beat ?? 0, v.type) < 0.7) brake = Math.min(brake, Math.max(0, (far - stand) / 0.5));
      else if (far < stand) crossing = true;
    }
    // Chegando a uma parada, a câmera freia, espera o que há para ver e só então segue.
    for (const h of holds) {
      const far = h.s - target;
      if (Math.abs(far) > 0.75) h.left = h.seconds;
      if (!moving || back || h.left <= 0 || far < -0.12 || far > 0.75) continue;
      if (far < 0.05) h.left -= dt * Math.max(1, pace);
      brake = h.left <= 0 ? 1 : far < 0.05 ? 0 : Math.min(brake, 0.12 + far);
    }
    drive += ((moving ? cruise(region, ring.r) * pace * brake : 0) - drive) * Math.min(1, dt * (brake < 1 ? 9 : 2.6));
    if (drive > 0.01) target = Math.max(floor, Math.min(P.stop, target + dt * drive * sense));
    s += (target - s) * Math.min(1, dt * 4.5);
    // Quem arrasta olha para onde quiser. Andando, depois de alguns segundos sem tocar, o olhar volta ao caminho.
    if (drag) idle = 0;
    else idle += dt;
    if (homing || (Math.abs(target - s) > 0.02 && idle > 3.5 && !picked)) {
      const rest = wrapped(home - yaw),
        k = Math.min(1, dt * (homing ? 4.2 : 1.6));
      yaw += rest * k;
      pitch *= 1 - k;
      if (homing && Math.abs(rest) + Math.abs(pitch) < 0.01) homing = false;
    }

    // A função acompanha a viagem: a ida é uma inspiração, a volta é a expiração. Parada, a respiração segue o ritmo dela.
    const voyage = !!route.roundTrip && playing && !ended();
    const swing = voyage ? (facing > 0.15 ? -0.8 : arrived ? 0.15 : 1) : airflowAt(time);
    air += ((working ? swing : 0) - air) * Math.min(1, dt * 3);
    const lung = !working ? 0.5 : voyage ? (facing > 0.15 && !back ? 0.8 : 0.15 + (0.85 * s) / P.stop) : breathAt(time);
    state.breath += (lung - state.breath) * Math.min(1, dt * (voyage ? 1.4 : 8));
    state.voiding += ((route.pump === "meal" && working ? 1 : 0) - state.voiding) * Math.min(1, dt * 2.2);
    if (working) {
      // Enquanto a câmera cruza a valva aberta, o batimento quase para: ela não fecha no meio da passagem.
      const held = crossing && valves.some((v) => Math.abs(v.s - s) < 1.2 && valveOpen(state.beat ?? 0, v.type) > 0.9);
      beatTime += dt * (slow ? 0.3 : 1) * (held ? 0.12 : 1);
      state.time = (state.time ?? 0) + dt;
    }
    state.beat = (beatTime / 0.8) % 1;
    state.at = back ? undefined : s;
    clock.uTime.value = state.time ?? 0;
    clock.uBreath.value = state.breath;
    if (gulp) {
      const nosy = holdFor("nose"),
        leafy = holdFor("leaf");
      if (landed) palate = leaf = 0;
      loop += dt;
      const inside = s > gulp[0] && s < gulp[1];
      let up1 = inside,
        down = inside && s > P.spans.istmo[1];
      if (inside && nosy && leafy) {
        // Parada no palato ou na epiglote, a pessoa vê engolir de novo e de novo.
        const again = !playing && s > nosy.s - 0.2 && s < leafy.s + 0.6 && swallowLoop(loop);
        up1 = playing ? s > nosy.s + 0.2 || (s > nosy.s - 0.2 && nosy.left < 3.8) : s >= leafy.s + 0.6 || again;
        down = playing ? s > leafy.s + 0.2 || (s > leafy.s - 0.2 && leafy.left < leafy.seconds - 0.7) : up1;
      }
      if (working) {
        palate = Math.min(1, Math.max(0, palate + (up1 ? dt : -dt) / 0.75));
        leaf = Math.min(1, Math.max(0, leaf + (down ? dt : -dt) / 0.95));
      }
      const here = !!nosy && Math.abs(s - nosy.s) < 0.12;
      seeking += ((nosy && (s > nosy.s + 0.12 || (playing && nosy.left < 0.35)) ? 0 : 1) - seeking) * (landed ? 1 : Math.min(1, dt * 2.4));
      // Recua um pouco na garganta para ver a boca, o palato e a passagem na mesma tela, e só volta com ela fechada.
      const lift = here && (!playing || (nosy.left > 0.7 && nosy.left < nosy.seconds - 0.3)) ? 1 : 0;
      peek = Math.min(1, Math.max(0, peek + (lift ? dt / 1.6 : -dt / 1.2)));
      for (const f of folding) {
        const fold = smooth(f.of === "leaf" ? leaf : palate);
        if (Math.abs(f.built - fold) > 0.012 || (f.built !== fold && (fold === 0 || fold === 1))) {
          f.shape(fold);
          f.built = fold;
        }
      }
    }
    if (jaw) {
      // De fora se vê a mordida inteira; com a câmera dentro da boca, a mandíbula só balança.
      const wide = s < jaw.to + 1 ? mix(0.2, 0.97, smooth((jaw.from - s - 0.1) / 0.5)) : 0;
      jaw.reach += (wide - jaw.reach) * (landed ? 1 : Math.min(1, dt * 5));
      const bite = chewAt(state.time ?? 0);
      jaw.shut = bite.shut * jaw.reach;
      jaw.side = bite.side * 0.2 * jaw.reach;
      jaw.hinge.rotation.x = -jawHinge.close * jaw.shut;
      jaw.hinge.position.x = jaw.side;
      for (const lip of jaw.lips) if (lip.morphTargetInfluences) lip.morphTargetInfluences[0] = jaw.shut;
      if (load) {
        const eaten = smooth((s - jaw.from + 0.4) / 0.5);
        if (working && s < jaw.to) load.chewed = Math.min(1, load.chewed + dt / 6.5);
        if (landed || (playing && s < 0.3)) load.chewed = 0;
        load.chewed = Math.max(load.chewed, eaten);
      }
    }

    tendWalls(s, sense, landed || !reported, Math.cos(yaw) < 0.6);
    tendSleeves(s);
    tendValves();
    tendFur(s, landed || !reported);
    flowMotes(dt);
    carryLoad(dt, landed || !reported);
    place();
    smallParts();
    if (bladder) {
      filled += Math.sign(wanted - filled) * Math.min(Math.abs(wanted - filled), dt / 2.6);
      const full = smooth(filled),
        level = urineLevel(bladder.room, full);
      if (bladder.wall.morphTargetInfluences) bladder.wall.morphTargetInfluences[0] = full;
      shore(full, level);
      bladder.water.position.set(bladder.room.center[0], level.y + 0.025 * Math.sin(time * 1.7), bladder.room.center[2]);
      bladder.water.scale.set(level.x * 1.03, 1, level.z * 1.03);
      const inside = s > bladder.span[0] + 0.2 && s < bladder.span[1] - 0.1;
      (bladder.water.material as T.MeshPhysicalMaterial).opacity = 0.55 * smooth(Math.abs(level.y - camera.position.y) / 1.1);
      bladder.water.visible = s > bladder.span[0] - 3 && s < bladder.span[1] + 2;
      const under = inside ? smooth((level.y - camera.position.y + 0.1) / 0.3) : 0;
      drowned += (under - drowned) * Math.min(1, dt * 5);
      // Dentro da urina tudo fica amarelado.
      (scene.fog as T.FogExp2).color.set("#050304").lerp(color.set("#5e430a"), drowned);
      (scene.background as T.Color).copy((scene.fog as T.FogExp2).color);
      color.set("#f6cb4c");
      lamp.color.set("#ffebdc").lerp(color, drowned);
      beam.color.set("#fff2e6").lerp(color, drowned);
      fill.color.set(vascular ? "#ffc3b7" : "#ffddd2").lerp(color, drowned);
      sky.color.set("#ffede5").lerp(color, drowned);
    }
    sound?.tick(dt, {
      mode: region.mode ?? route.mode,
      on: working || route.pump === "meal",
      air,
      beat: state.beat ?? 0,
      push: bloodPush(state.beat ?? 0),
      heart: /^(atrio|ventriculo|valva-(aortica|pulmonar|tricuspide|mitral)|mitral|tricuspide)/.test(region.id),
      shut: jaw?.shut ?? 0,
      chewed: load?.chewed ?? 1,
      swallow: palate,
      wet: load?.now.wet ?? 0,
    });

    const open = ahead[viewSense() < 0 ? 1 : 0][ringAt(s).i];
    glow += (Math.min(1, Math.max(0, (open - 0.7) / 2)) - glow) * (landed || !reported ? 1 : Math.min(1, dt * 3));
    // No coração as câmaras são grandes, mas a valva fechada fica perto da lâmpada: luz de apoio mais fraca.
    const bloody = (region.mode ?? route.mode) === "blood";
    const veins = vascular ? 0.12 : /^(ceco|ascendente|flexura|transverso|descendente|sigmoide|reto)/.test(region.id) ? 0.3 : /^(cardia|corpo|antro|canal-pilorico)$/.test(region.id) ? 0.24 : 0.5;
    exitUniforms.uVeins.value += (veins - exitUniforms.uVeins.value) * (landed || !reported ? 1 : Math.min(1, dt * 0.9));
    const broad = /^(ceco|ascendente|flexura|transverso|descendente|sigmoide|reto)/.test(region.id) ? 0.85 : 0;
    exitUniforms.uBroad.value += (broad - exitUniforms.uBroad.value) * (landed || !reported ? 1 : Math.min(1, dt * 0.9));
    // O fundo escurece na medida da largura do espaço: no tubo fino logo adiante, na câmara bem mais longe.
    const roomy = Math.max(0.35, mix(near(s), open, 0.5));
    // No ducto liso e comprido não há relevo que explique um fundo preto: ali se vê a parede até a curva.
    const clear = (region.mode ?? route.mode) === "bile" ? 0.42 : region.features?.some((f) => f.kind === "cells") ? 0.65 : 1;
    murk += (Math.min(0.4, 0.15 / roomy) * clear - murk) * (landed || !reported ? 1 : Math.min(1, dt * 3));
    (scene.fog as T.FogExp2).density = murk + 0.075 * drowned;
    const gaze = camera.getWorldDirection(probe);
    let closest = nearby.reduce((d, p) => Math.min(d, p.distanceTo(camera.position)), 1);
    let valveDim = 0;
    for (const v of valves) {
      const shut = 1 - v.open;
      if (shut < 0.05) continue;
      const d = v.point.distanceTo(camera.position);
      if (d > 4.0) continue;
      const aheadDot = d > 1e-4 ? ((v.point.x - camera.position.x) * gaze.x + (v.point.y - camera.position.y) * gaze.y + (v.point.z - camera.position.z) * gaze.z) / d : 1;
      const surface = Math.max(0.12, d - 0.45);
      // Valva fechada perto ou à vista entra na mesma conta de `nearby`.
      if (aheadDot > -0.1 || d < 0.9) closest = Math.min(closest, mix(1, Math.min(1, surface * 0.5), shut));
      const seen = smooth((aheadDot - 0.05) / 0.55) * smooth((4.0 - d) / 2.5) * shut;
      valveDim = Math.max(valveDim, seen);
    }
    // Em cavidade grande ou diante de valva fechada, menos brilho preserva a cor rosada e o relevo.
    material.clearcoat = mix(vascular ? 0.55 : 0.44, 0.1, Math.min(1, glow * 1.6)) * (1 - 0.85 * valveDim);
    material.roughness = mix(vascular ? 0.32 : 0.38, 0.54, valveDim);
    // Num tubo fino a parede fica colada na lâmpada: a luz baixa na mesma medida em que ela se aproxima.
    const clearance = Math.min(near(s), closest * 1.6, 1.1);
    const wantLamp = 0.93 * clearance ** 1.65 * (1 - 0.5 * valveDim);
    lamp.intensity += (wantLamp - lamp.intensity) * (landed || !reported ? 1 : Math.min(1, dt * 8));
    lamp.position.set(-0.035, 0.04, 0.02).multiplyScalar(Math.min(1, near(s) / 0.3));
    const beamNear = Math.min(1, 0.35 + 0.65 * (closest / 0.65));
    fill.intensity = (0.36 + (bloody ? 1.1 : 1.6) * glow) * (1 - 0.58 * valveDim);
    beam.intensity = ((bloody ? 2.5 : 2.1) + 1.7 * glow) * (1 - 0.68 * valveDim) * mix(1, beamNear, valveDim);
    beam.distance = 9 + 10 * glow;
    renderer.toneMappingExposure = 0.95 * (1 - smooth(veil));
    renderer.render(scene, camera);

    if (now - reported > 110) {
      reported = now;
      report({ s, length: P.length, stop: P.stop, back: back || facing > 0.5, done: ended() && !leap, air, beat: state.beat ?? 0, labels: visibleNames(), pin: pinned(), behind: Math.cos(yaw) < 0 });
    }
  }
  frame = requestAnimationFrame(tick);

  // Arrastar olha em volta; rolar ou setas avançam.
  const events = new AbortController();
  const on = { signal: events.signal };
  canvas.addEventListener(
    "pointerdown",
    (e) => {
      drag = { x: e.clientX, y: e.clientY, id: e.pointerId, far: 0 };
      canvas.setPointerCapture(e.pointerId);
    },
    on,
  );
  canvas.addEventListener(
    "pointermove",
    (e) => {
      if (!drag || drag.id !== e.pointerId) return;
      homing = false;
      yaw = wrapped(yaw + (e.clientX - drag.x) * 0.0055);
      pitch = Math.max(-1.35, Math.min(1.35, pitch - (e.clientY - drag.y) * 0.0055));
      drag = { ...drag, x: e.clientX, y: e.clientY, far: drag.far + Math.hypot(e.clientX - drag.x, e.clientY - drag.y) };
    },
    on,
  );
  const release = () => (drag = undefined);
  canvas.addEventListener(
    "pointerup",
    (e) => {
      // Um toque parado pergunta o que é aquilo; arrastar só vira a cabeça.
      if (drag && drag.far < 6) {
        const box = canvas.getBoundingClientRect();
        options.onPick?.(probeAt(((e.clientX - box.left) / box.width) * 2 - 1, 1 - ((e.clientY - box.top) / box.height) * 2));
      }
      release();
    },
    on,
  );
  canvas.addEventListener("pointercancel", release, on);
  const nudge = (delta: number) => {
    playing = false;
    drive = 0;
    target = Math.max(floor, Math.min(P.stop, target + delta * (back ? -1 : 1)));
  };
  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      nudge(-e.deltaY * 0.004);
    },
    { ...on, passive: false },
  );

  return {
    prepared: P,
    /** Leva a câmera a um ponto do caminho; na ida e volta, `back` diz em qual dos dois sentidos. */
    seek: goTo,
    step: nudge,
    play(on: boolean) {
      playing = on;
      if (on && ended()) goTo(floor, false);
    },
    /** Liga ou desliga o que se move: respiração, batimento, ondas ou, na bile, a refeição. */
    work(on: boolean) {
      working = on;
    },
    /** Esconde os pedaços do alimento e deixa só o líquido, para ver melhor o caminho. */
    liquid(on: boolean) {
      liquid = on;
    },
    /** Enche a bexiga, ou deixa só um pouco de urina no fundo. */
    fill(on: boolean) {
      wanted = on ? 1 : 0;
    },
    /** Liga ou desliga o som da viagem. */
    sound(on: boolean) {
      if (on === !!sound) return;
      sound?.stop();
      sound = on ? lumenSound() : undefined;
    },
    /** Câmera lenta do batimento. */
    slow(on: boolean) {
      slow = on;
    },
    /** Velocidade da viagem: 1 é a normal. */
    pace(value: number) {
      pace = value;
    },
    names(on: boolean) {
      names = on;
    },
    /** Volta a olhar para a frente. */
    center() {
      home = 0;
      homing = true;
    },
    /** Vira a cabeça para trás, e de novo para a frente. */
    turn(behind: boolean) {
      // Fora dos lábios não há caminho atrás: mantém o olhar na boca.
      if (behind && regionAt(ringAt(s).i).bare) return;
      home = behind ? Math.PI : 0;
      homing = true;
    },
    /** Escolhe uma estrutura pelo nome escrito na tela. */
    choose(name: string): LumenPick | undefined {
      const mark = marks.filter((m) => m.name === name).sort((a, b) => Math.abs(a.s - s) - Math.abs(b.s - s))[0];
      if (!mark) {
        // O nome discreto de um trecho não tem ponto: o destaque da estrutura anterior sai da tela.
        picked = undefined;
        const reg = route.regions.find((r) => r.name === name);
        return reg ? { name: reg.name, region: reg.id } : undefined;
      }
      const region = route.regions[P.rings[Math.min(P.rings.length - 1, Math.round(mark.s / P.step))].region];
      picked = { name: mark.name, region: region.id, point: mark.point };
      return { name: mark.name, region: region.id };
    },
    /** Esquece a estrutura escolhida. */
    unpick() {
      picked = undefined;
    },
    dispose() {
      disposed = true;
      sound?.stop();
      cancelAnimationFrame(frame);
      events.abort();
      resizer.disconnect();
      scene.traverse((o) => {
        if (!(o instanceof T.Mesh)) return;
        o.geometry.dispose();
        for (const mat of [o.material].flat()) if (mat !== material) mat.dispose();
      });
      material.dispose();
      map.dispose();
      renderer.dispose();
      // Cada caminho tem a sua tela; devolver o contexto evita esgotar os que o navegador permite.
      if (!canvas.isConnected) renderer.forceContextLoss();
    },
  };
}
