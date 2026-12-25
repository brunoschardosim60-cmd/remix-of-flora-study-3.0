import * as T from "three";
import { describe, expect, it } from "vitest";
import { medicalSources } from "@/lib/medicineData";
import {
  angleOf, breathing, contraction, landmarkPoint, listedIds, lumenForPart, lumenHref, lumenRoutes, placeAt, placeNow, prepareRoute, resolveRoute,
  ringWall, routeIds, startAt, valveOpen, vectorOf, wallRadius, type FlowState, type PreparedRoute, type RouteId,
} from "./lumenRoutes";
import { leafPoint, valvesOf } from "./lumenValve";

const still: FlowState = { breath: 0.5, voiding: 0, time: 0 };
const made = new Map<RouteId, PreparedRoute>();
const prepared = (id: RouteId) => made.get(id) ?? made.set(id, prepareRoute(lumenRoutes[id])).get(id)!;
const region = (id: RouteId, name: string) => lumenRoutes[id].regions.find((r) => r.id === name)!;
const span = (id: RouteId, name: string) => prepared(id).spans[name][1] - prepared(id).spans[name][0];
const ringAt = (id: RouteId, name: string, u: number) => Math.round(prepared(id).sAt(name, u) / prepared(id).step);
/** Raio médio da parede num ponto do caminho. */
const mean = (id: RouteId, name: string, u: number, state = still) => {
  const wall = ringWall(prepared(id), ringAt(id, name, u), state);
  return Array.from({ length: 32 }, (_, k) => wall((k / 32) * Math.PI * 2)).reduce((a, b) => a + b, 0) / 32;
};
/** Os trechos aparecem nesta ordem no caminho. */
const inOrder = (id: RouteId, names: string[]) => {
  const at = names.map((name) => lumenRoutes[id].regions.findIndex((r) => r.id === name));
  expect(at, names.join(" → ")).not.toContain(-1);
  expect(at).toEqual([...at].sort((a, b) => a - b));
};

describe("Por dentro · cada viagem é um tubo só", () => {
  it.each(routeIds)("%s: trechos, lugares e fontes existem, e a parede não tem buraco", (id) => {
    const route = lumenRoutes[id],
      P = prepared(id),
      ids = route.regions.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const k of route.knots) expect(ids).toContain(k.region);
    for (const name of ids) expect(P.spans[name], name).toBeDefined();
    for (const place of [...route.stations, ...route.landmarks]) expect(ids).toContain(place.at[0]);
    for (const s of route.stations) {
      expect(medicalSources[s.sourceId], s.title).toBeDefined();
      if (s.back?.sourceId) expect(medicalSources[s.back.sourceId], s.title).toBeDefined();
      expect(s.text.length, s.title).toBeGreaterThan(60);
    }
    const at = route.stations.map((s) => P.sAt(...s.at));
    expect(at).toEqual([...at].sort((a, b) => a - b));
    for (const mark of route.landmarks) expect(Number.isFinite(landmarkPoint(P, mark, still).point.length()), mark.name).toBe(true);
    // O contorno fecha a volta: a costura do tubo não vira rasgo.
    const open = P.rings.filter((ring, i) => {
      const wall = ringWall(P, i, still);
      return Math.abs(wall(0) - wall(Math.PI * 2 - 1e-6)) > 0.01;
    });
    expect(open.map((ring) => route.regions[ring.region].id)).toEqual([]);
    let broken = 0;
    P.rings.forEach((_, i) => {
      const wall = ringWall(P, i, still);
      for (let k = 0; k < 6; k++) if (!(wall(k) >= 0)) broken++;
    });
    expect(broken).toBe(0);
    expect(P.stop).toBeLessThanOrEqual(P.length);
  });

  it.each(routeIds)("%s: a câmera nunca salta de um lugar para outro", (id) => {
    const { rings, stop } = prepared(id);
    for (let i = 1; i < rings.length && rings[i].s <= stop; i++)
      expect(rings[i].eye.distanceTo(rings[i - 1].eye), `${id} em ${rings[i].s.toFixed(1)} cm`).toBeLessThan(0.3);
  });

  it.each(routeIds)("%s: o caminho não atravessa a si mesmo na parte que se vê", (id) => {
    const { rings } = prepared(id),
      { regions } = lumenRoutes[id],
      hits = new Set<string>();
    for (let i = 0; i < rings.length; i += 3)
      for (let j = i + 6; j < Math.min(rings.length, i + 400); j += 3) {
        const a = rings[i],
          b = rings[j];
        if (b.s - a.s < 2.5 * (a.r + b.r) || regions[a.region].room || regions[b.region].room) continue;
        if (a.c.distanceTo(b.c) < a.r + b.r) hits.add(regions[a.region].id + " × " + regions[b.region].id);
      }
    expect([...hits]).toEqual([]);
  });

  it("vai de um órgão ao outro na ordem do corpo", () => {
    inOrder("digestao", ["labios", "cavidade-oral", "istmo", "laringofaringe", "esofago", "cardia", "corpo", "antro", "canal-pilorico", "bulbo", "duodeno", "jejuno", "ileo", "valva-ileocecal", "ceco", "ascendente", "transverso", "descendente", "sigmoide", "reto", "canal-anal"]);
    inOrder("via-aerea", ["vestibulo", "cavidade-nasal", "coanas", "nasofaringe", "orofaringe", "laringofaringe", "laringe", "traqueia", "carina", "principal", "lobo", "segmentar", "bronquiolo", "terminal", "respiratorio", "ducto", "saco"]);
    inOrder("sangue", ["atrio-direito", "tricuspide", "ventriculo-direito", "valva-pulmonar", "tronco-pulmonar", "veia-pulmonar", "atrio-esquerdo", "mitral", "ventriculo-esquerdo", "valva-aortica", "aorta-ascendente", "arco"]);
    inOrder("urina", ["calice-menor", "abdominal", "colo-vesical"]);
  });

  it("volta para fora na respiração e sai do corpo na digestão e no xixi", () => {
    for (const id of routeIds.filter((r) => r.startsWith("via-aerea"))) expect(lumenRoutes[id].roundTrip, id).toBe(true);
    for (const id of ["digestao", "urina", "urina-feminina"] as const) expect(lumenRoutes[id].opensOut, id).toBe(true);
  });

  it("deixa escolher os dois pulmões, os lobos e nariz ou boca sem perder o lugar", () => {
    const airways = routeIds.filter((r) => r.startsWith("via-aerea"));
    const offered = new Set(airways.flatMap((id) => (lumenRoutes[id].switches ?? []).flatMap((s) => s.options.map((o) => o.route))));
    expect([...offered].sort()).toEqual([...airways].sort());
    for (const id of routeIds)
      for (const choice of lumenRoutes[id].switches ?? []) {
        for (const o of choice.options) expect(lumenRoutes[o.route], o.route).toBeDefined();
        for (const place of [choice.from, choice.until]) if (place) expect(prepared(id).spans[place[0]], choice.label).toBeDefined();
      }
    // Antes da carina os dois lados são o mesmo tubo: a troca cai no mesmo ponto.
    const right = prepared("via-aerea"),
      left = prepared("via-aerea-esquerda"),
      s = right.sAt("traqueia", 0.9);
    expect(startAt(left, placeAt(right, s))).toBeCloseTo(s, 1);
  });

  it("endereço no fim do caminho abre antes do fim, para não recomeçar sozinho", () => {
    for (const id of routeIds) {
      const P = prepareRoute(lumenRoutes[id]), last = Object.keys(P.spans).at(-1)!;
      expect(startAt(P, `${last}:0.99`), id).toBeLessThan(P.stop - 0.07);
      // E continua dentro do trecho pedido, mesmo quando ele é curto.
      expect(startAt(P, `${last}:0.99`), id).toBeGreaterThanOrEqual(P.spans[last][0]);
    }
  });

  it("aceita os endereços antigos e recusa os que não existem", () => {
    expect(resolveRoute("rim")).toEqual({ route: "urina", trecho: "calice-menor" });
    expect(resolveRoute("alveolos", "saco")).toEqual({ route: "via-aerea", trecho: "saco" });
    expect(resolveRoute("ar")?.route).toBe("via-aerea");
    expect(resolveRoute("alimento")?.route).toBe("digestao");
    expect(resolveRoute("nada")).toBeUndefined();
    expect(resolveRoute(null)).toBeUndefined();
    for (const old of ["bronquio-direito", "bronquio-esquerdo", "alveolos", "boca-faringe", "esofago-estomago", "intestino-delgado", "intestino-grosso", "rim", "ureter", "uretra-masculina", "uretra-feminina", "coracao-direito", "coracao-esquerdo"]) {
      const { route, trecho } = resolveRoute(old)!;
      if (trecho) expect(prepared(route).spans[trecho], old).toBeDefined();
    }
    expect(lumenHref("via-aerea", "traqueia")).toBe("/medicina/anatomia/3d?lumen=via-aerea&trecho=traqueia");
    for (const id of listedIds) expect(resolveRoute(id)).toEqual({ route: id, trecho: undefined });
  });
});

describe("Por dentro · medidas e movimento", () => {
  it("usa as medidas das fontes", () => {
    // OpenStax 22.1: 16 a 20 cartilagens em C.
    const rings = region("via-aerea", "traqueia").features!.find((f) => f.kind === "rings")!;
    expect(rings.kind === "rings" && rings.count >= 16 && rings.count <= 20).toBe(true);
    expect(span("via-aerea", "traqueia")).toBeGreaterThan(9.5);
    expect(span("via-aerea", "traqueia")).toBeLessThan(12.5);
    // O brônquio direito é mais curto e mais largo que o esquerdo.
    expect(span("via-aerea", "principal")).toBeLessThan(span("via-aerea-esquerda", "principal"));
    expect(mean("via-aerea", "principal", 0.5)).toBeGreaterThan(mean("via-aerea-esquerda", "principal", 0.5));
    // O corpo do estômago é bem mais largo que o esôfago.
    expect(mean("digestao", "corpo", 0.5)).toBeGreaterThan(2.5 * mean("digestao", "esofago", 0.5));
  });

  it("tem duas cavidades nasais separadas pelo septo", () => {
    for (const id of ["vestibulo", "cavidade-nasal"]) expect(region("via-aerea", id).mirror, id).toBe(true);
    const P = prepared("via-aerea");
    P.rings.forEach((ring, i) => {
      if (lumenRoutes["via-aerea"].regions[ring.region].id !== "cavidade-nasal") return;
      expect(ring.c.x + wallRadius(P, i, angleOf(ring, vectorOf({ left: 1 })), still)).toBeLessThan(0);
    });
  });

  it("move a parede: a onda aperta o esôfago e o ureter e depois solta", () => {
    for (const [id, name] of [["digestao", "esofago"], ["urina", "abdominal"]] as const) {
      const over = Array.from({ length: 24 }, (_, k) => mean(id, name, 0.5, { breath: 0, voiding: 0, time: k * 0.35 }));
      expect(Math.min(...over), id).toBeLessThan(0.75 * Math.max(...over));
    }
  });

  it("põe haustros no cólon, mas não no reto nem no canal anal (OpenStax 23.5)", () => {
    const has = (id: string, kind: string) => region("digestao", id).features?.some((f) => f.kind === kind) ?? false;
    for (const id of ["ascendente", "transverso", "descendente", "sigmoide"]) expect(has(id, "haustra"), id).toBe(true);
    for (const id of ["reto", "canal-anal"]) expect(has(id, "haustra"), id).toBe(false);
    expect(region("digestao", "canal-anal").features!.filter((f) => f.kind === "sphincter")).toHaveLength(2);
  });

  it("leva o alimento da boca à saída, cada vez mais escuro", () => {
    const light = (hex: string) => [1, 3, 5].reduce((sum, i) => sum + parseInt(hex.slice(i, i + 2), 16), 0);
    const cargo = lumenRoutes.digestao.regions.filter((r) => r.cargo);
    expect(cargo.length).toBeGreaterThan(10);
    expect(light(region("digestao", "canal-anal").cargo!.color)).toBeLessThan(light(region("digestao", "ascendente").cargo!.color));
  });

  it("segue o ciclo cardíaco de OpenStax 19.3", () => {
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
    const [diastole, systole] = [0.7, 0.3].map((beat) => ({ breath: 0, voiding: 0, beat }));
    // Largura do vão no meio dos folhetos, em fração do raio.
    const gap = (id: string, beat: number) => {
      const v = valvesOf(prepared("sangue"), diastole).find((x) => x.region.id === id)!;
      return leafPoint(v, 0, 0, 1, valveOpen(beat, v.f.type), new T.Vector3()).distanceTo(v.at(0.3 * v.r, 0, 0, new T.Vector3())) / v.r;
    };
    for (const [av, semi] of [["tricuspide", "valva-pulmonar"], ["mitral", "valva-aortica"]]) {
      expect(gap(av, systole.beat)).toBeLessThan(0.5 * gap(av, diastole.beat));
      expect(gap(semi, diastole.beat)).toBeLessThan(0.5 * gap(semi, systole.beat));
    }
  });

  it("fecha a valva fechada: a borda de cada folheto encosta na do vizinho", () => {
    const [p, q] = [new T.Vector3(), new T.Vector3()];
    for (const v of valvesOf(prepared("sangue"), { breath: 0, voiding: 0, beat: 0.6 }))
      for (let cusp = 0; cusp < v.f.cusps; cusp++)
        for (let a = 0; a <= 1; a += 0.1) {
          leafPoint(v, cusp, a, 1, 0, p);
          leafPoint(v, (cusp + 1) % v.f.cusps, -a, 1, 0, q);
          expect(p.distanceTo(q) / v.r, `${v.region.id} ${a}`).toBeLessThan(0.04);
        }
  });

  it("os folhetos ficam dentro da parede, abertos ou fechados", () => {
    const p = new T.Vector3();
    for (const v of valvesOf(prepared("sangue"), { breath: 0, voiding: 0, beat: 0.6 }))
      for (const open of [0, 0.5, 1])
        for (let a = -1; a <= 1; a += 0.25) for (let b = 0.2; b <= 1; b += 0.2) expect(leafPoint(v, 0, a, b, open, p).distanceTo(v.at(0, 0, 0, new T.Vector3())), v.region.id).toBeLessThan(1.45 * v.r);
  });

  it("o título do cartão fala do trecho certo do coração", () => {
    const P = prepared("sangue"),
      { stations } = lumenRoutes.sangue;
    const titleAt = (s: number) => stations[placeNow(P, stations, s).station].title;
    for (const [name, title] of [["atrio-direito", "Átrio direito"], ["ventriculo-direito", "Ventrículo direito"], ["tronco-pulmonar", "Tronco pulmonar"], ["atrio-esquerdo", "Átrio esquerdo"], ["ventriculo-esquerdo", "Ventrículo esquerdo"], ["aorta-ascendente", "Aorta ascendente"], ["arco", "Arco da aorta"]])
      for (const u of [0.05, 0.5]) expect(titleAt(P.sAt(name, u)), name).toBe(title);
    expect(titleAt(P.stop)).toBe("Aorta descendente");
    // Passou da valva: cartão e "Você está aqui" já falam do vaso que vem depois.
    for (const [valve, title, next] of [["valva-aortica", "Aorta ascendente", "aorta-ascendente"], ["valva-pulmonar", "Tronco pulmonar", "tronco-pulmonar"]]) {
      const at = valvesOf(P, still).find((v) => v.region.id === valve)!.s;
      expect(titleAt(at + 0.25)).toBe(title);
      expect(placeNow(P, stations, at + 0.25).region.id).toBe(next);
      expect(titleAt(at)).not.toBe(title);
      expect(placeNow(P, stations, at).region.id).toBe(valve);
    }
  });

  it("enche o pulmão em 2 s e esvazia em 3 s, 12 vezes por minuto", () => {
    expect(breathing(0)).toBe(0);
    expect(breathing(2)).toBe(1);
    expect(breathing(5)).toBeCloseTo(0, 6);
    expect(breathing(1)).toBeGreaterThan(breathing(0.5));
    expect(breathing(3.5)).toBeLessThan(breathing(2.5));
  });
});

describe("Por dentro · ligação com o atlas", () => {
  it.each([
    ["Traqueia trachea", "via-aerea", "traqueia"], ["Epiglottis", "via-aerea", "laringofaringe"], ["Nasopharynx", "via-aerea", "nasofaringe"],
    ["Right main bronchus", "via-aerea", "principal"], ["Brônquio principal esquerdo", "via-aerea-esquerda", "principal"],
    ["Right atrium", "sangue", "atrio-direito"], ["Valva tricúspide", "sangue", "tricuspide"], ["Mitral valve", "sangue", "mitral"], ["Arch of aorta", "sangue", "arco"],
    ["Cerebral aqueduct", "ventriculos", "aqueduto"], ["Common bile duct", "vias-biliares", "coledoco"],
    ["Esophagus", "digestao", "esofago"], ["Stomach", "digestao", "corpo"], ["Jejunum", "digestao", "jejuno"], ["Ileocecal valve", "digestao", "valva-ileocecal"],
    ["Cecum", "digestao", "ceco"], ["Transverse colon", "digestao", "transverso"], ["Rectum", "digestao", "reto"], ["Anal canal", "digestao", "canal-anal"],
    ["Minor calyx", "urina", "calice-menor"],
  ])("%s abre %s em %s", (name, route, trecho) => {
    const hit = lumenForPart(name)!;
    expect(hit).toEqual({ route, trecho });
    expect(prepared(hit.route).spans[hit.trecho!]).toBeDefined();
  });

  it("todo destino existe, e o que não é luz fica de fora", () => {
    for (const name of ["larynx", "oropharynx", "nasal cavity", "nostril", "urinary bladder", "bronchus", "bronchiole", "left ureter", "kidney", "renal pelvis", "female urethra", "gallbladder", "third ventricle", "fourth ventricle", "hepatopancreatic ampulla", "heart", "left ventricle", "aortic valve", "pyloric antrum", "fundus of stomach", "vermiform appendix", "sigmoid colon"]) {
      const hit = lumenForPart(name);
      expect(hit, name).toBeDefined();
      if (hit!.trecho) expect(prepared(hit!.route).spans[hit!.trecho], name).toBeDefined();
    }
    for (const wall of ["Bronchial artery", "Trachealis muscle", "Nasal bone", "Recurrent laryngeal nerve", "Femur", "Colo do fêmur", "Rectus abdominis", "Gastric impression", "Sigmoid artery", "Transverse mesocolon", "Esophageal plexus"])
      expect(lumenForPart(wall), wall).toBeUndefined();
  });
});
