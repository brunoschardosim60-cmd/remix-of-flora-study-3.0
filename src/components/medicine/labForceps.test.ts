import { describe, expect, it } from "vitest";
import { Mesh, PlaneGeometry, Vector3 } from "three";
import { incise } from "./labIncision";
import { pathsFor } from "./labBleeding";
import { pinchWeights } from "./labForceps";

function cutPlane() {
  const plane = new PlaneGeometry(2, 2, 44, 44);
  return incise(plane, {
    points: [new Vector3(0.015, 0.73, 0), new Vector3(0.015, -0.73, 0)],
    toward: new Vector3(0, 0, 1),
  })!;
}

describe("pinça e sangramento ilustrativo", () => {
  it("aplica a tração apenas ao lado alcançável da incisão", () => {
    const g = cutPlane();
    const pos = g.attributes.position;
    const pull = g.morphAttributes.position.at(-1)!;
    const edges: [number, number][] = g.userData.edges;
    const vertex = edges.flat().find((i) => Math.abs(pos.getY(i)) < 0.03 && pull.getX(i) > 0)!;
    const weights = pinchWeights(g, [vertex], new Vector3().fromBufferAttribute(pos, vertex), 0.28);
    expect(weights.length).toBeGreaterThan(5);
    expect(weights[0].weight).toBe(1);
    expect(weights.every((w) => w.rest.x >= 0.0149)).toBe(true);
    expect(weights.some((w) => w.weight < 0.1)).toBe(true);
  });
  it("mantém os caminhos das gotas em arestas adjacentes e descendentes", () => {
    const g = cutPlane();
    const paths = pathsFor(new Mesh(g), g.userData.edges);
    const pos = g.attributes.position;
    expect(paths.length).toBeGreaterThan(0);
    const edges = new Set<string>();
    for (let i = 0; i < g.index!.count; i += 3) {
      const tri = [0, 1, 2].map((j) => g.index!.getX(i + j));
      tri.forEach((a) => tri.forEach((b) => edges.add(a + "/" + b)));
    }
    for (const path of paths)
      for (let j = 1; j < path.length; j++) {
        expect(edges.has(path[j - 1] + "/" + path[j])).toBe(true);
        expect(pos.getY(path[j])).toBeLessThan(pos.getY(path[j - 1]));
      }
  });
});
