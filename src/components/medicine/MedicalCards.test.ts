import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { createElement } from "react";
import {
  anatomyPositionFor,
  anatomyStructures,
  atlasImageForStructure,
  medicalSources,
  preferredAnatomyView,
} from "@/lib/medicineData";
import { anatomyDecksForReview } from "./MedicalCards";
import { MedicalCards } from "./MedicalCards";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

const layerByDeck = {
  Ossos: "skeletal",
  Músculos: "muscular",
  Vasos: "vascular",
  Nervos: "nervous",
  "Regiões do corpo": "surface",
} as const;

describe("baralhos anatômicos", () => {
  const decks = anatomyDecksForReview();

  it("preserva a chave de órgãos e os códigos de cartões existentes", () => {
    expect(decks.Anatomia).toBeDefined();
    expect(decks.Anatomia.some((card) => card.id === "atlas-heart")).toBe(true);
  });

  it("usa o singular quando há um único cartão pessoal", () => {
    localStorage.setItem("flora.medicine.user.test.desk-cards-v1", JSON.stringify([
      { id: "um", question: "Pergunta?", answer: "Resposta" },
    ]));
    render(createElement(MedicalCards, { userId: "test", personal: true }));
    expect(screen.getByRole("heading", { name: "1 disponível" })).toBeVisible();
    expect(screen.getByText("1 novo · 0 para revisar")).toBeVisible();
    expect(screen.getByText("0 de 1 cartão visto")).toBeVisible();
  });

  it("só inclui cada camada quando há pelo menos quatro posições visíveis", () => {
    for (const [name, layer] of Object.entries(layerByDeck)) {
      const visibleCount = anatomyStructures.filter((structure) => {
        if (structure.layer !== layer) return false;
        const position = anatomyPositionFor(structure, preferredAnatomyView(structure));
        return position !== null && !position.hidden;
      }).length;
      if (visibleCount < 4) {
        expect(decks[name]).toBeUndefined();
      } else {
        expect(decks[name]).toHaveLength(visibleCount);
      }
    }
  });

  it("mantém camada, imagem, resposta, fonte e códigos únicos em todos os cartões", () => {
    const seenIds = new Set<string>();
    for (const [name, cards] of Object.entries(decks)) {
      const layer = name === "Anatomia" ? "organs" : layerByDeck[name as keyof typeof layerByDeck];
      if (!layer) throw new Error(`Camada sem teste para o baralho ${name}.`);
      for (const card of cards) {
        expect(card.id.startsWith("atlas-")).toBe(true);
        expect(seenIds.has(card.id)).toBe(false);
        seenIds.add(card.id);
        const structureId = card.id.slice("atlas-".length);
        const structure = anatomyStructures.find((item) => item.id === structureId);
        if (!structure) throw new Error(`Estrutura não encontrada para o cartão ${card.id}.`);
        const source = medicalSources[structure.sourceId];
        if (!source) throw new Error(`Fonte não encontrada para ${structure.id}.`);
        expect(structure.layer).toBe(layer);
        expect(card.image).toBeTruthy();
        expect(card.image).toBe(atlasImageForStructure(structure));
        expect(card.answer).toBeTruthy();
        expect(card.answer).toBe(structure.name);
        expect(card.explain).toBe(structure.function);
        expect(source.url).toBeTruthy();
        expect(card.link).toBe(source.url);
        const position = anatomyPositionFor(structure, preferredAnatomyView(structure));
        expect(position).not.toBeNull();
        expect(position?.hidden).not.toBe(true);
        expect(card.spot).toEqual(position);
      }
    }
  });
});
