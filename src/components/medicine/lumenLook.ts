import * as T from "three";
import { smooth } from "./lumenShapes";

/** Altura do olhar de quem está virado para a frente do corpo: 0 no horizonte, 90 graus para cima. */
export const riseOf = (v: T.Vector3) => Math.atan2(v.y, v.z);

/**
 * Quem entra pela boca olha para a garganta; o nariz fica atrás e acima. Para vê-lo, a cabeça primeiro se ergue e depois
 * se vira, com o alto da pessoa sempre em cima. Uma volta só para cima mostraria o nariz de cabeça para baixo.
 * `weight` vai de 0 (olhando o caminho) a 1 (olhando para a frente do corpo, na altura `rise`).
 */
export function lookBehind(look: T.Vector3, rise: number, weight: number) {
  // 0 olhando para a nuca, -90 graus olhando para baixo.
  const from = Math.atan2(look.y, -look.z),
    head = (turn: number, height: number) => new T.Quaternion().setFromEuler(new T.Euler(height, turn, 0, "YXZ")),
    lift = smooth(weight / 0.65),
    turn = smooth((weight - 0.2) / 0.8);
  return head(Math.PI * turn, from + (rise - from) * lift).multiply(head(0, from).invert());
}
