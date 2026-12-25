import { vesselInjury, isVessel, type VesselStatus } from "./labVessel";
import { isBody } from "./labData";
import { labelPass, spreadRows, type FreeArea, type Pin } from "./labLabels";
import { defaultCut, fourChambers, interiorEye, spotBase } from "./heartInterior";
import { tissueVolume } from "./labVolume";
import { scalpel } from "./labScalpel";
import { needle, type NeedleStage } from "./labNeedle";
import { aspirator } from "./labNozzle";
import { clearShifts, prepareStitchPicking } from "./labStitches";
import {
  BufferGeometry,
  GreaterEqualStencilFunc,
  EqualStencilFunc,
  MeshBasicMaterial,
  ReplaceStencilOp,
  Mesh,
  DirectionalLight,
  HemisphereLight,
  InstancedMesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Plane,
  PointLight,
  Quaternion,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { forceps } from "./labForceps";
import { bleeding } from "./labBleeding";
import { incise, restPoint } from "./labIncision";
import { heartShift, beats, phaseAt, pose, prepareMotion } from "./labMotion";
import { circulation } from "./labFlow";
import { maxWindows } from "./labTissue";
import { type LabGroup, atomScale } from "./labModels";
import type { Atom, Specimen } from "./labData";

export type Settings = {
  selected: number | null;
  hidden: number[];
  guided?: boolean;
  labels?: boolean;
  threadPart?: number;
  solo: boolean;
  cut: number;
  axis: number;
  spread: number;
  light: number;
  filled: boolean;
  radius: number;
  blade: boolean;
  grip: boolean;
  aid: "none" | "suction" | "thread";
  source: number;
  keep: boolean;
  bleed: boolean;
  pull: number;
  playing: boolean;
  speed: number;
  flow: boolean;
};
export function disposeModel(model: LabGroup) {
  model.items.forEach(({ mesh }) => {
    if (mesh instanceof InstancedMesh) mesh.dispose();
    mesh.geometry.dispose();
    (mesh.material as MeshStandardMaterial).dispose();
  });
}
export function labEngine(
  canvas: HTMLCanvasElement,
  model: LabGroup,
  s: Specimen,
  pick: (id: number | null, atom?: Atom, point?: Vector3) => void,
  failed: () => void,
  countChange: (value: number, lines: number, targets: number[]) => void,
  progress: (phase: number, title: string) => void,
  notice: (message: string) => void,
  tally: (done: number, total: number) => void,
  overlay: HTMLDivElement,
  report: (stage: NeedleStage, pct: number, pending: boolean) => void,
  onPins: (pins: Pin[]) => void,
  onVessels: (lesions: VesselStatus[], key?: number) => void,
) {
  const renderer = new WebGLRenderer({
    canvas,
    stencil: isBody(s),
    alpha: true,
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.localClippingEnabled = true;
  renderer.setPixelRatio(Math.min(isBody(s) ? 1.35 : 1.65, window.devicePixelRatio));
  const scene = new Scene(),
    camera = new PerspectiveCamera(36, 1, isBody(s) ? 0.035 : model.interior ? 0.05 : 0.001, 60);
  const controls = new OrbitControls(camera, canvas);
  controls.minDistance = 0.04;
  controls.maxDistance = 16;
  controls.zoomToCursor = true;
  const sky = new HemisphereLight(0xfff6f5, 0xceb8ae, 1);
  const key = new DirectionalLight(0xffeadc, 2.1);
  const rim = new DirectionalLight(0xffdfd5, 2.7);
  const lamp = new PointLight(0xffede3, 0.2, 0, 1.3);
  key.position.set(-3, 4, 3);
  rim.position.set(2, 1, -2);
  camera.add(lamp);
  scene.add(camera, sky, key, rim, model.root);
  let breathing = 15;
  let inside = false,
    frame = 0,
    initialized = false,
    filled = true,
    intensity = 1;
  const { items, bounds } = model;
  let labels: ReturnType<typeof labelPass> | undefined,
    showLabels = false,
    labelPart: number | null = null;
  let labelTimer = 0;
  function markLabels() {
    if (!showLabels || labelTimer) return;
    labelTimer = window.setTimeout(() => {
      labelTimer = 0;
      if (!showLabels) return;
      labels ??= labelPass(items, renderer, camera);
      onPins(heart ? heartPins(labels) : labels.read(labelPart));
    }, 125);
  }
  const heart = model.interior;
  // Coração por dentro: primeiro as câmaras, as valvas e as cordas; depois os vasos e os lugares da parede, se couber.
  function heartPins(pass: ReturnType<typeof labelPass>) {
    const w = canvas.clientWidth, h = canvas.clientHeight, small = w < 620, most = small ? 5 : 8;
    const free: FreeArea = { left: 0, right: 0, top: small ? 0.2 : 0.09, bottom: small ? 0.3 : 0.17, gap: 0.028 };
    // Uma lasca de vaso ou da banda moderadora no meio do músculo não ensina nada: peça menor só leva nome quando aparece de verdade.
    const pins = pass.read(heart!.first, free, heart!.groupOf, most).filter((p) => heart!.first.has(p.id) || pass.share(p.id) > 0.0012);
    const at = new Vector3();
    heart!.spots.forEach((spot, i) => {
      const part = items.find((p) => p.raw === spot.on);
      if (!part?.mesh.visible) return;
      at.copy(spot.at).add(heartShift(spot.at, phase)).add(part.mesh.position);
      // Estes lugares são da face de dentro: só levam nome quando o corte abre a parede entre eles e o olho.
      const plane = (part.mesh.material as MeshStandardMaterial).clippingPlanes?.[0];
      if (!plane || plane.distanceToPoint(at) < 0 || plane.distanceToPoint(camera.position) > 0) return;
      at.project(camera);
      const x = (at.x + 1) / 2, y = (1 - at.y) / 2, left = x < 0.5;
      const near = [0, 0.012, -0.012].some((d) => pass.idAt(x + d, y) === part.id);
      if (at.z < 1 && near && pins.filter((p) => p.left === left).length < most) pins.push({ id: spotBase + i, x, y, left, narrow: false, row: 0 });
    });
    for (const left of [true, false]) {
      const col = pins.filter((p) => p.left === left).sort((a, b) => a.y - b.y);
      const rows = spreadRows(col.map((p) => p.y * h), free.top * h + 22, (1 - free.bottom) * h - 22, small ? 50 : 54);
      col.forEach((p, i) => { p.row = rows[i] / h; p.narrow = small; });
    }
    return pins;
  }
  const middle = bounds.getCenter(new Vector3()),
    extent = bounds.getSize(new Vector3());
  const origin = new Vector3(),
    look = new Vector3();
  let radius = 0;
  let grip = false;
  let keep = false,
    bleed = true,
    clock = 0;
  const clamp = forceps(camera, canvas),
    fluid = bleeding();
  const nozzle = aspirator(camera, canvas);
  let aid: Settings["aid"] = "none",
    source = 0.8,
    serial = 0;
  const knife = scalpel(camera, canvas);
  scene.add(clamp.root, nozzle.root, knife.root);
  for (const p of items) if (p.windows) prepareStitchPicking(p.mesh);
  let recoil: { id: number; age: number } | undefined;
  let blade = false,
    playing = false,
    speed = 1,
    flow = false,
    pull = 0.62,
    phase = 0,
    lastTime = 0;
  const animated = beats(s);
  let anchor: Vector3 | undefined;
  const drift = new Vector3();
  prepareMotion(model, s);
  // The uncut envelope bounds the deep pass even after both covering layers
  // have been split. Only the material is owned here, history retains the mesh.
  const outline = isBody(s)
    ? new Mesh(
        items[0].mesh.geometry,
        new MeshBasicMaterial({
          colorWrite: false,
          depthWrite: false,
          depthTest: false,
          stencilWrite: true,
          stencilRef: 1,
          stencilZPass: ReplaceStencilOp,
        }),
      )
    : undefined;
  if (outline) {
    outline.renderOrder = -3;
    outline.visible = false;
    scene.add(outline);
  }

  const blood = heart ? circulation() : null;
  if (blood) {
    scene.add(blood.root);
    blood.root.visible = false;
  }
  let stroke:
    | {
        part: number;
        points: Vector3[];
        toward: Vector3;
        reference: Mesh;
        dirty: boolean;
        ended: boolean;
        preview?: ReturnType<typeof fluid.wound>;
      }
    | undefined;
  let vesselKey = 0;
  const history: {
    vessel?: ReturnType<typeof vesselInjury>;
    id: number;
    before?: BufferGeometry;
    wound?: ReturnType<typeof fluid.wound>;
  }[] = [];
  function reportVessels(key?: number) {
    onVessels(
      history.flatMap((h) => (h.vessel ? [{ ...h.vessel.status }] : [])),
      key,
    );
  }
  function toggleVessel(key: number) {
    const injury = history.find((h) => h.vessel?.status.key === key)?.vessel;
    if (!injury) return;
    injury.status.clamped = !injury.status.clamped;
    notice(injury.status.name + (injury.status.clamped ? " · Pinça aplicada" : " · Pinça retirada"));
    reportVessels(key);
    draw();
  }
  function nearVessel(e: PointerEvent) {
    const rect = canvas.getBoundingClientRect();
    let key: number | undefined,
      distance = 23;
    for (const { vessel } of history) {
      if (!vessel || !vessel.mesh.visible || !vessel.mesh.layers.isEnabled(0)) continue;
      const center = vessel.mesh.localToWorld(vessel.position.clone()).project(camera);
      if (Math.abs(center.z) > 1) continue;
      const d = Math.hypot(
        ((center.x + 1) * rect.width) / 2 + rect.left - e.clientX,
        ((1 - center.y) * rect.height) / 2 + rect.top - e.clientY,
      );
      if (d < distance) {
        distance = d;
        key = vessel.status.key;
      }
    }
    return key;
  }
  let targetPart: number | undefined;
  function slots() {
    return history.flatMap((h) =>
      h.wound && (targetPart === undefined || targetPart === h.id)
        ? h.wound.ties.slots.map((slot) => ({ slot, ties: h.wound!.ties }))
        : [],
    );
  }
  function record() {
    const all = slots();
    tally(all.filter((o) => o.slot.order).length, all.length);
  }
  const sewing = needle(camera, canvas, overlay, report, (slot) => {
    slot.order = ++serial;
    record();
    notice(
      slots().every((s) => s.slot.order)
        ? targetPart === undefined
          ? "Sutura concluída"
          : "Camada concluída · Selecione outra camada para continuar"
        : "Nó concluído · Escolha outra marca verde para continuar.",
    );
    draw();
  });
  scene.add(sewing.root);
  function undoStitch() {
    if (sewing.pending()) {
      sewing.reset();
      notice("");
      draw();
      return;
    }

    const last = slots().sort((a, b) => b.slot.order - a.slot.order)[0];
    if (last) last.slot.order = 0;
    record();
    notice("");
    draw();
  }
  function count() {
    record();
    const wounds = history.filter((h) => h.wound);
    countChange(history.length, wounds.length, [...new Set(wounds.map((h) => h.id).reverse())]);
  }
  const volumes = new Map<number, ReturnType<typeof tissueVolume>>();
  function geometry(id: number, next: BufferGeometry) {
    const mesh = items[id].mesh;
    volumes.get(id)?.dispose();
    mesh.geometry = next;
    mesh.morphTargetInfluences = undefined;
    mesh.updateMorphTargets();
    volumes.set(id, tissueVolume(mesh, items[id].windows));
    const m = mesh.material as MeshStandardMaterial;
    m.vertexColors = !!next.attributes.color;
    m.needsUpdate = true;
  }
  function undo(all = false) {
    sewing.reset();
    clamp.clear();
    recoil = undefined;
    cancelStroke();
    do {
      const h = history.pop();
      if (!h) break;
      if (h.vessel) h.vessel.dispose();
      else if (h.before) {
        h.wound?.dispose();
        items[h.id].mesh.geometry.dispose();
        geometry(h.id, h.before);
      } else {
        const w = items[h.id].windows;
        if (w) w.count.value--;
      }
    } while (all);
    reportVessels();
    count();
    notice("");
    draw();
  }
  const clip = items.map(() => new Plane());
  const axes = [new Vector3(0, 0, -1), new Vector3(-1, 0, 0), new Vector3(0, -1, 0)];
  if (heart) axes[fourChambers] = heart.normal.clone().negate();
  let facing = heart ? fourChambers : 0, guided = false;
  // O OrbitControls lê o "para cima" da câmera só quando nasce; aqui a vista das quatro câmaras usa outro.
  function level(up: Vector3) {
    const orbit = controls as unknown as { _quat: Quaternion; _quatInverse: Quaternion };
    camera.up.copy(up);
    orbit._quat.setFromUnitVectors(up, new Vector3(0, 1, 0));
    orbit._quatInverse.copy(orbit._quat).invert();
  }
  if (heart) level(heart.up);
  function draw() {
    if (!frame) frame = requestAnimationFrame(render);
  }
  let stacked = false;
  // Hide covered geometry until an incision or window opens. Test the two
  // envelopes before drawing the segmented systems, including during a drag.
  function bodyOcclusion() {
    if (!isBody(s)) return;
    const enclosed = stacked && !inside && (items[0].mesh.visible || items[1].mesh.visible);
    let covered = false;
    for (const p of items) {
      const m = p.mesh;
      m.layers.set(covered ? 1 : 0);
      if (p.id >= 2) (m.material as MeshStandardMaterial).stencilRef = enclosed ? 1 : 0;
      if (p.id < 2 && stacked && !inside && m.visible && !m.geometry.userData.cut && !p.windows?.count.value)
        covered = true;
    }
    if (outline) outline.visible = enclosed && !covered;
  }
  function render(now: number) {
    frame = 0;
    advanceCut();
    bodyOcclusion();
    if (playing && !stroke && lastTime) {
      const duration = s === "heart" ? (1000 * 60) / 72 : 60000 / breathing;
      phase = (phase + (Math.min(160, now - lastTime) * speed) / duration) % 1;
    }
    lastTime = now;
    const state = phaseAt(phase);
    if (anchor) {
      const offset = heartShift(anchor, phase);
      camera.position.sub(drift).add(offset);
      drift.copy(offset);
    }
    const elapsed = clock ? Math.max(0.001, Math.min(0.5, (now - clock) / 1000)) : 0.016;
    const dt = Math.min(0.09, elapsed);
    clock = now;
    let elastic = 1;
    if (recoil) {
      recoil.age += dt;
      const t = recoil.age;
      elastic = 1 + 0.055 * Math.exp(-7.5 * t) * Math.sin(13 * t);
      if (t > 0.83) recoil = undefined;
    }
    for (const p of items) pose(p, s, state, pull * (p.id === recoil?.id ? elastic : 1));
    let animating = clamp.tick(dt) || !!recoil;
    for (const p of items) if (p.mesh.geometry.attributes.seamShift) clearShifts(p.mesh.geometry);
    for (const h of history) if (h.wound?.ties.deform(dt)) animating = true;
    const origins: Vector3[] = [];
    if (stroke?.preview) {
      stroke.preview.ties.deform(dt);
      stroke.preview.tick(dt, bleed && !flow, state.ventricular, source);
    }
    for (const h of history) {
      if (h.vessel?.tick(dt, now / 1000, source, bleed && !inside, nozzle.get())) animating = true;
      if (!h.wound) continue;
      h.wound.ties.display(
        aid === "thread" && !sewing.pending() && (targetPart === undefined || targetPart === h.id),
      );
      const active = items[h.id].mesh.visible;
      if (
        h.wound.tick(
          elapsed,
          bleed && !flow,
          s === "heart" ? state.ventricular : 0,
          source,
          active ? nozzle.get() : undefined,
          active ? origins : [],
        ) &&
        active &&
        bleed &&
        !flow
      )
        animating = true;
    }
    if (animated) progress(phase, s === "heart" ? state.heart : state.lung);
    if (flow) blood?.tick(phase, inside ? camera.position : undefined);
    if (aid === "thread") {
      camera.updateMatrixWorld();
      sewing.draw(slots());
    }
    for (const volume of volumes.values()) volume?.update();
    // Peças com animação própria (pupila, cristalino, raios de luz) pedem novos quadros enquanto se movem.
    for (const p of items)
      if (p.mesh.visible && (p.mesh.userData.tick as ((dt: number, t: number) => boolean) | undefined)?.(dt, now / 1000)) animating = true;
    if (outline?.morphTargetInfluences) outline.morphTargetInfluences[0] = state.breath;
    renderer.render(scene, camera);
    markLabels();
    if ((playing && !stroke) || animating) draw();
  }
  function seek(t: number) {
    phase = t;
    lastTime = 0;
    draw();
  }
  function relight() {
    lamp.decay = inside ? 0.72 : 1.3;
    lamp.intensity = intensity * (inside ? 0.51 : 0.86);
    sky.intensity = intensity * (inside ? 0.38 : 1.08);
    key.intensity = intensity * (inside ? 0.16 : 2.12);
    rim.intensity = intensity * (inside ? 0.13 : 2.6);
  }
  function update(opt: Settings) {
    if (drag && (blade !== opt.blade || grip !== opt.grip || aid !== opt.aid)) cancelStroke();
    if (aid === "thread" && (!opt.blade || opt.aid !== "thread")) sewing.reset();
    aid = opt.blade ? opt.aid : "none";
    const target = aid === "thread" ? opt.threadPart : undefined;
    if (targetPart !== target) {
      sewing.reset();
      targetPart = target;
      record();
    }
    showLabels = !!opt.labels;
    labelPart = opt.selected;
    source = opt.source / 100;
    if (aid !== "suction") nozzle.stop();
    radius = opt.radius;
    blade = opt.blade;
    if (!blade || (!opt.grip && aid === "none" && !opt.keep)) clamp.clear();
    else if (grip && !opt.grip) clamp.release(opt.keep);
    if (keep && !opt.keep) clamp.release();
    grip = opt.grip;
    keep = opt.keep;
    bleed = opt.bleed;
    if ((!blade || grip || aid !== "none") && stroke) cancelStroke();
    controls.enabled = !inside && !blade;
    playing = animated && opt.playing;
    speed = opt.speed;
    pull = opt.pull / 100;
    const nextFlow = !!blood && opt.flow;
    const reframe = nextFlow !== flow;
    flow = nextFlow;
    if (blood) blood.root.visible = flow;
    if (reframe && !inside) focus();
    intensity = opt.light / 100;
    relight();
    if (filled !== opt.filled) {
      filled = opt.filled;
      atomScale(model, filled);
    }
    stacked = isBody(s) && !inside && !opt.spread && !opt.cut;
    const tutored = guided !== !!opt.guided;
    guided = !!opt.guided;
    const axis = axes[opt.axis];
    const oblique = heart && opt.axis === fourChambers;
    const span = oblique ? heart.from - heart.to : -extent.dot(axis);
    if (heart && !inside && facing !== opt.axis) {
      facing = opt.axis;
      level(oblique ? heart.up : new Vector3(0, 1, 0));
      focus();
    } else if (heart && tutored && !inside) focus();
    // As hemácias da metade retirada somem junto com ela; sobra uma faixa rente ao corte.
    if (heart) blood?.clip(opt.cut > 0 && !inside ? new Plane(axis.clone(), (oblique ? heart.from : -bounds.max.dot(axis)) - span * (opt.cut / 100) + 0.1) : null);
    for (const p of items) {
      const { mesh, id } = p;
      if (p.windows) p.windows.wet.value = bleed ? 1 : 0;
      mesh.visible = opt.solo ? id === opt.selected : !opt.hidden.includes(id);
      if (targetPart !== undefined) {
        if (isBody(s) && targetPart < 2)
          mesh.visible = (id >= targetPart && !opt.hidden.includes(id)) || id === targetPart;
        else mesh.visible = id === targetPart;
      }
      const material = mesh.material as MeshStandardMaterial;
      if (isBody(s)) {
        // Stencil priority is independent of the illustrative registration
        // between the BodyParts3D envelope and the Z-Anatomy structures.
        mesh.renderOrder = id < 2 ? id - 2 : 0;
        material.stencilWrite = stacked;
        material.stencilFunc = id < 2 ? GreaterEqualStencilFunc : EqualStencilFunc;
        material.stencilRef = id < 2 ? 3 : 0;
        material.stencilZPass = ReplaceStencilOp;
      }
      const context = !!opt.guided && opt.selected !== null && id !== opt.selected;
      // Partes transparentes do próprio modelo (córnea, cristalino, humores) guardam a opacidade em userData.glass.
      const glass = mesh.userData.glass as number | undefined;
      // No coração aberto, o resto escurece em vez de virar vidro: a cavidade continua legível.
      const shaded = context && !!heart && opt.cut > 0;
      if (heart) material.userData.dim.value = shaded ? 0.36 : 1;
      const translucent = (context && !shaded) || (flow && !inside && !(heart && opt.cut)) || glass !== undefined;
      if (material.transparent !== translucent) {
        material.transparent = translucent;
        material.depthWrite = !translucent;
        material.needsUpdate = true;
      }
      material.opacity = context && !shaded ? 0.14 : glass ?? (translucent ? (p.raw.includes("valve") ? 0.65 : 0.2) : 1);
      material.emissive.set(id === opt.selected && !opt.solo ? 0x5b311a : 0x000000);
      mesh.position
        .copy(p.center)
        .sub(middle)
        .multiplyScalar(opt.spread * 0.014);
      if (p.step) mesh.position.x += p.step * opt.spread * 0.032;
      const plane = clip[id];
      plane.normal.copy(axis);
      plane.constant = (oblique ? heart.from : -bounds.max.dot(axis)) - span * (opt.cut / 100 - p.step) - mesh.position.dot(axis);
      material.clippingPlanes = opt.cut > 0 ? [plane] : null;
    }
    draw();
  }
  /** Quanto cortar para a peça aparecer: as câmaras e as valvas de entrada abrem no corte de sempre; as de saída ficam mais à frente. */
  function through(id: number | null) {
    const p = id === null ? undefined : items[id];
    if (!heart || !p || !/(aortic|pulmonary)_valve/.test(p.raw)) return defaultCut;
    return Math.round((100 * (heart.from + p.center.dot(axes[fourChambers]))) / (heart.from - heart.to));
  }
  function focus(id: number | null = null) {
    const p = id === null ? null : items[id];
    const standing = !p && isBody(s) && !canvas.closest(".fl-inline");
    const target = p ? p.center.clone().add(p.mesh.position) : middle.clone();
    if (standing) target.y -= extent.y * 0.065;
    if (!p && model.cardiacFrame && camera.aspect > 1) target.y -= extent.y * 0.027;
    let direction = p
      ? camera.position.clone().sub(controls.target).normalize()
      : s === "bacillus"
        ? new Vector3(-0.28, 0.32, 1).normalize()
        : heart
          ? axes[facing].clone().negate()
          : new Vector3(0, 0, 1);
    if (p?.atoms?.[0].residue === "HEM") {
      const point = (name: string) => {
        const a = p.atoms!.find((a) => a.name === name)!;
        return new Vector3(a.x, a.y, a.z);
      };
      direction = point("NA")
        .sub(point("NC"))
        .cross(point("NB").sub(point("ND")))
        .normalize();
    }
    const f = Math.tan((camera.fov * Math.PI) / 360);
    const distance = p
      ? (p.size * 0.55) / Math.min(camera.aspect * f, f)
      : (Math.max(extent.y, extent.x / camera.aspect) * (standing ? 0.7 : 0.6)) / f + extent.z * 0.24;
    if (!p && heart) {
      // Reserva os dois lados para os nomes. No celular o coração fica entre as duas colunas.
      // Do lado direito ficam também os botões de zoom, então o coração vai um pouco para a esquerda.
      const small = canvas.clientWidth < 620, low = guided ? Math.min(0.5, (small ? 176 : 108) / Math.max(1, canvas.clientHeight)) : 0, tall = guided ? 2.3 / (1 - low) : small ? 3.9 : camera.aspect > 1 ? 2.95 : 2.3, wide = guided ? 2.2 : small ? 3.35 : 2.95;
      target.copy(facing === fourChambers ? heart.target : middle);
      // No estudo guiado não há colunas de nomes: o coração ocupa a tela, acima da barra de tempo.
      if (guided) target.addScaledVector(camera.up, (-low / 2) * tall);
      else if (!small) target.addScaledVector(new Vector3().crossVectors(camera.up, direction).normalize(), 0.13);
      controls.target.copy(target);
      camera.position.copy(target).addScaledVector(direction, Math.max(tall / 2 / f, wide / 2 / (f * camera.aspect)) + 0.5);
      controls.update();
      draw();
      return;
    }
    controls.target.copy(target);
    camera.position
      .copy(target)
      .addScaledVector(
        direction,
        distance *
          (!p && flow
            ? 1.3
            : !p && !isBody(s) && animated && camera.aspect > 1
              ? model.cardiacFrame ? 1.15 : s === "lung"
                ? 1.16
                : 1.09
              : 1),
      );
    controls.update();
    draw();
  }
  function region(y: number, x = 0, height = 1.85, back = false) {
    if (!isBody(s) || inside || drag || sewing.pending()) return;
    controls.target.set(x, y, 0);
    const distance =
      height / (2 * Math.tan((camera.fov * Math.PI) / 360) * Math.min(1, camera.aspect)) + 0.54;
    camera.position.copy(controls.target).add(new Vector3(0, 0, back ? -distance : distance));
    controls.update();
    draw();
  }
  // Zoom from the original incision direction, below the tool strip.
  function focusWound() {
    if (inside || drag || sewing.pending()) return;
    const available = slots()
      .reverse()
      .filter((s) => s.ties.mesh.visible && !s.slot.order);
    const next = available[0];
    if (!next) {
      notice("Mostre a estrutura com o corte para localizar o próximo ponto.");
      return;
    }
    const { ties, slot } = next;
    const center = ties.center(slot).clone().add(ties.mesh.position);
    const width = Math.min(canvas.clientWidth, canvas.clientHeight);
    const distance =
      Math.max(1.25, (0.95 * canvas.clientHeight) / width) / (2 * Math.tan((camera.fov * Math.PI) / 360));
    controls.target.copy(center);
    camera.position.copy(center).addScaledVector(ties.outward, distance);
    controls.update();
    notice("Vista aproximada · Use Centralizar para ver o órgão inteiro.");
    draw();
  }
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    const old = camera.aspect;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (!initialized) {
      initialized = true;
      focus();
    } else if (!inside) {
      const ratio = Math.min(1, old) / Math.min(1, camera.aspect);
      camera.position.sub(controls.target).multiplyScalar(ratio).add(controls.target);
      controls.update();
    }
    draw();
  }
  const resizer = new ResizeObserver(resize);
  resizer.observe(canvas);
  resize();
  const limit = bounds.clone().expandByScalar(0.38);
  function move(dir: number, side = 0) {
    if (inside) {
      camera.translateZ(-dir * 0.034);
      camera.translateX(side * 0.034);
      camera.position.clamp(limit.min, limit.max);
    } else {
      camera.position.sub(controls.target).multiplyScalar(Math.pow(0.83, dir)).add(controls.target);
      controls.update();
    }
    draw();
  }
  function enter(id: number | null) {
    if (!inside) {
      origin.copy(camera.position);
      look.copy(controls.target);
    }
    controls.enabled = false;
    inside = true;
    camera.fov = 83;
    camera.updateProjectionMatrix();
    const entry: Partial<Record<Specimen, string>> = {
      heart: model.cardiacFrame ? "Left ventricle" : "VH_F_left_ventricle",
      lung: "VH_F_right_superior_bronchopulmonary_segment",
      liver: "VH_F_right_anterosuperior_segment",
      brain: "Allen_body_of_lateral_ventricle_L",
      left: "VH_F_renal_column_L",
      right: "VH_F_renal_column_R",
    };
    const part = id === null ? items.find((p) => p.raw === entry[s] && p.mesh.visible) : items[id];
    camera.position.copy((heart && part && interiorEye[part.raw]) ?? part?.center ?? middle);
    camera.near = 0.001;
    anchor = heart ? camera.position.clone() : undefined;
    drift.set(0, 0, 0);
    camera.rotation.order = "YXZ";
    const destinations: Record<string, string> = {
      VH_F_left_ventricle: "VH_F_mitral_valve",
      VH_F_right_ventricle: "VH_F_tricuspid_valve",
      VH_F_left_cardiac_atrium: "VH_F_mitral_valve",
      VH_F_right_cardiac_atrium: "VH_F_tricuspid_valve",
      VH_F_right_superior_bronchopulmonary_segment: "VH_F_right_superior_bronchus",
      Allen_body_of_lateral_ventricle_L: "Allen_anterior_horn_of_lateral_ventricle_L",
      VH_F_renal_column_L: "VH_F_renal_pyramid_L_d",
      VH_F_renal_column_R: "VH_F_renal_pyramid_R_d",
      VH_F_right_anterosuperior_segment: "VH_F_porta_hepatis",
    };
    const target = part && items.find((p) => p.raw === destinations[part.raw]);
    if (target) camera.lookAt(target.center);
    else camera.lookAt(camera.position.clone().add(new Vector3(s === "bacillus" ? 1 : 0.2, 0.15, -0.45)));
    relight();
    draw();
  }
  function exit() {
    if (!inside) return;
    inside = false;
    anchor = undefined;
    camera.fov = 36;
    if (heart) camera.near = 0.05;
    camera.updateProjectionMatrix();
    camera.position.copy(origin);
    controls.target.copy(look);
    controls.enabled = !blade;
    controls.update();
    relight();
    draw();
  }
  function openVessel(h: NonNullable<ReturnType<typeof hitAt>>) {
    const part = items[h.object.userData.partId];
    if (isVessel(part) && history.length < maxWindows) {
      const vessel = vesselInjury(part, h, vesselKey + 1);
      if (vessel) {
        vesselKey++;
        history.push({ id: part.id, vessel });
        notice(part.name + (part.system === "artery" ? " · Fluxo pulsátil" : " · Fluxo contínuo"));
        reportVessels(vesselKey);
        count();
        draw();
      } else notice("Já há uma abertura neste trecho.");
      return;
    }
  }
  let drag: { vascular?: boolean; id: number; x: number; y: number; moved: boolean } | undefined;
  function down(e: PointerEvent) {
    if (!e.isPrimary || e.button !== 0 || drag) return;
    if (inside || blade) canvas.setPointerCapture(e.pointerId);
    if (blade) {
      notice("");
      if (aid !== "none") {
        if (aid === "thread") {
          const rect = canvas.getBoundingClientRect();
          if (sewing.down(slots(), e.clientX - rect.left, e.clientY - rect.top)) {
            drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
          } else
            notice(
              sewing.pending() ? "Retome o gesto pelo círculo destacado." : "Comece por uma marca verde.",
            );
          draw();
          return;
        }
        drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
        nozzle.position(e.clientX, e.clientY, hitAt(e)?.point);
        draw();
        return;
      }
      if (!grip && history.length >= maxWindows) {
        notice("Limite de cortes atingido. Desfaça uma incisão para continuar.");
        return;
      }
      if (grip) {
        const key = nearVessel(e);
        if (key !== undefined) {
          toggleVessel(key);
          return;
        }
      }
      const h = hitAt(e);
      if (!h) {
        if (!grip && isBody(s) && items.every((p) => !p.mesh.visible || isVessel(p)))
          drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false, vascular: true };
        return;
      }
      const part = items[h.object.userData.partId];
      if (isVessel(part) && !grip) {
        openVessel(h);
        return;
      }
      if (part.mesh.userData.bone) {
        notice(part.name + " · O bisturi para no osso. Oculte a estrutura para explorar abaixo.");
        return;
      }
      if (!part.windows) {
        if (isBody(s)) notice(part.name + " · Estrutura protegida. Oculte-a para alcançar o tecido abaixo.");
        return;
      }
      if (grip) {
        if (!clamp.begin(part.mesh, h, restPoint(part, h), e.clientX, e.clientY)) {
          notice("Segure o tecido junto à borda da incisão.");
          draw();
          return;
        }
        draw();
      } else {
        if (clamp.holds(part.mesh)) {
          notice("Solte a pinça para cortar este tecido ou toque na camada exposta.");
          return;
        }
        knife.place(h.point);
        const reference = new Mesh(part.mesh.geometry, part.mesh.material);
        reference.matrixWorld.copy(part.mesh.matrixWorld);
        reference.userData.partId = part.id;
        reference.morphTargetInfluences = part.mesh.morphTargetInfluences?.slice();
        prepareStitchPicking(reference);
        stroke = {
          part: part.id,
          points: [restPoint(part, h)],
          reference,
          dirty: false,
          ended: false,
          toward: camera.position.clone().sub(h.point).normalize(),
        };
        draw();
      }
    }
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
  }
  function rotate(e: PointerEvent) {
    if (!drag || drag.id !== e.pointerId) return;
    if (aid === "thread") {
      const r = canvas.getBoundingClientRect();
      sewing.move(e.clientX - r.left, e.clientY - r.top);
      // A second gesture can start before the GPU renders the new handle.
      sewing.draw(slots());
      draw();
      return;
    }
    if (aid === "suction") {
      nozzle.position(e.clientX, e.clientY, hitAt(e)?.point);
      draw();
      return;
    }
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    if (drag.vascular) {
      // Sweep across narrow exposed vessels. A stroke creates only one lesion.
      const n = Math.min(16, Math.ceil(Math.hypot(dx, dy) / 3));
      for (let k = 1; k <= n; k++) {
        const hit = hitAt({ clientX: drag.x + (dx * k) / n, clientY: drag.y + (dy * k) / n });
        if (hit) {
          openVessel(hit);
          drag = undefined;
          return;
        }
      }
      drag.x = e.clientX;
      drag.y = e.clientY;
      return;
    }
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: true };
    if (grip) {
      clamp.move(e.clientX, e.clientY);
      draw();
      return;
    }
    if (stroke) {
      const steps = Math.min(48, Math.ceil(Math.hypot(dx, dy) / 10));
      for (let i = 1; i < steps; i++)
        trace({ clientX: e.clientX - dx * (1 - i / steps), clientY: e.clientY - dy * (1 - i / steps) });
      trace(e);
      return;
    }
    if (!inside) return;
    camera.rotation.y -= dx * 0.005;
    camera.rotation.x = Math.max(-1.55, Math.min(1.55, camera.rotation.x - dy * 0.005));
    draw();
  }
  function cancelStroke() {
    knife.root.visible = false;
    sewing.release();
    nozzle.stop();
    if (stroke?.preview) {
      stroke.preview.dispose();
      items[stroke.part].mesh.geometry.dispose();
      geometry(stroke.part, stroke.reference.geometry);
    }
    stroke = undefined;
    clamp.release(keep && !grip);
    drag = undefined;
    lastTime = 0;
    draw();
  }
  function trace(e: Pick<PointerEvent, "clientX" | "clientY">) {
    if (!stroke || stroke.ended) return;
    const hit = hitAt(e, stroke.part);
    const { points } = stroke;
    if (!hit || hit.object !== stroke.reference) {
      knife.root.visible = false;
      notice("A lâmina saiu da superfície. Solte e retome na próxima borda.");
      stroke.ended = true;
      draw();
      return;
    }
    knife.place(hit.point);
    const rest = restPoint(items[stroke.part], hit);
    const last = points[points.length - 1],
      dist = last.distanceTo(rest);
    if (dist < 0.011) return;
    // Do not bridge a hole or cut through an unrelated rear surface.
    if (
      dist > 0.155 ||
      points.some((p, i) => i < points.length - 4 && p.distanceToSquared(rest) < 0.0009) ||
      (points.length > 1 &&
        rest
          .clone()
          .sub(last)
          .normalize()
          .dot(
            last
              .clone()
              .sub(points[points.length - 2])
              .normalize(),
          ) < -0.65)
    ) {
      knife.root.visible = false;
      notice("A lâmina saiu da superfície. Solte e retome na próxima borda.");
      stroke.ended = true;
      draw();
      return;
    }
    if (points.length >= 128) stroke.points = points.filter((_, i) => i % 2 === 0 || i === points.length - 1);
    stroke.points.push(rest);
    stroke.dirty = true;
    draw();
  }
  function advanceCut() {
    if (!stroke?.dirty) return;
    stroke.dirty = false;
    // All frames of one gesture use the same immutable surface for both
    // raycasting and subdivision. Only the final frame enters history.
    const next = incise(stroke.reference.geometry, stroke, isBody(s));
    if (!next) return;
    if (stroke.preview) {
      stroke.preview.dispose();
      items[stroke.part].mesh.geometry.dispose();
    }
    geometry(stroke.part, next);
    stroke.preview = fluid.wound(items[stroke.part], true);
  }
  function hitAt(e: Pick<PointerEvent, "clientX" | "clientY">, id?: number) {
    const rect = canvas.getBoundingClientRect();
    const ray = new Raycaster();
    camera.updateMatrixWorld();
    ray.setFromCamera(
      new Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        1 - ((e.clientY - rect.top) / rect.height) * 2,
      ),
      camera,
    );
    scene.updateMatrixWorld();
    if (outline?.visible && !ray.intersectObject(outline, false).length) return;
    const hits = ray.intersectObjects(
      stroke && id === stroke.part
        ? [
            stroke.reference,
            // A deep stroke stops when it leaves the exposed field.
            ...items
              .filter(
                (p) =>
                  isBody(s) &&
                  (stroke!.part >= 2 ? p.id !== stroke!.part : p.id < stroke!.part) &&
                  p.mesh.visible,
              )
              .map((p) => p.mesh),
          ]
        : items.filter((p) => p.mesh.visible && (id === undefined || p.id === id)).map((p) => p.mesh),
      false,
    );
    if (stacked)
      hits.sort((a, b) => Number(a.object.userData.partId >= 2) - Number(b.object.userData.partId >= 2));
    // Um clique atravessa as partes transparentes e escolhe o que está atrás delas.
    hits.sort((a, b) => Number(a.object.userData.glass !== undefined) - Number(b.object.userData.glass !== undefined));
    return hits.find((h) => {
      const { mesh, windows } = items[h.object.userData.partId];
      if (
        (mesh.material as MeshStandardMaterial).clippingPlanes?.some(
          (plane) => plane.distanceToPoint(h.point) < 0,
        )
      )
        return false;
      if (windows) {
        const pos = restPoint(items[h.object.userData.partId], h);
        for (let i = 0; i < windows.count.value; i++) {
          const { x, y, z, w } = windows.centers.value[i];
          if (pos.distanceToSquared(new Vector3(x, y, z)) < w * w) return false;
        }
      }
      return true;
    });
  }
  function up(e: PointerEvent) {
    const pointer = drag;
    if (!pointer || pointer.id !== e.pointerId) return;
    if (pointer.vascular) {
      rotate(e);
      drag = undefined;
      return;
    }
    if (aid === "thread") {
      rotate(e);
      sewing.release();
      drag = undefined;
      draw();
      return;
    }
    drag = undefined;
    if (aid === "suction") {
      nozzle.stop();
      draw();
      return;
    }
    if (grip) {
      clamp.move(e.clientX, e.clientY);
      clamp.release(keep);
      draw();
      return;
    }
    if (stroke) {
      trace(e);
      const id = stroke.part;
      advanceCut();
      const before = stroke.reference.geometry;
      if (stroke.preview) {
        if (isBody(s)) notice("Incisão · " + items[id].name);
        stroke.preview.dispose();
        stroke.preview = undefined;
        recoil = { id, age: 0 };
        history.push({ id, before, wound: fluid.wound(items[id]) });
        count();
      } else notice("Trace uma linha mais longa sobre uma única superfície.");
      cancelStroke();
      return;
    }
    if (pointer.moved || blade) return;
    const hit = hitAt(e);
    if (!hit) {
      pick(null);
      return;
    }
    const item = items[hit.object.userData.partId];
    if (radius && item.mesh.userData.bone) {
      notice(item.name + " · Oculte o osso para explorar abaixo.");
      return;
    }
    if (radius && item.windows) {
      if (history.length >= maxWindows) return;
      const pos = restPoint(item, hit);
      const w = item.windows;
      w.centers.value[w.count.value++].set(pos.x, pos.y, pos.z, radius / 100);
      history.push({ id: item.id });
      count();
      draw();
      return;
    }
    pick(item.id, hit.instanceId === undefined ? undefined : item.atoms?.[hit.instanceId], hit.point);
  }
  function wheel(e: WheelEvent) {
    if (!inside && !blade) return;
    e.preventDefault();
    if (drag || sewing.pending()) return;
    move(-Math.max(-2, Math.min(2, e.deltaY * 0.012)));
  }
  function keydown(e: KeyboardEvent) {
    if (
      !inside ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      (e.target as Element)?.matches("input,select,textarea")
    )
      return;
    const dir = e.key.toLowerCase();
    if (!["w", "a", "s", "d"].includes(dir)) return;
    e.preventDefault();
    move(dir === "w" ? 1 : dir === "s" ? -1 : 0, dir === "a" ? -1 : dir === "d" ? 1 : 0);
  }
  const events = new AbortController();
  const options = { signal: events.signal };
  controls.addEventListener("change", draw);
  canvas.addEventListener("pointerdown", down, options);
  canvas.addEventListener("pointermove", rotate, options);
  canvas.addEventListener("pointerup", up, options);
  canvas.addEventListener(
    "pointercancel",
    (e) => {
      if (drag?.id === e.pointerId) cancelStroke();
    },
    options,
  );
  window.addEventListener(
    "blur",
    () => {
      if (drag) cancelStroke();
    },
    options,
  );
  canvas.addEventListener(
    "lostpointercapture",
    (e) => {
      if (drag?.id === e.pointerId) cancelStroke();
    },
    options,
  );
  canvas.addEventListener("wheel", wheel, { ...options, passive: false });
  canvas.addEventListener("webglcontextlost", failed, options);
  window.addEventListener("keydown", keydown, options);
  return {
    update,
    through,
    toggleVessel,
    /** Pede um novo quadro, por exemplo depois de um botão mudar o estado de um modelo animado. */
    wake: () => draw(),

    breathing(rate: number) {
      breathing = rate;
    },
    region,
    focusWound,
    undoStitch,
    seek,
    undo,
    enter,
    exit,
    move,
    focus,
    dispose() {
      events.abort();
      window.clearTimeout(labelTimer);
      labels?.dispose();
      resizer.disconnect();
      controls.removeEventListener("change", draw);
      controls.dispose();
      cancelAnimationFrame(frame);
      if (stroke?.preview) {
        stroke.preview.dispose();
        stroke.reference.geometry.dispose();
      }
      outline?.material.dispose();
      blood?.dispose();
      sewing.dispose();
      nozzle.dispose();
      knife.dispose();
      clamp.dispose();

      history.forEach((h) => {
        h.vessel?.dispose();
        h.before?.dispose();
        h.wound?.dispose();
      });
      for (const volume of volumes.values()) volume?.dispose();
      disposeModel(model);
      renderer.dispose();
    },
  };
}
