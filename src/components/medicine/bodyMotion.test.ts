import { describe, expect, it } from "vitest";
import { motionKey, motionTitle } from "./bodyMotion";

describe("modo em movimento do atlas", () => {
  it("abre no atlas os sistemas e deixa viagem e gestação nas telas próprias", () => {
    expect(motionKey(new URLSearchParams("sistema=heart"))).toBe("heart");
    expect(motionKey(new URLSearchParams("sistema=kidney&fase=desenvolvimento&perfil=mulher"))).toBe("kidney");
    expect(motionKey(new URLSearchParams("sistema=placenta"))).toBe("placenta");
    expect(motionKey(new URLSearchParams("sistema=viagem"))).toBeNull();
    expect(motionKey(new URLSearchParams("sistema=gestacao&semana=20"))).toBeNull();
    expect(motionKey(new URLSearchParams("orgao=heart"))).toBeNull();
  });
  it("dá nome aos sistemas que os órgãos do atlas abrem", () => {
    expect(motionTitle("heart")).toBe("Cardiovascular");
    expect(motionTitle("lung")).toBe("Respiratório");
    expect(motionTitle("kidney")).toBe("Urinário");
    expect(motionTitle("nerve")).toBe("Nervoso");
    expect(motionTitle("liver")).toBe("Fígado e vias biliares");
  });
});
