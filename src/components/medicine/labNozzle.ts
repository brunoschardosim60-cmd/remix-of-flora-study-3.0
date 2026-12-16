import {
  Group,
  Mesh,
  MeshStandardMaterial,
  MeshBasicMaterial,
  CylinderGeometry,
  TorusGeometry,
  Raycaster,
  PerspectiveCamera,
  Vector2,
  Vector3,
} from "three";
import type { Suction } from "./labRunoff";

export function aspirator(camera: PerspectiveCamera, canvas: HTMLCanvasElement) {
  const root = new Group();
  const tip = new Mesh(
    new CylinderGeometry(0.021, 0.034, 0.62, 24, 1, true),
    new MeshStandardMaterial({ color: "#a3c4ce", metalness: 0.35, roughness: 0.26, side: 2 }),
  );
  const rim = new Mesh(new TorusGeometry(0.022, 0.003, 8, 24), new MeshStandardMaterial({ color: "#ecfaff" }));
  const ring = new Mesh(
    new TorusGeometry(0.15, 0.003, 6, 56),
    new MeshBasicMaterial({ color: "#a2ecd3", transparent: true, opacity: 0.82, depthTest: false }),
  );
  ring.renderOrder = 11;
  root.add(tip, rim, ring);
  root.visible = false;
  const cast = new Raycaster();
  let current: Suction | undefined;
  function position(x: number, y: number, hit?: Vector3) {
    const rect = canvas.getBoundingClientRect();
    cast.setFromCamera(
      new Vector2((2 * (x - rect.left)) / rect.width - 1, 1 - (2 * (y - rect.top)) / rect.height),
      camera,
    );
    const depth = hit ? hit.distanceTo(camera.position) : camera.position.length();
    const scale = Math.max(
      0.16,
      Math.min(1.5, (2 * depth * Math.tan((camera.fov * Math.PI) / 360) * 256) / rect.height),
    );
    const point = cast.ray.at(Math.max(0.02, depth - 0.046 * scale), new Vector3());
    root.position.copy(point);
    root.quaternion.copy(camera.quaternion);
    root.scale.setScalar(scale);
    tip.rotation.set(0, 0, 0.65);
    tip.rotateX(-0.72);
    tip.position.set(0, -0.31, 0).applyQuaternion(tip.quaternion);
    rim.quaternion.copy(tip.quaternion);
    rim.rotateX(Math.PI / 2);
    root.visible = true;
    current = { point, ray: cast.ray, radius: 0.15 * scale, end: depth + 0.29 * scale };
  }
  function stop() {
    root.visible = false;
    current = undefined;
  }
  function dispose() {
    for (const m of [tip, rim, ring]) {
      m.geometry.dispose();
      m.material.dispose();
    }
  }
  return { root, position, stop, dispose, get: () => current };
}
