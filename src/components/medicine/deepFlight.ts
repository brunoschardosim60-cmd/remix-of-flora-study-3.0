import * as T from "three";
import type { Part } from "./atlasLayers";
import type { createAtlas } from "./atlasRenderer";
import { branchFor } from "./deepBranches";
import { deepComposite, type Glow, type Porthole, type View } from "./deepComposite";
import { fromBody, graft, toBody, turned as turnedTo, type Graft } from "./deepGraft";
import { mix, smooth, type Mark } from "./deepKit";
import { deepLabels, type Area, type Spot } from "./deepLabels";
import { aimIn, routeWith, tallAt, trailOf, type Turn } from "./deepPath";
import { routeFor, type DeepRoute, type DeepStep } from "./deepRoutes";
import { deepWords } from "./deepWords";
import { bodyHeight, haltsOf, last, nearAt, plainFirst, rule, trunkAt } from "./deepStops";
import { distanceFor, fov, lookAt, nest, seam, stage, usual, type Pose, type Stage } from "./deepStage";
import { bulk, named, namesNear, placeOf, pointed, solids, type Hit, type Piece } from "./deepTarget";

type Atlas = ReturnType<typeof createAtlas>;
type Space = ReturnType<Atlas["takeCamera"]>;
/** `route`: o caminho com as estruturas em que se entrou; `plain`: o da peça, sem desvio nenhum. */
type Hold = NonNullable<ReturnType<Atlas["probe"]>> & { route: DeepRoute; plain: DeepRoute };
/** `shown`: de 0 a 1, para a cena que fica pronta tarde surgir aos poucos. `time` e `pace`: o relógio dela, que para quando se entra numa peça que anda. */
type Slot = { step: DeepStep; stage?: Stage; ready: boolean; failed: boolean; used: number; shown: number; time: number; pace: number };
/** Uma estrutura da cena `scene`. `local`: o ponto no espaço da própria peça, que pode estar andando. `door`: dá para entrar nela daqui. */
type Find = Hit & { scene: number; local?: T.Vector3; door?: boolean };
type Way = Turn & Find & { x: number; y: number };

export type DeepReport = {
  /** 0 = corpo; 1 a 6 = tecido, célula, estrutura, molécula, átomos e átomo. */
  level: number;
  part?: Part; route?: DeepRoute; step?: DeepStep;
  waiting: boolean; failed: boolean; playing: boolean;
  /** O cursor está fora do corpo: não há onde entrar. */
  empty: boolean;
  /** Já está no fim (átomo) ou no começo (corpo inteiro). */
  end: boolean; start: boolean;
  /** Quão perto o zoom está: 0 longe, 1 chegando numa peça, 2 na porta dela ou já dentro. */
  close: 0 | 1 | 2;
  /** Onde se está, do corpo até aqui, e onde se entra ao aproximar mais. `going`: já a caminho. */
  trail: string[]; ahead?: { name: string; going: boolean };
};

const clamp = T.MathUtils.clamp;
/** Pinça em que o corpo acompanha os dedos, sem adiantar. */
const oneToOne = 1 / Math.log(40);
const rest = () => new Promise<void>((done) => setTimeout(done, 24));

/**
 * O zoom contínuo: da peça do corpo sob o cursor até o átomo, sem trocar de tela.
 * Fica ligado o tempo todo. `calm`: só de prontidão, com a tela do atlas por cima; ele cuida da roda e da pinça, e o toque é do atlas.
 */
export function deepFlight(atlas: Atlas, canvas: HTMLCanvasElement, host: HTMLElement, on: {
  change(report: DeepReport): void;
  frame(p: number, height: number): void;
  /** Estrutura escolhida para explicar; `door`: dá para entrar nela. */
  name(name?: string, door?: boolean): void;
  /** Altura da tela, em metros, depois de aproximar ou afastar com a mão. */
  zoom?(height: number): void;
}, calm = false) {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const slots = new Map<DeepStep, Slot>(), routes = new Map<string, DeepRoute>();
  const labels = deepLabels(host, (name) => { if (name === chosen && leads(name, front?.scene ?? 0)) into(name); else choose(name); }, (name) => deepWords[name]?.[2]);
  const tip = document.createElement("div"), ring = document.createElement("i");
  tip.className = "dz-tip";
  ring.className = "dz-ring";
  tip.hidden = ring.hidden = true;
  host.append(ring, tip);
  let space: Space | undefined, inside = false, mixer: ReturnType<typeof deepComposite> | undefined;
  let hold: Hold | undefined, p = 0, goal = 0, speed = 0, raf = 0, before = 0, beat = 0, over = false, building = false;
  let gliding: { goal: number } | undefined, empty = false, chosen: string | undefined, names = true;
  /** Salto direto entre duas escalas distantes, sem montar as do meio. */
  let leap: { from: number; to: number; k: number } | undefined, want: number | undefined;
  let tour: { at: number; wait: number } | undefined;
  const spin = { yaw: 0, pitch: 0 };
  let area: Area = { left: 8, top: 8, right: 9e3, bottom: 9e3 }, covers: { x: number; y: number; w: number; h: number }[] = [];
  const open = new Map<string, number>();
  let asked = 0, seenLevel = -1, close: 0 | 1 | 2 = 0, after: (() => void) | undefined;
  /** Medidas de cada cena, tiradas quando ela fica pronta: até onde preenche a tela (em marcas) e a face da frente (em metros). */
  const sizes = new WeakMap<DeepStep, { reach: number; front: number }>();
  const none = new T.Vector3(), bodyCam = new T.PerspectiveCamera();
  /** Como o tecido se encaixa na superfície da peça, e o que faltava girar ao entrar nela. */
  let bond: Graft | undefined, skew: { q: T.Quaternion; aim: T.Vector3; k: number } | undefined, veiled = false, restful = 0;

  /** Estruturas em que se entrou, no máximo uma por cena. */
  const turns = new Map<number, Way>();
  /** Cena em destaque no último quadro: como foi vista, quanto já tomou a tela e quanto a próxima já cresceu dentro dela (em alturas de tela). */
  let front: { scene: number; view: View; sure: number; grown: number } | undefined;
  /** O cursor, a etiqueta embaixo dele (ou com o foco do teclado) e a estrutura para onde ele aponta; a escolhida para explicar. */
  let mouse: { x: number; y: number; fresh: boolean } | undefined, tagged: string | undefined, spotted: (Find & { since: number }) | undefined, picked: Find | undefined;
  /** A troca de rumo, que espera a próxima cena sumir, e a que ainda precisa que se recue até `at`. */
  let swap: { to: Find; x: number; y: number; k: number; on: boolean } | undefined, later: { to: Find; at: number } | undefined;
  let gesture = { last: -1e9, scene: 0, done: false }, looking = false, looked = -9, tapped = { name: "", at: 0 }, lit = { key: "", power: 0 };

  atlas.deep(true, calm);
  const first = () => hold?.route.marks[0] ?? plainFirst;
  /** Cena que ocupa a tela numa posição da régua: 0 é o corpo. */
  const sceneAt = (at: number) => (at <= 0 ? 0 : Math.min(last, Math.floor(at) + 1)), halts = () => haltsOf(hold?.route.steps);
  const floor = () => rule(atlas.whole(), first()), bodyStop = () => Math.max(floor(), trunkAt(first())), near = () => nearAt(first());
  p = goal = clamp(rule(atlas.height(), plainFirst), floor(), 0);

  // ---- Cenas: montar uma de cada vez, guardar poucas ----
  const slot = (n: number) => { const s = hold?.route.steps[n - 1]; return s && slots.get(s); };
  const ready = (n: number) => n === 0 || !!slot(n)?.ready;
  function enter() {
    if (inside) return;
    space = atlas.takeCamera(/^$/, new T.Vector3());
    inside = true;
    mixer ??= deepComposite(space.renderer, space.software);
  }
  function leave() {
    if (!inside) return;
    inside = false;
    space?.release();
  }
  async function build(n: number, route = hold?.route) {
    const s = route?.steps[n - 1];
    if (!route || !s || building || over) return;
    const old = slots.get(s);
    if (old?.ready || old?.failed) return;
    building = true;
    const made: Slot = { step: s, ready: false, failed: false, used: performance.now(), shown: 0, time: 0, pace: 1 };
    slots.set(s, made);
    try {
      // A tela mostra o aviso antes do trabalho pesado.
      await rest();
      const kit = await s.build();
      if (over) { kit.dispose(); return; }
      // Órgão oco: o lado de fora fica virado para quem chega e o de dentro, para o fim da viagem.
      if (route.inside) kit.root.rotation.y = Math.PI;
      made.stage = stage(kit);
      const was = inside;
      if (!was) { space = atlas.takeCamera(/^$/, new T.Vector3()); mixer ??= deepComposite(space.renderer, space.software); space.release(); }
      for (const lid of kit.lids) lid(0);
      for (const tick of kit.ticks) tick(0, 0);
      // Vista da entrada, com o dobro da altura da marca: aquece a placa de vídeo e mede a cena.
      const [yaw, pitch] = lookAt(route.track, Math.max(0, n - 1.1)), height = route.marks[n - 1] * 2.2, far = distanceFor(height, fov);
      const view = made.stage.view({ q: turnedTo(yaw, pitch, 0), aim: n === 1 ? made.stage.middle : none, far, height, fov, aspect: 1, view: null });
      await mixer!.warm(view);
      const { reach, front } = await mixer!.measure(view);
      sizes.set(s, { reach: reach < 0.14 ? usual : clamp(reach * 2.2, 0.42, 0.78), front: front * far });
      if (over) return;
      made.ready = true;
    } catch (error) {
      console.warn("Cena do zoom não montou", s.title, error);
      made.failed = true;
      made.stage?.dispose();
      made.stage = undefined;
    } finally {
      building = false;
      if (over) made.stage?.dispose();
      else prune();
    }
  }
  /** Fica com a cena atual e as vizinhas; as outras saem da memória. */
  function prune() {
    const now = Math.max(1, Math.ceil(p)), keep = new Set([now - 1, now, now + 1, now + 2, sceneAt(want ?? p)].map((n) => hold?.route.steps[n - 1]));
    keep.add(wish()?.steps[front!.scene]);
    const spare = [...slots.values()].filter((s) => s.ready && !keep.has(s.step)).sort((a, b) => a.used - b.used);
    while (spare.length > (space?.software ? 0 : 1)) {
      const s = spare.shift()!;
      s.stage?.dispose();
      slots.delete(s.step);
    }
  }
  /** Até onde dá para ir com as cenas já montadas. */
  function ceiling() {
    if (!hold) return rule(0.09, plainFirst);
    for (let n = Math.max(0, Math.floor(p + seam + 0.0101)); n < last; n++) if (!ready(n + 1)) return n ? n - seam - 0.01 : 0;
    return last;
  }
  function bottom() {
    for (let n = Math.min(last - 1, Math.floor(p - seam + 0.001)); n > 0; n--) if (!ready(n)) return n + seam + 0.01;
    return floor();
  }
  /** Qual cena montar agora: primeiro a que falta para seguir, depois a próxima, quando a câmera descansa. */
  function plan() {
    if (building || !hold) return;
    if (leap) return;
    if (want !== undefined && !ready(sceneAt(want))) { void build(sceneAt(want)); return; }
    const now = p <= 0 ? 0 : Math.min(last, Math.floor(p) + 1);
    if (goal > ceiling() + 0.01) { const n = Math.max(0, Math.floor(p + seam + 0.0101)); for (let i = n; i < last; i++) if (!ready(i + 1)) { void build(i + 1); return; } }
    if (goal < bottom() - 0.01) { for (let n = Math.min(last - 1, Math.floor(p - seam + 0.001)); n > 0; n--) if (!ready(n)) { void build(n); return; } }
    const steady = Math.abs(speed) < 0.04;
    if (p <= 0 ? p > near() - 0.12 && steady : steady) {
      if (now < last && !ready(now + 1)) void build(now + 1);
      else {
        // A da estrutura apontada ou escolhida também: assim a entrada nela não dá tranco.
        const way = wish(), n = front?.scene ?? 0;
        if (way && !slots.has(way.steps[n])) void build(n + 1, way);
        // Parado numa escala: a seguinte à próxima também fica pronta, e o zoom não precisa esperar no caminho.
        else if (restful > 0.9 && !space?.software && now + 2 <= last && !ready(now + 2)) void build(now + 2);
      }
    }
  }

  // ---- A peça do corpo onde o zoom entra ----
  let aimed: { x: number; y: number; pose: number[]; paint: number } | undefined;
  const turned = () => {
    const now = atlas.pose(), was = aimed?.pose;
    return !was || now.some((v, i) => Math.abs(v - was[i]) > 2e-4 + 0.004 * bodyHeight(p, first()));
  };
  function grab(hit: NonNullable<ReturnType<Atlas["probe"]>>) {
    const made = routeFor(hit.part, hit.along.radius);
    if (!made) return false;
    const route = routes.get(made.key) ?? made;
    routes.set(made.key, route);
    if (hold?.part.id !== hit.part.id) choose();
    hold = { ...hit, route, plain: route };
    turns.clear();
    bond = undefined;
    empty = false;
    const now = Math.min(-0.002, rule(atlas.height(hit.point), route.marks[0]));
    goal = clamp(now + (goal - p), floor(), last);
    p = now;
    return true;
  }
  function mark(x: number, y: number) { aimed = { x, y, pose: atlas.pose(), paint: atlas.paints() }; }
  /** A peça sob o cursor. Se ele errou por pouco (vaso fino, dedo grosso), vale a mais próxima em volta. */
  function under(x: number, y: number) {
    const box = canvas.getBoundingClientRect();
    const at = (u: number, v: number) => atlas.probe(((u - box.left) / box.width) * 2 - 1, 1 - ((v - box.top) / box.height) * 2);
    let hit = at(x, y);
    for (let i = 0; i < 24 && !hit; i++) {
      const r = [14, 30, 52][Math.floor(i / 8)], a = (i % 8) * (Math.PI / 4);
      hit = at(x + r * Math.cos(a), y + r * Math.sin(a));
    }
    return hit;
  }
  /** A peça no meio da tela, para quem aproxima sem apontar para nada. */
  function middle() {
    const b = canvas.getBoundingClientRect(), v = atlas.view();
    for (const [x, y] of [[0, 0], [0.05, 0.1], [-0.05, 0.1], [0.08, -0.08], [-0.08, -0.08], [0, 0.25]]) {
      const hit = atlas.probe(x - (2 * v.x) / b.width, y + (2 * v.y) / b.height);
      if (hit) return hit;
    }
    return null;
  }
  /** Antes de aproximar: acha a peça sob o cursor (de novo, se o cursor ou o boneco mudou de lugar). */
  function aim(x: number, y: number) {
    if (hold && aimed && aimed.paint === atlas.paints() && Math.hypot(x - aimed.x, y - aimed.y) < 40 && !turned()) return;
    const hit = under(x, y) ?? (atlas.height() < atlas.whole() * 0.6 ? middle() : null);
    if (hit && grab(hit)) { mark(x, y); return; }
    empty = true;
    hold = undefined;
    aimed = undefined;
    const now = clamp(rule(atlas.height(), plainFirst), floor(), -0.01);
    goal = now + (goal - p);
    p = now;
  }
  function resync() {
    if (!turned()) return;
    const now = Math.min(-0.002, rule(atlas.height(hold?.point), first()));
    goal += now - p;
    p = now;
    if (aimed) aimed.pose = atlas.pose();
  }
  /** De onde se olhava antes de ficar de frente para a peça: na volta, o corpo retorna a esse ângulo. */
  let faced: { side: T.Vector3; at: number } | undefined, posed = atlas.pose();
  /** Move a câmera do corpo para a altura da posição `next`. */
  function moveBody(next: number) {
    // Girou o boneco com a mão no caminho: vale o ângulo que a pessoa escolheu.
    if (faced && atlas.pose().some((v, i) => Math.abs(v - posed[i]) > 2e-4 + 0.004 * bodyHeight(p, first()))) faced = undefined;
    walk(next);
    posed = atlas.pose();
  }
  function walk(next: number) {
    const height = next > 0 ? tall(next) : bodyHeight(next, first()), dp = next - p;
    if (!hold) { atlas.near(undefined, height, 1, undefined, dp < 0 ? clamp(-dp / Math.max(1e-3, p - floor()), 0, 1) : 0); return; }
    // Ao chegar, a peça vai para o meio da tela e a superfície fica de frente.
    const left = Math.max(1e-3, -0.03 - p), k = dp > 0 ? clamp(dp / left, 0, 1) : 0;
    const turn = p > (calm ? Math.max(near() - 0.25, -0.42) : near() - 0.25) ? k : 0, undo = dp < 0 && faced ? clamp(-dp / Math.max(0.22, p - faced.at), 0, 1) : 0, home = dp < 0 && next < -0.9 ? clamp(-dp / Math.max(1e-3, p - floor()), 0, 1) : 0;
    if (turn > 0 && !faced) { const [x, y, z, a, b, c] = atlas.pose(); faced = { side: new T.Vector3(x - a, y - b, z - c).normalize(), at: p }; }
    atlas.near(hold.point, height, 1 - k, undo ? { normal: faced!.side, turn: undo } : { normal: hold.normal, turn }, home);
    if (aimed) aimed.pose = atlas.pose();
  }

  // ---- O rumo: em que estrutura se entra ----
  const tall = (at: number) => tallAt(hold!.route.marks, turns, at);
  const leads = (name: string | undefined, n: number) => !!name && n > 0 && n < last && !!hold && !!branchFor(name, n, hold.plain.kind);
  /** O caminho que se teria entrando em `name`, uma estrutura da cena `n`. */
  const routeTo = (name: string, n: number) => routeWith(hold!.plain, [...[...turns.values()].filter((t) => t.scene < n), { scene: n, name }], routes);
  /** A cena da estrutura é menor do que o que se vê agora: dá para entrar nela sem recuar. */
  const fits = (name: string, n: number, at = p) => tall(at) > 1.4 * routeTo(name, n).marks[n];
  /** Dá para escolher o rumo: a cena da frente tomou a tela e a próxima ainda é pequena. */
  const free = () => !!front && front.scene > 0 && front.scene < last && front.sure > 0.5 && front.grown < 0.3 && p < front.scene - seam - 0.02 && (front.scene > 1 || p > 0.24) && !leap;
  const localTo = (hit: Hit) => (hit.mesh ? hit.point.clone().applyMatrix4(placeOf(hit as Piece).invert()) : undefined);
  /** A caminho da estrutura. De volta ao ponto em que ela foi escolhida, escolhe-se de novo. */
  const underway = (t: Way) => p > t.from + 0.06;
  /** Para onde leva aproximar mais: o que está sob o cursor, a estrutura em que já se está entrando ou a escolhida. Nada: o caminho de sempre. */
  function heading(): Find | undefined {
    if (swap) return swap.to;
    const n = front?.scene ?? 0, t = turns.get(n);
    if (spotted?.scene === n && spotted.door && free() && !(t && mouse && underway(t) && Math.hypot(mouse.x - t.x, mouse.y - t.y) < 14)) return spotted;
    return picked?.scene === n && picked.name !== t?.name && leads(picked.name, n) ? picked : t;
  }
  function wish() {
    const n = front?.scene ?? 0, to = picked ?? (spotted && beat - spotted.since > 0.9 ? spotted : undefined);
    return hold && to?.scene === n && turns.get(n)?.name !== to.name && leads(to.name, n) && !space?.software ? routeTo(to.name, n) : undefined;
  }
  /** O que está sob um ponto da tela, na cena da frente. `r`: meia largura da área olhada, em pixels. */
  async function sight(x: number, y: number, r: number): Promise<Find | undefined> {
    const f = front, s = f && slot(f.scene);
    if (!f || !s?.stage || !mixer) return undefined;
    const { kit } = s.stage, w = canvas.clientWidth, h = canvas.clientHeight, b = canvas.getBoundingClientRect(), list = solids(kit), n = 2 * Math.max(5, Math.round(r / 4));
    const look = await mixer.look(f.view, list, { x: (x - b.left - r) / w, y: (y - b.top - r) / h, w: (2 * r) / w, h: (2 * r) / h }, w, h, n, n);
    if (!look || over || !hold || front?.scene !== f.scene || slot(f.scene) !== s) return undefined;
    const door = (name: string) => leads(name, f.scene) && fits(name, f.scene), hit = pointed(look, list, r, f.view.height / kit.unit, (name) => !!deepWords[name], door);
    return hit && { ...hit, scene: f.scene, local: localTo(hit), door: door(hit.name) };
  }
  /** Uma estrutura da cena da frente pelo nome: a peça e o ponto para onde a etiqueta aponta. */
  function find(name: string): Find | undefined {
    const n = front?.scene ?? 0, kit = slot(n)?.stage?.kit;
    if (!front || !kit) return undefined;
    let at: T.Vector3 | undefined;
    for (const m of kit.marks) if (m.name === name && !at) at = spotOf(m, kit.root, front.view)?.clone();
    const hit = named(kit, name, at);
    return hit && { ...hit, scene: n, local: localTo(hit) };
  }
  /** Mouse sobre a cena: de tempos em tempos, descobre o que está embaixo dele. */
  function watch() {
    if (tagged && free()) {
      const n = front!.scene, hit = spotted?.name === tagged ? undefined : find(tagged);
      if (hit) spotted = { ...hit, door: leads(hit.name, n) && fits(hit.name, n), since: beat };
      tip.hidden = true;
      return;
    }
    if (!mouse || !free() || fingers.size) { spotted = undefined; if (p > 0) tip.hidden = true; return; }
    if (looking || beat - looked < (space?.software ? 0.6 : mouse.fresh || Math.abs(goal - p) > 0.002 ? 0.1 : 0.5)) return;
    looking = true;
    looked = beat;
    mouse.fresh = false;
    void sight(mouse.x, mouse.y, 16).then((hit) => {
      looking = false;
      spotted = mouse && hit && { ...hit, since: spotted?.name === hit.name && spotted.copy === hit.copy ? spotted.since : beat };
      const b = canvas.getBoundingClientRect();
      tip.hidden = !spotted || !mouse || p <= 0 || labels.shows(spotted.name);
      if (tip.hidden) return;
      tip.textContent = spotted!.name;
      tip.style.transform = `translate(${Math.min(mouse!.x - b.left + 16, b.width - 220)}px,${mouse!.y - b.top + 18}px)`;
    });
  }
  /** O zoom vai para o que está sob o cursor ou entre os dedos. Cada gesto escolhe uma vez, na cena em que começou: no meio dele o rumo não muda. */
  function steer(x: number, y: number, touch: boolean) {
    const f = front, mine = gesture;
    if (gesture.done || !f || f.scene !== gesture.scene || !free() || swap) return;
    gesture.done = true;
    const t = turns.get(f.scene);
    if (t && underway(t) && !(picked?.scene === f.scene && picked.name !== t.name)) {
      // Já a caminho de uma estrutura: continua nela, a não ser que se aponte de propósito para outra.
      const b = canvas.getBoundingClientRect(), near = touch ? b.height * 0.18 : 14, at = point.copy(t.spot).divideScalar(slot(f.scene)!.stage!.kit.unit).project(f.view.camera);
      if (Math.hypot(x - t.x, y - t.y) < near || (touch && Math.hypot((at.x / 2 + 0.5) * b.width - x + b.left, (0.5 - at.y / 2) * b.height - y + b.top) < near)) return;
    }
    const take = (hit?: Find) => {
      if (mine !== gesture || !free() || swap) return;
      if (hit?.door) { if (!t || t.name !== hit.name || t.mesh !== hit.mesh || t.copy !== hit.copy) veer(hit, x, y); }
      else if (picked?.scene === f.scene && picked.name !== t?.name && leads(picked.name, f.scene) && fits(picked.name, f.scene)) veer(picked, x, y);
    };
    if (!touch && spotted?.scene === f.scene && (tagged || beat - looked < 0.25)) take(spotted); else void sight(x, y, touch ? 30 : 16).then(take);
  }
  /** Muda o rumo. Se a próxima cena já aparece, ela some antes: nada é trocado na frente de quem olha. `on`: e segue até lá. */
  function veer(to: Find, x = -99, y = -99, on = false) { swap = { to, x, y, on, k: front && front.grown > 0.001 ? 0 : 1 }; later = undefined; }
  function settle({ to, x, y, on }: NonNullable<typeof swap>) {
    const n = to.scene, s = slot(n)?.stage;
    if (!hold || !s || p <= 0 || front?.scene !== n) return;
    const pose = poseOf(p), spot = to.mesh && to.local ? to.local.clone().applyMatrix4(placeOf(to as Piece)) : to.point.clone();
    const way: Way = { ...to, from: p, height: pose.height, marks: hold.route.marks, start: aimIn(turns, n, p, pose.height, pose.aim), base: aimIn(turns, n, p, pose.height, pose.aim, true), spot: spot.multiplyScalar(s.kit.unit), x, y };
    // Trocando um desvio por outro, a volta é pelo caminho de antes do primeiro.
    way.marks = turns.get(n)?.marks ?? way.marks;
    forget(n);
    turns.set(n, way);
    hold.route = routeWith(hold.plain, turns.values(), routes);
    const next = slot(n + 1);
    if (next) next.shown = 0;
    if (on) goal = halts()[n];
  }
  /** Esquece as estruturas em que se entrou da cena `n` em diante. */
  function forget(n: number) {
    const gone = [...turns.keys()].filter((k) => k >= n);
    for (const k of gone) turns.delete(k);
    if (gone.length && hold) hold.route = routeWith(hold.plain, turns.values(), routes);
  }
  /** Entra numa estrutura da cena da frente. */
  function into(name = chosen) {
    const n = front?.scene ?? 0;
    if (!name || leap || !leads(name, n)) return;
    wake();
    tour = undefined;
    want = undefined;
    const to = picked?.name === name && picked.scene === n ? picked : find(name);
    if (turns.get(n)?.name === name) goal = halts()[n];
    else if (to && free() && fits(name, n)) veer(to, -99, -99, true);
    else if (to) {
      // A próxima cena já ocupa a tela, ou a da estrutura é maior que ela: recua um pouco e entra.
      let at = Math.min(p, n - 0.45);
      while (at > n - 0.76 && !fits(name, n, at)) at -= 0.02;
      later = { to, at };
      goal = at;
    }
    choose();
  }

  // ---- Movimento ----
  /** Quieto e longe, ninguém precisa de quadros novos; qualquer gesto acorda. */
  const wake = () => { if (!raf && !over) { before = performance.now(); raf = requestAnimationFrame(loop); } };
  /** `by`: quem empurra. A roda e a pinça escolhem o rumo; os botões seguem o que já está. */
  function push(dp: number, x: number, y: number, by?: "wheel" | "touch", now = performance.now()) {
    wake();
    tour = undefined;
    want = undefined;
    later = undefined;
    if (now - gesture.last > 420) gesture = { last: now, scene: p > 0 ? front?.scene ?? 0 : 0, done: false };
    gesture.last = dp > 0 ? now : -1e9;
    if (by && dp > 0 && p > 0) steer(x, y, by === "touch");
    if (gliding) { gliding = undefined; aimed = undefined; }
    if (leap) return;
    if (p <= 0) { if (dp > 0) aim(x, y); else resync(); }
    goal = clamp(clamp(goal, p - 0.9, p + 0.9) + dp, floor(), hold ? last : ceiling());
  }
  function ease(dt: number, to: number, top: number) {
    if (reduced) { speed = 0; return to; }
    const time = 0.2, w = 2 / time, x = w * dt, e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
    const change = clamp(p - to, -top * time, top * time), temp = (speed + w * change) * dt;
    speed = (speed - w * temp) * e;
    let next = p - change + (change + temp) * e;
    if (to - p > 0 === next > to) { next = to; speed = 0; }
    return next;
  }
  function advance(dt: number) {
    if (later && p <= later.at + 0.012 && free()) veer(later.to, -99, -99, true);
    if (swap && (swap.k += dt / (reduced ? 0.01 : 0.18)) >= 1) { const to = swap; swap = undefined; settle(to); }
    if (gliding) {
      const now = clamp(rule(atlas.height(hold?.point), first()), floor(), -0.002);
      p = goal = now;
      if (atlas.gliding()) return;
      goal = gliding.goal;
      gliding = undefined;
      aimed = aimed && { ...aimed, pose: atlas.pose() };
    }
    if (leap) {
      leap.k += dt / (reduced ? 0.01 : 0.95);
      if (leap.k < 1) return;
      p = goal = leap.to;
      speed = 0;
      leap = undefined;
      want = undefined;
      const then = after;
      after = undefined;
      then?.();
      return;
    }
    // Outro botão está levando a câmera (região, órgão, volta ao corpo): o zoom acompanha em vez de brigar.
    if (p <= 0 && atlas.gliding()) {
      hold = undefined; aimed = undefined; faced = undefined;
      p = goal = clamp(rule(atlas.height(), plainFirst), floor(), -0.002);
      speed = 0; tour = undefined; want = undefined;
      return;
    }
    if (tour) {
      const to = tour.at === 0 ? near() : halts()[tour.at - 1];
      goal = to;
      if (Math.abs(p - to) < 0.012) {
        tour.wait += dt;
        if (tour.wait > (tour.at === 0 ? 1.2 : 7)) { if (tour.at >= last) tour = undefined; else tour = { at: tour.at + 1, wait: 0 }; }
      }
    }
    // Salto pedido (trilho): vai direto quando a cena de destino fica pronta.
    if (want !== undefined) {
      const to = want, m = sceneAt(to), n = sceneAt(p);
      if (!ready(m)) return;
      let clear = true;
      for (let i = Math.min(n, m); i <= Math.max(n, m); i++) if (!ready(i)) clear = false;
      if (clear) { want = undefined; goal = to; } else { skew = swap = undefined; leap = { from: p, to, k: 0 }; enter(); return; }
    }
    const to = clamp(goal, bottom(), Math.max(bottom(), ceiling()));
    if (Math.abs(to - p) < 1e-4 && Math.abs(speed) < 1e-3) { speed = 0; return; }
    const next = ease(dt, to, tour ? 0.5 : p < 0 ? 1.3 : 1.15);
    // Entrou sem ter terminado de virar para a peça: o que falta se desfaz nos primeiros passos, sem tranco.
    if (p <= 0 && next > 0 && hold && ready(1)) {
      const was = bodyPose(), first = turnedTo(...hold.route.track[0].slice(1) as [number, number], bond!.lean);
      skew = { q: first.invert().multiply(was.q), aim: was.aim.sub(bond!.skin), k: 1 };
    }
    if (p <= 0 || next < 0.3) moveBody(next);
    on.zoom?.(next > 0 ? 0 : bodyHeight(next, first()));
    const moved = Math.abs(next - p);
    // O giro feito com a mão se desfaz enquanto se viaja: cada chegada é vista do melhor ângulo.
    if (next > 0) { const k = Math.min(1, moved * 3.2); spin.yaw *= 1 - k; spin.pitch *= 1 - k; }
    if (skew && (skew.k -= moved / 0.22) <= 0) skew = undefined;
    p = next;
    // Voltou para fora da cena em que tinha escolhido: dali em diante vale de novo o caminho da peça.
    for (const [n, t] of turns) if (p < Math.min(n - 1.05, t.from - 0.3)) { forget(n); break; }
  }

  // ---- Desenho ----
  /** Encaixe do tecido na peça. Com a superfície quase deitada, ele depende de que lado se olha, e é refeito. */
  function join() {
    const { route, along, point, normal } = hold!, [, yaw, pitch] = route.track[0], s = route.steps[0];
    const skin = (slot(1)?.stage?.middle ?? none).clone().add(new T.Vector3(0, 0, sizes.get(s)?.front ?? 0).applyQuaternion(turnedTo(yaw, pitch, 0)));
    return bond = graft({ point, normal, axis: route.grain && along.clear > 0.5 ? along.axis : undefined }, space!.camera.quaternion, [yaw, pitch], skin);
  }
  /** Antes da superfície, quem manda é a câmera do corpo. */
  const bodyPose = () => fromBody(join(), space!.camera);
  /** Dentro da peça, a câmera segue o caminho: giro, altura e para onde olha. Vale para todas as cenas. */
  function poseOf(at: number): Pose {
    const route = hold!.route, camera = space!.camera, [yaw, pitch] = lookAt(route.track, at), free = smooth(at / 0.15), stop = route.steps[0].at ?? 0.5;
    const near = bond ?? join(), q = turnedTo(yaw + spin.yaw * free, pitch + spin.pitch * free, near.lean * (1 - smooth(at / 0.9)));
    const aim = (slot(1)?.stage?.middle ?? none).clone().multiplyScalar(1 - smooth((at - stop - 0.03) / 0.42)), edge = 1 - smooth(at / 0.3);
    if (edge > 0) aim.addScaledVector(new T.Vector3(0, 0, 1).applyQuaternion(turnedTo(route.track[0][1], route.track[0][2], 0)), (sizes.get(route.steps[0])?.front ?? 0) * edge);
    if (skew) { const k = smooth(skew.k); q.multiply(new T.Quaternion().slerp(skew.q, k)); aim.addScaledVector(skew.aim, k); }
    const height = tall(at), angle = mix(camera.fov, fov, smooth(at / 0.5));
    return { q, aim, far: distanceFor(height, angle), height, fov: angle, aspect: camera.aspect, view: camera.view };
  }
  /** Uma cena vista de uma pose: 0 é o corpo. */
  function viewOf(n: number, at: number, pose: Pose): View {
    if (n === 0) return { scene: space!.scene, camera: at > 0 ? toBody(bond ?? join(), { ...pose, aim: aimIn(turns, 1, at, pose.height, pose.aim) }, bodyCam) : space!.camera, focus: pose.far, height: pose.height };
    const s = slot(n)!, { kit } = s.stage!, route = hold!.route, k = at - (n - 1);
    s.used = performance.now();
    const stop = route.steps[0].at ?? 0.5, from = Math.min(0.1, stop - 0.18), cut = n === 1 ? smooth((at - from) / clamp(stop - from, 0.16, 0.24)) : smooth((k + 0.16) / 0.41);
    for (const lid of kit.lids) lid(cut);
    for (const tick of kit.ticks) tick(s.time, clamp(k, 0, 1));
    // A peça escolhida ainda anda um pouco até o relógio da cena parar: o alvo vai com ela.
    const t = turns.get(n);
    if (t?.mesh && t.local && s.pace > 0) { t.mesh.updateWorldMatrix(true, false); t.spot.copy(t.local).applyMatrix4(placeOf(t as Piece)).multiplyScalar(kit.unit); }
    return s.stage!.view({ ...pose, aim: aimIn(turns, n, at, pose.height, pose.aim) });
  }
  /** Onde aparece (−1 a 1) uma estrutura da cena ou, sem ela, o ponto de chegada. */
  function onScreen(to: Find | undefined, unit: number, camera: T.Camera) {
    const t = to && turns.get(to.scene);
    if (!to) point.set(0, 0, 0); else if (to === t) point.copy(t.spot).divideScalar(unit); else if (to.mesh && to.local) point.copy(to.local).applyMatrix4(placeOf(to as Piece)); else point.copy(to.point);
    return point.project(camera);
  }
  const lamp = new T.Vector2();
  /** Contorno da estrutura para onde se vai, ou da que está sendo explicada. Some quando a cena dela aparece. */
  function glow(n: number, view: View, grown: number, dt: number, inner = false): Glow | undefined {
    const to = heading() ?? picked, show = to?.scene === n && to.mesh ? 1 - smooth((grown - 0.05) / 0.16) : 0, key = show ? to!.mesh!.id + ":" + to!.copy : "";
    if (key !== lit.key) lit = { key, power: 0.15 };
    lit.power += (show - lit.power) * Math.min(1, dt * 9);
    if (!show) return undefined;
    const { unit } = slot(n)!.stage!.kit, big = (bulk(to as Piece).radius * unit) / view.height > 0.3, at = big && onScreen(to, unit, view.camera);
    return { camera: view.camera, geometry: to!.mesh!.geometry, matrix: placeOf(to as Piece), power: lit.power * (big ? 0.6 : 0.9), inner, spot: at ? lamp.set(at.x / 2 + 0.5, at.y / 2 + 0.5) : undefined };
  }
  const reach = (n: number) => sizes.get(hold!.route.steps[n - 1])?.reach ?? usual, here = new T.Vector2(), mark3 = new T.Vector3();
  /** Onde fica na tela (0 a 1) o alvo por onde a cena `n` cresce: no corpo, o ponto tocado; lá dentro, a chegada. */
  function centreOf(n: number, inner: View) {
    if (n === 1) mark3.copy((bond ?? join()).skin).divideScalar(slot(1)!.stage!.kit.unit); else mark3.set(0, 0, 0);
    mark3.project(inner.camera);
    return here.set(mark3.x / 2 + 0.5, mark3.y / 2 + 0.5);
  }
  /** Põe na tela a posição `at`: a cena de fora e, no alvo dela, a de dentro crescendo. Devolve quem está em destaque. */
  function paint(at: number, pose: Pose, dt: number): { main: number; view: View; inner: boolean; done: number; grown: number } {
    const route = hold!.route, now = nest(at, pose.height, route.marks, halts(), reach), n = now.inner, late = n ? slot(n)?.shown ?? 0 : 0;
    for (const s of slots.values()) s.shown = s.ready ? Math.min(1, s.shown + dt / 0.45) : 0;
    mixer!.frame(now.outer ? 1 : smooth(at / 0.3));
    if (!n || !ready(n) || late <= 0) {
      const only = ready(now.outer) ? now.outer : n ?? now.outer, view = viewOf(only, at, pose);
      mixer!.render(view, undefined, undefined, glow(only, view, 0, dt));
      return { main: only, view, inner: false, done: 1, grown: 0 };
    }
    // Voltando de um salto, a cena de fora pode ainda não estar pronta: ela surge aos poucos em volta.
    const around = now.outer ? slot(now.outer)?.shown ?? 0 : 1, inner = viewOf(n, at, pose);
    if (!ready(now.outer) || around <= 0) { mixer!.render(inner); return { main: n, view: inner, inner: false, done: 1, grown: 0 }; }
    // Passada a marca, a de fora está grande demais para mostrar algo novo: a última imagem dela só continua crescendo.
    const still = now.outer > 0 && at > now.outer, held = still ? poseOf(now.outer) : pose, outer = viewOf(now.outer, still ? now.outer : at, held);
    // Superfície virada para longe de quem olha: o tecido não aparece por trás do corpo.
    const facing = at > 0 ? 1 : smooth((hold!.normal.dot(space!.camera.position.clone().sub(hold!.point).normalize()) - 0.12) / 0.3), gone = 1 - smooth(around), fade = swap?.to.scene === now.outer ? 1 - smooth(swap.k) : 1;
    const hole: Porthole = {
      at: centreOf(n, inner), radius: now.radius, birth: now.birth * smooth(late) * facing * fade, back: Math.max(now.back, gone), full: Math.max(now.full, gone), match: now.match, soften: now.soften,
      stretch: pose.height / held.height, keep: [still ? 3 : now.radius > 0.3 ? 1 : 0, now.radius < 0.1 ? 3 : now.radius < 0.2 ? 1 : 0],
    };
    const done = Math.max(now.done, gone) * hole.birth, grown = now.radius * hole.birth, main = done > 0.5 ? n : now.outer;
    mixer!.render(outer, inner, hole, done > 0.5 ? glow(n, inner, 0, dt, true) : still ? undefined : glow(now.outer, outer, grown, dt));
    return { main, view: done > 0.5 ? inner : outer, inner: done > 0.5, done: Math.abs(done * 2 - 1), grown: done > 0.5 ? 0 : grown };
  }
  /** Salto entre escalas distantes: as duas continuam andando no mesmo sentido enquanto uma cresce dentro da outra. */
  function jump({ from, to, k }: { from: number; to: number; k: number }) {
    const low = Math.min(from, to), high = Math.max(from, to), e = to > from ? smooth(k) : 1 - smooth(k), a = sceneAt(low), b = sceneAt(high);
    const go = reduced ? 0 : 1, outAt = low <= 0 ? low : low + 0.3 * e * go, inAt = Math.max(0.02, high - 0.4 * (1 - e) * go);
    const outer = viewOf(a, outAt, low <= 0 ? bodyPose() : poseOf(outAt)), pose = poseOf(inAt), inner = viewOf(b, inAt, pose);
    mixer!.frame(a ? 1 : e);
    mixer!.render(outer, inner, { at: centreOf(b, inner), radius: go ? Math.exp(mix(-3, 0.9, e)) : 50, birth: go ? smooth(e / 0.14) : e, back: go ? smooth((e - 0.4) / 0.5) : e, full: go ? smooth((e - 0.7) / 0.3) : 1, match: go * (1 - smooth(e / 0.7)), soften: go * 0.03 * smooth(e / 0.6), stretch: 1, keep: [0, 0] });
    return { main: e > 0.5 ? b : a, view: e > 0.5 ? inner : outer, inner: e > 0.5, done: Math.abs(e * 2 - 1), grown: 0 };
  }
  /** No corpo, de perto: o tecido já aparece no ponto tocado, pequenino, e cresce com ele. */
  function veil() {
    if (!hold || p > 0 || leap || !ready(1)) { space!.renderer.render(space!.scene, space!.camera); return; }
    paint(Math.min(p, -1e-4), bodyPose(), 1 / 60);
  }
  function cover() {
    const show = !!hold && !!mixer && ready(1) && p <= 0 && nest(p, atlas.height(hold.point), hold.route.marks, halts(), reach).birth > 0;
    if (show !== veiled) { veiled = show; atlas.veil(show ? veil : undefined); }
    // Parado, basta metade dos quadros para o tecido seguir vivo.
    if (show && (Math.abs(goal - p) > 1e-3 || (slot(1)?.shown ?? 1) < 1 || Math.floor(beat * 30) !== Math.floor((beat - 1 / 60) * 30))) atlas.draw();
  }
  const point = new T.Vector3(), inst = new T.Matrix4();
  /** Ponto da cena para onde um nome aponta agora; nada, se a peça está escondida. */
  function spotOf(m: Mark, root: T.Object3D, view: View) {
    if (m.on) {
      for (let o: T.Object3D | null = m.on; o; o = o.parent) if (!o.visible) return null;
      return point.set(...m.p).applyMatrix4(m.on.matrixWorld);
    }
    if (!m.any) return point.set(...m.p).applyMatrix4(root.matrixWorld);
    const mesh = m.any, seen = new T.Vector3();
    const at = (i: number) => { mesh.getMatrixAt(i, inst); return inst.elements[0] ** 2 + inst.elements[1] ** 2 + inst.elements[2] ** 2 < 1e-3 ? null : point.setFromMatrixPosition(inst).applyMatrix4(mesh.matrixWorld); };
    const good = () => { seen.copy(point).applyMatrix4(view.camera.matrixWorldInverse); const d = -seen.z; if (d < view.focus * 0.4 || d > view.focus * 1.7) return false; seen.applyMatrix4(view.camera.projectionMatrix); return Math.abs(seen.x) < 0.75 && Math.abs(seen.y) < 0.75; };
    if (m.pick !== undefined && at(m.pick) && good()) return point;
    if (beat - (m.when ?? -9) < 0.6) return null;
    m.when = beat;
    m.pick = undefined;
    const goal = new T.Vector3(...m.p), best = new T.Vector3();
    let least = Infinity;
    for (let i = 0; i < Math.min(mesh.count, 400); i++) if (at(i) && good() && point.distanceTo(goal) < least) { least = point.distanceTo(goal); best.copy(point); m.pick = i; }
    return m.pick === undefined ? null : point.copy(best);
  }
  /** Onde os nomes da cena aparecem na tela. */
  function spotsOf(n: number, view: View, w: number, h: number): (Spot & { depth: number })[] {
    const out: (Spot & { depth: number })[] = [], fog = (view.scene.fog as T.Fog | null)?.far ?? Infinity;
    const { kit } = slot(n)!.stage!;
    for (const m of kit.marks) {
      if (!spotOf(m, kit.root, view)) continue;
      point.applyMatrix4(view.camera.matrixWorldInverse);
      const depth = -point.z;
      if (depth < view.camera.near || depth > fog * 0.92) continue;
      point.applyMatrix4(view.camera.projectionMatrix);
      if (Math.abs(point.x) > 1 || Math.abs(point.y) > 1) continue;
      out.push({ name: m.name, x: (point.x / 2 + 0.5) * w, y: (0.5 - point.y / 2) * h, depth, open: open.get(m.name) ?? 0 });
    }
    return out;
  }
  /** Um anel mostra na tela o lugar por onde se vai entrar. */
  function sign(w: number, h: number, alpha: number) {
    const f = front, kit = f && slot(f.scene)?.stage?.kit, to = heading(), show = f && kit && f.scene > 0 && f.scene < last && names ? alpha * (1 - smooth((f.grown - 0.04) / 0.12)) : 0;
    ring.hidden = show < 0.03;
    labels.aim(to?.name);
    if (ring.hidden) return;
    onScreen(to, kit!.unit, f!.view.camera);
    ring.toggleAttribute("data-sure", !!to);
    ring.style.opacity = show.toFixed(2);
    ring.style.transform = `translate(${((point.x / 2 + 0.5) * w).toFixed(1)}px,${((0.5 - point.y / 2) * h).toFixed(1)}px)`;
  }
  function draw(dt: number) {
    const w = canvas.clientWidth, h = canvas.clientHeight, small = w < 700;
    if (p <= 0 && !leap) {
      leave();
      cover();
      seenLevel = -1;
      front = swap = later = undefined;
      ring.hidden = true;
      if (turns.size) forget(1);
      // De volta ao corpo, a estrutura escolhida lá dentro deixa de valer: a próxima peça começa do zero.
      if (chosen || picked) choose();
      const at = hold && !gliding ? atlas.place(hold.point) : null;
      labels.update(names && !calm && at && p > bodyStop() - 0.1 ? [{ name: hold!.part.title, x: at.x * w, y: at.y * h, open: 1 }] : [], area, 1, 1, dt, covers);
      on.frame(p, hold ? bodyHeight(p, first()) : atlas.height());
      return;
    }
    enter();
    const { main, view: mainView, inner, done, grown } = leap ? jump(leap) : paint(p, poseOf(p), dt);
    front = { scene: main, view: mainView, sure: done, grown };
    // Os nomes de uma cena somem enquanto a outra toma o lugar dela.
    // Com a tampa ainda fechada, o que está lá dentro não ganha nome.
    const alpha = smooth((done - 0.2) / 0.6) * (main === 1 && !leap ? smooth((p - 0.12) / 0.1) : 1);
    if (main !== seenLevel) { seenLevel = main; open.clear(); labels.clear(); asked = 0; if (chosen) choose(); }
    if (main > 0) {
      const spots = spotsOf(main, mainView, w, h), to = heading()?.name;
      if (to) spots.sort((a, b) => +(b.name === to) - +(a.name === to));
      labels.update(names ? spots : [], area, small ? 4 : 8, alpha, dt, covers);
      if (names && beat - asked > (Math.abs(goal - p) > 0.002 ? 0.2 : 0.5) && alpha > 0.02) {
        asked = beat;
        // O nome só aparece com a peça dele à vista, perto do lugar para onde aponta. Peça quase transparente: basta não haver nada na frente.
        const level = main, list = spots.slice(0, 24), solid = space!.software ? [] : solids(slot(main)!.stage!.kit), own = new Set(solid.map((m) => m.name));
        const rest = list.filter((s) => !own.has(s.name)), set = (name: string, now: number) => { if (level === seenLevel) open.set(name, mix(open.get(name) ?? now, now, 0.6)); };
        if (solid.length) void mixer!.look(mainView, solid, { x: 0, y: 0, w: 1, h: 1 }, w, h, Math.ceil(w / 8), Math.ceil(h / 8)).then((map) => {
          if (map) for (const s of list) if (own.has(s.name)) set(s.name, namesNear(map, solid, s.x / w, s.y / h, 1).has(s.name) ? 1 : namesNear(map, solid, s.x / w, s.y / h, 4).has(s.name) ? 0.7 : 0);
        });
        mixer!.seen(rest.map((s) => [s.x / w, 1 - s.y / h, s.depth]), inner, (seen) => rest.forEach((s, i) => set(s.name, seen[i])));
      }
    } else labels.update([], area, 0, 0, dt);
    sign(w, h, alpha);
    on.frame(leap ? leap.to : p, tall(Math.max(0, leap ? leap.to : p)));
  }

  // ---- Avisos para a tela ----
  let sent = "";
  /** Chegou perto? Entra num ponto e sai em outro mais longe, para a tela não piscar entre os dois. */
  function closeness(at: number): 0 | 1 | 2 {
    if (!hold) return 0;
    if (at > (close === 2 ? -0.32 : -0.2)) return 2;
    // Com um órgão ou uma peça só na tela, "perto" acompanha o tamanho do que se vê.
    return bodyHeight(at, first()) < (close ? 0.5 : 0.4) * Math.min(1, atlas.whole() / 2.05) ? 1 : 0;
  }
  function tell() {
    close = closeness(leap ? Math.max(leap.to, p) : p);
    const at = leap ? leap.to : p, level = at < 0.15 ? 0 : Math.min(last, Math.floor(at) + 1), s = hold?.route.steps[level - 1];
    const blocked = want !== undefined ? sceneAt(want) : goal > ceiling() + 0.02 ? Math.max(0, Math.floor(p + seam + 0.0101)) + 1 : goal < bottom() - 0.02 ? Math.floor(p - seam + 0.001) : 0;
    const waiting = !!hold && blocked > 0 && !ready(blocked), failed = waiting && !!slot(blocked)?.failed;
    const report: DeepReport = { level, part: hold?.part, route: hold?.route, step: s, waiting: waiting && !failed, failed, playing: !!tour, empty: empty && p <= 0, end: goal >= last - 0.02, start: p <= bodyStop() + 0.05, close, trail: [] };
    const n = front && p > 0 && !leap ? front.scene : 0;
    if (hold && n > 0 && n < last) { const to = heading(), t = turns.get(n); report.ahead = { name: to?.name ?? hold.route.steps[n].title, going: goal > p + 0.02 || (!!t && to?.name === t.name && p > t.from + 0.03) }; }
    if (hold) report.trail = trailOf(hold.part.title, hold.route, turns, level);
    const key = [level, report.part?.id, report.route?.key, report.waiting, failed, report.playing, report.empty, report.end, report.start, close, report.ahead?.name, report.ahead?.going].join("|");
    if (key !== sent) { sent = key; on.change(report); }
  }
  function loop(now: number) {
    if (over) return;
    raf = requestAnimationFrame(loop);
    const gone = (now - before) / 1000, dt = clamp(gone, 0, 0.05);
    before = now;
    if (!canvas.clientWidth) return;
    // `beat` conta o tempo mesmo com movimento reduzido. Cada cena tem o seu relógio: ele para quando se entra numa peça que anda, para ela não fugir.
    beat += dt;
    for (let n = 1; n <= last && hold; n++) {
      const s = slot(n), t = turns.get(n);
      if (!s) continue;
      s.pace += ((t?.mesh && p > t.from - 0.02 ? 0 : 1) - s.pace) * Math.min(1, dt * 8);
      if (s.pace < 0.01) s.pace = 0;
      if (!reduced) s.time += dt * s.pace;
    }
    restful = Math.abs(speed) < 0.02 && !leap ? restful + dt : 0;
    advance(dt);
    if (inside && gone < 0.5) mixer?.pace(gone);
    draw(dt);
    watch();
    plan();
    tell();
    // De prontidão, longe de tudo e parado: descansa até o próximo gesto.
    if (calm && !close && !leap && !gliding && !tour && want === undefined && !building && Math.abs(goal - p) < 1e-4 && !atlas.gliding()) {
      cancelAnimationFrame(raf);
      raf = 0;
      hold = undefined;
      aimed = undefined;
      cover();
    }
  }
  raf = requestAnimationFrame((now) => { before = now; loop(now); });

  // ---- Escolher uma estrutura pelo nome ou pelo toque ----
  function choose(name?: string, hit?: Find) {
    chosen = name && name === chosen ? undefined : name;
    picked = chosen ? hit ?? find(chosen) : undefined;
    labels.choose(chosen);
    on.name(chosen, leads(chosen, front?.scene ?? 0));
  }
  /** Um toque explica; dois toques seguidos na mesma estrutura entram nela. */
  function touch(now: number, name = "", hit?: Find) {
    const twice = !!name && name === tapped.name && now - tapped.at < 480;
    tapped = { name, at: now };
    if (twice && leads(name, front?.scene ?? 0)) into(name); else choose(name || undefined, hit);
  }

  // ---- Mouse, toque e teclado ----
  const fingers = new Map<number, { x: number; y: number }>();
  let press: { x: number; y: number; at: number; moved: boolean; name?: string } | undefined, hover = 0, carried: string | undefined;
  const spread = () => { const [a, b] = [...fingers.values()]; return b ? { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : undefined; };
  const local = (x: number, y: number): [number, number] => { const b = canvas.getBoundingClientRect(); return [((x - b.left) / b.width) * 2 - 1, 1 - ((y - b.top) / b.height) * 2]; };
  const hush = () => { clearTimeout(hover); tip.hidden = true; };
  function wheel(e: WheelEvent) {
    e.preventDefault();
    hush();
    const lines = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1;
    // Pinça no touchpad chega como roda com Ctrl e passos bem menores.
    // No atlas a roda anda mais devagar, para dar tempo de olhar o corpo.
    if (p > 0 && !mouse) mouse = { x: e.clientX, y: e.clientY, fresh: true };
    push(-clamp(e.deltaY * lines * (e.ctrlKey ? 0.009 : 0.0016), -0.3, 0.3) * (calm ? 0.6 : 1), e.clientX, e.clientY, "wheel", e.timeStamp);
  }
  function down(e: PointerEvent) {
    hush();
    // O primeiro dedo de um gesto novo: nenhum outro pode ter ficado na lista.
    if (e.isPrimary) fingers.clear();
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (e.pointerType !== "mouse") mouse = undefined;
    tagged = undefined;
    // Pinça nova, escolha nova.
    if (fingers.size === 2) gesture.last = -1e9;
    press = fingers.size === 1 && e.button === 0 ? { x: e.clientX, y: e.clientY, at: e.timeStamp, moved: false, name: carried } : undefined;
    if (inside) canvas.setPointerCapture?.(e.pointerId);
  }
  function move(e: PointerEvent) {
    const was = fingers.get(e.pointerId);
    if (!was) {
      // Mouse parado sobre o corpo: diz o nome do que está embaixo.
      hush();
      if (e.pointerType === "mouse") { mouse = { x: e.clientX, y: e.clientY, fresh: true }; tagged = undefined; }
      if (p > 0 || e.pointerType !== "mouse" || gliding || leap) return;
      hover = window.setTimeout(() => {
        if (over || p > 0 || Math.abs(speed) > 0.02) return;
        const hit = atlas.probe(...local(e.clientX, e.clientY));
        if (!hit || (!calm && hit.part.id === hold?.part.id)) return;
        const b = canvas.getBoundingClientRect();
        tip.textContent = hit.part.title;
        tip.style.transform = `translate(${Math.min(e.clientX - b.left + 16, b.width - 220)}px,${e.clientY - b.top + 18}px)`;
        tip.hidden = false;
      }, 110);
      return;
    }
    const two = spread();
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 7) press.moved = true;
    if (two) {
      press = undefined;
      const now = spread()!;
      // Dois dedos andando juntos arrastam o corpo.
      if (p <= 0 && !leap && !gliding) { atlas.pan(now.x - two.x, now.y - two.y); posed = atlas.pose(); if (aimed) { aimed.x += now.x - two.x; aimed.y += now.y - two.y; aimed.pose = atlas.pose(); } }
      if (two.d > 8 && now.d > 8) push(Math.log(now.d / two.d) * (p > 0 ? 0.34 : calm ? oneToOne : 0.36), now.x, now.y, "touch", e.timeStamp);
      return;
    }
    if (p > 0 && !leap) {
      const [yaw, pitch] = lookAt(hold!.route.track, p), [lo, hi] = hold!.route.inside ? [yaw - 1.3, yaw + 0.55] : [-0.55, 1.3];
      spin.yaw = clamp(yaw + spin.yaw - (e.clientX - was.x) * 0.0062, lo, hi) - yaw;
      spin.pitch = clamp(pitch + spin.pitch + (e.clientY - was.y) * 0.0054, -0.3, 0.98) - pitch;
      mixer?.refresh();
    }
  }
  /** O tempo vem do evento: com a tela ocupada montando uma cena, um toque rápido continua sendo um toque. */
  function lift(e: PointerEvent) {
    fingers.delete(e.pointerId);
    const tap = press;
    press = undefined;
    if (calm || e.type !== "pointerup" || !tap || tap.moved || e.timeStamp - tap.at > 600 || leap) return;
    if (tap.name) { if (p > 0) touch(e.timeStamp, tap.name); else go(1); return; }
    const [x, y] = local(e.clientX, e.clientY);
    // A resposta do toque demora um instante: se nesse meio tempo a cena trocou, ela já não vale.
    const seen = front?.scene;
    if (p > 0) { void sight(e.clientX, e.clientY, e.pointerType === "mouse" ? 10 : 22).then((hit) => { if (!over && p > 0 && front?.scene === seen) touch(e.timeStamp, hit?.name, hit); }); return; }
    const hit = atlas.probe(x, y);
    if (!hit || !grab(hit)) return;
    tour = undefined;
    mark(e.clientX, e.clientY);
    goal = Math.max(p, near());
  }
  const out = () => { hush(); mouse = undefined; };
  const tagOf = (e: Event) => (e.target as HTMLElement).closest?.(".dz-name");
  /** Dedo ou roda em cima de uma etiqueta: o gesto continua no desenho, como se ela não estivesse ali. */
  function relay(e: PointerEvent) {
    const tag = tagOf(e);
    if (!tag) return;
    carried = (tag as HTMLElement).dataset.name;
    canvas.dispatchEvent(new PointerEvent(e.type, e));
    carried = undefined;
    // Sem isto o dedo fica preso na etiqueta, que some quando a cena troca.
    canvas.setPointerCapture(e.pointerId);
  }
  const relayWheel = (e: WheelEvent) => { if (tagOf(e)) wheel(e); };
  /** Mouse ou foco do teclado numa etiqueta: a peça dela acende, e aproximar ali entra nela. */
  function hint(e: Event) {
    const tag = tagOf(e) as HTMLElement | null | undefined;
    tagged = tag && e.type !== "focusout" && e.type !== "pointerout" ? tag.dataset.name : undefined;
    if (tagged && e.type === "pointerover" && (e as PointerEvent).pointerType === "mouse") mouse = { x: (e as PointerEvent).clientX, y: (e as PointerEvent).clientY, fresh: true };
    wake();
  }
  const hints = ["pointerover", "pointerout", "focusin", "focusout"];
  for (const type of hints) host.addEventListener(type, hint);
  host.addEventListener("pointerdown", relay);
  host.addEventListener("wheel", relayWheel, { passive: false });
  canvas.addEventListener("wheel", wheel, { passive: false });
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", lift);
  canvas.addEventListener("pointercancel", lift);
  canvas.addEventListener("pointerleave", out);

  /** Sem peça escolhida, entra no que estiver no meio da tela. */
  function center() {
    if (hold) return true;
    const hit = middle();
    if (hit && grab(hit)) { aimed = undefined; return true; }
    empty = true;
    return false;
  }
  /** Deixa a câmera do corpo em frente à peça, enquanto a cena de dentro ainda ocupa a tela. */
  function surface() {
    atlas.near(hold!.point, bodyHeight(near(), first()), 1);
    posed = atlas.pose();
  }
  function go(level: number) {
    wake();
    tour = undefined;
    later = undefined;
    if (leap || level < 0 || level > last) return;
    if (level === 0) {
      want = undefined;
      if (p > 0.3) {
        // Do fundo para o corpo: volta direto, sem refazer as escalas do meio.
        surface();
        leap = { from: p, to: near(), k: 0 };
        aimed = undefined;
      } else { if (p <= 0) resync(); goal = near(); }
      return;
    }
    if (!center()) return;
    want = halts()[level - 1];
  }
  return {
    go,
    /** De prontidão (a tela do atlas por cima) ou em primeiro plano. */
    calm(next: boolean) {
      if (next === calm) return;
      calm = next;
      if (calm) { labels.clear(); choose(); tour = undefined; } else atlas.rotate(false);
      wake();
    },
    /** Um passo de zoom no meio da tela: os botões + e − do atlas. */
    nudge(dir: number) {
      const b = canvas.getBoundingClientRect(), v = atlas.view();
      if (p <= 0 && dir > 0 && (!hold || turned())) { hold = undefined; center(); }
      const spot = p <= 0 && hold ? atlas.place(hold.point) : null;
      push(dir * 0.16, b.left + (spot ? spot.x * b.width : b.width / 2 - v.x), b.top + (spot ? spot.y * b.height : b.height / 2 - v.y));
    },
    /** Volta ao corpo; `then` devolve a câmera a quem estava com ela antes. */
    home(then: () => void) {
      wake();
      tour = undefined; want = undefined; gliding = undefined; swap = later = undefined;
      if (p > 0 && hold) {
        surface();
        leap = { from: leap?.to ?? p, to: near(), k: 0 };
        aimed = undefined;
        after = then;
      } else { goal = p; speed = 0; then(); }
    },
    /** Anda para a parada vizinha: mais perto (1) ou mais longe (-1). */
    next(dir: number) {
      wake();
      later = undefined;
      // Com uma estrutura escolhida, "aproximar" é entrar nela.
      if (dir > 0 && p > 0 && picked?.scene === front?.scene && leads(chosen, front?.scene ?? 0)) { into(); return; }
      const at = want ?? goal, all = [bodyStop(), near(), ...halts()];
      if (p <= 0 && !hold && dir > 0) { if (!center()) return; }
      tour = undefined;
      const to = dir > 0 ? all.find((s) => s > at + 0.12) : [...all].reverse().find((s) => s < at - 0.12);
      if (to === undefined || leap) return;
      if (p <= 0) resync();
      want = undefined;
      goal = to;
    },
    /** Voa até uma peça do corpo e para bem perto dela; `level` já entra até aquela escala. */
    fly(id: string, level = 0) {
      const hit = atlas.reach(id);
      if (!hit || !routeFor(hit.part, hit.along.radius)) return false;
      wake();
      tour = undefined; leap = undefined; want = undefined; swap = later = undefined; speed = 0;
      leave();
      goal = p = -0.5;
      if (!grab(hit)) return false;
      atlas.glide(hit.point, 0.3, hit.normal);
      gliding = { goal: near() };
      aimed = undefined;
      want = level ? halts()[level - 1] : undefined;
      return true;
    },
    play() {
      wake();
      if (tour) { tour = undefined; goal = p; return; }
      if (!center()) return;
      const now = p <= near() - 0.05 ? 0 : p <= 0 ? 1 : p >= last - 0.05 ? 0 : Math.min(last, halts().findIndex((s) => s > p + 0.05) + 1);
      if (p >= last - 0.05) { go(0); }
      tour = { at: now, wait: 0 };
    },
    /** Vai até uma posição qualquer da régua (arrastando o trilho). */
    seek(to: number) {
      wake();
      if (leap || (to > 0 && !center())) return;
      tour = undefined;
      if (p <= 0) resync();
      if (to > 0) want = clamp(to, 0.02, last); else if (p > 0.3) go(0); else { want = undefined; goal = clamp(to, floor(), 0); }
    },
    at: () => ({ p, goal, still: !leap && want === undefined && !gliding && Math.abs(goal - p) < 0.004 }),
    names(show: boolean) { names = show; },
    /** Espaço livre para os nomes, em pixels, e o que está por cima do desenho. */
    room(next: Area, over: typeof covers) { area = next; covers = over; },
    choose: () => choose(),
    /** Entra na estrutura escolhida, ou em outra da cena pelo nome. */
    into,
    recenter() { spin.yaw = spin.pitch = 0; },
    retry() { for (const [s, made] of [...slots]) if (made.failed) slots.delete(s); },
    dispose() {
      over = true;
      cancelAnimationFrame(raf);
      raf = 0;
      hush();
      tip.remove();
      ring.remove();
      canvas.removeEventListener("wheel", wheel);
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", lift);
      canvas.removeEventListener("pointercancel", lift);
      canvas.removeEventListener("pointerleave", out);
      host.removeEventListener("pointerdown", relay);
      host.removeEventListener("wheel", relayWheel);
      for (const type of hints) host.removeEventListener(type, hint);
      labels.dispose();
      atlas.veil();
      if (p > 0 && hold) atlas.near(hold.point, bodyHeight(near(), first()), 1);
      leave();
      for (const s of slots.values()) s.stage?.dispose();
      slots.clear();
      mixer?.dispose();
      atlas.deep(false);
    },
  };
}
export type DeepFlight = ReturnType<typeof deepFlight>;
