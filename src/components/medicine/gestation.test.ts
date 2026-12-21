import { it, expect } from "vitest";
import { stage, milestones } from "./gestation";
import { fetalModel, skinCover, skinMaterial } from "./fetalModel";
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

it("cobre a pele com lanugo e verniz caseoso nas semanas descritas em OpenStax 28.3", () => {
  expect(skinCover(12).lanugo).toBe(0);
  expect(skinCover(20).lanugo).toBeGreaterThan(0.9);
  expect(skinCover(40).lanugo).toBeLessThan(skinCover(28).lanugo);
  expect(skinCover(14).vernix).toBe(0);
  expect(skinCover(30).vernix).toBeGreaterThan(0.4);
  expect(skinCover(30).fat).toBe(0);
  expect(skinCover(40).fat).toBe(1);
  const early = skinMaterial(12),
    late = skinMaterial(24);
  expect(early.sheen).toBe(0);
  expect(late.sheen).toBeGreaterThan(0.5);
  // O sombreador junta o verniz ao movimento do feto sem perder nenhum dos dois.
  const shader = { uniforms: {}, vertexShader: "#include <begin_vertex>\n#include <project_vertex>", fragmentShader: "#include <color_fragment>\n#include <roughnessmap_fragment>\n#include <lights_physical_fragment>" };
  const group = fetalModel(24);
  let flesh: { onBeforeCompile: (s: typeof shader, r: unknown) => void } | undefined;
  group.traverse((part) => {
    if (!flesh && part instanceof Mesh && (part.material as { sheen?: number }).sheen) flesh = part.material as never;
  });
  flesh!.onBeforeCompile(shader, null);
  expect(shader.fragmentShader).toContain("vernixPatch");
  expect(shader.vertexShader).toContain("flexClock");
  expect(shader.vertexShader).toContain("vSkin = position");
});
