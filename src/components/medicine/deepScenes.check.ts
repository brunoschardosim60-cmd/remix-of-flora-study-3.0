import { readFileSync, writeFileSync } from "node:fs";
import * as T from "three";
import { afterAll, describe, expect, it, vi } from "vitest";
import { medicalSources } from "@/lib/medicineData";
import index from "./atlasIndex.json";
import type { LayerId } from "./atlasLayers";
import { routeFor } from "./deepRoutes";
import type { DeepRoute, DeepStep } from "./deepSteps";
import { deepWords } from "./deepWords";
import { hraLayer, hraRaws } from "./hraRaws.check";

/** Os testes do zoom ficam em três arquivos (deepScenes.a, b e c), para rodarem ao mesmo tempo. */
vi.stubGlobal("fetch", async (url: string) => new Response(readFileSync("public" + url)));

/** Todas as rotas usadas pelas peças dos dois corpos, sem repetir, e cada cena diferente delas. */
const routes = new Map<string, { part: string; route: DeepRoute }>(), scenes = new Map<string, { part: string; step: DeepStep }>(), lost: string[] = [];
const pieces = [...(Object.entries(index) as [LayerId, string[]][]).flatMap(([layer, names]) => names.map((raw) => ({ raw, layer }))), ...hraRaws.map((raw) => ({ raw, layer: hraLayer(raw) }))];
for (const { raw, layer } of pieces) {
  const route = routeFor({ raw, layer });
  if (!route) { lost.push(layer + ": " + raw); continue; }
  const key = route.kind + route.steps.map((s) => s.title + s.text + s.look).join("|");
  if (routes.has(key)) continue;
  routes.set(key, { part: raw, route });
  for (const step of route.steps) scenes.set([step.title, step.text, step.look, step.build.toString()].join("|"), { part: raw, step });
}
afterAll(() => vi.unstubAllGlobals());

const known = (source: string) => source in medicalSources;

/** Confere os caminhos: peças, tamanhos, textos e fontes. */
export const checkRoutes = () => describe("caminhos do zoom", () => {
  it("toda peça do boneco tem um caminho até o átomo", () => expect(lost).toEqual([]));
  it("os tamanhos só diminuem, e há um tamanho para cada passagem", () => {
    for (const { part, route } of routes.values()) {
      expect(route.marks, part).toHaveLength(route.steps.length + 1);
      route.marks.forEach((m, i) => i && expect(m, part + " " + i).toBeLessThan(route.marks[i - 1]));
    }
  });
  it("todo passo tem título, texto, detalhe e fonte que existe", () => {
    for (const { part, step } of scenes.values()) {
      expect(known(step.source), part + ": " + step.title + " → " + step.source).toBe(true);
      expect(Math.min(step.title.length, step.text.length, step.look.length), part + ": " + step.title).toBeGreaterThan(3);
      expect(step.look, step.title).not.toMatch(/^repare/i);
    }
  });
  it("toda explicação de nome tem fonte que existe", () => expect(Object.entries(deepWords).filter(([, w]) => !known(w[1])).map(([n]) => n)).toEqual([]));
});

/** Monta uma parte das cenas (a cada `parts`, a de número `turn`) e confere peso, contas e nomes. */
export const checkScenes = (turn: number, parts: number) => describe("cenas do zoom", () => {
  /** Cada nome das cenas e os passos em que ele aparece. */
  const used = new Map<string, Set<string>>();
  const note = (name: string, where: string) => used.set(name, (used.get(name) ?? new Set()).add(where));
  const point = new T.Vector3();
  for (const { part, step } of [...scenes.values()].filter((_, i) => i % parts === turn)) it(`${step.title} (${part})`, async () => {
    const kit = await step.build();
    let triangles = 0, broken = 0;
    kit.root.updateMatrixWorld(true);
    for (const m of kit.marks) { note(m.name, step.title); expect(m.p.every(Number.isFinite), m.name).toBe(true); }
    kit.root.traverse((o) => {
      const mesh = o as T.InstancedMesh;
      if (!mesh.geometry) return;
      const at = mesh.geometry.attributes.position, count = mesh.isInstancedMesh ? mesh.count : 1;
      if (o.name) note(o.name, step.title);
      for (let i = 0; i < at.count; i += 7) if (!Number.isFinite(point.fromBufferAttribute(at as T.BufferAttribute, i).lengthSq())) broken++;
      if (mesh.isInstancedMesh) for (let i = 0; i < mesh.instanceMatrix.array.length; i += 5) if (!Number.isFinite(mesh.instanceMatrix.array[i])) broken++;
      if ((o as T.Mesh).isMesh) triangles += ((mesh.geometry.index?.count ?? at.count) / 3) * count;
    });
    expect(broken).toBe(0);
    expect(triangles).toBeLessThan(900_000);
    kit.dispose();
  }, 20000);
  it("todo nome das cenas tem explicação", () => {
    const missing = [...used].filter(([n]) => !deepWords[n]).map(([n, where]) => `${n} · ${[...where].join(" / ")}`).sort();
    if (process.env.FALTAM) writeFileSync(process.env.FALTAM + turn, JSON.stringify({ missing, unused: Object.keys(deepWords).filter((n) => !used.has(n)), used: Object.fromEntries([...used].map(([n, where]) => [n, [...where]])) }, null, 1));
    expect(missing).toEqual([]);
  });
});
