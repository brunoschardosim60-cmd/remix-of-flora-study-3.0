import * as T from "three";
import { describe, expect, it, vi } from "vitest";
import { loadLab } from "./labModels";
import { inspection } from "./scaleInspection";

describe("lupa do atlas", () => {
  it("preserva o vaso indicado pela seta quando o raio passa ao lado e ignora peças ocultas", () => {
    const mesh = new T.Mesh(new T.CylinderGeometry(.003, .003, 1), new T.MeshStandardMaterial());
    mesh.userData.partId = 0;
    const part = { id: 0, name: "Veia cardíaca magna", raw: "Great cardiac vein", color: "#326bca",
      mesh, center: new T.Vector3(), step: 0, size: 1 };
    const model = { root: new T.Group().add(mesh), items: [part], bounds: new T.Box3().setFromObject(mesh) };
    const camera = new T.PerspectiveCamera(24, 1, .02, 50);
    camera.position.z = 6;
    camera.updateMatrixWorld();
    const scene = new T.Scene();
    scene.add(model.root);
    scene.updateMatrixWorld();
    const detail = vi.fn();
    const lens = inspection({} as T.WebGLRenderer, true, vi.fn(), detail, vi.fn());
    lens.pick({ scene, camera, model }, .005, 0, part.id);
    expect(detail).toHaveBeenCalledWith({ name: part.name, note: expect.stringContaining("seio coronário") });
    lens.clear();
    detail.mockClear();
    part.mesh.visible = false;
    lens.pick({ scene, camera, model }, 0, 0, part.id);
    expect(detail).not.toHaveBeenCalled();
    lens.dispose();
    mesh.geometry.dispose();
    mesh.material.dispose();
  });

  it("acompanha a estrutura selecionada durante a rotação e restaura a câmera e o material", async () => {
    const model = await loadLab("proximalCell", name => name, new AbortController().signal);
    const camera = new T.PerspectiveCamera(24, 1, .02, 50);
    const scene = new T.Scene();
    scene.add(model.root);
    camera.position.z = 5.95;
    camera.updateMatrixWorld();
    scene.updateMatrixWorld();
    const view = { model, scene, camera };
    const detail = vi.fn();
    // A identificação direta usa apenas a geometria. O passe de nomes, que
    // depende da GPU, é criado só quando o estudante pede os nomes.
    const lens = inspection({} as T.WebGLRenderer, true, vi.fn(), detail, vi.fn());
    const part = model.items.find(p => p.name === "Nucléolo")!;
    const material = part.mesh.material as T.MeshStandardMaterial;
    const color = material.emissive.clone();
    const position = part.center.clone().project(camera);
    const ray = new T.Raycaster();
    ray.setFromCamera(new T.Vector2(position.x,position.y), camera);
    const target = ray.intersectObject(part.mesh)[0].point.clone();
    lens.pick(view, position.x,position.y);
    expect(detail).toHaveBeenCalledWith({ name: part.name, note: part.raw });
    expect(material.emissive.equals(color)).toBe(false);
    lens.magnify(20);
    model.root.rotation.y = .48;
    lens.update(view, .016);
    expect(camera.zoom).toBe(5);
    const focused = model.root.localToWorld(target).project(camera);
    expect(Math.hypot(focused.x, focused.y)).toBeLessThan(.001);
    lens.clear();
    lens.update(view, .016);
    expect(camera.zoom).toBe(1);
    expect(material.emissive.equals(color)).toBe(true);
    expect(camera.projectionMatrix.elements[8]).toBeCloseTo(0);
    lens.dispose();
  });
});
