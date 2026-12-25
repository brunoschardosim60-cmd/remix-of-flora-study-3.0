import { Matrix4, Vector3 } from "three";
import { chainTo, leavesOf, treeOf, type Section, type Tree } from "./outerTree";
import type { Coat } from "./outerSkin";

/** As três artérias que dividem o músculo do coração entre si. */
export const feeders = ["direita", "anterior", "circunflexa"] as const;
export type Feeder = typeof feeders[number];
export type Block = { artery: Feeder; at: number };
/** Uma peça do modelo só em números, para as contas rodarem fora da tela. */
export type Shape = { raw: string; position: Float32Array; index: Uint32Array | null; matrix: number[] };

/** Ponto do corpo em milímetros (origem 1,30 m acima dos pés, como em `coronaryPath`). */
export const mm = (x: number, y: number, z: number) => new Vector3(x / 1000, 1.3 + y / 1000, z / 1000);
export const heartMiddle = mm(24, -14, 27);

export const wallPart = /^(left|right) (atrium|ventricle)$/i;
const rightTree = /^(right coronary artery|branches of right coronary artery|right inferolateral branch of right coronary artery|posterior interventricular artery)$/i;
const leftTree = /^(left coronary artery|anterior interventricular artery|circumflex artery of heart|septal branches of anterior interventricular artery)$/i;
const veinTree = /^(great cardiac vein|middle cardiac vein|small cardiac vein|inferior vein of left ventricle.*|coronary sinus)$/i;
const frontVeins = /^anterior cardiac veins$/i;
/** Os três ramos do arco da aorta. Aqui eles são só o começo, cortados na mesma altura, como numa peça de anatomia. */
export const archBranch = /^(brachiocephalic trunk|left common carotid artery|left subclavian artery)$/i;
export const archCut = 1.408;
/** Onde a artéria pulmonar esquerda é cortada, logo depois da raiz: o normal do corte e a distância dele. */
export const lungCut = { normal: [-0.6, 0.8, 0], constant: 0.0396 - 0.8 * 1.344 } as const;
export const greatPart = /^(ascending aorta|aortic arch|brachiocephalic trunk|left common carotid artery|left subclavian artery|pulmonary trunk|bifurcation of pulmonary trunk|(left|right) pulmonary artery|(left|right) (superior|inferior) pulmonary vein|superior vena cava|inferior vena cava \(thoracic part\))$/i;
export const coronaryPart = (raw: string) => rightTree.test(raw) || leftTree.test(raw);
export const cardiacVein = (raw: string) => veinTree.test(raw) || frontVeins.test(raw);

/** Nome de cada ramo, achado por um ponto do modelo por onde ele passa. Ramo sem nome próprio herda o do ramo em que nasce. */
const named: [name: string, raw: RegExp, at: [number, number, number]][] = [
  ["Artéria coronária direita", /^right coronary artery$/i, [-18, -22, 61]],
  ["Ramos para o ventrículo direito", /^right coronary artery$/i, [21, 19, 69]],
  ["Ramos para o ventrículo direito", /^branches of right/i, [27, -5, 80]],
  ["Ramo marginal direito", /^branches of right/i, [15, -53, 59]],
  ["Ramo marginal direito", /^right coronary artery$/i, [11, -52, 57]],
  ["Ramo posterolateral direito", /inferolateral/i, [56, -57, 11]],
  ["Ramo interventricular posterior", /^posterior interventricular/i, [31, -59, 38]],
  ["Tronco da coronária esquerda", /^left coronary artery$/i, [29, 27, 23]],
  ["Ramo interventricular anterior", /^anterior interventricular/i, [55, -12, 66]],
  ["Ramos diagonais", /^anterior interventricular/i, [65, -31, 73]],
  ["Ramos diagonais", /^anterior interventricular/i, [62, -46, 71]],
  ["Ramos para o ventrículo direito", /^anterior interventricular/i, [49, -5, 70]],
  ["Ramos para o ventrículo direito", /^anterior interventricular/i, [46, -22, 77]],
  ["Ramos septais", /^septal branches/i, [51, -27, 65]],
  ["Ramos septais", /^septal branches/i, [50, -11, 60]],
  ["Ramos septais", /^septal branches/i, [49, 5, 51]],
  ["Ramo circunflexo", /^circumflex/i, [56, -19, -9]],
  ["Veia cardíaca magna", /^great cardiac/i, [55, 7, 49]],
  ["Veia cardíaca média", /^middle cardiac/i, [34, -58, 37]],
  ["Veia cardíaca parva", /^small cardiac/i, [-20, -30, 55]],
  ["Seio coronário", /^coronary sinus$/i, [23, -37, -9]],
  ["Veia posterior do ventrículo esquerdo", /^inferior vein of left ventricle/i, [64, -51, 9]],
  ["Veia posterior do ventrículo esquerdo", /^inferior vein of left ventricle/i, [74, -31, 10]],
];
/** Nas paredes e nos grandes vasos, o nome sai da peça e, nos átrios e na ponta, também do lugar tocado (em milímetros). */
export function heartName(raw: string, at?: { x: number; y: number; z: number }): string | undefined {
  if (/^right atrium$/i.test(raw)) return at && at.y > 14 && at.z > 34 ? "Aurícula direita" : "Átrio direito";
  if (/^left atrium$/i.test(raw)) return at && at.x > 42 ? "Aurícula esquerda" : "Átrio esquerdo";
  if (/ventricle$/i.test(raw)) return at && at.x > 62 && at.y < -46 ? "Ápice" : /^right/i.test(raw) ? "Ventrículo direito" : /^left/i.test(raw) ? "Ventrículo esquerdo" : undefined;
  if (/^ascending aorta$/i.test(raw)) return "Aorta ascendente";
  if (/^aortic arch$/i.test(raw)) return "Arco da aorta";
  if (/^brachiocephalic trunk$/i.test(raw)) return "Tronco braquiocefálico";
  if (/^left common carotid artery$/i.test(raw)) return "Carótida comum esquerda";
  if (/^left subclavian artery$/i.test(raw)) return "Subclávia esquerda";
  if (/pulmonary trunk/i.test(raw)) return "Tronco pulmonar";
  if (/pulmonary artery$/i.test(raw)) return "Artérias pulmonares";
  if (/pulmonary vein$/i.test(raw)) return "Veias pulmonares";
  if (/^superior vena cava$/i.test(raw)) return "Veia cava superior";
  if (/^inferior vena cava/i.test(raw)) return "Veia cava inferior";
  if (frontVeins.test(raw)) return "Veias cardíacas anteriores";
  return undefined;
}

/** Um grupo de vasos lido do modelo: as peças dele (pela ordem recebida), os cortes e o nome de cada ramo. */
export type Woody = { own: number[]; names: string[]; sections: Section[]; along: Float32Array[]; branch: Int32Array[] };
/** Quem alimenta cada ponto da parede: o peso de cada artéria e o corte dela mais próximo. */
export type Wall = { piece: number; muscle: boolean; weight: Float32Array; near: Int32Array };
export type HeartFacts = {
  /** Por peça, na ordem recebida: gordura, relevo da gordura e distância desde a raiz do vaso. */
  fixed: Float32Array[];
  walls: Wall[];
  right: Woody; left: Woody; veins: Woody;
  /** Artéria de cada corte: 0 direita, 1 anterior, 2 circunflexa, -1 tronco comum das duas da esquerda. */
  owner: { right: Int8Array; left: Int8Array };
  /** Começo e fim de cada artéria, em metros desde a aorta, e onde cada ponto se separa dela. */
  range: Record<Feeder, { from: number; to: number; leave: { vertex: Float32Array[]; section: Float32Array }; chain: Set<number> }>;
};

const smooth = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
export const pause = () => new Promise<void>((done) => setTimeout(done, 0));
export const tubeOf = (s: Shape) => ({ position: s.position, index: s.index, matrix: new Matrix4().fromArray(s.matrix) });

function nameBranches(tree: Tree, raws: string[]) {
  const names: string[] = tree.branches.map(() => "");
  for (const [name, raw, at] of named) {
    let best = -1, d = 0.012;
    for (const s of tree.sections) {
      if (!raw.test(raws[s.mesh])) continue;
      const far = s.p.distanceTo(mm(...at));
      if (far < d) { d = far; best = s.branch; }
    }
    if (best >= 0) names[best] = name;
  }
  const full = (b: number, seen = 0): string => names[b] || (tree.branches[b].parent < 0 || seen > 30 ? "" : full(tree.branches[b].parent, seen + 1));
  return names.map((_, b) => full(b));
}

/** Lê o coração inteiro uma vez: árvores de vasos, quem alimenta cada ponto da parede e onde fica a gordura. */
export async function heartFacts(shapes: Shape[]): Promise<HeartFacts> {
  const fixed = shapes.map((s) => new Float32Array(s.position.length));
  type Read = Woody & { tree: Tree };
  const read = (re: RegExp, root: Vector3): Read => {
    const own = shapes.map((_, i) => i).filter((i) => re.test(shapes[i].raw)), tree = treeOf(own.map((i) => tubeOf(shapes[i])), root);
    own.forEach((i, m) => tree.along[m].forEach((a, v) => { fixed[i][v * 3 + 2] = Number.isFinite(a) ? a : 0; }));
    return { own, tree, names: nameBranches(tree, own.map((i) => shapes[i].raw)), sections: tree.sections, along: tree.along, branch: tree.branch };
  };
  const right = read(rightTree, mm(5, 31, 41));
  await pause();
  const left = read(leftTree, mm(22, 29, 21));
  await pause();
  const veins = read(veinTree, mm(-1, -29, 11));
  // As veias da frente têm a sua própria chegada, direto no átrio direito.
  read(frontVeins, mm(-14, -6, 64));
  await pause();

  // De quem é cada corte da árvore esquerda: segue o ramo até a interventricular ou a circunflexa.
  const root = (tree: Tree, branch: number, stop: (b: number) => boolean) => { let b = branch; for (let i = 0; i < 40 && b >= 0 && !stop(b); i++) b = tree.branches[b].parent; return b; };
  const trunkOf = (w: Read, name: string, raw: RegExp) => w.tree.branches.map((b, i) => ({ b, i })).filter(({ b, i }) => w.names[i] === name && raw.test(shapes[w.own[b.mesh]].raw))
    .sort((a, b) => w.sections.filter((s) => s.branch === b.i).length - w.sections.filter((s) => s.branch === a.i).length)[0]?.i ?? -1;
  const rca = trunkOf(right, "Artéria coronária direita", /^right coronary artery$/i);
  const lad = trunkOf(left, "Ramo interventricular anterior", /^anterior interventricular/i), cx = trunkOf(left, "Ramo circunflexo", /^circumflex/i);
  const owner = {
    right: new Int8Array(right.sections.length),
    left: Int8Array.from(left.sections, (s) => { const b = root(left.tree, s.branch, (k) => k === lad || k === cx); return b === lad ? 1 : b === cx ? 2 : -1; }),
  };
  const reach = (w: Read, end: number, owned: (k: number) => boolean) => {
    const chain = chainTo(w.tree, end), sections = w.sections.filter((s, k) => s.branch === end && owned(k));
    return { from: Math.min(...sections.map((s) => s.along)), to: Math.max(...sections.map((s) => s.along)), leave: leavesOf(w.tree, chain), chain };
  };
  const range = {
    direita: reach(right, rca, () => true),
    anterior: reach(left, lad, (k) => owner.left[k] === 1),
    circunflexa: reach(left, cx, (k) => owner.left[k] === 2),
  };
  // Os dois ramos da esquerda nascem colados: cada um só começa onde o outro já se separou. Antes disso é o tronco.
  const split = Math.max(0, ...left.sections.map((_, k) => (owner.left[k] === 2 ? range.anterior : owner.left[k] === 1 ? range.circunflexa : null)?.leave.section[k] ?? 0));
  for (const key of ["anterior", "circunflexa"] as const) range[key].from = Math.max(range[key].from, split + 0.0015);
  await pause();

  // Gordura: farta nos sulcos, onde correm os troncos; só uma beirada em volta dos ramos.
  const mains = new Map<Read, Set<number>>([
    [right, new Set([rca, trunkOf(right, "Ramo interventricular posterior", /./)])],
    [left, new Set([lad, cx, trunkOf(left, "Tronco da coronária esquerda", /./)])],
    [veins, new Set(["Veia cardíaca magna", "Veia cardíaca média", "Veia cardíaca parva", "Seio coronário"].map((name) => trunkOf(veins, name, /./)))],
  ]);
  const pipes: { p: Vector3; r: number; groove: number }[] = [];
  for (const [w, trunks] of mains) for (const s of w.sections) {
    const name = w.names[s.branch];
    if (/septais/i.test(name)) continue;
    // O sulco entre os ventrículos fica mais raso em direção à ponta do coração.
    const fade = 1 - (/interventricular|magna|média/i.test(name) ? 0.55 * smooth((1.295 - s.p.y) / 0.05) : 0);
    // Depois de deixar o sulco, a circunflexa vira o ramo marginal, que corre sobre o músculo.
    const free = s.branch === cx && s.along > 0.088 ? 0.3 : 1;
    pipes.push({ p: s.p, r: s.r, groove: trunks.has(s.branch) ? fade * free : /marginal direito/i.test(name) ? 0.5 : 0 });
  }
  const walls: Wall[] = [];
  const feed = [right.sections.map((s, k) => ({ s, k, own: 0 })), left.sections.map((s, k) => ({ s, k, own: owner.left[k] }))].flat().filter(({ own }) => own >= 0);
  const v = new Vector3(), scale = new Vector3();
  // A parede tem dezenas de milhares de pontos: cada caixinha de 6 mm guarda só os cortes que podem ser os mais próximos dela.
  type Near = { feed: typeof feed; pipes: typeof pipes };
  const box = 0.006, reach3 = box * Math.sqrt(3), boxes = new Map<string, Near>();
  const nearBy = ({ x, y, z }: Vector3): Near => {
    const cell = [x, y, z].map((n) => Math.floor(n / box)), key = cell.join();
    let found = boxes.get(key);
    if (!found) {
      const [cx, cy, cz] = cell.map((n) => (n + 0.5) * box), best = [Infinity, Infinity, Infinity];
      const far = feed.map(({ s, own }) => { const d = Math.hypot(s.p.x - cx, s.p.y - cy, s.p.z - cz) - s.r; if (d < best[own]) best[own] = d; return d; });
      found = { feed: feed.filter(({ own }, i) => far[i] <= best[own] + reach3), pipes: pipes.filter(({ p, r }) => Math.hypot(p.x - cx, p.y - cy, p.z - cz) - r <= 0.011 + reach3 / 2) };
      boxes.set(key, found);
    }
    return found;
  };
  for (let piece = 0; piece < shapes.length; piece++) {
    const { raw, position, matrix } = shapes[piece];
    if (!wallPart.test(raw)) continue;
    const place = new Matrix4().fromArray(matrix), n = position.length / 3, weight = new Float32Array(n * 3), near = new Int32Array(n * 3).fill(-1);
    // Os átrios: o direito é da coronária direita; o esquerdo, da circunflexa (tabela do TeachMeAnatomy).
    const only = /^right atrium$/i.test(raw) ? 0 : /^left atrium$/i.test(raw) ? 2 : -1;
    const size = scale.setFromMatrixScale(place).x || 1;
    for (let i = 0; i < n; i++) {
      v.fromArray(position, i * 3).applyMatrix4(place);
      const d = [Infinity, Infinity, Infinity], close = nearBy(v);
      for (const { s, k, own } of close.feed) {
        const far = Math.hypot(s.p.x - v.x, s.p.y - v.y, s.p.z - v.z) - s.r;
        if (far < d[own]) { d[own] = far; near[i * 3 + own] = k; }
      }
      const least = only >= 0 ? d[only] : Math.min(...d);
      let sum = 0;
      for (let k = 0; k < 3; k++) sum += weight[i * 3 + k] = only >= 0 ? +(k === only) : Math.exp(-(d[k] - least) / 0.0022);
      for (let k = 0; k < 3; k++) weight[i * 3 + k] /= sum;
      let fat = 0, rise = 0;
      // A aurícula é uma bolsa solta por cima dos sulcos: a gordura fica embaixo dela.
      const flap = only >= 0 && /^Aurícula/.test(heartName(raw, { x: v.x * 1000, y: (v.y - 1.3) * 1000, z: v.z * 1000 }) ?? "");
      for (const { p, r, groove } of close.pipes) {
        if (flap) break;
        const far = Math.hypot(p.x - v.x, p.y - v.y, p.z - v.z) - r;
        if (far > 0.011) continue;
        const deep = groove * (1 - smooth(far / (0.0055 + 0.0045 * groove))), edge = 0.5 * (1 - smooth(far / 0.0026));
        fat = Math.max(fat, deep, edge);
        // A gordura faz uma margem dos dois lados do vaso, sem cobri-lo.
        rise = Math.max(rise, deep * Math.min(0.0012, r * 0.75) * smooth((far - 0.0008) / 0.0045));
      }
      fixed[piece][i * 3] = fat;
      fixed[piece][i * 3 + 1] = rise / size;
    }
    // A borda da gordura corre lisa de um ponto para o outro da malha, também onde a aurícula a cobre.
    const { index } = shapes[piece];
    if (index) for (let round = 0; round < 3; round++) {
      const sum = new Float32Array(n), near = new Uint16Array(n);
      for (let f = 0; f < index.length; f += 3) for (let k = 0; k < 3; k++) { const a = index[f + k], b = index[f + ((k + 1) % 3)]; sum[a] += fixed[piece][b * 3]; near[a]++; }
      for (let i = 0; i < n; i++) if (near[i]) fixed[piece][i * 3] = (fixed[piece][i * 3] + sum[i] / near[i]) / 2;
    }
    walls.push({ piece, muscle: /ventricle/i.test(raw), weight, near });
    await pause();
  }
  // Só o que a tela usa: a árvore inteira ficaria pesada para mandar de volta.
  const plain = ({ own, names, sections, along, branch }: Read): Woody => ({ own, names, sections, along, branch });
  return { fixed, walls, right: plain(right), left: plain(left), veins: plain(veins), owner, range };
}

/** Marca o que fica sem sangue com a artéria entupida nesse ponto. Devolve a parte dos ventrículos que ficou sem sangue (0 a 1). */
export function starve(facts: HeartFacts, coats: Pick<Coat, "mood">[], block: Block | null) {
  const cut = (leave: number, at: number) => smooth((leave - at + 0.0015) / 0.005);
  const lane = block && facts.range[block.artery], side = block?.artery === "direita" ? "right" : "left";
  for (const key of ["right", "left"] as const) facts[key].own.forEach((piece, m) => {
    const { mood } = coats[piece], leave = lane && side === key ? lane.leave.vertex[m] : null;
    for (let i = 0; i < mood.length / 2; i++) mood[i * 2 + 1] = leave && Number.isFinite(leave[i]) ? cut(leave[i], block!.at) : 0;
  });
  let dry = 0, all = 0;
  for (const { piece, muscle, weight, near } of facts.walls) {
    const { mood } = coats[piece];
    for (let i = 0; i < near.length / 3; i++) {
      let s = 0;
      if (lane) for (const k of side === "right" ? [0] : [1, 2]) if (near[i * 3 + k] >= 0) s += weight[i * 3 + k] * cut(lane.leave.section[near[i * 3 + k]], block!.at);
      mood[i * 2 + 1] = s;
      if (muscle) { dry += s; all++; }
    }
  }
  return all ? dry / all : 0;
}

/** O corte da artéria no ponto do entupimento: serve para pôr a etiqueta e pintar a placa. */
export function blockSpot(facts: HeartFacts, { artery, at }: Block) {
  const w = artery === "direita" ? facts.right : facts.left, { chain } = facts.range[artery];
  let best = -1, least = Infinity;
  w.sections.forEach((s, k) => { const d = Math.abs(s.along - at); if (chain.has(s.branch) && d < least) { least = d; best = k; } });
  return { woody: w, section: w.sections[best] };
}
