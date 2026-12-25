import type { LumenRoute, Vec } from "./lumenRoutes";
import { dress, grow, piece, weld, type Piece } from "./lumenWeld";

/**
 * Sangue num tubo só: do coração direito, pelos pulmões, ao coração esquerdo e à aorta.
 * O capilar é microscópico e aparece muito ampliado. Textos conferidos em OpenStax Anatomy and Physiology 2e
 * (19.1, 19.3, 20.1, 20.5 e 22.4).
 */
const vein = "#b5686a",
  endocardium = "#c05a55",
  artery = "#d1857b";

/** Da veia cava superior à divisão do tronco pulmonar. */
const rightHeart: Piece = {
  regions: [
    { id: "vcs", name: "Veia cava superior", color: vein, up: "anterior" },
    {
      id: "atrio-direito",
      name: "Átrio direito",
      color: endocardium,
      up: "anterior",
      features: [
        { kind: "chamber", radius: 2.1, squeeze: "atrial" },
        { kind: "ridges", count: 9, depth: 0.16, toward: { anterior: 1 }, spread: 1.3 },
        { kind: "bore", at: 0.3, toward: { anterior: 1, superior: 0.5, right: 0.3 }, radius: 0.55, length: 2.4, blind: true, folds: 0.12, bend: { left: 1 } },
        { kind: "mound", at: 0.5, width: 0.14, toward: { left: 1, posterior: 0.6 }, height: -0.12, spread: 0.45, color: "#e8b8aa" },
        { kind: "bore", at: 0.55, toward: { inferior: 1, posterior: 0.4 }, radius: 0.62, length: 7, bend: { inferior: 1 }, color: "#b5686a" },
        { kind: "bore", at: 0.78, toward: { inferior: 1, left: 0.5 }, radius: 0.24, length: 3.4, bend: { left: 1, posterior: 0.6 }, color: "#b5686a" },
      ],
    },
    {
      id: "tricuspide",
      name: "Valva tricúspide",
      color: endocardium,
      up: "anterior",
      features: [
        {
          kind: "valve",
          at: 0.5,
          width: 0.2,
          cusps: 3,
          type: "av",
          toward: { anterior: 1 },
          papillary: [{ anterior: 1 }, { posterior: 1, right: 0.3 }, { left: 1, posterior: 0.3 }],
        },
      ],
    },
    {
      id: "ventriculo-direito",
      name: "Ventrículo direito",
      color: "#b9504d",
      up: "anterior",
      features: [
        { kind: "chamber", radius: 1.9, squeeze: "ventricular" },
        { kind: "ridges", count: 11, depth: 0.2 },
        { kind: "mound", at: 0.35, width: 0.1, toward: { anterior: 1 }, height: 0.35, spread: 0.3, color: "#a5403f" },
        { kind: "mound", at: 0.4, width: 0.1, toward: { posterior: 1, right: 0.3 }, height: 0.3, spread: 0.3, color: "#a5403f" },
        { kind: "mound", at: 0.3, width: 0.1, toward: { left: 1, posterior: 0.3 }, height: 0.25, spread: 0.3, color: "#a5403f" },
        { kind: "mound", at: 0.55, width: 0.08, toward: { left: 1 }, height: 0.3, spread: 0.9, color: "#a84744" },
      ],
    },
    { id: "infundibulo", name: "Via de saída", color: "#be5a55", up: "anterior" },
    {
      id: "valva-pulmonar",
      name: "Valva pulmonar",
      color: "#c6716a",
      up: "anterior",
      features: [{ kind: "valve", at: 0.5, width: 0.22, cusps: 3, type: "semilunar", toward: { anterior: 1 } }],
    },
    { id: "tronco-pulmonar", name: "Tronco pulmonar", color: "#c77d78", up: "anterior" },
    { id: "bifurcacao", name: "Bifurcação", color: "#c77d78", up: "anterior", features: [{ kind: "split", axis: "left", child: 0.85 }] },
  ],
  knots: [
    { p: [-2.4, 9.0, -0.9], r: 0.95, region: "vcs" },
    { p: [-2.6, 6.6, -0.6], r: 1.0, region: "vcs" },
    { p: [-2.75, 4.6, -0.15], r: 1.1, region: "atrio-direito" },
    { p: [-2.75, 3.0, 0.55], r: 1.2, region: "atrio-direito" },
    { p: [-2.5, 1.6, 1.4], r: 1.15, region: "tricuspide" },
    // A volta entre a entrada e a saída é larga: curva fechada viraria a parede da câmara do avesso.
    { p: [-1.8, -0.33, 2.35], r: 1.15, region: "ventriculo-direito" },
    { p: [-0.36, -1.09, 3.18], r: 1.1, region: "ventriculo-direito" },
    { p: [1.05, -0.6, 3.72], r: 1.05, region: "ventriculo-direito" },
    { p: [1.86, 0.66, 3.77], r: 1.0, region: "ventriculo-direito" },
    { p: [1.86, 1.85, 3.38], r: 0.95, region: "infundibulo" },
    { p: [1.3, 2.9, 2.6], r: 1.05, region: "valva-pulmonar" },
    { p: [1.0, 4.0, 1.7], r: 1.2, region: "tronco-pulmonar" },
    { p: [0.7, 4.7, 0.6], r: 1.25, region: "tronco-pulmonar" },
    { p: [0.5, 5.1, -0.3], r: 1.25, region: "bifurcacao" },
    { p: [0.4, 5.4, -1.0], r: 1.25, region: "bifurcacao" },
  ],
  stations: [
    {
      at: ["vcs", 0.1],
      title: "Veia cava superior",
      text: "Esta veia traz para o coração o sangue da cabeça, dos braços e do tórax, já com pouco oxigênio. A veia cava inferior traz o da parte de baixo do corpo. As duas terminam no átrio direito.",
      observe: "O sangue avança em pulsos a cada batimento. O botão Lento ajuda a ver cada fase.",
      sourceId: "openstaxHeart",
    },
    {
      at: ["atrio-direito", 0.15],
      title: "Átrio direito",
      text: "É a câmara de cima, do lado direito, que recebe o sangue do corpo. A parede da frente tem cristas de músculo, os músculos pectíneos. Na parede entre os dois átrios há uma marca rasa, a fossa oval.",
      observe: "Arraste para olhar em volta: a área clara é a fossa oval. Mais abaixo ficam as chegadas da veia cava inferior e do seio coronário.",
      sourceId: "openstaxHeart",
    },
    {
      at: ["tricuspide", 0.2],
      title: "Valva tricúspide",
      text: "É a porta entre o átrio e o ventrículo direitos, com três folhetos. Fios resistentes, as cordas tendíneas, prendem os folhetos aos músculos papilares, para a porta não virar do avesso.",
      observe: "Ela fica aberta enquanto o ventrículo enche e fecha quando ele começa a apertar.",
      sourceId: "openstaxCardiacCycle",
    },
    {
      at: ["ventriculo-direito", 0.1],
      title: "Ventrículo direito",
      text: "É a câmara de baixo, do lado direito. Quando aperta, ela empurra o sangue para os pulmões. A parede é irregular, cheia de feixes de músculo chamados trabéculas cárneas.",
      observe: "Os fios claros são as cordas tendíneas; eles saem dos folhetos e terminam nos músculos papilares.",
      sourceId: "openstaxHeart",
    },
    {
      at: ["valva-pulmonar", 0.45],
      title: "Valva pulmonar",
      text: "É a porta de saída para os pulmões. Abre quando o ventrículo aperta e fecha quando ele relaxa. O aperto dos átrios, a sístole atrial, dura cerca de 0,1 segundo; o dos ventrículos, cerca de 0,27.",
      observe: "Compare com a tricúspide: quando uma abre, a outra está fechada.",
      sourceId: "openstaxCardiacCycle",
    },
    {
      at: ["tronco-pulmonar", 0.3],
      title: "Tronco pulmonar",
      text: "O tronco pulmonar se divide nas artérias pulmonares direita e esquerda, que levam o sangue aos pulmões para receber oxigênio.",
      observe: "O caminho segue pela artéria pulmonar direita, até os capilares do pulmão.",
      sourceId: "openstaxHeart",
    },
  ],
  landmarks: [
    { name: "Aurícula direita", at: ["atrio-direito", 0.3], toward: { anterior: 1, superior: 0.5, right: 0.3 }, depth: 0.3 },
    { name: "Músculos pectíneos", at: ["atrio-direito", 0.36], toward: { anterior: 1 } },
    { name: "Fossa oval", at: ["atrio-direito", 0.5], toward: { left: 1, posterior: 0.6 } },
    { name: "Óstio da veia cava inferior", at: ["atrio-direito", 0.55], toward: { inferior: 1, posterior: 0.4 }, depth: 0.2 },
    { name: "Óstio do seio coronário", at: ["atrio-direito", 0.78], toward: { inferior: 1, left: 0.5 }, depth: 0.2 },
    { name: "Valva tricúspide", at: ["tricuspide", 0.5], toward: { anterior: 1 }, depth: 0.4 },
    { name: "Cordas tendíneas", at: ["ventriculo-direito", 0.18], toward: { anterior: 1 }, depth: 0.35 },
    { name: "Músculo papilar", at: ["ventriculo-direito", 0.35], toward: { anterior: 1 } },
    { name: "Trabéculas cárneas", at: ["ventriculo-direito", 0.62], toward: { posterior: 1 } },
    { name: "Banda moderadora", at: ["ventriculo-direito", 0.55], toward: { left: 1 } },
    { name: "Valva pulmonar", at: ["valva-pulmonar", 0.5], toward: { anterior: 1 }, depth: 0.4 },
    { name: "Artéria pulmonar direita", at: ["bifurcacao", 0.92], toward: { right: 1 }, depth: 0.55 },
    { name: "Artéria pulmonar esquerda", at: ["bifurcacao", 0.92], toward: { left: 1 }, depth: 0.55 },
  ],
};

/** Da veia pulmonar à aorta descendente. */
const leftHeart: Piece = {
  regions: [
    { id: "veia-pulmonar", name: "Veia pulmonar", color: "#c4605a", up: "superior" },
    {
      id: "atrio-esquerdo",
      name: "Átrio esquerdo",
      color: "#c25e58",
      up: "superior",
      features: [
        { kind: "chamber", radius: 1.8, squeeze: "atrial" },
        { kind: "bore", at: 0.35, toward: { right: 1, inferior: 0.6 }, radius: 0.42, length: 4.5, bend: { inferior: 1 }, color: "#c4605a" },
        // As veias esquerdas passam pela frente da aorta descendente, sem encostar nela.
        { kind: "bore", at: 0.38, toward: { posterior: 0.6, left: 1, superior: 0.75 }, radius: 0.4, length: 3.8, lean: 0.3, bend: { left: 1, anterior: 0.5, superior: 0.5 }, color: "#c4605a" },
        { kind: "bore", at: 0.5, toward: { posterior: 1, left: 0.8, inferior: 0.75 }, radius: 0.4, length: 3.8, lean: 0.3, bend: { left: 1, anterior: 0.6, inferior: 0.4 }, color: "#c4605a" },
        { kind: "bore", at: 0.66, toward: { anterior: 1, left: 1, superior: 0.5 }, radius: 0.45, length: 2.2, blind: true, folds: 0.14, bend: { anterior: 1 } },
      ],
    },
    {
      id: "mitral",
      name: "Valva mitral",
      color: "#c96a63",
      up: "superior",
      features: [
        {
          kind: "valve",
          at: 0.5,
          width: 0.2,
          cusps: 2,
          type: "av",
          toward: { anterior: 1 },
          papillary: [{ anterior: 1, left: 0.5 }, { posterior: 1, left: 0.3 }],
        },
      ],
    },
    {
      id: "ventriculo-esquerdo",
      name: "Ventrículo esquerdo",
      color: "#b24a48",
      up: "superior",
      features: [
        { kind: "chamber", radius: 1.7, squeeze: "ventricular" },
        { kind: "ridges", count: 13, depth: 0.14 },
        { kind: "mound", at: 0.32, width: 0.11, toward: { anterior: 1, left: 0.5 }, height: 0.4, spread: 0.32, color: "#9f3d3c" },
        { kind: "mound", at: 0.36, width: 0.11, toward: { posterior: 1, left: 0.3 }, height: 0.4, spread: 0.32, color: "#9f3d3c" },
      ],
    },
    {
      id: "valva-aortica",
      name: "Valva aórtica",
      color: "#cf7a70",
      up: "anterior",
      features: [{ kind: "valve", at: 0.5, width: 0.22, cusps: 3, type: "semilunar", toward: { anterior: 1 } }],
    },
    { id: "aorta-ascendente", name: "Aorta ascendente", color: artery, up: "anterior" },
    {
      id: "arco",
      name: "Arco da aorta",
      color: artery,
      up: "superior",
      features: [
        { kind: "bore", at: 0.2, toward: { superior: 1, right: 0.12 }, radius: 0.5, length: 7, bend: { right: 1 } },
        { kind: "bore", at: 0.52, toward: { superior: 1 }, radius: 0.33, length: 7, bend: { superior: 1, left: 0.3 } },
        { kind: "bore", at: 0.82, toward: { superior: 1, left: 0.12 }, radius: 0.37, length: 7, bend: { left: 1 } },
      ],
    },
    { id: "aorta-descendente", name: "Aorta descendente", color: artery, up: "anterior" },
  ],
  knots: [
    { p: [-3.4, 2.6, -3.6], r: 0.7, region: "veia-pulmonar" },
    { p: [-1.8, 2.35, -3.2], r: 0.75, region: "veia-pulmonar" },
    { p: [-0.6, 2.0, -2.75], r: 1.0, region: "atrio-esquerdo" },
    { p: [0.55, 1.4, -1.95], r: 1.1, region: "atrio-esquerdo" },
    { p: [1.4, 0.4, -1.05], r: 1.15, region: "mitral" },
    { p: [2.23, -1.27, 0.06], r: 1.15, region: "ventriculo-esquerdo" },
    { p: [2.4, -1.78, 1.47], r: 1.1, region: "ventriculo-esquerdo" },
    { p: [2.09, -1.2, 2.8], r: 1.05, region: "ventriculo-esquerdo" },
    { p: [1.52, 0.03, 3.24], r: 1.0, region: "ventriculo-esquerdo" },
    { p: [0.94, 1.37, 2.73], r: 1.1, region: "valva-aortica" },
    { p: [0.48, 2.67, 1.66], r: 1.3, region: "aorta-ascendente" },
    { p: [0.2, 4.4, 1.1], r: 1.35, region: "aorta-ascendente" },
    { p: [0.4, 5.6, -0.4], r: 1.3, region: "arco" },
    { p: [1.2, 5.8, -1.9], r: 1.25, region: "arco" },
    // Desce por trás do átrio esquerdo, com espaço para as veias pulmonares passarem na frente.
    { p: [1.9, 5.0, -3.8], r: 1.15, region: "aorta-descendente" },
    { p: [2.2, 2.4, -5.1], r: 1.1, region: "aorta-descendente" },
    { p: [1.9, -1.0, -5.0], r: 1.05, region: "aorta-descendente" },
  ],
  stations: [
    {
      at: ["veia-pulmonar", 0.1],
      title: "Veia pulmonar",
      text: "As quatro veias pulmonares trazem ao átrio esquerdo o sangue que acabou de receber oxigênio nos pulmões.",
      observe: "Aqui termina a volta pelos pulmões, a circulação pulmonar. Daqui em diante o sangue vai para o corpo: é a circulação sistêmica.",
      sourceId: "openstaxHeart",
    },
    {
      at: ["atrio-esquerdo", 0.15],
      title: "Átrio esquerdo",
      text: "É a câmara de cima, do lado esquerdo, onde chegam as quatro veias pulmonares. Ela aperta por cerca de 0,1 segundo e termina de encher o ventrículo.",
      observe: "Arraste para ver as chegadas das outras veias pulmonares e a entrada da aurícula esquerda.",
      sourceId: "openstaxCardiacCycle",
    },
    {
      at: ["mitral", 0.2],
      title: "Valva mitral",
      text: "É a porta entre o átrio e o ventrículo esquerdos, também chamada bicúspide. Ela tem só dois folhetos; a tricúspide, do outro lado, tem três. As cordas tendíneas seguram os folhetos.",
      observe: "Repare que a fenda fechada tem duas metades, e não três.",
      sourceId: "openstaxHeart",
    },
    {
      at: ["ventriculo-esquerdo", 0.1],
      title: "Ventrículo esquerdo",
      text: "A parede dele é bem mais grossa que a do direito, porque ele empurra o sangue para o corpo todo, e não só para os pulmões.",
      observe: "Quando ele aperta, a câmara encolhe e a valva aórtica se abre logo adiante.",
      sourceId: "openstaxHeart",
    },
    {
      at: ["valva-aortica", 0.4],
      title: "Valva aórtica",
      text: "É a porta de saída para o corpo, com três bolsinhas em forma de meia-lua. Abre quando o ventrículo aperta e fecha quando ele relaxa, para o sangue não voltar.",
      observe: "Repare na ordem: a mitral fecha antes de a aórtica abrir.",
      sourceId: "openstaxCardiacCycle",
    },
    {
      at: ["aorta-ascendente", 0.15],
      title: "Aorta ascendente",
      text: "É o começo da aorta, a maior artéria do corpo. Recebe o sangue do coração. Dela saem as coronárias, que alimentam o próprio coração.",
      observe: "O sangue aqui é claro, cheio de oxigênio.",
      sourceId: "openstaxCirculatoryPathways",
    },
    {
      at: ["arco", 0.2],
      title: "Arco da aorta",
      text: "Do arco da aorta saem três grandes ramos: o tronco braquiocefálico, a artéria carótida comum esquerda e a artéria subclávia esquerda.",
      observe: "Olhe para cima: as três aberturas escuras são o começo desses ramos.",
      sourceId: "openstaxCirculatoryPathways",
    },
    {
      at: ["aorta-descendente", 0.05],
      title: "Aorta descendente",
      text: "É o pedaço da aorta que desce pelo tórax. Leva sangue para o tronco, a barriga e as pernas.",
      observe: "O sangue aqui é claro, cheio de oxigênio.",
      sourceId: "openstaxCirculatoryPathways",
    },
  ],
  landmarks: [
    { name: "Óstio de outra veia pulmonar", at: ["atrio-esquerdo", 0.35], toward: { right: 1, inferior: 0.6 }, depth: 0.2 },
    { name: "Aurícula esquerda", at: ["atrio-esquerdo", 0.66], toward: { anterior: 1, left: 1, superior: 0.5 }, depth: 0.3 },
    { name: "Valva mitral", at: ["mitral", 0.5], toward: { anterior: 1 }, depth: 0.4 },
    { name: "Cordas tendíneas", at: ["ventriculo-esquerdo", 0.18], toward: { anterior: 1, left: 0.5 }, depth: 0.35 },
    { name: "Músculo papilar", at: ["ventriculo-esquerdo", 0.32], toward: { anterior: 1, left: 0.5 } },
    { name: "Trabéculas cárneas", at: ["ventriculo-esquerdo", 0.6], toward: { posterior: 1 } },
    { name: "Valva aórtica", at: ["valva-aortica", 0.5], toward: { anterior: 1 }, depth: 0.4 },
    { name: "Tronco braquiocefálico", at: ["arco", 0.2], toward: { superior: 1, right: 0.12 }, depth: 0.15 },
    { name: "Artéria carótida comum esquerda", at: ["arco", 0.52], toward: { superior: 1 }, depth: 0.15 },
    { name: "Artéria subclávia esquerda", at: ["arco", 0.82], toward: { superior: 1, left: 0.12 }, depth: 0.15 },
  ],
};

// ───────────── Pelos pulmões ─────────────

const dark = "#7a0f20",
  bright = "#c9161d",
  zoom = "vista muito ampliada";
/** Da divisão do tronco pulmonar até perto do alvéolo, pela artéria pulmonar direita. */
const arteries = (() => {
  const trunk = rightHeart.knots.slice(-2).map((k) => k.p);
  const end = trunk[1],
    way: Vec = [end[0] - trunk[0][0], end[1] - trunk[0][1], end[2] - trunk[0][2]];
  const l = Math.hypot(...way),
    // Centro da luz direita da divisão.
    side: Vec = [-1 + (way[0] / l) ** 2, (way[0] * way[1]) / l ** 2, (way[0] * way[2]) / l ** 2],
    m = Math.hypot(...side);
  const from: Vec = [end[0] + (side[0] / m) * 0.85, end[1] + (side[1] / m) * 0.85, end[2] + (side[2] / m) * 0.85];
  return grow(
    from,
    way,
    [
      { id: "arteria-pulmonar", name: "Artéria pulmonar direita", color: "#c17873", length: 3.6, r: 0.78, fork: { name: "Ramos da artéria pulmonar", toward: "right", child: 0.52, other: 0.52, turn: 0.35, away: 0.6 } },
      { id: "ramo-pulmonar", name: "Ramo da artéria pulmonar", color: "#c17a74", length: 2.8, r: 0.5, fork: { name: "Nova divisão", toward: "inferior", child: 0.36, other: 0.36, turn: 0.4, away: 0.5 } },
      { id: "arteriola", name: "Arteríola", color: "#c67f77", scale: zoom, length: 2.4, r: 0.34, fork: { name: "Entrada dos capilares", toward: "right", child: 0.27, other: 0.27, turn: 0.4, away: 0.6 } },
    ],
    { toward: "right", turn: 0.85, r: 0.85 },
  );
})();
const lungs: Piece = (() => {
  const { end: e, heading: h } = arteries;
  const at = (k: number, dy: number, dz: number): Vec => [e[0] + h[0] * k, e[1] + h[1] * k + dy, e[2] + h[2] * k + dz];
  const target = leftHeart.knots[0].p,
    turn = at(1.2, -3.6, -0.6);
  const to = (k: number, sag: number): Vec => [turn[0] + (target[0] - turn[0]) * k, turn[1] + (target[1] - turn[1]) * k - sag, turn[2] + (target[2] - turn[2]) * k - sag];
  return {
    regions: [
      ...arteries.regions.map((r) => ({ ...r, tint: dark, speed: 1.5 })),
      { id: "capilar", name: "Capilar em volta do alvéolo", color: "#d98f86", up: "anterior", scale: zoom, tint: dark, tintTo: bright, speed: 0.7, features: [{ kind: "alveoli", around: 5, spacing: 0.9, depth: -0.05 }, { kind: "gas" }] },
      { id: "venula", name: "Vênula", color: "#cf7f78", up: "anterior", scale: zoom, tint: bright, speed: 1.3 },
    ],
    knots: [
      ...arteries.knots,
      { p: e, r: 0.27, region: "capilar", cut: true },
      { p: at(0.5, 0, 0), r: 0.24, region: "capilar" },
      { p: at(1.9, -0.7, -0.2), r: 0.23, region: "capilar" },
      { p: at(2.1, -2.2, -0.5), r: 0.23, region: "capilar" },
      { p: turn, r: 0.25, region: "capilar" },
      { p: to(0.25, 0.3), r: 0.32, region: "venula" },
      { p: to(0.6, 0.3), r: 0.5, region: "venula" },
    ],
    stations: [
      {
        at: ["arteria-pulmonar", 0.1],
        title: "Artéria pulmonar",
        text: "É uma artéria, mas leva sangue com pouco oxigênio. Dentro do pulmão ela se divide muitas vezes, até virar vasinhos finíssimos, os capilares.",
        observe: "As hemácias, os glóbulos vermelhos do sangue, aqui são mais escuras. Compare com a cor depois do capilar.",
        sourceId: "openstaxCirculatoryPathways",
      },
      {
        at: ["arteriola", 0.1],
        title: "Arteríola",
        text: "Os ramos ficam cada vez mais finos, até formar a rede de capilares do pulmão. Uma arteríola é isto: uma artéria bem fina.",
        observe: "Daqui em diante tudo aparece muito ampliado.",
        sourceId: "openstaxRespiratory",
      },
      {
        at: ["capilar", 0.05],
        title: "Capilar: a troca de gases",
        text: "O capilar encosta no alvéolo. O oxigênio entra no sangue e o gás carbônico sai. O capilar é tão fino, de 5 a 10 milésimos de milímetro, que mal cabe uma hemácia.",
        observe: "O sangue não entra no alvéolo. Os pontos azuis são oxigênio entrando; os lilás, gás carbônico saindo. As hemácias clareiam.",
        sourceId: "openstaxRespiratory",
      },
      {
        at: ["venula", 0.15],
        title: "De volta ao coração",
        text: "Os capilares se juntam em vênulas e depois nas veias pulmonares, que levam o sangue com oxigênio ao átrio esquerdo.",
        observe: "O tubo vai alargando até a veia pulmonar.",
        sourceId: "openstaxCirculatoryPathways",
      },
    ],
    landmarks: [
      { name: "Artéria pulmonar direita", at: ["bifurcacao", 0.92], toward: { right: 1 }, depth: 0.55, sign: "o caminho segue por aqui" },
      { name: "Parede do alvéolo", at: ["capilar", 0.5], toward: { superior: 1 } },
    ],
  };
})();

const painted = (part: Piece, tint: string, speed: number) => ({ ...part, regions: part.regions.map((r) => ({ ...r, tint, speed })) });
const right = painted({ ...rightHeart, landmarks: rightHeart.landmarks.filter((m) => m.name !== "Artéria pulmonar direita") }, dark, 1.2);
const forked = dress(right, { bifurcacao: { stubs: [{ name: "", toward: "left", angle: 1.0, length: 4 }] } });
/** Do átrio direito à aorta, para quem chega pela veia cava superior ou pela inferior. */
export const circuit = weld(forked, lungs, painted(leftHeart, bright, 1.3));

export const blood: LumenRoute = {
  id: "sangue",
  title: "Sangue · do coração aos pulmões e de volta",
  short: "Sangue",
  organ: "heart",
  mode: "blood",
  ...circuit,
  // A aorta continua descendo além do ponto em que a câmera para.
  knots: [...circuit.knots, { p: [1.8, -6, -4.7], r: 1, region: "aorta-descendente" }, { p: [1.7, -13, -4.2], r: 0.95, region: "aorta-descendente" }],
  stop: ["aorta-descendente", 0.32],
};
