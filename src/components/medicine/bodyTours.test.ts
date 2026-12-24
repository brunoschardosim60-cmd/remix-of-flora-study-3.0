import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import index from "./atlasIndex.json";
import { bodyTours, systemScenes, tourImage } from "./bodyTours";
import { programs } from "./bodySystems";
import { coronaryHref } from "./coronaryPath";
import { lumenRoutes } from "./lumenRoutes";
import { validSpecimen } from "./labData";
import { pairTitle } from "./pathologyPairs";
import { medicalSystems } from "@/lib/medicineData";

describe("Atalhos do corpo em 3D", () => {
  it.each(bodyTours)("$title abre uma cena que existe", ({ id, href }) => {
    const url = new URL(href, "https://flora.test"), q = url.searchParams;
    expect(url.pathname).toBe("/medicina/anatomia/3d");
    expect(existsSync("public" + tourImage(id))).toBe(true);
    const system = q.get("sistema");
    if (system && system !== "gestacao") expect(programs.map((p) => p.key)).toContain(system);
    if (q.has("lumen")) expect(Object.keys(lumenRoutes)).toContain(q.get("lumen"));
    if (q.has("lab")) expect(validSpecimen(q.get("lab"))).toBeTruthy();
    if (q.has("patologia")) expect(Object.keys(pairTitle)).toContain(q.get("patologia"));
    if (q.has("fluxo")) expect(href).toBe(coronaryHref);
  });

  it.each(medicalSystems)("o sistema $name leva a cenas e peças que existem", ({ id }) => {
    const scenes = systemScenes(id);
    expect(scenes.length).toBeGreaterThan(0);
    for (const { href } of scenes) {
      const q = new URL(href, "https://flora.test").searchParams;
      if (q.has("lumen")) expect(Object.keys(lumenRoutes)).toContain(q.get("lumen"));
      if (q.has("orgao")) expect(["heart", "lungs"]).toContain(q.get("orgao"));
      if (q.has("zoom")) {
        const [layer, raw] = q.get("zoom")!.split(/:(.*)/s);
        expect((index as Record<string, string[]>)[layer]).toContain(raw);
      }
    }
  });
});
