import { describe, expect, it } from "vitest";
import { medicalSources } from "@/lib/medicineData";
import { aboutName, aboutOf, aboutRegion } from "./lumenAbout";
import { contentName } from "./lumenNames";
import { lumenRoutes, routeIds } from "./lumenRoutes";

const all = routeIds.map((id) => lumenRoutes[id]);

describe("explicação do que a pessoa toca", () => {
  it("todo nome escrito na cena tem explicação própria", () => {
    const missing = all.flatMap((r) => r.landmarks.map((m) => m.name)).filter((name) => !aboutName[name]);
    expect([...new Set(missing)]).toEqual([]);
  });

  it("todo trecho de toda viagem tem explicação", () => {
    const missing = all.flatMap((r) => r.regions.map((x) => x.id)).filter((id) => !aboutRegion[id]);
    expect([...new Set(missing)]).toEqual([]);
  });

  it("tudo o que passa dentro dos tubos tem explicação", () => {
    for (const route of all)
      for (const region of route.regions)
        for (const kind of ["air", "bile", "csf", "gas", "blood", "urine", "meal", "residue"]) expect(aboutName[contentName(kind, region)], `${kind} em ${region.id}`).toBeDefined();
  });

  it("cada explicação é curta e tem fonte cadastrada", () => {
    for (const [key, about] of [...Object.entries(aboutName), ...Object.entries(aboutRegion)]) {
      expect(medicalSources[about.sourceId], key).toBeDefined();
      for (const line of [about.is, about.does, about.keep ?? "Ok."]) {
        expect(line.length, `${key}: ${line}`).toBeLessThanOrEqual(150);
        expect(line, key).toMatch(/[.!?]$/);
      }
    }
  });

  it("diz de que cor é o sangue, conforme o trecho", () => {
    const route = lumenRoutes.sangue,
      at = (id: string) => contentName("blood", route.regions.find((r) => r.id === id)!);
    expect(at("vcs")).toBe("Sangue com pouco oxigênio");
    expect(at("arteria-pulmonar")).toBe("Sangue com pouco oxigênio");
    expect(at("veia-pulmonar")).toBe("Sangue com oxigênio");
    expect(at("aorta-descendente")).toBe("Sangue com oxigênio");
    expect(aboutName["Sangue com pouco oxigênio"].is).toMatch(/não azul/);
  });

  it("quem toca na parede recebe o texto do trecho", () => {
    const got = aboutOf(lumenRoutes.digestao, { name: "Esôfago", region: "esofago" });
    expect(got?.name).toBe("Esôfago");
    expect(got?.about.is).toMatch(/25 cm/);
  });
});
