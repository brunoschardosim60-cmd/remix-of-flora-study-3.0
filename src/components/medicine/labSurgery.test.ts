import { describe, it, expect, vi } from "vitest";
import { Mesh, PerspectiveCamera, PlaneGeometry, Vector3, type BufferGeometry } from "three";
import { incise } from "./labIncision";
import { needle } from "./labNeedle";
import { clearShifts, prepareStitchPicking, stitches } from "./labStitches";

function incision() {
  return incise(new PlaneGeometry(2, 2, 42, 42), {
    points: [new Vector3(0.01, 0.45, 0), new Vector3(0.01, -0.45, 0)],
    toward: new Vector3(0, 0, 1),
  })!;
}
describe("cirurgia interativa", () => {
  it("mantém a ponta do fio sob o cursor e completa o ponto após interromper o gesto", () => {
    const camera = new PerspectiveCamera(40, 1, 0.1, 100);
    camera.position.z = 3;
    camera.updateMatrixWorld();
    const canvas = document.createElement("canvas");
    Object.defineProperties(canvas, { clientWidth: { value: 600 }, clientHeight: { value: 600 } });
    const overlay = document.createElement("div");
    for (let i = 0; i < 4; i++) overlay.append(document.createElement("i"));
    const point = (i: number) => {
      const transform = (overlay.children[i] as HTMLElement).style.transform;
      return transform
        .split(")")[0]
        .match(/[-\d.]+/g)!
        .map(Number);
    };
    const mesh = new Mesh(incision());
    mesh.morphTargetInfluences![0] = 0.7;
    prepareStitchPicking(mesh);
    const ties = stitches(mesh);
    const slot = ties.slots[Math.floor(ties.slots.length / 2)];
    const sites = [{ slot, ties }];
    const lock = vi.fn();
    const tool = needle(camera, canvas, overlay, vi.fn(), lock);
    tool.draw(sites);
    const [x, y] = point(0),
      [u, v] = point(1);
    expect(tool.down(sites, x, y)).toBe(true);
    tool.move((u+x)/2,(v+y)/2);
    tool.draw(sites);
    const [oldX, oldY] = point(2);
    tool.move(u, v);
    tool.release();
    // Resume before the next animation frame.
    expect(tool.down(sites, oldX, oldY)).toBe(true);
    tool.release();
    expect(tool.down(sites, u, v)).toBe(true);
    tool.move(u + 40, v);
    tool.release();
    tool.draw(sites);
    expect(point(2)[0]).toBeCloseTo(u + 40);
    expect(point(2)[1]).toBeCloseTo(v);
    expect(slot.tension).toBeCloseTo(40 / 106);
    expect(tool.down(sites, u + 40, v)).toBe(true);
    tool.move(u + 110, v);
    tool.release();
    tool.draw(sites);
    const [cx, cy] = point(3);
    expect(tool.down(sites, cx + 42, cy)).toBe(true);
    for (let i = 1; i <= 16; i++)
      tool.move(cx + 42 * Math.cos((i * Math.PI) / 8), cy + 42 * Math.sin((i * Math.PI) / 8));
    expect(lock).toHaveBeenCalledWith(slot);
    expect(tool.pending()).toBe(false);
    tool.dispose();
    ties.dispose();
  });
  it("fecha cortes cruzados no limite do histórico sem corromper a posição dos vértices", () => {
    let g: BufferGeometry = incision();
    const mesh = new Mesh(g);
    prepareStitchPicking(mesh);
    const wounds = [stitches(mesh)];
    for (let i = 1; i < 24; i++) {
      const start = new Vector3(Math.cos(i * 0.54), Math.sin(i * 0.54), 0).multiplyScalar(0.71);
      const next = incise(g, { points: [start, start.clone().negate()], toward: new Vector3(0, 0, 1) });
      if (!next) continue;
      mesh.geometry = g = next;
      mesh.updateMorphTargets();
      wounds.push(stitches(mesh));
    }
    expect(wounds.length).toBeGreaterThan(5);
    mesh.morphTargetInfluences![0] = 0.9;
    clearShifts(g);
    for (const wound of wounds) {
      wound.slots.forEach((s, i) => (s.order = i + 1));
      wound.deform(0.5);
    }
    const pos = new Vector3(),
      rest = new Vector3();
    let max = 0;
    for (let i = 0; i < g.attributes.position.count; i++) {
      mesh.getVertexPosition(i, pos);
      max = Math.max(max, pos.distanceTo(rest.fromBufferAttribute(g.attributes.position, i)));
    }
    expect(max).toBeLessThan(0.0001);
    wounds.forEach((w) => w.dispose());
  });
});
