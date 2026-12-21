import { describe, expect, it } from "vitest";
import { BufferAttribute, Mesh, MeshStandardMaterial, SphereGeometry, type BufferGeometry } from "three";
import { diseaseTwin, disposeTwin, twinNotes, twinSkip, type TwinKind } from "./pathologyTwin";
import { medicalPathologies } from "@/lib/medicalPathology";

function organ(raw: string, x = 0, color = "#a03030") {
  const mesh = new Mesh(new SphereGeometry(0.05, 24, 16), new MeshStandardMaterial({ color }));
  mesh.position.x = x;
  mesh.updateMatrixWorld(true);
  return { mesh, raw, base: mesh.material };
}
const colors = (g: BufferGeometry) => Array.from((g.getAttribute("color") as BufferAttribute).array);

describe("patologia ao lado do órgão sadio", () => {
  it("tem legenda para cada doença do painel", () => {
    for (const p of medicalPathologies) expect(twinNotes[p.id as TwinKind]).toBeTruthy();
  });

  it("põe a cópia doente à direita, sem mexer no órgão sadio", () => {
    const source = organ("Left ventricle");
    const before = Array.from(source.mesh.geometry.getAttribute("position").array);
    const twin = diseaseTwin("heart", [source]);
    expect(twin.position.x).toBeGreaterThan(0.1);
    expect(Array.from(source.mesh.geometry.getAttribute("position").array)).toEqual(before);
    disposeTwin(twin);
  });

  it("a cicatriz do infarto clareia só uma parte do ventrículo esquerdo", () => {
    const twin = diseaseTwin("heart", [organ("Left ventricle")]);
    const tint = colors((twin.children[0] as Mesh).geometry);
    const changed = tint.filter((v) => Math.abs(v - 1) > 0.05).length / tint.length;
    expect(changed).toBeGreaterThan(0.02);
    expect(changed).toBeLessThan(0.6);
    disposeTwin(twin);
  });

  it("o pulmão com enfisema fica maior que o sadio", () => {
    const source = organ("Upper lobe of left lung", 0, "#b57575");
    const twin = diseaseTwin("lungs", [source]);
    const g = (twin.children[0] as Mesh).geometry;
    g.computeBoundingBox();
    expect(g.boundingBox!.max.y).toBeGreaterThan(0.05 * 1.07);
    disposeTwin(twin);
  });

  it("o rim com hidronefrose ganha a pelve dilatada do lado medial (hilo)", () => {
    const left = organ("Kidney.l", 0.06, "#8a3030"),
      right = organ("Kidney.r", -0.06, "#8a3030");
    const twin = diseaseTwin("kidney", [left, right]);
    const extra = twin.children.find((c) => !(c instanceof Mesh))!;
    expect(extra.children.length).toBeGreaterThan(0);
    // O rim esquerdo fica em x positivo; o hilo dele aponta para a linha média (x menor).
    expect(extra.children[0].position.x).toBeLessThan(0.06);
    disposeTwin(twin);
  });

  it("o cérebro é comparado pela face lateral e sem os tratos da medula", () => {
    const twin = diseaseTwin("brain", [organ("Middle frontal gyrus.l", 0.03, "#d9a0a0")]);
    expect(twin.position.z).toBeLessThan(0);
    expect(twin.userData.view.x).toBeGreaterThan(0.9);
    expect(twinSkip.brain!.test("Lateral spinothalamic tract")).toBe(true);
    expect(twinSkip.brain!.test("Hippocampus.l")).toBe(false);
    expect(twinSkip.brain!.test("Middle frontal gyrus.l")).toBe(false);
    disposeTwin(twin);
  });

  it("o fígado com cirrose tem a superfície em nódulos (cores variadas)", () => {
    const twin = diseaseTwin("liver", [organ("Liver", 0, "#7a2f25")]);
    const tint = colors((twin.children[0] as Mesh).geometry);
    expect(Math.max(...tint) - Math.min(...tint)).toBeGreaterThan(0.3);
    disposeTwin(twin);
  });
});
