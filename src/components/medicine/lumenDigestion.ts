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
  { p: [0, -4.7, 0.0], r: 1.2, region: "laringofaringe" },
  { p: [0, -6.2, -0.2], r: 1.25, region: "laringofaringe" },
  { p: [0, -7.5, -0.3], r: 1.1, region: "laringofaringe" },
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
        { kind: "leaf", at: 0.28, length: 1.15, width: 1.1, swallow: 2.25 },
        { kind: "bore", at: 0.5, toward: { anterior: 1 }, radius: 0.55, length: 9, lean: 0.75, bend: { inferior: 1 }, folds: 0.07, color: "#e3a59b" },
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
      text: "A língua junta o alimento num bolo. Por dia saem de 1 a 1,5 litro de saliva, quase toda água (99,4%), e a amilase salivar já começa a quebrar os carboidratos. As papilas filiformes dão aspereza; as fungiformes têm botões gustativos.",
      observe: "Os pedaços coloridos viram um bolo só antes de chegar à garganta.",
      sourceId: "openstaxEsophagus",
    },
    {
      at: ["istmo", 0.15],
      title: "Palato mole e úvula",
      text: "O palato duro é formado pelas maxilas e pelos palatinos. O palato mole, atrás dele, é sobretudo músculo esquelético, e dele pende a úvula. As tonsilas palatinas ficam dos lados, entre os arcos palatoglosso e palatofaríngeo.",
      observe: "A úvula pende no meio, com uma tonsila de cada lado. Ela vai subir na hora de engolir.",
      sourceId: "openstaxEsophagus",
    },
    {
      at: ["orofaringe", 0.1],
      title: "O caminho do nariz se fecha",
      text: "Para engolir, a língua sobe e recua contra o palato e empurra o bolo para a orofaringe. Até aqui o movimento é voluntário. A orofaringe é passagem do ar e do alimento; a nasofaringe, acima, é só do ar.",
      observe: "A câmera sobe um instante atrás do palato. As duas aberturas são as coanas, as saídas do nariz. Depois o palato e a úvula sobem e fecham a passagem.",
      sourceId: "openstaxEsophagus",
    },
    {
      at: ["orofaringe", 0.72],
      title: "A epiglote fecha",
      text: "Na respiração a epiglote fica erguida e parada, e o ar entra na laringe. Ao engolir, a laringe sobe e a epiglote se dobra sobre a glote, fechando o caminho para a traqueia.",
      observe: "A folha clara na parede da frente é a epiglote. Ela se dobra e tampa a laringe, e o bolo passa por trás.",
      sourceId: "openstaxEsophagus",
    },
    {
      at: ["laringofaringe", 0.62],
      title: "Fase faríngea",
      text: "Receptores da orofaringe avisam o centro da deglutição, no bulbo. A respiração para por um instante (apneia da deglutição) e os músculos constritores da faringe empurram o bolo. Essa fase é involuntária.",
      observe: "A entrada da laringe fica na parede anterior, logo abaixo da epiglote.",
      sourceId: "openstaxEsophagus",
    },
    {
      at: ["esfincter-superior", 0.15],
      title: "Esfíncter esofágico superior",
      text: "Ele relaxa na deglutição e deixa o bolo entrar no esôfago. Ali a chegada do alimento dispara o peristaltismo.",
      observe: "Na deglutição o anel abre; entre uma deglutição e outra fica fechado.",
      sourceId: "openstaxEsophagus",
    },
  ],
  landmarks: [
    { name: "Epiglote", at: ["laringofaringe", 0.4], toward: { anterior: 1 }, depth: 0.5 },
    { name: "Entrada da laringe", at: ["laringofaringe", 0.6], toward: { anterior: 1 } },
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
        { kind: "folds", count: 5, depth: 0.3 },
        { kind: "sphincter", at: 0.45, width: 0.22, closed: 0.55 },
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
        { kind: "ridges", count: 8, depth: 0.35, toward: { inferior: 1 }, spread: 1.6 },
        { kind: "peristalsis", speed: 0.5, spacing: 10, depth: 0.42, width: 1.1 },
      ],
    },
    {
      id: "canal-pilorico",
      name: "Canal pilórico",
      color: antrum,
      up: "anterior",
      features: [{ kind: "sphincter", at: 0.72, width: 0.18, closed: 0.6 }],
    },
    { id: "bulbo", name: "Bulbo duodenal", color: "#e2a183", up: "anterior", features: [{ kind: "chamber", radius: 1.5 }] },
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
      text: "O esôfago começa na faringe. O esfíncter esofágico superior, contínuo com o músculo constritor inferior da faringe, controla a passagem do alimento para o esôfago.",
      observe: "A luz fica estreita e pregueada: fora da deglutição o esôfago fica colapsado.",
      sourceId: "openstaxEsophagus",
    },
    {
      at: ["esofago", 0.08],
      title: "Esôfago",
      text: "Tubo muscular de cerca de 25 cm, atrás da traqueia, que desce quase reto pelo mediastino. É revestido por epitélio estratificado pavimentoso não queratinizado e, por fora, tem adventícia em vez de serosa.",
      observe: "A mucosa aqui é clara. Repare na cor quando chegar ao estômago.",
      sourceId: "openstaxEsophagus",
    },
    {
      at: ["esofago", 0.5],
      title: "Músculo e peristaltismo",
      text: "O terço superior tem músculo esquelético, o terço médio tem esquelético e liso, e o inferior, só liso. Ondas de peristaltismo levam o bolo até o estômago. A deglutição toda leva de 4 a 8 segundos para sólidos e pastosos, e cerca de 1 segundo para líquidos.",
      observe: "A onda de contração desce apertando a parede e empurra o bolo à frente dela.",
      sourceId: "openstaxEsophagus",
    },
    {
      at: ["esfincter-inferior", 0.25],
      title: "Hiato e esfíncter esofágico inferior",
      text: "O esôfago atravessa o diafragma pelo hiato esofágico. O esfíncter esofágico inferior, envolvido pelo diafragma, relaxa para o alimento passar e se contrai para impedir que o ácido do estômago volte.",
      observe: "O estreitamento logo antes do estômago é o esfíncter.",
      sourceId: "openstaxEsophagus",
    },
    {
      at: ["cardia", 0.25],
      title: "Cárdia e fundo",
      text: "A cárdia é onde o esôfago se abre no estômago. Acima e à esquerda dela fica o fundo, em forma de cúpula. A superfície do estômago é coberta por células que secretam muco alcalino.",
      observe: "A mucosa muda de cor e de aspecto ao passar do esôfago para o estômago. A cúpula acima é o fundo.",
      sourceId: "openstaxStomach",
    },
    {
      at: ["corpo", 0.25],
      title: "Pregas gástricas",
      text: "Sem alimento, a mucosa e a submucosa formam pregas, as rugas gástricas. Elas se desfazem quando o estômago enche: vazio, ele tem o tamanho de um punho e pode guardar até 4 litros.",
      observe: "As cristas sinuosas correm ao longo da curvatura maior, à esquerda.",
      sourceId: "openstaxStomach",
    },
    {
      at: ["corpo", 0.65],
      title: "Fossetas e glândulas gástricas",
      text: "A mucosa é cheia de fossetas gástricas que levam às glândulas. No fundo e no corpo, as células parietais liberam ácido clorídrico, que deixa o pH entre 1,5 e 3,5, e fator intrínseco; as células principais liberam pepsinogênio.",
      observe: "As fossetas são microscópicas e não aparecem nesta escala.",
      sourceId: "openstaxStomach",
    },
    {
      at: ["antro", 0.2],
      title: "Antro e ondas de mistura",
      text: "Ondas de mistura passam mais ou menos a cada 20 segundos e transformam o alimento em quimo. O piloro guarda cerca de 30 mL de quimo, e cada onda empurra uns 3 mL pelo esfíncter.",
      observe: "A onda aperta o antro, e o quimo vai e volta.",
      sourceId: "openstaxStomach",
    },
    {
      at: ["antro", 0.7],
      title: "Barreira contra o ácido",
      text: "Muco rico em bicarbonato e junções firmes entre as células protegem a parede do próprio ácido. O epitélio da superfície é trocado inteiro a cada 3 a 6 dias.",
      observe: "A mucosa do antro produz muco e hormônios, entre eles a maior parte da gastrina.",
      sourceId: "openstaxStomach",
    },
    {
      at: ["canal-pilorico", 0.3],
      title: "Esfíncter pilórico",
      text: "O esfíncter pilórico, de músculo liso, separa o canal pilórico do duodeno. O estômago se esvazia em 2 a 4 horas; refeições ricas em gordura demoram mais.",
      observe: "Depois do anel apertado, a luz se abre no bulbo do duodeno.",
      sourceId: "openstaxStomach",
    },
  ],
  landmarks: [
    { name: "Esfíncter esofágico superior", at: ["esfincter-superior", 0.45], toward: { anterior: 1 } },
    { name: "Esfíncter esofágico inferior", at: ["esfincter-inferior", 0.55], toward: { anterior: 1 } },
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
        { kind: "mound", at: 0.45, width: 0.06, toward: { left: 1, posterior: 0.5 }, height: 0.16, spread: 0.3, color: "#d48f74" },
        { kind: "bore", at: 0.45, toward: { left: 1, posterior: 0.5 }, radius: 0.1, length: 3, lean: -0.5, bend: { superior: 1 }, color: "#c69d80", lip: 0.05 },
        { kind: "villi", length: [0.05, 0.09], spacing: 0.05 },
      ],
    },
    {
      id: "jejuno",
      name: "Jejuno",
      color: "#e59e86",
      up: "anterior",
      features: [
        { kind: "plicae", count: 14, height: 0.22 },
        { kind: "villi", length: [0.06, 0.1], spacing: 0.048 },
      ],
    },
    {
      id: "ileo",
      name: "Íleo",
      color: "#df9a84",
      up: "anterior",
      features: [
        { kind: "plicae", count: 8, height: 0.12 },
        { kind: "villi", length: [0.05, 0.08], spacing: 0.052 },
      ],
    },
    {
      id: "ileo-distal",
      name: "Íleo distal",
      color: "#dc9883",
      up: "anterior",
      features: [
        { kind: "mound", at: 0.35, width: 0.14, toward: { posterior: 1 }, height: 0.07, spread: 0.45, color: "#ecd2c0" },
        { kind: "mound", at: 0.72, width: 0.12, toward: { right: 1, anterior: 0.4 }, height: 0.06, spread: 0.4, color: "#ecd2c0" },
        { kind: "villi", length: [0.05, 0.075], spacing: 0.065, density: 0.8 },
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
      text: "O duodeno mede cerca de 25 cm. A bile e o suco pancreático chegam pela papila duodenal maior, onde o esfíncter de Oddi regula a passagem.",
      observe: "A elevação com um orifício na parede esquerda é a papila duodenal maior.",
      sourceId: "openstaxIntestines",
    },
    {
      at: ["duodeno", 0.6],
      title: "Pregas circulares e vilosidades",
      text: "As pregas circulares são cristas de mucosa e submucosa. Sobre elas, vilosidades de 0,5 a 1 mm, cada uma com capilares e um vaso linfático, o lácteo.",
      observe: "O aspecto aveludado são as vilosidades. As microvilosidades, de cerca de 1 μm, formam a borda em escova e não aparecem nesta escala.",
      sourceId: "openstaxIntestines",
    },
    {
      at: ["jejuno", 0.1],
      title: "Jejuno",
      text: "O jejuno mede cerca de 0,9 m e não tem limite nítido com o íleo. Pregas, vilosidades e microvilosidades são mais abundantes nos dois terços iniciais do intestino delgado.",
      observe: "Repare como as pregas aqui são altas e próximas umas das outras.",
      sourceId: "openstaxIntestines",
    },
    {
      at: ["ileo", 0.1],
      title: "Íleo e motilidade",
      text: "O íleo mede cerca de 1,8 m; o intestino delgado todo, cerca de 3 m na pessoa viva. A segmentação mistura o quimo e o peristaltismo o empurra adiante.",
      observe: "Os anéis apertam e soltam a parede cerca de 8 vezes por minuto no íleo e 12 no duodeno.",
      sourceId: "openstaxIntestines",
    },
    {
      at: ["ileo-distal", 0.1],
      title: "Placas de Peyer",
      text: "As pregas circulares vão do início do duodeno até cerca do meio do íleo. No íleo distal ficam as placas de Peyer, agregados de tecido linfoide.",
      observe: "As áreas claras e lisas são placas de Peyer.",
      sourceId: "openstaxIntestines",
    },
    {
      at: ["valva-ileocecal", 0.1],
      title: "Esfíncter ileocecal",
      text: "O esfíncter ileocecal, ou válvula ileocecal, fica entre o íleo e o ceco, o começo do intestino grosso.",
      observe: "O anel relaxa para o conteúdo passar, e a luz se abre no ceco.",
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
    { id: "ascendente", name: "Cólon ascendente", color: colon, up: "anterior", features: [{ kind: "haustra", count: 4, depth: 0.24 }] },
    { id: "flexura-direita", name: "Flexura cólica direita", color: colon, up: "anterior", features: [{ kind: "haustra", count: 2, depth: 0.22 }] },
    { id: "transverso", name: "Cólon transverso", color: colon, up: "anterior", features: [{ kind: "haustra", count: 6, depth: 0.28, taeniae: 0.16 }] },
    { id: "flexura-esquerda", name: "Flexura cólica esquerda", color: colon, up: "anterior", features: [{ kind: "haustra", count: 2, depth: 0.22 }] },
    { id: "descendente", name: "Cólon descendente", color: colon, up: "anterior", features: [{ kind: "haustra", count: 5, depth: 0.24 }] },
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
        { kind: "folds", count: 8, depth: 0.22 },
        { kind: "sphincter", at: 0.45, width: 0.2, closed: 0.5 },
        { kind: "sphincter", at: 0.8, width: 0.16, closed: 0.6 },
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
      text: "O intestino grosso começa no ceco, uma bolsa de cerca de 6 cm. Dele sai o apêndice, um tubo de cerca de 7,6 cm. Todo o intestino grosso tem mais que o dobro do diâmetro do delgado e cerca de metade do seu comprimento.",
      observe: "Procure embaixo o pequeno orifício escuro: é a entrada do apêndice.",
      sourceId: "openstaxIntestines",
    },
    {
      at: ["ceco", 0.55],
      title: "Válvula ileocecal",
      text: "A válvula ileocecal fica na abertura do íleo para o intestino grosso e controla a passagem do quimo.",
      observe: "Você acabou de passar por ela. O ceco é a bolsa que fica abaixo, e o cólon sobe à frente.",
      sourceId: "openstaxIntestines",
    },
    {
      at: ["ascendente", 0.15],
      title: "Tênias e haustros",
      text: "Três faixas de músculo liso, as tênias do cólon, correm ao longo do intestino grosso. A contração tônica delas enruga a parede em bolsas, os haustros. Por fora, pequenos sacos de gordura, os apêndices omentais, ficam presos às tênias.",
      observe: "As cristas em meia-lua entre as bolsas se interrompem onde passam as tênias.",
      sourceId: "openstaxIntestines",
    },
    {
      at: ["ascendente", 0.6],
      title: "Mucosa do intestino grosso",
      text: "Não há pregas circulares nem vilosidades. O epitélio é colunar simples, com enterócitos e células caliciformes, e as glândulas intestinais são muito mais numerosas que no intestino delgado.",
      observe: "Compare com o intestino delgado: aqui a parede é lisa, sem o aspecto aveludado das vilosidades.",
      sourceId: "openstaxIntestines",
    },
    {
      at: ["flexura-direita", 0.3],
      title: "Flexura cólica direita",
      text: "O cólon ascendente sobe pelo lado direito e vira para a esquerda na flexura cólica direita, ou hepática, junto à face inferior do fígado.",
      observe: "A luz faz uma curva fechada para a frente e para a esquerda.",
      sourceId: "openstaxIntestines",
    },
    {
      at: ["transverso", 0.2],
      title: "Cólon transverso e movimentos de massa",
      text: "As contrações dos haustros acontecem mais ou menos a cada 30 minutos e duram cerca de 1 minuto. Três ou quatro vezes por dia, em geral durante ou logo depois de comer, movimentos de massa começam no meio do cólon transverso e empurram o conteúdo adiante.",
      observe: "A luz fica quase triangular: as três tênias formam os cantos.",
      sourceId: "openstaxIntestines",
    },
    {
      at: ["flexura-esquerda", 0.3],
      title: "Flexura cólica esquerda",
      text: "Na flexura cólica esquerda, ou esplênica, logo abaixo do baço, o cólon vira para baixo e segue como cólon descendente pelo lado esquerdo.",
      observe: "A luz faz outra curva fechada, agora para baixo.",
      sourceId: "openstaxIntestines",
    },
    {
      at: ["descendente", 0.35],
      title: "Água e bactérias",
      text: "O intestino delgado absorve cerca de 90% da água ingerida, e o grosso absorve quase todo o resto: dos cerca de 500 mL que entram no ceco por dia, uns 150 mL viram fezes. Trilhões de bactérias, de mais de 700 espécies, vivem aqui; algumas produzem biotina, ácido pantotênico e vitamina K.",
      observe: "O resíduo costuma ficar de 12 a 24 horas no intestino grosso.",
      sourceId: "openstaxIntestines",
    },
    {
      at: ["sigmoide", 0.3],
      title: "Cólon sigmoide e reflexo gastrocólico",
      text: "O cólon sigmoide leva ao reto. Quando o estômago se distende e a digestão avança no intestino delgado, o reflexo gastrocólico aumenta a motilidade do cólon, incluindo os movimentos de massa.",
      observe: "As fezes já estão formadas: o cólon retirou quase toda a água.",
      sourceId: "openstaxIntestines",
    },
    {
      at: ["reto", 0.1],
      title: "Reto e válvulas retais",
      text: "O reto não tem tênias nem haustros, e sua camada muscular é bem desenvolvida. Três curvas laterais formam três pregas transversais, as válvulas retais, que ajudam a separar as fezes dos gases.",
      observe: "As três pregas em prateleira se alternam de um lado para o outro.",
      sourceId: "openstaxIntestines",
    },
    {
      at: ["canal-anal", 0.12],
      title: "Canal anal",
      text: "O canal anal mede de 3,8 a 5 cm. Tem colunas anais, pregas longitudinais com artérias e veias, e seios anais, que secretam muco. Aqui o epitélio passa a ser estratificado pavimentoso. A linha pectínea separa a mucosa de cima, pouco sensível, da de baixo, muito sensível.",
      observe: "As pregas longitudinais são as colunas anais.",
      sourceId: "openstaxIntestines",
    },
    {
      at: ["canal-anal", 0.4],
      title: "Esfíncteres anais",
      text: "O esfíncter anal interno é de músculo liso e involuntário. O externo é de músculo esquelético e voluntário.",
      observe: "São dois anéis, um depois do outro. Eles relaxam para as fezes saírem.",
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
  orofaringe: { count: 14, size: 0.36, gap: 0.1, stray: 0.25, rear: 0.7, color: "#d8b075", mixed: 0.45, cluster: 1 },
  laringofaringe: { count: 14, size: 0.36, gap: 0.1, stray: 0.25, rear: 0.7, color: "#d6ae73", mixed: 0.42, cluster: 1, trace: 0.12 },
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
export const throatAnnex = nasoAnnex;
/** Engolir devagar: antes, o olhar sobe para trás do palato e vê o caminho do nariz, que fecha; depois a epiglote se dobra. */
export const swallowing: Required<Pick<LumenRoute, "glances" | "holds">> = {
  glances: [{ at: ["orofaringe", 0.42], toward: { superior: 1, anterior: 0.62 }, turn: 3.2, width: 0.9, before: "swallow", peek: [0, -0.15, -0.3], see: { anterior: 1, superior: 0.42 } }],
  holds: [
    { at: ["orofaringe", 0.42], seconds: 8.4, why: "nose" },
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
  annexes: [nasoAnnex],
  stop: ["canal-anal", 0.97],
  glances: swallowing.glances,
  holds: [{ at: ["labios", 0.4], seconds: 7, why: "chew" }, ...swallowing.holds],
};
