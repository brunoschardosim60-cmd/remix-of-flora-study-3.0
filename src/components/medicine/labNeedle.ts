import {
  Color,
  Group,
  InstancedMesh,
  MathUtils,
  MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  SphereGeometry,
  Vector2,
  Vector3,
} from "three";
import type { Stitch, stitches } from "./labStitches";

type Site = { slot: Stitch; ties: ReturnType<typeof stitches> };
export type NeedleStage = "pass" | "pull" | "knot";
const tau = 2 * Math.PI;
export function wind(total: number, from: number, to: number) {
  const diff = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return Math.abs(diff) > Math.PI / 2 ? total : total + diff;
}
export function needle(
  camera: PerspectiveCamera,
  canvas: HTMLCanvasElement,
  overlay: HTMLDivElement,
  report: (stage: NeedleStage, pct: number, pending: boolean) => void,
  lock: (s: Stitch) => void,
) {
  const root = new Group();
  const pen = new InstancedMesh(
    new SphereGeometry(1, 12, 8),
    new MeshStandardMaterial({ roughness: 0.26, metalness: 0.18 }),
    128,
  );
  pen.frustumCulled = false;
  pen.count = 0;
  root.add(pen);
  const tool = new Object3D(),
    delta = new Vector3(),
    up = new Vector3(0, 1, 0);
  const steel = new Color("#e1f1ff"),
    blue = new Color("#184c72"),
    shine = new Color("#619ac7");
  function line(p: Vector3, q: Vector3, r: number, color: Color) {
    delta.subVectors(q, p);
    if (delta.lengthSq() < 1e-12) return;
    tool.position.lerpVectors(p, q, 0.5);
    tool.scale.set(r, delta.length() * 0.65 + r * 0.4, r);
    tool.quaternion.setFromUnitVectors(up, delta.normalize());
    tool.updateMatrix();
    pen.setMatrixAt(pen.count, tool.matrix);
    pen.setColorAt(pen.count++, color);
  }
  let site: Site | undefined,
    stage: NeedleStage = "pass",
    progress = 0;
  let touch: Vector2 | undefined,
    initial = 0,
    lastAngle: number | undefined,
    rotation = 0,
    angle = 0;
  let lastStatus = "";
  const start = new Vector3(),
    end = new Vector3(),
    out = new Vector3(),
    dir = new Vector3(),
    side = new Vector3();
  const a = new Vector2(),
    b = new Vector2(),
    grip = new Vector2(),
    pivot = new Vector2(),
    dragAxis = new Vector2(),
    tail = new Vector2(),
    lastPassHandle = new Vector2(),
    grabOrigin = new Vector2();
  const v = new Vector3();
  const [entry, exit, handle, ring] = Array.from(overlay.children) as HTMLElement[];
  const el = (node: HTMLElement, p: Vector2, show: boolean) => {
    node.hidden = !show;
    if (show) node.style.transform = "translate(" + p.x + "px," + p.y + "px) translate(-50%,-50%)";
  };
  function project(world: Vector3, p: Vector2) {
    v.copy(world).project(camera);
    p.set(((1 + v.x) * canvas.clientWidth) / 2, ((1 - v.y) * canvas.clientHeight) / 2);
    return (
      v.z >= -1 && v.z <= 1 && p.x >= 0 && p.y >= 0 && p.x <= canvas.clientWidth && p.y <= canvas.clientHeight
    );
  }
  function locate({ ties, slot }: Site) {
    if (!ties.mesh.visible || slot.order) return false;
    const obj = ties.mesh;
    dir.copy(slot.left.delta).normalize();
    out.copy(ties.outward);
    side.crossVectors(dir, out).normalize();
    const margin = ties.margin;
    obj
      .getVertexPosition(slot.left.i, start)
      .addScaledVector(dir, margin)
      .addScaledVector(out, 0.009)
      .add(obj.position);
    obj
      .getVertexPosition(slot.right.i, end)
      .addScaledVector(dir, -margin)
      .addScaledVector(out, 0.009)
      .add(obj.position);
    if (
      (obj.material as MeshStandardMaterial).clippingPlanes?.some(
        (p) => p.distanceToPoint(start) < 0 || p.distanceToPoint(end) < 0,
      )
    )
      return false;
    return project(start, a) && project(end, b);
  }
  function closest(sites: Site[], p?: Vector2) {
    let best: Site | undefined,
      dist = p ? 38 : Infinity;
    for (const candidate of sites) {
      if (!locate(candidate) || a.distanceToSquared(b) < 4) continue;
      const d = p
        ? a.distanceTo(p)
        : Math.hypot(
            (a.x + b.x) / 2 - canvas.clientWidth * 0.5,
            (a.y + b.y) / 2 - canvas.clientHeight * 0.47,
          );
      if (d < dist) {
        dist = d;
        best = candidate;
      }
    }
    if (best) locate(best);
    return best;
  }
  function status() {
    const key = stage + Math.round(progress * 100) + !!site;
    if (key !== lastStatus) {
      report(stage, Math.round(progress * 100), !!site);
      lastStatus = key;
    }
  }
  function reset() {
    if (site) delete site.slot.tension;
    site = undefined;
    touch = undefined;
    lastAngle = undefined;
    rotation = progress = angle = 0;
    tail.set(0, 0);
    stage = "pass";
    pen.count = 0;
    overlay.hidden = true;
    status();
  }
  function down(sites: Site[], x: number, y: number) {
    const p = new Vector2(x, y);
    if (!site) {
      site = closest(sites, p);
      if (!site) return false;
      site.slot.tension = 0;
    }
    if (stage === "pass") {
      if (p.distanceTo(a.clone().lerp(b, progress)) > 42) return false;
      dragAxis.subVectors(b, a);
    } else if (stage === "pull") {
      // Under a slow compositor the last painted tip can still be visible
      // for a frame after the needle has exited. Accept that tip once too.
      const previous = progress === 0 && p.distanceTo(lastPassHandle) <= 19;
      if (!previous && p.distanceTo(grip) > 46) return false;
      grabOrigin.copy(previous ? p : grip);
    } else {
      const r = p.distanceTo(pivot);
      if (r < 16 || r > 76) return false;
      lastAngle = Math.atan2(y - pivot.y, x - pivot.x);
      angle = lastAngle;
    }
    touch = p;
    initial = progress;
    status();
    return true;
  }
  function move(x: number, y: number) {
    if (!touch || !site) return;
    const offset = new Vector2(x, y).sub(touch);
    if (stage === "pass") {
      const span = Math.max(1, dragAxis.length());
      const advance = offset.dot(dragAxis) / span;
      progress = MathUtils.clamp(initial + advance / span, 0, 1);
      const miss = Math.abs(offset.cross(dragAxis)) / span;
      if (progress >= 0.92 && miss <= 40) {
        stage = "pull";
        lastPassHandle.copy(grip);
        grip.copy(b);
        progress = 0;
        touch = undefined;
        tail.set(0, 0);
      } else progress = Math.min(0.91, progress);
    } else if (stage === "pull") {
      const reach = Math.min(106, canvas.clientWidth * 0.22);
      if (offset.lengthSq() > 0 && initial === 0) dragAxis.copy(offset).normalize();
      progress = MathUtils.clamp(initial + offset.dot(dragAxis) / reach, 0, 1);
      site.slot.tension = progress;
      grip.copy(grabOrigin).add(offset);
      // Keep the thread reachable after releasing outside the viewport.
      grip.x = MathUtils.clamp(grip.x, 18, canvas.clientWidth - 18);
      grip.y = MathUtils.clamp(grip.y, 18, canvas.clientHeight - 18);
      tail.subVectors(grip, b);
      if (progress >= 1) {
        stage = "knot";
        progress = 0;
        touch = undefined;
        rotation = 0;
      }
    } else {
      const r = Math.hypot(x - pivot.x, y - pivot.y);
      if (r < 14 || r > 82) {
        lastAngle = undefined;
        return;
      }
      angle = Math.atan2(y - pivot.y, x - pivot.x);
      if (lastAngle !== undefined) rotation = wind(rotation, lastAngle, angle);
      lastAngle = angle;
      progress = Math.min(1, Math.abs(rotation) / tau);
      if (progress >= 0.976) {
        const s = site.slot;
        reset();
        lock(s);
        return;
      }
    }
    status();
  }
  function release() {
    touch = undefined;
    lastAngle = undefined;
  }
  const p = new Vector3(),
    q = new Vector3(),
    tip = new Vector3(),
    eye = new Vector3(),
    threadEnd = new Vector3();
  function arc(from: Vector3, to: Vector3, bow: number, lift: number) {
    p.copy(from);
    for (let i = 1; i <= 24; i++) {
      const t = i / 24,
        h = Math.sin(t * Math.PI);
      q.lerpVectors(from, to, t)
        .addScaledVector(side, bow * h)
        .addScaledVector(out, h * lift);
      line(p, q, 0.0048, i % 7 === 0 ? shine : blue);
      p.copy(q);
    }
  }
  function draw(sites: Site[]) {
    pen.count = 0;
    const active = site ?? closest(sites);
    if (!active || !locate(active)) {
      overlay.hidden = true;
      return;
    }
    overlay.hidden = false;
    const pass = stage === "pass",
      pull = stage === "pull",
      knot = stage === "knot";
    el(entry, a, pass);
    el(exit, b, pass);
    if (pass) {
      tip.lerpVectors(start, end, progress).addScaledVector(out, 0.036 * Math.sin(Math.PI * progress));
      p.copy(tip);
      for (let j = 1; j <= 24; j++) {
        const t = j / 24,
          theta = t * 2.25;
        q.copy(tip)
          .addScaledVector(dir, 0.071 * Math.sin(theta))
          .addScaledVector(side, 0.068 * (1 - Math.cos(theta)))
          .addScaledVector(out, t * 0.048);
        line(p, q, 0.006 * Math.min(1, t * 5), steel);
        p.copy(q);
      }
      eye.copy(p);
      arc(
        eye,
        threadEnd
          .copy(start)
          .addScaledVector(side, 0.215)
          .addScaledVector(dir, 0.085)
          .addScaledVector(out, 0.074),
        0.017,
        0.04,
      );
      if (progress > 0) arc(start, tip, -0.028, 0.021);
      project(tip, grip);
    } else {
      const loose = pull ? 1 - progress : 0;
      arc(start, end, -0.106 * loose, 0.019 + loose * 0.085);
      if (pull) {
        if (!touch) grip.addVectors(b, tail);
        else tail.subVectors(grip, b);
        const z = v.copy(end).project(camera).z;
        threadEnd
          .set((2 * grip.x) / canvas.clientWidth - 1, 1 - (2 * grip.y) / canvas.clientHeight, z)
          .unproject(camera)
          .addScaledVector(out, 0.034);
        arc(end, threadEnd, 0.035 * loose, 0.038);
      } else {
        eye.lerpVectors(start, end, 0.28).addScaledVector(out, 0.016);
        if (!touch) {
          project(eye, pivot);
          pivot.x = MathUtils.clamp(pivot.x, 58, canvas.clientWidth - 58);
          pivot.y = MathUtils.clamp(pivot.y, 58, canvas.clientHeight - 58);
        }
        const rad = 42;
        ring.style.setProperty("--turn", progress * 360 + "deg");
        grip.set(pivot.x + rad * Math.cos(angle), pivot.y + rad * Math.sin(angle));
        p.copy(eye);
        for (let i = 1; i <= 36; i++) {
          const t = i / 36,
            theta = angle - rotation * (1 - t),
            r = (0.063 - 0.046 * progress) * Math.sin(t * Math.PI);
          q.copy(eye)
            .addScaledVector(dir, r * Math.cos(theta))
            .addScaledVector(side, r * Math.sin(theta))
            .addScaledVector(out, 0.026 * t);
          line(p, q, 0.005, blue);
          p.copy(q);
        }
        arc(
          p,
          threadEnd
            .copy(eye)
            .addScaledVector(dir, 0.075 * Math.cos(angle))
            .addScaledVector(side, 0.075 * Math.sin(angle))
            .addScaledVector(out, 0.034),
          0.016,
          0.012,
        );
      }
    }
    el(ring, pivot, knot);
    el(handle, grip, !pass || !!site);
    pen.instanceMatrix.needsUpdate = true;
    if (pen.instanceColor) pen.instanceColor.needsUpdate = true;
  }
  return {
    root,
    down,
    move,
    release,
    draw,
    reset,
    pending: () => !!site,
    dispose() {
      pen.dispose();
      pen.material.dispose();
      pen.geometry.dispose();
    },
  };
}
