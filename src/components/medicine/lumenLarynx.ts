import * as T from "three";
import { glottisRadius } from "./lumenRoutes";
import { mix, sheet, smooth } from "./lumenShapes";

/**
 * Entrada da laringe vista da garganta: um colar que sobressai na parede da frente. A borda são as pregas ariepiglóticas,
 * mais baixa atrás, com dois botões (as cartilagens aritenóideas). Dentro ficam as pregas vocais, com a mesma fenda da via aérea.
 * O espaço que sobra de cada lado, entre o colar e a parede da faringe, é o recesso piriforme.
 */
const SIDE = 0.74,
  DEEP = 0.62,
  MIDDLE = 0.56;
/** Altura da borda no ângulo `phi` (0 na frente): distância para baixo a partir da raiz da epiglote. */
const rimAt = (phi: number) => {
  const back = (1 - Math.cos(phi)) / 2,
    away = Math.abs(Math.atan2(Math.sin(phi - Math.PI), Math.cos(phi - Math.PI)));
  return 0.04 + 0.62 * back - 0.13 * Math.exp(-(((away - 0.42) / 0.2) ** 2));
};
const GLOTTIS = 1.45,
  END = 1.75;

/** `root`: ponto da parede da frente; `down`, para onde o caminho segue; `back`, para o centro da garganta. */
export function larynxCollar(root: T.Vector3, down: T.Vector3, back: T.Vector3) {
  const lateral = new T.Vector3().crossVectors(down, back).normalize();
  const mucosa = new T.Color("#d98a86"),
    pale = new T.Color("#e6aa9d"),
    cord = new T.Color("#e8c4b2"),
    red = new T.Color("#b95f5c"),
    dark = new T.Color("#1a0908");
  const outer = (d: number) => 1 - 0.55 * smooth((d - 1.4) / 1.1);
  return sheet(
    72,
    80,
    (v, w, out) => {
      const phi = w * Math.PI * 2,
        rim = rimAt(phi),
        s = Math.sin(phi),
        c = Math.cos(phi);
      const place = (side: number, deep: number, d: number) => out.copy(root).addScaledVector(lateral, side * s).addScaledVector(back, MIDDLE - deep * c).addScaledVector(down, d);
      if (v < 0.42) {
        // Lado de fora, de baixo para cima. Embaixo ele se perde na parede da frente: ali está a cartilagem cricóidea.
        const d = mix(2.5, rim + 0.07, v / 0.42),
          k = outer(d);
        place(SIDE * k, DEEP * k, d);
        out.addScaledVector(back, -0.25 * (1 - k));
      } else if (v < 0.52) {
        const a = ((v - 0.42) / 0.1) * Math.PI,
          thick = 0.075 * (1 - Math.cos(a));
        place(SIDE - thick, DEEP - thick, rim + 0.07 - 0.075 * Math.sin(a));
      } else {
        const d = mix(rim + 0.07, END, (v - 0.52) / 0.48),
          fall = smooth((d - rim) / 0.9),
          folds = Math.exp(-(((d - GLOTTIS) / 0.16) ** 2)),
          vestibular = 0.24 * Math.exp(-(((d - GLOTTIS + 0.32) / 0.11) ** 2));
        const side = mix(SIDE - 0.15, 0.46, fall) * (1 - vestibular),
          deep = mix(DEEP - 0.15, 0.43, fall) - 0.1 * smooth((d - GLOTTIS - 0.05) / 0.2);
        const rho = 1 / Math.hypot(s / side, c / deep),
          r = mix(rho, Math.min(rho, glottisRadius(phi, 0.46, 0.42)), folds);
        out.copy(root).addScaledVector(lateral, r * s).addScaledVector(back, MIDDLE - r * c).addScaledVector(down, d);
      }
    },
    (v, w, out) => {
      const phi = w * Math.PI * 2;
      if (v < 0.52) return void out.copy(mucosa).lerp(pale, 0.55 * smooth((v - 0.3) / 0.14));
      const d = mix(rimAt(phi) + 0.07, END, (v - 0.52) / 0.48);
      out.copy(pale).lerp(red, 0.45 * smooth((d - rimAt(phi)) / 0.6)).lerp(cord, Math.exp(-(((d - GLOTTIS) / 0.1) ** 2)));
      out.lerp(dark, smooth((d - GLOTTIS - 0.05) / 0.22));
    },
  );
}
