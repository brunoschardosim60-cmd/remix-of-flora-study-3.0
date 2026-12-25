import * as T from "three";
import { describe, expect, it } from "vitest";
import { passClock } from "./anatomyMotion";
import { behindWall, bodyPassage, mealTimes, middle } from "./bodyPassage";

const box = (raw: string, [x, y, z]: number[], [w, h, d]: number[]) => {
  const mesh = new T.Mesh(new T.BoxGeometry(w, h, d, 6, 6, 6));
  mesh.position.set(x, y, z);
  mesh.updateMatrixWorld();
  return { raw, mesh };
};
// Lugares aproximados do corpo do atlas, em metros.
const gut = [
  box("Tongue", [0, 1.52, 0.05], [0.034, 0.043, 0.056]), box("Oesophagus", [0.004, 1.335, -0.01], [0.027, 0.28, 0.05]), box("Stomach", [0.038, 1.166, 0.036], [0.134, 0.125, 0.105]),
  box("Duodenum", [-0.017, 1.094, 0.03], [0.098, 0.098, 0.05]), box("Jejunum", [0.014, 1.045, 0.05], [0.17, 0.09, 0.06]), box("Ileum", [0.004, 0.955, 0.045], [0.178, 0.15, 0.06]), box("Caecum", [-0.088, 0.947, 0.012], [0.052, 0.05, 0.05]), box("Ascending colon", [-0.088, 1.043, 0.015], [0.052, 0.14, 0.056]),
  box("Transverse colon", [0.006, 1.1, 0.043], [0.186, 0.068, 0.075]), box("Descending colon", [0.09, 1.05, 0.01], [0.044, 0.165, 0.05]), box("Sigmoid colon", [0.035, 0.915, -0.01], [0.115, 0.09, 0.09]), box("Rectum and anal canal", [0.004, 0.865, -0.047], [0.061, 0.12, 0.05]),
];

describe("o que passa pelo corpo em movimento", () => {
  it("leva o alimento de órgão em órgão, sem saltos, da boca ao fim do intestino", () => {
    const passage = bodyPassage();
    passage.build("gut", false, gut);
    const at = (t: number) => (passage.tick(t, 1, true, 1), new T.Vector3(passClock.at.x, passClock.at.y, passClock.at.z));
    const inside = (raw: string, t: number) => new T.Box3().setFromObject(gut.find((p) => p.raw === raw)!.mesh).expandByScalar(0.012).containsPoint(at(t));
    const halfway = (a: number, b: number) => (a + b) / 2;
    expect(inside("Oesophagus", halfway(mealTimes.mouth, mealTimes.oesophagus))).toBe(true);
    expect(inside("Stomach", halfway(mealTimes.oesophagus, mealTimes.stomach))).toBe(true);
    expect(inside("Duodenum", halfway(mealTimes.stomach, mealTimes.duodenum))).toBe(true);
    expect(inside("Jejunum", mealTimes.duodenum + 0.03)).toBe(true);
    expect(inside("Ileum", mealTimes.small - 0.03)).toBe(true);
    expect(inside("Ascending colon", halfway(mealTimes.small, mealTimes.ascending))).toBe(true);
    expect(inside("Transverse colon", halfway(mealTimes.ascending, mealTimes.transverse))).toBe(true);
    expect(inside("Descending colon", halfway(mealTimes.transverse, mealTimes.descending))).toBe(true);
    expect(inside("Sigmoid colon", halfway(mealTimes.descending, mealTimes.sigmoid))).toBe(true);
    expect(inside("Rectum and anal canal", halfway(mealTimes.sigmoid, mealTimes.end))).toBe(true);
    let before = at(0);
    for (let t = 0.001; t < 1; t += 0.001) {
      const now = at(t);
      expect(now.distanceTo(before), "em " + t.toFixed(3)).toBeLessThan(0.014);
      before = now;
    }
    passage.dispose();
  });

  it("solta a parede quando o sistema não é o digestório ou falta uma peça", () => {
    const passage = bodyPassage();
    passage.build("gut", false, gut.slice(1));
    passage.tick(0.5, 1, true, 1);
    expect(passClock.at.w).toBe(0);
    expect(passage.root.children.some((c) => c.visible)).toBe(false);
    passage.build("heart", false, gut);
    passage.tick(0.5, 1, true, 1);
    expect(passage.root.children.some((c) => c.visible)).toBe(false);
    passage.dispose();
  });

  it("esconde o que fica atrás de outro órgão e não deixa o alimento maior que o tubo", () => {
    const passage = bodyPassage();
    passage.build("gut", false, gut);
    const [ghost, bolus] = passage.root.children as T.InstancedMesh[];
    expect((bolus.material as T.Material).depthTest).toBe(true);
    expect((ghost.material as T.Material).depthFunc).toBe(T.GreaterDepth);
    const m = new T.Matrix4(), size = new T.Vector3();
    for (let t = 0.02; t < 1; t += 0.01) {
      passage.tick(t, 1, true, 1.7);
      const wall = bolus.geometry.getAttribute("wall");
      for (let k = 0; k < bolus.count; k++) {
        bolus.getMatrixAt(k, m);
        expect(size.setFromMatrixScale(m).x).toBeLessThan(wall.getX(k));
      }
    }
    passage.dispose();
  });

  it("mostra o alimento por trás da parede do órgão, com a borda desfeita", () => {
    const passage = bodyPassage(), paint = (passage.root.children[1] as T.InstancedMesh).material as T.Material;
    const lib = T.ShaderLib.standard, shader = { uniforms: {} as Record<string, unknown>, vertexShader: lib.vertexShader, fragmentShader: lib.fragmentShader };
    paint.onBeforeCompile(shader as never, undefined as never);
    expect(shader.vertexShader).toContain("attribute float wall;");
    expect(shader.vertexShader).toContain("vDeep = smoothstep");
    expect(shader.fragmentShader).toContain("diffuseColor.a *= smoothstep");
    expect(shader.uniforms.organ).toBeDefined();
    expect(paint.transparent).toBe(true);
    expect(behindWall(new T.MeshStandardMaterial())).toBeInstanceOf(T.MeshStandardMaterial);
    passage.dispose();
  });

  it("acha o meio do tubo no sentido pedido", () => {
    const line = middle(gut[1].mesh, "y", -1, 6);
    expect(line[0].y).toBeGreaterThan(line[line.length - 1].y);
    for (const p of line) expect(Math.abs(p.x - 0.004)).toBeLessThan(0.005);
  });
});
