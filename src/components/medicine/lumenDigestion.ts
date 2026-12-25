import type { Knot, LumenRoute, Region } from "./lumenRoutes";
import { nasoAnnex, oral, throat } from "./lumenAirway";
import { dress, piece, weld, type Piece } from "./lumenWeld";

/**
 * Digestão num tubo só: dos lábios ao ânus, sem troca de cena.
 * Medidas em centímetros. O esôfago tem o comprimento real; os intestinos foram encurtados para caber na vista
 * e ficam no lugar deles no abdome: o cólon emoldura o delgado, e o transverso passa na frente do estômago.
 * Textos conferidos em OpenStax Anatomy and Physiology 2e (23.3, 23.4 e 23.5).
 */
const esophagus = "#e8b9ad",
  gastric = "#d9806d",
  antrum = "#dc8a74",
  colon = "#e6b19f",
  rectum = "#e0a08f";

/** A faringe continua a boca, na posição em que ela encosta na garganta. */
const PHARYNX: Knot[] = [
  { p: [0, -4.7, 0], r: 1.45, region: "laringofaringe" },
  { p: [0, -5.75, -0.2], r: 1.62, region: "laringofaringe" },
  { p: [0, -6.7, -0.32], r: 1.45, region: "laringofaringe" },
  { p: [0, -7.6, -0.36], r: 1.05, region: "laringofaringe" },
];

/** Da boca ao esôfago: os textos da boca e a parte da faringe por onde só passa alimento. */
const pharynx: Piece = {
  regions: [
    {
      id: "laringofaringe",
      name: "Laringofaringe",
      color: "#d98a86",
      up: "anterior",
      features: [
        { kind: "leaf", at: 0.28, length: 1.38, width: 1.24, lean: 0.2, swallow: 1.74 },
        { kind: "larynx", at: 0.28, rise: 0.25 },
      ],
    },
  ],
  knots: PHARYNX,
  stations: [
    {
      at: ["labios", 0.05],
      title: "Boca e mastigação",
      text: "Os dentes cortam, trituram e esmagam a comida. O adulto tem 32 dentes permanentes: 8 incisivos, 4 caninos, 8 pré-molares e 12 molares. A criança tem 20 dentes de leite.",
      observe: "A mandíbula sobe e desce, e os pedaços ficam menores a cada mordida.",
      sourceId: "openstaxEsophagus",
    },
    {
      at: ["cavidade-oral", 0.08],
      title: "Língua, saliva e bolo",
      text: "A língua junta a comida num bolo. A saliva, de 1 a 1,5 litro por dia, molha tudo e já começa a digerir o amido, com uma enzima chamada amilase. Os pontinhos da língua são as papilas: as filiformes a deixam áspera; as fungiformes e outras sentem o gosto.",
      observe: "Os pedaços coloridos viram um bolo só antes de chegar à garganta.",
      sourceId: "openstaxEsophagus",
    },
    {
      at: ["istmo", 0.15],
      title: "Palato mole e úvula",
      text: "O céu da boca é duro na frente, porque tem osso, e mole atrás, porque é quase todo músculo. Da parte mole pende a úvula, a campainha da garganta. Dos lados ficam as tonsilas palatinas, as amígdalas.",
      observe: "A úvula pende no meio, com uma tonsila de cada lado. Ela vai subir na hora de engolir.",
      sourceId: "openstaxEsophagus",
    },
    {
      at: ["orofaringe", 0.1],
      title: "O caminho do nariz se fecha",
      text: "Para engolir, a língua empurra o bolo para a garganta. Até aqui é você quem manda. Nesse instante o palato mole sobe e encosta na parede de trás da garganta. Assim, a comida não vai para o nariz.",
      observe: "A câmera olha para cima, de dentro da garganta. Na frente está a boca, com a úvula no meio. Logo acima fica a passagem para o nariz: o palato mole sobe e a fecha.",
      sourceId: "statpearlsSwallowing",
    },
    {
      at: ["orofaringe", 0.72],
      // Só depois de olhar para o nariz: antes disso a câmera ainda está no assunto do cartão anterior.
      lead: 0.3,
      title: "A epiglote fecha",
      text: "Quando você respira, a epiglote fica em pé, e o ar entra na laringe. Quando engole, a laringe sobe, as pregas vocais se fecham e a epiglote se dobra por cima da entrada, como uma tampa: a comida não vai para a traqueia.",
      observe: "A folha clara na parede da frente é a epiglote. Atrás dela está a entrada da laringe. Quando a folha se dobra, o bolo desce pelos dois lados.",
      sourceId: "statpearlsSwallowing",
    },
    {
      at: ["laringofaringe", 0.62],
      title: "A garganta engole sozinha",
      text: "Daqui em diante é automático. A garganta avisa o bulbo, a parte do encéfalo logo acima da medula espinal. A respiração para por um instante, e os músculos da faringe empurram o bolo para baixo.",
      observe: "De cada lado da laringe há um sulco fundo: são os recessos piriformes. Por eles a comida contorna a laringe e chega ao esôfago.",
      sourceId: "statpearlsLaryngopharynx",
    },
    {
      at: ["esfincter-superior", 0.15],
      title: "Esfíncter esofágico superior",
      text: "É um anel de músculo na entrada do esôfago. Ele relaxa quando você engole e deixa o bolo passar. A chegada da comida dispara o peristaltismo, a onda de aperto que a empurra para baixo.",
      observe: "O anel abre quando você engole e fica fechado o resto do tempo.",
      sourceId: "openstaxEsophagus",
    },
  ],
  landmarks: [
    { name: "Epiglote", at: ["laringofaringe", 0.16], toward: { anterior: 1 }, p: [0.3, -5.1, 1.1] },
    { name: "Entrada da laringe", at: ["laringofaringe", 0.3], toward: { anterior: 1 }, p: [0, -6.2, 0.75] },
    { name: "Recesso piriforme direito", at: ["laringofaringe", 0.42], toward: { right: 1, anterior: 0.35 } },
    { name: "Recesso piriforme esquerdo", at: ["laringofaringe", 0.42], toward: { left: 1, anterior: 0.35 } },
  ],
};

/** Esôfago, estômago e o bulbo do duodeno. */
const stomach: Piece = {
  regions: [
    {
      id: "esfincter-superior",
      name: "Esfíncter esofágico superior",
      color: "#e3aa9e",
      up: "anterior",
      features: [
        { kind: "folds", count: 7, depth: 0.1 },
        // Fechado, a cartilagem cricóidea o achata contra a coluna: uma fenda de lado a lado.
        { kind: "sphincter", at: 0.2, width: 0.16, closed: 0.55, flat: { long: 0.86, wide: 0.1 } },
      ],
    },
    {
      id: "esofago",
      name: "Esôfago",
      color: esophagus,
      up: "anterior",
      features: [
        { kind: "folds", count: 6, depth: 0.32 },
        { kind: "peristalsis", speed: 4, spacing: 30, depth: 0.7, width: 1.4, lead: 2.6 },
      ],
    },
    {
      id: "esfincter-inferior",
      name: "Esfíncter esofágico inferior",
      color: esophagus,
      up: "anterior",
      features: [
        { kind: "folds", count: 6, depth: 0.3 },
        { kind: "sphincter", at: 0.55, width: 0.25, closed: 0.5 },
      ],
    },
    {
      id: "cardia",
      name: "Cárdia",
      color: gastric,
      up: "anterior",
      features: [
        // Linha Z: a mucosa pálida do esôfago encontra a avermelhada do estômago numa borda em dentes.
        { kind: "border", at: 0.055, teeth: 6, jag: 0.03, from: esophagus },
        { kind: "mound", at: 0.7, width: 0.3, toward: { superior: 1, left: 0.7 }, height: -1.8, spread: 1.0 },
        { kind: "ridges", count: 9, depth: 0.45, toward: { left: 1, inferior: 0.5 }, spread: 1.5 },
      ],
    },
    {
      id: "corpo",
      name: "Corpo do estômago",
      color: gastric,
      up: "anterior",
      features: [
        { kind: "chamber", radius: 3.9 },
        { kind: "ridges", count: 10, depth: 0.85, toward: { left: 1, inferior: 0.6 }, spread: 1.7 },
      ],
    },
    {
      id: "antro",
      name: "Antro pilórico",
      color: antrum,
      up: "anterior",
      features: [
        // As pregas do corpo acabam aqui: o antro é liso.
        { kind: "ridges", count: 8, depth: 0.09, toward: { inferior: 1 }, spread: 1.6 },
        { kind: "peristalsis", speed: 0.5, spacing: 10, depth: 0.42, width: 1.1 },
      ],
    },
    {
      id: "canal-pilorico",
      name: "Canal pilórico",
      color: antrum,
      up: "anterior",
      features: [{ kind: "folds", count: 7, depth: 0.14 }, { kind: "sphincter", at: 0.72, width: 0.18, closed: 0.6 }],
    },
    { id: "bulbo", name: "Bulbo duodenal", color: "#e2a183", up: "anterior", features: [{ kind: "chamber", radius: 1.5 }, { kind: "villi", length: [0.035, 0.06], spacing: 0.055 }] },
  ],
  knots: [
    { p: [0, 0, 0], r: 0.85, region: "esfincter-superior" },
    { p: [0.1, -2.4, -0.1], r: 0.85, region: "esfincter-superior" },
    { p: [0.4, -6.0, -0.4], r: 0.9, region: "esofago" },
    { p: [0.3, -10.6, -0.7], r: 0.9, region: "esofago" },
    { p: [0.6, -15.2, -0.5], r: 0.9, region: "esofago" },
    { p: [1.2, -19.4, 0.2], r: 0.9, region: "esofago" },
    { p: [1.9, -21.6, 0.8], r: 0.75, region: "esfincter-inferior" },
    { p: [2.7, -23.3, 1.3], r: 0.8, region: "esfincter-inferior" },
    { p: [4.0, -24.6, 1.9], r: 1.7, region: "cardia" },
    { p: [5.8, -26.0, 2.4], r: 2.7, region: "cardia" },
    { p: [7.4, -28.8, 2.6], r: 3.1, region: "corpo" },
    { p: [7.6, -32.4, 2.9], r: 2.4, region: "corpo" },
    { p: [5.8, -35.6, 3.2], r: 2.2, region: "corpo" },
    { p: [2.6, -36.8, 3.3], r: 1.8, region: "antro" },
    { p: [-0.6, -36.2, 3.1], r: 1.4, region: "antro" },
    { p: [-2.6, -35.1, 2.8], r: 0.8, region: "canal-pilorico" },
    { p: [-3.7, -34.4, 2.5], r: 0.7, region: "canal-pilorico" },
    { p: [-4.9, -33.7, 2.1], r: 1.2, region: "bulbo" },
    { p: [-6.2, -33.2, 1.5], r: 1.3, region: "bulbo" },
  ],
  stations: [
    {
      at: ["esfincter-superior", 0.2],
      title: "Esfíncter esofágico superior",
      text: "O esôfago começa aqui, no fim da garganta. Fechado, ele não é um círculo: a cartilagem cricóidea o aperta contra a coluna, e a abertura vira uma fenda de lado a lado. Ele abre quando você engole e fecha em seguida.",
      observe: "De longe, veja a fenda fechada. Quando o bolo chega, a laringe sobe, o músculo relaxa e a passagem se arredonda.",
      sourceId: "upperSphincterReview",
    },
    {
      at: ["esofago", 0.08],
      title: "Esôfago",
      text: "É um tubo de músculo com cerca de 25 cm, atrás da traqueia, que desce quase reto pelo meio do peito. Por dentro ele é forrado por várias camadas de células chatas.",
      observe: "A parede aqui é clara. Repare na cor quando chegar ao estômago.",
      sourceId: "openstaxEsophagus",
    },
    {
      at: ["esofago", 0.5],
      title: "A onda que empurra",
      text: "Ondas de aperto, o peristaltismo, levam o bolo até o estômago. Um sólido demora de 4 a 8 segundos; um líquido, cerca de 1. O músculo é esquelético no terço de cima, liso no de baixo, e no meio há os dois.",
      observe: "A onda de contração desce apertando a parede e empurra o bolo à frente dela.",
      sourceId: "openstaxEsophagus",
    },
    {
      at: ["esfincter-inferior", 0.25],
      title: "Esfíncter esofágico inferior",
      text: "Aqui o esôfago atravessa o diafragma por uma abertura, o hiato. O anel do fim, o esfíncter esofágico inferior, relaxa para a comida passar e fecha para o ácido do estômago não voltar.",
      observe: "O estreitamento logo antes do estômago é o esfíncter.",
      sourceId: "openstaxEsophagus",
    },
    {
      at: ["cardia", 0.25],
      title: "Cárdia e fundo",
      text: "A cárdia é a entrada do estômago. Acima e à esquerda dela fica o fundo, em forma de cúpula. A parede do estômago é coberta por células que soltam um muco protetor.",
      observe: "A parede muda de cor e de aspecto ao passar do esôfago para o estômago. A cúpula acima é o fundo.",
      sourceId: "openstaxStomach",
    },
    {
      at: ["corpo", 0.25],
      title: "Pregas gástricas",
      text: "Vazio, o estômago tem o tamanho de um punho, e a parede forma dobras, as pregas gástricas. Quando ele enche, as dobras se abrem: pode guardar até 4 litros.",
      observe: "As dobras correm ao longo da borda maior do estômago, à esquerda.",
      sourceId: "openstaxStomach",
    },
    {
      at: ["corpo", 0.65],
      title: "Onde nasce o suco gástrico",
      text: "A parede tem furinhos microscópicos, as fossetas, que levam às glândulas. As células parietais soltam o ácido e o fator intrínseco, que ajuda a absorver a vitamina B12; as principais soltam o pepsinogênio, que digere proteína depois de ativado. O suco fica muito ácido, com pH entre 1,5 e 3,5.",
      observe: "As fossetas são tão pequenas que não aparecem neste tamanho.",
      sourceId: "openstaxStomach",
    },
    {
      at: ["antro", 0.2],
      title: "Antro e ondas de mistura",
      text: "Ondas de mistura passam mais ou menos a cada 20 segundos e transformam a comida em quimo, um creme. A cada onda, só uns 3 mL passam para o intestino.",
      observe: "A onda aperta o antro, e o quimo vai e volta.",
      sourceId: "openstaxStomach",
    },
    {
      at: ["antro", 0.7],
      title: "Barreira contra o ácido",
      text: "O estômago não digere a si mesmo porque um muco com bicarbonato cobre a parede e corta o ácido, e as células ficam bem coladas umas nas outras. A camada de cima é trocada inteira a cada 3 a 6 dias.",
      observe: "A parede do antro solta muco e hormônios, entre eles a maior parte da gastrina, que manda o estômago fazer mais ácido.",
      sourceId: "openstaxStomach",
    },
    {
      at: ["canal-pilorico", 0.3],
      title: "Esfíncter pilórico",
      text: "É o anel de músculo entre o estômago e o duodeno. Ele deixa passar pouco de cada vez. O estômago se esvazia em 2 a 4 horas; comida gordurosa demora mais.",
      observe: "Depois do anel apertado, o espaço se abre no começo do duodeno.",
      sourceId: "openstaxStomach",
    },
  ],
  landmarks: [
    { name: "Esfíncter esofágico superior", at: ["esfincter-superior", 0.12], toward: { right: 1 } },
    { name: "Esfíncter esofágico inferior", at: ["esfincter-inferior", 0.55], toward: { anterior: 1 } },
    { name: "Linha Z", at: ["cardia", 0.055], toward: { anterior: 1 } },
    { name: "Fundo gástrico", at: ["cardia", 0.75], toward: { superior: 1, left: 0.7 }, depth: 0.2 },
    { name: "Pregas gástricas", at: ["corpo", 0.4], toward: { left: 1, inferior: 0.6 } },
    { name: "Curvatura maior", at: ["corpo", 0.6], toward: { left: 1, inferior: 0.4 } },
    { name: "Curvatura menor", at: ["corpo", 0.6], toward: { right: 1, superior: 0.4 } },
    { name: "Antro pilórico", at: ["antro", 0.5], toward: { inferior: 1 } },
    { name: "Esfíncter pilórico", at: ["canal-pilorico", 0.72], toward: { anterior: 1 } },
  ],
};

/** Do duodeno à válvula ileocecal. */
const smallBowel: Piece = {
  regions: [
    {
      id: "duodeno",
      name: "Duodeno",
      color: "#e2a183",
      up: "anterior",
      features: [
        { kind: "plicae", count: 9, height: 0.16 },
        { kind: "mound", at: 0.45, width: 0.075, toward: { left: 1, posterior: 0.5 }, height: 0.3, spread: 0.32, color: "#d97f6c", bald: true },
        { kind: "bore", at: 0.45, toward: { left: 1, posterior: 0.5 }, radius: 0.1, length: 3, lean: -0.5, bend: { superior: 1 }, color: "#c69d80", lip: 0.05 },
        { kind: "villi", length: [0.05, 0.09], spacing: 0.05 },
      ],
    },
    {
      id: "jejuno",
      name: "Jejuno",
      color: "#e2917c",
      up: "anterior",
      features: [
        // Pregas de até uns 5 mm numa luz de 2,4 cm de largura: as maiores do intestino chegam a 8 mm.
        { kind: "plicae", count: 15, height: 0.42 },
        { kind: "villi", length: [0.07, 0.1], spacing: 0.048 },
      ],
    },
    {
      id: "ileo",
      name: "Íleo",
      color: "#e3a593",
      up: "anterior",
      features: [
        { kind: "plicae", count: 5, height: 0.09 },
        { kind: "villi", length: [0.05, 0.07], spacing: 0.056 },
      ],
    },
    {
      id: "ileo-distal",
      name: "Íleo distal",
      color: "#e2a996",
      up: "anterior",
      features: [
        { kind: "mound", at: 0.35, width: 0.14, toward: { posterior: 1 }, height: 0.13, spread: 0.5, color: "#efd3bf", bald: true, frill: 9 },
        { kind: "mound", at: 0.72, width: 0.12, toward: { right: 1, anterior: 0.4 }, height: 0.12, spread: 0.45, color: "#efd3bf", bald: true, frill: 9 },
        { kind: "villi", length: [0.05, 0.06], spacing: 0.068, density: 0.75 },
      ],
    },
    {
      id: "valva-ileocecal",
      name: "Válvula ileocecal",
      color: "#d98f7c",
      up: "anterior",
      features: [{ kind: "sphincter", at: 0.5, width: 0.35, closed: 0.6 }],
    },
    { id: "ceco", name: "Ceco", color: "#d9a18c", up: "anterior", features: [{ kind: "chamber", radius: 2.4 }] },
  ],
  knots: [
    { p: [-3.6, 5.2, 0.4], r: 1.25, region: "duodeno" },
    { p: [-4.6, 2.2, 0.2], r: 1.25, region: "duodeno" },
    { p: [-3.4, -0.6, 0.6], r: 1.25, region: "duodeno" },
    { p: [-0.4, -1.4, 1.0], r: 1.25, region: "jejuno" },
    { p: [2.6, -0.2, 1.6], r: 1.2, region: "jejuno" },
    { p: [4.4, -2.8, 1.2], r: 1.2, region: "jejuno" },
    { p: [2.4, -5.4, 0.6], r: 1.15, region: "ileo" },
    { p: [-0.6, -5.6, 1.2], r: 1.15, region: "ileo" },
    { p: [-2.8, -7.6, 1.0], r: 1.1, region: "ileo-distal" },
    { p: [-3.4, -10.4, 0.6], r: 1.1, region: "ileo-distal" },
    { p: [-4.0, -12.0, 0.4], r: 0.9, region: "valva-ileocecal" },
    { p: [-4.8, -13.2, 0.2], r: 1.4, region: "ceco" },
    { p: [-5.6, -15.0, 0.0], r: 1.6, region: "ceco" },
  ],
  stations: [
    {
      at: ["duodeno", 0.06],
      title: "Duodeno",
      text: "É o começo do intestino delgado, com cerca de 25 cm. Aqui o quimo encontra a bile e o suco do pâncreas, que chegam por um montinho na parede, a papila maior. Um anel de músculo controla essa saída.",
      observe: "O montinho com um furo, na parede esquerda, é a papila duodenal maior.",
      sourceId: "openstaxIntestines",
    },
    {
      at: ["duodeno", 0.6],
      title: "Pregas circulares e vilosidades",
      text: "A parede faz dobras em anel, as pregas circulares. Elas são cobertas por dedinhos de 0,5 a 1 mm, as vilosidades, cada um com capilares (os vasos de sangue mais finos) e um vaso linfático dentro. Tudo isso aumenta a área que absorve a comida.",
      observe: "O aspecto de veludo são as vilosidades. As células ainda têm dobrinhas cerca de mil vezes menores, as microvilosidades, que não aparecem neste tamanho.",
      sourceId: "openstaxIntestines",
    },
    {
      at: ["jejuno", 0.1],
      title: "Jejuno",
      text: "É a parte do meio, com cerca de 0,9 m. Nenhuma linha separa o jejuno do íleo. As dobras e as vilosidades são mais numerosas nos dois primeiros terços do intestino delgado.",
      observe: "As dobras altas são as pregas circulares. Por cima delas, as vilosidades formam um tapete aveludado, sem falhas. Aqui elas estão ampliadas para você ver.",
      sourceId: "openstaxIntestines",
    },
    {
      at: ["ileo", 0.1],
      title: "Íleo e seus movimentos",
      text: "É a parte final e mais longa, com cerca de 1,8 m. O intestino delgado inteiro tem cerca de 3 m na pessoa viva. A parede faz dois movimentos: a segmentação mistura o quimo, e o peristaltismo o empurra.",
      observe: "Os anéis apertam e soltam a parede cerca de 8 vezes por minuto no íleo e 12 no duodeno.",
      sourceId: "openstaxIntestines",
    },
    {
      at: ["ileo-distal", 0.1],
      title: "Placas de Peyer",
      text: "No fim do íleo ficam as placas de Peyer, grupos de células de defesa na parede. As dobras em anel já acabaram: elas só vão até mais ou menos a metade do íleo.",
      observe: "As áreas claras e lisas são placas de Peyer.",
      sourceId: "openstaxIntestines",
    },
    {
      at: ["valva-ileocecal", 0.1],
      title: "Esfíncter ileocecal",
      text: "É a porta entre o intestino delgado e o grosso, também chamada válvula ileocecal. Depois dela vem o ceco, o começo do intestino grosso.",
      observe: "O anel relaxa, o conteúdo passa, e o espaço se abre no ceco.",
      sourceId: "openstaxIntestines",
    },
  ],
  landmarks: [
    { name: "Papila duodenal maior", at: ["duodeno", 0.45], toward: { left: 1, posterior: 0.5 } },
    { name: "Prega circular", at: ["jejuno", 0.4], toward: { anterior: 1 } },
    { name: "Vilosidades", at: ["jejuno", 0.62], toward: { posterior: 1 } },
    { name: "Placa de Peyer", at: ["ileo-distal", 0.35], toward: { posterior: 1 } },
    { name: "Placa de Peyer", at: ["ileo-distal", 0.72], toward: { right: 1, anterior: 0.4 } },
    { name: "Esfíncter ileocecal", at: ["valva-ileocecal", 0.5], toward: { anterior: 1 } },
  ],
};

/** Do ceco ao canal anal. */
const largeBowel: Piece = {
  regions: [
    {
      id: "ceco",
      name: "Ceco",
      color: colon,
      up: "anterior",
      features: [
        { kind: "chamber", radius: 3.4 },
        { kind: "haustra", count: 2, depth: 0.22 },
        { kind: "mound", at: 0.28, width: 0.05, toward: { left: 1, posterior: 0.8 }, height: -0.35, spread: 0.12 },
        { kind: "mound", at: 0.62, width: 0.09, toward: { left: 1 }, height: 0.9, spread: 0.3, color: "#d9927d" },
        { kind: "mound", at: 0.62, width: 0.02, toward: { left: 1 }, height: -0.25, spread: 0.12 },
      ],
    },
    { id: "ascendente", name: "Cólon ascendente", color: colon, up: "anterior", features: [{ kind: "haustra", count: 3, depth: 0.3 }] },
    { id: "flexura-direita", name: "Flexura cólica direita", color: colon, up: "anterior", features: [{ kind: "haustra", count: 2, depth: 0.22 }] },
    { id: "transverso", name: "Cólon transverso", color: colon, up: "anterior", features: [{ kind: "haustra", count: 7, depth: 0.3, taeniae: 0.14, level: true }] },
    { id: "flexura-esquerda", name: "Flexura cólica esquerda", color: colon, up: "anterior", features: [{ kind: "haustra", count: 2, depth: 0.22 }] },
    { id: "descendente", name: "Cólon descendente", color: colon, up: "anterior", features: [{ kind: "haustra", count: 5, depth: 0.26 }] },
    { id: "sigmoide", name: "Cólon sigmoide", color: colon, up: "anterior", features: [{ kind: "haustra", count: 5, depth: 0.22 }] },
    {
      id: "reto",
      name: "Reto",
      color: rectum,
      up: "anterior",
      features: [
        { kind: "mound", at: 0.25, width: 0.05, toward: { left: 1 }, height: 1.3, spread: 0.95 },
        { kind: "mound", at: 0.5, width: 0.05, toward: { right: 1 }, height: 1.5, spread: 0.95 },
        { kind: "mound", at: 0.74, width: 0.05, toward: { left: 1, posterior: 0.3 }, height: 1.2, spread: 0.95 },
      ],
    },
    {
      id: "canal-anal",
      name: "Canal anal",
      color: "#d49386",
      up: "anterior",
      features: [
        // As colunas anais param na linha pectínea; abaixo dela a parede é pálida e lisa.
        { kind: "folds", count: 8, depth: 0.24, until: 0.52 },
        { kind: "border", at: 0.54, teeth: 8, jag: 0.035, to: "#dcae9e" },
        { kind: "sphincter", at: 0.45, width: 0.2, closed: 0.5 },
        { kind: "sphincter", at: 0.8, width: 0.16, closed: 0.6 },
        { kind: "pucker", from: 0.6, open: 0.07, count: 13, depth: 0.34 },
      ],
    },
  ],
  knots: [
    { p: [-8.0, -1.5, 0.6], r: 3.0, region: "ceco" },
    { p: [-8.4, 1.8, 0.8], r: 3.0, region: "ceco" },
    { p: [-9.0, 5.5, 0.6], r: 2.8, region: "ascendente" },
    { p: [-9.4, 10.5, 0.2], r: 2.7, region: "ascendente" },
    { p: [-8.6, 14.0, 0.8], r: 2.6, region: "flexura-direita" },
    { p: [-6.0, 15.4, 2.6], r: 2.6, region: "flexura-direita" },
    { p: [-2.0, 12.6, 4.6], r: 2.5, region: "transverso" },
    { p: [2.5, 11.8, 5.0], r: 2.5, region: "transverso" },
    { p: [7.0, 14.4, 3.8], r: 2.5, region: "transverso" },
    { p: [9.8, 18.0, 1.4], r: 2.4, region: "flexura-esquerda" },
    { p: [10.8, 16.0, -0.6], r: 2.4, region: "flexura-esquerda" },
    { p: [10.9, 10.5, -0.8], r: 2.2, region: "descendente" },
    { p: [10.4, 3.5, -0.6], r: 2.2, region: "descendente" },
    { p: [9.6, -2.0, 0.2], r: 2.1, region: "sigmoide" },
    { p: [6.4, -5.2, 2.0], r: 2.1, region: "sigmoide" },
    { p: [2.8, -5.0, 1.2], r: 2.1, region: "sigmoide" },
    { p: [0.8, -8.4, -1.6], r: 2.3, region: "reto" },
    { p: [0.3, -12.8, -3.0], r: 2.7, region: "reto" },
    { p: [0.0, -17.0, -2.2], r: 2.6, region: "reto" },
    { p: [0.0, -19.6, -0.9], r: 0.9, region: "canal-anal" },
    { p: [0.0, -23.0, 0.0], r: 0.7, region: "canal-anal" },
  ],
  stations: [
    {
      at: ["ceco", 0.12],
      title: "Ceco e apêndice",
      text: "O intestino grosso começa nesta bolsa de cerca de 6 cm, o ceco. Dela sai o apêndice, um tubinho de cerca de 7,6 cm. O intestino grosso é mais de duas vezes mais largo que o delgado e tem cerca de metade do comprimento.",
      observe: "Procure embaixo o furinho escuro: é a entrada do apêndice.",
      sourceId: "openstaxIntestines",
    },
    {
      at: ["ceco", 0.55],
      title: "Válvula ileocecal",
      text: "É a porta por onde o quimo chega do intestino delgado. Ela se abre para ele passar e depois fecha.",
      observe: "Você acabou de passar por ela. O ceco é a bolsa que fica abaixo, e o cólon sobe à frente.",
      sourceId: "openstaxIntestines",
    },
    {
      at: ["ascendente", 0.15],
      title: "Tênias e haustros",
      text: "Três faixas de músculo, as tênias, correm ao longo do intestino grosso. Elas ficam sempre um pouco apertadas e enrugam a parede em bolsas, os haustros. Por isso ele parece uma fileira de bolsas.",
      observe: "As dobras em meia-lua entre as bolsas param onde passa uma tênia.",
      sourceId: "openstaxIntestines",
    },
    {
      at: ["ascendente", 0.6],
      title: "A parede do intestino grosso",
      text: "Aqui não há dobras em anel nem vilosidades. A parede tem muitas glândulas e células que soltam muco. O muco protege a parede e ajuda as fezes a passar.",
      observe: "Compare com o intestino delgado: aqui a parede é lisa, sem o aspecto de veludo.",
      sourceId: "openstaxIntestines",
    },
    {
      at: ["flexura-direita", 0.3],
      title: "Flexura cólica direita",
      text: "O cólon ascendente sobe pelo lado direito da barriga. Embaixo do fígado ele vira para a esquerda: esta curva é a flexura cólica direita, ou hepática.",
      observe: "O caminho faz uma curva fechada para a frente e para a esquerda.",
      sourceId: "openstaxIntestines",
    },
    {
      at: ["transverso", 0.2],
      title: "Cólon transverso e a onda forte",
      text: "Mais ou menos a cada 30 minutos, as bolsas apertam por cerca de 1 minuto e empurram o conteúdo adiante. Três ou quatro vezes por dia, em geral quando você come, uma onda forte leva tudo de uma vez: é o movimento de massa.",
      observe: "O espaço fica quase triangular: as três tênias formam os cantos.",
      sourceId: "openstaxIntestines",
    },
    {
      at: ["flexura-esquerda", 0.3],
      title: "Flexura cólica esquerda",
      text: "Logo abaixo do baço, o cólon vira para baixo: esta curva é a flexura cólica esquerda, ou esplênica. Daqui ele desce pelo lado esquerdo da barriga, como cólon descendente.",
      observe: "O caminho faz outra curva fechada, agora para baixo.",
      sourceId: "openstaxIntestines",
    },
    {
      at: ["descendente", 0.35],
      title: "Água e bactérias",
      text: "O intestino grosso tira a água que sobrou: dos cerca de 500 mL que chegam por dia, só uns 150 mL viram fezes. Trilhões de bactérias, de mais de 700 espécies, vivem aqui. Algumas fabricam vitaminas, como a vitamina K.",
      observe: "O que sobrou da comida fica bastante tempo no intestino grosso: costuma passar de 12 horas e pode passar de um dia.",
      sourceId: "openstaxIntestines",
    },
    {
      at: ["sigmoide", 0.3],
      title: "Cólon sigmoide",
      text: "É o pedaço em forma de S que leva ao reto. Quando você come e o estômago estica, o cólon se mexe mais e empurra o que há dentro dele. O nome disso é reflexo gastrocólico.",
      observe: "As fezes já estão formadas: o cólon retirou quase toda a água.",
      sourceId: "openstaxIntestines",
    },
    {
      at: ["reto", 0.1],
      title: "Reto e válvulas retais",
      text: "O reto não tem tênias nem bolsas, e o músculo da parede é forte. Três dobras atravessadas, as válvulas retais, ajudam a separar as fezes dos gases.",
      observe: "As três dobras se alternam, uma de cada lado, como prateleiras.",
      sourceId: "openstaxIntestines",
    },
    {
      at: ["canal-anal", 0.12],
      title: "Canal anal",
      text: "São os últimos 3,8 a 5 cm. A parede tem pregas em pé, as colunas anais, com vasos dentro, e entre elas sai muco. A linha pectínea divide o canal: acima dela a parede é pouco sensível; abaixo, é muito sensível.",
      observe: "As pregas em pé são as colunas anais.",
      sourceId: "openstaxIntestines",
    },
    {
      at: ["canal-anal", 0.4],
      title: "Esfíncteres anais",
      text: "São dois anéis de músculo. O de dentro, o interno, trabalha sozinho. O de fora, o externo, é o que você controla para segurar ou soltar.",
      observe: "O anel externo fica por fora do interno e desce um pouco mais. Os dois relaxam para as fezes saírem.",
      sourceId: "openstaxIntestines",
    },
  ],
  landmarks: [
    { name: "Óstio do apêndice", at: ["ceco", 0.28], toward: { left: 1, posterior: 0.8 } },
    { name: "Válvula ileocecal", at: ["ceco", 0.62], toward: { left: 1 } },
    { name: "Haustro", at: ["ascendente", 0.45], toward: { left: 1, posterior: 0.5 } },
    { name: "Tênia do cólon", at: ["transverso", 0.45], toward: { anterior: 1 } },
    { name: "Válvula retal", at: ["reto", 0.25], toward: { left: 1 } },
    { name: "Válvula retal", at: ["reto", 0.5], toward: { right: 1 } },
    { name: "Válvula retal", at: ["reto", 0.74], toward: { left: 1, posterior: 0.3 } },
    { name: "Colunas anais", at: ["canal-anal", 0.2], toward: { posterior: 1 } },
    { name: "Linha pectínea", at: ["canal-anal", 0.54], toward: { right: 1 } },
    { name: "Esfíncter anal interno", at: ["canal-anal", 0.45], toward: { anterior: 1 } },
    { name: "Esfíncter anal externo", at: ["canal-anal", 0.8], toward: { anterior: 1 } },
  ],
};

// ───────────── Onde cada parte fica ─────────────

const smallKnots: Knot[] = [
  { p: [-7.7, -42.4, 0.3], r: 1.25, region: "duodeno" },
  { p: [-8.2, -45.2, -0.1], r: 1.25, region: "duodeno" },
  { p: [-7.4, -48.2, 0.1], r: 1.25, region: "duodeno" },
  { p: [-4.6, -49.6, 0.5], r: 1.25, region: "duodeno" },
  { p: [-1.4, -49.2, 0.9], r: 1.25, region: "jejuno" },
  { p: [1.6, -50.6, 1.5], r: 1.2, region: "jejuno" },
  { p: [4.6, -52.4, 2.3], r: 1.2, region: "jejuno" },
  { p: [3.2, -55.4, 2.9], r: 1.2, region: "jejuno" },
  { p: [-0.4, -55.2, 2.7], r: 1.15, region: "ileo" },
  { p: [-3.4, -54.6, 2.1], r: 1.15, region: "ileo" },
  { p: [-4.8, -57.2, 2.5], r: 1.1, region: "ileo" },
  { p: [-1.6, -59.4, 2.7], r: 1.1, region: "ileo-distal" },
  { p: [1.8, -59.2, 2.1], r: 1.1, region: "ileo-distal" },
  { p: [3.0, -62.0, 2.3], r: 1.1, region: "ileo-distal" },
  { p: [0.0, -64.0, 2.5], r: 1.1, region: "ileo-distal" },
  { p: [-3.4, -64.4, 2.1], r: 1.05, region: "ileo-distal" },
  { p: [-7.2, -63.7, 1.9], r: 0.95, region: "valva-ileocecal" },
];
const CECUM = [-13, -63, 1.7] as [number, number, number];
const largeKnots: Knot[] = [
  { p: [-9.75, -63.4, 1.8], r: 0.9, region: "ceco" },
  { p: [-12.2, -63.2, 1.7], r: 1.6, region: "ceco" },
  { p: [-13.1, -61.4, 1.6], r: 1.8, region: "ceco" },
  { p: [-13.1, -59.6, 1.6], r: 2.7, region: "ascendente" },
  { p: [-13.6, -55.0, 1.3], r: 2.7, region: "ascendente" },
  { p: [-14.2, -51.0, 1.1], r: 2.7, region: "ascendente" },
  { p: [-13.4, -46.6, 1.6], r: 2.6, region: "flexura-direita" },
  { p: [-10.0, -44.5, 4.9], r: 2.6, region: "transverso" },
  { p: [-5.0, -48.0, 8.4], r: 2.5, region: "transverso" },
  { p: [0.0, -49.5, 9.4], r: 2.5, region: "transverso" },
  { p: [6.0, -48.0, 9.7], r: 2.5, region: "transverso" },
  { p: [12.4, -44.0, 7.5], r: 2.4, region: "flexura-esquerda" },
  { p: [14.4, -40.6, 3.6], r: 2.4, region: "flexura-esquerda" },
  { p: [15.0, -43.4, 0.2], r: 2.3, region: "descendente" },
  { p: [15.0, -49.0, -0.1], r: 2.2, region: "descendente" },
  { p: [14.6, -57.0, 0.1], r: 2.2, region: "descendente" },
  { p: [13.4, -63.0, 1.1], r: 2.1, region: "sigmoide" },
  { p: [10.0, -67.0, 2.9], r: 2.1, region: "sigmoide" },
  { p: [5.5, -67.2, 2.5], r: 2.1, region: "sigmoide" },
  { p: [2.2, -69.8, -0.1], r: 2.2, region: "reto" },
  { p: [0.8, -73.0, -2.3], r: 2.5, region: "reto" },
  { p: [0.3, -77.4, -3.5], r: 2.7, region: "reto" },
  { p: [0.0, -81.6, -2.7], r: 2.4, region: "reto" },
  { p: [0.0, -84.4, -1.3], r: 0.95, region: "canal-anal" },
  { p: [0.0, -88.0, -0.3], r: 0.8, region: "canal-anal" },
];

// ───────────── O que se move e o que passa ─────────────

/** Ritmo de verdade da segmentação: 12 por minuto no duodeno e 8 no íleo (OpenStax 23.5). */
const perMinute = (n: number) => (n / 60) * 2 * Math.PI;
const churn = (rate: number, spacing: number, depth: number, width: number) => ({ kind: "segments", rate: perMinute(rate), spacing, depth, width }) as const;
/** Movimento de massa: uma onda larga que empurra o conteúdo adiante. */
const mass = { kind: "peristalsis", speed: 1.7, spacing: 13, depth: 0.36, width: 1.9 } as const;
/** Onda de mistura do estômago: uma a cada 20 segundos (OpenStax 23.4), mais forte perto do piloro. */
const mixing = (depth: number) => ({ kind: "peristalsis", speed: 0.45, spacing: 9, depth, width: 1.3 }) as const;

const extra = (part: Piece, id: string, ...more: NonNullable<Region["features"]>) => {
  const still = (part.regions.find((r) => r.id === id)?.features ?? []).filter((f) => f.kind !== "peristalsis");
  return [...still, ...more];
};
type Cargo = NonNullable<Region["cargo"]>;
/** O alimento muda no caminho: bolo, quimo líquido, pasta e, no fim, fezes formadas. */
export const cargo: Record<string, Cargo> = {
  // Na boca a comida chega colorida, em pedaços; a mastigação e a saliva juntam tudo num bolo só.
  labios: { count: 5, size: 0.27, gap: 0.42, stray: 0.95, sink: 0.36, front: 3.2, color: "#dcb67a", mixed: 1, cluster: 0 },
  "cavidade-oral": { count: 14, size: 0.13, gap: 0.09, stray: 0.4, sink: 0.36, front: 1.7, color: "#dcb67a", mixed: 0.8, cluster: 0.55 },
  istmo: { count: 14, size: 0.3, gap: 0.1, stray: 0.1, sink: 0.42, front: 1.5, color: "#d8b075", mixed: 0.5, cluster: 1 },
  orofaringe: { count: 14, size: 0.36, gap: 0.1, stray: 0.25, rear: 0.8, front: 0.95, color: "#d8b075", mixed: 0.45, cluster: 1 },
  laringofaringe: { count: 14, size: 0.36, gap: 0.1, stray: 0, rear: 0.45, part: 1, front: 1.5, color: "#d6ae73", mixed: 0.42, cluster: 1, trace: 0.12 },
  "esfincter-superior": { count: 14, size: 0.44, gap: 0.1, stray: 0.5, color: "#d6ae73", mixed: 0.4, cluster: 1, trace: 0.12 },
  // No esôfago ele desce encostando nas paredes e deixa um rastro que a próxima onda limpa.
  esofago: { count: 14, size: 0.42, gap: 0.1, stray: 1, color: "#d3ab70", mixed: 0.36, cluster: 1, trace: 0.22 },
  "esfincter-inferior": { count: 14, size: 0.44, gap: 0.1, stray: 0.6, color: "#d3ab70", mixed: 0.34, cluster: 1, trace: 0.2 },
  // No estômago o bolo se desfaz e vira quimo: cada vez mais líquido e de uma cor só.
  cardia: { count: 16, size: 0.13, gap: 0.3, stray: 1, color: "#d6b67f", mixed: 0.3, cluster: 0.1, wet: 0.5, trace: 0.2 },
  corpo: { count: 18, size: 0.1, gap: 0.32, stray: 1, color: "#d8bd88", mixed: 0.22, wet: 0.75, trace: 0.25 },
  antro: { count: 16, size: 0.085, gap: 0.28, stray: 1, color: "#d6bf8a", mixed: 0.12, wet: 0.9, trace: 0.25 },
  "canal-pilorico": { count: 12, size: 0.1, gap: 0.25, stray: 0.8, color: "#d4bf86", mixed: 0.08, wet: 1, trace: 0.2 },
  bulbo: { count: 12, size: 0.07, gap: 0.3, stray: 1, color: "#d0bb74", mixed: 0.05, wet: 1, trace: 0.2 },
  // A bile entra no duodeno e tinge o quimo de amarelo-esverdeado.
  duodeno: { count: 10, size: 0.07, gap: 0.35, stray: 1, color: "#b3aa3e", wet: 1, trace: 0.2 },
  jejuno: { count: 10, size: 0.07, gap: 0.36, stray: 1, color: "#b8a443", wet: 1, trace: 0.2 },
  ileo: { count: 10, size: 0.08, gap: 0.4, stray: 1, color: "#ad9343", wet: 0.9, trace: 0.22 },
  "ileo-distal": { count: 10, size: 0.1, gap: 0.42, stray: 0.9, color: "#a28341", wet: 0.85, trace: 0.25 },
  "valva-ileocecal": { count: 10, size: 0.14, gap: 0.45, stray: 0.7, color: "#99773e", wet: 0.85, trace: 0.25 },
  // No intestino grosso a água sai, a massa escurece, engrossa e os pedaços vão se juntando.
  ceco: { count: 14, size: 0.13, gap: 0.5, stray: 1, color: "#926d3b", wet: 0.8, trace: 0.4 },
  ascendente: { count: 14, size: 0.15, gap: 0.55, stray: 1, color: "#8c6637", wet: 0.65, trace: 0.45 },
  "flexura-direita": { count: 13, size: 0.17, gap: 0.55, stray: 0.95, color: "#866033", wet: 0.5, trace: 0.45 },
  transverso: { count: 12, size: 0.2, gap: 0.55, stray: 0.9, color: "#7f5a2f", wet: 0.35, trace: 0.42 },
  "flexura-esquerda": { count: 11, size: 0.23, gap: 0.5, stray: 0.7, color: "#78542b", wet: 0.25, trace: 0.4 },
  descendente: { count: 10, size: 0.27, gap: 0.45, stray: 0.5, color: "#725029", wet: 0.15, trace: 0.4 },
  sigmoide: { count: 10, size: 0.31, gap: 0.42, stray: 0.3, color: "#6d4b27", wet: 0.08, trace: 0.36 },
  reto: { count: 10, size: 0.32, gap: 0.42, stray: 0.15, color: "#694725", wet: 0.05, trace: 0.32 },
  "canal-anal": { count: 10, size: 0.6, gap: 0.42, stray: 0.05, color: "#674524", wet: 0.05, trace: 0.25 },
};
const loaded = (part: Piece, load: Record<string, Cargo>) => dress(part, Object.fromEntries(part.regions.map((r) => [r.id, { cargo: load[r.id] }])));

// ───────────── O caminho inteiro ─────────────

const shortened = "trecho encurtado";
/** Boca, faringe, esôfago e estômago, até o bulbo do duodeno. */
const upper = weld(
  { ...oral(-2.2, 0.9, true), stations: pharynx.stations.filter((s) => ["labios", "cavidade-oral", "istmo"].includes(s.at[0])) },
  { ...piece(throat), stations: pharynx.stations.filter((s) => s.at[0] === "orofaringe") },
  piece(pharynx, ["laringofaringe"]),
  dress(piece(stomach, undefined, [0, -8.4, -0.35]), {
    esofago: { speed: 2.4, features: extra(stomach, "esofago", { kind: "peristalsis", speed: 3.6, spacing: 13, depth: 0.6, width: 1.3, lead: 2.6 }) },
    corpo: { features: extra(stomach, "corpo", mixing(0.16)) },
    antro: { features: extra(stomach, "antro", mixing(0.42)) },
  }),
);
const small = dress(
  { ...smallBowel, ...piece(smallBowel, ["duodeno", "jejuno", "ileo", "ileo-distal", "valva-ileocecal"]), knots: smallKnots },
  {
    duodeno: { scale: shortened, features: extra(smallBowel, "duodeno", churn(12, 2.6, 0.32, 0.55)) },
    jejuno: { scale: shortened, features: extra(smallBowel, "jejuno", churn(12, 2.6, 0.34, 0.55)) },
    ileo: { scale: shortened, features: extra(smallBowel, "ileo", churn(8, 2.8, 0.34, 0.6)) },
    "ileo-distal": { scale: shortened, features: extra(smallBowel, "ileo-distal", { kind: "peristalsis", speed: 1.4, spacing: 8, depth: 0.36, width: 1.0 }) },
  },
);
const large = dress(
  { ...largeBowel, knots: largeKnots },
  {
    ceco: {
      scale: shortened,
      room: {
        center: CECUM,
        radii: [3.3, 3.4, 3.2],
        folds: 0.12,
      },
      // O apêndice é um tubo de fundo cego.
      features: [{ kind: "bore", at: 0.5, toward: { inferior: 1, left: 0.55, posterior: 0.5 }, radius: 0.3, length: 6, blind: true, bend: { left: 1, inferior: 0.4 } }],
    },
    ascendente: { scale: shortened, features: extra(largeBowel, "ascendente", churn(5, 3.1, 0.14, 1.0)) },
    "flexura-direita": { scale: shortened, features: extra(largeBowel, "flexura-direita", churn(5, 3.1, 0.14, 1.0)) },
    transverso: { scale: shortened, features: extra(largeBowel, "transverso", mass) },
    "flexura-esquerda": { scale: shortened, features: extra(largeBowel, "flexura-esquerda", mass) },
    descendente: { scale: shortened, features: extra(largeBowel, "descendente", mass) },
    sigmoide: { scale: shortened, features: extra(largeBowel, "sigmoide", mass) },
    reto: { features: extra(largeBowel, "reto", mass) },
  },
);
/** O apêndice e a válvula ficam na parede do ceco, e não no tubo por onde a câmera passa. */
const cecum = large.landmarks.map((m) =>
  m.name === "Óstio do apêndice"
    ? { ...m, at: ["ceco", 0.5] as [string, number], p: [CECUM[0] + 1.45, CECUM[1] - 2.75, CECUM[2] - 1.25] as [number, number, number] }
    : m.name === "Válvula ileocecal"
      ? { ...m, at: ["ceco", 0.05] as [string, number], p: [-9.75, -62.6, 1.8] as [number, number, number] }
      : m,
);

/** Até o jejuno, para a viagem da água, que dali passa para o sangue. */
export const upToJejunum = (load: Record<string, Cargo>) => loaded(weld(upper, piece(small, ["duodeno", "jejuno"])), load);
/** A nasofaringe, na penumbra: aqui ela é só a passagem que se fecha. */
export const throatAnnex = { ...nasoAnnex, lamp: 0.08 };
/** Engolir devagar: da orofaringe, o olhar sobe e vê o palato mole fechar a passagem para o nariz; depois a epiglote se dobra. */
export const swallowing: Required<Pick<LumenRoute, "glances" | "holds">> = {
  glances: [{ at: ["orofaringe", 0.42], toward: { superior: 1, anterior: 0.62 }, turn: 3.2, width: 0.6, before: "swallow", peek: [0, -3.7, -0.4], see: { anterior: 1, superior: 1.6 } }, { at: ["orofaringe", 0.72], toward: { inferior: 1, anterior: 0.62 }, turn: 0.5, width: 0.7 }],
  holds: [
    { at: ["orofaringe", 0.42], seconds: 8, why: "nose" },
    { at: ["orofaringe", 0.66], seconds: 2.8, why: "leaf" },
  ],
};

export const digestion: LumenRoute = {
  id: "digestao",
  title: "Digestão · da boca até as fezes saírem",
  short: "Digestão",
  mode: "chyme",
  outside: true,
  opensOut: true,
  ...loaded(weld(upper, small, { ...large, landmarks: cecum }), cargo),
  annexes: [throatAnnex],
  stop: ["canal-anal", 0.97],
  glances: swallowing.glances,
  holds: [{ at: ["labios", 0.4], seconds: 7, why: "chew" }, ...swallowing.holds],
};
