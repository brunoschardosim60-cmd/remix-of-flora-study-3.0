import { describe, expect, it } from "vitest";
import { medicalSources } from "@/lib/medicineData";
import { angleOf, landmarkPoint, lumenForPart, lumenHref, lumenRoutes, prepareRoute, routeIds, wallRadius, vectorOf } from "./lumenRoutes";

const prepared = Object.fromEntries(routeIds.map((id) => [id, prepareRoute(lumenRoutes[id], 0.1)])) as Record<
  (typeof routeIds)[number],
  ReturnType<typeof prepareRoute>
>;
const span = (id: (typeof routeIds)[number], region: string) => {
  const [a, b] = prepared[id].spans[region];
  return b - a;
};

describe("Por dentro · trajetos", () => {
  it("usa medidas de referência citadas nas fontes", () => {
    // OpenStax 25.2: uretra masculina em média 20 cm e feminina cerca de 4 cm.
    const male = prepared["uretra-masculina"].spans.bexiga[0] - prepared["uretra-masculina"].knotS[1];
    expect(male).toBeGreaterThan(18);
    expect(male).toBeLessThan(22);
    const female = prepared["uretra-feminina"].spans.bexiga[0] - prepared["uretra-feminina"].knotS[1];
    expect(female).toBeGreaterThan(3.4);
    expect(female).toBeLessThan(4.6);
    // OpenStax 22.1: 16 a 20 cartilagens em C.
    const rings = lumenRoutes["via-aerea"].regions.find((r) => r.id === "traqueia")!.features![0];
    expect(rings.kind === "rings" && rings.count >= 16 && rings.count <= 20).toBe(true);
    expect(span("via-aerea", "traqueia")).toBeGreaterThan(10);
    expect(span("via-aerea", "traqueia")).toBeLessThan(12.5);
  });

  it("faz o brônquio direito mais curto, mais largo e mais vertical que o esquerdo", () => {
    const right = lumenRoutes["bronquio-direito"],
      left = lumenRoutes["bronquio-esquerdo"];
    expect(span("bronquio-direito", "principal")).toBeLessThan(span("bronquio-esquerdo", "principal"));
    expect(right.knots[0].r).toBeGreaterThan(left.knots[0].r);
    const tilt = (k: typeof right.knots) => {
      const [a, b] = [k[0].p, k[k.length - 1].p];
      return Math.atan2(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]));
    };
    expect(tilt(right.knots)).toBeLessThan(tilt(left.knots));
  });

  it.each(routeIds)("%s tem parede válida em todo o trajeto e nos dois estados", (id) => {
    const P = prepared[id];
    for (let i = 0; i < P.rings.length; i += 3)
      for (let k = 0; k < 24; k++)
        for (const state of [
          { breath: 0, voiding: 0 },
          { breath: 1, voiding: 1 },
        ]) {
          const rho = wallRadius(P, i, (k / 24) * Math.PI * 2, state);
          expect(Number.isFinite(rho)).toBe(true);
          expect(rho).toBeGreaterThanOrEqual(0);
          expect(rho).toBeLessThan(5);
        }
    // A câmera para antes do fim e o caminho dela nunca encosta na parede.
    expect(P.stop).toBeLessThan(P.length);
    for (let i = 0; P.rings[i] && P.rings[i].s <= P.stop; i++) {
      const minimum = Math.min(...Array.from({ length: 32 }, (_, k) => wallRadius(P, i, (k / 32) * Math.PI * 2, { breath: 0, voiding: 0 })));
      expect(minimum, `${id} em ${P.rings[i].s.toFixed(1)} cm`).toBeGreaterThan(0.02);
    }
  });

  it.each(routeIds)("%s tem estações em ordem, com fonte cadastrada, e estruturas nomeadas dentro do trajeto", (id) => {
    const route = lumenRoutes[id],
      P = prepared[id];
    const positions = route.stations.map((s) => P.sAt(...s.at));
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    for (const station of route.stations) {
      expect(medicalSources[station.sourceId], station.title).toBeDefined();
      expect(station.text.length).toBeGreaterThan(60);
    }
    for (const mark of route.landmarks) {
      const { s, point } = landmarkPoint(P, mark, { breath: 0.5, voiding: 0 });
      expect(s).toBeGreaterThanOrEqual(0);
      expect(s).toBeLessThanOrEqual(P.length);
      expect(Number.isFinite(point.length()), mark.name).toBe(true);
    }
    for (const next of route.next ?? []) expect(lumenRoutes[next.route]).toBeDefined();
  });

  it("abre a glote na inspiração e fecha os esfíncteres em repouso", () => {
    const air = prepared["via-aerea"];
    const glottis = Math.round(air.sAt("laringe", 0.56) / air.step);
    const lateral = angleOf(air.rings[glottis], vectorOf({ right: 1 }));
    const inspired = wallRadius(air, glottis, lateral, { breath: 1, voiding: 0 });
    const expired = wallRadius(air, glottis, lateral, { breath: 0, voiding: 0 });
    expect(inspired).toBeGreaterThan(expired * 1.5);

    const male = prepared["uretra-masculina"];
    const sphincter = Math.round(male.sAt("membranosa", 0.5) / male.step);
    const theta = angleOf(male.rings[sphincter], vectorOf({ anterior: 1 }));
    expect(wallRadius(male, sphincter, theta, { breath: 0, voiding: 0 })).toBeLessThan(
      wallRadius(male, sphincter, theta, { breath: 0, voiding: 1 }) * 0.5,
    );
  });

  it("fecha a cúpula da bexiga e divide a traqueia em dois lúmens na carina", () => {
    const male = prepared["uretra-masculina"];
    const top = male.rings.length - 1;
    expect(wallRadius(male, top, 0, { breath: 0, voiding: 0 })).toBeLessThan(0.05);
    const air = prepared["via-aerea"];
    const end = air.rings.length - 1;
    const between = angleOf(air.rings[end], vectorOf({ anterior: 1 }));
    const side = angleOf(air.rings[end], vectorOf({ left: 1 }));
    expect(wallRadius(air, end, between, { breath: 0, voiding: 0 })).toBeLessThan(0.05);
    expect(wallRadius(air, end, side, { breath: 0, voiding: 0 })).toBeGreaterThan(1);
  });

  it("liga estruturas do atlas ao percurso certo e ignora paredes que não são luz", () => {
    expect(lumenForPart("Traqueia trachea")).toEqual({ route: "via-aerea", trecho: "traqueia" });
    expect(lumenForPart("Right main bronchus")).toEqual({ route: "bronquio-direito" });
    expect(lumenForPart("Brônquio principal esquerdo")).toEqual({ route: "bronquio-esquerdo" });
    expect(lumenForPart("Epiglottis")?.trecho).toBe("laringofaringe");
    expect(lumenForPart("Nasopharynx")?.trecho).toBe("nasofaringe");
    expect(lumenForPart("Urinary bladder")).toEqual({ route: "uretra-masculina", trecho: "bexiga" });
    expect(lumenForPart("Female urethra")?.route).toBe("uretra-feminina");
    for (const wall of ["Bronchial artery", "Trachealis muscle", "Nasal bone", "Recurrent laryngeal nerve", "Femur"])
      expect(lumenForPart(wall)).toBeUndefined();
  });

  it("todo trecho usado como entrada existe no seu percurso", () => {
    for (const name of ["trachea", "larynx", "epiglottis", "nasopharynx", "oropharynx", "nasal cavity", "nostril", "urinary bladder", "bronchus"]) {
      const hit = lumenForPart(name)!;
      if (hit.trecho) expect(lumenRoutes[hit.route].regions.map((r) => r.id)).toContain(hit.trecho);
    }
    expect(lumenHref("via-aerea", "traqueia")).toBe("/medicina/anatomia/3d?lumen=via-aerea&trecho=traqueia");
    for (const id of routeIds) for (const exit of lumenRoutes[id].exits ?? []) expect(exit.href).toMatch(/^\/medicina\/anatomia\/3d\?lab=(alveolus|nephron)&orgao=/);
  });
});
