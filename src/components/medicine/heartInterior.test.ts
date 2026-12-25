import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Vector3 } from "three";
import { defaultCut, interiorField, interiorFlow, interiorName, interiorParts, interiorPath, interiorSpots, openingCut } from "./heartInterior";

const file = readFileSync("public" + interiorPath);
const gltf = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString("utf8")) as {
  nodes: { name: string; mesh: number }[];
  meshes: { primitives: { attributes: Record<string, number>; indices: number }[] }[];
  accessors: { count: number; min?: number[]; max?: number[] }[];
};
const triangles = gltf.nodes.reduce((sum, n) => sum + gltf.accessors[gltf.meshes[n.mesh].primitives[0].indices].count / 3, 0);
const move = (p: Vector3) => {
  const atrial = new Vector3(), ventricle = new Vector3();
  interiorField(p, atrial, ventricle, new Vector3(), new Vector3());
  return { atrial, ventricle };
};

describe("coração por dentro", () => {
  it("cada peça do arquivo tem nome, frase curta e fonte, e nenhuma ficha sobra", () => {
    expect(gltf.nodes.map((n) => n.name).sort()).toEqual(Object.keys(interiorParts).sort());
    for (const { name, note, source } of [...Object.values(interiorParts), ...interiorSpots]) {
      expect(name.length).toBeLessThan(34);
      expect(note.length, name).toBeLessThan(180);
      expect(source[1]).toMatch(/^https:\/\//);
    }
    for (const spot of interiorSpots) expect(interiorParts[spot.on]).toBeTruthy();
  });
  it("mostra um nome só para as cordas e para os papilares", () => {
    expect(interiorName("VH_F_chordae_mitral")).toBe(interiorName("VH_F_chordae_tricuspid"));
    expect(interiorName("VH_F_papillary_muscle_of_heart_ant")).toBe("Músculos papilares");
  });
  it("cabe num tablet comum", () => {
    expect(triangles).toBeLessThan(500_000);
    expect(file.length).toBeLessThan(2_500_000);
  });
  it("valvas e cordas trazem a abertura no arquivo; as paredes, não", () => {
    for (const n of gltf.nodes)
      expect("_OPEN" in gltf.meshes[n.mesh].primitives[0].attributes, n.name).toBe(/valve|chordae/.test(n.name));
  });
  it("a ponta quase não anda, e o plano das valvas desce para ela quando os ventrículos apertam", () => {
    const scale = 0.014025, at = (x: number, y: number, z: number) => new Vector3(x - 36.3, y - 444.05, z + 55.85).multiplyScalar(scale);
    const long = new Vector3(0.905, -0.313, 0.29).normalize();
    expect(move(at(98, 419, -37)).ventricle.length() / scale).toBeLessThan(1.5);
    expect(move(at(27, 440, -69)).ventricle.dot(long) / scale).toBeGreaterThan(6);
    // A face de dentro da parede anda mais que a de fora: a parede engrossa.
    const side = new Vector3(0, 1, 0).addScaledVector(long, -long.y).normalize(), mid = at(60, 432, -49);
    const inward = (mm: number) => -move(mid.clone().addScaledVector(side, mm * scale)).ventricle.dot(side);
    expect(inward(20)).toBeGreaterThan(inward(34));
  });
  it("o sangue pobre em oxigênio passa pelo lado direito e o rico pelo esquerdo", () => {
    expect(interiorFlow.filter((p) => p.kind === 1).map((p) => p.rich)).toEqual([false, true]);
    expect(interiorFlow.filter((p) => p.kind === 2).map((p) => p.rich)).toEqual([false, true]);
  });
  it("o corte de abertura é o que passa logo acima das valvas", () => {
    const scale = 0.014025, n = new Vector3(0.0101, 0.8505, 0.5258).normalize();
    const c = new Vector3(47.5 - 36.3, 427.1 - 444.05, -48.6 + 55.85).multiplyScalar(scale).dot(n);
    // Faixa do modelo ao longo do corte, em milímetros a partir do centro (scripts/coracao/faixa.py).
    expect(openingCut({ from: c + 86.1 * scale, to: c - 58.7 * scale })).toBe(defaultCut);
  });
});
