import { bodyDepth } from "./labVolume";
import type { BodySystem } from "./labData";
import { ConvexGeometry } from "three/examples/jsm/geometries/ConvexGeometry.js";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { regionalName } from "./labRegions";
import { refineHead } from "./labRefine";
import {
  BufferGeometry,
  FrontSide,
  Group,
  Mesh,
  MeshStandardMaterial,
  Box3,
  Vector3,
  BufferAttribute,
} from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { biologicalMaterial, cuttingSurface, type Finish } from "./labTissue";
import type { LabGroup, LabPart } from "./labModels";

// Offset along the surface normal so the layer also wraps the back and limbs.
export function innerLayer(surface: BufferGeometry) {
  const g = surface.clone(),
    p = g.attributes.position,
    n = g.attributes.normal;
  const v = new Vector3(),
    axis = new Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    axis.fromBufferAttribute(n, i);
    v.addScaledVector(axis, -bodyDepth(v));
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return g;
}
const colors = {
  bone: ["#e8d6ad", "bone"],
  muscle: ["#a34242", "muscle"],
  artery: ["#da3d42", "vessel"],
  vein: ["#467fbd", "vessel"],
  nervous: ["#f5ce60", "bone"],
} as const;
// A fitted garment follows the outer contour without changing the cuttable mesh.
function trainingShorts(surface: BufferGeometry) {
  const pos = surface.attributes.position;
  const points: Vector3[] = [];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i);
    if (Math.abs(x) < 0.72 && y > -0.62 && y < 0.38) {
      points.push(new Vector3(x * 1.025, y, pos.getZ(i) * 1.035));
    }
  }
  const hull = new ConvexGeometry(points);
  hull.deleteAttribute("normal");
  const fabric = mergeVertices(hull);
  hull.dispose();
  fabric.computeVertexNormals();
  return new Mesh(fabric, new MeshStandardMaterial({ color: "#24484c", roughness: 0.96 }));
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
  let shorts: ReturnType<typeof trainingShorts> | undefined;
  try {
    for (const file of ["skin", "deep", "organs"]) {
      const res = await fetch(
        file === "deep"
          ? "/medicine/models/zanatomy-dissection-v1.glb"
          : "/medicine/models/bodyparts3d-" + file + "-v1.glb",
        { signal },
      );
      if (!res.ok) throw Error("Modelo corporal indisponível");
      const glb = await loader.parseAsync(await res.arrayBuffer(), "");
      glb.scene.updateMatrixWorld(true);
      glb.scene.traverse((obj) => {
        if (!(obj instanceof Mesh)) return;
        if (file === "deep") {
          const { type, title, region, names } = obj.userData as {
            type: keyof typeof colors;
            title: string;
            region: string;
            names: string[];
          };
          const system: BodySystem = type;
          const name = region === "thorax" ? (regionalName("chest", title, type) ?? title) : title;
          const geometry = obj.geometry.applyMatrix4(obj.matrixWorld);
          obj.material.dispose();
          const p = geometry.attributes.position;
          if (female)
            for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * widthAt(p.getY(i) - 0.176, true));
          geometry.computeVertexNormals();
          geometry.computeBoundingBox();
          geometry.computeBoundingSphere();
          const [color, texture] = colors[type];
          const windows = ["muscle", "artery", "vein"].includes(type) ? cuttingSurface() : undefined;
          const mesh = new Mesh(geometry, biologicalMaterial(color, texture, 2, windows));
          const bounds = geometry.boundingBox!,
            id = items.length;
          mesh.userData.bodyLayer = true;
          mesh.userData.partId = id;
          mesh.userData.bone = type === "bone";
          if (type === "muscle") mesh.userData.thickness = 0.024;
          mesh.userData.sources = names;
          root.add(mesh);
          items.push({
            id,
            name,
            system,
            raw: region + "/" + names.join(" "),
            color,
            mesh,
            windows,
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
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.018,.065,.077)*(1.+.05*sin(samplePoint.x*75.+samplePoint.y*3.)),cover);
 #include <roughnessmap_fragment>
 roughnessFactor=mix(roughnessFactor,1.,cover);`,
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
        mesh.userData.bodyLayer = true;
        if (raw === "skin") {
          mesh.userData.thickness = 0.038;
          shorts = trainingShorts(geometry);
          mesh.add(shorts);
        }
        root.add(mesh);
        items.push({
          id,
          name: name + side + (n ? " · " + (n + 1) : ""),
          system: raw === "skin" ? "skin" : "organ",
          raw: obj.name,
          color,
          center,
          windows,
          mesh,
          step: 0,
          size: bounds.getSize(new Vector3()).length(),
        });
        if (raw === "skin") {
          const title = "Subcutâneo · esquema corporal",
            tint = "#d29a52";
          const g = innerLayer(geometry),
            aperture = cuttingSurface();
          const plane = new Mesh(g, biologicalMaterial(tint, "viscera", 1.65, aperture));
          plane.userData.bodyLayer = true;
          plane.material.side = FrontSide;
          plane.userData.partId = 1;
          plane.userData.thickness = 0.032;
          root.add(plane);
          const box = g.boundingBox!;
          items.push({
            id: 1,
            system: "fat",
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
      });
    }
    return { root, items, shorts, bounds: new Box3().setFromObject(root) };
  } catch (error) {
    shorts?.geometry.dispose();
    shorts?.material.dispose();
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
