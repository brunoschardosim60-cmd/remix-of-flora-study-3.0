import type { Knot, LumenRoute, Region, Station, Vec } from "./lumenRoutes";
import { dress, flip, piece, weld, type Piece } from "./lumenWeld";

/**
 * Xixi num tubo só: do filtro do rim, passando pelo túbulo, pelos cálices, pelo ureter e pela bexiga, até sair.
 * O néfron é microscópico e aparece muito ampliado; do cálice em diante as medidas são em centímetros.
 * Textos conferidos em OpenStax Anatomy and Physiology 2e (25.1 a 25.6).
 */
const urothelium = "#e0a294";

/** Do ureter à papila, no sentido de uma ureteroscopia; a viagem o percorre ao contrário. */
const kidney: Piece = {
  regions: [
    { id: "ureter-superior", name: "Ureter superior", color: urothelium, up: "anterior", features: [{ kind: "folds", count: 5, depth: 0.2 }] },
    { id: "juncao", name: "Junção com a pelve", color: urothelium, up: "anterior" },
    {
      id: "pelve",
      name: "Pelve renal",
      color: "#e2a99b",
      up: "anterior",
      features: [
        { kind: "chamber", radius: 1.15 },
        { kind: "bore", at: 0.42, toward: { inferior: 1, right: 0.6, anterior: 0.3 }, radius: 0.36, length: 4.2, bend: { right: 1, anterior: 0.4 } },
        { kind: "bore", at: 0.66, toward: { left: 1, posterior: 0.3 }, radius: 0.33, length: 4, bend: { posterior: 1, superior: 0.5 } },
      ],
    },
    {
      id: "calice-maior",
      name: "Cálice maior",
      color: "#e3ad9f",
      up: "anterior",
      features: [
        { kind: "chamber", radius: 0.6 },
        { kind: "bore", at: 0.55, toward: { posterior: 1, right: 0.4 }, radius: 0.24, length: 3, bend: { right: 1, superior: 0.5 } },
      ],
    },
    { id: "colo-do-calice", name: "Colo do cálice menor", color: "#e2aa9b", up: "anterior" },
    {
      id: "calice-menor",
      name: "Cálice menor",
      color: "#e6b2a3",
      up: "anterior",
      features: [
        { kind: "chamber", radius: 0.72 },
        { kind: "papilla", at: 0.86, radius: 0.5, height: 0.42 },
      ],
    },
  ],
  knots: [
    { p: [0, -6.2, 0], r: 0.24, region: "ureter-superior" },
    { p: [0.2, -3.2, 0.1], r: 0.25, region: "ureter-superior" },
    { p: [0.4, -1.2, 0.2], r: 0.3, region: "juncao" },
    { p: [0.7, 0.2, 0.4], r: 0.5, region: "pelve" },
    { p: [1.0, 1.6, 0.6], r: 0.55, region: "pelve" },
    { p: [1.1, 2.7, 0.9], r: 0.4, region: "calice-maior" },
    { p: [0.9, 3.7, 1.3], r: 0.38, region: "calice-maior" },
    { p: [0.6, 4.3, 1.8], r: 0.26, region: "colo-do-calice" },
    { p: [0.45, 4.8, 2.3], r: 0.4, region: "calice-menor" },
    { p: [0.35, 5.25, 2.85], r: 0.55, region: "calice-menor" },
    { p: [0.3, 5.5, 3.3], r: 0.5, region: "calice-menor" },
  ],
  stations: [
    {
      at: ["ureter-superior", 0.1],
      title: "Subindo pelo ureter",
      text: "Este trajeto sobe pelo ureter até dentro do rim, no sentido contrário ao da urina. O rim mede cerca de 11 a 14 cm de comprimento.",
      observe: "As gotas vêm na sua direção: a urina desce do rim para a bexiga.",
      back: { title: "Descendo para o ureter", text: "Da pelve renal a urina passa para o ureter, que a leva até a bexiga. O rim mede cerca de 11 a 14 cm de comprimento." },
      sourceId: "openstaxKidneyAnatomy",
    },
    {
      at: ["pelve", 0.1],
      title: "Pelve renal",
      text: "A pelve renal é formada pelos cálices maiores e menores e leva a urina para o ureter.",
      observe: "As aberturas escuras nas paredes são as entradas de outros cálices.",
      sourceId: "openstaxKidneyAnatomy",
    },
    {
      at: ["calice-maior", 0.15],
      title: "Cálice maior",
      text: "Colunas renais de tecido conjuntivo separam as pirâmides e dividem o rim em 6 a 8 lobos. Os cálices recolhem a urina de cada região.",
      observe: "Mais uma abertura lateral leva a outro cálice menor.",
      sourceId: "openstaxKidneyAnatomy",
    },
    {
      at: ["calice-menor", 0.1],
      title: "Papila renal",
      text: "As papilas renais são feixes de ductos coletores. Por elas, a urina formada nos néfrons chega aos cálices.",
      observe: "Você saiu pela papila. A partir daqui as medidas voltam a ser em centímetros.",
      sourceId: "openstaxKidneyAnatomy",
    },
  ],
  landmarks: [
    { name: "Entrada do cálice maior inferior", at: ["pelve", 0.42], toward: { inferior: 1, right: 0.6, anterior: 0.3 }, depth: 0.2 },
    { name: "Entrada de outro cálice", at: ["pelve", 0.66], toward: { left: 1, posterior: 0.3 }, depth: 0.2 },
    { name: "Outro cálice menor", at: ["calice-maior", 0.55], toward: { posterior: 1, right: 0.4 }, depth: 0.2 },
    { name: "Papila renal", at: ["calice-menor", 0.7], toward: { anterior: 1 }, depth: 0.55 },
    { name: "Fórnice do cálice", at: ["calice-menor", 0.62], toward: { superior: 1 } },
  ],
};

/** Da pelve renal à parede da bexiga. */
const ureterPart: Piece = {
  regions: [
    { id: "pelve", name: "Pelve renal", color: urothelium, up: "anterior", features: [{ kind: "chamber", radius: 1.0 }] },
    {
      id: "abdominal",
      name: "Ureter abdominal",
      color: urothelium,
      up: "anterior",
      features: [
        { kind: "folds", count: 5, depth: 0.2 },
        { kind: "peristalsis", speed: 2.4, spacing: 9, depth: 0.65, width: 0.9 },
      ],
    },
    {
      id: "pelvico",
      name: "Ureter pélvico",
      color: urothelium,
      up: "anterior",
      features: [
        { kind: "folds", count: 5, depth: 0.2 },
        { kind: "peristalsis", speed: 2.4, spacing: 9, depth: 0.65, width: 0.9 },
      ],
    },
    { id: "intramural", name: "Parede da bexiga", color: "#d99487", up: "anterior" },
    {
      id: "bexiga",
      name: "Bexiga",
      color: "#e3b0a2",
      up: "anterior",
      features: [
        { kind: "sphere" },
        { kind: "rugae", depth: 0.09 },
        { kind: "mound", at: 0.22, width: 0.035, toward: { right: 1, posterior: 0.4 }, height: -0.08, spread: 0.16 },
      ],
    },
  ],
  knots: [
    { p: [5.2, 4.2, -3.4], r: 0.55, region: "pelve" },
    { p: [4.9, 3.0, -3.0], r: 0.5, region: "pelve" },
    { p: [4.5, 1.8, -2.8], r: 0.24, region: "abdominal" },
    { p: [4.2, -3.5, -2.6], r: 0.25, region: "abdominal" },
    { p: [3.9, -9.0, -2.4], r: 0.25, region: "abdominal" },
    { p: [3.6, -14.0, -2.0], r: 0.24, region: "pelvico" },
    { p: [3.7, -18.0, -2.6], r: 0.25, region: "pelvico" },
    { p: [3.3, -21.5, -2.2], r: 0.25, region: "pelvico" },
    { p: [2.4, -24.0, -1.0], r: 0.22, region: "intramural" },
    { p: [1.6, -25.0, 0.0], r: 0.13, region: "intramural" },
    { p: [1.1, -25.3, 0.6], r: 0.3, region: "bexiga" },
    { p: [0.0, -24.6, 2.2], r: 0.3, region: "bexiga" },
    { p: [-0.9, -23.5, 3.6], r: 0.3, region: "bexiga" },
  ],
  stations: [
    {
      at: ["pelve", 0.1],
      title: "Pelve renal",
      text: "A urina deixa o rim pela pelve renal e desce pelo ureter até a bexiga. Cada ureter mede cerca de 30 cm.",
      observe: "O funil se estreita logo adiante, onde começa o ureter.",
      sourceId: "openstaxUrineTransport",
    },
    {
      at: ["abdominal", 0.06],
      title: "Peristaltismo",
      text: "Ondas de peristaltismo da parede do ureter empurram a urina da pelve renal até a bexiga. Neste modelo, cada onda é um anel que se fecha e avança.",
      observe: "O anel que aperta e avança é a onda que empurra a urina.",
      sourceId: "openstaxUrineTransport",
    },
    {
      at: ["intramural", 0.1],
      title: "Entrada na bexiga",
      text: "O ureter atravessa a parede da bexiga em trajeto oblíquo. Esse trajeto funciona como uma válvula de mão única, que impede a urina de voltar.",
      observe: "O canal fica mais fino e inclinado dentro da parede.",
      sourceId: "openstaxUrineTransport",
    },
    {
      at: ["bexiga", 0.12],
      title: "Bexiga",
      text: "Os dois ureteres desembocam na base da bexiga. A urina fica guardada aqui até sair pela uretra.",
      observe: "A abertura escura à direita é o óstio do outro ureter.",
      sourceId: "openstaxUrineTransport",
    },
  ],
  landmarks: [
    { name: "Pregas da mucosa", at: ["abdominal", 0.3], toward: { posterior: 1 } },
    { name: "Óstio do outro ureter", at: ["bexiga", 0.22], toward: { right: 1, posterior: 0.4 }, depth: 0.15 },
  ],
};

/** Do óstio externo à bexiga; a viagem o percorre ao contrário. */
const maleUrethra: Piece = {
  regions: [
    { id: "meato", name: "Óstio externo", color: urothelium, up: "anterior", features: [{ kind: "folds", count: 2, depth: 0.25 }] },
    { id: "esponjosa", name: "Uretra esponjosa", color: urothelium, up: "anterior", features: [{ kind: "folds", count: 6, depth: 0.22 }] },
    { id: "bulbar", name: "Porção bulbar", color: urothelium, up: "superior", features: [{ kind: "folds", count: 6, depth: 0.18 }] },
    {
      id: "membranosa",
      name: "Uretra membranosa",
      color: "#d68d82",
      up: "anterior",
      features: [
        { kind: "folds", count: 5, depth: 0.2 },
        { kind: "sphincter", at: 0.5, width: 0.28, closed: 0.62 },
      ],
    },
    {
      id: "prostatica",
      name: "Uretra prostática",
      color: urothelium,
      up: "anterior",
      features: [
        { kind: "mound", at: 0.32, width: 0.17, toward: { posterior: 1 }, height: 0.17, spread: 0.55 },
        { kind: "folds", count: 4, depth: 0.12 },
      ],
    },
    {
      id: "colo-vesical",
      name: "Colo vesical",
      color: urothelium,
      up: "anterior",
      features: [{ kind: "sphincter", at: 0.55, width: 0.3, closed: 0.45 }],
    },
    {
      id: "bexiga",
      name: "Bexiga",
      color: "#e3b0a2",
      up: "anterior",
      features: [
        { kind: "sphere" },
        { kind: "rugae", depth: 0.09 },
        { kind: "mound", at: 0.16, width: 0.035, toward: { posterior: 1, right: 0.85 }, height: -0.08, spread: 0.16 },
        { kind: "mound", at: 0.16, width: 0.035, toward: { posterior: 1, left: 0.85 }, height: -0.08, spread: 0.16 },
      ],
    },
  ],
  knots: [
    { p: [0, -11.2, 6.2], r: 0.15, region: "meato" },
    { p: [0, -10.4, 6.2], r: 0.36, region: "esponjosa" },
    { p: [0, -8.4, 6.1], r: 0.3, region: "esponjosa" },
    { p: [0, -5.6, 5.9], r: 0.3, region: "esponjosa" },
    { p: [0, -3.4, 5.35], r: 0.3, region: "esponjosa" },
    // Curva da raiz do pênis em arco largo, para a câmera não virar de repente.
    { p: [0, -2.15, 4.95], r: 0.31, region: "esponjosa" },
    { p: [0, -1.7, 4.0], r: 0.32, region: "esponjosa" },
    { p: [0, -2.15, 3.1], r: 0.38, region: "bulbar" },
    { p: [0, -3.0, 2.65], r: 0.42, region: "bulbar" },
    { p: [0, -4, 1.3], r: 0.42, region: "membranosa" },
    { p: [0, -3.7, -0.3], r: 0.34, region: "prostatica" },
    { p: [0, -1, -1.2], r: 0.36, region: "colo-vesical" },
    { p: [0, 0, -1.3], r: 0.4, region: "bexiga" },
    { p: [0, 1.6, -1.15], r: 0.4, region: "bexiga" },
    { p: [0, 3.6, -0.95], r: 0.4, region: "bexiga" },
    { p: [0, 5.6, -0.75], r: 0.4, region: "bexiga" },
    { p: [0, 7.4, -0.6], r: 0.4, region: "bexiga" },
  ],
  stations: [
    {
      at: ["meato", 0.05],
      title: "Óstio externo da uretra",
      text: "A uretra masculina se abre na ponta do pênis. O comprimento varia entre pessoas, mas é em média de 20 cm.",
      observe: "A saída é uma fenda vertical.",
      sourceId: "openstaxUrineTransport",
    },
    {
      at: ["esponjosa", 0.08],
      title: "Uretra esponjosa",
      text: "O trecho mais longo, dentro do corpo esponjoso do pênis. Conduz urina e, na ejaculação, também o sêmen.",
      observe: "As pregas ao longo do tubo se abrem quando a urina passa.",
      sourceId: "openstaxUrineTransport",
    },
    {
      at: ["membranosa", 0.1],
      title: "Uretra membranosa e esfíncter externo",
      text: "Atravessa o assoalho pélvico. Aqui fica o esfíncter externo da uretra, de músculo esquelético e controle voluntário.",
      observe: "O anel muscular mantém a uretra fechada. No modelo fica uma fresta para a câmera passar.",
      sourceId: "openstaxUrineTransport",
    },
    {
      at: ["prostatica", 0.08],
      title: "Uretra prostática e colículo seminal",
      text: "Na parede posterior fica o colículo seminal, ou verumontano, logo acima do esfíncter externo. No ápice abre-se o utrículo prostático, e de cada lado, os ductos ejaculatórios.",
      observe: "A elevação no assoalho, embaixo na tela, é o colículo seminal.",
      sourceId: "statpearlsCystoscopy",
    },
    {
      at: ["colo-vesical", 0.1],
      title: "Colo vesical e esfíncter interno",
      text: "O esfíncter interno é de músculo liso e controle involuntário, pelo sistema nervoso autônomo.",
      observe: "O anel relaxa, e a urina passa da bexiga para a uretra.",
      sourceId: "openstaxUrineTransport",
    },
    {
      at: ["bexiga", 0.12],
      title: "Bexiga e trígono",
      text: "A uretra começa abaixo e entre os dois óstios dos ureteres, no trígono, uma área triangular na base da bexiga. A parede tem o músculo detrusor, feito de feixes de músculo liso cruzados.",
      observe: "Olhe para baixo e para trás: os dois óstios ureterais lançam jatos de urina, empurrada por ondas de peristalse.",
      sourceId: "openstaxUrineTransport",
    },
  ],
  landmarks: [
    { name: "Óstio externo", at: ["meato", 0.6], toward: { anterior: 1 } },
    { name: "Pregas da uretra esponjosa", at: ["esponjosa", 0.12], toward: { right: 1 } },
    { name: "Esfíncter externo da uretra", at: ["membranosa", 0.5], toward: { anterior: 1 } },
    { name: "Colículo seminal", at: ["prostatica", 0.32], toward: { posterior: 1 }, depth: 0.25 },
    { name: "Utrículo prostático", at: ["prostatica", 0.36], toward: { posterior: 1 }, depth: 0.35 },
    { name: "Ducto ejaculatório", at: ["prostatica", 0.3], toward: { posterior: 1, right: 0.5 }, depth: 0.25 },
    { name: "Esfíncter interno", at: ["colo-vesical", 0.55], toward: { anterior: 1 } },
    { name: "Trígono", at: ["bexiga", 0.1], toward: { posterior: 1 } },
    { name: "Óstio ureteral direito", at: ["bexiga", 0.16], toward: { posterior: 1, right: 0.85 } },
    { name: "Óstio ureteral esquerdo", at: ["bexiga", 0.16], toward: { posterior: 1, left: 0.85 } },
    { name: "Músculo detrusor", at: ["bexiga", 0.55], toward: { anterior: 1 } },
  ],
};

/** Do óstio externo à bexiga; a viagem o percorre ao contrário. */
const femaleUrethra: Piece = {
  regions: [
    { id: "meato", name: "Óstio externo", color: urothelium, up: "anterior", features: [{ kind: "folds", count: 2, depth: 0.25 }] },
    {
      id: "uretra",
      name: "Uretra",
      color: urothelium,
      up: "anterior",
      features: [
        { kind: "folds", count: 6, depth: 0.22 },
        { kind: "sphincter", at: 0.55, width: 0.22, closed: 0.58 },
      ],
    },
    {
      id: "colo-vesical",
      name: "Colo vesical",
      color: urothelium,
      up: "anterior",
      features: [{ kind: "sphincter", at: 0.5, width: 0.3, closed: 0.45 }],
    },
    {
      id: "bexiga",
      name: "Bexiga",
      color: "#e3b0a2",
      up: "anterior",
      features: [
        { kind: "sphere" },
        { kind: "rugae", depth: 0.09 },
        { kind: "mound", at: 0.16, width: 0.035, toward: { posterior: 1, right: 0.85 }, height: -0.08, spread: 0.16 },
        { kind: "mound", at: 0.16, width: 0.035, toward: { posterior: 1, left: 0.85 }, height: -0.08, spread: 0.16 },
      ],
    },
  ],
  knots: [
    { p: [0, -4.5, 3.3], r: 0.16, region: "meato" },
    { p: [0, -4, 3.1], r: 0.32, region: "uretra" },
    { p: [0, -2.6, 2.3], r: 0.32, region: "uretra" },
    { p: [0, -1.6, 1.7], r: 0.3, region: "colo-vesical" },
    { p: [0, -0.7, 1.2], r: 0.38, region: "bexiga" },
    { p: [0, 0.9, 0.9], r: 0.38, region: "bexiga" },
    { p: [0, 2.8, 0.6], r: 0.38, region: "bexiga" },
    { p: [0, 4.8, 0.3], r: 0.38, region: "bexiga" },
    { p: [0, 6.6, 0.1], r: 0.38, region: "bexiga" },
  ],
  stations: [
    {
      at: ["meato", 0.05],
      title: "Óstio externo da uretra",
      text: "A uretra feminina mede cerca de 4 cm. Ser tão curta é uma barreira menor contra bactérias, o que ajuda a explicar por que infecções urinárias são mais comuns em mulheres.",
      observe: "Em poucos centímetros o caminho chega ao fim.",
      sourceId: "openstaxUrineTransport",
    },
    {
      at: ["uretra", 0.3],
      title: "Esfíncter externo",
      text: "Músculo esquelético de controle voluntário que envolve a uretra e mantém a continência.",
      observe: "O anel relaxa para a urina passar.",
      sourceId: "openstaxUrineTransport",
    },
    {
      at: ["colo-vesical", 0.1],
      title: "Colo vesical e esfíncter interno",
      text: "O esfíncter interno é de músculo liso e controle involuntário, pelo sistema nervoso autônomo.",
      observe: "O anel relaxa, e a urina passa da bexiga para a uretra.",
      sourceId: "openstaxUrineTransport",
    },
    {
      at: ["bexiga", 0.12],
      title: "Bexiga e trígono",
      text: "A uretra começa abaixo e entre os dois óstios dos ureteres, no trígono, uma área triangular na base da bexiga. A parede tem o músculo detrusor, feito de feixes de músculo liso cruzados.",
      observe: "Olhe para baixo e para trás: os dois óstios ureterais lançam jatos de urina, empurrada por ondas de peristalse.",
      sourceId: "openstaxUrineTransport",
    },
  ],
  landmarks: [
    { name: "Óstio externo", at: ["meato", 0.6], toward: { anterior: 1 } },
    { name: "Esfíncter externo da uretra", at: ["uretra", 0.55], toward: { anterior: 1 } },
    { name: "Esfíncter interno", at: ["colo-vesical", 0.5], toward: { anterior: 1 } },
    { name: "Trígono", at: ["bexiga", 0.1], toward: { posterior: 1 } },
    { name: "Óstio ureteral direito", at: ["bexiga", 0.16], toward: { posterior: 1, right: 0.85 } },
    { name: "Óstio ureteral esquerdo", at: ["bexiga", 0.16], toward: { posterior: 1, left: 0.85 } },
    { name: "Músculo detrusor", at: ["bexiga", 0.55], toward: { anterior: 1 } },
  ],
};

// ───────────── Néfron, muito ampliado ─────────────

const huge = "vista muito ampliada";
const CAPSULE: Vec = [10.5, 22, 2];
/** Onde a viagem começa: no espaço da cápsula, ao lado do glomérulo. */
const inCapsule: Vec = [12.1, 22.3, 2.6];
const nephron: Piece = {
  regions: [
    {
      id: "capsula",
      name: "Cápsula de Bowman",
      color: "#e2b09c",
      up: "superior",
      scale: huge,
      speed: 0.55,
      room: { center: CAPSULE, radii: [2.2, 2.2, 2.2], folds: 0.03 },
      features: [{ kind: "tuft", center: [10.5, 22.45, 2], radius: 1.12 }],
    },
    {
      id: "proximal",
      name: "Túbulo proximal",
      color: "#d8957a",
      up: "superior",
      scale: huge,
      speed: 0.9,
      tint: "#f5e6a8",
      features: [{ kind: "villi", length: [0.03, 0.05], spacing: 0.05 }],
    },
    { id: "alca-descendente", name: "Alça de Henle · descida", color: "#e4bba6", up: "anterior", scale: huge, speed: 1.1, tint: "#f4dc80" },
    { id: "alca-ascendente", name: "Alça de Henle · subida", color: "#dda78e", up: "anterior", scale: huge, speed: 1.1, tint: "#f4dc80" },
    { id: "distal", name: "Túbulo distal", color: "#d9a084", up: "superior", scale: huge, speed: 0.95, tint: "#f3d56a" },
    {
      id: "coletor",
      name: "Ducto coletor",
      color: "#dcaa90",
      up: "anterior",
      scale: huge,
      speed: 1.1,
      tint: "#f0c94f",
      // Outros túbulos desembocam no mesmo ducto.
      features: [
        { kind: "bore", at: 0.24, toward: { left: 1, anterior: 0.3 }, radius: 0.26, length: 4, lean: -0.25, bend: { superior: 1 } },
        { kind: "bore", at: 0.44, toward: { right: 1, posterior: 0.4 }, radius: 0.25, length: 4, lean: -0.25, bend: { superior: 1 } },
        { kind: "bore", at: 0.62, toward: { anterior: 1, left: 0.3 }, radius: 0.26, length: 4, lean: -0.25, bend: { superior: 1 } },
        { kind: "bore", at: 0.8, toward: { left: 1, posterior: 0.5 }, radius: 0.27, length: 4, lean: -0.25, bend: { superior: 1 } },
      ],
    },
  ],
  knots: [
    { p: inCapsule, r: 0.42, region: "capsula" },
    { p: [11.75, 21.3, 3.1], r: 0.42, region: "capsula" },
    { p: [10.95, 20.6, 2.7], r: 0.42, region: "capsula" },
    { p: [10.5, 19.8, 2.0], r: 0.46, region: "proximal" },
    { p: [10.4, 18.7, 2.0], r: 0.44, region: "proximal" },
    { p: [9.4, 18.0, 2.9], r: 0.44, region: "proximal" },
    { p: [8.5, 18.8, 3.6], r: 0.44, region: "proximal" },
    { p: [7.5, 18.3, 3.0], r: 0.44, region: "proximal" },
    { p: [7.4, 17.1, 2.4], r: 0.44, region: "proximal" },
    { p: [8.4, 16.5, 2.0], r: 0.44, region: "proximal" },
    { p: [9.5, 16.6, 1.5], r: 0.42, region: "proximal" },
    { p: [9.9, 15.6, 1.1], r: 0.4, region: "proximal" },
    { p: [9.0, 14.6, 0.8], r: 0.34, region: "alca-descendente" },
    { p: [8.6, 13.2, 0.8], r: 0.24, region: "alca-descendente" },
    { p: [8.5, 10.6, 0.8], r: 0.23, region: "alca-descendente" },
    { p: [8.5, 8.4, 0.8], r: 0.23, region: "alca-descendente" },
    { p: [7.8, 7.3, 0.8], r: 0.24, region: "alca-ascendente" },
    { p: [7.1, 8.4, 0.8], r: 0.24, region: "alca-ascendente" },
    { p: [7.0, 11.0, 0.8], r: 0.26, region: "alca-ascendente" },
    { p: [7.0, 13.4, 0.9], r: 0.33, region: "alca-ascendente" },
    { p: [6.9, 15.6, 1.0], r: 0.35, region: "alca-ascendente" },
    { p: [6.7, 17.0, 1.2], r: 0.36, region: "distal" },
    { p: [6.0, 18.1, 1.8], r: 0.36, region: "distal" },
    { p: [6.3, 19.2, 2.6], r: 0.36, region: "distal" },
    { p: [5.4, 20.0, 3.0], r: 0.36, region: "distal" },
    { p: [4.6, 19.3, 2.4], r: 0.38, region: "distal" },
    { p: [4.15, 18.2, 1.7], r: 0.44, region: "coletor" },
    { p: [4.1, 16.4, 1.4], r: 0.46, region: "coletor" },
    { p: [4.1, 14.2, 1.3], r: 0.5, region: "coletor" },
    { p: [4.15, 12.2, 1.1], r: 0.52, region: "coletor" },
    { p: [4.3, 11.0, 0.8], r: 0.5, region: "coletor" },
  ],
  stations: [
    {
      at: ["capsula", 0.02],
      title: "Onde o xixi começa",
      text: "O novelo vermelho é o glomérulo, um tufo de capilares com cerca de 200 μm. A pressão empurra de 10 a 20% do plasma pelo filtro para dentro da cápsula de Bowman.",
      observe: "O sangue fica nos capilares. Só água e moléculas pequenas atravessam a parede.",
      sourceId: "openstaxKidney",
    },
    {
      at: ["proximal", 0.05],
      title: "Túbulo proximal",
      text: "Cerca de 67% da água e do sódio filtrados voltam para o sangue aqui, junto com quase toda a glicose e os aminoácidos.",
      observe: "Os pelinhos na parede são as microvilosidades, a borda em escova.",
      sourceId: "openstaxTubules",
    },
    {
      at: ["alca-descendente", 0.1],
      title: "Alça de Henle: descida",
      text: "O túbulo fica fino e mergulha na medula do rim. A água sai livremente pela parede, e o líquido fica cada vez mais concentrado.",
      observe: "Lá embaixo há uma curva fechada, em grampo.",
      sourceId: "openstaxTubules",
    },
    {
      at: ["alca-ascendente", 0.12],
      title: "Alça de Henle: subida",
      text: "Na subida o túbulo é a continuação do mesmo tubo. Aqui saem sais, e a parede volta a engrossar.",
      observe: "O caminho agora vai para cima, de volta ao córtex.",
      sourceId: "openstaxTubules",
    },
    {
      at: ["distal", 0.08],
      title: "Túbulo distal",
      text: "O início dele encosta nas arteríolas do glomérulo. Células dessa parede medem o líquido que passa e ajudam a regular a filtração.",
      observe: "O túbulo volta a fazer curvas antes de chegar ao ducto coletor.",
      sourceId: "openstaxKidney",
    },
    {
      at: ["coletor", 0.06],
      title: "Ducto coletor",
      text: "Dos cerca de 180 litros filtrados por dia, uns 18 chegam até aqui. O hormônio ADH decide quanta água ainda volta para o sangue. No fim saem só 1 a 2 litros.",
      observe: "As aberturas escuras são outros túbulos chegando ao mesmo ducto.",
      sourceId: "openstaxTubules",
    },
  ],
  landmarks: [
    { name: "Glomérulo", at: ["capsula", 0.5], toward: { superior: 1 }, p: [10.9, 21.9, 2.9] },
    { name: "Borda em escova", at: ["proximal", 0.45], toward: { inferior: 1 } },
    { name: "Curva da alça", at: ["alca-ascendente", 0.02], toward: { inferior: 1 } },
    { name: "Outro túbulo chegando", at: ["coletor", 0.24], toward: { left: 1, anterior: 0.3 }, depth: 0.1 },
    { name: "Outro túbulo chegando", at: ["coletor", 0.62], toward: { anterior: 1, left: 0.3 }, depth: 0.1 },
  ],
};

// ───────────── Do cálice à bexiga ─────────────

const calyces = dress(piece(flip(piece(kidney, ["juncao", "pelve", "calice-maior", "colo-do-calice", "calice-menor"])), undefined, [4.1, 4.6, -3.0]), {
  "calice-menor": { features: [{ kind: "chamber", radius: 0.72 }], speed: 0.8 },
});
const BLADDER: Vec = [0, -23.4, 2.4];
const bladder: Region = {
  id: "bexiga",
  name: "Bexiga",
  color: "#e3b0a2",
  up: "anterior",
  speed: 1.3,
  room: {
    center: BLADDER,
    radii: [3.6, 3.3, 3.4],
    folds: 0.09,
    marks: [
      // Trígono: a área lisa e mais rosada entre os óstios e a saída.
      { toward: { inferior: 1, posterior: 0.62 }, size: 1.35, depth: 0, color: "#e58f86" },
    ],
  },
  // O ureter direito chega em espelho ao esquerdo, atravessando a parede de lado.
  features: [{ kind: "bore", at: 0.62, toward: { right: 1.31, inferior: 2.2, posterior: 2.2 }, radius: 0.12, length: 5, lip: 0.05, path: [[-1.75, -25.5, -0.35], [-2.5, -24.3, -1.4], [-3.4, -21.6, -2.5]] }],
};
const ureter: Piece = {
  regions: [...ureterPart.regions.filter((r) => r.id !== "pelve" && r.id !== "bexiga").map((r) => ({ ...r, speed: 2.3 })), bladder],
  knots: [
    { p: [4.5, 1.8, -2.8], r: 0.24, region: "abdominal" },
    { p: [4.2, -3.5, -2.6], r: 0.25, region: "abdominal" },
    { p: [3.9, -9.0, -2.4], r: 0.25, region: "abdominal" },
    { p: [3.6, -14.0, -2.0], r: 0.24, region: "pelvico" },
    { p: [3.8, -18.0, -2.8], r: 0.25, region: "pelvico" },
    { p: [3.4, -21.5, -2.5], r: 0.25, region: "pelvico" },
    { p: [2.5, -24.2, -1.4], r: 0.22, region: "intramural" },
    { p: [1.8, -25.4, -0.5], r: 0.16, region: "intramural" },
    { p: [1.31, -25.6, 0.19], r: 0.15, region: "bexiga" },
    { p: [0.5, -24.2, 1.7], r: 0.4, region: "bexiga" },
    { p: [-0.3, -22.7, 2.9], r: 0.45, region: "bexiga" },
    { p: [-0.35, -22.9, 3.7], r: 0.45, region: "bexiga" },
    { p: [-0.05, -24.6, 2.8], r: 0.45, region: "bexiga" },
  ],
  stations: [
    ...ureterPart.stations.filter((s) => s.at[0] !== "pelve" && s.at[0] !== "bexiga"),
    {
      at: ["bexiga", 0.03],
      title: "Bexiga",
      text: "Os dois ureteres desembocam na base da bexiga. Ela guarda a urina, e a vontade de urinar aparece por volta de 150 mL.",
      observe: "O outro óstio solta jatos de urina, empurrados pelas ondas do ureter.",
      sourceId: "openstaxUrineTransport",
    },
    {
      at: ["bexiga", 0.55],
      title: "Trígono e saída",
      text: "Os dois óstios e a saída da uretra formam um triângulo na base da bexiga, o trígono. Na micção o músculo detrusor contrai, e o esfíncter interno relaxa por reflexo.",
      observe: "A câmera vira para baixo: a abertura entre os dois óstios é a saída.",
      sourceId: "openstaxUrineTransport",
    },
  ],
  landmarks: [
    ...ureterPart.landmarks.filter((m) => m.at[0] !== "bexiga"),
    { name: "Óstio ureteral direito", at: ["bexiga", 0.62], toward: { posterior: 1 }, p: [-1.26, -25.5, 0.28] },
    { name: "Óstio ureteral esquerdo", at: ["bexiga", 0.7], toward: { posterior: 1 }, p: [1.26, -25.5, 0.28] },
    { name: "Trígono", at: ["bexiga", 0.85], toward: { posterior: 1 }, p: [0, -26.0, 0.65] },
    { name: "Músculo detrusor", at: ["bexiga", 0.4], toward: { anterior: 1 }, p: [0.8, -21.6, 5.0] },
  ],
};

// ───────────── Uretra ─────────────

/** `door`: onde a uretra começava na bexiga do trajeto antigo; ali ela se encaixa na saída da bexiga. */
function urethra(part: Piece, door: Vec, r: number): Piece {
  const inside = piece(part, part.regions.map((x) => x.id).filter((id) => id !== "bexiga"));
  const out = flip({ ...inside, knots: [...inside.knots, { p: door, r, region: "colo-vesical" }] });
  const set = Object.fromEntries(out.regions.map((x) => [x.id, { speed: x.id === "esponjosa" ? 1.6 : 0.9 }]));
  return dress(piece(out, undefined, [-door[0], -26.6 - door[1], 1.55 - door[2]]), set);
}
const male = urethra(maleUrethra, [0, 0, -1.3], 0.4),
  female = urethra(femaleUrethra, [0, -0.7, 1.2], 0.38);

/** Do cálice até sair do corpo. */
const below = (woman: boolean) => weld(calyces, ureter, woman ? female : male);
/** O xixi inteiro, com o néfron no começo. A viagem da água chega aqui pelo sangue. */
export const urinary = (woman: boolean): Piece => weld(nephron, below(woman));

const urine = (woman: boolean): LumenRoute => ({
  id: woman ? "urina-feminina" : "urina",
  title: woman ? "Xixi da mulher · do rim até sair" : "Xixi do homem · do rim até sair",
  short: woman ? "Xixi da mulher" : "Xixi do homem",
  organ: "kidneys",
  mode: "urine",
  opensOut: true,
  ...urinary(woman),
  stop: ["meato", 0.95],
  glances: [tuftGlance],
  switches: [{ ...bodySwitch("urina", "urina-feminina", woman), from: undefined }],
});
/** No começo a câmera olha para o glomérulo. */
export const tuftGlance = { at: ["capsula", 0.02] as [string, number], toward: { right: 1, posterior: 0.35, inferior: 0.1 }, turn: 1.2, width: 0.9 };
export const bodySwitch = (man: LumenRoute["id"], woman: LumenRoute["id"], now: boolean): NonNullable<LumenRoute["switches"]>[number] => ({
  label: "Corpo",
  from: ["pelvico", 0.1],
  until: ["bexiga", 0.98],
  options: [
    { label: "Homem", route: man, on: !now },
    { label: "Mulher", route: woman, on: now },
  ],
});
export const urinaryRoutes = { urina: urine(false), "urina-feminina": urine(true) };
