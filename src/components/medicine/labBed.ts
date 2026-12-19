import { regionalName } from "./labRegions";
import { refineHead } from "./labRefine";
import {
  BufferGeometry,
  Float32BufferAttribute,
  FrontSide,
  PlaneGeometry,
  DoubleSide,
  SphereGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  Box3,
  Vector3,
  BufferAttribute,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { biologicalMaterial, cuttingSurface, type Finish } from "./labTissue";
import type { LabGroup, LabPart } from "./labModels";

// Schematic anterior training sheets. Keep the source triangle adjacency so
// cuts and forceps affect independent meshes and the same face can be revisited.
export function trunkPlane(surface: BufferGeometry, depth: number) {
  const p = surface.attributes.position,
    index = surface.index;
  const out = new BufferGeometry(),
    vertices: number[] = [],
    faces: number[] = [];
  const remap = new Map<number, number>();
  function vertex(i: number) {
    const known = remap.get(i);
    if (known !== undefined) return known;
    const id = vertices.length / 3;
    vertices.push(p.getX(i), p.getY(i), p.getZ(i) - depth);
    remap.set(i, id);
    return id;
  }
  const inside = (i: number) =>
    p.getY(i) > 0.28 && p.getY(i) < 2.32 && Math.abs(p.getX(i)) < 0.62 && p.getZ(i) > 0.26;
  for (let k = 0; k < (index?.count ?? p.count); k += 3) {
    const a = index ? index.getX(k) : k,
      b = index ? index.getX(k + 1) : k + 1,
      c = index ? index.getX(k + 2) : k + 2;
    if (!inside(a) || !inside(b) || !inside(c)) continue;
    if (
      (p.getX(b) - p.getX(a)) * (p.getY(c) - p.getY(a)) <=
      (p.getX(c) - p.getX(a)) * (p.getY(b) - p.getY(a))
    )
      continue;
    faces.push(vertex(a), vertex(b), vertex(c));
  }
  out.setIndex(faces);
  out.setAttribute("position", new Float32BufferAttribute(vertices, 3));
  out.computeVertexNormals();
  return out;
}

function trolley() {
  const bed = new Group();
  const box = (
    w: number,
    h: number,
    d: number,
    r: number,
    x: number,
    y: number,
    z: number,
    color: string,
    metal = 0,
  ) => {
    const item = new Mesh(
      new RoundedBoxGeometry(w, h, d, 3, r),
      new MeshStandardMaterial({ color, metalness: metal, roughness: 0.54 }),
    );
    item.position.set(x, y, z);
    bed.add(item);
  };
  box(3.14, 7.64, 0.19, 0.08, 0, 0, -0.45, "#718990", 0.38);
  box(3.03, 7.5, 0.32, 0.14, 0, 0, -0.24, "#356267");
  box(2.88, 7.35, 0.12, 0.055, 0, 0, -0.11, "#79a6a4");
  box(1.61, 1.07, 0.14, 0.06, 0, 2.93, -0.07, "#c1dad7");
  box(1.57, 1.15, 0.73, 0.1, 0, 0, -0.88, "#d6e4e7");
  box(1.98, 4.84, 0.23, 0.09, 0, 0, -1.34, "#72858e", 0.32);
  for (const x of [-1.57, 1.57]) {
    for (const y of [-1.78, 1.64]) {
      box(0.08, 2.69, 0.09, 0.036, x, y, 0.16, "#d4e6e9", 0.45);
      for (const dy of [-1.28, 0, 1.28]) box(0.065, 0.066, 0.57, 0.02, x, y + dy, -0.13, "#a9c1cb", 0.35);
      box(0.11, 1.56, 0.12, 0.046, x, y, 0.17, "#274950");
    }
  }
  const fabric = new PlaneGeometry(2.91, 1.39, 70, 34);
  const vertices = fabric.attributes.position;
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i),
      y = vertices.getY(i);
    const over = Math.min(1, Math.max(0, (Math.abs(x) - 0.62) / 0.72));
    const z =
      0.766 -
      0.74 * over * over * (3 - 2 * over) +
      0.022 * Math.sin(22 * x + 4 * y) +
      0.016 * Math.sin(13 * x - 7 * y);
    vertices.setXYZ(i, x, y - 0.26 + 0.027 * Math.cos(6 * x), z);
  }
  fabric.computeVertexNormals();
  const drape = new Mesh(
    fabric,
    new MeshStandardMaterial({ color: "#297071", roughness: 0.88, side: DoubleSide }),
  );
  drape.name = "drape";
  bed.add(drape);
  const cap = new Mesh(
    new SphereGeometry(1, 48, 24, 0, Math.PI * 2, 0, 1.35),
    new MeshStandardMaterial({ color: "#437f82", roughness: 0.85, side: DoubleSide }),
  );
  cap.scale.set(0.357, 0.415, 0.44);
  cap.position.set(0, 3.003, 0.155);
  cap.rotation.x = -0.37;
  cap.name = "cap";
  bed.add(cap);
  return bed;
}
const labels: Record<string, [string, string, Finish]> = {
  skin: ["Superfície corporal", "#be8569", "skin"],
  brain: ["Encéfalo", "#cf8d7f", "brain"],
  heart: ["Coração", "#aa3c46", "muscle"],
  lungs: ["Pulmão", "#cf7a76", "lung"],
  liver: ["Fígado", "#813237", "viscera"],
  stomach: ["Estômago", "#d79475", "viscera"],
  intestines: ["Intestino", "#d59787", "viscera"],
  kidneys: ["Rim", "#9b423e", "kidney"],
};
function widthAt(y: number, female: boolean) {
  return female ? 1 - 0.115 * Math.exp(-(((y - 1.9) / 0.77) ** 2)) + 0.065 * Math.exp(-((y / 0.55) ** 2)) : 1;
}
export async function bedside(female: boolean, signal: AbortSignal): Promise<LabGroup> {
  const draco = new DRACOLoader().setDecoderPath("/medicine/models/draco/");
  const loader = new GLTFLoader().setDRACOLoader(draco);
  const root = new Group(),
    items: LabPart[] = [];
  try {
    for (const file of ["skin", "thorax", "organs"]) {
      const res = await fetch(
        file === "thorax"
          ? "/medicine/models/zanatomy-thorax-v1.glb"
          : "/medicine/models/bodyparts3d-" + file + "-v1.glb",
        { signal },
      );
      if (!res.ok) throw Error("Modelo corporal indisponível");
      const glb = await loader.parseAsync(await res.arrayBuffer(), "");
      glb.scene.updateMatrixWorld(true);
      glb.scene.traverse((obj) => {
        if (!(obj instanceof Mesh)) return;
        if (file === "thorax") {
          const source = obj.userData.anatomyName;
          const name = regionalName("chest", source, obj.userData.anatomyType);
          if (!name) throw Error("Estrutura torácica sem identificação");
          const geometry = obj.geometry.applyMatrix4(obj.matrixWorld);
          obj.material.dispose();
          const p = geometry.attributes.position;
          // Register the segmented atlas to the training torso in bed coordinates.
          for (let i = 0; i < p.count; i++) {
            const y = (p.getY(i) - 1.056) * 3.04 + 1.07;
            const x = p.getX(i) * 3.74 * widthAt(y - 0.176, female);
            const z = p.getZ(i) * 2.78 + 0.278;
            p.setXYZ(i, x, y, z);
          }
          geometry.computeVertexNormals();
          geometry.computeBoundingBox();
          geometry.computeBoundingSphere();
          const color = source.includes("cartilage") ? "#cec0a0" : "#efdfbf";
          const mesh = new Mesh(geometry, biologicalMaterial(color, "bone", 2));
          const bounds = new Box3().setFromObject(mesh);
          const id = items.length;
          mesh.userData.partId = id;
          mesh.userData.bone = true;
          root.add(mesh);
          items.push({
            id,
            name,
            raw: "thorax/" + source,
            color,
            mesh,
            center: bounds.getCenter(new Vector3()),
            size: bounds.getSize(new Vector3()).length(),
            step: 0,
          });
          return;
        }
        const raw = obj.name.split("__")[0],
          [name, color, finish] = labels[raw];
        const geometry = obj.geometry.applyMatrix4(obj.matrixWorld);
        obj.material.dispose();
        const pos = geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const y = pos.getY(i);
          const chest = raw === "lungs" || raw === "heart";
          const shape = widthAt(y, female);
          pos.setXYZ(
            i,
            pos.getX(i) * shape * (chest ? 0.83 : raw === "liver" ? 0.84 : 1),
            y + 0.176,
            (pos.getZ(i) - 0.11) * (chest ? 0.685 : raw === "liver" ? 0.65 : 1),
          );
        }
        if (raw === "skin") refineHead(geometry);
        geometry.computeVertexNormals();
        geometry.computeBoundingBox();
        geometry.computeBoundingSphere();
        const windows = cuttingSurface();
        const material = biologicalMaterial(raw === "skin" && female ? "#d9a088" : color, finish, 1, windows);
        if (raw === "skin") {
          material.side = FrontSide;
          const compile = material.onBeforeCompile;
          material.customProgramCacheKey = () => "flora-bed-suit-v1" + female;
          material.onBeforeCompile = (shader, renderer) => {
            compile.call(material, shader, renderer);
            shader.fragmentShader = shader.fragmentShader.replace(
              "#include <roughnessmap_fragment>",
              `
 float cover=1.-smoothstep(.0,.012,max(abs(samplePoint.y+.205)-.626, abs(samplePoint.x)-.78));
 ${female ? "cover=max(cover,1.-smoothstep(.0,.014,max(abs(samplePoint.y-1.76)-.329,abs(samplePoint.x)-.638)));" : ""}
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.032,.115,.124)*(1.+.14*sin(samplePoint.x*75.+samplePoint.y*3.)),cover);
 #include <roughnessmap_fragment>`,
            );
          };
        }
        const mesh = new Mesh(geometry, material),
          id = items.length;
        const bounds = new Box3().setFromObject(mesh),
          center = bounds.getCenter(new Vector3());
        const side = ["lungs", "kidneys"].includes(raw) ? (center.x > 0 ? " esquerdo" : " direito") : "";
        const n = items.filter((p) => p.name.startsWith(name + side)).length;
        mesh.userData.partId = id;
        if (raw === "skin") mesh.userData.thickness = 0.038;
        root.add(mesh);
        items.push({
          id,
          name: name + side + (n ? " · " + (n + 1) : ""),
          raw: obj.name,
          color,
          center,
          windows,
          mesh,
          step: 0,
          size: bounds.getSize(new Vector3()).length(),
        });
        if (raw === "skin") {
          for (const [title, depth, tint, texture] of [
            ["Subcutâneo · esquema", 0.039, "#c58b45", "viscera"],
            ["Plano muscular · esquema", 0.081, "#8f3937", "muscle"],
          ] as const) {
            const g = trunkPlane(geometry, depth);
            const aperture = cuttingSurface();
            const plane = new Mesh(g, biologicalMaterial(tint, texture, 1.65, aperture));
            const box = new Box3().setFromObject(plane);
            const k = items.length;
            plane.userData.partId = k;
            plane.userData.thickness = k === 1 ? 0.041 : 0.054;
            root.add(plane);
            items.push({
              id: k,
              mesh: plane,
              name: title,
              raw: title,
              color: tint,
              center: box.getCenter(new Vector3()),
              size: box.getSize(new Vector3()).length(),
              step: 0,
              windows: aperture,
            });
          }
        }
      });
    }
    const bed = trolley();
    root.add(bed);
    return { root, items, bed, bounds: new Box3().setFromObject(root) };
  } catch (error) {
    for (const { mesh } of items) {
      mesh.geometry.dispose();
      (mesh.material as MeshStandardMaterial).dispose();
    }
    throw error;
  } finally {
    draco.dispose();
  }
}
export function prepareBedMotion(part: LabPart) {
  const g = part.mesh.geometry,
    pos = g.attributes.position;
  const shift = new BufferAttribute(new Float32Array(pos.count * 3), 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i);
    const strength =
      Math.exp(-(((y - 1.77) / 0.59) ** 2 + (x / 0.74) ** 4)) * Math.min(1, Math.max(0, z * 2));
    shift.setXYZ(i, x * 0.052 * strength, -0.016 * strength, 0.062 * strength);
  }
  g.morphTargetsRelative = true;
  g.morphAttributes.position = [shift];
  g.computeBoundingBox();
  g.computeBoundingSphere();
  part.mesh.updateMorphTargets();
}
