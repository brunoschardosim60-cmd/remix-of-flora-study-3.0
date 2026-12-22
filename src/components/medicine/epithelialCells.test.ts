import { describe, expect, it } from "vitest";
import { collections, isMicro, sourceFor, validSpecimen } from "./labData";
import { loadLab } from "./labModels";
import { zoomContextForLab, zoomHref, zoomOrgans } from "./zoomPath";

describe("células próprias no percurso do atlas", () => {
  for (const [key, specimen] of [["liver", "hepatocyte"], ["kidneys", "proximalCell"]] as const) {
    it("mantém a mesma peça em Explorar e Estudar para " + key, () => {
      expect(zoomOrgans[key].cell.lab).toBe(specimen);
      expect(zoomHref("celula", key)).toContain("lab=" + specimen);
      expect(zoomContextForLab(specimen)).toEqual({ organ: key, level: "celula" });
      expect(zoomOrgans[key].molecule.lab).toBe("dna");
      expect(isMicro(specimen) && validSpecimen(specimen)).toBe(true);
      expect(sourceFor(specimen)[1]).toMatch(/^https:/);
      expect(collections.flatMap(c => c.items).filter(id => id === specimen)).toHaveLength(1);
    });

    it("usa organelas selecionáveis, com geometria válida e descrição para " + key, async () => {
      const model = await loadLab(specimen, s => s, new AbortController().signal);
      expect(model.items.length).toBeGreaterThanOrEqual(15);
      expect(new Set(model.items.map(part => part.name)).size).toBe(model.items.length);
      for (const part of model.items) {
        expect(part.id).toBe(part.mesh.userData.partId);
        expect(part.raw.length).toBeGreaterThan(40);
        const attrs = part.mesh.geometry.attributes;
        expect(attrs.position.array.every(Number.isFinite), part.name).toBe(true);
        expect(attrs.normal.array.every(Number.isFinite), part.name).toBe(true);
        expect(part.size).toBeGreaterThan(0);
      }
      const get = (name: string) => model.items.find(p=>p.name===name)!;
      expect(get("Núcleo").center.length()).toBeLessThan(.15);
      if (key === "kidneys") {
        expect(get("Borda em escova").center.y).toBeGreaterThan(.7);
        expect(get("Pregas basolaterais").center.y).toBeLessThan(0);
        expect(get("Lâmina basal").center.y).toBeLessThan(get("Pregas basolaterais").center.y);
      } else {
        expect(get("Canalículo biliar").center.x).toBeLessThan(get("Membrana do hepatócito vizinho").center.x);
        expect(get("Glicogênio").center.x).toBeLessThan(0);
      }
    });
  }
});
