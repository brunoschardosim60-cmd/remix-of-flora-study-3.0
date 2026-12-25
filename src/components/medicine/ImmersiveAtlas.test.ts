import { describe, expect, it } from "vitest";
import { openingRegion } from "./ImmersiveAtlas";

describe("ImmersiveAtlas opening framing", () => {
  it("abre no corpo inteiro no celular e mantém o tronco no tablet e no computador", () => {
    const empty = new URLSearchParams();
    expect(openingRegion(empty, 390)).toBe("Corpo");
    expect(openingRegion(empty, 820)).toBe("Tronco");
    expect(openingRegion(empty, 1280)).toBe("Tronco");
    expect(openingRegion(new URLSearchParams("escala=orgao"), 820)).toBe("Corpo");
  });
});
