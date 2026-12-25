import { describe, expect, it } from "vitest";
import { SphereGeometry, Vector3 } from "three";
import { kidneyFrame, kidneyName, kidneyPart, renalSegments, segmentGaps } from "./outerKidneys";
import { crossing } from "./renalParts";
import { kidneyWords } from "./outerSteps";

/** Um rim de brinquedo: comprido para cima, chato de frente para trás. */
const ball = new SphereGeometry(1, 40, 30).attributes.position, points = Array.from({ length: ball.count }, (_, i) => new Vector3(ball.getX(i) * 0.028 + 0.06, ball.getY(i) * 0.052 + 1.11, ball.getZ(i) * 0.018 - 0.015));
const frame = kidneyFrame(points), owner = (x: number, y: number, z: number) => { const gaps = segmentGaps(frame, { x, y, z }); return renalSegments[gaps.indexOf(Math.min(...gaps))].name; };

describe("rins por fora", () => {
  it("acha o eixo comprido e o da frente pela forma do rim", () => {
    expect(frame.up.y).toBeGreaterThan(0.99);
    expect(frame.front.z).toBeGreaterThan(0.99);
    expect(frame.long).toBeCloseTo(0.052, 3);
  });
  it("divide a superfície em cinco segmentos, cada um no seu lugar", () => {
    expect(owner(0.06, 1.158, -0.015)).toBe("Segmento superior");
    expect(owner(0.06, 1.062, -0.015)).toBe("Segmento inferior");
    expect(owner(0.06, 1.125, 0.002)).toBe("Segmento anterior superior");
    expect(owner(0.06, 1.097, 0.002)).toBe("Segmento anterior inferior");
    expect(owner(0.06, 1.11, -0.032)).toBe("Segmento posterior");
    // Todo ponto tem um dono só, com distância negativa ou zero.
    for (const p of points) expect(Math.min(...segmentGaps(frame, p))).toBeLessThanOrEqual(1e-9);
  });
  it("todo nome de peça tem explicação, e os dois lados não se confundem", () => {
    for (const raw of ["Kidney.l", "Kidney.r", "Suprarenal gland.l", "Renal pelvis.r", "Ureter.l", "Urinary bladder", "Left renal artery", "Posterior branch of renal artery.r", "Right renal vein", "Abdominal aorta", "Inferior vena cava (abdominal part)", "Common iliac artery.l"]) expect(kidneyWords[kidneyName(raw)!], raw).toBeDefined();
    expect(kidneyName("Kidney.l")).toBe("Rim esquerdo");
    expect(kidneyName("Right renal vein")).toBe("Veia renal direita");
    expect(kidneyPart.test("Suprarenal gland.l")).toBe(false);
    for (const { name } of renalSegments) expect(kidneyWords[name]).toBeDefined();
  });
  it("o ureter cruza na frente da artéria ilíaca e volta ao caminho dele antes da bexiga", () => {
    for (const raw of ["Ureter.l", "Ureter.r"]) {
      expect(crossing(raw, -240)).toEqual([0, 0]);
      expect(crossing(raw, -420)).toEqual([0, 0]);
      expect(crossing(raw, -342)[0]).toBeGreaterThan(10);
      let before = crossing(raw, -250)[0];
      for (let y = -251; y > -420; y--) { const now = crossing(raw, y)[0]; expect(Math.abs(now - before)).toBeLessThan(0.75); before = now; }
    }
  });
});
