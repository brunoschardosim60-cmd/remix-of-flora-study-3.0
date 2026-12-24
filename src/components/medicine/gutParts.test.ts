import { describe, expect, it } from "vitest";
import { CatmullRomCurve3, Group, Mesh, TubeGeometry, Vector3, type BufferGeometry } from "three";
import { cutGut, slice } from "./gutParts";
import { mapPlates } from "./lumenMapData";
import { smallBowel } from "./gutPath";

const tube = (spots: number[][], radius = 0.01) => new Mesh(new TubeGeometry(new CatmullRomCurve3(spots.map(([x, y, z]) => new Vector3(x, y, z))), 20 * spots.length, radius, 10));
const area = (geometry: BufferGeometry) => {
  const { position } = geometry.attributes, index = geometry.index!, [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
  let sum = 0;
  for (let k = 0; k < index.count; k += 3) {
    [a, b, c].forEach((v, j) => v.fromBufferAttribute(position, index.getX(k + j)));
    sum += b.sub(a).cross(c.sub(a)).length() / 2;
  }
  return sum;
};
const range = (geometry: BufferGeometry, axis: "x" | "y") => { geometry.computeBoundingBox(); const { min, max } = geometry.boundingBox!; return [min[axis], max[axis]]; };

describe("partes do intestino", () => {
  it("corta o tubo no lugar pedido, sem perder nem repetir parede", () => {
    const mesh = tube([[0, 0, 0], [0, 0.1, 0], [0, 0.2, 0], [0, 0.3, 0]]), whole = area(mesh.geometry);
    const [below, above] = slice(mesh, { at: [0, 0.123, 0], along: [0, 1, 0] });
    expect(range(below, "y")[1]).toBeCloseTo(0.123, 5);
    expect(range(above, "y")[0]).toBeCloseTo(0.123, 5);
    expect(area(below) + area(above)).toBeCloseTo(whole, 7);
    expect(area(below) / whole).toBeCloseTo(0.41, 2);
  });
  it("corta uma alça só quando a vizinha cruza a mesma altura", () => {
    const mesh = tube([[-0.05, 0.2, 0], [-0.05, 0.05, 0], [0, 0, 0], [0.05, 0.05, 0], [0.05, 0.2, 0]]), whole = area(mesh.geometry);
    const [first, rest] = slice(mesh, { at: [0.05, 0.1, 0], along: [0, 1, 0], reach: 0.02, start: [-0.05, 0.2, 0] });
    // O começo leva a alça da esquerda inteira e sobe só até o corte na direita.
    expect(range(first, "x")[0]).toBeLessThan(-0.055);
    expect(range(first, "y")[1]).toBeGreaterThan(0.195);
    expect(range(rest, "x")[0]).toBeGreaterThan(0.03);
    expect(range(rest, "y")[0]).toBeCloseTo(0.1, 3);
    expect(area(first) + area(rest)).toBeCloseTo(whole, 6);
  });
  it("separa e nomeia jejuno, íleo, ceco, sigmoide e reto", () => {
    const root = new Group(), add = (raw: string, spots: number[][], radius?: number) => { const mesh = tube(spots, radius); mesh.userData = { anatomyName: raw }; root.add(mesh); };
    add("Jejunum", smallBowel as unknown as number[][], 0.004);
    add("Ascending colon", [[-0.085, 0.93, 0.015], [-0.085, 1, 0.015], [-0.085, 1.1, 0.015]]);
    add("Descending colon", [[0.1, 1.1, 0.011], [0.095, 1, 0.011], [0.08, 0.95, 0.011], [0, 0.9, 0]]);
    add("Sigmoid colon", [[0, 0.92, -0.04], [0, 0.86, -0.05], [0, 0.81, -0.04]]);
    add("Transverse colon", [[-0.08, 1.1, 0.03], [0.09, 1.1, 0.03]]);
    cutGut(root);
    const names = root.children.map((mesh) => mesh.userData.anatomyName).sort();
    expect(names).toEqual(["Ascending colon", "Caecum", "Descending colon", "Ileum", "Jejunum", "Rectum and anal canal", "Sigmoid colon", "Transverse colon"]);
    const part = (raw: string) => (root.children.find((mesh) => mesh.userData.anatomyName === raw) as Mesh).geometry;
    expect(range(part("Caecum"), "y")[1]).toBeLessThanOrEqual(0.9731);
    expect(range(part("Ascending colon"), "y")[0]).toBeGreaterThanOrEqual(0.9729);
    // Duas quintas partes para o jejuno, por convenção.
    const share = area(part("Jejunum")) / (area(part("Jejunum")) + area(part("Ileum")));
    expect(share).toBeGreaterThan(0.33);
    expect(share).toBeLessThan(0.47);
  });
  it("o mapa do Por dentro segue as mesmas partes", () => {
    const { size, lines } = mapPlates.digestao, length = (pts: number[][]) => pts.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);
    for (const line of Object.values(lines)) for (const [x, y] of line) { expect(x).toBeGreaterThan(0); expect(x).toBeLessThan(size[0]); expect(y).toBeGreaterThan(0); expect(y).toBeLessThan(size[1]); }
    // O fim de cada trecho encosta no começo do seguinte.
    for (const [a, b] of [["jejuno", "ileo"], ["ileo", "ileo-distal"], ["ileo-distal", "valva-ileocecal"], ["valva-ileocecal", "ceco"], ["ceco", "ascendente"], ["reto", "canal-anal"]] as const) {
      const [end, start] = [lines[a].at(-1)!, lines[b][0]];
      expect(Math.hypot(end[0] - start[0], end[1] - start[1]), a + " → " + b).toBeLessThan(18);
    }
    expect(length(lines.jejuno) + length(lines.ileo)).toBeGreaterThan(5 * length(lines.transverso));
    // O ceco fica à direita da pessoa e abaixo da chegada do íleo; o sigmoide vem da esquerda para o meio.
    expect(lines.ceco[1][1]).toBeGreaterThan(lines["valva-ileocecal"][1][1]);
    expect(lines.sigmoide[0][0]).toBeGreaterThan(lines.sigmoide.at(-1)![0] + 60);
  });
});
