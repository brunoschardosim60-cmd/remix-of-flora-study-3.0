import type { LumenRoute } from "./lumenRoutes";

/**
 * Caminhos da bile (do fígado ao duodeno) e do líquor (pelos ventrículos do encéfalo). Medidas em centímetros.
 * Textos conferidos em OpenStax Anatomy and Physiology 2e (13.3 e 23.6).
 */
type BodyId = "vias-biliares" | "ventriculos";

const ependyma = "#dcbab1",
  bile = "#c9a283";

export const bodyRoutes: Record<BodyId, LumenRoute> = {
  ventriculos: {
    id: "ventriculos",
    title: "Ventrículos do encéfalo · o caminho do líquor",
    short: "Ventrículos do encéfalo",
    organ: "brain",
    mode: "csf",
    regions: [
      {
        id: "corpo-lateral",
        name: "Ventrículo lateral",
        color: ependyma,
        up: "superior",
        features: [{ kind: "mound", at: 0.5, width: 0.35, toward: { inferior: 1, right: 0.5 }, height: 0.18, spread: 0.5, frill: 9, color: "#b84b4f" }],
      },
      { id: "forame", name: "Forame interventricular", color: ependyma, up: "superior" },
      {
        id: "terceiro",
        name: "Terceiro ventrículo",
        color: "#d8b3ab",
        up: "superior",
        features: [{ kind: "mound", at: 0.4, width: 0.3, toward: { superior: 1 }, height: 0.12, spread: 0.45, frill: 12, color: "#b84b4f" }],
      },
      { id: "aqueduto", name: "Aqueduto cerebral", color: "#d7b9b0", up: "superior" },
      {
        id: "quarto",
        name: "Quarto ventrículo",
        color: "#d6b2aa",
        up: "superior",
        features: [
          { kind: "mound", at: 0.45, width: 0.25, toward: { posterior: 1, superior: 0.4 }, height: 0.1, spread: 0.5, frill: 10, color: "#b84b4f" },
          { kind: "mound", at: 0.75, width: 0.08, toward: { left: 1 }, height: -0.12, spread: 0.3 },
          { kind: "mound", at: 0.75, width: 0.08, toward: { right: 1 }, height: -0.12, spread: 0.3 },
        ],
      },
      { id: "abertura", name: "Abertura mediana", color: ependyma, up: "superior" },
      { id: "subaracnoide", name: "Espaço subaracnóideo", color: "#cfb5ae", up: "superior", features: [{ kind: "chamber", radius: 1.0 }] },
    ],
    knots: [
      { p: [1.6, 2.3, -1.6], r: 0.55, region: "corpo-lateral", aspect: 0.6 },
      { p: [1.4, 2.7, 0.4], r: 0.55, region: "corpo-lateral", aspect: 0.6 },
      { p: [0.7, 2.3, 1.7], r: 0.3, region: "forame" },
      { p: [0.25, 1.9, 2.1], r: 0.16, region: "forame" },
      { p: [0, 1.4, 1.9], r: 0.15, region: "terceiro", aspect: 4.2 },
      { p: [0, 1.1, 0.8], r: 0.16, region: "terceiro", aspect: 4 },
      { p: [0, 0.9, -0.2], r: 0.14, region: "terceiro", aspect: 3 },
      { p: [0, 0.6, -0.7], r: 0.09, region: "aqueduto" },
      { p: [0, 0.0, -1.4], r: 0.08, region: "aqueduto" },
      { p: [0, -0.5, -1.9], r: 0.4, region: "quarto", aspect: 0.45 },
      { p: [0, -1.2, -2.3], r: 0.45, region: "quarto", aspect: 0.5 },
      { p: [0, -1.8, -2.7], r: 0.14, region: "abertura" },
      { p: [0, -2.3, -3.0], r: 0.5, region: "subaracnoide" },
      { p: [0, -3.2, -3.3], r: 0.7, region: "subaracnoide" },
      { p: [0, -4.0, -3.4], r: 0.7, region: "subaracnoide" },
    ],
    stations: [
      {
        at: ["corpo-lateral", 0.08],
        title: "Ventrículo lateral",
        text: "O líquor, ou líquido cerebrospinal, é produzido pelo plexo corioide, presente nos ventrículos. A produção total é de cerca de 500 mL por dia.",
        observe: "O tecido avermelhado e franjado no assoalho é o plexo corioide.",
        sourceId: "openstaxCnsCirculation",
      },
      {
        at: ["forame", 0.2],
        title: "Forame interventricular",
        text: "Dos ventrículos laterais, o líquor passa pelos forames interventriculares e chega ao terceiro ventrículo, na linha média.",
        observe: "O caminho estreita bastante antes de entrar no terceiro ventrículo.",
        sourceId: "openstaxCnsCirculation",
      },
      {
        at: ["terceiro", 0.15],
        title: "Terceiro ventrículo",
        text: "Uma cavidade estreita e alta na linha média. Do terceiro ventrículo, o líquor segue pelo aqueduto cerebral até o quarto ventrículo.",
        observe: "No teto também há plexo corioide.",
        sourceId: "openstaxCnsCirculation",
      },
      {
        at: ["aqueduto", 0.15],
        title: "Aqueduto cerebral",
        text: "Canal que liga o terceiro ao quarto ventrículo. Neste modelo, é o trecho mais fino de todo o caminho do líquor.",
        observe: "Repare como a luz da câmera quase toca as paredes.",
        sourceId: "openstaxCnsCirculation",
      },
      {
        at: ["quarto", 0.2],
        title: "Quarto ventrículo",
        text: "Do quarto ventrículo, o líquor sai pelas aberturas mediana e laterais para o espaço subaracnóideo, em volta do encéfalo e da medula.",
        observe: "As duas aberturas escuras nos lados são as aberturas laterais.",
        sourceId: "openstaxCnsCirculation",
      },
      {
        at: ["subaracnoide", 0.15],
        title: "Espaço subaracnóideo",
        text: "O líquor circula ao redor do sistema nervoso central e é reabsorvido pelas granulações aracnóideas para os seios da dura-máter.",
        observe: "Aqui termina o percurso pelos ventrículos.",
        sourceId: "openstaxCnsCirculation",
      },
    ],
    landmarks: [
      { name: "Plexo corioide", at: ["corpo-lateral", 0.5], toward: { inferior: 1, right: 0.5 } },
      { name: "Plexo corioide do terceiro ventrículo", at: ["terceiro", 0.4], toward: { superior: 1 } },
      { name: "Plexo corioide do quarto ventrículo", at: ["quarto", 0.45], toward: { posterior: 1, superior: 0.4 } },
      { name: "Abertura lateral esquerda", at: ["quarto", 0.75], toward: { left: 1 }, depth: 0.2 },
      { name: "Abertura lateral direita", at: ["quarto", 0.75], toward: { right: 1 }, depth: 0.2 },
    ],
    stop: ["subaracnoide", 0.45],
  },

  "vias-biliares": {
    id: "vias-biliares",
    title: "Vias biliares · do fígado ao duodeno",
    short: "Vias biliares",
    organ: "liver",
    mode: "bile",
    pump: "meal",
    regions: [
      { id: "hepatico-direito", name: "Ducto hepático direito", color: bile, up: "anterior" },
      {
        id: "hepatico-comum",
        name: "Ducto hepático comum",
        color: bile,
        up: "anterior",
        features: [{ kind: "mound", at: 0.06, width: 0.07, toward: { left: 1 }, height: -0.38, spread: 0.32 }],
      },
      {
        id: "cistico",
        name: "Junção com o ducto cístico",
        color: bile,
        up: "anterior",
        features: [{ kind: "mound", at: 0.5, width: 0.1, toward: { right: 1, anterior: 0.3 }, height: -0.42, spread: 0.3 }],
      },
      { id: "coledoco", name: "Ducto colédoco", color: "#c69d80", up: "anterior", features: [{ kind: "folds", count: 4, depth: 0.12 }] },
      {
        id: "ampola",
        name: "Ampola hepatopancreática",
        color: "#c99a7f",
        up: "anterior",
        features: [
          { kind: "mound", at: 0.3, width: 0.07, toward: { left: 1, posterior: 0.3 }, height: -0.4, spread: 0.3 },
          { kind: "sphincter", at: 0.6, width: 0.16, closed: 0.75 },
        ],
      },
      { id: "duodeno", name: "Duodeno", color: "#d9a07e", up: "anterior", features: [{ kind: "plicae", count: 9, height: 0.14 }] },
    ],
    knots: [
      { p: [-5.2, 4.6, 0.6], r: 0.22, region: "hepatico-direito" },
      { p: [-4.3, 4.1, 0.9], r: 0.24, region: "hepatico-direito" },
      { p: [-3.6, 3.5, 1.1], r: 0.3, region: "hepatico-comum" },
      { p: [-3.2, 2.5, 1.0], r: 0.3, region: "hepatico-comum" },
      { p: [-3.0, 1.8, 0.9], r: 0.32, region: "cistico" },
      { p: [-2.8, 0.6, 0.6], r: 0.34, region: "coledoco" },
      { p: [-2.5, -1.6, 0.1], r: 0.34, region: "coledoco" },
      { p: [-2.3, -3.4, -0.3], r: 0.32, region: "coledoco" },
      { p: [-2.4, -4.3, -0.3], r: 0.38, region: "ampola" },
      { p: [-2.9, -4.8, 0.0], r: 0.3, region: "ampola" },
      { p: [-3.6, -5.2, 0.4], r: 1.2, region: "duodeno" },
      { p: [-3.9, -6.9, 0.6], r: 1.3, region: "duodeno" },
      { p: [-3.8, -8.9, 0.5], r: 1.3, region: "duodeno" },
    ],
    stations: [
      {
        at: ["hepatico-direito", 0.1],
        title: "Ductos hepáticos",
        text: "A bile produzida no fígado sai pelos ductos hepáticos direito e esquerdo, que se unem e formam o ducto hepático comum.",
        observe: "A abertura lateral adiante é a chegada do ducto hepático esquerdo.",
        sourceId: "openstaxLiver",
      },
      {
        at: ["cistico", 0.2],
        title: "Ducto cístico",
        text: "O ducto cístico, que vem da vesícula biliar, se une ao ducto hepático comum. Juntos, eles formam o ducto colédoco.",
        observe: "A abertura escura do lado direito é a chegada do ducto cístico.",
        sourceId: "openstaxLiver",
      },
      {
        at: ["coledoco", 0.1],
        title: "Ducto colédoco",
        text: "Entre as refeições, a ampola fica fechada e a bile é desviada para a vesícula biliar, onde fica armazenada.",
        observe: "Com o botão Refeição ligado, a bile segue até o duodeno.",
        sourceId: "openstaxLiver",
      },
      {
        at: ["ampola", 0.15],
        title: "Ampola hepatopancreática",
        text: "O colédoco se junta ao ducto pancreático principal na ampola hepatopancreática. Um esfíncter de músculo liso controla a saída para o duodeno.",
        observe: "Em jejum o esfíncter fica fechado; na refeição ele relaxa.",
        sourceId: "openstaxLiver",
      },
      {
        at: ["duodeno", 0.15],
        title: "Duodeno",
        text: "A bile e o suco pancreático chegam ao duodeno. Quando estimulada, a vesícula biliar impulsiona a bile armazenada para cá.",
        observe: "Olhe para trás: a saída da ampola fica na parede do duodeno.",
        sourceId: "openstaxLiver",
      },
    ],
    landmarks: [
      { name: "Chegada do ducto hepático esquerdo", at: ["hepatico-comum", 0.06], toward: { left: 1 }, depth: 0.2 },
      { name: "Ducto cístico", at: ["cistico", 0.5], toward: { right: 1, anterior: 0.3 }, depth: 0.2 },
      { name: "Ducto pancreático principal", at: ["ampola", 0.3], toward: { left: 1, posterior: 0.3 }, depth: 0.2 },
      { name: "Esfíncter da ampola", at: ["ampola", 0.6], toward: { anterior: 1 } },
    ],
    stop: ["duodeno", 0.5],
  },

};

