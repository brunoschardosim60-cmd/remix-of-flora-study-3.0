import { it, expect } from "vitest";
import { destinations, lessons, stops, type Destination, type Lesson } from "./journeyData";
import { makeMicro } from "./journeyMicro";
import { Mesh } from "three";

it("mantém a passagem pulmonar antes dos quatro destinos sistêmicos", () => {
  for (const dest of Object.keys(destinations) as Destination[])
    for (const lesson of Object.keys(lessons) as Lesson[]) {
      const route = stops(dest, lesson);
      expect(route).toHaveLength(10);
      expect(route.map((x) => x[0]).slice(1, 6)).toEqual([
        "Veia cava inferior",
        "Coração direito",
        "Circulação pulmonar",
        "Coração esquerdo",
        "Aorta",
      ]);
      expect(route[7][0]).toBe(destinations[dest][0]);
      expect(route[9][0]).toBe(lessons[lesson].title);
    }
});
it("mantém um único processo ampliado visível ao avançar ou voltar", async () => {
  const scene = await makeMicro();
  const [cell, ribo, germ, virus] = scene.layers.children;
  for (const lesson of Object.keys(lessons) as Lesson[]) {
    for (const t of [0, 0.25, 0.5, 0.75, 0.999, 0.33]) {
      scene.update(9, lesson, t);
      expect(scene.layers.children.filter((c) => c.visible)).toEqual([
        { translation: ribo, bacteria: germ, virus }[lesson],
      ]);
      expect(Number.isFinite(scene.anchor.length())).toBe(true);
    }
    scene.update(8, lesson, 0);
    expect(cell.visible).toBe(true);
    expect(scene.layers.children.filter((c) => c.visible)).toHaveLength(1);
  }
  scene.update(7, "virus", 0.7);
  expect(scene.layers.visible).toBe(false);
  scene.layers.traverse((m) => {
    if (m instanceof Mesh) {
      m.geometry.dispose();
      m.material.dispose();
    }
  });
});
