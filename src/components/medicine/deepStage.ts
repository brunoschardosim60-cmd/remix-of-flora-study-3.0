import * as T from "three";
import type { View } from "./deepComposite";
import { mix, smooth, type Kit } from "./deepKit";

export const fov = 30;
const half = Math.tan(T.MathUtils.degToRad(fov / 2));
/** Posições da câmera ao longo da viagem: onde na régua, giro e inclinação. */
export type Look = [at: number, yaw: number, pitch: number][];

export function lookAt(track: Look, p: number): [number, number] {
  if (p <= track[0][0]) return [track[0][1], track[0][2]];
  for (let i = 1; i < track.length; i++) {
    const a = track[i - 1], b = track[i];
    if (p <= b[0]) {
      const k = smooth((p - a[0]) / (b[0] - a[0]));
      return [mix(a[1], b[1], k), mix(a[2], b[2], k)];
    }
  }
  const last = track[track.length - 1];
  return [last[1], last[2]];
}

/** Uma escala montada: luz, neblina e câmera. O ponto de chegada fica sempre na origem da cena. */
export function stage(kit: Kit) {
  const scene = new T.Scene(), rig = new T.Group(), camera = new T.PerspectiveCamera(fov, 1, 0.01, 100);
  const back = new T.Color(kit.back);
  scene.background = back;
  scene.fog = new T.Fog(back, 1, 10);
  const lamp = (color: string, power: number, ...at: [number, number, number]) => {
    const l = new T.DirectionalLight(color, power);
    l.position.set(...at);
    rig.add(l, l.target);
  };
  // A luz principal vem de cima e um pouco da direita: é para lá que o corte fica virado.
  lamp("#fff0e2", 2.9, 0.9, 3.0, 3.8);
  lamp("#ffe6d6", 1.0, -3.2, 1.2, 2.4);
  lamp("#9fdcff", 1.5, 3.4, 0.8, -2.6);
  lamp("#ffc8b4", 0.7, 1.8, -2.6, 1.2);
  rig.add(new T.HemisphereLight("#fff6ee", "#7a5a5c", 0.95));
  scene.add(rig, kit.root);
  const turn = new T.Euler(0, 0, 0, "YXZ"), q = new T.Quaternion(), roll = new T.Quaternion(), front = new T.Vector3(0, 0, 1), spot = new T.Vector3();
  return {
    kit, camera, scene,
    /** `height`: altura real, em metros, do que cabe na tela. `whole`: 1 mira no meio da peça, 0 na chegada. */
    view(height: number, yaw: number, pitch: number, tilt: number, body: { aspect: number; view: T.PerspectiveCamera["view"] }, whole = 0): View {
      const d = height / kit.unit / (2 * half);
      turn.set(-pitch, yaw, 0);
      q.setFromEuler(turn);
      if (kit.middle && whole) spot.set(...kit.middle).applyQuaternion(kit.root.quaternion).multiplyScalar(whole);
      else spot.set(0, 0, 0);
      camera.position.set(0, 0, d).applyQuaternion(q).add(spot);
      camera.quaternion.copy(q).multiply(roll.setFromAxisAngle(front, -tilt));
      rig.quaternion.copy(camera.quaternion);
      camera.aspect = body.aspect;
      camera.near = d * 0.03;
      camera.far = d * 6 + kit.haze * 4;
      if (body.view?.enabled) {
        const v = body.view;
        camera.setViewOffset(v.fullWidth, v.fullHeight, v.offsetX, v.offsetY, v.width, v.height);
      } else camera.clearViewOffset();
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      const fog = scene.fog as T.Fog;
      fog.near = d * 1.05 + kit.haze * 0.12;
      fog.far = d * 1.9 + kit.haze;
      return { scene, camera, focus: d };
    },
    dispose() {
      scene.clear();
      kit.dispose();
    },
  };
}
export type Stage = ReturnType<typeof stage>;

/** Cada escala começa vista um pouco mais de longe do que a marca dela: a célula inteira aparece antes de se entrar nela. */
const early = 0.15;
/** Altura real vista na posição `p` da régua (0 = superfície do corpo). As marcas seguem uma régua que multiplica. */
export function heightAt(marks: number[], p: number) {
  const at = p - early * smooth((p - 0.45) / 0.45), i = Math.min(marks.length - 2, Math.max(0, Math.floor(at)));
  return marks[i] * (marks[i + 1] / marks[i]) ** (at - i);
}
/** Quais escalas aparecem em `p` e quanto a de dentro já cobriu a de fora. */
export const seam = 0.16;
export function shown(p: number, count: number, first = 0.3): { outer: number; inner?: number; blend: number } {
  if (p < first) return { outer: 0, inner: p > 0 ? 1 : undefined, blend: smooth(p / first) };
  const n = Math.round(p);
  if (n >= 1 && n < count && Math.abs(p - n) < seam) return { outer: n, inner: n + 1, blend: smooth((p - n + seam) / (2 * seam)) };
  return { outer: Math.min(count, Math.floor(p) + 1), blend: 0 };
}
