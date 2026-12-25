import { InstancedMesh, Mesh, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { layPins } from "./schemeStage";
import { schemeScenes } from "./schemeScenes";
import { holdAt } from "./motionSteps";

describe("cenas do Esquema", () => {
  it.each(Object.keys(schemeScenes))("%s: leve, sem criar nada por quadro, com nomes em cada etapa", (key) => {
    const bench = schemeScenes[key](), v = new Vector3();
    expect(bench.triangles).toBeGreaterThan(5000);
    expect(bench.triangles, "triângulos").toBeLessThanOrEqual(120000);
    const things = () => { const list: unknown[] = []; bench.root.traverse((o) => { if (o instanceof Mesh) list.push(o, o.geometry, o.material, o.geometry.index, ...Object.values(o.geometry.attributes)); }); return list; };
    bench.update(0.01, 0, 0.75);
    const before = things(), stills: string[] = [];
    for (let k = 0; k <= 80; k++) { const t = Math.min(0.9999, k / 80); bench.update(t, Math.min(3, Math.floor(t * 4)), k % 2 ? 0.1 : 1); }
    for (const step of [0, 1, 2, 3]) {
      bench.update(holdAt(step), step, 0.75);
      const names = bench.marks.filter((m) => !m.steps || m.steps.includes(step));
      expect(names.length, "nomes na etapa " + (step + 1)).toBeGreaterThanOrEqual(3);
      expect(new Set(names.map((m) => m.name)).size).toBe(names.length);
      bench.root.updateMatrixWorld(true);
      stills.push(bench.meshes.map((m) => [m.visible, m instanceof InstancedMesh ? m.count : 0, v.setFromMatrixPosition(m.matrixWorld).toArray().map((x) => x.toFixed(2))].join()).join("|") + names.map((m) => m.name).join());
      for (const m of bench.meshes) expect(m.geometry.attributes.position.array.every(Number.isFinite)).toBe(true);
    }
    expect(new Set(stills).size, "as etapas se distinguem").toBe(4);
    const after = things();
    expect(after.length).toBe(before.length);
    expect(after.every((x, i) => x === before[i])).toBe(true);
    let gone = 0;
    const all = new Set(bench.meshes.flatMap((m) => [m.geometry, m.material].flat()));
    for (const x of all) x.addEventListener("dispose" as never, () => gone++);
    bench.dispose();
    expect(gone).toBe(all.size);
    console.info(key, Math.round(bench.triangles), "triângulos");
  }, 30000);
  it("põe as etiquetas sem repetir lado cheio nem cruzar linhas", () => {
    const spots = Array.from({ length: 9 }, (_, i) => ({ name: "n" + i, index: i, x: 0.2 + i * 0.01, y: 0.9 - i * 0.1, now: i === 8 }));
    const pins = layPins(spots, 3);
    expect(pins).toHaveLength(6);
    expect(layPins(spots, 2)).toHaveLength(2);
    expect(pins.some((p) => p.name === "n8")).toBe(true);
    for (const left of [true, false]) { const col = pins.filter((p) => p.left === left); expect(col[0].y).toBeLessThan(col[1].y); expect(col[0].row).toBeLessThan(col[1].row); }
  });
});
