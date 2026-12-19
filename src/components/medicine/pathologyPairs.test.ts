import { describe, expect, it } from "vitest";
import { Mesh } from "three";
import { medicalPathologies } from "@/lib/medicalPathology";
import { pathologyPair } from "./pathologyPairs";
describe("Comparação de tecidos", () => {
  for (const { id } of medicalPathologies)
    it(id, () => {
      const signatures = [false, true].map((changed) => {
        const pair = pathologyPair(id, changed);
        try {
          const meshes = pair.root.children as Mesh[];
          expect(meshes.length).toBeGreaterThan(0);
          for (const mesh of meshes) {
            expect(mesh.name).toBeTruthy();
            expect(mesh.geometry.attributes.position.array.every(Number.isFinite)).toBe(true);
          }
          const frames = [0, 1.5, 3.14, 6.28].map((phase) => {
            pair.tick(phase);
            pair.root.updateMatrixWorld(true);
            return meshes.flatMap((m) => m.matrixWorld.elements);
          });
          expect(frames.every((f) => f.every(Number.isFinite))).toBe(true);
          if (["brain", "heart", "lungs"].includes(id)) expect(frames[0]).not.toEqual(frames[1]);
          return meshes.map((m) => [m.name, m.scale.x]);
        } finally {
          pair.dispose();
        }
      });
      expect(signatures[0]).not.toEqual(signatures[1]);
    });
});
