import { describe, expect, it } from "vitest";
import * as T from "three";
import { microModel } from "./microModels";

function cell() {
  const parts: { mesh: T.Mesh; name: string; detail: string }[] = [];
  microModel("cell", (mesh, name, detail) => parts.push({ mesh, name, detail }));
  return parts;
}

describe("Célula · OpenStax 3.2 e 3.3", () => {
  it("tem as três famílias do citoesqueleto, centríolos, peroxissomos e poros nucleares", () => {
    const names = cell().map((p) => p.name);
    for (const n of ["Microtúbulos", "Filamentos intermediários", "Microfilamentos", "Centríolos", "Peroxissomos", "Poros nucleares", "Vesículas de secreção"])
      expect(names).toContain(n);
  });

  it("desenha duas membranas no núcleo e nas mitocôndrias", () => {
    const parts = cell();
    // Cada membrana é uma esfera fechada: duas esferas dão o dobro de vértices de uma.
    const sphere = new T.SphereGeometry(1, 24, 16).getAttribute("position").count;
    expect(parts.find((p) => p.name === "Envoltório nuclear")!.mesh.geometry.getAttribute("position").count).toBe(2 * sphere);
    expect(parts.find((p) => p.name === "Mitocôndrias")!.mesh.geometry.getAttribute("position").count).toBe(6 * sphere);
  });

  it("leva as vesículas do Golgi até a membrana e as achata na fusão", () => {
    const vesicles = cell().find((p) => p.name === "Vesículas de secreção")!.mesh as T.InstancedMesh;
    const m = new T.Matrix4(),
      p = new T.Vector3(),
      q = new T.Quaternion(),
      s = new T.Vector3();
    let flattened = false;
    for (let t = 0; t < 9; t += 0.1) {
      vesicles.userData.tick(0.1, t);
      for (let i = 0; i < vesicles.count; i++) {
        vesicles.getMatrixAt(i, m);
        m.decompose(p, q, s);
        // Dentro da célula em todo o caminho (elipsoide da membrana: 0,99 × 0,87 × 0,79).
        expect(Math.hypot(p.x / 0.99, p.y / 0.87, p.z / 0.79)).toBeLessThan(0.99);
        if (s.y < 0.4) flattened = true;
      }
    }
    expect(flattened).toBe(true);
  });
});
