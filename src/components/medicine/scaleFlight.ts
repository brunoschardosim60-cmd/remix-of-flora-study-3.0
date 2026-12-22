import * as T from "three";
import { showCardiacPart, type CardiacFilter } from "./cardiacVessels";
import { coronaryScene } from "./coronaryScene";
import { coronaryDuration } from "./coronaryPath";
import { prepareMotion, pose as posePart, phaseAt } from "./labMotion";
import type { createAtlas } from "./atlasRenderer";
import { loadLab, singleRedCell, type LabGroup } from "./labModels";
import { advanceScale, lastScale, limitScale, scalePair } from "./scaleTimeline";
import { scaleComposite } from "./scaleComposite";
import { inspection, type Detail, type NamedPin } from "./scaleInspection";
import { tissueField } from "./tissueField";
import { zoomOrgans, type OrganKey } from "./zoomPath";

type Atlas = ReturnType<typeof createAtlas>;
type Space = ReturnType<Atlas["takeCamera"]>;
type Report = (position: number, playing: boolean, waiting: boolean, zoom: number) => void;
const fallback: Record<OrganKey, [number, number, number]> = {
  heart: [.023, 1.28, .07], lungs: [0, 1.31, .04], brain: [0, 1.59, 0],
  liver: [-.055, 1.17, .06], kidneys: [.052, 1.12, -.034],
};
const smooth = T.MathUtils.smoothstep;

function releaseModel(model: LabGroup) {
  for (const { mesh } of model.items) {
    if (mesh instanceof T.InstancedMesh) mesh.dispose();
    mesh.geometry.dispose();
    for (const mat of [mesh.material].flat()) mat.dispose();
  }
}

function lighting() {
  const scene = new T.Scene();
  const key = new T.DirectionalLight("#ffead8", 2.35);
  key.position.set(-3, 4, 4);
  const rim = new T.DirectionalLight("#abeaff", 2.6);
  rim.position.set(3, 1, -2);
  const bounce = new T.DirectionalLight("#ffc2ae", .78);
  bounce.position.set(-2, -2, .5);
  scene.add(key, rim, bounce, new T.HemisphereLight("#f7f4ff", "#b290a2", 1.24));
  return scene;
}

// O ponto de aproximação acompanha a rotação da peça. Nas células nucleadas
// ele coincide com o centro do núcleo, não com o centro da caixa do modelo.
function stage(model: LabGroup, level: number, key: OrganKey) {
  const scene = lighting(), pivot = new T.Group();
  const center = model.bounds.getCenter(new T.Vector3());
  const extent = Math.max(...model.bounds.getSize(new T.Vector3()).toArray());
  const nucleus = model.items.find(p => /^(núcleo|envoltório nuclear)/i.test(p.name));
  const bundle = level === 2 && (key === "heart" || key === "brain");
  const origin = bundle ? (nucleus?.center ?? center) : center;
  const content = new T.Group();
  content.add(model.root);
  content.position.copy(origin).negate();
  pivot.add(content);
  scene.add(pivot);
  const surrounding = bundle ? tissueField(model, key === "heart", origin) : undefined;
  if (surrounding) {
    content.add(surrounding.field);
    scene.fog = new T.Fog("#1a2730", 6, 8);
  }
  const anchor = new T.Vector3();
  if (level === 1 && key === "heart") {
    const ventricle = model.items.find(p => p.raw === "Left ventricle");
    if (ventricle) anchor.copy(ventricle.center).sub(origin);
  }
  if (level === 3 && nucleus) anchor.copy(nucleus.center).sub(origin);
  // O centro entre os dois pulmões é espaço vazio. A aproximação acompanha um lobo.
  if (level === 1 && key === "lungs") {
    const lobe = model.items.find(p => /lower.lobe|lobo inferior/i.test(p.name + " " + p.raw));
    if (lobe) anchor.copy(lobe.center).sub(origin);
    else anchor.set(.2 * extent, -.1 * extent, 0);
  }
  if (level === 2 && !bundle) {
    const target = model.items.find(p => /rede capilar|hepatócitos|túbulo (?:contorcido )?proximal/i.test(p.name));
    if (target) {
      // Em uma rede, o centro da caixa pode estar vazio. Procura um vértice real.
      const attr = target.mesh.geometry.getAttribute("position");
      const point = new T.Vector3();
      let best = Infinity;
      for (let i = 0; i < attr.count; i += 5) {
        point.fromBufferAttribute(attr, i);
        const distance = point.distanceToSquared(origin) - .4 * point.z;
        if (distance < best) { best = distance; anchor.copy(point).sub(origin); }
      }
    }
  }
  const camera = new T.PerspectiveCamera(24, 1, .02, 50);
  const offset = new T.Vector3();
  // Durante o voo a hemoglobina tem milhares de esferas pequenas. Um único
  // nível de detalhe compartilhado reduz o custo só enquanto elas se movem.
  const atoms = model.items.filter(item => item.mesh instanceof T.InstancedMesh && item.atoms)
    .map(({ mesh }) => ({ mesh, original: mesh.geometry }));
  const simple = atoms.length ? new T.SphereGeometry(1, 9, 7) : undefined;
  function pose(position: number, aspect: number, yaw: number, pitch: number, moving: boolean) {
    for (const { mesh, original } of atoms) mesh.geometry = moving && simple ? simple : original;
    const inProgress = smooth(position, level - 1, level);
    const cell = bundle ? smooth(position, 2, 3) : 0;
    const out = smooth(position, bundle ? 3 : level, (bundle ? 3 : level) + 1);
    const magnification = (bundle ? .69 * Math.pow(key === "heart" ? 3.0 : 2.3, cell) : 1)
      * Math.pow(.24, 1 - inProgress) * Math.pow(4.2, out);
    const size = 1.88 / extent * magnification;
    pivot.scale.setScalar(size);
    pivot.rotation.set(pitch, yaw, 0, "YXZ");
    offset.copy(anchor).applyQuaternion(pivot.quaternion).multiplyScalar(-size * out);
    pivot.position.copy(offset);
    camera.zoom = 1;
    camera.aspect = aspect;
    camera.position.z = 5.95 / Math.min(1, aspect);
    if (surrounding && scene.fog instanceof T.Fog) {
      surrounding.field.position.z = -.62 * cell;
      scene.fog.near = camera.position.z + .08;
      scene.fog.far = camera.position.z + 1.65 + .9 * cell;
    }
    camera.updateProjectionMatrix();
    return { scene, camera };
  }
  return { model, pose, camera, scene, pivot, content, dispose() {
    for (const { mesh, original } of atoms) mesh.geometry = original;
    simple?.dispose();
    surrounding?.dispose();
    releaseModel(model);
  } };
}

export function createFlight(atlas: Atlas, key: OrganKey, report: Report, leave: () => void, error: () => void,
  onDetail: (detail?: Detail) => void, onPins: (pins: NamedPin[]) => void) {
  const organ = zoomOrgans[key];
  const space = atlas.takeCamera(organ.landmark, new T.Vector3(...fallback[key]));
  const layers = new Map<number, ReturnType<typeof stage>>();
  const mixer = scaleComposite(space.renderer, space.software);
  const abort = new AbortController();
  const bodyCamera = space.camera.clone();
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let position = 0, goal = 0, loaded = 0, playing = false, exiting = false;
  let yaw = 0, pitch = 0, last = 0, frame = 0, hold = 0;
  function draw() {
    if (abort.signal.aborted) return;
    if (!frame) frame = requestAnimationFrame(render);
    prepareAhead();
  }
  const lens = inspection(space.renderer, reduced, draw, onDetail, onPins);
  let filter: CardiacFilter = "all";
  let pulse = false, phase = 0;
  let circuit: ReturnType<typeof coronaryScene> | undefined;
  let travel=0, target=0, running=false, speed=1, inside=0, innerGoal=0;
  let spin=0, tilt=0, zoom=1, aim=1;
  let territory=0, pendingLane:number|undefined;
  let onTravel: ((t:number,active:boolean)=>void) | undefined;
  function finishCircuit() {
    if (!circuit) return;
    circuit.dispose();
    pendingLane=undefined;
    circuit=undefined;
    onTravel=undefined;
    last=0;
    draw();
  }
  function startCircuit(id:number, run:boolean, reportTravel:(t:number,active:boolean)=>void) {
    const stage=layers.get(1);
    if (!stage?.model.cardiacFrame || position!==1) return;
    finishCircuit();
    stop(); applyFilter("all"); lens.hidePins(); lens.clear();
    stage.pose(1,space.camera.aspect,yaw,pitch,false);
    territory=id;
    circuit=coronaryScene(stage,id);
    onTravel=reportTravel;
    travel=target=inside=innerGoal=spin=tilt=0;
    zoom=aim=speed=1;
    running=run;
    onTravel(0,running); last=0; draw();
  }
  function selectLane() {
    if (pendingLane===undefined || !circuit) return;
    const stage=layers.get(1)!;
    circuit.dispose();
    stage.pose(1,space.camera.aspect,yaw,pitch,false);
    circuit=coronaryScene(stage,territory,pendingLane);
    pendingLane=undefined;
  }
  function fly(dt:number) {
    const stage=layers.get(1)!;
    const delta=Math.min(dt,.12);
    if (running) {
      travel=target=Math.min(1,travel+delta*speed/coronaryDuration);
      if (travel===1) running=false;
    } else if (target!==travel) {
      const diff=target-travel;
      travel=Math.abs(diff)<.0001 ? target : travel+Math.sign(diff)*Math.min(.26*delta,Math.abs(diff)*(1-Math.exp(-10*delta)));
    }
    if (pendingLane!==undefined && travel===target) {
      selectLane();
      running=true;
    }
    const ease=(a:number,b:number)=>Math.abs(a-b)<.001 ? b : T.MathUtils.lerp(a,b,1-Math.exp(-6*delta));
    inside=ease(inside,innerGoal);
    zoom=ease(zoom,aim);
    const moving=running||target!==travel||inside!==innerGoal||zoom!==aim;
    circuit!.draw(travel,space.camera.aspect,travel*coronaryDuration,spin,tilt,zoom,inside);
    mixer.render(stage,undefined,0,moving);
    onTravel?.(travel,running);
    if (moving) draw();
    else last=0;
  }
  function applyFilter(next: CardiacFilter) {
    const model = layers.get(1)?.model;
    if (!model?.cardiacFrame || filter === next) return;
    filter = next;
    lens.clear();
    lens.hidePins();
    for (const part of model.items) part.mesh.visible = showCardiacPart(part.raw, next);
  }
  function body(t: number) {
    const { camera, focus } = space;
    bodyCamera.copy(camera);
    const forward = camera.getWorldDirection(new T.Vector3());
    const distance = Math.max(.08, focus.clone().sub(camera.position).dot(forward));
    const close = Math.min(distance, .30 / Math.min(1, camera.aspect));
    const span = distance * Math.pow(close / distance, t);
    bodyCamera.position.copy(camera.position).lerp(focus.clone().addScaledVector(forward, -distance), t)
      .addScaledVector(forward, distance - span);
    if (bodyCamera.view?.enabled) {
      bodyCamera.view.offsetX *= 1 - t;
      bodyCamera.view.offsetY *= 1 - t;
    }
    bodyCamera.updateProjectionMatrix();
    return { scene: space.scene, camera: bodyCamera };
  }
  function paint(dt: number) {
    const { from, to, blend } = scalePair(position);
    const current = layers.get(Math.round(position));
    const view = (i: number) => i === 0 ? body(blend) : layers.get(i)!.pose(position, space.camera.aspect, yaw, pitch, position !== Math.min(goal, loaded));
    const single = blend < .002 || blend > .992 || layers.get(from) === layers.get(to);
    const outer = view(single && blend > .5 ? to : from);
    const inner = single ? undefined : view(to);
    const lensMoving = lens.update(current, dt);
    const moving = lensMoving || position !== Math.min(goal, loaded);
    if (position === 0) space.renderer.render(outer.scene, outer.camera);
    else mixer.render(outer, inner, blend, moving);
    if (!lensMoving && position === Math.min(goal, loaded) && !playing) lens.refresh(current);
    else lens.hidePins();
    return lensMoving;
  }
  function render(now: number) {
    frame = 0;
    const dt = last ? (now - last) / 1000 : .016;
    last = now;
    if (circuit) { fly(dt); return; }
    position = reduced && !playing ? Math.min(loaded, goal) : advanceScale(position, goal, loaded, dt, playing);
    if (filter !== "all" && position !== 1) applyFilter("all");
    const heart = layers.get(1)?.model;
    const beating = pulse && position === 1 && !!heart?.cardiacFrame;
    if (beating) {
      phase = (phase + Math.min(.12, dt) * 72 / 60) % 1;
      const state = phaseAt(phase);
      for (const part of heart.items) posePart(part, "heart", state, 0);
    }
    const lensMoving = paint(dt);
    if (position === 0 && exiting) { leave(); return; }
    if (playing && position === goal) {
      if (goal === lastScale) playing = false;
      else if (!hold) hold = window.setTimeout(() => { hold = 0; goal++; draw(); }, 1250);
    }
    report(position, playing, goal > loaded && position === loaded, lens.zoom);
    if (beating || lensMoving || position !== Math.min(loaded, goal)) draw();
    else last = 0;
  }
  const observer = new ResizeObserver(draw);
  observer.observe(space.renderer.domElement);
  const specimens = [organ.lab, organ.tissue.lab ?? organ.cell.lab, organ.cell.lab, organ.molecule.lab];
  let preparing = false, failed = false;
  function prepareAhead() {
    if (failed || preparing || loaded >= Math.min(lastScale, Math.ceil(goal)+1)) return;
    preparing = true;
    void prepare().catch(cause => {
      if (abort.signal.aborted) return;
      failed = true;
      console.warn("Escala indisponível", cause);
      stop(); draw(); error();
    }).finally(() => { preparing = false; });
  }
  async function prepare() {
    // Mantém uma escala à frente. Evita montar células e moléculas ao abrir
    // somente o órgão, e não faz o relógio correr enquanto faltam recursos.
    while (loaded < Math.min(lastScale, Math.ceil(goal)+1)) {
      const index = loaded;
      const level = index + 1;
      if (level === 3 && specimens[index] === specimens[index - 1]) layers.set(level, layers.get(2)!);
      else {
        const model = level === 3 && key === "lungs" ? singleRedCell()
          : await loadLab(specimens[index], space.translate, abort.signal);
        if (abort.signal.aborted) { releaseModel(model); return; }
        if (model.cardiacFrame) prepareMotion(model, "heart");
        layers.set(level, stage(model, level, key));
      }
      loaded = level;
      if (goal > level - 1) draw();
      // Dá ao navegador a chance de exibir a peça antes de preparar a próxima.
      await new Promise<void>(resolve => window.setTimeout(resolve, 30));
      if (abort.signal.aborted) return;
    }
  }
  function stop() {
    clearTimeout(hold); hold = 0;
    playing = false; exiting = false; goal = position;
  }
  function seek(value: number, leaveAtOrigin = true) {
    finishCircuit();
    stop();
    lens.clear();
    goal = limitScale(value);
    exiting = leaveAtOrigin && goal === 0;
    draw();
  }
  return {
    seek,
    startCircuit,
    finishCircuit,
    travel(value:number, drag=false) {
      selectLane();
      running=false; target=T.MathUtils.clamp(value,0,1);
      if (drag || reduced) travel=target;
      draw();
    },
    resume() {
      selectLane();
      if (travel===1) travel=0;
      target=travel; running=!running; last=0; draw();
    },
    speed(value:number) { speed=value; },
    chooseCapillary(value:number) {
      pendingLane=value;
      if (travel<.27 || reduced) selectLane();
      else { running=false; target=.26; }
      draw();
    },
    lumen(on:boolean) {
      innerGoal=on ? 1 : 0; spin=tilt=0; aim=1;
      if (on && !running && (travel<.07 || travel>.92)) {
        target=travel<.07 ? .13 : .885;
        if (reduced) travel=target;
      }
      draw();
    },
    centerVessel() { spin=tilt=0; aim=1; draw(); },
    inCircuit() { return !!circuit; },
    shift(delta: number) {
      if (circuit) { aim=T.MathUtils.clamp(aim*Math.exp(delta),.42,3); draw(); return; }
      seek((playing ? position : goal) + delta, false);
    },
    turn(dx: number, dy: number) {
      if (circuit) { spin+=dx*.008; tilt=T.MathUtils.clamp(tilt+dy*.008,-1.5,1.5); draw(); return; }
      if (position === 0) return;
      yaw += dx * .009; pitch = T.MathUtils.clamp(pitch + dy * .009, -1.48, 1.48); draw();
    },
    play() {
      const wasPlaying = playing;
      stop();
      if (!wasPlaying) {
        lens.clear();
        playing = true;
        goal = position === lastScale ? 0 : Math.floor(position) + 1;
      }
      draw();
    },
    pause() { stop(); draw(); },
    names: lens.toggle,
    pulse(on: boolean) { pulse = on; draw(); },
    vessels(next: CardiacFilter) {
      if (position !== 1) return;
      stop(); applyFilter(next); draw();
    },
    magnify(factor: number) { stop(); lens.magnify(factor); },
    reset() {
      stop(); lens.clear();
      yaw = pitch = 0;
      draw();
    },
    pick(x: number, y: number, id?: number) {
      const current = layers.get(Math.round(position));
      if (!current) return;
      stop();
      lens.pick(current, x, y, id);
    },
    clearSelection() { lens.clear(); draw(); },
    dispose() {
      abort.abort(); stop(); lens.dispose();
      finishCircuit();
      cancelAnimationFrame(frame); observer.disconnect();
      for (const layer of new Set(layers.values())) layer.dispose();
      mixer.dispose(); space.release();
    },
  };
}
