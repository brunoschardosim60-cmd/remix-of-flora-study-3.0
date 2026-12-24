import type { PathologyOrganId } from "@/lib/medicalPathology";
import type { Specimen } from "./labData";

export const organFor: Partial<Record<Specimen, PathologyOrganId>> = {
  heart: "heart",
  lung: "lungs",
  brain: "brain",
  liver: "liver",
  left: "kidney",
  right: "kidney",
};
type Dial = [label: string, unit: string, min: number, max: number, step: number, initial: number];
type Feature = [x: number, y: number, name: string, description: string];
type Stage = [name: string, event: string, consequence: string];
export interface OrganStudy {
  metric: string;
  units: string;
  dials: Dial[];
  calculate: (v: number[]) => number;
  expression: string;
  limit: string;
  experiment: [string, number[], string];
  tissue: string;
  features: Feature[];
  /** Pergunta da lâmina e a posição, em `features`, da resposta certa. */
  landmark: string;
  answer: number;
  development: Stage[];
  clinical: string;
  bridge: string;
  sources: [string, string, string];
}
const book = (id: string) => "https://www.ncbi.nlm.nih.gov/books/NBK" + id + "/";
const text = (chapter: string) => "https://openstax.org/books/anatomy-and-physiology-2e/pages/" + chapter;
export const organStudies: Record<PathologyOrganId, OrganStudy> = {
  heart: {
    metric: "Débito cardíaco",
    units: "L/min",
    dials: [
      ["Batimentos por minuto", "bpm", 40, 160, 5, 75],
      ["Sangue por batimento", "mL", 20, 110, 5, 70],
    ],
    calculate: ([rate, volume]) => (rate * volume) / 1000,
    expression: "Batimentos × sangue por batimento ÷ 1.000",
    limit:
      "É quanto sangue um ventrículo bombeia em um minuto. Batimentos por minuto é a frequência cardíaca; sangue por batimento é o volume sistólico. Aqui você muda um sem mexer no outro. No corpo, quando o coração acelera demais, sobra menos tempo para ele encher.",
    experiment: [
      "Se os batimentos sobem para 100 e cada um leva só 45 mL, o total por minuto diminui, fica igual ou aumenta?",
      [100, 45],
      "Cai de 5,25 para 4,50 L/min. Bater mais rápido não compensou o pouco sangue de cada batimento.",
    ],
    tissue: "Músculo do coração · células juntas",
    features: [
      [126, 123, "Cardiomiócito", "É a célula do músculo do coração, listrada e ramificada. Ela encurta junto com as vizinhas, e assim a câmara aperta e empurra o sangue."],
      [294, 128, "Disco intercalar", "É a emenda entre duas células. Segura uma na outra e tem passagens por onde o sinal elétrico atravessa. Por isso elas apertam juntas."],
      [391, 214, "Núcleo central", "O núcleo fica no meio da célula, e costuma haver um ou dois. No músculo do braço, cada fibra tem vários núcleos, encostados na borda."],
    ],
    landmark: "Procure a emenda que segura as células e deixa o sinal passar de uma para a outra.",
    answer: 1,
    development: [
      [
        "Dois tubos viram um",
        "O coração começa como dois tubinhos, feitos de uma camada do embrião chamada mesoderma. Quando o embrião se dobra, eles se encostam.",
        "Os dois se juntam num tubo só: o coração primitivo.",
      ],
      [
        "O tubo se curva",
        "O tubo cresce e se dobra. É a alça cardíaca. A parte que vai formar os ventrículos muda de lugar em relação aos átrios.",
        "Assim as entradas e as saídas ficam na posição certa.",
      ],
      [
        "As paredes dividem",
        "Paredes crescem por dentro e separam as câmaras. A saída também se divide em duas, a aorta e o tronco pulmonar.",
        "Antes do nascimento fica aberta uma passagem entre os átrios, o forame oval.",
      ],
      [
        "Depois do nascimento",
        "O bebê respira, e mais sangue volta dos pulmões para o átrio esquerdo. Sem a placenta, a circulação muda.",
        "A pressão empurra a aba do forame oval e o fecha. Ele pode colar de vez só mais tarde, ou não colar por completo.",
      ],
    ],
    clinical:
      "Depois de um infarto, um pedaço da parede do ventrículo quase não se mexe. Se os batimentos por minuto são os mesmos, qual dos dois controles do experimento pode cair?",
    bridge:
      "O sangue por batimento. A cicatriz não aperta como o músculo. Se cada batimento empurra menos sangue, o total por minuto cai. O efeito depende do tamanho e do lugar da cicatriz.",
    sources: [text("19-4-cardiac-physiology"), text("10-7-cardiac-muscle-tissue"), "https://embryology.ch/en/organogenesis/cardiovascular-system/"],
  },
  lungs: {
    metric: "Ventilação alveolar",
    units: "L/min",
    dials: [
      ["Volume por respiração", "mL", 250, 850, 25, 500],
      ["Ar que não chega aos alvéolos", "mL", 50, 225, 25, 150],
      ["Respirações por minuto", "por min", 6, 30, 1, 12],
    ],
    calculate: ([v, d, f]) => ((v - d) * f) / 1000,
    expression: "(Volume por respiração − ar que não chega) × respirações ÷ 1.000",
    limit:
      "É quanto ar novo chega aos alvéolos por minuto. Uma parte de cada respiração fica no caminho, na traqueia e nos brônquios, e não troca gases: é o espaço morto. A conta não mede o oxigênio do sangue.",
    experiment: [
      "Respire duas vezes mais rápido, com metade do ar em cada vez. O ar que chega aos alvéolos diminui, fica igual ou aumenta?",
      [250, 150, 24],
      "O total respirado continua em 6 L/min, mas o que chega aos alvéolos cai de 4,20 para 2,40 L/min. Cada respiração gasta uma parte enchendo o caminho.",
    ],
    tissue: "Alvéolo · entre o ar e o sangue",
    features: [
      [267, 159, "Septo alveolar", "É a parede fina entre dois alvéolos. Dentro dela correm os capilares, os vasos de sangue mais finos. Quando ela se perde, sobra menos lugar para o oxigênio passar."],
      [149, 255, "Pneumócito tipo II", "É a célula mais gordinha da parede. Ela solta o surfactante, que ajuda o alvéolo a ficar aberto. Também ajuda a consertar a parede."],
      [379, 103, "Capilar", "As hemácias, os glóbulos vermelhos do sangue, passam bem perto do ar. No meio ficam só a célula fina do alvéolo, uma camada de apoio e a célula do vaso."],
    ],
    landmark: "Procure a célula que solta o surfactante.",
    answer: 1,
    development: [
      [
        "Um broto",
        "Do intestino anterior, o tubo que também forma a garganta e o esôfago, sai um broto para a frente. Ele vira o forro das vias aéreas.",
        "O tecido em volta forma a cartilagem, o músculo e o tecido de sustentação.",
      ],
      [
        "Os galhos",
        "O broto se divide muitas vezes, como uma árvore, até os bronquíolos terminais. É a fase pseudoglandular.",
        "Ficam prontos os tubos que levam o ar, mas ainda não o lugar da troca de gases.",
      ],
      [
        "Os vasos chegam perto",
        "Os capilares encostam no forro do pulmão, que afina e forma sacos. São as fases canalicular e sacular.",
        "As células do tipo II começam a fabricar surfactante, e a quantidade cresce com o tempo.",
      ],
      [
        "Os alvéolos",
        "Novas paredes dividem os sacos em alvéolos. É a alveolização, que continua depois do nascimento.",
        "Aumenta a área em que o ar encosta nos capilares.",
      ],
    ],
    clinical:
      "Uma pessoa sente falta de ar quando se esforça. No microscópio, os espaços de ar do pulmão estão grandes demais e emendados. Por que mais espaço não quer dizer mais oxigênio?",
    bridge:
      "Porque faltam paredes. Sem elas há menos lugar para o oxigênio passar ao sangue, e o pulmão perde a força elástica que ajuda a soltar o ar. A conta de ventilação não mostra nenhuma das duas perdas.",
    sources: [text("22-3-the-process-of-breathing"), text("22-1-organs-and-structures-of-the-respiratory-system"), book("544372")],
  },
  kidney: {
    metric: "Pressão efetiva de filtração",
    units: "mmHg",
    dials: [
      ["Pressão do sangue no glomérulo", "mmHg", 40, 70, 1, 55],
      ["Pressão do líquido na cápsula", "mmHg", 5, 30, 1, 15],
      ["Puxão das proteínas do sangue", "mmHg", 15, 35, 1, 30],
    ],
    calculate: ([g, c, p]) => g - c - p,
    expression: "Pressão do sangue − pressão na cápsula − puxão das proteínas",
    limit:
      "É a força que sobra para tirar líquido do sangue. Uma pressão empurra para fora; as outras duas seguram. O puxão das proteínas se chama pressão oncótica. Se sobra zero ou menos, nada é filtrado. A conta não diz quanta urina se forma.",
    experiment: [
      "Se a pressão na cápsula sobe 8 mmHg, a força para filtrar diminui, fica igual ou aumenta?",
      [55, 23, 30],
      "Cai de 10 para 2 mmHg. O líquido na cápsula empurra de volta e dificulta a saída.",
    ],
    tissue: "Corpúsculo renal · o filtro do rim",
    features: [
      [239, 159, "Glomérulo", "É um novelo de capilares, os vasos de sangue mais finos: muita parede num espaço pequeno. A parede deles tem furinhos e é a primeira camada do filtro."],
      [369, 184, "Espaço capsular", "É onde cai o líquido que passou pelo filtro. Daqui ele entra no túbulo."],
      [449, 190, "Túbulo proximal", "Por dentro ele tem uma franja, a borda em escova, que aumenta a área. Aqui grande parte da água e dos sais volta para o sangue."],
    ],
    landmark: "Procure o espaço que recebe o líquido filtrado antes de ele entrar no túbulo.",
    answer: 1,
    development: [
      [
        "Três rins, um depois do outro",
        "O embrião forma três rins em sequência: pronefro, mesonefro e metanefro. Eles vêm de uma camada chamada mesoderma intermediário.",
        "Só o último, o metanefro, vira o rim definitivo.",
      ],
      [
        "O broto do ureter",
        "Um broto sai de um canal do segundo rim, entra no tecido que vai formar o rim definitivo e se ramifica.",
        "Ele forma o ureter, a pelve, os cálices e os ductos coletores.",
      ],
      [
        "Os néfrons aparecem",
        "Em volta dos ramos, o tecido forma bolinhas, que se alongam em tubos e recebem capilares.",
        "Delas vêm a cápsula e os túbulos de cada néfron.",
      ],
      [
        "O rim sobe",
        "O embrião cresce, e os rins passam da pelve para o abdome. No caminho, eles giram.",
        "O hilo, a entrada do rim, fica virado para o meio do corpo. Subir e se ramificar acontecem ao mesmo tempo.",
      ],
    ],
    clinical:
      "O ultrassom mostra os cálices do rim dilatados. Se a urina está presa há tempo, o que pode acontecer com a força que filtra o sangue?",
    bridge:
      "Ela pode cair. A urina presa aumenta a pressão nos túbulos e na cápsula, que empurra contra o filtro. Só a imagem, porém, não diz a causa nem mede a função do rim.",
    sources: [text("25-5-physiology-of-urine-formation"), text("25-4-microscopic-anatomy-of-the-kidney"), book("549766")],
  },
  liver: {
    metric: "Sangue que entra no fígado",
    units: "mL/min",
    dials: [
      ["Sangue da veia porta", "mL/min", 200, 1600, 50, 1100],
      ["Sangue da artéria hepática", "mL/min", 100, 700, 25, 400],
    ],
    calculate: ([p, a]) => p + a,
    expression: "Sangue da veia porta + sangue da artéria hepática",
    limit:
      "O fígado recebe sangue por dois vasos, e a conta soma os dois. Ela não diz quanto oxigênio chega. No corpo, quando a veia porta traz menos, a artéria costuma compensar uma parte; aqui você decide cada um.",
    experiment: [
      "Se a veia porta traz 400 mL/min a menos e a artéria, 150 a mais, o total diminui, fica igual ou aumenta?",
      [700, 550],
      "O total cai 250 mL/min. A parte que vem da artéria sobe de cerca de 27% para 44%: uma fatia maior de um total menor.",
    ],
    tissue: "Lóbulo do fígado · duas entradas de sangue",
    features: [
      [264, 169, "Veia central", "Fica no meio do lóbulo e recebe o sangue que passou pelas células. Daqui ele segue para as veias hepáticas. A bile vai para o lado contrário."],
      [155, 107, "Espaço porta", "Fica nos cantos e junta três canais: um ramo da veia porta e um da artéria hepática, que trazem sangue, e um ducto, que leva a bile embora."],
      [340, 211, "Sinusoide", "É um capilar largo entre as fileiras de células do fígado. A parede tem furos, e por eles o sangue troca substâncias com as células."],
    ],
    landmark: "Procure, na borda do lóbulo, o lugar que junta dois vasos de entrada e um ducto de bile.",
    answer: 1,
    development: [
      [
        "Um broto",
        "Do intestino anterior, um tubo do embrião, sai um broto que cresce para dentro do tecido vizinho, o septo transverso.",
        "Ele dá origem às células do fígado.",
      ],
      [
        "Fileiras de células e vasos",
        "As células crescem em fileiras, os cordões hepáticos, em volta de veias do embrião.",
        "Desses vasos se formam os sinusoides.",
      ],
      [
        "O fígado do feto",
        "Antes do nascimento, o fígado fabrica células do sangue. Parte do sangue que vem da placenta passa por um atalho, o ducto venoso.",
        "O atalho deixa uma parte do sangue seguir sem passar pelos sinusoides.",
      ],
      [
        "Depois do nascimento",
        "O sangue da placenta para de chegar. A veia umbilical e o ducto venoso se fecham aos poucos.",
        "Sobram dois cordões: o ligamento redondo e o ligamento venoso.",
      ],
    ],
    clinical:
      "No microscópio, faixas de cicatriz cercam ilhas de células do fígado. Como isso pode atrapalhar o sangue que vem da veia porta?",
    bridge:
      "As cicatrizes e os nódulos deformam os canais, e o sangue passa com mais dificuldade. A pressão sobe na veia porta: é a hipertensão portal. Somar os dois fluxos não mostra essa pressão.",
    sources: [book("554589"), text("23-6-accessory-organs-in-digestion-the-liver-pancreas-and-gallbladder"), book("27068")],
  },
  brain: {
    metric: "Pressão de perfusão cerebral",
    units: "mmHg",
    dials: [
      ["Pressão média do sangue", "mmHg", 60, 120, 1, 90],
      ["Pressão dentro do crânio", "mmHg", 5, 45, 1, 10],
    ],
    calculate: ([m, i]) => m - i,
    expression: "Pressão média do sangue − pressão dentro do crânio",
    limit:
      "É a força que empurra o sangue pelo cérebro. A conta é aproximada e vale para o cérebro todo: não mostra se um pedaço está sem sangue. Os vasos também se abrem e se fecham para ajustar o fluxo.",
    experiment: [
      "Se as duas pressões sobem 15 mmHg, a diferença diminui, fica igual ou aumenta?",
      [105, 25],
      "Continua em 80 mmHg. A mesma diferença pode vir de pressões bem diferentes, e não garante que o sangue chegue a todas as partes.",
    ],
    tissue: "Neurônio · o caminho do sinal",
    features: [
      [141, 158, "Corpo celular", "É o centro da célula, com o núcleo. Aqui ela fabrica as proteínas de que precisa e gasta energia o tempo todo."],
      [61, 82, "Dendritos", "São os galhos que recebem os sinais de outros neurônios. Uns sinais ajudam o neurônio a disparar; outros o seguram."],
      [345, 170, "Bainha de mielina", "É uma capa em pedaços em volta do axônio. No cérebro, quem a faz são os oligodendrócitos. O sinal pula de um intervalo para o outro e anda mais rápido."],
    ],
    landmark: "Procure a capa que faz o sinal andar mais rápido pelo axônio.",
    answer: 2,
    development: [
      [
        "A placa",
        "Uma faixa da camada de fora do embrião, o ectoderma, engrossa e forma a placa neural.",
        "Dela vem o tubo que forma o cérebro e a medula espinal.",
      ],
      [
        "O tubo",
        "As bordas da placa se levantam, se aproximam e se fecham num tubo. É a neurulação.",
        "O espaço dentro do tubo vira os ventrículos do cérebro e o canal da medula espinal.",
      ],
      [
        "Três bolsas",
        "A ponta do tubo incha em três partes: prosencéfalo, mesencéfalo e rombencéfalo.",
        "Cada uma dá origem a uma região do encéfalo do adulto.",
      ],
      [
        "Cinco bolsas",
        "A primeira e a terceira bolsas se dividem em duas; a do meio continua igual.",
        "Os hemisférios vêm do telencéfalo; o tálamo, do diencéfalo; e o cerebelo, do metencéfalo.",
      ],
    ],
    clinical:
      "Uma artéria do cérebro está entupida, mas a conta do experimento continua normal. Dá para dizer que nenhuma parte do cérebro está sem sangue?",
    bridge:
      "Não. A conta vale para o cérebro todo. Um entupimento pode deixar um pedaço sem oxigênio mesmo com a pressão normal, e sem energia os neurônios param de funcionar direito.",
    sources: [book("537271"), text("12-2-nervous-tissue"), book("526024")],
  },
};
