import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { SurgicalTable } from "./SurgicalTable";
import { lookAlikes, lookAlikesOf, medicalInstruments, surgicalTableSource, surgicalTimes, timeOf } from "@/lib/medicalInstruments";
import { medicalSources } from "@/lib/medicineData";

const known = new Set(medicalInstruments.map((item) => item.id));

describe("mesa cirúrgica e instrumentos parecidos", () => {
  it("usa só instrumentos do catálogo, cada um num quadrante só, com fonte", () => {
    const ids = surgicalTimes.flatMap((time) => time.ids);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(known.has(id)).toBe(true);
    expect(surgicalTimes.map((t) => t.id)).toEqual(["dierese", "hemostasia", "sintese", "auxiliares"]);
    expect(medicalSources[surgicalTableSource]?.url).toMatch(/^https:\/\/revistas\.usp\.br\//);
  });

  it("põe bisturi e tesouras na diérese, Kelly na hemostasia e porta-agulhas na síntese", () => {
    expect(timeOf("scalpel")).toBe("dierese");
    expect(timeOf("metzenbaum-scissors")).toBe("dierese");
    expect(timeOf("kelly-forceps")).toBe("hemostasia");
    expect(timeOf("needle-holder")).toBe("sintese");
  });

  it("os pares parecidos apontam para instrumentos que existem, nos dois sentidos", () => {
    for (const pair of lookAlikes) for (const id of pair.ids) expect(known.has(id)).toBe(true);
    expect(lookAlikesOf("mayo-scissors").map((x) => x.other)).toEqual(["metzenbaum-scissors"]);
    expect(lookAlikesOf("metzenbaum-scissors").map((x) => x.other)).toEqual(["mayo-scissors"]);
    expect(lookAlikesOf("supraglottic-airway")).toHaveLength(2);
  });

  it("aceita o quadrante certo e recusa o errado, explicando", () => {
    render(<SurgicalTable />);
    fireEvent.click(screen.getByRole("button", { name: /Porta-agulhas Mayo-Hegar/ }));
    fireEvent.click(screen.getByRole("button", { name: "Colocar no quadrante de Diérese" }));
    expect(screen.getByRole("status").textContent).toMatch(/Ainda não/);
    fireEvent.click(screen.getByRole("button", { name: "Colocar no quadrante de Síntese" }));
    expect(screen.getByRole("status").textContent).toMatch(/vai na síntese/);
    expect(screen.getByText(/de 6 na mesa/).textContent).toMatch(/^1 de 6/);
    expect(screen.getByRole("button", { name: /Porta-agulhas Mayo-Hegar/ }).closest(".med-surgical-quadrant")).toBeTruthy();
  });
});
