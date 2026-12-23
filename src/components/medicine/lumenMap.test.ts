import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as T from "three";
import { boresOf, boreSleeve, insideBore } from "./lumenBore";
import { mapPlates } from "./lumenMapData";
import { mapLegs, mapSpot, plateInfo } from "./lumenMapPath";
import { lumenRoutes, prepareRoute, routeIds } from "./lumenRoutes";

const rest = { breath: 0, voiding: 0 };
const ready = routeIds.map((id) => ({ id, route: lumenRoutes[id], P: prepareRoute(lumenRoutes[id]) }));

describe("mapa do corpo", () => {
  it("mostra todo trecho de toda viagem em algum lugar do corpo", () => {
    for (const { id, route, P } of ready) {
      const legs = mapLegs(id, route, P);
      for (const region of route.regions) {
        if (!P.spans[region.id]) continue;
        const leg = legs.find((l) => l.region === region.id);
        expect(leg, `${id}/${region.id}`).toBeDefined();
        if (!region.id.endsWith("-divisao")) expect(Object.keys(mapPlates[leg!.plate].lines).some((k) => k.endsWith(region.id)) || /^(carina|esfincter-inferior|flexura-)/.test(region.id), `${id}/${region.id} sem desenho`).toBe(true);
      }
    }
  });
  it("o ponto fica dentro da imagem e não pula entre trechos da mesma imagem", () => {
    for (const { id, route, P } of ready) {
      const legs = mapLegs(id, route, P);
      let before: ReturnType<typeof mapSpot>;
      for (let s = 0; s <= P.stop; s += P.stop / 600) {
        const spot = mapSpot(legs, s)!,
          [w, h] = mapPlates[spot.leg.plate].size;
        expect(spot.at[0] >= 0 && spot.at[0] <= w && spot.at[1] >= 0 && spot.at[1] <= h, `${id} ${spot.leg.region}`).toBe(true);
        if (before && before.leg.plate === spot.leg.plate) expect(Math.hypot(spot.at[0] - before.at[0], spot.at[1] - before.at[1]), `${id} ${before.leg.region} → ${spot.leg.region}`).toBeLessThan(h * 0.09);
        before = spot;
      }
    }
  });
  it("segue a ordem do corpo: cabeça, peito e pulmão certo", () => {
    const plates = (id: (typeof routeIds)[number]) => [...new Set(mapLegs(id, lumenRoutes[id], prepareRoute(lumenRoutes[id])).map((l) => l.plate))];
    expect(plates("via-aerea")).toEqual(["cabeca", "peito"]);
    expect(plates("urina")).toEqual(["rim", "rins", "pelve-homem"]);
    expect(plates("urina-feminina")).toEqual(["rim", "rins", "pelve-mulher"]);
    expect(plates("agua")).toEqual(["cabeca", "digestao", "figado", "coracao", "rim", "rins", "pelve-homem"]);
    // De frente, o lado direito da pessoa fica à esquerda da imagem.
    const end = (id: (typeof routeIds)[number]) => mapSpot(mapLegs(id, lumenRoutes[id], prepareRoute(lumenRoutes[id])), 1e9)!.at[0];
    expect(end("via-aerea")).toBeLessThan(200);
    expect(end("via-aerea-esquerda")).toBeGreaterThan(200);
  });
  it("tem imagem e informação para cada chapa", () => {
    for (const id of Object.keys(mapPlates)) {
      expect(existsSync(`public/medicine/mapa/${id}.webp`), id).toBe(true);
      expect(plateInfo[id as keyof typeof plateInfo].place.length).toBeGreaterThan(3);
    }
  });
});

describe("aberturas de verdade", () => {
  const places = ready.filter(({ id }) => ["urina", "sangue", "vias-biliares", "ventriculos", "digestao"].includes(id)).flatMap(({ id, P }) => boresOf(P, rest).map((bore) => ({ id, P, bore })));
  it("existem no rim, no coração, na aorta, na bile, no cérebro e no ceco", () => {
    const has = (id: string, region: string) => places.some((p) => p.id === id && p.bore.region.id === region);
    for (const [id, region] of [["urina", "pelve"], ["urina", "calice-maior"], ["urina", "coletor"], ["urina", "bexiga"], ["sangue", "arco"], ["sangue", "atrio-direito"], ["vias-biliares", "cistico"], ["vias-biliares", "ampola"], ["ventriculos", "quarto"], ["digestao", "ceco"]]) expect(has(id, region), `${id}/${region}`).toBe(true);
    expect(places.filter((p) => p.id === "sangue" && p.bore.region.id === "arco")).toHaveLength(3);
  });
  it("são túneis: abrem na parede e seguem para fora dela", () => {
    for (const { id, P, bore } of places) {
      const name = `${id}/${bore.region.id}`;
      expect(insideBore(bore, bore.root), name).toBeGreaterThan(0.9);
      expect(insideBore(bore, bore.root.clone().addScaledVector(new T.Vector3(0.3, 0.5, 0.8).cross(bore.dir).normalize(), bore.cut * 1.3)), name).toBeLessThan(0);
      const { geometry, end } = boreSleeve(P, bore);
      expect(end.distanceTo(bore.root), name).toBeGreaterThan(bore.f.radius * 2);
      expect([...geometry.attributes.position.array].every(Number.isFinite), name).toBe(true);
    }
  });
});
