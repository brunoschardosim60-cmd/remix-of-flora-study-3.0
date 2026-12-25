import { BufferAttribute, Color, LatheGeometry, Matrix4, Mesh, Plane, Quaternion, Vector2, Vector3, type Material, type MeshStandardMaterial } from "three";
import type { createAtlas } from "./atlasRenderer";
import type { LayerId } from "./atlasLayers";
import { deepLabels, type Area, type Spot } from "./deepLabels";
import { biologicalMaterial } from "./labTissue";
import { lookColors } from "./organLook";
import { factsOf, type Piece } from "./outerFacts";
import { archBranch, archCut, lungCut, blockSpot, cardiacVein, coronaryPart, feeders, greatPart, heartName, mm, starve, wallPart, type Block, type Feeder, type HeartFacts } from "./outerHeart";
import { airPart, apartOf, hilum, lobePart, lungArtery, lungName, lungVein, segments, segmentsOf, type LungFacts } from "./outerLungs";
import { backBone, backMuscle, bladderPart, frontPart, glandPart, iliacPart, kidneyFrame, kidneyName, kidneyPart, renalArtery, renalSegments, renalVein, segmentGaps, trunkPart, urinePart } from "./outerKidneys";
import { coatOf, glass, outerSkin, type Coat, type Zones } from "./outerSkin";
import { blockName, chamberTint, feederTint, feederView, lobeTint, outerTours, type Filter, type OuterOrgan, type Step, type View } from "./outerSteps";

type Atlas = ReturnType<typeof createAtlas>;
/** O que a pessoa tocou: o nome do passeio e, quando há, a peça do modelo. */
export type Picked = { name: string; part?: { id: string; raw: string; title: string; layer: LayerId } };
type Role = "parede" | "arteria" | "veia" | "grande" | "ar" | "lobo" | "costela" | "vizinho" | "pleura" | "urina" | "bexiga" | "glandula" | "musculo" | "nada";
type Anchor = { mesh: Mesh; at: Vector3; out: Vector3 };
type Box = { x: number; y: number; w: number; h: number };

const cage = /^(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth) rib[.]|costal cartilage of|sternum|xiphoid process/i;
const heartPiece = (raw: string) => wallPart.test(raw) || greatPart.test(raw);
function roleOf(organ: OuterOrgan, raw: string, layer: LayerId): Role {
  if (organ === "kidneys") {
    if (layer === "skeletal") return backBone.test(raw) ? "costela" : "nada";
    if (layer === "muscular") return backMuscle.test(raw) ? "musculo" : "nada";
    if (layer === "organs") return kidneyPart.test(raw) ? "lobo" : glandPart.test(raw) ? "glandula" : urinePart.test(raw) ? "urina" : bladderPart.test(raw) ? "bexiga" : frontPart.test(raw) ? "vizinho" : "nada";
    return layer !== "vascular" ? "nada" : renalArtery.test(raw) ? "arteria" : renalVein.test(raw) ? "veia" : trunkPart.test(raw) || iliacPart.test(raw) ? "grande" : "nada";
  }
  if (layer === "skeletal") return cage.test(raw) ? "costela" : "nada";
  if (organ === "heart") {
    if (layer === "organs") return lobePart.test(raw) ? "vizinho" : "nada";
    if (layer !== "vascular") return "nada";
    return wallPart.test(raw) ? "parede" : coronaryPart(raw) ? "arteria" : cardiacVein(raw) ? "veia" : greatPart.test(raw) ? "grande" : "nada";
  }
  if (layer === "organs") return lobePart.test(raw) ? "lobo" : airPart.test(raw) ? "ar" : /^pleura$/i.test(raw) ? "pleura" : "nada";
  if (layer !== "vascular") return "nada";
  return lungArtery.test(raw) ? "arteria" : lungVein.test(raw) ? "veia" : heartPiece(raw) || coronaryPart(raw) || cardiacVein(raw) ? "vizinho" : "nada";
}
const greatColor = (raw: string) => (/aort|pulmonary vein/i.test(raw) || archBranch.test(raw) ? "#c9574d" : /pulmonary/i.test(raw) ? "#5b7fb5" : "#4a6ea8");
const linear = (hex: string) => new Color(hex).toArray() as [number, number, number];

/** Monta e anima a vista por fora de um órgão no próprio boneco. A tela só escolhe o passo, o filtro e o que está aceso. */
export function outerStage(atlas: Atlas, canvas: HTMLCanvasElement, host: HTMLElement, organ: OuterOrgan, on: {
  /** Mudou o que já está pronto para mostrar: o órgão e, nos pulmões, os vasos. */
  ready: (organ: boolean, vessels: boolean) => void;
  choose: (picked?: Picked) => void;
  /** No passo do entupimento, a pessoa tocou numa artéria. */
  block: (block: Block) => void;
}) {
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches, { words } = outerTours[organ];
  const skin = outerSkin(), mats = new Map<string, Material>(), roles = new Map<string, Role>(), coats = new Map<Mesh, Coat>();
  /** Nome do passeio em cada ponto da malha: um número por vértice e a lista dos nomes. */
  const who = new Map<Mesh, Uint8Array>(), said: string[] = [""];
  const zones: { mesh: Mesh; own: number[]; near: Float32Array; pick: { value: number } }[] = [], zoneOn = { value: 0 }, seam = { value: organ === "kidneys" ? 0 : 1 };
  /** As partes coloridas do órgão: segmentos do pulmão ou do rim. */
  const parcels: { name: string; color: string }[] = organ === "kidneys" ? renalSegments : segments;
  let gone = false, heart: HeartFacts | undefined, pieces: (Piece & { layer: LayerId })[] = [], lungs = false, vessels = false, kidneys = false;
  let step: Step = outerTours[organ].steps[0], filter: Filter = "tudo", chosen: Picked | undefined, feeder: Feeder | null = null, block: Block | null = null, fat = true;
  let names = true, area: Area = { left: 8, top: 8, right: 800, bottom: 600 }, covers: Box[] = [], touched: Anchor | undefined, blocked: Anchor | undefined;

  // ---- Materiais ----
  const keep = <M extends Material>(key: string, make: () => M) => { if (!mats.has(key)) mats.set(key, make()); return mats.get(key) as M; };
  const tissue = (key: string, color: string, finish: Parameters<typeof biologicalMaterial>[1], way: 1 | -1 | 0 = 0) => keep(key, () => skin.material(biologicalMaterial(color, finish, 7), way));
  const cut = (mat: MeshStandardMaterial, planes: Plane[]) => { mat.clippingPlanes = planes; return mat; };
  const sideOf = (raw: string) => (/\bright\b|[.]r$/i.test(raw) ? "r" : "l");

  function dress({ id, raw, layer }: { id: string; raw: string; layer: LayerId }): { mat?: Material; ghost?: boolean } | null {
    let role = roles.get(id);
    if (!role) roles.set(id, role = roleOf(organ, raw, layer));
    if (role === "nada") return null;
    const all = filter === "tudo", beside = (step.with ?? []) as string[];
    if (role === "costela") {
      if (!all || !beside.includes("costelas")) return null;
      // O esterno é chato e fica de frente: com o vidro das costelas ele sumia, e o nome apontava para o nada.
      if (/sternum|xiphoid/i.test(raw)) return { mat: keep("esterno", () => glass("#efe3c8", 0.8, 0.34)), ghost: true };
      if (organ === "kidneys") return { mat: /vertebra/i.test(raw) ? keep("coluna", () => glass("#efe3c8", 0.75, 0.22)) : keep("costelaFirme", () => glass("#efe3c8", 0.8, 0.26)), ghost: true };
      return { mat: /cartilage/i.test(raw) ? keep("cartilagem", () => glass("#efe3c8", 0.6, 0.16)) : keep("costela", () => glass("#efe3c8", 0.5, 0.05)), ghost: true };
    }
    if (organ === "heart") {
      if (role === "vizinho") return all && beside.includes("pulmoes") ? { mat: keep("pulmao", () => glass("#e2a19b", 0.55, 0.07)), ghost: true } : null;
      // Enquanto as contas não terminam, o coração aparece como no atlas.
      if (!heart) return {};
      const thin = { mat: keep("vidro", () => glass("#e0a39a", 0.5, 0.045)), ghost: true };
      if (role === "parede") return all ? { mat: tissue("parede", lookColors.myocardium, "muscle") } : thin;
      if (role === "grande") {
        if (!all && !(filter !== "veias" && /aorta$/i.test(raw))) return null;
        if (archBranch.test(raw)) return { mat: keep("grande:ramo", () => cut(skin.material(biologicalMaterial(greatColor(raw), "vessel", 7)), [new Plane(new Vector3(0, -1, 0), archCut)])) };
        // A artéria pulmonar esquerda segue até dentro do pulmão: aqui ela é cortada logo depois da raiz.
        if (/^left pulmonary artery$/i.test(raw)) return { mat: keep("grande:cortada", () => cut(skin.material(biologicalMaterial(greatColor(raw), "vessel", 7)), [new Plane(new Vector3(...lungCut.normal), lungCut.constant)])) };
        return { mat: tissue("grande" + greatColor(raw), greatColor(raw), "vessel") };
      }
      if (role === "arteria") return filter === "veias" ? null : { mat: tissue("arteria", "#d9382f", "vessel", 1) };
      return filter === "arterias" ? null : { mat: tissue("veia", "#3a70c9", "vessel", -1) };
    }
    if (organ === "kidneys") {
      if (role === "vizinho") return all && beside.includes("vizinhos") ? { mat: keep("vizinho:" + raw, () => glass(neighbour(raw), 0.85, 0.3)), ghost: true } : null;
      if (role === "musculo") return all && beside.includes("musculos") ? { mat: keep("musculo", () => glass("#b8564c", 0.7, 0.3)), ghost: true } : null;
      if (!kidneys) return role === "lobo" ? {} : null;
      if (role === "lobo") return all ? { mat: mats.get("lobo:" + raw) } : { mat: keep("vidro", () => glass("#d98a7c", 0.55, 0.07)), ghost: true };
      if (role === "glandula") return all && step.tint !== "segmentos" ? { mat: tissue("glandula", "#d9a04e", "viscera") } : null;
      if (role === "urina") return all || filter === "urina" ? { mat: tissue("urina", "#dba65c", "vessel", 1) } : null;
      if (role === "bexiga") return beside.includes("bexiga") && (all || filter === "urina") ? { mat: tissue("bexiga", "#d68f7b", "viscera") } : null;
      const artery = role === "arteria" || (role === "grande" && !/vena cava/i.test(raw));
      if (iliacPart.test(raw) && !beside.includes("bexiga")) return null;
      if (filter === "urina" ? !(iliacPart.test(raw) || /^abdominal aorta$/i.test(raw)) : filter === (artery ? "veias" : "arterias")) return null;
      return { mat: tissue(artery ? "arteria" : "veia", artery ? "#d9382f" : "#3a70c9", "vessel", artery ? 1 : -1) };
    }
    const inside = !all;
    if (role === "vizinho") {
      if (inside) return filter !== "ar" && filter !== "arterias" && /^left atrium$/i.test(raw) ? { mat: keep("coracao", () => biologicalMaterial(lookColors.myocardium, "muscle", 7)) } : null;
      if (!beside.includes("coracao")) return null;
      if (archBranch.test(raw)) return { mat: keep("pertoRamo", () => cut(biologicalMaterial(greatColor(raw), "vessel", 7), [new Plane(new Vector3(0, -1, 0), archCut)])) };
      return { mat: greatPart.test(raw) ? keep("perto" + greatColor(raw), () => biologicalMaterial(greatColor(raw), "vessel", 7)) : coronaryPart(raw) ? keep("pertoA", () => biologicalMaterial("#d9382f", "vessel", 7))
        : cardiacVein(raw) ? keep("pertoV", () => biologicalMaterial("#3a70c9", "vessel", 7)) : keep("coracao", () => biologicalMaterial(lookColors.myocardium, "muscle", 7)) };
    }
    if (role === "pleura") return all && beside.includes("pleura") ? { mat: keep("pleura", () => glass("#cfe6ee", 0.75, 0.1)), ghost: true } : null;
    if (!lungs) return role === "lobo" || role === "ar" ? {} : null;
    if (role === "lobo") return inside ? { mat: keep("vidro", () => glass("#e8a9a4", 0.5, 0.05)), ghost: true } : { mat: mats.get("lobo:" + raw) };
    // Com os lobos inteiros à vista, só a traqueia e os brônquios principais; o resto está dentro deles.
    if (role === "ar") return (inside ? filter === "ar" : !step.open && /^trachea$|main bronchus$/i.test(raw)) ? { mat: tissue("ar", "#d8bf98", "valve", 1) } : null;
    if (!vessels || !inside || filter === "ar" || (filter === "arterias" && role === "veia") || (filter === "veias" && role === "arteria")) return null;
    return { mat: tissue(role, role === "arteria" ? "#3b74cf" : "#dd3f38", "vessel", role === "arteria" ? 1 : -1) };
  }

  const neighbour = (raw: string) => (/^liver$/i.test(raw) ? "#a5463c" : /^spleen$/i.test(raw) ? "#8a4a6b" : /^pancreas$/i.test(raw) ? "#e0b877" : /colon$/i.test(raw) ? "#d9a08a" : "#e0958a");

  // ---- O que cada ponto é ----
  const say = (name?: string) => { if (!name) return 0; const i = said.indexOf(name); return i >= 0 ? i : said.push(name) - 1; };
  const spot = new Vector3();
  function readNames(mesh: Mesh, name: (vertex: number, at: { x: number; y: number; z: number }) => string | undefined) {
    const pos = mesh.geometry.attributes.position, list = new Uint8Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
      spot.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
      list[i] = say(name(i, { x: spot.x * 1000, y: (spot.y - 1.3) * 1000, z: spot.z * 1000 }));
    }
    who.set(mesh, list);
  }

  async function wakeHeart() {
    if (heart || !pieces.length) return;
    const facts = await factsOf("heart", pieces);
    if (gone) return;
    pieces.forEach(({ id, mesh, raw, layer }, i) => {
      const coat = coatOf(mesh, raw);
      roles.set(id, roleOf(organ, raw, layer));
      coat.fixed.set(facts.fixed[i]);
      coats.set(mesh, coat);
      const group = [facts.right, facts.left, facts.veins].find((w) => w.own.includes(i)), m = group ? group.own.indexOf(i) : -1;
      readNames(mesh, (v, at) => (group ? group.names[group.branch[m][v]] : heartName(raw, at)));
      skin.put(coat);
    });
    heart = facts;
    feeders.forEach((key, k) => {
      // Área de cada artéria: o ponto da parede mais claramente dela, virado para quem olha o passo do mapa.
      const [x, y, z] = outerTours.heart.steps.find((s) => s.tint === "territorios")!.view.dir, eye = new Vector3(x, y, z).normalize(), out = new Vector3(), home = new Vector3();
      let best = -1, mesh: Mesh | undefined, at = 0;
      for (const w of facts.walls) if (w.muscle) {
        const own = pieces[w.piece].mesh, normal = own.geometry.attributes.normal;
        for (let i = 0; i < w.weight.length / 3; i++) {
          if (w.weight[i * 3 + k] < 0.9) continue;
          const cut = w.near[i * 3 + k], s = (k ? facts.left : facts.right).sections[cut];
          const face = out.fromBufferAttribute(normal, i).transformDirection(own.matrixWorld).dot(eye);
          spot.fromBufferAttribute(own.geometry.attributes.position, i).applyMatrix4(own.matrixWorld);
          // Só a face de fora: a parede também tem o lado de dentro da câmara.
          if (out.dot(home.copy(spot).sub(center).normalize()) < 0.5) continue;
          const score = Math.min(0.75, face) + Math.min(0.012, Math.hypot(s.p.x - spot.x, s.p.y - spot.y, s.p.z - spot.z)) * 25;
          if (score > best) { best = score; mesh = own; at = i; }
        }
      }
      if (mesh) anchors.set(feederTint[key].area, anchorAt(mesh, at));
    });
    on.ready(true, true);
    paint();
  }
  async function wakeLungs() {
    const list = atlas.parts((raw) => lobePart.test(raw) || airPart.test(raw) || lungArtery.test(raw) || lungVein.test(raw) || /^left atrium$/i.test(raw));
    const has = list.some((p) => lungArtery.test(p.raw));
    if ((lungs && (!has || vessels)) || !list.some((p) => lobePart.test(p.raw)) || !list.some((p) => airPart.test(p.raw))) return;
    pieces = list;
    // Quando os vasos chegam depois, só eles entram na conta: os lobos e os brônquios já estão prontos.
    const late = lungs ? list.filter(({ raw }) => !lobePart.test(raw) && !airPart.test(raw)) : list;
    const facts: LungFacts = await factsOf("lungs", late);
    if (gone || (lungs && !has) || vessels) return;
    late.forEach(({ id, mesh, raw, layer }, i) => {
      if (/^left atrium$/i.test(raw) || coats.has(mesh)) return;
      const coat = coatOf(mesh, raw);
      roles.set(id, roleOf(organ, raw, layer));
      facts.along[i]?.forEach((a, v) => { coat.fixed[v * 3 + 2] = a; });
      coats.set(mesh, coat);
      readNames(mesh, () => lungName(raw));
      skin.put(coat);
    });
    if (!lungs) for (const { piece, near, gap } of facts.lobes) {
      const { mesh, raw } = list[piece], own = segmentsOf(raw), pick = { value: -1 }, n = near.length / 5, four = new Float32Array(n * 4), fifth = new Float32Array(n);
      for (let i = 0; i < n; i++) { for (let k = 0; k < 4; k++) four[i * 4 + k] = near[i * 5 + k]; fifth[i] = near[i * 5 + 4]; }
      mesh.geometry.setAttribute("outerNear", new BufferAttribute(four, 4));
      mesh.geometry.setAttribute("outerFifth", new BufferAttribute(fifth, 1));
      zones.push({ mesh, own, near, pick });
      const coat = coats.get(mesh)!;
      gap.forEach((d, v) => { coat.fixed[v * 3 + 2] = d; });
      skin.put(coat);
      const set: Zones = { colors: Array.from({ length: 5 }, (_, k) => new Color(segments[own[k] ?? own[0]].color)), on: zoneOn, pick, seam };
      mats.set("lobo:" + raw, skin.material(biologicalMaterial("#c08481", "lung", 7), 0, set));
    }
    if (!lungs) growStubs();
    lungs = true;
    vessels = has;
    on.ready(true, has);
    paint();
  }
  async function wakeKidneys() {
    const list = atlas.parts((raw) => kidneyPart.test(raw) || glandPart.test(raw) || urinePart.test(raw) || bladderPart.test(raw) || renalArtery.test(raw) || renalVein.test(raw) || trunkPart.test(raw) || iliacPart.test(raw));
    if (kidneys || !list.some((p) => kidneyPart.test(p.raw)) || !list.some((p) => renalVein.test(p.raw))) return;
    pieces = list;
    const v = new Vector3(), points = (mesh: Mesh) => Array.from({ length: mesh.geometry.attributes.position.count }, (_, i) => v.fromBufferAttribute(mesh.geometry.attributes.position, i).applyMatrix4(mesh.matrixWorld).clone());
    for (const { id, mesh, raw, layer } of [...list].sort((a, b) => +/[.]r$/i.test(a.raw) - +/[.]r$/i.test(b.raw))) {
      const coat = coatOf(mesh, raw), role = roleOf(organ, raw, layer), spots = points(mesh);
      roles.set(id, role);
      // Distância desde a raiz do vaso ou desde o rim: é ela que faz o sangue e a urina andarem para o lado certo.
      spots.forEach((p, i) => { coat.fixed[i * 3 + 2] = role === "urina" ? Math.max(0, 1.116 - p.y) + Math.max(0, 0.06 - Math.abs(p.x)) * 0.6 : role === "grande" ? Math.max(0, 1.211 - p.y) : Math.abs(p.x - (role === "veia" ? -0.009 : 0.008)); });
      if (role === "lobo") {
        const frame = kidneyFrame(spots), four = new Float32Array(spots.length * 4), fifth = new Float32Array(spots.length), near = new Float32Array(spots.length * 5), pick = { value: -1 };
        spots.forEach((p, i) => { const gaps = segmentGaps(frame, p); near.set(gaps, i * 5); four.set(gaps.slice(0, 4), i * 4); fifth[i] = gaps[4]; });
        mesh.geometry.setAttribute("outerNear", new BufferAttribute(four, 4));
        mesh.geometry.setAttribute("outerFifth", new BufferAttribute(fifth, 1));
        zones.push({ mesh, own: [0, 1, 2, 3, 4], near, pick });
        // Só o direito leva a gordura, para comparar os dois.
        if (/[.]r$/i.test(raw)) spots.forEach((p, i) => { coat.fixed[i * 3] = 1; coat.fixed[i * 3 + 1] = 0.0042 + 0.0011 * Math.sin(p.x * 420 + p.z * 260) * Math.sin(p.y * 380 + p.z * 210); });
        mats.set("lobo:" + raw, skin.material(biologicalMaterial("#93423a", "kidney", 7), 0, { colors: renalSegments.map((s) => new Color(s.color)), on: zoneOn, pick, seam }));
      }
      coats.set(mesh, coat);
      readNames(mesh, () => kidneyName(raw));
      skin.put(coat);
    }
    // Os três pontos estreitos de cada ureter: a saída da pelve, o cruzamento com os vasos ilíacos e a entrada na bexiga.
    const bladder = list.find((p) => bladderPart.test(p.raw)), vesselsBelow = list.filter((p) => iliacPart.test(p.raw)).flatMap((p) => points(p.mesh)), wall = bladder ? points(bladder.mesh) : [];
    for (const { mesh, raw } of list.filter((p) => /^ureter/i.test(p.raw))) {
      const own = points(mesh), nearest = (goals: Vector3[]) => { let least = Infinity, best = 0; own.forEach((p, i) => { for (const q of goals) { const d = p.distanceToSquared(q); if (d < least) { least = d; best = i; } } }); return best; };
      const highest = own.reduce((best, p, i) => (p.y > own[best].y ? i : best), 0), ends = [highest, ...(vesselsBelow.length ? [nearest(vesselsBelow)] : []), ...(wall.length ? [nearest(wall)] : [])];
      narrow.push({ mesh, near: own.map((p) => ends.some((i) => p.distanceTo(own[i]) < 0.0085)) });
      if (/[.]l$/i.test(raw) && ends.length === 3) ["Saída da pelve renal", "Cruzamento com os vasos ilíacos", "Entrada na bexiga"].forEach((name, k) => anchors.set(name, anchorAt(mesh, ends[k])));
    }
    kidneys = true;
    on.ready(true, true);
    paint();
  }
  const narrow: { mesh: Mesh; near: boolean[] }[] = [];
  /** As pontas cortadas do hilo, presas ao lobo por onde entram: giram junto com o pulmão. */
  const stubs: { name: string; mesh: Mesh; lobe: Mesh; lip: Anchor; r: number }[] = [];
  function growStubs() {
    for (const { side, kind, name, at, out, r } of hilum) {
      const lobe = pieces.find((p) => new RegExp("^superior lobe of " + (side === "r" ? "right" : "left"), "i").test(p.raw))!.mesh, radius = r / 1000, wall = radius * (kind === "arteria" ? 0.2 : kind === "ar" ? 0.24 : 0.14);
      const edge = [[radius, -0.014], [radius, 0.0052], [radius - wall * 0.3, 0.006], [radius - wall * 0.7, 0.006], [radius - wall, 0.0052], [radius - wall, 0.0034], [radius * 0.45, 0.0012], [0, 0.0008]].map(([x, y]) => new Vector2(x, y));
      const shape = new LatheGeometry(edge, 40), tone = new Float32Array(shape.attributes.position.count * 3), axis = new Vector3(...out).normalize();
      // Parede clara no corte e escura lá dentro, para o tubo parecer oco.
      const shades = [1, 1, 1.5, 1.5, 0.6, 0.2, 0.04, 0.03];
      for (let i = 0; i < tone.length / 3; i++) tone.fill(shades[i % edge.length], i * 3, i * 3 + 3);
      shape.setAttribute("color", new BufferAttribute(tone, 3));
      const mat = keep("ponta:" + kind, () => { const m = biologicalMaterial(kind === "ar" ? "#d8bf98" : kind === "arteria" ? "#3b74cf" : "#dd3f38", kind === "ar" ? "valve" : "vessel", 7); m.vertexColors = true; return m; });
      const mesh = new Mesh(shape, mat), home = mm(...at);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.visible = false;
      const back = lobe.matrixWorld.clone().invert(), place = new Matrix4().compose(home, new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), axis), new Vector3(1, 1, 1));
      mesh.applyMatrix4(place.premultiply(back));
      lobe.add(mesh);
      const side3 = new Vector3(0, 0, 1).cross(axis).normalize();
      stubs.push({ name, mesh, lobe, r: radius, lip: { mesh: lobe, at: home.clone().addScaledVector(axis, 0.006).addScaledVector(side3, radius * 0.86).applyMatrix4(back), out: axis.clone().transformDirection(back) } });
    }
  }
  /** Chamado quando chegam arquivos do modelo. */
  function sync() {
    if (organ === "heart") {
      if (heart || pieces.length) return;
      const list = atlas.parts((raw, layer) => layer === "vascular" && (heartPiece(raw) || coronaryPart(raw) || cardiacVein(raw)));
      // As paredes e as coronárias chegam no mesmo arquivo.
      if (list.filter((p) => wallPart.test(p.raw)).length === 4) { pieces = list; void wakeHeart(); }
    } else if (organ === "kidneys") void wakeKidneys();
    else void wakeLungs();
    anchors.forEach((a, name) => { if (!a) anchors.delete(name); });
  }

  // ---- Cores e destaques ----
  function paint() {
    const lit = new Set(step.lit), territory = step.tint === "territorios", clogged = step.tool === "entupir" && !!block;
    const pickFeeder = feeders.find((f) => feederTint[f].area === chosen?.name) ?? (territory ? feeder : null);
    for (const [mesh, coat] of coats) {
      const role = roles.get(mesh.userData.atlasId as string) ?? "nada", list = who.get(mesh)!, solid = role === "parede" || role === "lobo";
      const chamber = step.tint === "camaras" && role === "parede" ? linear(chamberTint(coat.raw)) : step.tint === "lobos" && role === "lobo" ? linear(lobeTint(coat.raw)) : null;
      for (let i = 0; i < list.length; i++) {
        const name = said[list[i]];
        let mood = 1;
        if (chosen && !pickFeeder && said.includes(chosen.name)) mood = name === chosen.name ? (solid ? 1.35 : 1.9) : lit.size && !lit.has(name) && !solid ? 0 : solid ? 0.5 : 0.35;
        else if (lit.size) mood = lit.has(name) ? 1.35 : solid ? 0.55 : 0;
        coat.mood[i * 2] = mood;
        const t = i * 4;
        coat.tint[t + 3] = 0;
        if (chamber) { coat.tint.set(chamber, t); coat.tint[t + 3] = role === "lobo" ? 0.6 : 0.62; }
      }
    }
    if (heart) {
      if (territory || pickFeeder) {
        const tones = feeders.map((f) => linear(feederTint[f].color)), only = pickFeeder ? feeders.indexOf(pickFeeder) : -1;
        for (const { piece, weight } of heart.walls) {
          const coat = coats.get(pieces[piece].mesh)!;
          for (let i = 0; i < weight.length / 3; i++) {
            const [a, b, c] = [weight[i * 3], weight[i * 3 + 1], weight[i * 3 + 2]];
            for (let k = 0; k < 3; k++) coat.tint[i * 4 + k] = tones[0][k] * a + tones[1][k] * b + tones[2][k] * c;
            coat.tint[i * 4 + 3] = only < 0 ? 0.78 : 0.86 * weight[i * 3 + only];
            coat.mood[i * 2] = only < 0 ? 1 : 0.35 + 0.8 * weight[i * 3 + only];
          }
        }
        // Cada artéria recebe a cor da sua área.
        for (const [side, w] of [["right", heart.right], ["left", heart.left]] as const) w.own.forEach((piece, m) => {
          const coat = coats.get(pieces[piece].mesh)!, owner = new Map<number, number>();
          w.sections.forEach((s, k) => owner.set(s.branch, heart!.owner[side][k]));
          w.branch[m].forEach((b, i) => {
            const k = side === "right" ? 0 : owner.get(b) ?? -1;
            if (k < 0) return;
            coat.tint.set(tones[k].map((q) => q * 0.72), i * 4);
            coat.tint[i * 4 + 3] = 0.9;
            coat.mood[i * 2] = only < 0 || only === k ? 1.25 : 0.3;
          });
        });
      }
      starve(heart, pieces.map((p) => coats.get(p.mesh)!), clogged ? block : null);
      blocked = undefined;
      if (clogged) {
        // A placa: uma mancha amarelada fechando a artéria no ponto escolhido.
        const { woody, section } = blockSpot(heart, block!), chain = heart.range[block!.artery].chain, tone = linear("#f2d071"), home = new Vector3(section.p.x, section.p.y, section.p.z);
        let far = -Infinity;
        woody.own.forEach((piece, m) => {
          const { mesh } = pieces[piece], coat = coats.get(mesh)!, pos = mesh.geometry.attributes.position;
          woody.along[m].forEach((a, i) => {
            if (!chain.has(woody.branch[m][i]) || Math.abs(a - block!.at) > 0.0032) return;
            spot.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
            if (spot.distanceTo(home) > 0.007) return;
            coat.tint.set(tone, i * 4); coat.tint[i * 4 + 3] = 1;
            coat.mood[i * 2] = 1.6; coat.mood[i * 2 + 1] = 0;
            const out = spot.distanceTo(center);
            if (out > far) { far = out; blocked = anchorAt(mesh, i); }
          });
        });
      }
    }
    if (step.tint === "estreitos") for (const { mesh, near } of narrow) {
      const coat = coats.get(mesh)!, tone = linear("#2fd08f");
      near.forEach((on, i) => { if (on) { coat.tint.set(tone, i * 4); coat.tint[i * 4 + 3] = 0.95; coat.mood[i * 2] = 1.7; } });
    }
    zoneOn.value = step.tint === "segmentos" && filter === "tudo" ? 1 : 0;
    const wanted = chosen ? parcels.findIndex((s) => s.name === chosen!.name) : -1;
    for (const z of zones) z.pick.value = wanted < 0 ? -1 : z.own.includes(wanted) ? z.own.indexOf(wanted) : 9;
    for (const { mesh } of stubs) mesh.visible = step.open === "livro" && filter === "tudo";
    skin.goal.fat = fat ? 1 : 0;
    skin.goal.flow = step.flow && !still ? 1 : 0;
    skin.wake();
    atlas.wear(dress, organ === "heart" ? 0.1 : 0.2);
    calm = 0;
  }

  // ---- Pulmões que se abrem ou se separam ----
  type Leaf = { mesh: Mesh; rest: Matrix4; side: "r" | "l"; apart: Vector3 };
  const leaves = new Map<Mesh, Leaf>(), pose = { livro: 0, lobos: 0 }, turn = new Matrix4(), shift = new Matrix4();
  const book = (side: "r" | "l", k: number, out: Matrix4) => {
    const s = side === "r" ? -1 : 1;
    // O pulmão gira em torno do próprio meio até mostrar a face que olha para o coração, e se afasta um pouco.
    return out.makeTranslation(s * (0.067 + 0.034 * k), 0, 0.01).multiply(turn.makeRotationY(s * 1.5 * k)).multiply(shift.makeTranslation(-s * 0.067, 0, -0.01));
  };
  function arrange() {
    for (const { mesh, raw } of organ === "lungs" ? pieces : []) {
      if (leaves.has(mesh) || /^(trachea|pulmonary trunk|bifurcation of pulmonary trunk|left atrium)$/i.test(raw)) continue;
      mesh.updateMatrix();
      leaves.set(mesh, { mesh, rest: mesh.matrix.clone(), side: sideOf(raw), apart: new Vector3(...apartOf(raw)).divideScalar(1000) });
    }
  }
  const swing = new Matrix4();
  function movePose(dt: number) {
    // Antes das contas prontas nada sai do lugar: elas são feitas com os pulmões como ficam no corpo.
    if (!lungs) return false;
    const want = { livro: +(step.open === "livro" && filter === "tudo"), lobos: +(step.open === "lobos" && filter === "tudo") };
    let busy = false;
    for (const key of ["livro", "lobos"] as const) {
      const d = want[key] - pose[key];
      if (!d) continue;
      busy = true;
      pose[key] = still || Math.abs(d) < 0.004 ? want[key] : pose[key] + d * (1 - Math.exp(-dt * 4.2));
    }
    if (!busy) return false;
    arrange();
    // Com os lobos afastados, o corte já se vê, e a face de dentro não escurece.
    seam.value = 1 - pose.lobos;
    for (const { mesh, rest, side, apart } of leaves.values()) {
      mesh.matrixAutoUpdate = false;
      mesh.matrix.copy(rest).premultiply(shift.makeTranslation(apart.x * pose.lobos, apart.y * pose.lobos, apart.z * pose.lobos)).premultiply(book(side, pose.livro, swing));
      mesh.updateMatrixWorld(true);
    }
    atlas.outline(1 - 0.72 * Math.max(pose.livro, pose.lobos));
    atlas.shade();
    return true;
  }

  // ---- Nomes na superfície ----
  const anchors = new Map<string, Anchor | null>(), open = new Map<string, number>(), seen = new Map<string, boolean>();
  const labels = deepLabels(host, (name) => choose({ name }));
  const center = organ === "heart" ? mm(24, -14, 27) : organ === "kidneys" ? mm(0, -196, -12) : mm(0, 0, 0);
  const anchorAt = (mesh: Mesh, i: number): Anchor => ({
    mesh, at: new Vector3().fromBufferAttribute(mesh.geometry.attributes.position, i), out: new Vector3().fromBufferAttribute(mesh.geometry.attributes.normal, i),
  });
  /** O ponto da malha perto do lugar pedido, no lado de fora da peça. */
  function anchorOf(name: string): Anchor | null {
    const stub = step.open === "livro" && stubs.find((s) => s.name === name);
    if (stub) return stub.lip;
    // Visto de costas, o nome aponta para a face de trás da mesma peça.
    const spot = step.points?.[name], key = spot ? step.id + ":" + name : name;
    if (anchors.has(key)) return anchors.get(key)!;
    const word = spot ? { ...words[name], at: spot } : words[name];
    let found: Anchor | null = null;
    if (word?.at && word.on) {
      const goal = mm(...word.at), away = goal.clone().sub(organ === "heart" ? center : organ === "kidneys" ? mm(Math.abs(word.at[0]) < 26 ? 0 : word.at[0] < 0 ? -60 : 62, word.at[1], -16) : mm(word.at[0] < 0 ? -68 : 68, 0, 5)).normalize(), v = new Vector3(), n = new Vector3(), near: { mesh: Mesh; i: number; d: number; face: number }[] = [];
      const wanted = word.face && new Vector3(...word.face).normalize();
      let least = Infinity;
      for (const { mesh, id, raw, layer } of atlas.parts((raw) => word.on!.test(raw))) {
        if (roleOf(organ, raw, layer) === "nada") continue;
        const { position, normal } = mesh.geometry.attributes, rest = leaves.get(mesh)?.rest ?? mesh.matrixWorld;
        roles.set(id, roleOf(organ, raw, layer));
        for (let i = 0; i < position.count; i++) {
          const d = v.fromBufferAttribute(position, i).applyMatrix4(rest).distanceTo(goal);
          if (d > least + 0.0025) continue;
          if (normal) n.fromBufferAttribute(normal, i).transformDirection(rest);
          if (wanted && n.dot(wanted) < 0.8) continue;
          least = Math.min(least, d);
          near.push({ mesh, i, d, face: wanted ? 0 : n.dot(away) });
        }
      }
      const best = near.filter((q) => q.d <= least + 0.0025).sort((p, q) => q.face - p.face)[0];
      if (best) found = anchorAt(best.mesh, best.i);
    }
    anchors.set(key, found);
    return found;
  }
  /** Nos segmentos, o nome fica no meio da parte dele que está virada para quem olha. */
  const eye = new Vector3(), face = new Vector3();
  function zoneAnchors() {
    // Os dois rins têm os mesmos segmentos: os nomes ficam no esquerdo, que é o que o passo mostra.
    for (const z of organ === "kidneys" ? zones.slice(0, 1) : zones) {
      const { normal, position } = z.mesh.geometry.attributes, best = z.own.map(() => ({ i: -1, score: 0.004 }));
      const dir = face.copy(eye).sub(center).normalize().clone();
      for (let i = 0; i < position.count; i++) {
        let least = 9, next = 9, own = 0;
        for (let k = 0; k < z.own.length; k++) { const d = z.near[i * 5 + k]; if (d < least) { next = least; least = d; own = k; } else if (d < next) next = d; }
        const front = face.fromBufferAttribute(normal, i).transformDirection(z.mesh.matrixWorld).dot(dir);
        if (front < 0.3) continue;
        const score = Math.min(0.03, next - least) * Math.min(1, front * 1.5);
        if (score > best[own].score) best[own] = { i, score };
      }
      z.own.forEach((id, k) => {
        const { name } = parcels[id], old = anchors.get(name);
        // Enquanto o ponto antigo ainda serve, o nome não muda de lugar.
        if (old && best[k].i >= 0 && face.copy(old.out).transformDirection(old.mesh.matrixWorld).dot(dir) > 0.45) return;
        anchors.set(name, best[k].i < 0 ? null : anchorAt(z.mesh, best[k].i));
      });
    }
  }
  let calm = 0, turnAt = 0, zoned = 9, lastPose: number[] = [];
  const world = new Vector3(), out = new Vector3();
  function drawNames(dt: number) {
    const now = atlas.pose(), moved = now.some((q, i) => Math.abs(q - (lastPose[i] ?? 9)) > 1e-5);
    lastPose = now;
    calm = moved ? 0 : calm + dt;
    eye.set(now[0], now[1], now[2]);
    const parts = step.tint === "segmentos" && filter === "tudo";
    zoned += dt;
    if (parts && zoned > 0.3 && calm < 0.6) { zoned = 0; zoneAnchors(); }
    const own = parts ? parcels.map((s) => s.name) : step.names, list = [...new Set([...(chosen ? [chosen.name] : []), ...(blocked ? [blockName] : []), ...own])];
    const w = canvas.clientWidth, h = canvas.clientHeight, spots: Spot[] = [], live: { name: string; a: Anchor }[] = [], middle = (atlas.place(center)?.x ?? 0.5) * w;
    for (const name of list) {
      const a = name === blockName ? blocked : name === chosen?.name && touched && !own.includes(name) ? touched : anchorOf(name);
      if (!a?.mesh.visible) continue;
      world.copy(a.at).applyMatrix4(a.mesh.matrixWorld);
      const at = atlas.place(world);
      if (!at) continue;
      live.push({ name, a });
      // O nome sai para fora do órgão: à esquerda o que está à esquerda, à direita o que está à direita.
      spots.push({ name, x: at.x * w, y: at.y * h, open: open.get(name) ?? 0, side: at.x * w < middle ? -1 : 1 });
    }
    // Um ou dois nomes por quadro: há outra peça na frente?
    for (let k = 0; k < Math.min(2, live.length); k++) {
      const { name, a } = live[turnAt++ % live.length];
      world.copy(a.at).applyMatrix4(a.mesh.matrixWorld);
      const front = out.copy(a.out).transformDirection(a.mesh.matrixWorld).dot(face.copy(eye).sub(world).normalize());
      seen.set(name, front > -0.1 && atlas.clear(world, 0.0035));
    }
    for (const { name } of live) { const was = open.get(name) ?? 0; open.set(name, was + ((seen.get(name) ? 1 : 0) - was) * Math.min(1, dt * 9)); }
    labels.update(names ? spots : [], area, w < 700 ? (parts ? 7 : 5) : 9, 1, dt, covers);
  }

  // ---- Toque ----
  function nameAt(hit: NonNullable<ReturnType<Atlas["touch"]>>): string | undefined {
    const z = step.tint === "segmentos" && zones.find((q) => q.mesh === hit.mesh);
    if (z) { let least = 9, own = 0; for (let k = 0; k < z.own.length; k++) if (z.near[hit.vertex * 5 + k] < least) { least = z.near[hit.vertex * 5 + k]; own = k; } return parcels[z.own[own]].name; }
    if (step.tint === "territorios" && heart) {
      const w = heart.walls.find((q) => pieces[q.piece].mesh === hit.mesh);
      if (w) { const [a, b, c] = [0, 1, 2].map((k) => w.weight[hit.vertex * 3 + k]); return feederTint[feeders[a >= b && a >= c ? 0 : b >= c ? 1 : 2]].area; }
    }
    const list = who.get(hit.mesh);
    if (list) return said[list[hit.vertex]] || undefined;
    if (roles.get(hit.id) !== "vizinho") return undefined;
    return organ === "lungs" ? lungName(hit.raw) ?? "Coração" : undefined;
  }
  const thin = (hit: ReturnType<Atlas["touch"]>) => !!hit && ["arteria", "veia", "ar", "urina"].includes(roles.get(hit.id) ?? "");
  function touch(cx: number, cy: number, coarse: boolean) {
    const b = canvas.getBoundingClientRect(), at = (x: number, y: number) => atlas.touch(((x - b.left) / b.width) * 2 - 1, 1 - ((y - b.top) / b.height) * 2);
    let hit = at(cx, cy);
    // Vaso é fino: vale também tocar bem ao lado dele. No entupimento, o que se procura é artéria.
    const good = step.tool === "entupir" ? (h: typeof hit) => !!h && roles.get(h.id) === "arteria" : thin;
    for (const r of coarse ? [8, 15] : [5]) for (let k = 0; k < 8 && !good(hit); k++) { const near = at(cx + Math.cos(k * 0.785) * r, cy + Math.sin(k * 0.785) * r); if (good(near)) hit = near; }
    if (step.open === "livro" && filter === "tudo") {
      const x = cx - b.left, y = cy - b.top, near = stubs.map((s) => { const q = atlas.place(world.copy(s.lip.at).applyMatrix4(s.lobe.matrixWorld)); return { s, d: q ? Math.hypot(q.x * b.width - x, q.y * b.height - y) : 1e9 }; }).sort((p, q) => p.d - q.d)[0];
      if (near && near.d < 10 + (near.s.r * 2 * b.height) / atlas.height()) { choose({ name: near.s.name }, near.s.lip); return; }
    }
    if (!hit) { choose(); return; }
    if (step.tool === "entupir" && heart) {
      const i = pieces.findIndex((p) => p.mesh === hit!.mesh);
      for (const [side, w] of [["right", heart.right], ["left", heart.left]] as const) {
        const m = w.own.indexOf(i);
        if (m < 0) continue;
        const branch = w.branch[m][hit.vertex], along = w.along[m][hit.vertex], cut = w.sections.findIndex((s) => s.branch === branch), owner = side === "right" ? 0 : heart.owner.left[cut];
        const artery = feeders[owner < 0 ? 1 : owner], lane = heart.range[artery], leave = lane.leave.vertex[m][hit.vertex];
        on.block({ artery, at: Math.min(lane.to - 0.004, Math.max(owner < 0 ? 0.006 : lane.from, Number.isFinite(leave) ? leave : along)) });
        return;
      }
    }
    const name = nameAt(hit);
    if (!name) { choose(); return; }
    const { id, raw, title, layer, mesh, vertex } = hit;
    choose({ name, part: { id, raw, title, layer } }, anchorAt(mesh, vertex));
  }
  function choose(next?: Picked, anchor?: Anchor) {
    if (next && next.name === blockName) return;
    chosen = next && !(next.name === chosen?.name && !anchor) ? next : undefined;
    // Pelo nome, a peça é a que ele aponta.
    if (chosen && !chosen.part) {
      const mesh = anchorOf(chosen.name)?.mesh, own = mesh && atlas.parts(() => true).find((p) => p.mesh === mesh);
      if (own) chosen = { name: chosen.name, part: { id: own.id, raw: own.raw, title: own.title, layer: own.layer } };
    }
    touched = chosen && anchor;
    labels.choose(chosen?.name);
    on.choose(chosen);
    paint();
  }
  let press: { x: number; y: number; at: number; moved: boolean; name?: string } | undefined, carried: string | undefined;
  /** O zoom entrou numa peça: o órgão fica montado, mas o toque não é dele. */
  let resting = false;
  const fingers = new Set<number>();
  function down(e: PointerEvent) {
    if (e.isPrimary) fingers.clear();
    fingers.add(e.pointerId);
    press = fingers.size === 1 && e.button === 0 ? { x: e.clientX, y: e.clientY, at: performance.now(), moved: false, name: carried } : undefined;
  }
  function move(e: PointerEvent) { if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 7) press.moved = true; }
  function lift(e: PointerEvent) {
    fingers.delete(e.pointerId);
    const tap = press;
    press = undefined;
    if (resting || e.type !== "pointerup" || !tap || tap.moved || performance.now() - tap.at > 600) return;
    if (tap.name) choose({ name: tap.name }); else touch(e.clientX, e.clientY, e.pointerType !== "mouse");
  }
  const tagOf = (e: Event) => (e.target as HTMLElement).closest?.(".dz-name");
  /** Dedo ou roda em cima de um nome: o gesto continua no órgão, como se o nome não estivesse ali. */
  function relay(e: PointerEvent) {
    const tag = tagOf(e);
    if (!tag) return;
    carried = tag.textContent ?? undefined;
    canvas.dispatchEvent(new PointerEvent(e.type, e));
    carried = undefined;
    canvas.setPointerCapture(e.pointerId);
  }
  function relayWheel(e: WheelEvent) { if (tagOf(e)) { e.preventDefault(); canvas.dispatchEvent(new WheelEvent(e.type, e)); } }
  host.addEventListener("pointerdown", relay);
  host.addEventListener("wheel", relayWheel, { passive: false });
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", lift);
  canvas.addEventListener("pointercancel", lift);

  const look = ({ dir, mid, high, wide }: View, seconds: number) => atlas.aim({ center: mm(...mid), height: high / 1000, width: (wide ?? high) / 1000, dir: new Vector3(...dir) }, seconds);
  atlas.need("vascular");
  sync();
  atlas.wear(dress, organ === "heart" ? 0.1 : 0.2);
  atlas.loop((dt) => {
    const colours = skin.tick(dt, still), leaf = movePose(dt), flowing = skin.goal.flow > 0;
    if (flowing) skin.run(dt * 0.9);
    // Com as peças andando, os nomes ainda precisam ser conferidos de novo.
    if (leaf) calm = 0;
    if (!resting) drawNames(dt);
    return colours || leaf || flowing || calm < 1.2;
  });
  return {
    sync,
    /** Vai a um passo: câmera, cores, nomes e o que aparece. */
    go(next: Step, seconds = 1.15) {
      step = next; filter = next.filter ?? "tudo"; fat = next.fat !== false; chosen = undefined; touched = undefined;
      labels.choose(); open.clear(); seen.clear(); zoned = 9;
      if (next.with?.includes("costelas")) atlas.need("skeletal");
      if (next.with?.includes("musculos")) atlas.need("muscular");
      if (organ === "kidneys" || next.with?.includes("pulmoes") || next.with?.includes("pleura")) atlas.need("organs");
      paint();
      look(next.view, seconds);
    },
    filter(next: Filter) { filter = next; paint(); atlas.draw(); },
    fat(next: boolean) { fat = next; paint(); atlas.draw(); },
    /** Mostra a área de uma artéria só, e vira o coração para o lado dela. */
    feed(next: Feeder | null, turnTo = true) { feeder = next; paint(); if (turnTo) look(next ? feederView[next] : step.view, 1); atlas.draw(); },
    /** Entope a artéria num ponto; com `follow`, o coração vira para mostrar esse ponto. */
    block(next: Block | null, follow = false) {
      block = next;
      paint();
      if (next && follow && heart) {
        const { p } = blockSpot(heart, next).section, out = new Vector3(p.x, p.y, p.z).sub(center).normalize(), view = feederView[next.artery], dir = new Vector3(...view.dir).normalize();
        // O fim da coronária direita fica embaixo e atrás: ali vale a vista do ramo interventricular posterior.
        if (out.dot(dir) < 0.1) look(outerTours.heart.steps.find((s) => s.id === "posterior")!.view, 0.9);
        else { dir.addScaledVector(out, 1.1); look({ ...view, dir: [dir.x, dir.y, dir.z] }, 0.9); }
      }
      atlas.draw();
    },
    /** Onde o entupimento pode andar, em metros desde a aorta, e até onde ainda é o tronco comum. */
    range: (artery: Feeder) => heart && { from: artery === "direita" ? 0.004 : 0.006, to: heart.range[artery].to - 0.004, trunk: artery === "direita" ? 0 : heart.range[artery].from },
    names(show: boolean) { names = show; calm = 0; atlas.draw(); },
    rest(next: boolean) { resting = next; calm = 0; atlas.draw(); },
    choose: (next?: Picked) => choose(next),
    room(next: Area, taken: Box[]) { area = next; covers = taken; calm = 0; atlas.draw(); },
    dispose() {
      gone = true;
      host.removeEventListener("pointerdown", relay);
      host.removeEventListener("wheel", relayWheel);
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", lift);
      canvas.removeEventListener("pointercancel", lift);
      atlas.loop(null);
      for (const { mesh } of leaves.values()) { mesh.matrixAutoUpdate = true; mesh.updateMatrix(); mesh.updateMatrixWorld(true); }
      atlas.wear(null);
      labels.dispose();
      for (const { mesh, lobe } of stubs) { lobe.remove(mesh); mesh.geometry.dispose(); }
      for (const { mesh } of zones) for (const name of ["outerNear", "outerFifth"]) mesh.geometry.deleteAttribute(name);
      skin.dispose();
      for (const mat of mats.values()) mat.dispose();
    },
  };
}
export type OuterStage = ReturnType<typeof outerStage>;
