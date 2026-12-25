import { Mesh, Quaternion, Vector3, BufferAttribute } from "three";
import { hraSeat } from "./hraSeats";
/**
 * Braços e pernas do corpo masculino levados para dentro da pele feminina. O meio de cada membro foi medido em cortes da pele
 * dos dois corpos, a cada 2 cm; ombro, cotovelo, punho, joelho e tornozelo caem na altura da articulação de cada um.
 * Cada linha, em milímetros: altura, x e z do meio no masculino; altura, x e z do meio no feminino; tamanho.
 */
type Row = readonly [number, number, number, number, number, number, number];
const arm: Row[] = [
  [1440, 135, -15, 1440, 135, -15, 1],
  [1385, 169, -25, 1385, 177, -30, 1],
  [1340, 184, -27, 1347, 187.8, -28.1, 1],
  [1300, 194, -29, 1313.2, 197.3, -26.5, 1],
  [1240, 202, -37, 1262.5, 211.7, -24, 1],
  [1200, 206, -40, 1228.7, 221.2, -22.4, 1],
  [1160, 212, -40, 1194.9, 230.8, -20.7, 1],
  [1120, 221, -42, 1161.1, 244.5, -19, 1],
  [1095, 226, -40, 1140, 255, -14, 1],
  [1060, 231, -30, 1112.1, 270, -5.2, 0.98],
  [1020, 236, -21, 1080.1, 287, -2, 0.96],
  [980, 240, -13, 1048.2, 303.5, 1.8, 0.95],
  [940, 247, -2, 1016.3, 322, 6.5, 0.95],
  [900, 255, 7, 984.3, 341.5, 11.4, 0.97],
  [867, 262, 15, 958, 360, 17, 1],
];
const leg: Row[] = [
  [880, 90, -10, 880, 90, -10, 1],
  [800, 95, -12, 802.1, 99, -8, 1],
  [740, 97, -12, 743.7, 105, -3, 1],
  [680, 98, -13, 685.3, 109, 0, 1],
  [640, 95, -17, 646.4, 108, 1, 1],
  [600, 90, -16, 607.5, 108, 0, 1],
  [560, 86, -13, 568.5, 108.5, -3.5, 1],
  [500, 81, -11, 510.1, 111.5, -2.5, 1],
  [460, 79, -16, 471.2, 116.5, -7.6, 0.97],
  [430, 82, -27, 442, 122.5, -19, 0.95],
  [400, 89, -39, 416.1, 126.2, -29, 0.93],
  [360, 90, -49, 381.5, 127, -37, 0.9],
  [320, 90, -54, 347, 128.6, -41, 0.88],
  [280, 89, -55, 312.4, 130.4, -43.4, 0.88],
  [240, 90, -54, 277.9, 133, -44, 0.9],
  [200, 90, -54, 243.3, 134.9, -44, 0.94],
  [160, 87, -53, 208.8, 136, -42.5, 0.98],
  [120, 84, -49, 174.2, 135.3, -39.4, 1],
  [85, 80, -44, 144, 136, -36, 1],
];
/** Quanto a pessoa já passou de `from` rumo a `to`, sem quina: 0 antes, 1 depois. */
const pass = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
/** O lugar novo de um ponto do lado esquerdo (x positivo), em milímetros. */
function carry(rows: Row[], x: number, y: number, z: number) {
  let i = 1;
  while (i < rows.length - 1 && rows[i][0] > y) i++;
  const a = rows[i - 1],
    b = rows[i],
    t = (a[0] - y) / (a[0] - b[0]),
    at = (k: number) => a[k] + (b[k] - a[k]) * t;
  return [at(4) + (x - at(1)) * at(6), at(3), at(5) + (z - at(2)) * at(6)];
}
// Mão: a palma gira inteira no punho e cada dedo segue as próprias juntas, do polegar ao mínimo. Em milímetros: primeiro as
// juntas nos ossos do corpo masculino, da palma à ponta; depois as mesmas juntas no meio dos dedos da pele feminina.
const wrist = new Vector3(262, 867, 15),
  newWrist = new Vector3(360, 958, 17),
  palm = new Quaternion(0.08758, -0.05367, 0.23996, 0.96533),
  turnPalm = (p: Vector3) => p.sub(wrist).applyQuaternion(palm).add(newWrist);
const fingers = [
  [
    [[282.9, 840.8, 31.8], [312.6, 812.4, 48.2], [324.6, 788, 61.8], [334, 767.7, 71.9]],
    [[423.7, 932.6, 49], [445.6, 924.4, 66.8], [463.4, 917.1, 81.6]],
  ],
  [
    [[275.1, 833.9, 24.1], [296.9, 769.6, 39.1], [308.6, 735, 56.1], [316, 720.4, 72.6], [320.3, 708.7, 87.1]],
    [[429, 888, 30], [455, 862.5, 44.9], [468.4, 847, 55.8], [479.8, 834.4, 64.4]],
  ],
  [
    [[270.6, 833.9, 14.2], [275.1, 770.5, 37.9], [280.4, 731.3, 60.5], [284.6, 711.1, 81.4], [287.5, 698.7, 95.2]],
    [[414.7, 875.1, 28], [433.5, 838.6, 42.4], [445.9, 815.2, 55.1], [453.6, 799.7, 62.3]],
  ],
  [
    [[259.6, 832.3, 19.9], [256.8, 776, 38.9], [257, 738.5, 61], [257, 718.4, 81.6], [259.9, 711.9, 95.5]],
    [[399.4, 863.9, 29], [411.2, 826.4, 40.1], [419, 801.3, 52], [422.5, 786.9, 56.6]],
  ],
  [
    [[250.4, 834.9, 25.9], [236.9, 782.8, 43.1], [233.1, 752.4, 59.3], [230.8, 735.3, 71.3], [228, 723.5, 82.8]],
    [[379.3, 873.6, 27], [384.9, 841.3, 34.4], [387.4, 822.8, 43.9], [389.2, 807.8, 51]],
  ],
].map(([bones, skin]) => {
  const from = bones.map((p) => new Vector3().fromArray(p)),
    to = [turnPalm(from[0].clone()), ...skin.map((p) => new Vector3().fromArray(p))],
    turns = to.slice(1).map((p, i) => {
      const old = from[i + 1].clone().sub(from[i]).applyQuaternion(palm).normalize();
      return new Quaternion().setFromUnitVectors(old, p.clone().sub(to[i]).normalize()).multiply(palm);
    });
  // Em cada junta, o giro é o meio-termo dos dois ossos vizinhos: o dedo dobra sem quebrar.
  return { from, to, turn: to.map((_, i) => (turns[i - 1] ?? turns[i]).clone().slerp(turns[i] ?? turns[i - 1], 0.5)) };
});
const nearest = fingers.map(() => ({ far: 0, bone: 1, t: 0 })),
  spot = new Vector3(),
  gap = new Vector3(),
  spin = new Quaternion();
/** Leva um ponto da mão junto com o dedo mais perto dele. */
function bend(p: Vector3) {
  let close = Infinity;
  fingers.forEach(({ from }, n) => {
    const best = nearest[n];
    best.far = Infinity;
    for (let i = 1; i < from.length; i++) {
      gap.subVectors(from[i], from[i - 1]);
      const along = Math.max(0, spot.subVectors(p, from[i - 1]).dot(gap) / gap.lengthSq()),
        t = i < from.length - 1 ? Math.min(1, along) : along,
        far = spot.addScaledVector(gap, -t).lengthSq();
      if (far < best.far) {
        best.far = far;
        best.bone = i;
        best.t = t;
      }
    }
    close = Math.min(close, best.far);
  });
  const sum = new Vector3();
  let all = 0;
  fingers.forEach(({ from, to, turn }, n) => {
    const { far, bone, t } = nearest[n];
    // Dedo longe quase não pesa: pular poupa conta no tablet.
    if (far > 9 * close + 36) return;
    gap.subVectors(p, spot.lerpVectors(from[bone - 1], from[bone], t));
    gap.applyQuaternion(spin.slerpQuaternions(turn[bone - 1], turn[bone], Math.min(1, t)));
    const weight = 1 / (far + 4) ** 2;
    sum.addScaledVector(gap.add(spot.lerpVectors(to[bone - 1], to[bone], t)), weight);
    all += weight;
  });
  return sum.divideScalar(all);
}
export function registerArm(p: Vector3) {
  const side = Math.sign(p.x),
    x = Math.abs(p.x) * 1000,
    y = p.y * 1000,
    z = p.z * 1000;
  if (y >= 1440 || x < 80) return p;
  const to = new Vector3().fromArray(carry(arm, x, y, z)),
    turned = pass(888, 850, y);
  if (turned) {
    const bent = pass(846, 822, y),
      spot = turnPalm(new Vector3(x, y, z));
    if (bent) spot.lerp(bend(new Vector3(x, y, z)), bent);
    // A mão direita da pele não é o espelho exato da esquerda.
    if (side < 0) spot.add(new Vector3(-5.5, 1.5, -1));
    to.lerp(spot, turned);
  }
  // Perto do tronco nada muda.
  p.set(x, y, z).lerp(to, Math.min(1, (x - 80) / 48)).multiplyScalar(0.001);
  return p.setX(p.x * side);
}
/** A perna direita da pele também não é o espelho da esquerda: altura no feminino, quanto fica mais para fora e mais à frente. */
const rightLeg = [
  [880, 0, 0],
  [740, 1, 0.5],
  [680, 3, 0.5],
  [620, 8, 1.5],
  [560, 7.5, 4],
  [500, 5.5, 4.5],
  [440, 5.5, 6.5],
  [400, 5.5, 7],
  [360, 7, 8],
  [320, 6.5, 9],
  [280, 6.5, 9],
  [240, 6, 9],
  [200, 5.5, 8.5],
  [170, 6.5, 8.5],
];
/** O pé direito é mais curto que o esquerdo: posição do calcanhar aos dedos, meio do esquerdo, meio do direito, largura. */
const rightFoot = [
  [-90, 133.5, 130, 1.04],
  [-60, 134, 137.5, 1.08],
  [-20, 138.5, 144, 1.08],
  [20, 144, 152, 1.08],
  [60, 148, 155, 1.03],
  [90, 149.5, 154, 1.05],
  [110, 149, 154.5, 1],
  [130, 149.5, 152, 0.96],
  [150, 143, 146, 1.08],
];
/** Dedos do pé direito, do dedão ao mínimo: lugar do dedo no corpo masculino e quanto a ponta anda para fora, para cima e para a frente. */
const rightToes = [
  [63.6, 0, 2.5, -0.5],
  [81.1, -3, 9, -1.5],
  [99.2, -4.5, 9, -4.5],
  [115.6, -2, 6, -4.5],
  [129.6, -2, 3, 0],
];
/** A linha da tabela na posição pedida, no meio do caminho entre as duas vizinhas. */
function between(rows: number[][], at: number) {
  const way = Math.sign(rows[1][0] - rows[0][0]);
  let i = 1;
  while (i < rows.length - 1 && (at - rows[i][0]) * way > 0) i++;
  const a = rows[i - 1],
    b = rows[i],
    t = Math.min(1, Math.max(0, (at - a[0]) / (b[0] - a[0])));
  return a.map((v, k) => v + (b[k] - v) * t);
}
export function registerLeg(p: Vector3) {
  const side = Math.sign(p.x),
    x = Math.abs(p.x) * 1000,
    y = p.y * 1000,
    z = p.z * 1000;
  if (y >= 880) return p;
  let to = carry(leg, x, y, z);
  if (side < 0) {
    const [, out, front] = between(rightLeg, to[1]);
    to = [to[0] + out, to[1], to[2] + front];
  }
  // Pé: mais estreito e mais alto. O meio dele foi medido em cortes do calcanhar aos dedos.
  const foot = pass(112, 80, y);
  if (foot) {
    const ahead = -103 + (z + 107) * 1.055,
      spot = [141 + 0.085 * ahead + (x - 88 - 0.16 * z) * 0.82, y + 59, ahead];
    if (side < 0) {
      const [, left, right, wide] = between(rightFoot, ahead),
        [, out, up, front] = between(rightToes, x - 0.16 * z),
        toe = pass(70, 125, ahead);
      spot[0] = right + (spot[0] - left) * wide + out * toe;
      spot[1] += up * toe - 2;
      spot[2] = -84.5 + (ahead + 103.5) * 0.942 + front * toe;
    }
    to = to.map((v, i) => v + (spot[i] - v) * foot);
  }
  return p.set(side * to[0], to[1], to[2]).multiplyScalar(0.001);
}
/** Crânio: a cabeça da pele feminina fica mais à frente. A nuca entra, o rosto avança e a base não sai de cima da coluna. */
export function registerSkull(p: Vector3) {
  const z = p.z * 1000;
  p.z += 0.001 * (z < -20 ? (16 * (-20 - z)) / 83 : 11 * Math.min(1, (z + 20) / 80));
  return p;
}
// Distal ends measured on the reference bladder models. Leave the renal ends untouched.
export function joinUreter(v: Vector3, left: boolean, female: boolean) {
  const base = left ? [0.0208, 0.8561, 0.0069] : [-0.0274, 0.8581, 0.0011];
  const target = female
    ? left
      ? [0.0184, 0.8562, 0.0091]
      : [-0.0259, 0.8574, 0.0051]
    : left
      ? [0.0252, 0.8757, -0.0256]
      : [-0.0175, 0.878, -0.0258];
  const u = Math.min(1, Math.max(0, (v.y - base[1]) / (female ? 0.024 : 0.106)));
  const weight = 1 - u * u * (3 - 2 * u);
  v.x += (target[0] - base[0]) * weight;
  v.y += (target[1] - base[1]) * weight;
  v.z += (target[2] - base[2]) * weight;
  return v;
}
// Ombro: a escápula acompanha a cabeça do úmero; a clavícula fica presa ao esterno e só a ponta de fora anda.
const girdle = [
  // altura, desvio em X, desvio em Z
  [1440, 0, 0],
  [1410, 4, -2.5],
  [1385, 7, -4],
];
export function registerShoulder(p: Vector3, clavicle: boolean) {
  const y = p.y * 1000,
    side = Math.sign(p.x);
  if (clavicle) {
    const weight = Math.min(1, Math.max(0, (Math.abs(p.x) * 1000 - 15) / 135));
    p.x += side * 0.004 * weight;
    p.z -= 0.0025 * weight;
    return p;
  }
  const i = y > girdle[1][0] ? 1 : 2,
    a = girdle[i - 1],
    b = girdle[i],
    t = Math.min(1, Math.max(0, (a[0] - y) / (a[0] - b[0])));
  p.x += side * (a[1] + (b[1] - a[1]) * t) * 0.001;
  p.z += (a[2] + (b[2] - a[2]) * t) * 0.001;
  return p;
}
/** Linfonodos poplíteos: vão inteiros para trás do joelho, ao lado da veia poplítea. */
function seatNode(p: Vector3, female: boolean) {
  const left = p.x > 0,
    spot = new Vector3(left ? 0.0866 : -0.0866, 0.48, -0.056);
  if (female) registerLeg(spot);
  return p.add(spot).sub(new Vector3(left ? 0.133 : -0.108, 0.536, 0.022));
}
const skull =
  /^(occipital|parietal|frontal|temporal|sphenoid|ethmoid|nasal|lacrimal|zygomatic|palatine) bone|^(maxilla|mandible|vomer)\b|nasal concha|\b(incisor|canine|premolar|molar)\b/i;
const lower =
  /^(femur|tibia|fibula|patella|calcaneus|talus|navicular bone|cuboid bone|\w+ cuneiform bone|sciatic nerve|tibial nerve|rectus femoris)|gastrocnemius|flexor digitorum (longus|brevis)|metatars|of foot|plantar|dorsalis pedis|femoral (vein|artery)|saphenous vein|popliteal (vein|artery)|(tibial|fibular) (artery|vein)|external iliac (artery|vein)/i;
const upper =
  /brachial|brachii|cephalic vein[.]|basilic vein|axillary (vein|artery)|radial (veins|artery)|ulnar (veins|artery)|^(median nerve|radius|humerus|ulna[.]|scaphoid|lunate|triquetrum|pisiform|trapezium|trapezoid|capitate|hamate)|deltoid|flexor digitorum|palmar|metacarp|of hand/i;
/** `both`: a peça sai do lugar de origem nos dois perfis. As outras só mudam no feminino. */
type Fit = { both: boolean; move: (p: Vector3, female: boolean) => Vector3 };
function findFit(name: string): Fit | null {
  const ureter = /^VH_F_(left|right)_ureter$/.exec(name),
    seat = hraSeat(name);
  if (ureter) return { both: true, move: (p, female) => joinUreter(p, ureter[1] === "left", female) };
  if (seat) return { both: true, move: seat };
  if (/^Yao_/.test(name)) return { both: true, move: seatNode };
  if (/^(clavicle|scapula)\b/i.test(name)) return { both: false, move: (p) => registerShoulder(p, /^clavicle/i.test(name)) };
  if (skull.test(name)) return { both: false, move: registerSkull };
  if (lower.test(name)) return { both: false, move: registerLeg };
  if (upper.test(name) && !/brachiocephalic/i.test(name)) return { both: false, move: registerArm };
  return null;
}
const fits = new Map<string, Fit | null>();
function fitOf(name: string) {
  let fit = fits.get(name);
  if (fit === undefined) fits.set(name, (fit = findFit(name)));
  return fit;
}
const original = new WeakMap<Mesh, Float32Array>();
/** Em qual perfil a peça está encaixada agora. */
const fitted = new WeakMap<Mesh, boolean>();
/** Leva um ponto medido no corpo masculino para onde a peça está agora. */
export function follow(mesh: Mesh, name: string, p: Vector3) {
  const fit = fitOf(name);
  return fit && !fit.both && fitted.get(mesh) ? fit.move(p, true) : p;
}
/** A malha está guardada para voltar à forma do outro perfil: não pode ser trocada por outra. */
export const keepsShape = (mesh: Mesh) => original.has(mesh);
export function fitProfile(mesh: Mesh, name: string, female: boolean) {
  const fit = fitOf(name);
  if (!fit || fitted.get(mesh) === female || (!fit.both && !female && !original.has(mesh))) return;
  fitted.set(mesh, female);
  const geo = mesh.geometry,
    pos = geo.getAttribute("position");
  if (!female && !fit.both) {
    geo.setAttribute("position", new BufferAttribute(original.get(mesh)!, 3));
    original.delete(mesh);
  } else {
    const base = original.get(mesh) ?? new Float32Array(pos.count * 3),
      aligned = new Float32Array(pos.count * 3),
      v = new Vector3();
    const inv = mesh.matrixWorld.clone().invert();
    for (let i = 0; i < pos.count; i++) {
      if (original.has(mesh)) v.fromArray(base, i * 3);
      else v.fromBufferAttribute(pos, i).toArray(base, i * 3);
      fit.move(v.applyMatrix4(mesh.matrixWorld), female).applyMatrix4(inv).toArray(aligned, i * 3);
    }
    original.set(mesh, base);
    geo.setAttribute("position", new BufferAttribute(aligned, 3));
  }
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  geo.computeVertexNormals();
}
