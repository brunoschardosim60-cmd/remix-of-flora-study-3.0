import type { Feeder } from "./outerHeart";
import { renalSegments } from "./outerKidneys";
import { segments } from "./outerLungs";

/**
 * Passeio por fora do coração, dos pulmões e dos rins: o que cada passo mostra, em que ordem, e a explicação de cada nome.
 * Coordenadas em milímetros do modelo (origem 1,30 m acima dos pés): x para o lado esquerdo do corpo, y para cima, z para a frente.
 */
export type OuterOrgan = "heart" | "lungs" | "kidneys";
export type V3 = [number, number, number];
/** O que fica à vista: tudo, todos os vasos, só artérias, só veias, só os tubos de ar ou só o caminho da urina. O resto vira vidro. */
export type Filter = "tudo" | "vasos" | "arterias" | "veias" | "ar" | "urina";
/** De que lado se olha (direção), para que ponto e quanto precisa caber na tela, em milímetros. */
export type View = { dir: V3; mid: V3; high: number; wide?: number };
export type Tint = "camaras" | "territorios" | "lobos" | "fissuras" | "segmentos" | "estreitos";
export type Step = {
  id: string;
  /** Nome curto para o trilho. */
  short: string;
  title: string;
  text: string;
  look: string;
  source: string;
  /** Fonte do "Repare", quando é outra. */
  second?: string;
  view: View;
  names: string[];
  /** Neste passo, o nome aponta para outro lugar da mesma peça. */
  points?: Record<string, V3>;
  /** Nomes que ficam acesos; o resto apaga. */
  lit?: string[];
  tint?: Tint;
  filter?: Filter;
  flow?: boolean;
  /** Falso nos passos em que a gordura esconderia a cor de estudo. */
  fat?: boolean;
  /** Vizinhos que aparecem junto: costelas e esterno só insinuados, coração inteiro. */
  with?: ("costelas" | "pulmoes" | "coracao" | "pleura" | "vizinhos" | "musculos" | "bexiga")[];
  /** Pulmões abertos como um livro, ou com os lobos afastados. */
  open?: "livro" | "lobos";
  tool?: "gordura" | "territorios" | "entupir";
};
/** Explicação, fonte, onde o nome aponta, em que peça e, se importa, para que lado a superfície olha ali. */
export type Word = { text: string; source: string; at?: V3; on?: RegExp; face?: V3 };


export const heartSteps: Step[] = [
  {
    id: "onde", short: "Onde fica", title: "Onde fica o coração",
    text: "No meio do peito, entre os dois pulmões e logo atrás do esterno. Tem mais ou menos o tamanho do seu punho fechado.",
    look: "A ponta fica à esquerda, entre a 5ª e a 6ª costela, perto da linha que desce do meio da clavícula.",
    source: "openstaxHeart", second: "statpearlsCardiacExam", with: ["costelas", "pulmoes"],
    view: { dir: [0.1, 0.05, 1], mid: [6, 0, 20], high: 300, wide: 270 },
    names: ["Esterno", "Ápice", "Pulmão direito", "Pulmão esquerdo", "Aorta ascendente"],
  },
  {
    id: "camaras", short: "Câmaras", title: "Dois átrios, dois ventrículos",
    text: "Os átrios ficam em cima e recebem o sangue que chega. Os ventrículos ficam embaixo e o bombeiam para fora do coração.",
    look: "O lado direito do coração fica virado para a frente, e o esquerdo, para trás.",
    source: "openstaxHeart", tint: "camaras", fat: false,
    view: { dir: [0.12, 0.08, 1], mid: [22, -5, 27], high: 142 },
    names: ["Átrio direito", "Ventrículo direito", "Ventrículo esquerdo", "Átrio esquerdo", "Aurícula direita", "Aurícula esquerda", "Ápice"],
  },
  {
    id: "grandes", short: "Grandes vasos", title: "Os canos que entram e saem",
    text: "As veias cavas trazem o sangue do corpo. O tronco pulmonar leva esse sangue aos pulmões. As veias pulmonares o trazem de volta com oxigênio, e a aorta o manda para o corpo.",
    look: "As cores são de estudo: vermelho tem mais oxigênio, azul tem menos. Por isso, aqui a artéria pulmonar é azul e a veia pulmonar é vermelha.",
    source: "openstaxHeart", lit: ["Aorta ascendente", "Arco da aorta", "Tronco braquiocefálico", "Carótida comum esquerda", "Subclávia esquerda", "Tronco pulmonar", "Artérias pulmonares", "Veias pulmonares", "Veia cava superior", "Veia cava inferior"],
    view: { dir: [0.2, 0.14, 1], mid: [14, 17, 18], high: 222 },
    names: ["Arco da aorta", "Tronco braquiocefálico", "Carótida comum esquerda", "Subclávia esquerda", "Tronco pulmonar", "Artérias pulmonares", "Veia cava superior", "Veia cava inferior", "Veias pulmonares"],
  },
  {
    id: "sulcos", short: "Sulcos", title: "Os sulcos e a gordura",
    text: "Onde uma câmara encontra a outra, a superfície tem uma vala: o sulco. Os sulcos são cheios de gordura, e é no meio dela que correm os vasos do coração.",
    look: "O sulco coronário dá a volta entre os átrios e os ventrículos. Os interventriculares descem entre os dois ventrículos, na frente e atrás.",
    source: "openstaxHeart", second: "umnCoronaryArteries", tool: "gordura",
    view: { dir: [-0.1, 0, 1], mid: [22, -12, 40], high: 124 },
    names: ["Sulco coronário", "Sulco interventricular anterior", "Gordura do coração"],
  },
  {
    id: "direita", short: "Coronária direita", title: "Artéria coronária direita",
    text: "Sai da aorta e corre no sulco coronário. Leva sangue ao átrio direito, a partes dos dois ventrículos e ao sistema que comanda o batimento.",
    look: "O ramo marginal segue pela borda de baixo e alimenta a superfície do ventrículo direito.",
    source: "openstaxHeart", lit: ["Artéria coronária direita", "Ramo marginal direito", "Ramos para o ventrículo direito", "Aorta ascendente"], flow: true,
    view: { dir: [-0.55, -0.05, 1], mid: [8, -16, 48], high: 116 },
    names: ["Artéria coronária direita", "Ramo marginal direito", "Ramos para o ventrículo direito", "Aorta ascendente"],
  },
  {
    id: "anterior", short: "Interventricular anterior", title: "Ramo interventricular anterior",
    text: "A coronária esquerda nasce da aorta e logo se divide em dois ramos. Este desce pela frente, entre os ventrículos, até a ponta. Também é chamado de descendente anterior.",
    look: "Leva cerca de metade do sangue que o músculo do coração recebe.",
    source: "openstaxHeart", second: "clevelandWidowmaker", lit: ["Ramo interventricular anterior", "Ramos diagonais", "Tronco da coronária esquerda", "Aorta ascendente"], flow: true,
    view: { dir: [0.72, 0.12, 1], mid: [54, -14, 52], high: 112 },
    names: ["Ramo interventricular anterior", "Ramos diagonais", "Aurícula esquerda", "Tronco pulmonar", "Ápice"],
  },
  {
    id: "circunflexa", short: "Circunflexo", title: "Ramo circunflexo",
    text: "É o outro ramo da coronária esquerda. Segue o sulco coronário para o lado esquerdo e alimenta o átrio e o ventrículo esquerdos.",
    look: "Daqui sai o ramo marginal esquerdo, que desce pela parede lateral em direção à ponta.",
    source: "openstaxHeart", second: "umnCoronaryArteries", lit: ["Ramo circunflexo", "Ramo marginal esquerdo", "Tronco da coronária esquerda"], flow: true,
    view: { dir: [1, -0.06, -0.12], mid: [60, -16, 20], high: 112 },
    names: ["Ramo circunflexo", "Ramo marginal esquerdo", "Seio coronário", "Aurícula esquerda", "Ventrículo esquerdo"],
  },
  {
    id: "posterior", short: "Interventricular posterior", title: "Ramo interventricular posterior",
    text: "Corre no sulco de trás, entre os dois ventrículos, em direção à ponta. Alimenta o septo e partes dos dois ventrículos.",
    look: "Em 80 a 85% das pessoas ele vem da coronária direita, como aqui. Nas outras, a circunflexa participa.",
    source: "openstaxHeart", second: "teachmeCoronary", lit: ["Ramo interventricular posterior", "Artéria coronária direita", "Ramo posterolateral direito"], flow: true,
    view: { dir: [0.12, -1, -0.42], mid: [32, -46, 26], high: 116 },
    names: ["Ramo interventricular posterior", "Artéria coronária direita", "Ramo posterolateral direito", "Veia cardíaca média", "Veia cava inferior"],
  },
  {
    id: "veias", short: "Veias", title: "As veias do coração",
    text: "Depois de entregar o oxigênio, o sangue volta por veias que correm ao lado das artérias. Quase todas terminam no seio coronário, uma veia larga atrás do coração, que se abre no átrio direito.",
    look: "As veias da frente do ventrículo direito são exceção: vão direto para o átrio, sem passar pelo seio.",
    source: "openstaxHeart", lit: ["Seio coronário", "Veia cardíaca magna", "Veia cardíaca média", "Veia cardíaca parva", "Veia posterior do ventrículo esquerdo", "Veias cardíacas anteriores"], flow: true,
    view: { dir: [0.35, -0.55, -1], mid: [32, -26, 16], high: 128 },
    names: ["Seio coronário", "Veia cardíaca magna", "Veia cardíaca média", "Veia posterior do ventrículo esquerdo", "Átrio direito", "Átrio esquerdo"],
  },
  {
    id: "territorios", short: "Quem alimenta o quê", title: "Quem alimenta o quê",
    text: "Cada artéria cuida da região por onde passa. Se uma entope, as vizinhas quase não conseguem ajudar, porque as ligações entre elas são muito finas.",
    look: "Gire o coração para ver os três territórios. O mapa é aproximado: a divisão muda de pessoa para pessoa.",
    source: "teachmeCoronary", second: "openstaxHeart", tint: "territorios", tool: "territorios", fat: false,
    view: { dir: [0.35, -0.12, 1], mid: [24, -14, 27], high: 130 },
    names: ["Área da coronária direita", "Área da interventricular anterior", "Área da circunflexa"],
  },
  {
    id: "entupir", short: "Se entupir", title: "Se uma artéria entupir",
    text: "O músculo que vem depois do entupimento fica sem sangue, e as células morrem. Isso é o infarto.",
    look: "Dor no peito, suor frio, palidez ou sensação de desmaio: ligue para o SAMU, 192. Os primeiros minutos contam muito.",
    source: "openstaxHeart", second: "saudeInfarto", tool: "entupir", flow: true, fat: false,
    view: { dir: [0.6, 0.02, 1], mid: [30, -14, 34], high: 124 },
    names: [],
  },
];

export const lungSteps: Step[] = [
  {
    id: "onde", short: "Onde ficam", title: "Onde ficam os pulmões",
    text: "Um de cada lado do coração, protegidos pelas costelas. A base se apoia no diafragma, e a ponta passa da primeira costela e chega ao pescoço.",
    look: "São esponjosos e de um rosa acinzentado. Os dois juntos pesam cerca de 1 quilo.",
    source: "teachmeLungs", second: "clevelandLungs", with: ["costelas", "coracao"],
    view: { dir: [0.12, 0.05, 1], mid: [0, 2, 10], high: 330, wide: 300 },
    names: ["Ápice do pulmão", "Base do pulmão", "Traqueia", "Coração", "Esterno"],
  },
  {
    id: "lobos", short: "Lobos", title: "Três lobos de um lado, dois do outro",
    text: "O pulmão direito tem três lobos: superior, médio e inferior. O esquerdo tem dois: superior e inferior.",
    look: "Nas imagens, o lado direito da pessoa aparece à sua esquerda, como se ela estivesse de frente para você.",
    source: "openstaxLungs", tint: "lobos",
    view: { dir: [0.05, 0.03, 1], mid: [0, 0, 10], high: 296, wide: 285 },
    names: ["Lobo superior direito", "Lobo médio", "Lobo inferior direito", "Lobo superior esquerdo", "Lobo inferior esquerdo"],
  },
  {
    id: "fissuras", short: "Fissuras", title: "As fissuras entre os lobos",
    text: "São cortes fundos que separam um lobo do outro. A fissura oblíqua existe nos dois pulmões. A horizontal, só no direito.",
    look: "Os lobos aqui estão afastados para você ver o corte. A pele do pulmão, a pleura, entra nele e reveste cada lobo.",
    source: "teachmeLungs", second: "teachmePleura", open: "lobos",
    view: { dir: [-0.85, 0.34, 1], mid: [-4, 0, 10], high: 330, wide: 310 },
    names: ["Fissura horizontal", "Fissura oblíqua", "Lobo superior direito", "Lobo médio", "Lobo inferior direito"],
  },
  {
    id: "diferentes", short: "Lado a lado", title: "Um lado não é igual ao outro",
    text: "O pulmão direito é mais curto e mais largo. O esquerdo é menor, porque divide o espaço com o coração. O recorte que ele deixa na borda se chama incisura cardíaca.",
    look: "Logo abaixo do recorte fica a língula, uma parte do lobo superior esquerdo que contorna o coração.",
    source: "openstaxLungs", second: "clevelandLungs", with: ["coracao"],
    view: { dir: [0.42, 0.04, 1], mid: [14, -8, 20], high: 290, wide: 270 },
    names: ["Incisura cardíaca", "Língula", "Coração", "Lobo superior esquerdo", "Lobo médio"],
  },
  {
    id: "hilo", short: "Hilo", title: "O hilo, a porta do pulmão",
    text: "Aqui os pulmões estão abertos como um livro, para mostrar a face que encosta no coração. O hilo é o único lugar por onde brônquio, vasos e nervos entram e saem.",
    look: "O brônquio fica atrás dos vasos, e a artéria pulmonar, acima das veias.",
    source: "kenhubHilum", open: "livro",
    view: { dir: [0, 0.03, 1], mid: [0, 0, 10], high: 300, wide: 400 },
    names: ["Brônquio principal esquerdo", "Artéria pulmonar esquerda", "Veias pulmonares esquerdas", "Marca do coração", "Marca da aorta", "Brônquio principal direito", "Artéria pulmonar direita", "Veias pulmonares direitas"],
  },
  {
    id: "bronquios", short: "Brônquios", title: "A árvore do ar",
    text: "A traqueia se divide em dois brônquios principais. Cada lobo recebe o seu brônquio, e esse se divide de novo, um ramo para cada segmento do pulmão.",
    look: "O brônquio direito é mais largo, mais curto e mais em pé. Por isso, o que se aspira por engano cai mais para esse lado.",
    source: "teachmeBronchi", filter: "ar", flow: true,
    view: { dir: [0.08, 0.03, 1], mid: [0, 12, 0], high: 296, wide: 270 },
    names: ["Traqueia", "Carina", "Brônquio principal direito", "Brônquio principal esquerdo", "Brônquios lobares", "Brônquios segmentares"],
  },
  {
    id: "sangue", short: "Sangue", title: "O sangue que vem buscar ar",
    text: "As artérias pulmonares trazem do coração o sangue com pouco oxigênio e acompanham os brônquios. As veias levam de volta o sangue já com oxigênio.",
    look: "No resto do corpo é o contrário: a artéria leva o sangue mais oxigenado. A cor aqui mostra o oxigênio, não o tipo de vaso.",
    source: "openstaxLungs", second: "openstaxHeart", filter: "vasos", flow: true,
    view: { dir: [0.1, 0.03, 1], mid: [0, 4, 0], high: 286, wide: 270 },
    names: ["Artéria pulmonar direita", "Veias pulmonares direitas", "Tronco pulmonar", "Artéria pulmonar esquerda", "Átrio esquerdo"],
  },
  {
    id: "segmentos", short: "Segmentos", title: "Pedaços que funcionam sozinhos",
    text: "Cada lobo se divide em segmentos: 10 no pulmão direito e 8 ou 9 no esquerdo. Cada um tem o seu próprio brônquio e a sua própria artéria.",
    look: "Se um segmento adoece, às vezes dá para tirar só ele, com pouco efeito nos vizinhos. As bordas aqui são aproximadas: por fora, elas não aparecem.",
    source: "kenhubSegments", second: "openstaxLungs", tint: "segmentos",
    view: { dir: [-0.5, 0.04, 1], mid: [0, 0, 8], high: 296, wide: 285 },
    names: [],
  },
  {
    id: "pleura", short: "Pleura", title: "A pleura",
    text: "São duas peles finas. Uma cobre o pulmão, a outra forra o peito por dentro. Entre elas há um pouco de líquido, que deixa uma deslizar na outra e mantém as duas juntas.",
    look: "É essa união que puxa o pulmão quando o peito abre. Se entra ar entre as duas, o pulmão murcha: é o pneumotórax.",
    source: "teachmePleura", with: ["pleura", "costelas"],
    view: { dir: [0.35, 0.06, 1], mid: [0, 0, 10], high: 320, wide: 300 },
    names: ["Pleura", "Lobo superior direito", "Lobo superior esquerdo", "Esterno"],
  },
];

export const kidneySteps: Step[] = [
  {
    id: "onde", short: "Onde ficam", title: "Onde ficam os rins",
    text: "No fundo da barriga, um de cada lado da coluna, mais ou menos da 12ª vértebra do peito até a 3ª lombar. Ficam atrás do peritônio, a pele fina que forra a barriga.",
    look: "O rim direito fica um pouco mais baixo que o esquerdo, por causa do fígado.",
    source: "teachmeKidney", with: ["costelas"], fat: false,
    view: { dir: [0.1, 0.05, 1], mid: [0, -186, -12], high: 246, wide: 262 },
    names: ["Rim direito", "Rim esquerdo", "Aorta abdominal", "Veia cava inferior", "12ª costela", "Coluna"],
  },
  {
    id: "frente", short: "Vizinhos", title: "Quem fica na frente",
    text: "No rim direito encostam o fígado e o duodeno. No esquerdo, o estômago, o baço e o pâncreas. O intestino grosso faz uma curva na frente de cada um.",
    look: "Compare os dois lados: o rim esquerdo tem mais vizinhos na frente que o direito.",
    source: "teachmeKidney", with: ["vizinhos"], fat: false,
    view: { dir: [0.05, 0.04, 1], mid: [0, -180, 0], high: 290, wide: 262 },
    names: ["Fígado", "Duodeno", "Estômago", "Baço", "Pâncreas", "Intestino grosso", "Rim direito", "Rim esquerdo"],
  },
  {
    id: "atras", short: "Por trás", title: "Em que o rim se apoia",
    text: "Atrás ficam os músculos: o psoas, ao lado da coluna, e o quadrado lombar, mais para fora. Em cima, os rins encostam no diafragma.",
    look: "Agora você está vendo de costas. As duas últimas costelas passam atrás do rim esquerdo. No direito, só a última.",
    source: "teachmeKidney", with: ["costelas", "musculos"], fat: false,
    view: { dir: [0, 0.03, -1], mid: [0, -196, -20], high: 250, wide: 256 },
    names: ["12ª costela", "11ª costela", "Músculo quadrado lombar", "Músculo psoas maior", "Rim direito", "Rim esquerdo", "Coluna"],
    points: { "Rim direito": [-78, -190, -26], "Rim esquerdo": [84, -196, -32], "Coluna": [0, -272, -70], "Músculo psoas maior": [-22, -285, -34], "Músculo quadrado lombar": [58, -290, -66] },
  },
  {
    id: "capas", short: "Capas", title: "O que embrulha o rim",
    text: "Colada no rim há uma cápsula fina e firme. Por fora dela vem a gordura perirrenal. Em volta de tudo passa a fáscia renal, que embrulha também a suprarrenal.",
    look: "Aqui, só o rim direito está com a gordura. No esquerdo dá para ver a cápsula. A fáscia não aparece no desenho.",
    source: "teachmeKidney", tool: "gordura",
    view: { dir: [0.06, 0.06, 1], mid: [0, -194, -12], high: 172, wide: 216 },
    names: ["Gordura perirrenal", "Cápsula do rim", "Suprarrenal direita", "Suprarrenal esquerda"],
  },
  {
    id: "suprarrenais", short: "Suprarrenais", title: "As glândulas de cima",
    text: "Em cima de cada rim há uma glândula suprarrenal. A parte de fora faz hormônios como o cortisol e a aldosterona. A de dentro faz a adrenalina.",
    look: "Elas não são iguais: a direita parece uma pirâmide, e a esquerda, uma meia-lua.",
    source: "teachmeAdrenal", second: "openstaxAdrenal", fat: false, lit: ["Suprarrenal direita", "Suprarrenal esquerda"],
    view: { dir: [0.04, 0.16, 1], mid: [2, -156, -14], high: 116, wide: 186 },
    names: ["Suprarrenal direita", "Suprarrenal esquerda"],
  },
  {
    id: "hilo", short: "Hilo", title: "A porta do rim",
    text: "O hilo é uma fenda funda no lado de dentro do rim. Por ele entra a artéria e saem a veia e a pelve renal, o funil que recolhe a urina.",
    look: "Da frente para trás, a ordem é esta: veia, artéria e pelve renal.",
    source: "kenhubKidney", second: "teachmeKidney", fat: false,
    view: { dir: [-0.24, 0.6, 0.86], mid: [50, -190, -10], high: 92 },
    names: ["Veia renal esquerda", "Artéria renal esquerda", "Pelve renal", "Hilo renal"],
    points: { "Veia renal esquerda": [40, -192, 0] },
  },
  {
    id: "sangue", short: "Sangue", title: "O sangue que vem ser filtrado",
    text: "As artérias renais saem da aorta. Em repouso, os rins recebem pouco mais de 1 litro de sangue por minuto. As veias renais levam o sangue de volta, para a veia cava inferior.",
    look: "A veia esquerda é mais longa e passa na frente da aorta. A artéria direita é mais longa e passa atrás da veia cava.",
    source: "teachmeKidney", second: "clevelandKidney", filter: "vasos", flow: true, fat: false,
    view: { dir: [0.12, 0.1, 1], mid: [2, -190, 0], high: 128, wide: 196 },
    names: ["Aorta abdominal", "Veia cava inferior", "Artéria renal direita", "Artéria renal esquerda", "Veia renal direita", "Veia renal esquerda"],
  },
  {
    id: "segmentos", short: "Segmentos", title: "Cinco partes, cinco artérias",
    text: "A artéria renal se divide em cinco ramos, e cada um alimenta só a sua parte do rim. Eles não se ligam entre si: se um entope, aquela parte fica sem sangue.",
    look: "Na borda de fora, um pouco para trás, quase não passam vasos. É um bom caminho para o cirurgião. As bordas das cores são aproximadas.",
    source: "teachmeKidney", second: "kenhubKidneyVessels", tint: "segmentos", fat: false,
    view: { dir: [0.75, 0.06, 0.8], mid: [58, -188, -16], high: 128 },
    names: [],
  },
  {
    id: "urina", short: "Urina", title: "O caminho da urina",
    text: "A urina sai pela pelve renal e desce pelo ureter até a bexiga. O ureter é um tubo de músculo com uns 25 centímetros, que passa na frente do psoas.",
    look: "Os livros marcam três pontos estreitos, em verde aqui. As pedras costumam parar no alto do ureter e na entrada da bexiga.",
    source: "teachmeUreters", filter: "urina", flow: true, tint: "estreitos", with: ["bexiga"], fat: false,
    view: { dir: [0.3, 0.12, 1], mid: [0, -308, 0], high: 330, wide: 200 },
    names: ["Pelve renal", "Ureter esquerdo", "Ureter direito", "Bexiga", "Saída da pelve renal", "Cruzamento com os vasos ilíacos", "Entrada na bexiga"],
  },
];

export const heartWords: Record<string, Word> = {
  "Esterno": { text: "O osso do meio do peito. O coração fica logo atrás dele.", source: "openstaxHeart", at: [0, 25, 100], on: /sternum/i },
  "Pulmão direito": { text: "Fica à direita do coração. É mais curto e mais largo que o esquerdo.", source: "openstaxLungs", at: [-75, 30, 80], on: /lobe of right lung/i },
  "Pulmão esquerdo": { text: "Fica à esquerda do coração e tem um recorte para dar lugar a ele.", source: "openstaxLungs", at: [85, 40, 80], on: /lobe of left lung/i },
  "Átrio direito": { text: "Recebe o sangue com pouco oxigênio: o do corpo, pelas veias cavas, e o do próprio músculo do coração, pelo seio coronário.", source: "openstaxHeart", at: [-34, 2, 36], on: /^right atrium$/i },
  "Átrio esquerdo": { text: "Recebe dos pulmões o sangue com oxigênio. Fica atrás: é ele que forma a face de trás do coração.", source: "teachmeHeartBorders", at: [12, 6, -30], on: /^left atrium$/i },
  "Ventrículo direito": { text: "Bombeia o sangue para os pulmões. De frente, é a parte do coração que mais aparece.", source: "teachmeHeartBorders", at: [18, -26, 79], on: /^right ventricle$/i },
  "Ventrículo esquerdo": { text: "Bombeia o sangue para o corpo todo. Por isso a parede dele é bem mais grossa que a do direito.", source: "openstaxHeart", at: [80, -20, 42], on: /^left ventricle$/i },
  "Aurícula direita": { text: "Bolsa fina do átrio direito, parecida com uma orelha. Enche de sangue e esvazia no átrio.", source: "openstaxHeart", at: [-4, 38, 54], on: /^right atrium$/i },
  "Aurícula esquerda": { text: "Bolsa fina do átrio esquerdo, parecida com uma orelha. Enche de sangue e esvazia no átrio.", source: "openstaxHeart", at: [62, 22, 44], on: /^left atrium$/i },
  "Ápice": { text: "A ponta do coração. Fica à esquerda, entre a 5ª e a 6ª costela, perto da linha que desce do meio da clavícula. É onde se sente o coração bater.", source: "statpearlsCardiacExam", at: [72, -56, 60], on: /ventricle$/i },
  "Aorta ascendente": { text: "Sai do ventrículo esquerdo. As duas coronárias são os primeiros ramos dela.", source: "openstaxHeart", at: [6, 48, 46], on: /^ascending aorta$/i },
  "Arco da aorta": { text: "A curva da aorta. Dela saem as artérias que vão para a cabeça, o pescoço e os braços.", source: "openstaxCirculatoryPathways", at: [16, 94, 10], on: /^aortic arch$/i },
  "Tronco braquiocefálico": { text: "O primeiro ramo do arco da aorta. Leva sangue para o braço direito e para o lado direito da cabeça e do pescoço.", source: "statpearlsAorticArch", at: [-5, 101, 21], on: /^brachiocephalic trunk$/i },
  "Carótida comum esquerda": { text: "O segundo ramo do arco da aorta. Leva sangue para o lado esquerdo da cabeça e do pescoço.", source: "statpearlsAorticArch", at: [17, 104, 9], on: /^left common carotid artery$/i },
  "Subclávia esquerda": { text: "O terceiro ramo do arco da aorta. Leva sangue para o braço esquerdo.", source: "statpearlsAorticArch", at: [25, 102, -1], on: /^left subclavian artery$/i },
  "Tronco pulmonar": { text: "Sai do ventrículo direito e se divide em duas artérias, uma para cada pulmão.", source: "openstaxHeart", at: [30, 46, 60], on: /pulmonary trunk/i },
  "Artérias pulmonares": { text: "Levam aos pulmões o sangue com pouco oxigênio. São as únicas artérias do corpo, depois do nascimento, que fazem isso.", source: "openstaxHeart", at: [54, 58, -8], on: /^(left|right) pulmonary artery$/i },
  "Veias pulmonares": { text: "Trazem dos pulmões para o átrio esquerdo o sangue com bastante oxigênio. São as únicas veias do corpo que fazem isso.", source: "openstaxHeart", at: [-38, 28, -4], on: /pulmonary vein$/i },
  "Veia cava superior": { text: "Traz para o átrio direito o sangue da cabeça, do pescoço, dos braços e do peito.", source: "openstaxHeart", at: [-20, 62, 30], on: /^superior vena cava$/i },
  "Veia cava inferior": { text: "Traz para o átrio direito o sangue da barriga, da pelve e das pernas.", source: "openstaxHeart", at: [-14, -78, 32], on: /^inferior vena cava/i },
  "Sulco coronário": { text: "A vala funda que dá a volta no coração, entre os átrios e os ventrículos. Nela correm a coronária direita, o ramo circunflexo e o seio coronário.", source: "teachmeHeartBorders", at: [-14, -8, 66], on: /^right (atrium|ventricle)$/i },
  "Sulco interventricular anterior": { text: "A vala entre os dois ventrículos, na face da frente. Nela correm o ramo interventricular anterior e a veia cardíaca magna.", source: "teachmeHeartBorders", at: [57, -30, 74], on: /ventricle$/i },
  "Gordura do coração": { text: "Fica por fora do músculo e enche os sulcos. As coronárias correm no meio dela.", source: "umnCoronaryArteries", at: [-15, -40, 55], on: /ventricle$|atrium$/i },
  "Artéria coronária direita": { text: "Sai da aorta e segue o sulco coronário. Alimenta o átrio direito, partes dos dois ventrículos e o sistema que comanda o batimento.", source: "openstaxHeart", at: [-10, -9, 64], on: /^right coronary artery$/i },
  "Ramo marginal direito": { text: "Segue pela borda de baixo do coração e alimenta a superfície do ventrículo direito. Costuma ser o maior ramo da coronária direita.", source: "umnCoronaryArteries", at: [14, -53, 59], on: /^branches of right coronary artery$/i },
  "Ramos para o ventrículo direito": { text: "Saem do sulco e se espalham pela parede da frente do ventrículo direito.", source: "umnCoronaryArteries", at: [14, -7, 79], on: /^branches of right coronary artery$/i },
  "Tronco da coronária esquerda": { text: "O começo da coronária esquerda: 1 a 2 centímetros, entre o tronco pulmonar e a aurícula esquerda. Logo se divide em dois ramos.", source: "umnCoronaryArteries", at: [30, 27, 24], on: /^left coronary artery$/i },
  "Ramo interventricular anterior": { text: "A maior artéria do coração, também chamada de descendente anterior. Desce até a ponta e alimenta a frente do ventrículo esquerdo, parte do direito e os dois terços da frente do septo.", source: "clevelandLad", at: [57, -22, 70], on: /^anterior interventricular/i },
  "Ramos diagonais": { text: "Saem do interventricular anterior e cobrem a parede do ventrículo esquerdo.", source: "umnCoronaryArteries", at: [66, -34, 73], on: /^anterior interventricular/i },
  "Ramos septais": { text: "Mergulham no septo, a parede entre os dois ventrículos, e alimentam os dois terços da frente dele.", source: "umnCoronaryArteries", at: [50, -11, 60], on: /^septal branches/i },
  "Ramo circunflexo": { text: "Segue o sulco coronário para a esquerda e dá a volta até a face de trás. Alimenta o átrio e o ventrículo esquerdos.", source: "teachmeCoronary", at: [62, -21, -4], on: /^circumflex/i },
  "Ramo marginal esquerdo": { text: "Desce pela parede lateral do ventrículo esquerdo em direção à ponta.", source: "umnCoronaryArteries", at: [78, -38, 22], on: /^circumflex/i },
  "Ramo interventricular posterior": { text: "Corre no sulco de trás, entre os ventrículos. Alimenta partes dos dois e o terço de trás do septo.", source: "teachmeCoronary", at: [30, -59, 38], on: /^posterior interventricular/i },
  "Ramo posterolateral direito": { text: "Continuação da coronária direita. Neste coração, ela passa do sulco e alimenta a parede de baixo do ventrículo esquerdo.", source: "umnCoronaryArteries", at: [52, -57, 9], on: /inferolateral/i },
  "Seio coronário": { text: "Veia larga e fina atrás do coração, no sulco coronário. Junta quase todo o sangue do músculo e o entrega ao átrio direito.", source: "openstaxHeart", at: [24, -36, -8], on: /^coronary sinus$/i },
  "Veia cardíaca magna": { text: "Sobe da ponta ao lado do ramo interventricular anterior, contorna o lado esquerdo e vira o seio coronário.", source: "teachmeCoronary", at: [58, -12, -14], on: /^great cardiac/i },
  "Veia cardíaca média": { text: "Sobe da ponta pelo sulco interventricular posterior até o seio coronário.", source: "teachmeCoronary", at: [24, -56, 31], on: /^middle cardiac/i },
  "Veia cardíaca parva": { text: "Acompanha a coronária direita e recolhe o sangue da face de trás do átrio e do ventrículo direitos. Nem todo mundo tem.", source: "openstaxHeart", at: [-21, -30, 50], on: /^small cardiac/i },
  "Veias cardíacas anteriores": { text: "Recolhem o sangue da parede da frente do ventrículo direito e entram direto no átrio direito, sem passar pelo seio coronário.", source: "openstaxHeart", at: [6, -8, 74], on: /^anterior cardiac/i },
  "Veia posterior do ventrículo esquerdo": { text: "Recolhe o sangue da parede de trás do ventrículo esquerdo e termina no seio coronário.", source: "teachmeCoronary", at: [62, -52, 9], on: /^inferior vein of left ventricle/i },
  "Área da coronária direita": { text: "Átrio direito, quase todo o ventrículo direito e a parede de baixo do coração.", source: "teachmeCoronary", at: [12, -22, 78], on: /^right ventricle$/i },
  "Área da interventricular anterior": { text: "A frente do ventrículo esquerdo, a ponta e uma faixa do ventrículo direito. Por dentro, os dois terços da frente do septo.", source: "teachmeCoronary", at: [70, -28, 70], on: /^left ventricle$/i },
  "Área da circunflexa": { text: "O átrio esquerdo e a parede lateral do ventrículo esquerdo.", source: "teachmeCoronary", at: [80, -20, 20], on: /^left ventricle$/i },
};

export const lungWords: Record<string, Word> = {
  "Esterno": { text: "O osso do meio do peito. As costelas de cima se prendem a ele.", source: "openstaxSkeleton", at: [0, 25, 100], on: /sternum/i },
  "Coração": { text: "Fica entre os dois pulmões, na região chamada mediastino.", source: "openstaxHeart", at: [22, -26, 79], on: /^right ventricle$/i },
  "Traqueia": { text: "O tubo por onde o ar chega. Divide-se em dois brônquios principais, um para cada pulmão.", source: "teachmeBronchi", at: [0, 120, 16], on: /^trachea$/i },
  "Ápice do pulmão": { text: "A ponta de cima. Passa da primeira costela e chega à base do pescoço.", source: "teachmeLungs", at: [-32, 126, 20], on: /superior lobe of right lung/i },
  "Base do pulmão": { text: "A parte de baixo, que se apoia no diafragma.", source: "openstaxLungs", at: [-62, -92, 74], on: /lobe of right lung/i },
  "Lobo superior direito": { text: "O lobo de cima do pulmão direito. A fissura horizontal o separa do lobo médio.", source: "teachmeLungs", at: [-72, 52, 78], on: /superior lobe of right lung/i },
  "Lobo médio": { text: "Só existe no pulmão direito. Fica na frente, entre a fissura horizontal e a oblíqua.", source: "teachmeLungs", at: [-72, -34, 96], on: /middle lobe/i },
  "Lobo inferior direito": { text: "Fica embaixo e atrás. A fissura oblíqua o separa dos outros dois.", source: "teachmeLungs", at: [-117, -102, 64], on: /inferior lobe of right lung/i },
  "Lobo superior esquerdo": { text: "Vai da ponta até o recorte do coração. A parte de baixo dele é a língula.", source: "kenhubSegments", at: [76, 48, 84], on: /superior lobe of left lung/i },
  "Lobo inferior esquerdo": { text: "Fica embaixo e atrás, separado do superior pela fissura oblíqua.", source: "teachmeLungs", at: [109, -109, 73], on: /inferior lobe of left lung/i },
  "Fissura horizontal": { text: "Só existe no pulmão direito. Sai de perto do esterno, na altura da 4ª costela, e encontra a fissura oblíqua.", source: "teachmeLungs", at: [-72, 14, 62], on: /middle lobe/i, face: [0, 1, 0] },
  "Fissura oblíqua": { text: "Existe nos dois pulmões. Sobe da borda de baixo até a borda de trás.", source: "teachmeLungs", at: [-104, -56, 40], on: /inferior lobe of right lung/i, face: [-0.15, 0.45, 0.88] },
  "Incisura cardíaca": { text: "O recorte na borda da frente do pulmão esquerdo, feito pela ponta do coração.", source: "teachmeLungs", at: [42, -14, 96], on: /superior lobe of left lung/i },
  "Língula": { text: "A parte de baixo do lobo superior esquerdo. Corresponde ao lobo médio, que só o lado direito tem.", source: "kenhubSegments", at: [66, -62, 92], on: /superior lobe of left lung/i },
  "Marca do coração": { text: "O pulmão guarda a forma do coração onde encosta nele. É a impressão cardíaca, e o hilo fica logo atrás dela.", source: "kenhubHilum", at: [38, -8, 34], on: /superior lobe of left lung/i },
  "Marca da aorta": { text: "O arco da aorta encosta aqui: passa por cima do hilo e desce por trás dele.", source: "kenhubHilum", at: [30, 80, -15], on: /superior lobe of left lung/i },
  "Carina": { text: "A crista no ponto em que a traqueia se divide. É o lugar mais sensível para disparar a tosse.", source: "teachmeBronchi", at: [1, 62, -4], on: /^trachea$/i },
  "Brônquio principal direito": { text: "Mais largo, mais curto e mais em pé que o esquerdo. Por isso, o que se aspira por engano cai mais nele.", source: "teachmeBronchi", at: [-12, 54, -10], on: /^right main bronchus$/i },
  "Brônquio principal esquerdo": { text: "Passa por baixo do arco da aorta para chegar ao pulmão esquerdo.", source: "teachmeBronchi", at: [24, 44, -12], on: /^left main bronchus$/i },
  "Brônquio intermediário": { text: "Continuação do brônquio principal direito depois que sai o ramo do lobo superior. Logo se divide nos brônquios dos lobos médio e inferior.", source: "elsevierIntermedius", at: [-26, 22, -14], on: /^intermediate bronchus/i },
  "Brônquios lobares": { text: "Um para cada lobo: três à direita e dois à esquerda.", source: "teachmeBronchi", at: [56, 14, -18], on: /lobar bronchus/i },
  "Brônquios segmentares": { text: "Cada um leva ar a um segmento do pulmão.", source: "teachmeBronchi", at: [-70, 50, 20], on: /segmental bronchus/i },
  "Artéria pulmonar direita": { text: "Traz do coração o sangue com pouco oxigênio. No hilo, fica acima das veias.", source: "kenhubHilum", at: [-12, 43, 6], on: /^right pulmonary artery$/i, face: [0, 0, 1] },
  "Artéria pulmonar esquerda": { text: "Traz do coração o sangue com pouco oxigênio. No hilo, fica acima das veias.", source: "kenhubHilum", at: [48, 46, -10], on: /^left pulmonary artery$/i, face: [0, 0, 1] },
  "Veias pulmonares direitas": { text: "São duas, a superior e a inferior. Levam ao átrio esquerdo o sangue que já tem oxigênio.", source: "teachmeLungs", at: [-31, 21, -1], on: /^right superior pulmonary vein$/i, face: [0, 0, 1] },
  "Veias pulmonares esquerdas": { text: "São duas, a superior e a inferior. Levam ao átrio esquerdo o sangue que já tem oxigênio.", source: "teachmeLungs" },
  "Ramos da artéria pulmonar": { text: "Acompanham os brônquios e ficam cada vez mais finos. Levam o sangue com pouco oxigênio até os alvéolos.", source: "openstaxLungs", at: [66, 50, -24], on: /artery of (left|right) lung$/i },
  "Veias do pulmão": { text: "Trazem dos alvéolos o sangue que já tem oxigênio e saem do pulmão pelo hilo.", source: "openstaxLungs", at: [60, 0, -8], on: /vein of (left|right) lung$/i },
  "Tronco pulmonar": { text: "Sai do ventrículo direito e se divide em duas artérias, uma para cada pulmão.", source: "openstaxHeart", at: [30, 46, 60], on: /pulmonary trunk/i },
  "Átrio esquerdo": { text: "Recebe as veias dos dois pulmões.", source: "openstaxHeart", at: [58, 20, 44], on: /^left atrium$/i },
  "Pleura": { text: "A que aparece aqui é a de fora, que forra o peito por dentro. A outra está grudada no pulmão.", source: "teachmePleura", at: [100, 20, 60], on: /^pleura$/i },
  ...Object.fromEntries(segments.map(({ name, text }) => [name, { text: text + " Tem brônquio e artéria só dele.", source: "kenhubSegments" }])),
};

export const kidneyWords: Record<string, Word> = {
  "Rim direito": { text: "Fica um pouco mais baixo que o esquerdo, por causa do fígado. Na frente dele passa o duodeno.", source: "teachmeKidney", at: [-64, -206, 8], on: /^kidney[.]r$/i },
  "Rim esquerdo": { text: "Fica um pouco mais alto que o direito. O estômago, o baço e o pâncreas encostam na frente dele.", source: "teachmeKidney", at: [70, -186, 0], on: /^kidney[.]l$/i },
  "Aorta abdominal": { text: "A maior artéria da barriga. As duas artérias renais saem dela, logo abaixo da mesentérica superior.", source: "teachmeKidney", at: [10, -225, 28], on: /^abdominal aorta$/i },
  "Veia cava inferior": { text: "Leva de volta ao coração o sangue da barriga, da pelve e das pernas. Recebe as duas veias renais.", source: "openstaxCirculatoryPathways", at: [-12, -225, 28], on: /^inferior vena cava [(]abdominal/i },
  "Coluna": { text: "Os rins ficam um de cada lado dela, mais ou menos da 12ª vértebra do peito até a 3ª lombar.", source: "teachmeKidney", at: [0, -292, 20], on: /^vertebra L4$/i },
  "12ª costela": { text: "A última costela. Passa atrás dos dois rins.", source: "teachmeKidney", at: [72, -205, -58], on: /^twelfth rib/i },
  "11ª costela": { text: "Passa atrás do rim esquerdo, que fica mais alto.", source: "teachmeKidney", at: [100, -180, -62], on: /^eleventh rib/i },
  "Fígado": { text: "Encosta na frente do rim direito. É por causa dele que esse rim fica um pouco mais baixo.", source: "teachmeKidney", at: [-70, -110, 86], on: /^liver$/i },
  "Duodeno": { text: "O começo do intestino delgado. Encosta na frente do rim direito.", source: "teachmeKidney", at: [-52, -210, 40], on: /^duodenum$/i },
  "Estômago": { text: "Encosta na frente do rim esquerdo.", source: "teachmeKidney", at: [70, -110, 80], on: /^stomach$/i },
  "Baço": { text: "Encosta na frente do rim esquerdo.", source: "teachmeKidney", at: [110, -140, 10], on: /^spleen$/i },
  "Pâncreas": { text: "Passa na frente do rim esquerdo, de lado a lado.", source: "teachmeKidney", at: [40, -170, 42], on: /^pancreas$/i },
  "Intestino grosso": { text: "Faz uma curva na frente de cada rim: a flexura direita, embaixo do fígado, e a esquerda, perto do baço.", source: "teachmeKidney", at: [-90, -240, 36], on: /^ascending colon$/i },
  "Músculo psoas maior": { text: "Desce ao lado da coluna. O rim se apoia nele, e o ureter passa na frente dele.", source: "teachmeKidney", at: [-34, -300, -30], on: /^psoas major/i },
  "Músculo quadrado lombar": { text: "Fica na parede de trás da barriga, do lado de fora do psoas. O rim se apoia nele.", source: "teachmeKidney", at: [56, -290, -62], on: /^quadratus lumborum muscle/i },
  "Gordura perirrenal": { text: "A camada de gordura entre a cápsula do rim e a fáscia renal.", source: "teachmeKidney", at: [-72, -206, 6], on: /^kidney[.]r$/i },
  "Cápsula do rim": { text: "Uma capa fina e firme, colada na superfície do rim.", source: "teachmeKidney", at: [74, -190, -2], on: /^kidney[.]l$/i },
  "Suprarrenal direita": { text: "Em cima do rim direito, com forma de pirâmide.", source: "teachmeAdrenal", at: [-46, -156, 0], on: /^suprarenal gland[.]r$/i },
  "Suprarrenal esquerda": { text: "Em cima e do lado de dentro do rim esquerdo, com forma de meia-lua.", source: "teachmeAdrenal", at: [48, -138, -18], on: /^suprarenal gland[.]l$/i },
  "Hilo renal": { text: "A fenda por onde passam os vasos e a pelve renal. Fica no lado do rim que olha para a coluna.", source: "teachmeKidney", at: [54, -176, -6], on: /^kidney[.]l$/i },
  "Artéria renal direita": { text: "Sai da aorta e passa atrás da veia cava para chegar ao rim. Por isso é mais longa que a esquerda.", source: "teachmeKidney", at: [-28, -193, 6], on: /^right renal artery$|^anterior branch of renal artery[.]r$/i },
  "Artéria renal esquerda": { text: "Sai da aorta e chega ao rim por trás da veia. No hilo, fica entre a veia e a pelve renal.", source: "kenhubKidney", at: [34, -181, 4], on: /^left renal artery$|^anterior branch of renal artery[.]l$/i },
  "Veia renal direita": { text: "Curta: a veia cava está bem perto do rim direito.", source: "kenhubKidney", at: [-32, -200, 10], on: /^right renal vein$/i },
  "Veia renal esquerda": { text: "Mais longa que a direita. Passa na frente da aorta, logo abaixo da artéria mesentérica superior.", source: "teachmeKidney", at: [30, -190, 2], on: /^left renal vein$/i },
  "Pelve renal": { text: "O funil que junta a urina que sai do rim. Embaixo, ela se estreita e vira o ureter.", source: "teachmeUreters", at: [38, -200, -8], on: /^renal pelvis[.]l$/i },
  "Ureter esquerdo": { text: "Tubo de músculo com uns 25 centímetros. Leva a urina do rim até a bexiga.", source: "teachmeUreters", at: [32, -290, 10], on: /^ureter[.]l$/i },
  "Ureter direito": { text: "Tubo de músculo com uns 25 centímetros. Leva a urina do rim até a bexiga.", source: "teachmeUreters", at: [-32, -300, 10], on: /^ureter[.]r$/i },
  "Bexiga": { text: "Guarda a urina. Quando ela enche, a pressão fecha a ponta dos ureteres, e a urina não volta.", source: "teachmeUreters", at: [0, -432, 38], on: /^urinary bladder$/i },
  "Artérias ilíacas": { text: "Os ramos em que a aorta se divide. O ureter cruza por cima delas para entrar na pelve.", source: "teachmeUreters", at: [-20, -300, 20], on: /^common iliac artery/i },
  "Saída da pelve renal": { text: "O primeiro ponto estreito, onde o funil vira ureter.", source: "teachmeUreters" },
  "Cruzamento com os vasos ilíacos": { text: "O segundo ponto estreito, onde o ureter passa por cima dos vasos ilíacos e entra na pelve.", source: "teachmeUreters" },
  "Entrada na bexiga": { text: "O terceiro ponto estreito. O ureter atravessa a parede da bexiga inclinado.", source: "teachmeUreters" },
  ...Object.fromEntries(renalSegments.map(({ name, text }) => [name, { text: text + " Tem artéria só dele.", source: "teachmeKidney" }])),
};

export const outerTours: Record<OuterOrgan, { steps: Step[]; words: Record<string, Word>; title: string }> = {
  heart: { steps: heartSteps, words: heartWords, title: "Coração" },
  lungs: { steps: lungSteps, words: lungWords, title: "Pulmões" },
  kidneys: { steps: kidneySteps, words: kidneyWords, title: "Rins" },
};
export const hasOuterTour = (key: string | null | undefined): key is OuterOrgan => key === "heart" || key === "lungs" || key === "kidneys";

/** Cores de estudo: as mesmas na legenda, na área e no vaso. */
export const feederTint: Record<Feeder, { color: string; name: string; area: string }> = {
  direita: { color: "#3f9f57", name: "Coronária direita", area: "Área da coronária direita" },
  anterior: { color: "#eda12f", name: "Interventricular anterior", area: "Área da interventricular anterior" },
  circunflexa: { color: "#8b5cd6", name: "Circunflexa", area: "Área da circunflexa" },
};
/** O lado do coração em que cada artéria aparece melhor. */
export const feederView: Record<Feeder, View> = {
  direita: { dir: [-0.5, -0.3, 1], mid: [14, -16, 34], high: 126 },
  anterior: { dir: [0.55, 0.02, 1], mid: [32, -14, 36], high: 124 },
  circunflexa: { dir: [1, -0.1, -0.15], mid: [48, -15, 20], high: 116 },
};
export const blockName = "Entupimento";
/** Lado direito em azul (sangue com menos oxigênio), esquerdo em vermelho; o átrio é mais claro que o ventrículo. */
export const chamberTint = (raw: string) => (/^right atrium/i.test(raw) ? "#86a9da" : /^right/i.test(raw) ? "#4574bd" : /^left atrium/i.test(raw) ? "#eb9c8d" : "#cb4238");
/** O mesmo lobo tem a mesma cor dos dois lados; o médio, só do direito, tem a sua. */
export const lobeTint = (raw: string) => (/^superior/i.test(raw) ? "#e2a653" : /^middle/i.test(raw) ? "#5fae7d" : "#6f97d6");
/** Tempo de cada passo no passeio automático: a câmera chega e dá para ler o cartão com calma. */
export const readingTime = (step: Step) => 2600 + (step.text + " " + step.look).split(/\s+/).length * 330;
