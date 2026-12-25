import { BufferAttribute, BufferGeometry, Mesh, Vector3, type Object3D } from "three";
import { pelvisNames } from "./anatomyNameRepair";
import { soften, weldFacets } from "./atlasSmooth";
import { slice } from "./gutParts";
import { tubes } from "./heartVessels";

/**
 * No arquivo do boneco as duas veias renais param antes do rim e o funil no alto do ureter (a pelve renal) fica do lado de fora.
 * Aqui cada veia segue até o hilo, e a pelve vira uma peça com nome próprio, que entra no rim. Os pontos continuam a linha do
 * meio da peça, medida anel por anel, até o fundo do hilo: a veia na frente, a artéria no meio e a pelve atrás.
 * Milímetros, com a origem 1,30 m acima dos pés, como em `heartVessels`. O arquivo do modelo continua igual.
 */
const veins: Record<string, Parameters<typeof tubes>[0]> = {
  "Left renal vein": [
    { joined: true, r: [2.5, 3.1], points: [[25.4, -189.7, -0.5], [27.2, -189.8, -3.6], [31, -190.6, -5], [37, -191.6, -3.8], [43.5, -192.5, -2.4], [50, -192.2, -3.4], [55, -190.6, -6.5], [60, -189.5, -11]] },
    { r: [2.4, 2], points: [[42, -192.3, -2.6], [47, -194, -3], [52.5, -196.6, -5.4], [58, -198, -11]] },
  ],
  "Right renal vein": [
    { joined: true, r: [2.5, 3.1], points: [[-27.4, -200.5, 5.9], [-32, -201, 4.6], [-38, -201.8, 5], [-44, -202, 5.6], [-49.5, -200.6, 5], [-55, -199.4, 2]] },
    { r: [2.4, 2], points: [[-41, -202, 5.2], [-46, -203.8, 6], [-51, -206, 6], [-56, -207.5, 3]] },
  ],
};
const pelves: Record<string, { at: number[]; along: number[]; tube: Parameters<typeof tubes>[0] }> = {
  "Ureter.l": { at: [0.0324, 1.0855, -0.0061], along: [0.3, 0.9, -0.3], tube: [{ joined: true, r: [7.5, 6.2], points: [[40.8, -195.9, -14.1], [46, -192.6, -15.6], [53, -190.6, -16], [61, -190, -16]] }] },
  "Ureter.r": { at: [-0.0296, 1.0757, -0.0008], along: [-0.2, 0.95, -0.25], tube: [{ joined: true, r: [7.5, 6.2], points: [[-34.5, -213.9, -4.3], [-39, -210, -4], [-46, -207.6, -2], [-54.5, -206.8, -0.5]] }] },
};

/** Soma à peça uma malha feita em metros no espaço do corpo. */
export function grow(mesh: Mesh, extra: BufferGeometry) {
  mesh.updateWorldMatrix(true, false);
  extra.applyMatrix4(mesh.matrixWorld.clone().invert());
  const own = mesh.geometry, count = own.attributes.position.count, more = extra.attributes.position.count, whole = new BufferGeometry(), v = new Vector3();
  for (const key of ["position", "normal"]) {
    const a = own.attributes[key], b = extra.attributes[key], out = new Float32Array((count + more) * 3);
    for (let i = 0; i < count + more; i++) (i < count ? v.fromBufferAttribute(a, i) : v.fromBufferAttribute(b, i - count)).toArray(out, i * 3);
    whole.setAttribute(key, new BufferAttribute(out, 3));
  }
  const index = own.index ? Array.from(own.index.array) : Array.from({ length: count }, (_, i) => i);
  whole.setIndex([...index, ...Array.from(extra.index!.array, (i) => i + count)]);
  own.dispose();
  extra.dispose();
  mesh.geometry = whole;
}

/** A ponta da veia renal direita mergulha para trás da artéria: aqui ela vira para o lado antes, e a veia chega ao hilo pela frente. */
function lift(mesh: Mesh) {
  mesh.updateWorldMatrix(true, false);
  const position = mesh.geometry.attributes.position, back = mesh.matrixWorld.clone().invert(), v = new Vector3(), from = 0.01;
  const moved = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
    if (v.z < from && v.x < -0.02) v.z = from - (from - v.z) * 0.35;
    v.applyMatrix4(back).toArray(moved, i * 3);
  }
  mesh.geometry.setAttribute("position", new BufferAttribute(moved, 3));
}

/**
 * No arquivo os ureteres atravessam a artéria ilíaca por dentro. Na anatomia eles cruzam pela frente dela, na entrada da pelve, e
 * só então descem para trás, do lado de dentro. Cada linha: altura (mm), quanto vem para a frente e quanto vai para o meio do corpo.
 */
const crossings: Record<string, number[][]> = {
  "Ureter.l": [[-262, 0, 0], [-270, 3.4, 0], [-278, 6, 0], [-286, 7.4, 0], [-294, 9.6, 0], [-302, 9.6, 0], [-310, 8.8, 0], [-318, 8.4, 0], [-326, 8, 0], [-334, 9.6, 1], [-342, 14, 3], [-350, 18.6, 5], [-358, 19.4, 7], [-366, 16, 7.5], [-374, 11.4, 6], [-382, 6.5, 4], [-390, 2.6, 2], [-398, 0, 0]],
  "Ureter.r": [[-286, 0, 0], [-294, 1.6, 0], [-302, 3, 0], [-310, 4, 0], [-318, 6.2, 0], [-326, 7.4, 0], [-334, 9.6, 1], [-342, 12.4, 3], [-350, 15, 5], [-358, 14.6, 6], [-366, 11.6, 6], [-374, 7, 5], [-382, 3.3, 3], [-390, 1, 1], [-398, 0, 0]],
};
export function crossing(raw: string, y: number): [number, number] {
  const rows = crossings[raw], k = rows.findIndex((row) => row[0] <= y);
  if (k <= 0) return [0, 0];
  const [a, b] = [rows[k - 1], rows[k]], t = (a[0] - y) / (a[0] - b[0]);
  return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}
function cross(mesh: Mesh, raw: string) {
  mesh.updateWorldMatrix(true, false);
  const { position } = mesh.geometry.attributes, back = mesh.matrixWorld.clone().invert(), v = new Vector3(), moved = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld);
    const [front, inward] = crossing(raw, (v.y - 1.3) * 1000);
    v.z += front / 1000;
    v.x -= (Math.sign(v.x) * inward) / 1000;
    v.applyMatrix4(back).toArray(moved, i * 3);
  }
  mesh.geometry.setAttribute("position", new BufferAttribute(moved, 3));
}
const round = /^(kidney[.][lr]|suprarenal gland[.][lr]|(left|right) renal (artery|vein)|(anterior|posterior) branch of renal artery[.][lr]|renal pelvis[.][lr]|ureter[.][lr]|abdominal aorta|inferior vena cava [(]abdominal part[)])$/i;
/** Completa os vasos do rim e separa a pelve renal do ureter. */
export function joinKidneys(root: Object3D) {
  root.updateMatrixWorld(true);
  const found: Mesh[] = [];
  root.traverse((object) => { const raw = String(object.userData.anatomyName); if (object instanceof Mesh && (veins[raw] || pelves[raw])) found.push(object); });
  for (const mesh of found) {
    const raw = String(mesh.userData.anatomyName), pelvis = pelves[raw];
    if (!pelvis) {
      if (raw.startsWith("Right")) lift(mesh);
      grow(mesh, tubes(veins[raw], 14));
      continue;
    }
    const whole = mesh.geometry, [below, above] = slice(mesh, pelvis), funnel = mesh.clone();
    mesh.geometry = below;
    funnel.geometry = above;
    funnel.userData = { ...mesh.userData, anatomyName: pelvisNames[raw] };
    funnel.name = pelvisNames[raw].replace(/ /g, "_");
    grow(funnel, tubes(pelvis.tube, 24));
    cross(mesh, raw);
    mesh.parent!.add(funnel);
    whole.dispose();
  }
  // De perto apareciam as quinas dos triângulos: rins, glândulas, vasos e ureteres ficam redondos.
  root.traverse((object) => {
    if (!(object instanceof Mesh) || !round.test(String(object.userData.anatomyName))) return;
    const old = object.geometry;
    for (const key of Object.keys(old.attributes)) if (key !== "position" && key !== "normal") old.deleteAttribute(key);
    weldFacets(old, true);
    object.geometry = soften(old, old.index!.count / 3 < 1000 ? 2 : 1);
    old.dispose();
  });
}
