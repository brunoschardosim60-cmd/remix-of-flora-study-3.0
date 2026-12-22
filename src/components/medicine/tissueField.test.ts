import { Mesh, Vector3 } from "three";
import { expect, it, vi } from "vitest";
import { loadLab, singleRedCell } from "./labModels";
import { tissueField } from "./tissueField";

it.each(["neuron", "myocyte"] as const)("mantém a peça central de %s e libera só as malhas do entorno", async kind => {
  const model = await loadLab(kind, name => name, new AbortController().signal);
  const nucleus = model.items.find(part => /^núcleo/i.test(part.name))!;
  const original = model.items.map(p => p.mesh.geometry);
  const released = vi.fn();
  original.forEach(geometry => geometry.addEventListener("dispose", released));
  const { field, dispose } = tissueField(model, kind === "myocyte", nucleus.center);
  const owned = new Set();
  field.traverse(object => {
    if (!(object instanceof Mesh) || original.includes(object.geometry)) return;
    owned.add(object.geometry);
    expect(object.geometry.attributes.position.array.every(Number.isFinite)).toBe(true);
    expect(object.userData.label.length).toBeGreaterThan(0);
    object.geometry.addEventListener("dispose", () => owned.delete(object.geometry));
  });
  expect(owned.size).toBeGreaterThan(0);
  expect(model.root.children.length).toBe(model.items.length);
  dispose();
  expect(owned.size).toBe(0);
  expect(released).not.toHaveBeenCalled();
});

it("isola uma única hemácia centrada antes de mostrar a hemoglobina", () => {
  const { items, bounds } = singleRedCell();
  expect(items).toHaveLength(1);
  expect(items[0].name).toBe("Hemácia");
  expect(bounds.getCenter(new Vector3()).length()).toBeLessThan(.001);
});
