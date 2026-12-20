import {
  BufferGeometry,
  Group,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Vector3,
  BoxGeometry,
  type Intersection,
} from "three";

const point = new Vector3();
// Follow the connected surface. The opposite lip can be very close in space
// but is no longer joined across the cut.
export function surfaceGraph(g: BufferGeometry, center: Vector3, range: number) {
  const vertices = g.attributes.position,
    index = g.index!;
  const graph = new Map<number, Set<number>>();
  const radiusSq = range * range;
  for (let i = 0; i < vertices.count; i++) {
    if (point.fromBufferAttribute(vertices, i).distanceToSquared(center) <= radiusSq) graph.set(i, new Set());
  }
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i),
      b = index.getX(i + 1),
      c = index.getX(i + 2);
    graph.get(a)?.add(b).add(c);
    graph.get(b)?.add(c).add(a);
    graph.get(c)?.add(a).add(b);
  }
  return graph;
}
export function pinchWeights(g: BufferGeometry, seeds: number[], center: Vector3, radius: number) {
  const graph = surfaceGraph(g, center, radius);
  const p = g.attributes.position;
  const dist = new Map<number, number>();
  const queue = seeds.slice();
  const v = new Vector3();
  for (const i of seeds) dist.set(i, v.fromBufferAttribute(p, i).distanceTo(center));
  for (let j = 0; j < queue.length; j++) {
    const i = queue[j];
    v.fromBufferAttribute(p, i);
    for (const n of graph.get(i) ?? []) {
      const d = dist.get(i)! + v.distanceTo(point.fromBufferAttribute(p, n));
      if (d >= radius || d >= (dist.get(n) ?? Infinity) - 1e-6) continue;
      dist.set(n, d);
      queue.push(n);
    }
  }
  return Array.from(dist, ([i, d]) => ({
    i,
    weight: 1 - MathUtils.smoothstep(d, 0.032, radius),
    rest: new Vector3().fromBufferAttribute(p, i),
  }));
}

function instrument() {
  const root = new Group(),
    steel = new MeshStandardMaterial({ color: 0xcad4db, metalness: 0.29, roughness: 0.23 });
  const jaws: Group[] = [];
  const gripSteel = new MeshStandardMaterial({ color: 0x62767c, metalness: 0.28, roughness: 0.3 });
  for (const sign of [-1, 1]) {
    const jaw = new Group();
    // Narrow, tapered steel arms in camera space, meeting at the tips.
    const sections = [
      [0, 0.011, 0.006],
      [0.05, 0.016, 0.012],
      [0.13, 0.048, 0.019],
      [0.35, 0.074, 0.031],
      [0.57, 0.082, 0.046],
      [0.85, 0.02, 0.038],
    ];
    for (let i = 1; i < sections.length; i++) {
      const [a, x1, w1] = sections[i - 1],
        [b, x2, w2] = sections[i];
      const g = new BoxGeometry(1, Math.hypot(b - a, x2 - x1), 0.014);
      const attr = g.attributes.position;
      for (let j = 0; j < attr.count; j++) attr.setX(j, attr.getX(j) * (attr.getY(j) > 0 ? w2 : w1));
      g.computeVertexNormals();
      const piece = new Mesh(g, steel);
      piece.rotation.z = -sign * Math.atan2(x2 - x1, b - a);
      piece.position.set((sign * (x1 + x2)) / 2, (a + b) / 2, 0);
      jaw.add(piece);
    }
    for (let j = 0; j < 15; j++) {
      const ridge = new Mesh(new BoxGeometry(0.032, 0.004, 0.003), gripSteel);
      ridge.position.set(sign * (0.075 + j * 0.0005), 0.368 + j * 0.013, 0.007);
      jaw.add(ridge);
    }
    root.add(jaw);
    jaws.push(jaw);
  }
  return {
    root,
    jaws,
    dispose() {
      root.traverse((o) => {
        if (o instanceof Mesh) o.geometry.dispose();
      });
      steel.dispose();
      gripSteel.dispose();
    },
  };
}

export function forceps(camera: PerspectiveCamera, canvas: HTMLCanvasElement) {
  const tool = instrument();
  tool.root.visible = false;
  const target = new Vector3(),
    current = new Vector3(),
    velocity = new Vector3();
  const toward = new Vector3(),
    right = new Vector3(),
    up = new Vector3(),
    tmp = new Vector3();
  let scale = 1,
    closing = 0,
    pressed = false;
  let grab:
    | {
        mesh: Mesh;
        weights: ReturnType<typeof pinchWeights>;
        face: number[];
        bary: Vector3;
        normals: Float32Array;
        startX: number;
        startY: number;
      }
    | undefined;
  function clear() {
    if (grab) {
      const g = grab.mesh.geometry;
      for (const { i, rest } of grab.weights) g.attributes.position.setXYZ(i, rest.x, rest.y, rest.z);
      g.attributes.normal.array.set(grab.normals);
      g.attributes.normal.needsUpdate = g.attributes.position.needsUpdate = true;
      g.computeBoundingSphere();
    }
    grab = undefined;
    target.setScalar(0);
    current.setScalar(0);
    velocity.setScalar(0);
    tool.root.visible = false;
    closing = 0;
    pressed = false;
  }
  function begin(mesh: Mesh, h: Intersection, rest: Vector3, x: number, y: number) {
    clear();
    if (!h.face || !h.barycoord || !mesh.geometry.userData.retract) return false;
    const face = [h.face.a, h.face.b, h.face.c];
    const pull = mesh.geometry.morphAttributes.position.at(-1)!;
    if (!face.some((i) => tmp.fromBufferAttribute(pull, i).lengthSq() > 0.000025)) return false;
    const fine =
      mesh.userData.bodyLayer && (rest.y > 2.4 || rest.y < -2.8 || (Math.abs(rest.x) > 0.7 && rest.y < 0.55));
    const weights = pinchWeights(mesh.geometry, face, rest, fine ? 0.16 : 0.39);
    // The seam offset cancels retraction where stitches have already closed the gap.
    // Reduce traction there so a later grab cannot tear a finished suture apart.
    const shift = mesh.geometry.attributes.seamShift;
    if (shift) {
      for (const w of weights) {
        const opening =
          tmp.fromBufferAttribute(pull, w.i).length() * (mesh.morphTargetInfluences?.at(-1) ?? 0);
        const sealed = tmp.fromBufferAttribute(shift, w.i).length();
        if (sealed > 0.00001) w.weight *= MathUtils.clamp(1 - sealed / Math.max(opening, 0.00001), 0, 1);
      }
      if (!weights.slice(0, 3).some((w) => w.weight > 0.05)) return false;
    }
    grab = {
      mesh,
      weights,
      face,
      bary: h.barycoord.clone(),
      normals: new Float32Array(mesh.geometry.attributes.normal.array),
      startX: x,
      startY: y,
    };
    pressed = true;
    scale =
      (2 * Math.tan((camera.fov * Math.PI) / 360) * camera.position.distanceTo(h.point)) /
      canvas.clientHeight;
    right.setFromMatrixColumn(camera.matrixWorld, 0);
    up.setFromMatrixColumn(camera.matrixWorld, 1);
    toward.setFromMatrixColumn(camera.matrixWorld, 2);
    tool.root.quaternion.copy(camera.quaternion);
    tool.root.rotateZ(-0.72);
    tool.root.rotateX(0.55);
    tool.root.rotateY(0.16);
    tool.root.scale.setScalar(Math.min(1.35, scale * 217));
    tool.root.visible = true;
    return true;
  }
  function move(x: number, y: number) {
    if (!grab || !pressed) return;
    target
      .copy(right)
      .multiplyScalar((x - grab.startX) * scale)
      .addScaledVector(up, (grab.startY - y) * scale);
    target.setLength(0.19 * Math.tanh(target.length() / 0.19));
    target.addScaledVector(toward, 0.024 + target.length() * 0.28);
  }
  function release(hold = false) {
    pressed = false;
    if (!hold) target.setScalar(0);
  }
  function tick(dt: number) {
    if (!grab) return false;
    const { mesh, weights, face, bary } = grab;
    const g = mesh.geometry;
    const active = pressed || target.lengthSq() > 0;
    tool.root.visible = active && mesh.visible;
    closing = Math.min(1, closing + dt * 8);
    tool.jaws[0].position.x = -0.028 * (1 - closing);
    tool.jaws[1].position.x = 0.028 * (1 - closing);
    const moving = velocity.lengthSq() > 1e-6 || target.distanceToSquared(current) > 1e-8;
    if (moving) {
      for (let t = 0; t < dt; t += 0.008) {
        const step = Math.min(0.008, dt - t);
        velocity
          .addScaledVector(tmp.subVectors(target, current), step * 540)
          .multiplyScalar(Math.exp(-step * (active ? 36 : 26)));
        current.addScaledVector(velocity, step);
      }
      for (const { i, weight, rest } of weights) {
        tmp.copy(rest).addScaledVector(current, weight);
        g.attributes.position.setXYZ(i, tmp.x, tmp.y, tmp.z);
      }
      g.attributes.position.needsUpdate = true;
      g.computeVertexNormals();
      g.computeBoundingSphere();
    } else if (!active) {
      clear();
      return true;
    }
    tool.root.position.copy(mesh.position);
    face.forEach((index, i) =>
      tool.root.position.addScaledVector(mesh.getVertexPosition(index, tmp), bary.getComponent(i)),
    );
    return moving || closing < 1;
  }
  return {
    holds: (mesh: Mesh) => grab?.mesh === mesh,
    root: tool.root,
    begin,
    move,
    release,
    tick,
    clear,
    dispose: tool.dispose,
  };
}
