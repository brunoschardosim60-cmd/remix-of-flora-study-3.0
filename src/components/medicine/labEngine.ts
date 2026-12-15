import {
  DirectionalLight,
  HemisphereLight,
  InstancedMesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Plane,
  PointLight,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { maxWindows } from "./labTissue";
import { type LabGroup, atomScale } from "./labModels";
import type { Atom, Specimen } from "./labData";

export type Settings = {
  selected: number | null;
  hidden: number[];
  solo: boolean;
  cut: number;
  axis: number;
  spread: number;
  light: number;
  filled: boolean;
  radius: number;
};
export function disposeModel(model: LabGroup) {
  model.items.forEach(({ mesh }) => {
    if (mesh instanceof InstancedMesh) mesh.dispose();
    mesh.geometry.dispose();
    (mesh.material as MeshStandardMaterial).dispose();
  });
}
export function labEngine(
  canvas: HTMLCanvasElement,
  model: LabGroup,
  s: Specimen,
  pick: (id: number | null, atom?: Atom) => void,
  failed: () => void,
  countChange: (value: number) => void,
) {
  const renderer = new WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.localClippingEnabled = true;
  renderer.setPixelRatio(Math.min(1.65, window.devicePixelRatio));
  const scene = new Scene(),
    camera = new PerspectiveCamera(36, 1, 0.001, 60);
  const controls = new OrbitControls(camera, canvas);
  controls.minDistance = 0.04;
  controls.maxDistance = 16;
  controls.zoomToCursor = true;
  const sky = new HemisphereLight(0xfff6f5, 0xceb8ae, 1);
  const key = new DirectionalLight(0xffeadc, 2.1);
  const rim = new DirectionalLight(0xffdfd5, 2.7);
  const lamp = new PointLight(0xffede3, 0.2, 0, 1.3);
  key.position.set(-3, 4, 3);
  rim.position.set(2, 1, -2);
  camera.add(lamp);
  scene.add(camera, sky, key, rim, model.root);
  let inside = false,
    frame = 0,
    initialized = false,
    filled = true,
    intensity = 1;
  const { items, bounds } = model;
  const middle = bounds.getCenter(new Vector3()),
    extent = bounds.getSize(new Vector3());
  const origin = new Vector3(),
    look = new Vector3();
  let radius = 0;
  const history: number[] = [];
  function undo(all = false) {
    do {
      const id = history.pop();
      if (id === undefined) break;
      const w = items[id].windows;
      if (w) w.count.value--;
    } while (all);
    countChange(history.length);
    draw();
  }
  const clip = items.map(() => new Plane());
  const axes = [new Vector3(0, 0, -1), new Vector3(-1, 0, 0), new Vector3(0, -1, 0)];
  const draw = () => {
    if (!frame)
      frame = requestAnimationFrame(() => {
        frame = 0;
        renderer.render(scene, camera);
      });
  };
  function relight() {
    lamp.decay = inside ? 0.72 : 1.3;
    lamp.intensity = intensity * (inside ? 0.51 : 0.86);
    sky.intensity = intensity * (inside ? 0.38 : 1.08);
    key.intensity = intensity * (inside ? 0.16 : 2.12);
    rim.intensity = intensity * (inside ? 0.13 : 2.6);
  }
  function update(opt: Settings) {
    radius = opt.radius;
    intensity = opt.light / 100;
    relight();
    if (filled !== opt.filled) {
      filled = opt.filled;
      atomScale(model, filled);
    }
    const axis = axes[opt.axis];
    const span = -extent.dot(axis);
    for (const p of items) {
      const { mesh, id } = p;
      mesh.visible = opt.solo ? id === opt.selected : !opt.hidden.includes(id);
      const material = mesh.material as MeshStandardMaterial;
      material.emissive.set(id === opt.selected && !opt.solo ? 0x5b311a : 0x000000);
      mesh.position
        .copy(p.center)
        .sub(middle)
        .multiplyScalar(opt.spread * 0.014);
      if (p.step) mesh.position.x += p.step * opt.spread * 0.032;
      const plane = clip[id];
      plane.normal.copy(axis);
      plane.constant = -bounds.max.dot(axis) - span * (opt.cut / 100 - p.step) - mesh.position.dot(axis);
      material.clippingPlanes = opt.cut > 0 ? [plane] : null;
    }
    draw();
  }
  function focus(id: number | null = null) {
    const p = id === null ? null : items[id];
    const target = p ? p.center.clone().add(p.mesh.position) : middle;
    let direction = p
      ? camera.position.clone().sub(controls.target).normalize()
      : s === "bacillus"
        ? new Vector3(-0.28, 0.32, 1).normalize()
        : new Vector3(0, 0, 1);
    if (p?.atoms?.[0].residue === "HEM") {
      const point = (name: string) => {
        const a = p.atoms!.find((a) => a.name === name)!;
        return new Vector3(a.x, a.y, a.z);
      };
      direction = point("NA")
        .sub(point("NC"))
        .cross(point("NB").sub(point("ND")))
        .normalize();
    }
    const f = Math.tan((camera.fov * Math.PI) / 360);
    const distance = p
      ? (p.size * 0.55) / Math.min(camera.aspect * f, f)
      : (Math.max(extent.y, extent.x / camera.aspect) * 0.6) / f + extent.z * 0.24;
    controls.target.copy(target);
    camera.position.copy(target).addScaledVector(direction, distance);
    controls.update();
    draw();
  }
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    const old = camera.aspect;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (!initialized) {
      initialized = true;
      focus();
    } else if (!inside) {
      const ratio = Math.min(1, old) / Math.min(1, camera.aspect);
      camera.position.sub(controls.target).multiplyScalar(ratio).add(controls.target);
      controls.update();
    }
    draw();
  }
  const resizer = new ResizeObserver(resize);
  resizer.observe(canvas);
  resize();
  const limit = bounds.clone().expandByScalar(0.38);
  function move(dir: number, side = 0) {
    if (inside) {
      camera.translateZ(-dir * 0.034);
      camera.translateX(side * 0.034);
      camera.position.clamp(limit.min, limit.max);
    } else {
      camera.position.sub(controls.target).multiplyScalar(Math.pow(0.83, dir)).add(controls.target);
      controls.update();
    }
    draw();
  }
  function enter(id: number | null) {
    if (!inside) {
      origin.copy(camera.position);
      look.copy(controls.target);
    }
    controls.enabled = false;
    inside = true;
    camera.fov = 83;
    camera.updateProjectionMatrix();
    const entry: Partial<Record<Specimen, string>> = {
      heart: "VH_F_left_ventricle",
      lung: "VH_F_right_superior_bronchopulmonary_segment",
      liver: "VH_F_right_anterosuperior_segment",
      brain: "Allen_body_of_lateral_ventricle_L",
      left: "VH_F_renal_column_L",
      right: "VH_F_renal_column_R",
    };
    const part = id === null ? items.find((p) => p.raw === entry[s] && p.mesh.visible) : items[id];
    camera.position.copy(part?.center ?? middle);
    camera.rotation.order = "YXZ";
    const destinations: Record<string, string> = {
      VH_F_left_ventricle: "VH_F_mitral_valve",
      VH_F_right_ventricle: "VH_F_tricuspid_valve",
      VH_F_left_cardiac_atrium: "VH_F_mitral_valve",
      VH_F_right_cardiac_atrium: "VH_F_tricuspid_valve",
      VH_F_right_superior_bronchopulmonary_segment: "VH_F_right_superior_bronchus",
      Allen_body_of_lateral_ventricle_L: "Allen_anterior_horn_of_lateral_ventricle_L",
      VH_F_renal_column_L: "VH_F_renal_pyramid_L_d",
      VH_F_renal_column_R: "VH_F_renal_pyramid_R_d",
      VH_F_right_anterosuperior_segment: "VH_F_porta_hepatis",
    };
    const target = part && items.find((p) => p.raw === destinations[part.raw]);
    if (target) camera.lookAt(target.center);
    else camera.lookAt(camera.position.clone().add(new Vector3(s === "bacillus" ? 1 : 0.2, 0.15, -0.45)));
    relight();
    draw();
  }
  function exit() {
    if (!inside) return;
    inside = false;
    camera.fov = 36;
    camera.updateProjectionMatrix();
    camera.position.copy(origin);
    controls.target.copy(look);
    controls.enabled = true;
    controls.update();
    relight();
    draw();
  }
  let drag: { id: number; x: number; y: number; moved: boolean } | undefined;
  function down(e: PointerEvent) {
    if (!e.isPrimary || e.button !== 0) {
      drag = undefined;
      return;
    }
    if (inside) canvas.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
  }
  function rotate(e: PointerEvent) {
    if (!drag || drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: true };
    if (!inside) return;
    camera.rotation.y -= dx * 0.005;
    camera.rotation.x = Math.max(-1.55, Math.min(1.55, camera.rotation.x - dy * 0.005));
    draw();
  }
  function up(e: PointerEvent) {
    const pointer = drag;
    drag = undefined;
    if (!pointer || pointer.id !== e.pointerId || pointer.moved) return;
    const rect = canvas.getBoundingClientRect();
    const ray = new Raycaster();
    camera.updateMatrixWorld();
    ray.setFromCamera(
      new Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, 1 - ((e.clientY - rect.top) / rect.height) * 2),
      camera,
    );
    scene.updateMatrixWorld();
    const hit = ray
      .intersectObjects(
        items.filter((p) => p.mesh.visible).map((p) => p.mesh),
        false,
      )
      .find((h) => {
        const { mesh, windows } = items[h.object.userData.partId];
        if (
          (mesh.material as MeshStandardMaterial).clippingPlanes?.some(
            (plane) => plane.distanceToPoint(h.point) < 0,
          )
        )
          return false;
        if (windows) {
          const pos = mesh.worldToLocal(h.point.clone());
          for (let i = 0; i < windows.count.value; i++) {
            const { x, y, z, w } = windows.centers.value[i];
            if (pos.distanceToSquared(new Vector3(x, y, z)) < w * w) return false;
          }
        }
        return true;
      });
    if (!hit) {
      pick(null);
      return;
    }
    const item = items[hit.object.userData.partId];
    if (radius && item.windows) {
      if (history.length >= maxWindows) return;
      const pos = item.mesh.worldToLocal(hit.point.clone());
      const w = item.windows;
      w.centers.value[w.count.value++].set(pos.x, pos.y, pos.z, radius / 100);
      history.push(item.id);
      countChange(history.length);
      draw();
      return;
    }
    pick(item.id, hit.instanceId === undefined ? undefined : item.atoms?.[hit.instanceId]);
  }
  function wheel(e: WheelEvent) {
    if (!inside) return;
    e.preventDefault();
    move(-Math.max(-2, Math.min(2, e.deltaY * 0.012)));
  }
  function keydown(e: KeyboardEvent) {
    if (!inside || e.ctrlKey || e.metaKey || e.altKey || (e.target as Element)?.matches("input,select,textarea"))
      return;
    const dir = e.key.toLowerCase();
    if (!["w", "a", "s", "d"].includes(dir)) return;
    e.preventDefault();
    move(dir === "w" ? 1 : dir === "s" ? -1 : 0, dir === "a" ? -1 : dir === "d" ? 1 : 0);
  }
  const events = new AbortController();
  const options = { signal: events.signal };
  controls.addEventListener("change", draw);
  canvas.addEventListener("pointerdown", down, options);
  canvas.addEventListener("pointermove", rotate, options);
  canvas.addEventListener("pointerup", up, options);
  canvas.addEventListener("wheel", wheel, { ...options, passive: false });
  canvas.addEventListener("webglcontextlost", failed, options);
  window.addEventListener("keydown", keydown, options);
  return {
    update,
    undo,
    enter,
    exit,
    move,
    focus,
    dispose() {
      events.abort();
      resizer.disconnect();
      controls.removeEventListener("change", draw);
      controls.dispose();
      cancelAnimationFrame(frame);
      disposeModel(model);
      renderer.dispose();
    },
  };
}
