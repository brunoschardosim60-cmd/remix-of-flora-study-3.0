import * as T from "three";
import type { View } from "./deepComposite";
import { mix, smooth, type Kit } from "./deepKit";

export const fov = 30;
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

/** De onde se olha, em metros. A mesma pose serve a duas cenas ao mesmo tempo: é por isso que a de dentro cai no lugar certo da de fora. */
export type Pose = {
  q: T.Quaternion;
  /** Ponto no meio da tela, contando do ponto de chegada da cena. */
  aim: T.Vector3;
  /** Distância da câmera até ele e altura do que cabe na tela ali. */
  far: number; height: number;
  fov: number; aspect: number; view: T.PerspectiveCamera["view"];
};
export const distanceFor = (height: number, angle: number) => height / 2 / Math.tan(T.MathUtils.degToRad(angle / 2));

/** Uma escala montada: luz, neblina e câmera. O ponto de chegada fica sempre na origem da cena. */
export function stage(kit: Kit) {
  const scene = new T.Scene(), rig = new T.Group(), camera = new T.PerspectiveCamera(fov, 1, 0.01, 100);
  // O fundo é posto na hora de juntar as imagens: assim a cena de dentro nasce sem fundo próprio, sobre a de fora.
  const back = new T.Color(kit.back), haze = new T.Vector2();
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
  return {
    kit, camera, scene,
    /** Meio da peça, em metros contados da chegada: é para onde se olha na primeira parada. */
    middle: kit.middle ? new T.Vector3(...kit.middle).applyQuaternion(kit.root.quaternion).multiplyScalar(kit.unit) : new T.Vector3(),
    view(pose: Pose): View {
      const d = pose.far / kit.unit;
      camera.position.set(0, 0, d).applyQuaternion(pose.q).addScaledVector(pose.aim, 1 / kit.unit);
      camera.quaternion.copy(pose.q);
      rig.quaternion.copy(pose.q);
      camera.fov = pose.fov;
      camera.aspect = pose.aspect;
      camera.near = d * 0.03;
      camera.far = d * 6 + kit.haze * 4;
      lens(camera, pose);
      const fog = scene.fog as T.Fog;
      fog.near = d * 1.05 + kit.haze * 0.12;
      fog.far = d * 1.9 + kit.haze;
      return { scene, camera, focus: d, height: pose.height, back, fog: haze.set(fog.near, fog.far) };
    },
    dispose() {
      scene.clear();
      kit.dispose();
    },
  };
}
export type Stage = ReturnType<typeof stage>;
/** Deslocamento que os painéis pedem e as contas finais da câmera. */
export function lens(camera: T.PerspectiveCamera, { view: v }: Pick<Pose, "view">) {
  if (v?.enabled) camera.setViewOffset(v.fullWidth, v.fullHeight, v.offsetX, v.offsetY, v.width, v.height);
  else camera.clearViewOffset();
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}

/** Cada escala começa vista um pouco mais de longe do que a marca dela: a célula inteira aparece antes de se entrar nela. */
export const early = 0.15;
/** Altura real vista na posição `p` da régua (0 = superfície do corpo). As marcas seguem uma régua que multiplica. */
export function heightAt(marks: number[], p: number) {
  const at = p - early * smooth((p - 0.45) / 0.45), i = Math.min(marks.length - 2, Math.max(0, Math.floor(at)));
  return marks[i] * (marks[i + 1] / marks[i]) ** (at - i);
}

/** Perto da passagem a cena de dentro precisa estar pronta: antes disso o zoom espera por ela. */
export const seam = 0.12;
/** Até onde uma cena preenche a tela em volta do alvo, em alturas da marca dela, quando ninguém mediu. */
export const usual = 0.6;
export type Nest = {
  /** Cena em volta (0 é o corpo) e a que nasce dentro dela. */
  outer: number; inner?: number;
  /** Raio da janela em volta do alvo, em alturas de tela: é um tamanho real, por isso cresce junto com o zoom. */
  radius: number;
  /** De 0 a 1: a de dentro surgiu; o fundo dela entrou; ela já cobre tudo; a cor ainda segue a de fora. */
  birth: number; back: number; full: number; match: number;
  /** Desfoque da cena de fora, ampliada além do que ela mostra bem. */
  soften: number;
  /** Quanto a de dentro já tomou a tela: decide de quem são os nomes. */
  done: number;
};
const alone = (outer: number): Nest => ({ outer, radius: 0, birth: 0, back: 0, full: 0, match: 0, soften: 0, done: 0 });
/**
 * Quais cenas aparecem em `p` e com que tamanho. A de dentro nasce pequenina no alvo da de fora, na escala dela,
 * e cresce com o zoom até cobrir a tela sozinha; nada é trocado de repente.
 */
export function nest(p: number, height: number, marks: number[], halts: number[], reach: (scene: number) => number = () => usual): Nest {
  const count = marks.length - 1;
  for (let n = 0; n < count; n++) {
    // A parada de cada escala mostra só ela; a próxima começa a surgir logo depois.
    const start = n ? Math.max(n - 0.66, halts[n - 1] + 0.05) : -Infinity, end = n ? n + 0.34 : Math.min(0.34, halts[0] - 0.01);
    if (p < start) return alone(n);
    if (p >= end) continue;
    const base = (reach(n + 1) * marks[n]) / height, birth = smooth((base - 0.03) / 0.05) * (n ? smooth((p - start) / 0.13) : 1);
    if (birth <= 0) return alone(n);
    const radius = base * (1 + 1.2 * smooth((p - n + 0.02) / 0.24));
    return {
      outer: n, inner: n + 1, radius, birth,
      back: smooth((p - n - 0.02) / (end - n - 0.03)), full: smooth((p - n - 0.1) / (end - n - 0.1)),
      match: 1 - smooth((radius - 0.15) / 0.6), soften: 0.022 * smooth((radius - 0.15) / 0.6), done: smooth((radius - 0.3) / 0.4),
    };
  }
  return alone(count);
}
