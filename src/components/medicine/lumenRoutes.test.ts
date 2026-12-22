import { describe, expect, it } from "vitest";
import { medicalSources } from "@/lib/medicineData";
import {
  breathing,
  angleOf,
  contraction,
  insideOpening,
  landmarkPoint,
  lumenForPart,
  lumenHref,
  lumenRoutes,
  placeAt,
  pointOn,
  prepareRoute,
  routeIds,
  travelOf,
  valveOpen,
  wallRadius,
  vectorOf,
} from "./lumenRoutes";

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
    // Nas divisões a câmera sai do meio do anel para a luz escolhida, então a distância é medida a partir dela.
    for (let i = 0; P.rings[i] && P.rings[i].s <= P.stop; i++) {
      const minimum = Math.min(
        ...Array.from({ length: 48 }, (_, k) => {
          const theta = (k / 48) * Math.PI * 2;
          return pointOn(P.rings[i], theta, wallRadius(P, i, theta, { breath: 0, voiding: 0 })).distanceTo(P.rings[i].eye);
        }),
      );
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
    const end = air.rings.findIndex((r) => air.route.regions[r.region].id === "principal") - 1;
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
    for (const id of routeIds)
      for (const exit of lumenRoutes[id].exits ?? []) {
        expect(exit.href).toMatch(/^\/medicina\/anatomia\/3d\?(lab=[a-z]+(&orgao=[a-z]+)?|lumen=[a-z-]+(&trecho=[a-z-]+)?|sistema=[a-z]+)$/);
        const lumen = new URLSearchParams(exit.href.split("?")[1]);
        if (lumen.has("lumen")) {
          const target = lumenRoutes[lumen.get("lumen") as (typeof routeIds)[number]];
          expect(target, exit.href).toBeDefined();
          if (lumen.has("trecho")) expect(target.regions.map((r) => r.id)).toContain(lumen.get("trecho"));
        }
      }
  });

  // Raio mínimo e médio da parede num ponto do trajeto, em vários ângulos.
  const wall = (id: (typeof routeIds)[number], region: string, u: number, state: Parameters<typeof wallRadius>[3]) => {
    const P = prepared[id];
    const i = Math.round(P.sAt(region, u) / P.step);
    const all = Array.from({ length: 48 }, (_, k) => wallRadius(P, i, (k / 48) * Math.PI * 2, state));
    return { min: Math.min(...all), mean: all.reduce((a, b) => a + b, 0) / all.length, all };
  };

  it("segue o ciclo cardíaco de OpenStax 19.3", () => {
    // Sístole atrial, depois ventricular; valvas AV abertas na diástole, semilunares na ejeção.
    expect(contraction(0.06, "atrial")).toBeGreaterThan(0.5);
    expect(contraction(0.3, "atrial")).toBe(0);
    expect(contraction(0.3, "ventricular")).toBeGreaterThan(0.5);
    expect(contraction(0.7, "ventricular")).toBe(0);
    expect(valveOpen(0.7, "av")).toBeGreaterThan(0.9);
    expect(valveOpen(0.3, "av")).toBeLessThan(0.05);
    expect(valveOpen(0.3, "semilunar")).toBeGreaterThan(0.9);
    expect(valveOpen(0.7, "semilunar")).toBeLessThan(0.05);
    // Nunca as duas abertas ao mesmo tempo.
    for (let b = 0; b < 1; b += 0.005) expect(Math.min(valveOpen(b, "av"), valveOpen(b, "semilunar"))).toBeLessThan(0.2);
  });

  it("abre e fecha as valvas com o batimento, sem fechar a passagem da câmera", () => {
    const diastole = { breath: 0, voiding: 0, beat: 0.7 },
      systole = { breath: 0, voiding: 0, beat: 0.3 };
    for (const [id, av, semi] of [
      ["coracao-direito", "tricuspide", "valva-pulmonar"],
      ["coracao-esquerdo", "mitral", "valva-aortica"],
    ] as const) {
      expect(wall(id, av, 0.5, systole).mean).toBeLessThan(0.35 * wall(id, av, 0.5, diastole).mean);
      expect(wall(id, semi, 0.5, diastole).mean).toBeLessThan(0.35 * wall(id, semi, 0.5, systole).mean);
      for (const state of [diastole, systole]) {
        const P = prepared[id];
        for (let i = 0; i < P.rings.length && P.rings[i].s <= P.stop; i += 2)
          for (let k = 0; k < 32; k++) expect(wallRadius(P, i, (k / 32) * Math.PI * 2, state)).toBeGreaterThan(0.02);
      }
    }
    // A tricúspide fecha em três linhas de contato; a mitral, em duas.
    const lobes = (id: "coracao-direito" | "coracao-esquerdo", region: string) => {
      const { all } = wall(id, region, 0.5, systole);
      return all.filter((v, k) => v > all[(k + 47) % 48] && v >= all[(k + 1) % 48]).length;
    };
    expect(lobes("coracao-direito", "tricuspide")).toBe(3);
    expect(lobes("coracao-esquerdo", "mitral")).toBe(2);
    // A câmara contrai na sua sístole.
    expect(wall("coracao-direito", "ventriculo-direito", 0.5, systole).mean).toBeLessThan(wall("coracao-direito", "ventriculo-direito", 0.5, diastole).mean);
  });

  it("mantém a parede do coração inteira em todo o batimento, sem degraus fora das valvas", () => {
    for (const id of ["coracao-direito", "coracao-esquerdo"] as const) {
      const P = prepareRoute(lumenRoutes[id]);
      for (const beat of [0, 0.06, 0.2, 0.3, 0.45, 0.6, 0.7]) {
        const state = { breath: 0, voiding: 0, beat };
        for (let i = 1; i < P.rings.length && P.rings[i].s <= P.stop; i++) {
          if (P.route.regions[P.rings[i].region].features?.some((f) => f.kind === "valve")) continue;
          for (let k = 0; k < 24; k++) {
            const theta = (k / 24) * Math.PI * 2;
            const a = wallRadius(P, i - 1, theta, state),
              b = wallRadius(P, i, theta, state);
            expect(Math.abs(a - b) / Math.min(a, b)).toBeLessThan(0.4);
          }
        }
      }
    }
  });

  it("mede o ureter como em OpenStax 25.2 e move as ondas de peristaltismo", () => {
    const P = prepared.ureter;
    const length = P.spans.bexiga[0] - P.spans.abdominal[0];
    expect(length).toBeGreaterThan(26);
    expect(length).toBeLessThan(32);
    // Num ponto fixo, a passagem de uma onda aperta a luz e depois solta.
    const over = Array.from({ length: 16 }, (_, k) => wall("ureter", "abdominal", 0.5, { breath: 0, voiding: 0, time: k * 0.25 }).mean);
    expect(Math.min(...over)).toBeLessThan(0.6 * Math.max(...over));
  });

  it("estreita no aqueduto e fecha o esfíncter da ampola em jejum", () => {
    const P = prepared.ventriculos;
    const narrowest = (region: string) => {
      const [a, b] = P.spans[region];
      let low = Infinity;
      for (let i = Math.ceil(a / P.step); i <= b / P.step; i++) low = Math.min(low, P.rings[i].r);
      return low;
    };
    for (const region of ["corpo-lateral", "terceiro", "quarto", "subaracnoide"]) expect(narrowest("aqueduto")).toBeLessThan(narrowest(region));
    const fasting = wall("vias-biliares", "ampola", 0.6, { breath: 0, voiding: 0 }).mean;
    const meal = wall("vias-biliares", "ampola", 0.6, { breath: 0, voiding: 1 }).mean;
    expect(fasting).toBeLessThan(0.6 * meal);
  });

  it("marca o trajeto dos alvéolos como ampliado e mostra as cavidades na parede", () => {
    expect(lumenRoutes.alveolos.magnified).toBe(true);
    const sac = wall("alveolos", "saco", 0.5, { breath: 0.5, voiding: 0 }).all;
    const plain = wall("alveolos", "terminal", 0.5, { breath: 0.5, voiding: 0 }).all;
    const spread = (v: number[]) => Math.max(...v) / Math.min(...v);
    expect(spread(sac)).toBeGreaterThan(spread(plain) + 0.1);
  });

  it("leva as estruturas do atlas aos novos trajetos", () => {
    expect(lumenForPart("Right atrium")).toEqual({ route: "coracao-direito", trecho: "atrio-direito" });
    expect(lumenForPart("Valva tricúspide")?.trecho).toBe("tricuspide");
    expect(lumenForPart("Pulmonary trunk")).toEqual({ route: "coracao-direito", trecho: "tronco-pulmonar" });
    expect(lumenForPart("Mitral valve")).toEqual({ route: "coracao-esquerdo", trecho: "mitral" });
    expect(lumenForPart("Arch of aorta")?.trecho).toBe("arco");
    expect(lumenForPart("Heart")?.route).toBe("coracao-direito");
    expect(lumenForPart("Cerebral aqueduct")).toEqual({ route: "ventriculos", trecho: "aqueduto" });
    expect(lumenForPart("Common bile duct")).toEqual({ route: "vias-biliares", trecho: "coledoco" });
    expect(lumenForPart("Gallbladder")?.trecho).toBe("cistico");
    expect(lumenForPart("Left ureter")?.route).toBe("ureter");
    expect(lumenForPart("Bronchiole")?.route).toBe("alveolos");
    for (const name of ["right atrium", "left ventricle", "aortic valve", "third ventricle", "fourth ventricle", "hepatopancreatic ampulla", "renal pelvis"]) {
      const hit = lumenForPart(name)!;
      expect(hit, name).toBeDefined();
      if (hit.trecho) expect(lumenRoutes[hit.route].regions.map((r) => r.id)).toContain(hit.trecho);
    }
  });

  it("sobe até a papila renal no sentido contrário ao da urina", () => {
    const rim = lumenRoutes.rim;
    expect(rim.upstream).toBe(true);
    expect(rim.regions.at(-1)!.features!.some((f) => f.kind === "papilla")).toBe(true);
    // A câmera para antes da papila, que fica no fim do cálice menor.
    const P = prepared.rim;
    const papilla = rim.regions.at(-1)!.features!.find((f) => f.kind === "papilla")!;
    expect(papilla.kind === "papilla" && P.stop < P.sAt("calice-menor", papilla.at) - 0.3).toBe(true);
    expect(lumenForPart("Renal pelvis")).toEqual({ route: "rim", trecho: "pelve" });
    expect(lumenForPart("Minor calyx")?.trecho).toBe("calice-menor");
    expect(lumenForPart("Kidney")?.route).toBe("rim");
  });

  it("mostra vilosidades de 0,5 a 1 mm e pregas só até o íleo, como em OpenStax 23.5", () => {
    const gut = lumenRoutes["intestino-delgado"];
    for (const region of gut.regions)
      for (const f of region.features ?? [])
        if (f.kind === "villi") {
          expect(f.length[0]).toBeGreaterThanOrEqual(0.05);
          expect(f.length[1]).toBeLessThanOrEqual(0.1);
        }
    const plicae = (id: string) => gut.regions.find((r) => r.id === id)!.features?.find((f) => f.kind === "plicae");
    expect(plicae("duodeno")).toBeDefined();
    expect(plicae("jejuno")).toBeDefined();
    expect(plicae("ileo-distal")).toBeUndefined();
    expect(gut.scaleNote).toBeTruthy();
    expect(lumenForPart("Jejunum")).toEqual({ route: "intestino-delgado", trecho: "jejuno" });
    expect(lumenForPart("Ileocecal valve")?.trecho).toBe("valva-ileocecal");
    expect(lumenRoutes["vias-biliares"].next?.[0].route).toBe("intestino-delgado");
  });
});

describe("via aérea num caminho só", () => {
  const still = { breath: 0.5, voiding: 0 };
  const airways = routeIds.filter((id) => id.startsWith("via-aerea"));
  const ringsOf = (id: (typeof routeIds)[number], region: string) => prepared[id].rings.map((r, i) => ({ r, i })).filter(({ r }) => prepared[id].route.regions[r.region].id === region);
  const toward = (id: (typeof routeIds)[number], i: number, dir: Parameters<typeof vectorOf>[0]) => {
    const theta = angleOf(prepared[id].rings[i], vectorOf(dir));
    return wallRadius(prepared[id], i, theta, still);
  };

  it.each(airways)("%s vai da entrada à divisão lobar sem salto da câmera", (id) => {
    const P = prepared[id];
    expect(P.stop).toBeGreaterThan(P.spans.lobar[0]);
    for (let i = 1; i < P.rings.length; i++) {
      const step = P.rings[i].eye.distanceTo(P.rings[i - 1].eye);
      expect(step, `${id} em ${P.rings[i].s.toFixed(1)} cm`).toBeLessThan(P.step * 1.7);
      expect(step, `${id} em ${P.rings[i].s.toFixed(1)} cm`).toBeGreaterThan(P.step * 0.3);
    }
  });

  it("tem duas cavidades nasais, separadas pelo septo, que se juntam nas coanas", () => {
    const route = lumenRoutes["via-aerea"];
    for (const id of ["vestibulo", "cavidade-nasal"]) expect(route.regions.find((r) => r.id === id)!.mirror, id).toBe(true);
    // Nenhuma das duas cruza o meio: sobra a espessura do septo entre elas.
    for (const { r, i } of ringsOf("via-aerea", "cavidade-nasal")) expect(r.c.x + toward("via-aerea", i, { left: 1 })).toBeLessThan(-0.05);
    const choanae = ringsOf("via-aerea", "coanas");
    const first = choanae[0].i,
      last = choanae[choanae.length - 1].i;
    expect(toward("via-aerea", first, { right: 1 })).toBeCloseTo(toward("via-aerea", first, { left: 1 }), 3);
    expect(toward("via-aerea", first, { superior: 1 })).toBeLessThan(0.05);
    expect(toward("via-aerea", last, { superior: 1 })).toBeGreaterThan(0.8);
    for (const name of ["Coana direita", "Coana esquerda"]) expect(route.landmarks.some((m) => m.name === name), name).toBe(true);
  });

  it("abre a orofaringe para a boca, com língua, dentes, tonsilas e úvula", () => {
    const route = lumenRoutes["via-aerea"],
      P = prepared["via-aerea"];
    const opening = route.regions.find((r) => r.id === "orofaringe")!.features!.find((f) => f.kind === "opening")!;
    expect(opening.kind === "opening" && opening.tonsils).toBe(true);
    const mouth = route.annexes!.find((a) => opening.kind === "opening" && a.id === opening.annex)!;
    const kinds = mouth.regions.flatMap((r) => r.features ?? []).map((f) => f.kind);
    expect(kinds).toEqual(expect.arrayContaining(["tongue", "teeth"]));
    const i = Math.round(P.sAt("orofaringe", 0.36) / P.step);
    expect(insideOpening(P, i, angleOf(P.rings[i], vectorOf({ anterior: 1 })))).toBeGreaterThan(0.8);
    expect(insideOpening(P, i, angleOf(P.rings[i], vectorOf({ posterior: 1 })))).toBeLessThan(0);
    // O tubo da boca começa depois da parede da faringe, para a frente.
    expect(mouth.knots[0].p[2]).toBeGreaterThan(P.rings[i].c.z + P.rings[i].r);
    const uvula = route.regions.flatMap((r) => r.features ?? []).filter((f) => f.kind === "leaf" && f.hang);
    expect(uvula).toHaveLength(1);
  });

  it("segue da traqueia para o brônquio sem degrau, e o outro brônquio fica à vista", () => {
    for (const id of airways) {
      const side = id.endsWith("esquerda") ? ("left" as const) : ("right" as const),
        opposite = side === "left" ? ("right" as const) : ("left" as const);
      const P = prepared[id];
      const start = ringsOf(id, "principal")[0].i;
      const tube = P.rings[start],
        carina = P.rings[start - 1];
      // A luz escolhida, no fim da carina, tem o centro e o raio do brônquio que começa ali.
      expect(toward(id, start - 1, { [side]: 1 }), id).toBeCloseTo(tube.c.distanceTo(carina.c) + tube.r, 2);
      const other = lumenRoutes[id].annexes!.find((a) => a.id === "outro-bronquio")!.knots[0];
      expect(toward(id, start - 1, { [opposite]: 1 }), id).toBeCloseTo(Math.abs(other.p[0]) + other.r, 2);
      expect(Math.sign(tube.c.x)).toBe(side === "left" ? 1 : -1);
      const signs = lumenRoutes[id].landmarks.filter((m) => m.sign).map((m) => m.name);
      expect(signs).toEqual(["Brônquio principal direito", "Brônquio principal esquerdo"]);
    }
  });

  it("deixa trocar nariz por boca e direito por esquerdo sem perder o lugar", () => {
    for (const id of airways)
      for (const choice of lumenRoutes[id].switches!) {
        expect(choice.options.some((o) => o.route === id), id).toBe(true);
        for (const o of choice.options) expect(lumenRoutes[o.route].listed).toBe(o.route.replace("-esquerda", ""));
        for (const [region] of [choice.from, choice.until].filter((x): x is [string, number] => !!x)) expect(prepared[id].spans[region]).toBeDefined();
      }
    // O trecho antes da carina é o mesmo nos dois lados: a troca cai no mesmo ponto.
    const [right, left] = [prepared["via-aerea"], prepared["via-aerea-esquerda"]];
    const s = right.sAt("traqueia", 0.9);
    const { from } = travelOf(left, placeAt(right, s));
    expect(from).toBeCloseTo(s, 1);
  });

  it("calcula de onde a câmera sai e até onde vai, na ida e na volta", () => {
    const P = prepared["via-aerea"];
    expect(travelOf(P)).toEqual({ from: 0.05, to: P.stop, floor: 0.05 });
    const back = travelOf(P, null, true);
    expect(back.from).toBe(P.stop);
    expect(back.to).toBe(1.2);
    expect(travelOf(P, "traqueia:0.5").from).toBeCloseTo(P.sAt("traqueia", 0.5), 6);
    expect(travelOf(P, "nao-existe").from).toBe(0.05);
    expect(travelOf(P, 999).from).toBe(P.stop);
  });
});

describe("tubo digestivo por dentro", () => {
  const wallAt = (id: (typeof routeIds)[number], region: string, u: number, state: Parameters<typeof wallRadius>[3], theta: number) => {
    const P = prepared[id];
    const i = Math.round(P.sAt(region, u) / P.step);
    return wallRadius(P, i, theta, state);
  };

  it("mede o esôfago com cerca de 25 cm e desce a onda de peristaltismo, como em OpenStax 23.3", () => {
    const P = prepared["esofago-estomago"];
    const length = P.spans["esfincter-inferior"][1] - P.spans["esfincter-superior"][0];
    expect(length).toBeGreaterThan(24);
    expect(length).toBeLessThan(27.5);
    const over = Array.from({ length: 16 }, (_, k) => wallAt("esofago-estomago", "esofago", 0.5, { breath: 0, voiding: 0, time: k * 0.5 }, 0.3));
    expect(Math.min(...over)).toBeLessThan(0.6 * Math.max(...over));
    // Ondas de mistura do antro a cada 20 segundos.
    const antro = lumenRoutes["esofago-estomago"].regions.find((r) => r.id === "antro")!.features!.find((f) => f.kind === "peristalsis")!;
    expect(antro.kind === "peristalsis" && antro.spacing / antro.speed).toBe(20);
    expect(lumenRoutes["esofago-estomago"].next?.[0].route).toBe("intestino-delgado");
  });

  it("tem as quatro regiões do estômago, pregas e o esfíncter pilórico", () => {
    const ids = lumenRoutes["esofago-estomago"].regions.map((r) => r.id);
    for (const id of ["cardia", "corpo", "antro", "canal-pilorico"]) expect(ids).toContain(id);
    const corpo = lumenRoutes["esofago-estomago"].regions.find((r) => r.id === "corpo")!;
    expect(corpo.features!.some((f) => f.kind === "ridges")).toBe(true);
    const pylorus = lumenRoutes["esofago-estomago"].regions.find((r) => r.id === "canal-pilorico")!;
    expect(pylorus.features!.some((f) => f.kind === "sphincter")).toBe(true);
    // O corpo é bem mais largo que o esôfago.
    const mean = (region: string) => {
      const all = Array.from({ length: 32 }, (_, k) => wallAt("esofago-estomago", region, 0.5, { breath: 0, voiding: 0 }, (k / 32) * Math.PI * 2));
      return all.reduce((a, b) => a + b, 0) / all.length;
    };
    expect(mean("corpo")).toBeGreaterThan(3 * mean("esofago"));
  });

  it("põe haustros no colo, mas não no reto nem no canal anal, como em OpenStax 23.5", () => {
    const gut = lumenRoutes["intestino-grosso"];
    const has = (id: string, kind: string) => gut.regions.find((r) => r.id === id)!.features?.some((f) => f.kind === kind) ?? false;
    for (const id of ["ceco", "ascendente", "transverso", "descendente", "sigmoide"]) expect(has(id, "haustra"), id).toBe(true);
    expect(has("reto", "haustra")).toBe(false);
    expect(has("canal-anal", "haustra")).toBe(false);
    // Três válvulas retais e dois esfíncteres no canal anal.
    expect(gut.regions.find((r) => r.id === "reto")!.features!.filter((f) => f.kind === "mound" && f.height > 0)).toHaveLength(3);
    expect(gut.regions.find((r) => r.id === "canal-anal")!.features!.filter((f) => f.kind === "sphincter")).toHaveLength(2);
    expect(gut.scaleNote).toBeTruthy();
  });

  it("deixa a luz do colo transverso quase triangular, com as tênias nos cantos", () => {
    const P = prepared["intestino-grosso"];
    // No meio de um haustro (6 no colo transverso), longe das pregas em meia-lua.
    const i = Math.round(P.sAt("transverso", 0.5 + 1 / 12) / P.step);
    const front = angleOf(P.rings[i], vectorOf({ anterior: 1 }));
    const at = (theta: number) => wallRadius(P, i, theta, { breath: 0, voiding: 0 });
    const bands = [0, 1, 2].map((k) => at(front + (k * 2 * Math.PI) / 3));
    const between = [0, 1, 2].map((k) => at(front + ((k + 0.5) * 2 * Math.PI) / 3));
    expect(Math.max(...bands)).toBeLessThan(Math.min(...between));
  });

  it("liga o atlas aos novos trajetos sem confundir nomes parecidos", () => {
    expect(lumenForPart("Esophagus")).toEqual({ route: "esofago-estomago", trecho: "esofago" });
    expect(lumenForPart("Abdominal part of esophagus")?.trecho).toBe("esfincter-inferior");
    expect(lumenForPart("Stomach")).toEqual({ route: "esofago-estomago", trecho: "corpo" });
    expect(lumenForPart("Pyloric antrum")?.trecho).toBe("antro");
    expect(lumenForPart("Fundus of stomach")?.trecho).toBe("cardia");
    expect(lumenForPart("Cecum")).toEqual({ route: "intestino-grosso", trecho: "ceco" });
    expect(lumenForPart("Vermiform appendix")?.trecho).toBe("ceco");
    expect(lumenForPart("Transverse colon")?.trecho).toBe("transverso");
    expect(lumenForPart("Left colic flexure")?.trecho).toBe("flexura-esquerda");
    expect(lumenForPart("Sigmoid colon")?.trecho).toBe("sigmoide");
    expect(lumenForPart("Rectum")?.trecho).toBe("reto");
    expect(lumenForPart("Anal canal")?.trecho).toBe("canal-anal");
    for (const other of ["Colo do fêmur", "Rectus abdominis", "Gastric impression", "Transverse pericardial sinus", "Sigmoid artery", "Transverse mesocolon", "Esophageal plexus"])
      expect(lumenForPart(other), other).toBeUndefined();
    for (const id of ["esofago-estomago", "intestino-grosso"] as const)
      for (const station of lumenRoutes[id].stations) expect(medicalSources[station.sourceId], station.title).toBeDefined();
  });
});

describe("respiração do pulmão isolado", () => {
  it("enche em 2 s e esvazia em 3 s, 12 vezes por minuto", () => {
    expect(breathing(0)).toBe(0);
    expect(breathing(2)).toBe(1);
    expect(breathing(5)).toBeCloseTo(0, 6);
    expect(breathing(1)).toBeGreaterThan(breathing(0.5));
    expect(breathing(3.5)).toBeLessThan(breathing(2.5));
    expect(60 / 5).toBe(12);
  });
});
