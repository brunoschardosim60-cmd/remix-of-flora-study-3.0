import { readFileSync, writeFileSync } from "node:fs";
import * as T from "three";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { medicalSources } from "@/lib/medicineData";
import index from "./atlasIndex.json";
import type { LayerId } from "./atlasLayers";
import { branchFor, noPlace } from "./deepBranches";
import * as closeUps from "./deepClose";
import type { Kind } from "./deepKinds";
import type { Kit } from "./deepKit";
import { routeFor } from "./deepRoutes";
import { deepWords } from "./deepWords";
import { hraLayer, hraRaws } from "./hraRaws.check";

vi.stubGlobal("fetch", async (url: string) => new Response(readFileSync("public" + url)));
afterAll(() => vi.unstubAllGlobals());

/** Um nome na tela: em que cena (1 a 5), em que tecido, a altura da cena e, se for uma só, o título dela. */
type Place = { name: string; scene: number; kind: Kind; tall: number; here?: string };
/** `main`: nas cenas do caminho normal de cada peça. `deeper`: nas cenas que só aparecem ao entrar num nome. */
const main: Place[] = [], deeper: Place[] = [], all = () => [...main, ...deeper];
const reasons = new Set(noPlace.flatMap(([, names]) => names.split("|")));
const excused = (p: Place) => reasons.has(p.name) || reasons.has(p.name + "@" + p.scene);
const spot = (p: Place) => `${p.name} · cena ${p.scene} · ${p.kind}`;
const namesOf = (kit: Kit) => { const names = new Set(kit.marks.map((m) => m.name)); kit.root.traverse((o) => { if (o.name) names.add(o.name); }); kit.dispose(); return [...names]; };

beforeAll(async () => {
  const pieces = [...(Object.entries(index) as [LayerId, string[]][]).flatMap(([layer, names]) => names.map((raw) => ({ raw, layer }))), ...hraRaws.map((raw) => ({ raw, layer: hraLayer(raw) }))];
  const routes = new Set<string>(), built = new Map<string, string[]>(), scenes = new Map<string, { kind: Kind; scene: number; tall: number; titles: Set<string>; names: Set<string> }>();
  for (const piece of pieces) {
    const route = routeFor(piece);
    if (!route) continue;
    const key = route.kind + route.steps.map((s) => s.title + s.text + s.look).join("|");
    if (routes.has(key)) continue;
    routes.add(key);
    for (const [i, s] of route.steps.slice(0, 5).entries()) {
      const id = [s.title, s.text, s.look, s.build.toString()].join("|"), names = built.get(id) ?? namesOf(await s.build()), tall = s.size ?? route.marks[i] / (i ? 1.2 : 1);
      built.set(id, names);
      const seen = scenes.get(route.kind + i) ?? { kind: route.kind, scene: i + 1, tall, titles: new Set<string>(), names: new Set<string>() };
      seen.tall = Math.min(seen.tall, tall);
      seen.titles.add(s.title);
      names.forEach((n) => seen.names.add(n));
      scenes.set(route.kind + i, seen);
    }
  }
  for (const { names, titles, ...rest } of scenes.values()) for (const name of names) main.push({ name, ...rest, here: titles.size === 1 ? [...titles][0] : undefined });
  // As cenas de perto: em que altura do caminho aparecem e que nomes mostram.
  const inside = Object.entries(closeUps).map(([id, build]) => [id, namesOf(build())] as const), known = new Set<string>();
  for (const p of main) branchFor(p.name, p.scene, p.kind)?.forEach((s, i) => {
    const found = inside.find(([id]) => s.build.toString().includes("." + id + "(")), scene = p.scene + 1 + i, key = found?.[0] + p.kind + scene + s.size;
    if (!found || known.has(key)) return;
    known.add(key);
    for (const name of found[1]) deeper.push({ name, scene, kind: p.kind, tall: s.size!, here: s.title });
  });
}, 300_000);

describe("entrar em qualquer nome", () => {
  it("todo nome de toda cena leva a um lugar, ou está na lista de motivos", () => {
    const lost = [...new Set(all().filter((p) => !excused(p) && !branchFor(p.name, p.scene, p.kind)).map(spot))];
    expect(lost, lost.join("\n")).toEqual([]);
    const names = new Set(all().map((p) => p.name)), without = new Set(all().filter((p) => !branchFor(p.name, p.scene, p.kind)).map((p) => p.name));
    console.info(`${names.size - without.size} de ${names.size} nomes têm caminho em todas as cenas em que aparecem.`);
    expect(without.size / names.size).toBeLessThan(0.11);
    if (process.env.CAMINHOS) writeFileSync(process.env.CAMINHOS, [...new Set(all().map((p) => `${p.name} @${p.scene} [${p.kind}] ${branchFor(p.name, p.scene, p.kind)?.map((s) => s.title).join(" > ") ?? "-"}`))].sort().join("\n"));
  });
  it("o caminho tem o número certo de cenas, sempre menores, com texto e fonte", () => {
    for (const p of all()) {
      const steps = branchFor(p.name, p.scene, p.kind), at = spot(p);
      if (!steps) continue;
      expect(steps, at).toHaveLength(6 - p.scene);
      let above = p.tall;
      for (const s of steps) {
        expect(s.size, at + " → " + s.title).toBeLessThan(above);
        above = s.size!;
        expect(s.source in medicalSources, at + " → " + s.source).toBe(true);
        expect(Math.min(s.title.length, s.text.length, s.look.length), at).toBeGreaterThan(3);
      }
      expect(steps[0].title, at + " não sai do lugar").not.toBe(p.here);
    }
  });
  it("no meio de um caminho, o nome leva ao mesmo lugar que levaria na peça dele", () => {
    const kinds = [...new Set(main.map((p) => p.kind))], way = (name: string, scene: number, kind: Kind) => branchFor(name, scene, kind)?.map((s) => s.title + s.text).join("|");
    const kin = new Map<string, Set<Kind>>(), right = new Map<string, Set<string | undefined>>();
    for (const p of main) kin.set(p.name, (kin.get(p.name) ?? new Set<Kind>()).add(p.kind));
    for (const p of all()) right.set(p.name + "@" + p.scene, (right.get(p.name + "@" + p.scene) ?? new Set<string | undefined>()).add(way(p.name, p.scene, p.kind)));
    const strange = [...new Set(main.filter((p) => p.scene > 1).map((p) => p.name + "@" + p.scene))].flatMap((key) => {
      const [name, at] = key.split("@"), wrong = kinds.filter((k) => !kin.get(name)!.has(k) && !right.get(key)!.has(way(name, +at, k)));
      return wrong.length ? [`${name} · cena ${at} · ${wrong.join(", ")}`] : [];
    });
    expect(strange, strange.join("\n")).toEqual([]);
  });
  it("os motivos valem só para nomes que ainda não têm caminho", () => {
    const used = (n: string) => { const [name, only] = n.split("@"); return all().some((p) => p.name === name && (!only || p.scene === +only) && !branchFor(p.name, p.scene, p.kind)); };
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

describe("cenas de perto", () => {
  for (const [id, build] of Object.entries(closeUps)) it(id, () => {
    const kit = build(), p = new T.Vector3();
    let triangles = 0, broken = 0;
    // Dois momentos da animação: solta e com a câmera já chegando.
    for (const [t, k] of [[0, 0], [2, 0.3], [2.1, 0.9], [2.2, 1]]) for (const tick of kit.ticks) tick(t, k);
    for (const m of kit.marks) { expect(deepWords[m.name], m.name).toBeDefined(); expect(m.p.every(Number.isFinite), m.name).toBe(true); }
    kit.root.traverse((o) => {
      const mesh = o as T.InstancedMesh;
      if (!mesh.geometry) return;
      const at = mesh.geometry.attributes.position as T.BufferAttribute, count = mesh.isInstancedMesh ? mesh.count : 1;
      expect(deepWords[o.name], o.name).toBeDefined();
      for (let i = 0; i < at.count; i += 5) if (!Number.isFinite(p.fromBufferAttribute(at, i).lengthSq())) broken++;
      if (mesh.isInstancedMesh) for (const v of mesh.instanceMatrix.array) if (!Number.isFinite(v)) broken++;
      triangles += ((mesh.geometry.index?.count ?? at.count) / 3) * count;
    });
    expect(broken).toBe(0);
    expect(triangles).toBeLessThan(650_000);
    kit.dispose();
  });
});
