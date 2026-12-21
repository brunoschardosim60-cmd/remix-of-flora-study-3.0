import { describe, expect, it } from "vitest";
import { validSpecimen } from "./labData";
import { histologySpecimens } from "@/lib/histologyData";
import { medicalSources } from "@/lib/medicineData";
import { organForPart, organKeys, zoomContextForLab, zoomHref, zoomLevels, zoomOrgans, inOrgan } from "./zoomPath";

describe("régua de zoom do Explorar", () => {
  it("aponta cada nível para um modelo, uma lâmina e uma fonte que existem", () => {
    for (const key of organKeys) {
      const o = zoomOrgans[key];
      expect(validSpecimen(o.lab), key).toBe(true);
      expect(validSpecimen(o.cell.lab), key).toBe(true);
      expect(validSpecimen(o.molecule.lab), key).toBe(true);
      expect(histologySpecimens.some((s) => s.id === o.tissue.specimen), key).toBe(true);
      expect(medicalSources[o.sourceId], key).toBeDefined();
    }
  });

  it("reconhece o órgão pelo nome original da malha", () => {
    expect(organForPart("Right ventricle")).toBe("heart");
    expect(organForPart("Superior lobe of right lung")).toBe("lungs");
    expect(organForPart("Superior segmental bronchus of right lung (BVI)")).toBe("lungs");
    expect(organForPart("Right lobe of liver")).toBe("liver");
    expect(organForPart("Left kidney")).toBe("kidneys");
    expect(organForPart("Fourth ventricle")).toBe("brain");
  });

  it("não confunde estruturas de órgãos diferentes nem vasos com o órgão", () => {
    expect(organForPart("Renal cortex")).toBe("kidneys");
    expect(organForPart("Middle cerebral artery")).toBeUndefined();
    expect(organForPart("Left pulmonary vein")).toBeUndefined();
    expect(organForPart("Renal artery")).toBeUndefined();
    expect(organForPart("Femur")).toBeUndefined();
  });

  it("usa como destaque uma estrutura grande, não um ramo interno", () => {
    expect(zoomOrgans.lungs.landmark.test("Superior lobe of right lung")).toBe(true);
    expect(zoomOrgans.lungs.landmark.test("Superior segmental bronchus of right lung (BVI)")).toBe(false);
    expect(zoomOrgans.heart.landmark.test("Left ventricle")).toBe(true);
    expect(zoomOrgans.heart.landmark.test("Branch of left ventricle")).toBe(false);
  });

  it("mantém o órgão no endereço de todos os níveis", () => {
    for (const level of zoomLevels) {
      const href = zoomHref(level.id, "heart");
      expect(href, level.id).toContain("orgao=heart");
    }
    // O tecido abre no laboratório 3D; a antiga tela de lâminas saiu do menu.
    expect(zoomHref("tecido", "heart")).toBe("/medicina/anatomia/3d?lab=myocyte&orgao=heart");
    expect(zoomHref("corpo")).toBe("/medicina/anatomia/3d");
  });

  it("deduz nível e órgão de um modelo do laboratório", () => {
    expect(zoomContextForLab("heart")).toEqual({ organ: "heart", level: "orgao" });
    expect(zoomContextForLab("right")).toEqual({ organ: "kidneys", level: "orgao" });
    expect(zoomContextForLab("blood", "lungs")).toEqual({ organ: "lungs", level: "celula" });
    expect(zoomContextForLab("hb")).toEqual({ organ: undefined, level: "molecula" });
    expect(zoomContextForLab("dna", "inventado")).toEqual({ organ: undefined, level: "molecula" });
  });
});

describe("órgão isolado no atlas", () => {
  it("junta ao coração os vasos da parede e deixa o pericárdio de fora", () => {
    expect(inOrgan("heart", "Left ventricle")).toBe(true);
    expect(inOrgan("heart", "Right coronary artery")).toBe(true);
    expect(inOrgan("heart", "Branches of right coronary artery")).toBe(true);
    expect(inOrgan("heart", "Great cardiac vein")).toBe(true);
    expect(inOrgan("heart", "Fibrous pericardium")).toBe(false);
    expect(inOrgan("heart", "Superior lobe of left lung")).toBe(false);
  });
  it("mostra os pulmões com a traqueia, sem a pleura que os cobriria", () => {
    expect(inOrgan("lungs", "Superior lobe of left lung")).toBe(true);
    expect(inOrgan("lungs", "Trachea")).toBe(true);
    expect(inOrgan("lungs", "Pleura")).toBe(false);
  });
  it("não leva artérias, veias nem o ureter junto com os rins", () => {
    expect(inOrgan("kidneys", "Kidney.l")).toBe(true);
    expect(inOrgan("kidneys", "Renal artery.l")).toBe(false);
    expect(inOrgan("kidneys", "Ureter.l")).toBe(false);
  });
});
