import * as T from "three";
import { angleOf, pointOn, ringWall, vectorOf, waveEdge, type Feature, type FlowState, type PreparedRoute, type Region } from "./lumenRoutes";
import { mix, painted, smooth } from "./lumenShapes";

/** Vilosidades em duas malhas: perto (detalhada) e longe (simples, por dentro da detalhada). */

export type VilliFeature = Extract<Feature, { kind: "villi" }>;
export type FurWave = Extract<Feature, { kind: "peristalsis" | "segments" }>;
export type FurKind = "near" | "far";

export type FurLayer = {
  mesh: T.InstancedMesh;
  mid: T.InstancedBufferAttribute;
  along: T.InstancedBufferAttribute;
  move: T.InstancedBufferAttribute;
  holds: Int32Array;
  /** 1 nos anéis que têm vilosidades, 0 nos demais. */
  filled: Uint8Array;
  active: number;
  half: number;
  rings: number;
};

export type FurScratch = {
  m: T.Matrix4;
  q: T.Quaternion;
  root: T.Vector3;
  inward: T.Vector3;
  size: T.Vector3;
};

/** Alcance simétrico (cm) para frente e para trás, e faixa onde a altura cai até zero. */
export const FUR_NEAR = { reach: 1.6, fadeStart: 1.2, fadeEnd: 1.6 } as const;
export const FUR_FAR = { reach: 9.2, fadeStart: 7.2, fadeEnd: 9.2 } as const;
/** Limite de anéis distantes preenchidos por quadro, para não travar ao andar rápido. */
export const FUR_BUDGET = 16;

const EMPTY_HOLD = -2147483648;
const side = new T.Vector3(),
  face = new T.Vector3();
const ROOT_COLOR = new T.Color("#cf8069");
const TIP_COLOR = new T.Color("#f7cbb6");

/** Quantos anéis cabem em cada lado, com 1 anel de folga além do fim da faixa de saída. */
export const furHalf = (reach: number, step: number) => Math.ceil(reach / step) + 1;

/** Raio do dedo de perto na altura `y`: reto embaixo e com a ponta redonda, como a de um dedo. */
export const fingerRadius = (y: number) => 0.5 * Math.sqrt(1 - Math.max(0, (Math.min(1, y) - 0.5) / 0.5) ** 2);

/** Gira o perfil e tira os triângulos sem área da ponta, que só pesavam. */
function finger(profile: T.Vector2[], sides: number, tipY: number) {
  const body = new T.LatheGeometry(profile, sides),
    index = body.index!,
    at = body.attributes.position,
    kept: number[] = [],
    tip = (k: number) => at.getY(k) > tipY - 1e-6;
  for (let k = 0; k < index.count; k += 3) {
    const t = [index.getX(k), index.getX(k + 1), index.getX(k + 2)];
    if (t.filter(tip).length < 2) kept.push(...t);
  }
  body.setIndex(kept);
  return painted(body, (p, out) => out.copy(ROOT_COLOR).lerp(TIP_COLOR, p.y / tipY));
}

/** Dedo detalhado de perto (81 triângulos): 9 lados e ponta redonda. */
export const detailedFinger = () => finger([0, 0.5, 0.72, 0.87, 0.96, 1].map((y) => new T.Vector2(fingerRadius(y) + 0.001, y)), 9, 1);

/** Dedo simples de longe (18 triângulos): mesma cor, mais fino e um pouco mais baixo, por dentro do detalhado. Com 4 lados ele parecia um losango. */
export const simpleFinger = () => finger([new T.Vector2(0.43, 0), new T.Vector2(0.325, 0.84), new T.Vector2(0.001, 0.97)], 6, 0.97);

/** Escala (largura e altura) da vilosidade à distância `dist` da câmera; mesma conta do shader. */
export function furScale(dist: number, kind: FurKind) {
  const { fadeStart, fadeEnd } = kind === "near" ? FUR_NEAR : FUR_FAR;
  const keep = 1 - smooth((dist - fadeStart) / (fadeEnd - fadeStart));
  if (kind === "near") {
    // Encolhe primeiro até caber dentro do dedo simples e só então zera, sem salto visível.
    const ease = smooth((1 - keep) / 0.85);
    const drop = 1 - smooth((1 - keep - 0.85) / 0.15);
    return { width: mix(1, 0.54, ease) * drop, height: mix(1, 0.86, ease) * drop };
  }
  return { width: smooth(keep / 0.2), height: keep };
}

/** Ordem simétrica de anéis em volta da câmera: mais perto primeiro, frente e trás juntos. */
export function furRingOrder(here: number, half: number) {
  const order = [here];
  for (let d = 1; d <= half; d++) order.push(here + d, here - d);
  return order;
}

/** Total de triângulos das duas malhas juntas para um dado `perRing` e passo. */
export function furTriangleCount(perRing: number, step: number) {
  const nearGeo = detailedFinger();
  const farGeo = simpleFinger();
  const near = (furHalf(FUR_NEAR.reach, step) * 2 + 1) * perRing * (nearGeo.index!.count / 3);
  const far = (furHalf(FUR_FAR.reach, step) * 2 + 1) * perRing * (farGeo.index!.count / 3);
  nearGeo.dispose();
  farGeo.dispose();
  return { near, far, total: near + far };
}

/** Material das vilosidades: acompanha a onda da parede e reduz a altura no fim do alcance. */
export function furMaterial(
  clock: { uTime: { value: number }; uBreath: { value: number } },
  camS: { value: number },
  kind: FurKind,
  wavesGlsl: string,
  /** Num trajeto ampliado o alcance cresce junto com o resto. */
  zoom = 1,
) {
  const { fadeStart, fadeEnd } = kind === "near" ? FUR_NEAR : FUR_FAR;
  const coat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.48 });
  const uniforms = {
    uCamS: camS,
    uFadeStart: { value: fadeStart * zoom },
    uFadeEnd: { value: fadeEnd * zoom },
    uTuck: { value: kind === "near" ? 1 : 0 },
  };
  coat.customProgramCacheKey = () => "lumen-fur-" + kind;
  coat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, clock, uniforms);
    shader.vertexShader = (
      `attribute vec3 iMid;
attribute float iS;
attribute vec4 iMove;
uniform float uCamS;
uniform float uFadeStart;
uniform float uFadeEnd;
uniform float uTuck;
` +
      wavesGlsl +
      shader.vertexShader
    )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
  {
    float furDist = abs(iS - uCamS);
    float furKeep = 1.0 - smoothstep(uFadeStart, uFadeEnd, furDist);
    if (uTuck > 0.5) {
      float furEase = smoothstep(0.0, 0.85, 1.0 - furKeep);
      float furDrop = 1.0 - smoothstep(0.85, 1.0, 1.0 - furKeep);
      transformed.xz *= mix(1.0, 0.54, furEase) * furDrop;
      transformed.y *= mix(1.0, 0.86, furEase) * furDrop;
    } else {
      transformed.y *= furKeep;
      transformed.xz *= smoothstep(0.0, 0.2, furKeep);
    }
  }`,
      )
      .replace(
        "#include <project_vertex>",
        `vec4 mvPosition = instanceMatrix * vec4(transformed, 1.0);
  if (iMove.x != 0.0) mvPosition.xyz += (iMid - instanceMatrix[3].xyz) * squeeze(iS, iMove);
  mvPosition = modelViewMatrix * mvPosition;
  gl_Position = projectionMatrix * mvPosition;`,
      );
  };
  return coat;
}

/** Cria uma camada (perto ou longe) com buffer circular de anéis. */
export function createFurLayer(geometry: T.BufferGeometry, material: T.Material, half: number, perRing: number): FurLayer {
  const rings = half * 2 + 1;
  const count = rings * perRing;
  const mid = new T.InstancedBufferAttribute(new Float32Array(count * 3), 3);
  const along = new T.InstancedBufferAttribute(new Float32Array(count), 1);
  const move = new T.InstancedBufferAttribute(new Float32Array(count * 4), 4);
  geometry.setAttribute("iMid", mid);
  geometry.setAttribute("iS", along);
  geometry.setAttribute("iMove", move);
  const mesh = new T.InstancedMesh(geometry, material, count);
  mesh.frustumCulled = false;
  return {
    mesh,
    mid,
    along,
    move,
    holds: new Int32Array(rings).fill(EMPTY_HOLD),
    filled: new Uint8Array(rings),
    active: 0,
    half,
    rings,
  };
}

export const createFurScratch = (): FurScratch => ({
  m: new T.Matrix4(),
  q: new T.Quaternion(),
  root: new T.Vector3(),
  inward: new T.Vector3(),
  size: new T.Vector3(),
});

/** Quanto a vilosidade já cresceu naquele anel: onde a mucosa vizinha é lisa, ela nasce curta e cresce aos poucos. */
export function furGrown(P: PreparedRoute, i: number, villusOf: (VilliFeature | undefined)[]) {
  const ring = P.rings[i],
    bare = (k: number) => !!P.route.regions[k] && !villusOf[k],
    // Ao lado de uma sala (a cápsula do néfron) a troca é na porta, e quem olha de fora já vê a borda em escova.
    long = (k: number) => (P.route.regions[k].room ? 0.4 : 1.6),
    [s0, s1] = P.spans[P.route.regions[ring.region].id];
  return Math.min(bare(ring.region - 1) ? 0.08 + 0.92 * smooth((ring.s - s0) / long(ring.region - 1)) : 1, bare(ring.region + 1) ? 0.08 + 0.92 * smooth((s1 - ring.s) / long(ring.region + 1)) : 1);
}
/** Lugares sem vilosidades naquele anel (placas de Peyer, papila): 1 é a borda. */
export function baldAt(P: PreparedRoute, i: number) {
  const ring = P.rings[i],
    plates = (P.route.regions[ring.region].features ?? []).flatMap((x) => (x.kind === "mound" && x.bald ? [{ at: angleOf(ring, vectorOf(x.toward)), wide: x.spread * 1.1, u: (ring.u - x.at) / (x.width * 0.9) }] : []));
  return plates.length ? (theta: number) => Math.min(...plates.map((x) => Math.hypot(Math.atan2(Math.sin(theta - x.at), Math.cos(theta - x.at)) / x.wide, x.u))) : undefined;
}

/** Preenche o anel `i` no lugar `slot` da camada. Devolve 1 se o anel tem vilosidades. */
export function fillFurRing(
  layer: FurLayer,
  slot: number,
  i: number,
  P: PreparedRoute,
  villusOf: (VilliFeature | undefined)[],
  waveOf: (region: Region) => FurWave | undefined,
  state: FlowState,
  perRing: number,
  hashOf: (a: number, b: number) => number,
  tmp: FurScratch,
) {
  const ring = P.rings[i];
  const f = ring && villusOf[ring.region];
  const first = slot * perRing;
  if (!f) {
    tmp.m.makeScale(0, 0, 0);
    for (let k = 0; k < perRing; k++) {
      layer.mesh.setMatrixAt(first + k, tmp.m);
      layer.along.setX(first + k, -1e6);
      layer.move.setXYZW(first + k, 0, 1, 1, 0);
    }
    return 0;
  }
  const around = Math.round((2 * Math.PI * ring.r) / f.spacing);
  const wave = waveOf(P.route.regions[ring.region]);
  const wall = ringWall(P, i, state, true);
  /** O anel seguinte diz a inclinação da parede: no flanco de uma prega, a vilosidade fica em pé sobre ela e se alarga para não deixar mucosa nua. */
  const beyond = P.rings[i + 1]?.region === ring.region ? ringWall(P, i + 1, state, true) : wall,
    /** E o anterior, a curva: na crista a parede foge por baixo da vilosidade, e a base dela apareceria aberta. */
    behind = P.rings[i - 1]?.region === ring.region ? ringWall(P, i - 1, state, true) : wall;
  const bald = baldAt(P, i),
    height = furGrown(P, i, villusOf),
    /** Ao lado de uma sala, a parede se abre numa aba, que já é da sala: nela as microvilosidades somem. */
    flares = [ring.region - 1, ring.region + 1].some((k) => P.route.regions[k]?.room);
  for (let k = 0; k < perRing; k++) {
    const h = hashOf(i, k);
    if (k >= around || h > (f.density ?? 1) || (bald && bald(((k + hashOf(k, i) * 0.4 + (i & 1) * 0.5) / around) * Math.PI * 2) < 1)) {
      layer.mesh.setMatrixAt(first + k, tmp.m.makeScale(0, 0, 0));
      layer.along.setX(first + k, -1e6);
      layer.move.setXYZW(first + k, 0, 1, 1, 0);
      continue;
    }
    const theta = ((k + hashOf(k, i) * 0.4 + (i & 1) * 0.5) / around) * Math.PI * 2,
      rho = wall(theta),
      climb = (beyond(theta) - rho) / P.step,
      slope = Math.max(-4, Math.min(4, climb));
    // No flanco íngreme de uma prega, vizinhas se revezam em alturas diferentes, como dedos soltos: esticadas elas virariam lâminas.
    const tiers = Math.abs(slope) > 2.4 ? 3 : Math.abs(slope) > 1.2 ? 2 : 1,
      shift = tiers > 1 ? ((k % tiers) + 0.5) / tiers - 0.5 + ((h - 0.5) * 0.3) / tiers : (h - 0.5) * 0.4;
    pointOn(ring, theta, rho * 0.996 + climb * shift * P.step, tmp.root).addScaledVector(ring.t, shift * P.step);
    tmp.inward.copy(ring.c).sub(tmp.root).normalize().addScaledVector(ring.t, slope * 0.8 + (hashOf(i + 7, k) - 0.5) * 0.35).normalize();
    // Larga ao longo do canal e estreita em volta: folhas encostadas umas nas outras, como um tapete.
    side.crossVectors(ring.t, tmp.inward).normalize();
    const open = flares ? 1 - smooth((Math.abs(climb) - 0.5) / 0.7) : 1,
      grown = height * open,
      full = (0.5 + 0.5 * grown) * Math.min(1, open * 3);
    // Na crista a volta é mais curta: a vilosidade afina e, para não virar espinho, fica mais baixa.
    const wide = ((2 * Math.PI * rho) / around) * 1.04 * Math.min(tiers, 2),
      // Nunca mais comprida que um dedo achatado: na crista, uma lâmina reta passaria da curva e viraria ponta.
      deep = Math.min(P.step * 1.08 * Math.sqrt(1 + slope * slope) * (tiers > 1 ? 1.35 / tiers : 1), Math.max(P.step * 0.9, 1.5 * wide)),
      tall = Math.min(mix(f.length[0], f.length[1], hashOf(k + 3, i)), 2.1 * wide),
      // A raiz entra na parede, mais fundo onde ela é curva ou íngreme.
      sink = tall * grown * Math.min(0.9, 0.38 + 0.22 * Math.abs(slope) + 0.5 * Math.abs(climb - (rho - behind(theta)) / P.step));
    tmp.root.addScaledVector(tmp.inward, -sink);
    layer.mesh.setMatrixAt(first + k, tmp.m.makeBasis(side, tmp.inward, face.crossVectors(side, tmp.inward)).scale(tmp.size.set(wide * full, tall * grown + sink * 0.85, deep * full)).setPosition(tmp.root));
    layer.mid.setXYZ(first + k, ring.c.x, ring.c.y, ring.c.z);
    layer.along.setX(first + k, ring.s);
    if (wave) layer.move.setXYZW(first + k, wave.depth * waveEdge(ring.u), wave.width, wave.spacing, wave.kind === "segments" ? -wave.rate : wave.speed);
    else layer.move.setXYZW(first + k, 0, 1, 1, 0);
  }
  return 1;
}

/** Atualiza os anéis novos em volta de `here`, até `budget` por quadro quando `all` é falso. */
export function updateFurLayer(
  layer: FurLayer,
  here: number,
  all: boolean,
  budget: number,
  fill: (slot: number, i: number) => number,
) {
  let left = all ? Infinity : budget;
  let changed = 0;
  for (const i of furRingOrder(here, layer.half)) {
    const slot = ((i % layer.rings) + layer.rings) % layer.rings;
    if (layer.holds[slot] === i) continue;
    if (left-- <= 0) break;
    layer.holds[slot] = i;
    const has = fill(slot, i);
    layer.active += has - layer.filled[slot];
    layer.filled[slot] = has;
    changed++;
  }
  layer.mesh.visible = layer.active > 0;
  if (changed) for (const a of [layer.mesh.instanceMatrix, layer.mid, layer.along, layer.move]) a.needsUpdate = true;
  return changed;
}
