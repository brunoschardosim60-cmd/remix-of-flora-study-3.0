import * as T from "three";
import { cardiacPart } from "./cardiacVessels";
import { labelPass, type Pin } from "./labLabels";
import { elements } from "./labData";
import type { LabGroup } from "./labModels";

export type Detail = { name: string; note: string };
export type NamedPin = Pin & { name: string };
type View = { model: LabGroup; scene: T.Scene; camera: T.PerspectiveCamera };
type Selection = {
  view: View;
  mesh: T.Mesh;
  local: T.Vector3;
  id: number;
  undo: () => void;
};

// Lupa independente da régua. Um clique fixa um ponto da malha em coordenadas
// locais para poder girar a peça sem perder o detalhe escolhido.
export function inspection(renderer: T.WebGLRenderer, reduced: boolean, draw: () => void,
  onDetail: (detail?: Detail) => void, onPins: (pins: NamedPin[]) => void) {
  let selection: Selection | undefined;
  let zoom = 1, goal = 1, names = false, pinTimer = 0, visible = false;
  let labelView: View | undefined, pass: ReturnType<typeof labelPass> | undefined;
  const center = new T.Vector2(), target = new T.Vector2();
  const ray = new T.Raycaster();

  function hidePins() {
    clearTimeout(pinTimer);
    if (visible) { onPins([]); visible = false; }
  }
  function refresh(view?: View) {
    hidePins();
    if (!names || !view) return;
    // Evita uma leitura síncrona da GPU por quadro enquanto a câmera se move.
    pinTimer = window.setTimeout(() => {
      if (!pass || labelView !== view) {
        pass?.dispose();
        const meshes: { id: number; mesh: T.Mesh }[] = [];
        view.scene.traverse(o => {
          if (o instanceof T.Mesh) meshes.push({ mesh: o, id: o.userData.partId ?? view.model.items.length });
        });
        pass = labelPass(meshes, renderer, view.camera);
        labelView = view;
      }
      const pins = pass.read(selection?.id ?? null).filter(pin => view.model.items[pin.id]);
      const limit = renderer.domElement.clientWidth < 680 ? 1 : 3;
      const result: NamedPin[] = [];
      for (const left of [true, false]) {
        const side = pins.filter(p => p.left === left).slice(0, limit).sort((a,b) => a.y - b.y);
        side.forEach((p, i) => result.push({
          ...p, name: view.model.items[p.id].name,
          row: limit === 1 ? (left ? .23 : .76) : .28 + .49 * (i+.5) / side.length,
        }));
      }
      onPins(result);
      visible = true;
    }, 110);
  }
  function clear() {
    if (selection) {
      selection.undo();
      selection = undefined;
      onDetail();
    }
    goal = 1;
  }
  function pick(view: View, x: number, y: number, pinId?: number) {
    ray.setFromCamera(new T.Vector2(x, y), view.camera);
    const pinned = pinId === undefined ? undefined : view.model.items[pinId]?.mesh;
    let hit = ray.intersectObject(pinned ?? view.scene).find(({object}) =>
      object instanceof T.Mesh && object.visible && (pinId === undefined || object.userData.partId === pinId));
    // A seta é calculada em baixa resolução. Em ramos finos, o raio pode
    // passar ao lado. Conserva a peça indicada e foca o vértice mais próximo.
    if (!hit && pinned?.visible && !(pinned instanceof T.InstancedMesh)) {
      const point = new T.Vector3(), vertex = new T.Vector3();
      let best = Infinity;
      for (let i = 0; i < pinned.geometry.attributes.position.count; i++) {
        pinned.getVertexPosition(i, vertex).applyMatrix4(pinned.matrixWorld);
        const distance = ray.ray.distanceSqToPoint(vertex);
        if (distance < best) { best = distance; point.copy(vertex); }
      }
      if (best < Infinity) hit = { object: pinned, point, distance: point.distanceTo(ray.ray.origin) };
    }
    if (!hit || !(hit.object instanceof T.Mesh)) {
      clear(); draw(); return;
    }
    selection?.undo();
    const mesh = hit.object;
    const id = mesh.userData.partId;
    const part = view.model.items[id];
    const atom = hit.instanceId !== undefined ? part?.atoms?.[hit.instanceId] : undefined;
    const note = atom
      ? (elements[atom.element] ?? atom.element) + " · " + atom.name + " · " + atom.residue + " " + atom.number + " · cadeia " + atom.chain
      : part?.raw ? cardiacPart(part.raw)?.note ??
        (!/^(VH_|Allen_)/i.test(part.raw) && part.raw !== part.name ? part.raw : "") : "";
    const mat = mesh.material;
    const color = mat instanceof T.MeshStandardMaterial ? mat.emissive.clone() : undefined;
    let undo = () => { if (color) mat.emissive.copy(color); };
    if (atom && mesh instanceof T.InstancedMesh && mesh.instanceColor && hit.instanceId !== undefined) {
      // Uma cadeia inteira compartilha o mesmo material. Realça só o átomo tocado.
      const index = hit.instanceId, before = new T.Color();
      mesh.getColorAt(index, before);
      mesh.setColorAt(index, new T.Color("#ffdf7f"));
      mesh.instanceColor.needsUpdate = true;
      undo = () => { mesh.setColorAt(index, before); mesh.instanceColor!.needsUpdate = true; };
    } else if (color) mat.emissive.setRGB(.075, .105, .073);
    selection = {
      id, view, mesh, local: mesh.worldToLocal(hit.point.clone()),
      undo,
    };
    onDetail({ name: mesh.userData.label ?? part?.name ?? "Estrutura", note });
    draw();
  }
  return {
    clear, pick, refresh, hidePins,
    toggle(value: boolean) { names = value; if (!value) hidePins(); draw(); },
    magnify(factor: number) { goal = T.MathUtils.clamp(goal * factor, 1, 5); draw(); },
    get zoom() { return zoom; },
    // Aplica o deslocamento à projeção, sem mover ou redimensionar a malha.
    update(view: View | undefined, dt: number) {
      const alpha = reduced ? 1 : 1 - Math.exp(-16 * dt);
      zoom = T.MathUtils.lerp(zoom, goal, alpha);
      if (Math.abs(zoom - goal) < .003) zoom = goal;
      if (!view) return zoom !== goal;
      const camera = view.camera;
      camera.zoom = 1;
      camera.updateProjectionMatrix();
      target.set(0, 0);
      if (selection && selection.view === view && goal > 1) {
        camera.updateMatrixWorld();
        const p = selection.mesh.localToWorld(selection.local.clone()).project(camera);
        target.set(p.x, p.y).clampScalar(-1, 1);
      }
      center.lerp(target, alpha);
      if (center.distanceToSquared(target) < .00001) center.copy(target);
      camera.zoom = zoom;
      camera.updateProjectionMatrix();
      const amount = T.MathUtils.smoothstep(zoom, 1, 1.65) * zoom;
      camera.projectionMatrix.elements[8] += center.x * amount;
      camera.projectionMatrix.elements[9] += center.y * amount;
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      return zoom !== goal || !center.equals(target);
    },
    dispose() { clearTimeout(pinTimer); selection?.undo(); pass?.dispose(); },
  };
}
