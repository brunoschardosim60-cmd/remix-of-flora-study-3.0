import * as T from "three";
import { sheet, smooth } from "./lumenShapes";

/**
 * Colículo seminal: um morrinho redondo no meio da crista uretral, na parede de trás da uretra prostática.
 * No alto dele fica a fenda do utrículo; de cada lado dela, a abertura de um ducto ejaculatório.
 */
export const colliculus = { long: 0.3, wide: 0.2, tall: 0.2, /** Distância de cada ducto até o meio. */ duct: 0.085 };
/** Altura do morro no ponto (`a` ao longo do canal, `b` para o lado), sem as aberturas. */
const swell = (a: number, b: number) => colliculus.tall * (1 - Math.min(1, Math.hypot(a / colliculus.long, b / colliculus.wide)) ** 2.3);
const pit = (a: number, b: number) =>
  Math.max(
    Math.exp(-((a / 0.055) ** 2) - (b / 0.017) ** 2),
    ...[-1, 1].map((side) => Math.exp(-((a / 0.028) ** 2) - ((b - side * colliculus.duct) / 0.015) ** 2)),
  );

/** `root`: na parede de trás; `down`, ao longo do canal; `inward`, para o meio dele. */
export function colliculusShape(root: T.Vector3, down: T.Vector3, inward: T.Vector3, tint: string) {
  const lateral = new T.Vector3().crossVectors(down, inward).normalize(),
    body = new T.Color("#dd8d80"),
    edge = new T.Color(tint),
    dark = new T.Color("#3a0f0e");
  const at = (v: number, w: number): [number, number] => [colliculus.long * v * Math.cos(w * Math.PI * 2), colliculus.wide * v * Math.sin(w * Math.PI * 2)];
  return sheet(
    56,
    128,
    (v, w, out) => {
      const [a, b] = at(v, w);
      out.copy(root).addScaledVector(down, a).addScaledVector(lateral, b).addScaledVector(inward, swell(a, b) - 0.05 * pit(a, b));
    },
    (v, w, out) => {
      const [a, b] = at(v, w);
      out.copy(body).lerp(edge, smooth((v - 0.55) / 0.4)).lerp(dark, Math.min(1, 1.25 * pit(a, b)));
    },
  );
}
