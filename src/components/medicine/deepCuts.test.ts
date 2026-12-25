import * as T from "three";
import { describe, expect, it } from "vitest";
import { uncutAt } from "./atlasRenderer";
import { deepComposite, type View } from "./deepComposite";
import { fasciculo, fibra } from "./deepMuscle";
import type { Kit } from "./deepKit";
import { namesNear, solids } from "./deepTarget";

/** Placa de vídeo de mentira: só anota com que material cada peça foi pintada na hora de descobrir quem está à vista. */
function spy() {
  const painted = new Map<string, T.ShaderMaterial[]>();
  const renderer = {
    capabilities: { maxSamples: 4 }, clippingPlanes: [], setRenderTarget() {},
    render(scene: T.Scene) { scene.traverse((o) => { const m = o as T.Mesh; if (m.isMesh && m.layers.mask) painted.set(m.name, [...(painted.get(m.name) ?? []), m.material as T.ShaderMaterial]); }); },
    readRenderTargetPixelsAsync: async () => undefined,
  };
  return { painted, renderer: renderer as unknown as T.WebGLRenderer };
}
/** O primeiro raio a caminho de um nome, respeitando o corte, tem de bater na peça dele. */
function firstNames(kit: Kit, name: string, reach: number) {
  const from = new T.Vector3(Math.sin(0.75) * Math.cos(0.35), Math.sin(0.35), Math.cos(0.75) * Math.cos(0.35)), ray = new T.Raycaster(), list = solids(kit);
  kit.root.updateMatrixWorld(true);
  const mark = kit.marks.find((m) => m.name === name)!, at = new T.Vector3(...mark.p), side = new T.Vector3(0, 1, 0).cross(from).normalize(), up = from.clone().cross(side), seen = new Set<string>();
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
    ray.set(at.clone().addScaledVector(side, (i / 2) * reach).addScaledVector(up, (j / 2) * reach).addScaledVector(from, 200 * reach), from.clone().negate());
    const hit = ray.intersectObjects(list, false).find((h) => uncutAt(h.point, ((h.object as T.Mesh).material as T.Material).clippingPlanes ?? []));
    if (hit) seen.add(hit.object.name);
  }
  return seen;
}

describe("o corte vale também para nomes e toque", () => {
  it("cada peça é procurada com o mesmo corte com que é desenhada", async () => {
    const kit = fibra(), { painted, renderer } = spy(), scene = new T.Scene(), camera = new T.PerspectiveCamera(30, 0.7, 0.1, 100);
    scene.add(kit.root);
    for (const lid of kit.lids) lid(0.9);
    const list = solids(kit), map = await deepComposite(renderer, true).look({ scene, camera, focus: 10, height: 10 } as View, list, { x: 0, y: 0, w: 1, h: 1 }, 80, 80, 10, 10);
    const cuts = painted.get("Sarcolema")!.filter((m) => m.clippingPlanes?.length);
    expect(cuts).toHaveLength(1);
    expect(cuts[0].clipping).toBe(true);
    expect(painted.get("Miofibrila")!.every((m) => !m.clippingPlanes?.length)).toBe(true);
    // Depois de olhar, cada peça volta ao material dela.
    expect(list.every((m) => !(m.material instanceof T.ShaderMaterial))).toBe(true);
    expect(namesNear(map!, list, 0.5, 0.5, 2).size).toBe(0);
    kit.dispose();
  });
  it("com a fibra aberta, os nomes do cartão estão à vista", () => {
    const kit = fibra();
    for (const lid of kit.lids) lid(0.96);
    for (const name of ["Miofibrila", "Mitocôndria", "Retículo sarcoplasmático", "Núcleo da fibra"]) expect([...firstNames(kit, name, 0.12)], name).toContain(name);
    kit.dispose();
  }, 30000);
  it("com o feixe aberto, os nomes estão à vista", () => {
    const kit = fasciculo();
    for (const lid of kit.lids) lid(1);
    for (const name of ["Fibra muscular", "Capilar", "Perimísio", "Endomísio", "Nervo", "Arteríola", "Gordura", "Fascículo"]) expect([...firstNames(kit, name, name === "Endomísio" ? 0.0015 : 0.012)], name).toContain(name);
    kit.dispose();
  }, 30000);
  it("o lado cortado não conta", () => {
    const plane = new T.Plane(new T.Vector3(-1, 0, 0), 2);
    expect(uncutAt(new T.Vector3(1, 0, 0), [plane])).toBe(true);
    expect(uncutAt(new T.Vector3(3, 0, 0), [plane])).toBe(false);
    expect(uncutAt(new T.Vector3(3, 0, 0), [])).toBe(true);
  });
});
