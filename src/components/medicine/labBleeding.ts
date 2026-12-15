import { biologicalMaterial } from "./labTissue";
import {
  BufferGeometry,
  Float32BufferAttribute,
  Color,
  Group,
  InstancedMesh,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  SphereGeometry,
  Vector3,
} from "three";
import type { LabPart } from "./labModels";
import { surfaceGraph } from "./labForceps";

type Edge = [number, number];
const smooth = MathUtils.smoothstep;
const up = new Vector3(0, 1, 0);
const red = new Color("#880817"),
  light = new Color("#aa111a"),
  deep = new Color("#59050e");

// Connect neighboring vertices on the downward side of a cut. Paths are
// stored as indices, never screen coordinates or detached particles.
export function pathsFor(mesh: Mesh, edges: Edge[]) {
  const g = mesh.geometry,
    attr = g.attributes.position;
  const p = new Vector3(),
    next = new Vector3(),
    center = new Vector3();
  const nodes = [...new Set(edges.flat())];
  if (!nodes.length) return [];
  for (const i of nodes) center.add(p.fromBufferAttribute(attr, i));
  center.divideScalar(nodes.length);
  let reach = 0;
  for (const i of nodes) reach = Math.max(reach, p.fromBufferAttribute(attr, i).distanceTo(center));
  const graph = surfaceGraph(g, center, reach + 0.48);
  const starts: Vector3[] = [];
  const paths: number[][] = [];
  for (const start of nodes.sort((a, b) => attr.getY(a) - attr.getY(b))) {
    p.fromBufferAttribute(attr, start);
    if (starts.some((q) => p.distanceTo(q) < 0.17)) continue;
    const indices = [start];
    const origin = p.clone();
    let length = 0;
    while (length < 0.18 + (0.18 * ((start * 13) % 29)) / 29 && indices.length < 40) {
      let best = -1,
        score = 0,
        dist = 0;
      for (const j of graph.get(indices[indices.length - 1]) ?? []) {
        next.fromBufferAttribute(attr, j);
        const d = next.distanceTo(p);
        const descent = (p.y - next.y) / Math.max(0.00001, d);
        if (descent > score && d < 0.108) {
          best = j;
          score = descent;
          dist = d;
        }
      }
      if (best === -1) break;
      indices.push(best);
      p.fromBufferAttribute(attr, best);
      length += dist;
    }
    if (length > 0.049) {
      starts.push(origin);
      paths.push(indices);
    }
    if (paths.length >= 5) break;
  }
  return paths;
}

function film(capacity: number) {
  const material = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.19, metalness: 0.045 });
  const drops = new InstancedMesh(new SphereGeometry(1, 12, 9), material, capacity);
  drops.frustumCulled = false;
  drops.count = 0;
  const bead = new Object3D(),
    axis = new Vector3();
  function deposit(a: Vector3, b: Vector3, width: number, color: Color, elongation = 1) {
    if (width < 0.0001 || drops.count >= capacity) return;
    axis.subVectors(b, a);
    const len = axis.length();
    if (len > 0.00001) bead.quaternion.setFromUnitVectors(up, axis.normalize());
    else bead.quaternion.identity();
    bead.position.lerpVectors(a, b, 0.5);
    bead.scale.set(width, (len * 0.59 + width) * elongation, width);
    bead.updateMatrix();
    drops.setMatrixAt(drops.count, bead.matrix);
    drops.setColorAt(drops.count++, color);
  }
  function flush() {
    drops.instanceMatrix.needsUpdate = true;
    if (drops.instanceColor) drops.instanceColor.needsUpdate = true;
  }
  function dispose() {
    drops.removeFromParent();
    drops.dispose();
    drops.geometry.dispose();
    material.dispose();
  }
  return { drops, deposit, flush, dispose };
}
export function bleeding() {
  const root = new Group(),
    preview = film(128);
  root.add(preview.drops);
  function trace(points: Vector3[]) {
    preview.drops.count = 0;
    for (let i = 1; i < points.length; i++) preview.deposit(points[i - 1], points[i], 0.0075, red);
    preview.flush();
  }
  function wound(part: LabPart) {
    const { mesh } = part;
    const edges: Edge[] = mesh.geometry.userData.edges;
    const paths = pathsFor(mesh, edges);
    const { drops, deposit, flush, dispose } = film(edges.length * 2 + 240);
    const depth: Vector3 = mesh.geometry.userData.depthAxis;
    const wallGeometry = new BufferGeometry();
    const wallPoints = new Float32BufferAttribute(new Float32Array(edges.length * 12), 3);
    wallGeometry.setAttribute("position", wallPoints);
    wallGeometry.setIndex(edges.flatMap((_, i) => [4 * i, 4 * i + 1, 4 * i + 2, 4 * i + 2, 4 * i + 1, 4 * i + 3]));
    const side = biologicalMaterial("#8b3431", "muscle", 3);
    const wall = new Mesh(wallGeometry, side);
    wall.frustumCulled = false;
    mesh.add(drops, wall);
    let age = 0;
    const a = new Vector3(),
      b = new Vector3(),
      tmp = new Vector3(),
      tip = new Vector3();
    function vertex(i: number, v: Vector3) {
      return mesh.getVertexPosition(i, v);
    }
    function tick(dt: number, visible: boolean, pulse: number) {
      drops.visible = visible;
      wall.visible = (mesh.material as MeshStandardMaterial).opacity === 1;
      side.clippingPlanes = (mesh.material as MeshStandardMaterial).clippingPlanes;
      age += dt;
      drops.count = 0;
      drops.material.clippingPlanes = (mesh.material as MeshStandardMaterial).clippingPlanes;
      const wet = 0.48 + 0.52 * smooth(age, 0, 1.2);
      const windows = part.windows;
      function masked(i: number) {
        if (!windows?.count.value) return false;
        tmp.fromBufferAttribute(mesh.geometry.attributes.position, i);
        for (let k = 0; k < windows.count.value; k++) {
          const { x, y, z, w } = windows.centers.value[k];
          if ((tmp.x - x) ** 2 + (tmp.y - y) ** 2 + (tmp.z - z) ** 2 < w * w) return true;
        }
        return false;
      }
      for (const [slot, [i, j]] of edges.entries()) {
        if (masked(i) || masked(j)) {
          for (let k = 0; k < 4; k++) wallPoints.setXYZ(slot * 4 + k, 0, 0, 0);
          continue;
        }
        vertex(i, a);
        vertex(j, b);
        wallPoints.setXYZ(slot * 4, a.x, a.y, a.z);
        wallPoints.setXYZ(slot * 4 + 1, b.x, b.y, b.z);
        tmp.copy(a).addScaledVector(depth, 0.033 + 0.005 * Math.sin(i));
        wallPoints.setXYZ(slot * 4 + 2, tmp.x, tmp.y, tmp.z);
        tmp.copy(b).addScaledVector(depth, 0.033 + 0.005 * Math.sin(j));
        wallPoints.setXYZ(slot * 4 + 3, tmp.x, tmp.y, tmp.z);
        if (!visible) continue;
        const noise = (Math.sin(i * 43.92) + 1) * 0.5;
        const width = (0.0022 + 0.004 * noise) * wet * (1 + 0.12 * pulse);
        deposit(a, b, width, deep);
        if (noise > 0.935) {
          const size = 0.004 + 0.006 * smooth(age, 0, 0.9 + noise);
          deposit(a, a, size * (1 + 0.1 * pulse), red, 1.12);
        }
      }
      wallPoints.needsUpdate = true;
      wallGeometry.computeVertexNormals();
      if (!visible) return false;
      for (const [k, path] of paths.entries()) {
        let remaining = Math.max(0, age - 0.24 - k * 0.16) * (0.087 + 0.022 * (k % 3));
        let running = 0;
        vertex(path[0], tip);
        for (let n = 1; n < path.length && remaining > 0; n++) {
          if (masked(path[n]) || masked(path[n - 1])) break;
          vertex(path[n - 1], a);
          vertex(path[n], b);
          const length = a.distanceTo(b);
          const portion = Math.min(1, remaining / Math.max(0.00001, length));
          tip.lerpVectors(a, b, portion);
          const width = (0.008 + 0.002 * Math.sin(running * 39 + k)) * (1 + 0.12 * pulse);
          deposit(a, tip, width, red);
          remaining -= length;
          running += length * portion;
        }
        if (running > 0.001) {
          const grow = 0.011 + 0.006 * smooth(running, 0, 0.15);
          deposit(tip, tip, grow, light, 1.12 + Math.min(0.33, remaining * 0.8));
        }
      }
      flush();
      return age < 7;
    }
    return {
      tick,
      dispose() {
        wall.removeFromParent();
        side.dispose();
        wallGeometry.dispose();
        dispose();
      },
    };
  }
  return { root, trace, wound, dispose: preview.dispose };
}
