import { eyeModel } from "./eyeModel";
import { cardiacPart } from "./cardiacVessels";
import { repairAnatomyName } from "./anatomyNameRepair";
import {microModel, erythrocyte} from "./microModels";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { regionalName } from "./labRegions";
import { bedside } from "./labBed";
import {
  Box3,
  BufferAttribute,
  type BufferGeometry,
  CapsuleGeometry,
  CatmullRomCurve3,
  Color,
  Quaternion,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  Plane,
  SphereGeometry,
  TubeGeometry,
  Vector3,
} from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { heartAnatomyForMeshName } from "@/lib/anatomy3DAssetRegistry";
import { biologicalMaterial, cuttingSurface, type Finish } from "./labTissue";
import { interiorHeart, type Interior } from "./heartInterior";
import { cuts, edge, finishHeart } from "./heartFinish";
import {
  parseAtoms,
  groupAtoms,
  specimens,
  isRegion,
  isMolecule,
  isBacterium,isMicro,
  type Specimen,
  type PartInfo,
  type Atom,
} from "./labData";

export type LabPart = PartInfo & {
  mesh: Mesh;
  center: Vector3;
  size: number;
  step: number;
  windows?: ReturnType<typeof cuttingSurface>;
  atoms?: Atom[];
};
type Translate = (raw: string, layer: "organs", index: number) => string;
export type LabGroup = { root: Group; items: LabPart[]; bounds: Box3; cardiacFrame?: Matrix4; interior?: Interior };
function makeGroup() {
  const root = new Group(),
    items: LabPart[] = [];
  function add(mesh: Mesh, name: string, raw: string, color: string, step = 0, atoms?: Atom[]) {
    root.add(mesh);
    const id = items.length;
    mesh.userData.partId = id;
    const box = new Box3().setFromObject(mesh);
    const item: LabPart = {
      mesh,
      name,
      raw,
      color,
      id,
      step,
      center: box.getCenter(new Vector3()),
      size: box.getSize(new Vector3()).length(),
      atoms,
    };
    items.push(item);
    return item;
  }
  function finish(): LabGroup {
    if (!items.length) throw new Error("Modelo sem estruturas");
    return { root, items, bounds: new Box3().setFromObject(root) };
  }
  return { add, finish };
}

function organAppearance(s: Specimen, name: string, i: number): [string, Finish] {
  if (s === "heart") {
    if (/valve/.test(name)) return ["#e3b9a1", "valve"];
    if (/papillary/.test(name)) return ["#a24943", "muscle"];
    if (/septum/.test(name)) return ["#ae5647", "muscle"];
    return [/left/.test(name) ? "#983b34" : "#82303a", "muscle"];
  }
  if (s === "brain")
    return [
      /ventricle|canal|aqueduct/.test(name)
        ? "#76a6b4"
        : /white_matter|corpus_callosum/.test(name)
          ? "#e8d3b6"
          : ["#c68a7c", "#d89988", "#d69990", "#cb887f"][i % 4],
      "brain",
    ];
  if (s === "lung")
    return [
      /bronchus|cartilage/.test(name)
        ? "#e6be9d"
        : /hilum/.test(name)
          ? "#95534e"
          : ["#b96768", "#bc756b", "#b86760"][i % 3],
      "lung",
    ];
  if (s === "liver")
    return [
      /ligament/.test(name)
        ? "#c49575"
        : /capsule/.test(name)
          ? "#894034"
          : ["#732932", "#843431", "#7e3030"][i % 3],
      "viscera",
    ];
  return [
    /pyramid/.test(name)
      ? "#9f5353"
      : /column|hilum/.test(name)
        ? "#d6997b"
        : /cortex/.test(name)
          ? "#ab5645"
          : "#833735",
    "kidney",
  ];
}

async function organ(s: Specimen, translate: Translate, signal: AbortSignal, vascularHeart: boolean) {
  const response = await fetch(
    vascularHeart ? "/medicine/models/zanatomy-heart-vessels-v1.glb" : isRegion(s)
      ? "/medicine/models/zanatomy-" + specimens[s][1] + "-hd-v2.glb"
      : "/medicine/models/nih-hra-" + specimens[s][1] + "-v1.glb",
    { signal },
  );
  if (!response.ok) throw new Error("GLB indisponível");
  const draco = new DRACOLoader().setDecoderPath("/medicine/models/draco/");
  const { scene } = await new GLTFLoader()
    .setDRACOLoader(draco)
    .parseAsync(await response.arrayBuffer(), "")
    .finally(() => draco.dispose());
  if (isRegion(s)) {
    const omit: Mesh[] = [];
    scene.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      const name = regionalName(s, o.userData.anatomyName ?? "", o.userData.anatomyType);
      if (!name) {
        omit.push(o);
        return;
      }
      o.name = o.userData.anatomyName;
      o.userData.regionTitle = name;
    });
    for (const o of omit) {
      o.removeFromParent();
      o.geometry.dispose();
      for (const mat of [o.material].flat()) mat.dispose();
    }
  }
  scene.updateMatrixWorld(true);
  if (vascularHeart) {
    // Mesmo acabamento do coração por fora: sem quinas e com espessura nas pontas.
    finishHeart(scene);
    scene.traverse((obj) => {
      if (!(obj instanceof Mesh)) return;
      const raw = String(obj.userData.anatomyName);
      if (raw === "Inferior vena cava (thoracic part)") { edge(obj, cavaCut); trimPipe(obj.geometry, obj.matrixWorld, cavaCut); }
      for (const [part, plane] of cuts) if (part.test(raw)) trimPipe(obj.geometry, obj.matrixWorld, plane);
    });
  }
  const bounds = new Box3().setFromObject(scene);
  const scale = 2 / Math.max(...bounds.getSize(new Vector3()).toArray());
  const norm = new Matrix4()
    .makeScale(scale, scale, scale)
    .multiply(new Matrix4().makeTranslation(...bounds.getCenter(new Vector3()).negate().toArray()));
  const model = makeGroup();
  let idx = 0;
  scene.traverse((obj) => {
    if (!(obj instanceof Mesh)) return;
    const placement = norm.clone().multiply(obj.matrixWorld);
    const geometry = obj.geometry.clone().applyMatrix4(placement);
    // As peças do lado esquerdo vêm espelhadas (escala -1). Sem inverter a ordem dos vértices, a face
    // externa vira "de trás" e aquela metade do rosto fica mais escura.
    if (placement.determinant() < 0) flipWinding(geometry);
    obj.geometry.dispose();
    obj.material.dispose();
    if (vascularHeart) obj.name = repairAnatomyName(obj.userData.anatomyName);
    const cardiac = vascularHeart ? cardiacPart(obj.name) : undefined;
    const [color, finish]: [string, Finish] = cardiac ? [cardiac.color, cardiac.finish] : isRegion(s)
      ? s === "face"
        ? [
            // Um único tom de pele; só lábios, sobrancelhas e cílios têm cor própria.
            /lip|mouth|oral/i.test(obj.name)
              ? "#bd8073"
              : /hairs of eyebrow|eyelash/i.test(obj.name)
                ? "#3e2b21"
                : "#cf9a7f",
            "skin",
          ]
        : [
            /cartilage/i.test(obj.name) ? "#8cbab5" : ["#e3ccae", "#e7d7b9", "#dcc7aa", "#ecdabc"][idx % 4],
            "bone",
          ]
      : organAppearance(s, obj.name, idx);
    const title =
      cardiac?.name ??
      obj.userData.regionTitle ??
      heartAnatomyForMeshName(obj.name)?.name ??
      translate(obj.name, "organs", idx);
    const windows = isRegion(s) ? undefined : cuttingSurface();
    const material = biologicalMaterial(color, finish, 1, windows);
    model.add(new Mesh(geometry, material), title, obj.name, color).windows = windows;
    idx++;
  });
  if (s === "face") addEyes(model, norm);
  const result = model.finish();
  if (vascularHeart) result.cardiacFrame = norm;
  return result;
}

/** Só na peça de estudo, secciona a cava abaixo do átrio para enquadrar o miocárdio. */
const cavaCut = new Plane(new Vector3(0, 1, 0), -1.222);
/** Tira o que passa do plano. Interpola as bordas, sem comprimir ou deslocar o vaso; a folga de um centésimo de milímetro poupa o lábio do corte. */
function trimPipe(geometry: BufferGeometry, world: Matrix4, plane: Plane) {
  const { position, normal } = geometry.attributes;
  const index = geometry.index;
  const points: number[] = [], normals: number[] = [];
  const vertices = Array.from({ length: position.count }, (_, i) => {
    const p = new Vector3().fromBufferAttribute(position, i);
    const n = new Vector3().fromBufferAttribute(normal, i);
    return { p, n, d: plane.distanceToPoint(p.clone().applyMatrix4(world)) + 1e-5 };
  });
  for (let i = 0; i < (index?.count ?? position.count); i += 3) {
    const face = [i, i + 1, i + 2].map(k => vertices[index?.getX(k) ?? k]);
    const clipped: { p: Vector3; n: Vector3 }[] = [];
    face.forEach((a, j) => {
      const b = face[(j + 1) % 3];
      if (a.d >= 0) clipped.push(a);
      if ((a.d < 0) !== (b.d < 0)) {
        const t = a.d / (a.d - b.d);
        clipped.push({ p: a.p.clone().lerp(b.p, t), n: a.n.clone().lerp(b.n, t).normalize() });
      }
    });
    for (let j = 2; j < clipped.length; j++) {
      for (const { p, n } of [clipped[0], clipped[j - 1], clipped[j]]) {
        points.push(p.x, p.y, p.z);
        normals.push(n.x, n.y, n.z);
      }
    }
  }
  geometry.setIndex(null);
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(points), 3));
  geometry.setAttribute("normal", new BufferAttribute(new Float32Array(normals), 3));
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
}

function flipWinding(geometry: BufferGeometry) {
  const index = geometry.index;
  if (index) {
    for (let i = 0; i < index.count; i += 3) {
      const b = index.getX(i + 1);
      index.setX(i + 1, index.getX(i + 2));
      index.setX(i + 2, b);
    }
    index.needsUpdate = true;
    return;
  }
  for (const attribute of Object.values(geometry.attributes)) {
    for (let i = 0; i < attribute.count; i += 3)
      for (let k = 0; k < attribute.itemSize; k++) {
        const b = attribute.getComponent(i + 1, k);
        attribute.setComponent(i + 1, k, attribute.getComponent(i + 2, k));
        attribute.setComponent(i + 2, k, b);
      }
    attribute.needsUpdate = true;
  }
}

/**
 * O modelo de superfície do Z-Anatomy deixa as órbitas vazias. Os olhos entram na mesma posição e no
 * mesmo tamanho da esclera, da íris e da córnea do próprio Z-Anatomy (arquivo do sistema nervoso):
 * bulbo de ~26 mm, íris de ~12 mm, pupila de ~3,4 mm e córnea com raio de curvatura de 7,8 mm.
 */
function addEyes(model: ReturnType<typeof makeGroup>, norm: Matrix4) {
  const radius = 0.0131;
  const sclera = new Color("#ece4da"), limbus = new Color("#3a2a22"), irisIn = new Color("#7a5235"), irisOut = new Color("#4d3021"), pupil = new Color("#0b0908");
  for (const [x, side, code] of [[-0.03055, "direito", "r"], [0.03055, "esquerdo", "l"]] as const) {
    const ball = new SphereGeometry(radius, 72, 54).rotateX(Math.PI / 2);
    const pos = ball.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const tint = new Color();
    for (let i = 0; i < pos.count; i++) {
      const angle = (Math.acos(Math.min(1, Math.max(-1, pos.getZ(i) / radius))) * 180) / Math.PI;
      if (angle < 7.5) tint.copy(pupil);
      else if (angle < 27.5) tint.copy(irisIn).lerp(irisOut, (angle - 7.5) / 20);
      else if (angle < 29.5) tint.copy(limbus);
      else tint.copy(sclera);
      tint.toArray(colors, i * 3);
    }
    ball.setAttribute("color", new BufferAttribute(colors, 3));
    ball.translate(x, 1.5907, 0.0641).applyMatrix4(norm);
    model.add(new Mesh(ball, new MeshStandardMaterial({ vertexColors: true, roughness: 0.32 })), "Bulbo do olho " + side, "Eyeball." + code, "#ece4da");
    const cornea = new SphereGeometry(0.0078, 48, 18, 0, Math.PI * 2, 0, Math.asin(0.0064 / 0.0078)).rotateX(Math.PI / 2);
    cornea.translate(x, 1.5907, 0.0641 + 0.0141 - 0.0078).applyMatrix4(norm);
    const clear = new Mesh(cornea, new MeshStandardMaterial({ color: "#ffffff", roughness: 0.04, transparent: true, opacity: 0.18, depthWrite: false }));
    clear.userData.glass = 0.18;
    model.add(clear, "Córnea " + (side === "direito" ? "direita" : "esquerda"), "Cornea." + code, "#ffffff");
  }
}

function bacteria(round: boolean) {
  const model = makeGroup();
  const tube = (points: Vector3[], radius: number, closed = false) =>
    new TubeGeometry(new CatmullRomCurve3(points, closed), points.length * 2, radius, 12, closed);
  const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
  const half = round ? 0 : 0.47,
    radius = round ? 0.89 : 0.48;
  let seed = 431;
  function rand() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const shell = (r: number, name: string, color: string, step: number) => {
    const geom = round
      ? new SphereGeometry(r, 96, 64)
      : new CapsuleGeometry(r, half * 2, 32, 72).rotateZ(Math.PI / 2);
    model.add(new Mesh(geom, biologicalMaterial(color, "cell")), name, name==="Membrana externa"?"Barreira adicional deste bacilo Gram-negativo. Contém lipopolissacarídeos na face externa.":name.includes("Parede")?"A malha de peptidoglicano sustenta a forma e resiste à pressão osmótica.":"Bicamada que regula trocas e abriga proteínas envolvidas no metabolismo energético.", color, step);
  };
  if (!round) shell(radius, "Membrana externa", "#368f92", -0.28);
  shell(radius - (round ? 0 : 0.037), "Parede de peptidoglicano", round ? "#8960ac" : "#dd9963", -0.16);
  const inner = radius - (round ? 0.13 : 0.085);
  shell(inner, "Membrana plasmática", "#62cdb4", 0);
  const points = Array.from({ length: 860 }, (_, i) => {
    const t = (i / 860) * 2 * Math.PI;
    const r = inner * (0.39 + 0.19 * Math.sin(23 * t) + 0.085 * Math.cos(57 * t));
    return v(
      (half + inner * 0.59) * Math.cos(t) + 0.055 * Math.sin(47 * t),
      r * Math.sin(9 * t),
      r * Math.cos(9 * t),
    );
  });
  model.add(
    new Mesh(tube(points, 0.012, true), biologicalMaterial("#97a6ff", "cell")),
    "Nucleoide · DNA",
    "Região que concentra o DNA cromossômico, sem envoltório nuclear.",
    "#97a6ff",
    0.23,
  );
  const particles = new InstancedMesh(
    new SphereGeometry(1, 20, 14),
    new MeshStandardMaterial({ color: "#ffcf7b", roughness: 0.45 }),
    340,
  );
  const marker = new Object3D();
  for (let i = 0; i < particles.count; i++) {
    let x, y, z;
    do {
      x = (rand() * 2 - 1) * (inner + half);
      y = (rand() * 2 - 1) * inner;
      z = (rand() * 2 - 1) * inner;
    } while (Math.hypot(Math.max(Math.abs(x) - half, 0), y, z) > inner - 0.036);
    marker.position.set(x, y, z);
    marker.scale.set(0.022, 0.019, 0.017).multiplyScalar(0.7 + rand() * 0.6);
    marker.rotation.set(rand() * 6, rand() * 6, rand() * 6);
    marker.updateMatrix();
    particles.setMatrixAt(i, marker.matrix);
  }
  model.add(particles, "Ribossomos", "Ribossomos bacterianos 70S. As subunidades 30S e 50S traduzem o RNA mensageiro.", "#ffcf7b", 0.18);
  if (!round) {
    const hairs = Array.from({ length: 170 }, () => {
      const a = rand() * Math.PI * 2;
      const pos = v(rand() * 0.9 - 0.45, Math.sin(a) * radius, Math.cos(a) * radius);
      const normal = v(0, pos.y, pos.z).normalize();
      const tip = pos.clone().addScaledVector(normal, 0.045 + rand() * 0.06);
      tip.x += rand() * 0.08 - 0.04;
      return tube(
        [
          pos,
          pos
            .clone()
            .lerp(tip, 0.5)
            .add(v(0.008, 0, 0)),
          tip,
        ],
        0.0032,
      );
    });
    model.add(
      new Mesh(mergeGeometries(hairs), biologicalMaterial("#7ec9c1", "cell")),
      "Fímbrias",
      "Projeções curtas que podem mediar adesão a superfícies.",
      "#7ec9c1",
      -0.29,
    );
    const tail = Array.from({ length: 160 }, (_, i) =>
      v(
        -radius - half + 0.14 - i * 0.004,
        0.085 * Math.sin(i * 0.105),
        0.08 * (1 - Math.cos(i * 0.105)) - 0.2,
      ),
    );
    model.add(
      new Mesh(tube(tail, 0.012), biologicalMaterial("#68b6b1", "cell")),
      "Flagelo",
      "Estrutura de motilidade. A rotação do filamento ajuda a deslocar a bactéria.",
      "#68b6b1",
      0.2,
    );
  }
  return model.finish();
}

const elementColor: Record<string, string> = {
  O: "#f15348",
  N: "#588ff9",
  P: "#ffac3c",
  S: "#ffdf32",
  FE: "#ff7739",
};
const radii: Record<string, number> = { C: 1.7, N: 1.55, O: 1.52, S: 1.8, P: 1.8, FE: 1.8 };
const atomPoint = (a: Atom) => new Vector3(a.x, a.y, a.z);
export function atomScale(model: LabGroup, filled: boolean) {
  for (const part of model.items) {
    if (!part.atoms || !(part.mesh instanceof InstancedMesh)) continue;
    const mat = new Matrix4();
    const mesh = part.mesh;
    part.atoms.forEach((atom, i) => {
      mesh.getMatrixAt(i, mat);
      const position = new Vector3().setFromMatrixPosition(mat);
      mat.identity().setPosition(position);
      const r = (radii[atom.element] ?? 1.6) * (filled ? 1 : 0.42) * mesh.userData.unit;
      mat.scale(new Vector3(r, r, r));
      mesh.setMatrixAt(i, mat);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }
}
async function molecule(id: string, signal: AbortSignal) {
  const res = await fetch("/medicine/molecules/" + id + ".pdb", { signal });
  if (!res.ok) throw Error("PDB indisponível");
  const atoms = parseAtoms(await res.text());
  // Rotate the entire duplex rigidly so the terminal pairs align vertically.
  const orientation = new Quaternion();
  if (id === "1BNA") {
    const pairCenter = (n: number) =>
      new Box3()
        .setFromPoints(atoms.filter((a) => a.number === n || a.number === 25 - n).map(atomPoint))
        .getCenter(new Vector3());
    orientation.setFromUnitVectors(
      pairCenter(1).sub(pairCenter(12)).normalize(),
      new Vector3(0.32, 0.94, 0.12).normalize(),
    );
  }
  const rotated = (a: Atom) => atomPoint(a).applyQuaternion(orientation);
  const bounds = new Box3().setFromPoints(atoms.map(rotated));
  const center = bounds.getCenter(new Vector3());
  const unit = 1.92 / Math.max(...bounds.getSize(new Vector3()).toArray());
  const model = makeGroup();
  for (const [name, group] of groupAtoms(atoms)) {
    const color = name.startsWith("Heme")
      ? "#f1bb64"
      : ({ A: "#69c5b8", B: "#ed939c", C: "#90a7ef", D: "#dca4ec" } as Record<string, string>)[
          group[0].chain
        ];
    const mesh = new InstancedMesh(
      new SphereGeometry(1, 16, 12),
      new MeshStandardMaterial({ roughness: 0.36 }),
      group.length,
    );
    mesh.userData.unit = unit;
    group.forEach((a, i) => {
      const r = (radii[a.element] ?? 1.6) * unit;
      mesh.setMatrixAt(
        i,
        new Matrix4().makeScale(r, r, r).setPosition(rotated(a).sub(center).multiplyScalar(unit)),
      );
      mesh.setColorAt(i, new Color(elementColor[a.element] ?? color));
    });
    model.add(mesh, name, group.length + " átomos · " + id, color, 0, group);
  }
  return model.finish();
}

export function singleRedCell() {
  const model = makeGroup();
  const cell = new Mesh(erythrocyte(0, 0, 0, 0.47, -0.26), biologicalMaterial("#c1253a", "cell", 3));
  model.add(cell, "Hemácia", "O formato bicôncavo fica evidente ao girar a célula. Avance até a molécula para ver a hemoglobina.", "#c1253a");
  return model.finish();
}

export function loadLab(s: Specimen, translate: Translate, signal: AbortSignal, vascularHeart = s === "heart") {
  if (s === "male" || s === "female") return bedside(s === "female", signal);
  if (isBacterium(s)) return Promise.resolve(bacteria(s === "coccus"));
  if (isMicro(s)){const model=makeGroup();microModel(s,model.add);return Promise.resolve(model.finish())}
  if (s === "eye") {
    const model = makeGroup();
    eyeModel(model.add);
    return Promise.resolve(model.finish());
  }
  if (isMolecule(s)) return molecule(specimens[s][1], signal);
  if (s === "heart" && !vascularHeart) return interiorHeart(makeGroup(), signal);
  return organ(s, translate, signal, vascularHeart && s === "heart");
}
