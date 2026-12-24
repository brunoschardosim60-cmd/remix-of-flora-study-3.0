import { beforeAll, describe, expect, it } from "vitest";
import { CatmullRomCurve3, TubeGeometry } from "three";
import { blockSpot, heartFacts, mm, starve, type Block, type HeartFacts, type Shape } from "./outerHeart";

type P = [number, number, number];
const still = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
/** Um vaso com seus ramos: cada caminho é um tubo próprio dentro da mesma peça, como no modelo. */
const vessel = (raw: string, r: number, ...paths: P[][]): Shape => {
  const position: number[] = [], index: number[] = [];
  paths.forEach((points, i) => {
    const tube = new TubeGeometry(new CatmullRomCurve3(points.map((p) => mm(...p))), 70, (i ? r * 0.6 : r) / 1000, 10), first = position.length / 3;
    position.push(...tube.attributes.position.array);
    index.push(...Array.from(tube.index!.array, (v) => v + first));
  });
  return { raw, position: Float32Array.from(position), index: Uint32Array.from(index), matrix: still };
};
const wall = (raw: string, points: P[]): Shape => ({ raw, position: Float32Array.from(points.flatMap((p) => mm(...p).toArray())), index: null, matrix: still });

// Um coração de brinquedo: os vasos passam pelos lugares certos do modelo, e a parede são poucos pontos escolhidos.
const shapes: Shape[] = [
  vessel("Right coronary artery", 1.6, [[5, 31, 41], [-12, 10, 58], [-18, -22, 61], [-8, -46, 48], [6, -54, 34]]),
  vessel("Posterior interventricular artery", 1, [[6, -54, 34], [31, -59, 38], [58, -58, 50]]),
  vessel("Left coronary artery", 1.8, [[22, 29, 21], [29, 27, 23], [38, 26, 26]]),
  vessel("Anterior interventricular artery", 1.4, [[38, 26, 26], [47, 12, 48], [55, -12, 66], [57, -34, 74], [66, -56, 66]],
    [[56, -20, 69], [65, -31, 73], [76, -42, 60]], [[57, -36, 74], [62, -46, 71], [74, -52, 58]], [[52, -2, 60], [49, -5, 70], [38, -8, 76]], [[56, -18, 69], [46, -22, 77], [34, -24, 80]]),
  vessel("Circumflex artery of heart", 1.4, [[38, 26, 26], [54, 10, 8], [56, -19, -9], [66, -40, 4]]),
  vessel("Coronary sinus", 2.4, [[-1, -29, 11], [23, -37, -9], [44, -30, -12]]),
  vessel("Anterior cardiac veins", 0.7, [[-14, -6, 64], [6, -8, 74], [22, -12, 78]]),
  wall("Right ventricle", [[-10, -20, 66], [32, -62, 40]]),
  wall("Left ventricle", [[50, 8, 57], [66, -44, 76], [60, -10, -8], [68, -42, 2]]),
  wall("Right atrium", [[-34, 2, 36]]),
  wall("Left atrium", [[20, 6, -20]]),
];
const at = (raw: string) => shapes.findIndex((s) => s.raw === raw);

describe("artérias do coração lidas do modelo", () => {
  let facts: HeartFacts, coats: { mood: Float32Array }[];
  beforeAll(async () => { facts = await heartFacts(shapes); coats = shapes.map((s) => ({ mood: new Float32Array((s.position.length / 3) * 2) })); });
  const dry = (raw: string) => Array.from({ length: shapes[at(raw)].position.length / 3 }, (_, i) => Math.round(coats[at(raw)].mood[i * 2 + 1] * 100) / 100);
  const share = (block: Block | null) => starve(facts, coats, block);

  it("mede cada artéria desde a aorta, na ordem em que o sangue passa", () => {
    expect(facts.range.anterior.from).toBeGreaterThan(0.012);
    expect(facts.range.circunflexa.from).toBeGreaterThan(0.012);
    expect(facts.range.direita.from).toBeLessThan(0.006);
    for (const { from, to } of Object.values(facts.range)) expect(to - from).toBeGreaterThan(0.05);
  });

  it("dá cada ponto da parede à artéria que passa por perto", () => {
    const owner = (raw: string) => { const w = facts.walls.find((q) => q.piece === at(raw))!; return Array.from({ length: w.weight.length / 3 }, (_, i) => [0, 1, 2].reduce((a, k) => (w.weight[i * 3 + k] > w.weight[i * 3 + a] ? k : a), 0)); };
    expect(owner("Right ventricle")).toEqual([0, 0]);
    expect(owner("Left ventricle")).toEqual([1, 1, 2, 2]);
    expect(owner("Right atrium")).toEqual([0]);
    expect(owner("Left atrium")).toEqual([2]);
  });

  it("só perde sangue o que vem depois do entupimento", () => {
    const { from, to } = facts.range.anterior;
    share({ artery: "anterior", at: from + (to - from) * 0.6 });
    // O primeiro ponto do ventrículo esquerdo fica antes do entupimento; o segundo, perto da ponta, depois.
    expect(dry("Left ventricle")[0]).toBeLessThan(0.1);
    expect(dry("Left ventricle")[1]).toBeGreaterThan(0.9);
    expect(dry("Left ventricle").slice(2)).toEqual([0, 0]);
    expect(dry("Right ventricle")).toEqual([0, 0]);
  });

  it("quanto mais perto do começo, mais músculo fica sem sangue", () => {
    const { from, to } = facts.range.anterior, shares = [0.05, 0.5, 0.98].map((k) => share({ artery: "anterior", at: from + (to - from) * k }));
    expect(shares[0]).toBeGreaterThan(shares[1]);
    expect(shares[1]).toBeGreaterThan(shares[2]);
  });

  it("no tronco da esquerda, faltam os dois ramos; a direita continua recebendo", () => {
    share({ artery: "anterior", at: 0.006 });
    expect(Math.min(...dry("Left ventricle"))).toBeGreaterThan(0.9);
    expect(dry("Left atrium")[0]).toBeGreaterThan(0.9);
    expect(dry("Right ventricle")).toEqual([0, 0]);
  });

  it("entupir o começo de um ramo da esquerda não tira o sangue do outro", () => {
    share({ artery: "circunflexa", at: facts.range.circunflexa.from });
    expect(dry("Left ventricle").slice(0, 2)).toEqual([0, 0]);
    expect(Math.min(...dry("Left ventricle").slice(2))).toBeGreaterThan(0.9);
    share({ artery: "anterior", at: facts.range.anterior.from });
    expect(dry("Left ventricle").slice(2)).toEqual([0, 0]);
    expect(dry("Left atrium")).toEqual([0]);
  });

  it("o ramo de trás depende da coronária direita", () => {
    const { from, to } = facts.range.direita;
    share({ artery: "direita", at: from + (to - from) * 0.7 });
    expect(dry("Right ventricle")[0]).toBeLessThan(0.1);
    expect(dry("Right ventricle")[1]).toBeGreaterThan(0.9);
    expect(Math.min(...dry("Posterior interventricular artery"))).toBeGreaterThan(0.9);
  });

  it("sem entupimento, tudo volta a ter sangue", () => {
    expect(share(null)).toBe(0);
    for (const s of shapes) expect(Math.max(...dry(s.raw))).toBe(0);
  });

  it("põe a placa na própria artéria, no ponto escolhido", () => {
    const point = facts.range.circunflexa.from + 0.02, { section } = blockSpot(facts, { artery: "circunflexa", at: point });
    expect(section.along).toBeCloseTo(point, 2);
    expect(section.p.distanceTo(mm(54, 10, 8))).toBeLessThan(0.025);
  });
});
