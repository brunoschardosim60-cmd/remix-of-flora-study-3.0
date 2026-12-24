import { Mesh, Vector3, BufferAttribute } from "three";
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
  [460, 79, -16, 471.2, 116.5, -7.6, 1],
  [430, 82, -27, 442, 122.5, -19, 1],
  [400, 89, -39, 416.1, 126.2, -29, 0.98],
  [360, 90, -49, 381.5, 127, -37, 0.95],
  [320, 90, -54, 347, 128.6, -41, 0.93],
  [280, 89, -55, 312.4, 130.4, -43.4, 0.92],
  [240, 90, -54, 277.9, 133, -44, 0.93],
  [200, 90, -54, 243.3, 134.9, -44, 0.95],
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
// Mão: gira no punho até as pontas dos cinco dedos caírem nas da pele. Medido nas pontas dos dedos dos dois corpos.
const wrist = [262, 867, 15],
  newWrist = [360, 958, 17],
  hand = [
    [0.8432, -0.5258, -0.1535],
    [0.4627, 0.8345, -0.3169],
    [0.2931, 0.1951, 0.9418],
  ];
export function registerArm(p: Vector3) {
  const side = Math.sign(p.x),
    x = Math.abs(p.x) * 1000,
    y = p.y * 1000,
    z = p.z * 1000;
  if (y >= 1440 || x < 80) return p;
  let to = carry(arm, x, y, z);
  const turned = pass(888, 850, y);
  if (turned) {
    const d = [x - wrist[0], y - wrist[1], z - wrist[2]];
    to = to.map((v, i) => v + (newWrist[i] + hand[i][0] * d[0] + hand[i][1] * d[1] + hand[i][2] * d[2] - v) * turned);
  }
  // Perto do tronco nada muda.
  const weight = Math.min(1, (x - 80) / 48);
  return p.set(side * (x + (to[0] - x) * weight), y + (to[1] - y) * weight, z + (to[2] - z) * weight).multiplyScalar(0.001);
}
export function registerLeg(p: Vector3) {
  const side = Math.sign(p.x),
    x = Math.abs(p.x) * 1000,
    y = p.y * 1000,
    z = p.z * 1000;
  if (y >= 880) return p;
  let to = carry(leg, x, y, z);
  // Pé: mais estreito e mais alto. O meio dele foi medido em cortes do calcanhar aos dedos.
  const foot = pass(112, 80, y);
  if (foot) {
    const ahead = -103 + (z + 107) * 1.055,
      spot = [141 + 0.085 * ahead + (x - 88 - 0.16 * z) * 0.82, y + 59, ahead];
    to = to.map((v, i) => v + (spot[i] - v) * foot);
  }
  return p.set(side * to[0], to[1], to[2]).multiplyScalar(0.001);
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
