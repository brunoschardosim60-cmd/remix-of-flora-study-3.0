import { volumeZone } from "./labVolume";
import { stitches } from "./labStitches";
import { channel, suctionAt, type Suction } from "./labRunoff";
import { biologicalMaterial } from "./labTissue";
import {
  BufferGeometry,
  CatmullRomCurve3,
  Float32BufferAttribute,
  Color,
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
  const graph = surfaceGraph(g, center, reach + 0.84);
  const starts: Vector3[] = [];
  const paths: number[][] = [];
  for (const start of nodes.sort((a, b) => attr.getY(a) - attr.getY(b))) {
    p.fromBufferAttribute(attr, start);
    if (starts.some((q) => p.distanceTo(q) < 0.17)) continue;
    const indices = [start];
    const origin = p.clone();
    let length = 0;
    while (length < 0.34 + (0.34 * ((start * 13) % 29)) / 29 && indices.length < 40) {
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
    if (paths.length >= 3) break;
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
// A continuous glossy surface, with cross-section driven by local fluid content.
function rivulet(mesh: Mesh, points: Vector3[]) {
  const geometry = new BufferGeometry();
  const steps = (points.length - 1) * 3,
    sides = 10;
  const attr = new Float32BufferAttribute(new Float32Array((steps + 1) * sides * 3), 3);
  const indices: number[] = [];
  for (let r = 0; r < steps; r++)
    for (let j = 0; j < sides; j++) {
      const a = r * sides + j,
        b = r * sides + ((j + 1) % sides);
      indices.push(a, b, a + sides, b, b + sides, a + sides);
    }
  geometry.setIndex(indices);
  geometry.setAttribute("position", attr);
  const material = new MeshStandardMaterial({ color: "#850613", roughness: 0.24, metalness: 0.025, side: 2 });
  const band = new Mesh(geometry, material);
  band.frustumCulled = false;
  mesh.add(band);
  const curve = new CatmullRomCurve3(points);
  const tangent = new Vector3(),
    u = new Vector3(),
    v = new Vector3(),
    center = new Vector3(),
    p = new Vector3();
  const samples = Array.from({ length: steps + 1 }, () => new Vector3());
  function update(volume: Float32Array, age: number, masked: (i: number) => boolean) {
    band.visible = volume.some((x) => x > 0.002);
    if (!band.visible) return;
    material.clippingPlanes = (mesh.material as MeshStandardMaterial).clippingPlanes;
    samples.forEach((q, i) => curve.getPoint(i / steps, q));
    u.set(0, 0, 1);
    for (let i = 0; i <= steps; i++) {
      center.copy(samples[i]);
      tangent.subVectors(samples[Math.min(steps, i + 1)], samples[Math.max(0, i - 1)]).normalize();
      if (Math.abs(u.dot(tangent)) > 0.98) u.set(1, 0, 0);
      v.crossVectors(tangent, u).normalize();
      u.crossVectors(v, tangent).normalize();
      const j = Math.floor(i / 3);
      const content = MathUtils.lerp(volume[j], volume[Math.min(j + 1, volume.length - 1)], i / 3 - j);
      const width = masked(j)
        ? 0
        : Math.min(0.011, 0.023 * Math.sqrt(content)) * (1 + 0.095 * Math.cos(0.28 * i - age * 6));
      for (let k = 0; k < sides; k++) {
        const t = (2 * Math.PI * k) / sides;
        p.copy(center)
          .addScaledVector(u, width * Math.cos(t))
          .addScaledVector(v, width * Math.sin(t));
        attr.setXYZ(i * sides + k, p.x, p.y, p.z);
      }
    }
    attr.needsUpdate = true;
    geometry.computeVertexNormals();
  }
  return {
    band,
    update,
    dispose() {
      band.removeFromParent();
      geometry.dispose();
      material.dispose();
    },
  };
}
export function bleeding() {
  function wound(part: LabPart, preview = false) {
    const { mesh } = part;
    const edges: Edge[] = mesh.geometry.userData.edges;
    const ties = stitches(mesh);
    const paths = (preview ? [] : pathsFor(mesh, edges)).map((ids) => {
      const points = ids.map(() => new Vector3());
      return { ids, points, run: channel(ids.length), stream: rivulet(mesh, points) };
    });
    const fill = new Float32Array(edges.length).fill(0.12);
    let removed = 0;
    const { drops, deposit, flush, dispose } = film(edges.length * 2 + 330);
    const depth: Vector3 = mesh.geometry.userData.depthAxis;
    const wallGeometry = new BufferGeometry();
    const wallPoints = new Float32BufferAttribute(new Float32Array(edges.length * 18), 3);
    wallGeometry.setAttribute("position", wallPoints);
    // A rounded wet lip fading into a darker inner wall. Shared endpoint
    // coordinates keep adjacent strips aligned while the organ moves.
    const tint = new Float32BufferAttribute(new Float32Array(edges.length * 18), 3);
    wallGeometry.setAttribute("color", tint);
    wallGeometry.setIndex(
      edges.flatMap(([a, b], i) => {
        const start = 6 * i;
        for (let j = 0; j < 2; j++) {
          const grain = 0.9 + 0.1 * Math.sin((j ? b : a) * 1.7);
          tint.setXYZ(start + j, 1.35 * grain, 1.12 * grain, 1.05 * grain);
          tint.setXYZ(start + 2 + j, 0.91 * grain, 0.5 * grain, 0.52 * grain);
          tint.setXYZ(start + 4 + j, 0.32 * grain, 0.13 * grain, 0.16 * grain);
        }
        return [0, 1, 2, 2, 1, 3, 2, 3, 4, 4, 3, 5].map((n) => n + start);
      }),
    );
    const side = biologicalMaterial("#8b3431", "muscle", 3);
    side.vertexColors = true;
    side.roughness = 0.32;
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
    const refA = new Vector3(),
      refB = new Vector3();
    function detached(i: number, j: number, a: Vector3, b: Vector3) {
      const g = mesh.geometry;
      if (g.userData.severed?.has(Math.min(i, j) + "/" + Math.max(i, j))) return true;
      const attr = g.attributes.position;
      const span = refA.fromBufferAttribute(attr, i).distanceTo(refB.fromBufferAttribute(attr, j));
      return a.distanceTo(b) > Math.min(0.119, span * 2.15 + 0.011);
    }
    function tick(
      dt: number,
      visible: boolean,
      pulse: number,
      rate: number,
      nozzle?: Suction,
      origins: Vector3[] = [],
    ) {
      drops.visible = visible;
      wall.visible = (mesh.material as MeshStandardMaterial).opacity === 1;
      side.clippingPlanes = (mesh.material as MeshStandardMaterial).clippingPlanes;
      age += dt;
      drops.count = 0;
      drops.material.clippingPlanes = (mesh.material as MeshStandardMaterial).clippingPlanes;
      removed = 0;
      let active = false;
      const strength = rate * (0.68 + 0.27 * pulse + 0.16 * Math.sin(age * 5.8));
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
        vertex(i, a);
        vertex(j, b);
        const volume =
          mesh.userData.thickness &&
          (part.id !== 0 || volumeZone(tmp.fromBufferAttribute(mesh.geometry.attributes.position, i)));
        if (masked(i) || masked(j) || detached(i, j, a, b)) {
          for (let k = 0; k < 6; k++) wallPoints.setXYZ(slot * 6 + k, 0, 0, 0);
          continue;
        }

        const seal = (ties.atVertex(i) + ties.atVertex(j)) * 0.5;
        if (!volume)
          for (let n = 0; n < 2; n++) {
            const v = n ? b : a,
              idx = n ? j : i;
            const at = slot * 6 + n;
            const thickness = (0.047 + 0.004 * Math.sin(idx)) * (1 - 0.94 * ties.atVertex(idx));
            wallPoints.setXYZ(at, v.x, v.y, v.z);
            tmp.copy(v).addScaledVector(depth, thickness * 0.2);
            wallPoints.setXYZ(at + 2, tmp.x, tmp.y, tmp.z);
            tmp.copy(v).addScaledVector(depth, thickness);
            wallPoints.setXYZ(at + 4, tmp.x, tmp.y, tmp.z);
          }
        const vacuum = suctionAt(tmp.lerpVectors(a, b, 0.5), mesh.position, nozzle);
        const last = fill[slot];
        const fed = Math.min(1, last + dt * strength * (1 - seal) * 1.8);
        fill[slot] = Math.max(0, fed - dt * (vacuum * 7 + 0.055 + seal * 0.48));
        removed += Math.min(fed, dt * vacuum * 7);
        if (Math.abs(last - fill[slot]) > 0.0001) active = true;
        const wet = Math.sqrt(fill[slot]);
        if (!visible) continue;
        const noise = (Math.sin(i * 43.92) + 1) * 0.5;
        const width = (0.0022 + 0.004 * noise) * wet * (1 + 0.12 * pulse);
        deposit(a, b, width, deep);
        if (noise > 0.935) {
          const size = 0.004 + 0.006 * smooth(age, 0, 0.9 + noise);
          deposit(a, a, size * wet * (1 + 0.1 * pulse), red, 1.12);
        }
      }
      wallPoints.needsUpdate = true;
      wallGeometry.computeVertexNormals();
      for (const { ids, points, run, stream } of paths) {
        stream.band.visible = visible;
        ids.forEach((id, i) => vertex(id, points[i]));
        // A later incision can sever an old route. Never interpolate over that gap.
        if (
          ids.some((id, n) => masked(id) || (n > 0 && detached(ids[n - 1], id, points[n - 1], points[n])))
        ) {
          stream.band.visible = false;
          run.volume.fill(0);
          run.falling.length = 0;
          continue;
        }
        const inlet = points[0];
        const free = origins.length < 7 && !origins.some((p) => p.distanceToSquared(inlet) < 0.0225);
        const inflow = free ? strength * (1 - ties.atVertex(ids[0])) : 0;
        if (inflow > 0) origins.push(inlet);
        removed += run.step(dt, inflow, points, mesh.position, nozzle);
        const end = points.length - 1;
        if (inflow > 0 || run.falling.length || run.volume.some((x, i) => i < end && x > 0.015))
          active = true;
        if (!visible) continue;
        stream.update(run.volume, age, (j) => masked(ids[j]));
        for (let n = 0; n < end; n++) {
          if (masked(ids[n]) || masked(ids[n + 1])) continue;
          const amount = run.volume[n];
          if (amount < 0.002) continue;
          a.copy(points[n]);
          b.copy(points[n + 1]);
          tip.lerpVectors(a, b, smooth(amount, 0, 0.04));
          const width = Math.min(0.012, 0.023 * Math.sqrt(amount));
          if (amount > 0.055 && run.volume[n + 1] < 0.022) deposit(tip, tip, width, light, 1.09);
          if (nozzle && suctionAt(a, mesh.position, nozzle) > 0.28) {
            tmp.copy(nozzle.point).sub(mesh.position);
            deposit(a, tmp, width * 0.55, red);
          }
        }
        const basin = run.volume[end];
        if (basin > 0.002 && !masked(ids[end]))
          deposit(points[end], points[end], 0.025 * Math.sqrt(basin), light, 1 + basin);
        for (const drop of run.falling)
          deposit(drop.point, drop.point, drop.size, light, 1 + Math.min(0.4, drop.velocity * 0.36));
      }
      flush();
      return active || age < 1.5 || !!nozzle;
    }
    return {
      tick,
      ties,
      removed: () => removed,
      dispose() {
        for (const { stream } of paths) stream.dispose();
        ties.dispose();
        wall.removeFromParent();
        side.dispose();
        wallGeometry.dispose();
        dispose();
      },
    };
  }
  return { wound };
}
