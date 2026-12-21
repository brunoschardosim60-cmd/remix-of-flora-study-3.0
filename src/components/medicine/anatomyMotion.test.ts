import { describe, expect, it } from "vitest";
import { activity, atrialKick, heartShape, heartShift } from "./anatomyMotion";

const mid = heartShape.ventricles.map((v, i) => (v + heartShape.atria[i]) / 2) as [number, number, number];
const length = (v: readonly number[]) => Math.hypot(...v);

describe("batimento do corpo em movimento", () => {
  it("move junto o que se toca: coronária, parede e começo dos vasos não se separam", () => {
    // Superfícies que se tocam (0,2 mm) continuam a menos de 0,1 mm em qualquer fase. Antes, cada peça tinha o
    // seu próprio movimento e a coronária ficava até ~1 cm fora da parede do ventrículo na ejeção.
    let touching = 0, stretch = 0;
    for (let k = 0; k < 600; k++) {
      const a = [0, 1, 2].map((i) => mid[i] + Math.sin(k * (1.3 + i) + i) * 0.12) as [number, number, number];
      const b = [a[0] + 0.00012, a[1] - 0.0001, a[2] + 0.00011] as [number, number, number];
      const c = [a[0] + 0.01, a[1], a[2]] as [number, number, number];
      for (const [pump, atrial] of [[1, 0], [0, 1], [0.6, 0.4], [1, 1]]) {
        const da = heartShift(a, pump, atrial), db = heartShift(b, pump, atrial), dc = heartShift(c, pump, atrial);
        touching = Math.max(touching, length(da.map((v, i) => v - db[i])));
        stretch = Math.max(stretch, length(da.map((v, i) => v - dc[i])) / 0.01);
      }
    }
    expect(touching).toBeLessThan(0.0001);
    // E o tecido estica sem rasgar: no máximo 60% num trecho de 1 cm.
    expect(stretch).toBeLessThan(0.6);
  });

  it("contrai o coração e deixa parado o que fica longe dele", () => {
    const apex = [heartShape.ventricles[0] + 0.03, heartShape.ventricles[1] - 0.04, heartShape.ventricles[2] + 0.02] as const;
    const squeeze = heartShift(apex, 1, 0);
    // O ápice vai em direção ao centro dos ventrículos.
    expect(squeeze[1]).toBeGreaterThan(0.004);
    expect(length(heartShift(apex, 0, 0))).toBe(0);
    // Aorta abdominal e carótida: a mais de 12 cm do coração, nada se move.
    expect(length(heartShift([0.02, 1.1, 0.05], 1, 1))).toBe(0);
    expect(length(heartShift([0.03, 1.5, 0.04], 1, 1))).toBe(0);
  });

  it("contrai os átrios no fim do enchimento, antes da contração dos ventrículos (OpenStax 19.3)", () => {
    // Linha do tempo: 0–0,25 enchimento, 0,25–0,5 contração isovolumétrica, 0,5–0,75 ejeção.
    expect(atrialKick(0.05)).toBe(0);
    expect(atrialKick(0.22)).toBeGreaterThan(0.9);
    expect(atrialKick(0.4)).toBe(0);
    expect(atrialKick(0.6)).toBe(0);
  });

  it("faz veias e artérias perto do coração acompanharem o batimento", () => {
    expect(activity("Coronary sinus", "vascular")).not.toBe(0);
    expect(activity("Superior vena cava", "vascular")).not.toBe(0);
    expect(activity("Femur", "skeletal")).toBe(0);
  });
});
