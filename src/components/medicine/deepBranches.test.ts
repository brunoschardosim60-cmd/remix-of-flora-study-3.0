import { readFileSync, writeFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { medicalSources } from "@/lib/medicineData";
import index from "./atlasIndex.json";
import type { LayerId } from "./atlasLayers";
import { branchFor, noPlace } from "./deepBranches";
import type { Kind } from "./deepKinds";
import { routeFor } from "./deepRoutes";
import { deepWords } from "./deepWords";
import { hraLayer, hraRaws } from "./hraRaws.check";

vi.stubGlobal("fetch", async (url: string) => new Response(readFileSync("public" + url)));
afterAll(() => vi.unstubAllGlobals());

/** Onde cada nome aparece: em que cena (1 a 5) e em que tecidos. */
const seen = new Map<string, Map<number, Set<Kind>>>();
/** Altura e título de cada cena, por tecido (há tecidos com mais de um caminho). */
const height = new Map<string, number>(), titles = new Map<string, Set<string>>();
const places = () => [...seen].flatMap(([name, at]) => [...at].flatMap(([scene, kinds]) => [...kinds].map((kind) => ({ name, scene, kind }))));
const reasons = new Set(noPlace.flatMap(([, names]) => names.split("|")));
const excused = (name: string, scene: number) => reasons.has(name) || reasons.has(name + "@" + scene);

beforeAll(async () => {
  const pieces = [...(Object.entries(index) as [LayerId, string[]][]).flatMap(([layer, names]) => names.map((raw) => ({ raw, layer }))), ...hraRaws.map((raw) => ({ raw, layer: hraLayer(raw) }))];
  const routes = new Set<string>(), built = new Map<string, string[]>();
  for (const piece of pieces) {
    const route = routeFor(piece);
    if (!route) continue;
    const key = route.kind + route.steps.map((s) => s.title + s.text + s.look).join("|");
    if (routes.has(key)) continue;
    routes.add(key);
    for (const [i, s] of route.steps.slice(0, 5).entries()) {
      const id = [s.title, s.text, s.look, s.build.toString()].join("|"), spot = route.kind + (i + 1);
      let names = built.get(id);
      if (!names) {
        const kit = await s.build(), all = new Set(kit.marks.map((m) => m.name));
        kit.root.traverse((o) => { if (o.name) all.add(o.name); });
        kit.dispose();
        built.set(id, (names = [...all]));
      }
      height.set(spot, Math.min(height.get(spot) ?? 1, s.size ?? route.marks[i] / (i ? 1.2 : 1)));
      titles.set(spot, (titles.get(spot) ?? new Set()).add(s.title));
      for (const name of names) {
        const at = seen.get(name) ?? new Map<number, Set<Kind>>();
        seen.set(name, at.set(i + 1, (at.get(i + 1) ?? new Set<Kind>()).add(route.kind)));
      }
    }
  }
}, 300_000);

describe("entrar em qualquer nome", () => {
  it("todo nome de toda cena leva a um lugar, ou está na lista de motivos", () => {
    const lost = places().filter(({ name, scene, kind }) => !excused(name, scene) && !branchFor(name, scene, kind)).map(({ name, scene, kind }) => `${name} · cena ${scene} · ${kind}`);
    expect(lost, lost.join("\n")).toEqual([]);
    const without = new Set(places().filter((p) => !branchFor(p.name, p.scene, p.kind)).map((p) => p.name));
    console.info(`${seen.size - without.size} de ${seen.size} nomes têm caminho em todas as cenas em que aparecem.`);
    expect(without.size / seen.size).toBeLessThan(0.12);
    if (process.env.CAMINHOS) writeFileSync(process.env.CAMINHOS, [...seen].flatMap(([name, at]) => [...at].flatMap(([scene, kinds]) => { const by = new Map<string, string[]>(); for (const kind of kinds) { const way = branchFor(name, scene, kind)?.map((s) => s.title).join(" > ") ?? "-"; by.set(way, [...(by.get(way) ?? []), kind]); } return [...by].map(([way, k]) => `${name} @${scene} [${k.slice(0, 5).join(",")}${k.length > 5 ? "+" + (k.length - 5) : ""}] ${way}`); })).sort().join("\n"));
  });
  it("o caminho tem o número certo de cenas, sempre menores, com texto e fonte", () => {
    for (const { name, scene, kind } of places()) {
      const steps = branchFor(name, scene, kind), at = `${name} · cena ${scene} · ${kind}`;
      if (!steps) continue;
      expect(steps, at).toHaveLength(6 - scene);
      let above = height.get(kind + scene)!;
      for (const s of steps) {
        expect(s.size, at + " → " + s.title).toBeLessThan(above);
        above = s.size!;
        expect(s.source in medicalSources, at + " → " + s.source).toBe(true);
        expect(Math.min(s.title.length, s.text.length, s.look.length), at).toBeGreaterThan(3);
      }
      const here = titles.get(kind + scene)!;
      if (here.size === 1) expect(here.has(steps[0].title), at + " não sai do lugar").toBe(false);
    }
  });
  it("no meio de um caminho, o nome leva ao mesmo lugar que levaria na peça dele", () => {
    const kinds = [...new Set(places().map((p) => p.kind))], way = (name: string, scene: number, kind: Kind) => branchFor(name, scene, kind)?.map((s) => s.title + s.text).join("|");
    const strange = [...seen].flatMap(([name, at]) => [...at].flatMap(([scene, own]) => {
      const right = new Set([...own].map((k) => way(name, scene, k))), kin = new Set([...at.values()].flatMap((k) => [...k]));
      const wrong = scene === 1 ? [] : kinds.filter((k) => !kin.has(k) && !right.has(way(name, scene, k)));
      return wrong.length ? [`${name} · cena ${scene} · ${wrong.join(", ")}`] : [];
    }));
    expect(strange, strange.join("\n")).toEqual([]);
  });
  it("os motivos valem só para nomes que ainda não têm caminho", () => {
    const used = (n: string) => { const [name, only] = n.split("@"); return places().some((p) => p.name === name && (!only || p.scene === +only) && !branchFor(p.name, p.scene, p.kind)); };
    expect([...reasons].filter((n) => !used(n))).toEqual([]);
  });
  it("os apelidos cabem ao lado do nome e dizem algo novo", () => {
    for (const [name, [, , nick]] of Object.entries(deepWords)) if (nick !== undefined) {
      expect(nick.length, name).toBeLessThanOrEqual(22);
      expect(nick.length, name).toBeGreaterThan(4);
      expect(nick.toLowerCase(), name).not.toBe(name.toLowerCase());
    }
    expect(deepWords.Capilar[2]).toBe("vaso fininho de sangue");
  });
});
