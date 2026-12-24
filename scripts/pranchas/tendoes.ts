/**
 * Onde cada músculo do boneco é tendão. O modelo em alta definição tem uma cor só por peça; o pacote antigo do mesmo
 * Z-Anatomy guarda a parte de tendão separada. Aqui cada vértice novo procura os vizinhos no modelo antigo.
 */
import { Mesh, Vector3, type Material } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import type { Piece } from "./desenhar";

const loader = new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath("/medicine/models/draco/").setWorkerLimit(4));
type Cloud = { at: number[]; tendon: number[]; any: boolean };

async function oldMuscles() {
  const { scene } = await loader.loadAsync("/medicine/models/vayu-zanatomy-muscular-v1.glb"), clouds = new Map<string, Cloud>();
  scene.updateMatrixWorld(true);
  const a = new Vector3(), b = new Vector3(), c = new Vector3();
  scene.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    const name = String(o.userData.structureId ?? o.parent?.userData.structureId ?? ""), tendon = (o.material as Material).name === "Tendon" ? 1 : 0;
    if (!name) return;
    const cloud = clouds.get(name) ?? { at: [], tendon: [], any: false }, pos = o.geometry.attributes.position, ix = o.geometry.index!;
    clouds.set(name, cloud);
    cloud.any ||= !!tendon;
    const put = (p: Vector3) => { cloud.at.push(p.x, p.y, p.z); cloud.tendon.push(tendon); };
    for (let i = 0; i < ix.count; i += 3) {
      a.fromBufferAttribute(pos, ix.getX(i)).applyMatrix4(o.matrixWorld);
      b.fromBufferAttribute(pos, ix.getX(i + 1)).applyMatrix4(o.matrixWorld);
      c.fromBufferAttribute(pos, ix.getX(i + 2)).applyMatrix4(o.matrixWorld);
      // Triângulos grandes viram vários pontos, para não haver buracos.
      const long = Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)), n = Math.min(12, Math.max(1, Math.ceil(long / 0.0035)));
      for (let u = 0; u < n; u++) for (let v = 0; v < n - u; v++) {
        const p = (u + 1 / 3) / n, q = (v + 1 / 3) / n;
        put(new Vector3().addScaledVector(a, 1 - p - q).addScaledVector(b, p).addScaledVector(c, q));
      }
    }
  });
  return clouds;
}

/** Para cada músculo com tendão no pacote antigo: 0 (carne) a 1 (tendão) por vértice da peça nova. */
export async function tendonMasks(pieces: Piece[], soft = 0.0045) {
  const clouds = await oldMuscles(), out = new Map<Piece, Float32Array>(), missing: string[] = [], v = new Vector3();
  for (const piece of pieces) {
    if (piece.layer !== "muscular") continue;
    const cloud = clouds.get(piece.raw);
    if (!cloud) { missing.push(piece.raw); continue; }
    if (!cloud.any) continue;
    const size = soft, grid = new Map<string, number[]>(), n = cloud.tendon.length, key = (x: number, y: number, z: number) => `${x},${y},${z}`;
    for (let i = 0; i < n; i++) {
      const k = key(Math.floor(cloud.at[i * 3] / size), Math.floor(cloud.at[i * 3 + 1] / size), Math.floor(cloud.at[i * 3 + 2] / size));
      (grid.get(k) ?? grid.set(k, []).get(k)!).push(i);
    }
    const pos = piece.mesh.geometry.attributes.position, mask = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(piece.mesh.matrixWorld);
      const cx = Math.floor(v.x / size), cy = Math.floor(v.y / size), cz = Math.floor(v.z / size);
      let sum = 0, all = 0, near = 1e9, last = 0;
      for (let reach = 1; reach < 5 && !all; reach++)
        for (let x = -reach; x <= reach; x++) for (let y = -reach; y <= reach; y++) for (let z = -reach; z <= reach; z++)
          for (const j of grid.get(key(cx + x, cy + y, cz + z)) ?? []) {
            const d = (cloud.at[j * 3] - v.x) ** 2 + (cloud.at[j * 3 + 1] - v.y) ** 2 + (cloud.at[j * 3 + 2] - v.z) ** 2;
            if (d < near) { near = d; last = cloud.tendon[j]; }
            const w = Math.max(0, 1 - d / (reach * size) ** 2) ** 2;
            sum += w * cloud.tendon[j]; all += w;
          }
      mask[i] = all ? sum / all : last;
    }
    out.set(piece, mask);
  }
  return { masks: out, missing };
}
