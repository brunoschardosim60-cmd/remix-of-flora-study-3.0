import { it, expect } from "vitest";
import { stage, milestones } from "./gestation";
import { fetalModel } from "./fetalModel";
import { Mesh } from "three";

it("respeita a idade obstétrica e a transição para o período fetal", () => {
  expect(milestones).toHaveLength(40);
  expect(stage(NaN).week).toBe(1);
  expect(stage(42).week).toBe(40);
  expect(stage(10).phase).toBe("Embrião");
  expect(stage(11).phase).toBe("Feto");
  expect(stage(14).trimester).toBe(2);
  expect(stage(28).trimester).toBe(3);
});
it("gera uma cena válida em todas as semanas e sem embrião na primeira", () => {
  for (let week = 1; week <= 40; week++) {
    const group = fetalModel(week);
    expect(group.children.length > 0).toBe(week > 1);
    group.traverse((part) => {
      if (part instanceof Mesh) {
        const pos = part.geometry.attributes.position;
        if (!Number.isFinite(part.position.length()) || !pos.array.every(Number.isFinite))
          throw Error("Geometria inválida na semana " + week);
        part.geometry.dispose();
        part.material.dispose();
      }
    });
  }
}, 20000);
