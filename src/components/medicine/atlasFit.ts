import { Mesh, Vector3, BufferAttribute } from "three";
import { hraSeat } from "./hraSeats";
// Cross-section landmarks in mm. Retarget the Z-Anatomy arm pose to the HRA
// reference skin without translating the chest or the vascular origins.
const arm = [
  // height, source X, target X, height offset, Z offset, radial scale
  [1440, 135, 135, 0, 0, 1],
  [1380, 131, 139, 0, -5, 1],
  [1340, 160, 181, 0, -10, 0.97],
  [1300, 179, 202, 0, -12, 0.94],
  [1260, 192, 212, 0, -9, 0.94],
  [1220, 201, 225, 0, -3, 0.94],
  [1180, 206, 237, 0, 0, 0.94],
  [1140, 215, 256, 0, 0, 0.94],
  [1100, 215, 276, 0, 6, 0.92],
  [1060, 215, 292, 3, 3, 0.91],
  [1020, 223, 314, 7, 10, 0.9],
  [980, 235, 333, 12, 14, 0.83],
  [940, 245, 364, 17, 20, 0.8],
  [900, 252, 388, 21, 22, 0.78],
  [860, 262, 406, 25, 22, 0.76],
  [800, 276, 418, 30, 22, 0.76],
  [720, 298, 434, 42, 24, 0.76],
];
export function registerArm(p: Vector3) {
  const y = p.y * 1000,
    x = Math.abs(p.x) * 1000;
  if (y >= 1440 || y < 690 || x < 80) return p;
  let i = 1;
  while (i < arm.length - 1 && arm[i][0] > y) i++;
  const a = arm[i - 1],
    b = arm[i],
    t = Math.min(1, (a[0] - y) / (a[0] - b[0]));
  const at = (k: number) => a[k] + (b[k] - a[k]) * t;
  const weight = Math.min(1, Math.max(0, (x - 80) / 48));
  const mapped = at(2) + (x - at(1)) * at(5);
  p.x += Math.sign(p.x) * (mapped - x) * weight * 0.001;
  p.y += at(3) * weight * 0.001;
  p.z += at(4) * weight * 0.001;
  return p;
}
// Align both legs with the same landmarks, preserving the midline connections at the pelvis.
const leg = [
  [960, 0, 0, 1],
  [880, 0, 0, 1],
  [840, 6, -6, 1],
  [800, 17, -8, 1],
  [760, 26, -10, 1],
  [700, 37, -7, 1],
  [650, 46, -6, 1],
  [600, 54, -4, 1],
  [550, 59, 6, 0.98],
  [500, 62, 16, 0.95],
  [450, 66, 23, 0.91],
  [400, 61, 23, 0.89],
  [350, 57, 19, 0.86],
  [300, 63, 19, 0.84],
  [250, 62, 17, 0.82],
  [200, 51, 19, 0.86],
  [150, 56, 22, 0.89],
  [100, 64, 24, 0.9],
  [50, 72, 28, 0.9],
  [0, 73, 28, 0.9],
];
export function registerLeg(p: Vector3) {
  const y = p.y * 1000;
  if (y >= 960) return p;
  let i = 1;
  while (i < leg.length - 1 && leg[i][0] > y) i++;
  const a = leg[i - 1],
    b = leg[i],
    t = Math.min(1, (a[0] - y) / (a[0] - b[0]));
  const at = (k: number) => a[k] + (b[k] - a[k]) * t;
  const side = Math.sign(p.x);
  p.x = side * (0.075 + (Math.abs(p.x) - 0.075) * at(3) + at(1) * 0.001);
  p.z = -0.05 + (p.z + 0.05) * at(3) + at(2) * 0.001;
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
  [1368, 12.5, -7],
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
