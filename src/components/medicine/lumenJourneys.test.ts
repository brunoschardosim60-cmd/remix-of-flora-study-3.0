import { describe, expect, it } from "vitest";
import { medicalSources } from "@/lib/medicineData";
import { journeyHref, journeyIds, journeys, legRoute } from "./lumenJourneys";
import { lumenForPart, lumenRoutes, prepareRoute, routeIds } from "./lumenRoutes";
import { swallowAt } from "./lumenScene";

const regionOf = (from: string) => from.split(":")[0];

describe("viagens completas", () => {
  it("cada etapa usa um trajeto que existe, começa num trecho que existe e cita fontes cadastradas", () => {
    for (const id of journeyIds)
      for (const leg of journeys[id].legs) {
        for (const r of [leg.route, ...(leg.variants ?? [])]) expect(lumenRoutes[r]).toBeDefined();
        if (leg.from) expect(lumenRoutes[leg.route].regions.some((r) => r.id === regionOf(leg.from!))).toBe(true);
        expect(leg.then.length).toBeGreaterThan(0);
        for (const note of leg.then) expect(medicalSources[note.sourceId], note.sourceId).toBeDefined();
      }
  });

  it("o alimento vai da boca ao intestino grosso, na ordem do tubo digestivo", () => {
    expect(journeys.alimento.legs.map((l) => l.route)).toEqual(["boca-faringe", "esofago-estomago", "intestino-delgado", "intestino-grosso"]);
  });

  it("a água sai do rim no sentido da urina e termina na uretra, masculina ou feminina", () => {
    const legs = journeys.agua.legs;
    const kidney = legs.find((l) => l.route === "rim")!;
    expect(kidney.reverse).toBe(true);
    const last = legs[legs.length - 1];
    expect([last.route, ...last.variants!].sort()).toEqual(["uretra-feminina", "uretra-masculina"]);
    expect(last.reverse).toBe(true);
  });

  it("o ar vai até os alvéolos e volta pelo mesmo caminho", () => {
    const legs = journeys.ar.legs;
    const half = legs.length / 2;
    const going = legs.slice(0, half).map((l) => l.route);
    const back = legs.slice(half).map((l) => l.route);
    expect(going[going.length - 1]).toBe("alveolos");
    expect(back).toEqual([...going].reverse());
    expect(legs.slice(half).every((l) => l.reverse)).toBe(true);
  });

  it("quem escolhe a boca ou o brônquio esquerdo volta pelo mesmo caminho", () => {
    const legs = journeys.ar.legs;
    for (const via of ["via-aerea", "via-aerea-boca", "via-aerea-esquerda", "via-aerea-boca-esquerda"]) {
      expect(legRoute(legs[0], via)).toBe(via);
      expect(legRoute(legs[legs.length - 1], via)).toBe(via);
      // As etapas sem escolha não mudam.
      expect(legRoute(legs[1], via)).toBe("alveolos");
    }
    expect(legRoute(legs[0], "uretra-feminina")).toBe("via-aerea");
    expect(journeyHref("ar", 2, "via-aerea-boca")).toBe("/medicina/anatomia/3d?viagem=ar&etapa=3&via=via-aerea-boca");
    expect(journeyHref("ar")).toBe("/medicina/anatomia/3d?viagem=ar&etapa=1");
  });

  it("todo trajeto ligado a outro começa num trecho que existe", () => {
    for (const id of routeIds)
      for (const n of lumenRoutes[id].next ?? []) {
        expect(lumenRoutes[n.route]).toBeDefined();
        if (n.from) expect(lumenRoutes[n.route].regions.some((r) => r.id === regionOf(n.from!))).toBe(true);
      }
  });

  it("o intestino delgado entra no grosso na altura da válvula ileocecal, e não no fundo do ceco", () => {
    const link = lumenRoutes["intestino-delgado"].next!.find((n) => n.route === "intestino-grosso")!;
    expect(link.from).toBe("ceco:0.6");
    const valve = lumenRoutes["intestino-grosso"].regions[0].features!.find((f) => f.kind === "mound" && f.height > 0.5);
    expect(valve && "at" in valve && valve.at).toBeCloseTo(0.62, 1);
  });
});

describe("boca e faringe", () => {
  const route = lumenRoutes["boca-faringe"];

  it("liga a deglutição: a epiglote se dobra, a úvula sobe e o esfíncter superior abre", () => {
    expect(route.pump).toBe("swallow");
    const leaves = route.regions.flatMap((r) => r.features ?? []).filter((f) => f.kind === "leaf");
    expect(leaves).toHaveLength(2);
    expect(leaves.every((f) => f.kind === "leaf" && (f.swallow ?? 0) > 0)).toBe(true);
    expect(route.regions.find((r) => r.id === "esfincter-superior")!.features!.some((f) => f.kind === "sphincter")).toBe(true);
  });

  it("a deglutição é breve: a via aérea fecha por cerca de 1 s e depois reabre", () => {
    expect(swallowAt(0)).toBe(0);
    expect(swallowAt(0.7)).toBeGreaterThan(0.95);
    expect(swallowAt(1.0)).toBeGreaterThan(0.95);
    expect(swallowAt(2)).toBe(0);
    expect(swallowAt(4)).toBe(0);
    expect(swallowAt(5.7)).toBeGreaterThan(0.95);
  });

  it("termina no esôfago e segue para o trajeto do esôfago, no mesmo ponto", () => {
    const P = prepareRoute(route);
    expect(P.stop).toBeGreaterThan(P.spans["esofago"][0]);
    expect(route.next).toEqual([expect.objectContaining({ route: "esofago-estomago", from: "esofago" })]);
  });

  it("estruturas da boca no atlas abrem este trajeto; osso, artéria e músculo não", () => {
    expect(lumenForPart("Tongue")?.route).toBe("boca-faringe");
    expect(lumenForPart("Soft palate")).toEqual({ route: "boca-faringe", trecho: "istmo" });
    expect(lumenForPart("Uvula")).toEqual({ route: "boca-faringe", trecho: "istmo" });
    expect(lumenForPart("Palatine tonsil")).toEqual({ route: "boca-faringe", trecho: "istmo" });
    expect(lumenForPart("Palatine bone")).toBeUndefined();
    expect(lumenForPart("Lingual artery")).toBeUndefined();
    expect(lumenForPart("Palatoglossus muscle")).toBeUndefined();
  });
});
