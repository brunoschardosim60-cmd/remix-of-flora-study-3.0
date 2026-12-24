import * as T from "three";
import { distanceFor, lens, type Pose } from "./deepStage";

/**
 * Encaixe do tecido (cena 1) na superfície do corpo. As duas coisas são vistas pela mesma câmera, cada uma no seu espaço;
 * por isso o tecido acompanha o corpo como um adesivo: na mesma escala, no mesmo ponto e com a mesma inclinação.
 */
export type Graft = {
  /** Do espaço da cena para o do corpo, e a volta. */
  out: T.Quaternion; back: T.Quaternion;
  /** O ponto tocado: no corpo e na cena, em metros. */
  point: T.Vector3; skin: T.Vector3;
  /** Direção da fibra ou do vaso na tela, na chegada. */
  lean: number;
};
const up = new T.Vector3(0, 1, 0), front = new T.Vector3(0, 0, 1), zero = new T.Vector3(), clamp = T.MathUtils.clamp;

/** Giro da câmera do corpo ao chegar de frente para a superfície: a mesma conta de `near`, no atlas. */
export function arrival(normal: T.Vector3, now: T.Quaternion) {
  const ahead = new T.Vector3(0, 0, -1).applyQuaternion(now), yaw = Math.hypot(normal.x, normal.z) > 0.25 ? Math.atan2(-normal.x, -normal.z) : Math.atan2(ahead.x, ahead.z);
  const pitch = clamp(Math.asin(clamp(-normal.y, -1, 1)), -1, 1);
  ahead.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(zero, ahead, up));
}
/** Inclinação de um eixo do corpo na tela de uma câmera, em radianos. */
export function slant(axis: T.Vector3, camera: T.Quaternion) {
  const v = axis.clone().applyQuaternion(camera.clone().invert());
  if (Math.hypot(v.x, v.y) < 0.25) return 0;
  const a = Math.atan2(v.y, v.x);
  return a > Math.PI / 2 ? a - Math.PI : a <= -Math.PI / 2 ? a + Math.PI : a;
}
const euler = new T.Euler(0, 0, 0, "YXZ"), roll = new T.Quaternion();
/** Giro da câmera na cena: em volta, para cima e de lado. */
export const turned = (yaw: number, pitch: number, tilt: number, q = new T.Quaternion()) => q.setFromEuler(euler.set(-pitch, yaw, 0)).multiply(roll.setFromAxisAngle(front, -tilt));

/** `skin`: ponto da cena que fica no lugar tocado. `first`: giro com que a cena é vista na chegada. */
export function graft(spot: { point: T.Vector3; normal: T.Vector3; axis?: T.Vector3 }, camera: T.Quaternion, first: [yaw: number, pitch: number], skin: T.Vector3): Graft {
  const there = arrival(spot.normal, camera), lean = spot.axis ? slant(spot.axis, there) : 0, out = there.multiply(turned(first[0], first[1], lean).invert());
  return { out, back: out.clone().invert(), point: spot.point, skin, lean };
}
/** A câmera do corpo, vista do espaço da cena. */
export function fromBody(g: Graft, camera: T.PerspectiveCamera): Pose {
  const ahead = new T.Vector3(0, 0, -1).applyQuaternion(camera.quaternion), far = Math.max(1e-4, g.point.clone().sub(camera.position).dot(ahead));
  const aim = camera.position.clone().addScaledVector(ahead, far).sub(g.point).applyQuaternion(g.back).add(g.skin);
  return { q: g.back.clone().multiply(camera.quaternion), aim, far, height: 2 * far * Math.tan(T.MathUtils.degToRad(camera.fov / 2)), fov: camera.fov, aspect: camera.aspect, view: camera.view };
}
/** O contrário: põe uma câmera do corpo onde a pose da cena manda. */
export function toBody(g: Graft, pose: Pose, camera: T.PerspectiveCamera) {
  camera.quaternion.copy(g.out).multiply(pose.q);
  camera.position.set(0, 0, pose.far).applyQuaternion(camera.quaternion).add(pose.aim.clone().sub(g.skin).applyQuaternion(g.out)).add(g.point);
  camera.fov = pose.fov;
  camera.aspect = pose.aspect;
  camera.near = Math.min(0.002, pose.far * 0.35);
  camera.far = 12;
  lens(camera, pose);
  return camera;
}
export { distanceFor };
