import * as T from "three";
import { describe, expect, it } from "vitest";
import { bounce, chewAt, plate, swallowLoop } from "./lumenLoad";
import { jawHinge, mouthPieces, withJaw } from "./lumenMouth";
import { heartSound } from "./lumenSound";
import { listedIds, lumenRoutes, prepareRoute, routeIds } from "./lumenRoutes";
import { aboutName } from "./lumenAbout";
import { flowOf } from "./lumenNames";
import { stretched, urineLevel } from "./lumenRoom";

const food = lumenRoutes.digestao.regions;
const cargo = (id: string) => food.find((r) => r.id === id)!.cargo!;
const hue = (c: string) => new T.Color(c).getHSL({ h: 0, s: 0, l: 0 });

describe("comida no caminho", () => {
  it("bate nas paredes, sem nunca passar delas", () => {
    let far = 0;
    for (const seed of [0.1, 0.37, 0.62, 0.95]) for (let t = 0; t < 120; t += 0.1) far = Math.max(far, Math.hypot(...bounce(t, seed)));
    expect(far).toBeGreaterThan(0.97);
    expect(far).toBeLessThanOrEqual(1.0001);
  });

  it("entra em pedaços coloridos, vira um bolo só antes da úvula e se desfaz no estômago", () => {
    expect(new Set(plate).size).toBe(plate.length);
    expect(cargo("labios")).toMatchObject({ mixed: 1, cluster: 0 });
    for (const id of ["istmo", "orofaringe", "laringofaringe", "esfincter-superior", "esofago"]) expect(cargo(id).cluster, id).toBe(1);
    expect(cargo("corpo").cluster ?? 0).toBe(0);
    expect(cargo("corpo").wet!).toBeGreaterThan(cargo("esofago").wet ?? 0);
  });

  it("só escurece no intestino grosso: bege no estômago, amarelo-esverdeado com a bile, marrom no fim", () => {
    const [stomach, bile, stool] = ["corpo", "duodeno", "reto"].map((id) => hue(cargo(id).color));
    expect(stomach.l).toBeGreaterThan(0.35);
    expect(bile.h).toBeGreaterThan(stomach.h);
    expect(stool.l).toBeLessThan(stomach.l / 3);
    // Os pedaços não tampam a visão no caminho.
    for (const r of food) if (r.cargo && !["esfincter-superior", "canal-anal"].includes(r.id)) expect(r.cargo.size, r.id).toBeLessThanOrEqual(0.45);
  });

  it("deixa resquícios na parede, mais no intestino grosso", () => {
    expect(cargo("esofago").trace!).toBeGreaterThan(0);
    expect(cargo("ascendente").trace!).toBeGreaterThan(cargo("esofago").trace!);
  });
});

describe("mastigar e engolir", () => {
  it("a mandíbula encosta os dentes de baixo nos de cima sem atravessar", () => {
    const { teeth } = mouthPieces(false);
    const edge = (jaw: boolean, shut: number) => {
      const p = new T.Vector3();
      const front = teeth.filter((t) => t.jaw === jaw && t.geometry.name === "Dente incisivo").flatMap((t) => t.matrices.map((m) => withJaw(p.set(0, 1, 0).applyMatrix4(m), jaw ? shut : 0).y));
      return front.reduce((a, b) => a + b, 0) / front.length;
    };
    expect(edge(false, 0) - edge(true, 0)).toBeGreaterThan(1);
    expect(edge(false, 0) - edge(true, 1)).toBeGreaterThan(-0.12);
    expect(edge(false, 0) - edge(true, 1)).toBeLessThan(0.25);
    expect(jawHinge.z).toBeLessThan(0);
  });

  it("abre e fecha a cada mordida, dos dois lados", () => {
    const bites = Array.from({ length: 400 }, (_, k) => chewAt(k * 0.05));
    expect(Math.max(...bites.map((b) => b.shut))).toBeGreaterThan(0.99);
    expect(Math.min(...bites.map((b) => b.shut))).toBeLessThan(0.02);
    expect(Math.min(...bites.map((b) => b.side))).toBeLessThan(-0.9);
    expect(Math.max(...bites.map((b) => b.side))).toBeGreaterThan(0.9);
    expect([swallowLoop(0.5), swallowLoop(3), swallowLoop(4.5)]).toEqual([false, true, false]);
  });

  it("a viagem espera a mastigação, o olhar para o nariz e a epiglote, nesta ordem", () => {
    const route = lumenRoutes.digestao,
      P = prepareRoute(route, 0.2);
    expect(route.holds!.map((h) => h.why)).toEqual(["chew", "nose", "leaf"]);
    const at = route.holds!.map((h) => P.sAt(...h.at));
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    expect(at[2]).toBeLessThan(P.spans.laringofaringe[0]);
    // A água é engolida do mesmo jeito, mas ninguém mastiga.
    expect(lumenRoutes.agua.holds!.map((h) => h.why)).toEqual(["nose", "leaf"]);
  });
});

it("as bulhas soam uma vez cada por batimento, inclusive na virada do ciclo", () => {
  const heard: number[] = [];
  for (let k = 1; k <= 200; k++) {
    const which = heartSound(((k - 1) * 0.02) % 1, (k * 0.02) % 1);
    if (which) heard.push(which);
  }
  expect(heard.slice(0, 6)).toEqual([1, 2, 1, 2, 1, 2]);
  expect(heard).toHaveLength(8);
});

describe("o que passa e a bexiga", () => {
  it("diz o que corre em cada trecho, com explicação e cor", () => {
    for (const id of routeIds) for (const r of lumenRoutes[id].regions) {
      const flow = flowOf(lumenRoutes[id], r);
      expect(aboutName[flow.name], `${id}/${r.id}: ${flow.name}`).toBeDefined();
      expect(flow.color).toMatch(/^#[0-9a-f]{6}$/);
    }
    const blood = lumenRoutes.sangue.regions.map((r) => [flowOf(lumenRoutes.sangue, r).name, hue(flowOf(lumenRoutes.sangue, r).color)] as const);
    // O sangue muda de vivo para escuro, mas nunca fica azul.
    for (const [name, c] of blood) expect(c.h < 0.06 || c.h > 0.92, name).toBe(true);
    expect(new Set(blood.map(([name]) => name)).size).toBeGreaterThan(1);
  });

  it("mostra o xixi do homem e o da mulher na lista", () => {
    expect(listedIds.map((id) => lumenRoutes[id].short)).toEqual(expect.arrayContaining(["Xixi do homem", "Xixi da mulher"]));
  });

  it("a bexiga cresce para cima, e a base fica no lugar", () => {
    const room = lumenRoutes.urina.regions.find((r) => r.id === "bexiga")!.room!,
      floor = room.center[1] - room.radii[1];
    const at = (h: number) => stretched(room, new T.Vector3(room.center[0], floor + h * 2 * room.radii[1], room.center[2]), 1).y - floor;
    expect(at(0.1)).toBeCloseTo(0.1 * 2 * room.radii[1]);
    expect(at(1)).toBeCloseTo(3 * room.radii[1]);
    const [low, high] = [urineLevel(room, 0), urineLevel(room, 1)];
    expect(low.y - floor).toBeLessThan(1);
    expect(high.y).toBeGreaterThan(room.center[1] + room.radii[1]);
    // A superfície cabe dentro da parede.
    for (const l of [low, high]) expect(l.x).toBeLessThan(room.radii[0] * 1.31);
  });
});
