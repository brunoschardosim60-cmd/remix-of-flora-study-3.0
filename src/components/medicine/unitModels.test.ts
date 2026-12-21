import { describe, expect, it } from "vitest";
import { loadLab } from "./labModels";
import { collections, sourceFor, specimens } from "./labData";
import { unitKinds } from "./unitModels";
import { zoomContextForLab, zoomHref, zoomOrgans } from "./zoomPath";

describe("unidades funcionais dos órgãos", () => {
  it.each(unitKinds)("%s tem peças identificadas, explicadas e com geometria válida", async (kind) => {
    const { items, bounds } = await loadLab(kind, (n) => n, new AbortController().signal);
    expect(items.length).toBeGreaterThanOrEqual(9);
    expect(new Set(items.map((p) => p.name)).size).toBe(items.length);
    for (const part of items) {
      expect(part.raw.length, part.name).toBeGreaterThan(40);
      expect(part.size, part.name).toBeGreaterThan(0);
      const pos = part.mesh.geometry.attributes.position.array as Float32Array;
      expect(pos.every(Number.isFinite), part.name).toBe(true);
    }
    // Cabe na mesma moldura dos outros modelos microscópicos.
    expect(bounds.max.length()).toBeLessThan(1.8);
    expect(bounds.min.length()).toBeLessThan(1.8);
  });

  it("cita a seção da OpenStax de cada unidade e aparece na coleção própria", () => {
    const group = collections.find((c) => c.title === "Unidades dos órgãos")!;
    expect(group.items).toEqual([...unitKinds]);
    for (const kind of unitKinds) {
      expect(sourceFor(kind)[1]).toMatch(/^https:\/\/openstax\.org\/books\/anatomy-and-physiology-2e\/pages\//);
      expect(specimens[kind][2]).toMatch(/sem escala/);
    }
  });

  it("encaixa cada unidade no nível certo da régua do órgão", () => {
    expect(zoomContextForLab("alveolus")).toEqual({ organ: "lungs", level: "tecido" });
    expect(zoomContextForLab("lobule")).toEqual({ organ: "liver", level: "tecido" });
    expect(zoomContextForLab("nephron")).toEqual({ organ: "kidneys", level: "tecido" });
    expect(zoomContextForLab("myocyte")).toEqual({ organ: "heart", level: "celula" });
    expect(zoomContextForLab("neuron")).toEqual({ organ: "brain", level: "celula" });
    expect(zoomHref("tecido", "kidneys")).toBe("/medicina/anatomia/3d?lab=nephron&orgao=kidneys");
    expect(zoomHref("celula", "heart")).toBe("/medicina/anatomia/3d?lab=myocyte&orgao=heart");
    expect(zoomOrgans.lungs.tissue.general).toBeFalsy();
  });
});
