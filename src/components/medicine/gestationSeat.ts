import { MathUtils, Vector3, type Object3D } from "three";

/** A boca de baixo do colo, que coincide com a entrada da vagina, e a de cima (medidas nas bordas de VH_F_cervix e Flora_vagina). */
const mouth = new Vector3(-0.0113, 0.0158, -0.0823), rim = new Vector3(-0.0113, 0.027, -0.0668);
/** No modelo, de um corpo sem gravidez, o colo aponta para a frente. Aqui ele fica em pé, embaixo do útero que cresceu. */
const UPRIGHT = -0.96;
const xAxis = new Vector3(1, 0, 0);
export const neckTop = rim.clone().sub(mouth).applyAxisAngle(xAxis, UPRIGHT).add(mouth);
/** Põe o colo em pé a partir da semana em que a parede do útero grávido aparece. */
export function placeCervix(mesh: Object3D, week: number) {
  const turn = week < 5 ? 0 : UPRIGHT;
  mesh.rotation.x = turn;
  mesh.position.copy(mouth).applyAxisAngle(xAxis, turn).negate().add(mouth);
}
/** Cantos do útero não grávido, onde as tubas se prendem (medidos nos istmos das tubas). */
export const horns = { L: new Vector3(0.0125, 0.043, -0.04), R: new Vector3(-0.0395, 0.042, -0.0405) };
export const WALL = [0.95, 1.11, 0.91] as const;

/**
 * Lugar e tamanho do útero em cada semana. O colo fica preso na pelve;
 * é o corpo do útero que cresce para cima e para a frente a partir dele.
 */
export function uterusSeat(week: number, out = new Vector3()) {
  const progress = Math.max(0, (week - 4) / 36), growth = Math.max(0, (week - 10) / 30), radius = 0.033 + 0.125 * progress ** 1.28;
  if (week < 5) return { radius, center: out.set(-0.012, 0.035 + (radius - 0.033) * 1.09, -0.05) };
  const lean = 0.97, touch = neckTop.z + Math.sqrt(1 - lean * lean) * WALL[2] * radius;
  return { radius, center: out.set(neckTop.x, neckTop.y + lean * WALL[1] * radius, touch + growth * 0.075) };
}
/** Estica a parede em direção ao colo, em forma de pera: `v` está na escala do útero e muda no lugar. */
export function drawToNeck(v: Vector3, neck: Vector3, reach = 1) {
  const long = neck.length(), size = v.length();
  if (!size || !long) return v;
  const angle = Math.acos(MathUtils.clamp(v.dot(neck) / (size * long), -1, 1));
  const pull = 0.62 * Math.exp(-angle / 0.16) + 0.38 * Math.exp(-((angle / 0.42) ** 2));
  return v.multiplyScalar(1 + ((long * reach) / size - 1) * pull);
}
/** Quanto a tuba e o ovário de um lado andam para continuar presos ao canto do útero que cresceu. */
export function hornShift(side: "L" | "R", week: number, out = new Vector3()) {
  const { radius, center } = uterusSeat(week, out), s = side === "L" ? 1 : -1;
  return out.set(center.x + s * WALL[0] * 0.955 * radius, center.y + 0.32 * radius, center.z).sub(horns[side]);
}
