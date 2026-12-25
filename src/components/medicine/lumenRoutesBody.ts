import type { LumenRoute } from "./lumenRoutes";
import { enlarge } from "./lumenWeld";

/**
 * Caminhos da bile (do fígado ao duodeno) e do líquor (pelos ventrículos do encéfalo). Medidas em centímetros.
 * Textos conferidos em OpenStax Anatomy and Physiology 2e (13.3 e 23.6).
 */
type BodyId = "vias-biliares" | "ventriculos";

const ependyma = "#dcbab1",
  bile = "#c9a283";

export const bodyRoutes: Record<BodyId, LumenRoute> = {
  // Os ventrículos são estreitos: ampliados, dá para ver o plexo, o aqueduto e as três saídas.
  ventriculos: enlarge({
    id: "ventriculos",
    title: "Dentro do cérebro · o caminho do líquor pelos ventrículos",
    short: "Cérebro por dentro (líquor)",
    organ: "brain",
    mode: "csf",
    regions: [
      {
        id: "corpo-lateral",
        name: "Ventrículo lateral",
        color: ependyma,
        up: "superior",
        features: [{ kind: "mound", at: 0.5, width: 0.35, toward: { inferior: 1, right: 0.5 }, height: 0.18, spread: 0.5, frill: 9, color: "#b86560" }],
      },
      { id: "forame", name: "Forame interventricular", color: ependyma, up: "superior" },
      {
        id: "terceiro",
        name: "Terceiro ventrículo",
        color: "#d8b3ab",
        up: "superior",
        features: [{ kind: "mound", at: 0.4, width: 0.3, toward: { superior: 1 }, height: 0.12, spread: 0.45, frill: 12, color: "#b86560" }],
      },
      { id: "aqueduto", name: "Aqueduto cerebral", color: "#d7b9b0", up: "superior" },
      {
        id: "quarto",
        name: "Quarto ventrículo",
        color: "#d6b2aa",
        up: "superior",
        features: [
          { kind: "mound", at: 0.45, width: 0.25, toward: { posterior: 1, superior: 0.4 }, height: 0.1, spread: 0.5, frill: 10, color: "#b86560" },
          { kind: "bore", at: 0.7, toward: { left: 1 }, radius: 0.1, length: 1.6, bend: { anterior: 1 } },
          { kind: "bore", at: 0.7, toward: { right: 1 }, radius: 0.1, length: 1.6, bend: { anterior: 1 } },
        ],
      },
      { id: "abertura", name: "Abertura mediana", color: ependyma, up: "superior" },
      { id: "subaracnoide", name: "Espaço subaracnóideo", color: "#cfb5ae", up: "superior", features: [{ kind: "chamber", radius: 0.9 }] },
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
      { p: [0, -4.0, -3.4], r: 0.75, region: "subaracnoide" },
      // O espaço continua descendo em volta da medula, em curva, além de onde a câmera para.
      { p: [0, -5.2, -3.0], r: 0.75, region: "subaracnoide" },
      { p: [0, -6.4, -1.9], r: 0.7, region: "subaracnoide" },
      { p: [0, -8.0, -1.4], r: 0.65, region: "subaracnoide" },
      { p: [0, -11.0, -1.6], r: 0.6, region: "subaracnoide" },
    ],
    stations: [
      {
        at: ["corpo-lateral", 0.08],
        title: "Ventrículo lateral",
        text: "O cérebro tem quatro espaços cheios de líquido, os ventrículos, todos ligados. Você está no maior deles; há um em cada metade do cérebro. O líquido é o líquor: o plexo corioide fabrica cerca de 500 mL por dia.",
        observe: "O tecido vermelho e franjado no chão é o plexo corioide, a fábrica do líquor.",
        sourceId: "openstaxCnsCirculation",
      },
      {
        at: ["forame", 0.2],
        title: "Forame interventricular",
        text: "É a passagem do ventrículo lateral para o terceiro ventrículo, que fica bem no meio do cérebro. Há uma de cada lado.",
        observe: "O caminho estreita bastante antes de entrar no terceiro ventrículo.",
        sourceId: "openstaxCnsCirculation",
      },
      {
        at: ["terceiro", 0.15],
        title: "Terceiro ventrículo",
        text: "Uma fenda estreita e alta no meio do cérebro. Os dois ventrículos laterais despejam o líquor aqui, e dele o líquor segue pelo aqueduto.",
        observe: "No teto também há plexo corioide.",
        sourceId: "openstaxCnsCirculation",
      },
      {
        at: ["aqueduto", 0.15],
        title: "Aqueduto cerebral",
        text: "Um canal de cerca de 15 mm, o ponto mais estreito do caminho. Se ele se fecha, o líquor se acumula atrás e os ventrículos incham: é uma causa comum de hidrocefalia.",
        observe: "Repare como a passagem aperta de repente.",
        sourceId: "statpearlsAqueduct",
      },
      {
        at: ["quarto", 0.2],
        title: "Quarto ventrículo",
        text: "Fica entre o cerebelo e o tronco do encéfalo. É daqui que o líquor sai: por duas aberturas laterais e uma no meio.",
        observe: "Olhe para os dois lados: cada abertura lateral é um tubo que leva para fora do cérebro.",
        sourceId: "openstaxCnsCirculation",
      },
      {
        at: ["subaracnoide", 0.04],
        title: "Espaço subaracnóideo",
        text: "Você saiu do cérebro. O líquor corre por fora dele e da medula espinal, protegendo contra pancadas. Depois passa por pequenas saliências da membrana em volta, as granulações aracnóideas, e volta para o sangue.",
        observe: "Fim do caminho: fabricado do sangue, o líquor volta para o sangue.",
        sourceId: "openstaxCnsCirculation",
      },
    ],
    landmarks: [
      { name: "Plexo corioide", at: ["corpo-lateral", 0.5], toward: { inferior: 1, right: 0.5 } },
      { name: "Forame interventricular", at: ["forame", 0.55], toward: { superior: 1, anterior: 0.3 } },
      { name: "Plexo corioide do terceiro ventrículo", at: ["terceiro", 0.4], toward: { superior: 1 } },
      { name: "Plexo corioide do quarto ventrículo", at: ["quarto", 0.45], toward: { posterior: 1, superior: 0.4 } },
      { name: "Abertura mediana", at: ["quarto", 0.98], toward: { superior: 1 } },
      { name: "Abertura lateral esquerda", at: ["quarto", 0.7], toward: { left: 1 }, depth: 0.05 },
      { name: "Abertura lateral direita", at: ["quarto", 0.7], toward: { right: 1 }, depth: 0.05 },
    ],
    stop: ["subaracnoide", 0.11],
  }, 2.6, "ampliado"),

  "vias-biliares": enlarge({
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
        features: [{ kind: "bore", at: 0.16, toward: { left: 1 }, radius: 0.2, length: 3.4, lean: -0.25, bend: { superior: 1 } }],
      },
      {
        id: "cistico",
        name: "Junção com o ducto cístico",
        color: bile,
        up: "anterior",
        features: [{ kind: "bore", at: 0.5, toward: { right: 1, anterior: 0.3 }, radius: 0.17, length: 3.6, lean: -0.15, bend: { anterior: 1, superior: 0.4 }, folds: 0.22 }],
      },
      { id: "coledoco", name: "Ducto colédoco", color: "#c69d80", up: "anterior", features: [{ kind: "folds", count: 4, depth: 0.12 }] },
      {
        id: "ampola",
        name: "Ampola hepatopancreática",
        color: "#c99a7f",
        up: "anterior",
        features: [
          { kind: "bore", at: 0.1, toward: { left: 1, posterior: 0.3 }, radius: 0.085, length: 4, lean: -0.15, bend: { superior: 1 }, color: "#dcb893" },
          { kind: "sphincter", at: 0.6, width: 0.16, closed: 0.75 },
        ],
      },
      { id: "duodeno", name: "Duodeno", color: "#e2a183", up: "anterior", features: [{ kind: "plicae", count: 17, height: 0.18 }, { kind: "villi", length: [0.05, 0.09], spacing: 0.05 }] },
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
      { p: [-3.7, -5.3, 0.4], r: 1.15, region: "duodeno" },
      { p: [-4.6, -6.8, 0.6], r: 1.3, region: "duodeno" },
      { p: [-4.7, -8.9, 0.5], r: 1.3, region: "duodeno" },
      // O duodeno continua: desce e vira para a esquerda, além de onde a câmera para.
      { p: [-4.0, -10.9, 0.4], r: 1.3, region: "duodeno" },
      { p: [-2.0, -12.0, 0.3], r: 1.3, region: "duodeno" },
      { p: [0.6, -12.2, 0.4], r: 1.25, region: "duodeno" },
      { p: [3.6, -11.6, 0.6], r: 1.2, region: "duodeno" },
    ],
    stations: [
      {
        at: ["hepatico-direito", 0.1],
        title: "Ductos hepáticos",
        text: "A bile é feita no fígado e sai por dois tubos, os ductos hepáticos direito e esquerdo. Eles se juntam e formam um só, o ducto hepático comum.",
        observe: "A abertura lateral adiante é a chegada do ducto hepático esquerdo.",
        sourceId: "openstaxLiver",
      },
      {
        at: ["cistico", 0.2],
        title: "Ducto cístico",
        text: "Aqui chega o ducto cístico, o tubo que vem da vesícula biliar. Daqui para baixo, o tubo passa a se chamar ducto colédoco.",
        observe: "A abertura escura do lado direito é a chegada do ducto cístico.",
        sourceId: "openstaxLiver",
      },
      {
        at: ["coledoco", 0.1],
        title: "Ducto colédoco",
        text: "Entre as refeições, a saída lá embaixo fica fechada. A bile não passa e vai para a vesícula biliar, que a guarda.",
        observe: "Com o botão Refeição ligado, a bile segue até o duodeno.",
        sourceId: "openstaxLiver",
      },
      {
        at: ["ampola", 0.15],
        title: "Ampola hepatopancreática",
        text: "Aqui o colédoco encontra o ducto do pâncreas. O lugar do encontro é a ampola, e um anel de músculo liso controla a saída para o duodeno.",
        observe: "Em jejum o esfíncter fica fechado; na refeição ele relaxa.",
        sourceId: "openstaxLiver",
      },
      {
        at: ["duodeno", 0.04],
        title: "Duodeno",
        text: "A bile e o suco do pâncreas chegam ao duodeno. Quando você come, a vesícula aperta e manda para cá a bile que guardou.",
        observe: "Olhe para trás: a saída da ampola fica na parede do duodeno.",
        sourceId: "openstaxLiver",
      },
    ],
    landmarks: [
      { name: "Chegada do ducto hepático esquerdo", at: ["hepatico-comum", 0.16], toward: { left: 1 }, depth: 0.05, near: 1.7 },
      { name: "Ducto cístico", at: ["cistico", 0.5], toward: { right: 1, anterior: 0.3 }, depth: 0.2, near: 1.7 },
      { name: "Ducto pancreático principal", at: ["ampola", 0.1], toward: { left: 1, posterior: 0.3 }, depth: 0.2 },
      { name: "Esfíncter da ampola", at: ["ampola", 0.6], toward: { anterior: 1 } },
    ],
    stop: ["duodeno", 0.16],
  }, 1.7, "ampliado"),

};

