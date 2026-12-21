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
  landmark: string;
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
      ["Frequência cardíaca", "bpm", 40, 160, 5, 75],
      ["Volume ejetado por batimento", "mL", 20, 110, 5, 70],
    ],
    calculate: ([rate, volume]) => (rate * volume) / 1000,
    expression: "Frequência × volume sistólico ÷ 1.000",
    limit:
      "É o volume bombeado por um ventrículo em um minuto. Aqui as variáveis são independentes. No corpo, acelerar demais pode reduzir o tempo de enchimento.",
    experiment: [
      "Se a frequência subir para 100 e o volume cair para 45 mL, o débito aumenta ou diminui?",
      [100, 45],
      "Cai de 5,25 para 4,50 L/min. O aumento da frequência não compensou a queda do volume por batimento.",
    ],
    tissue: "Miocárdio · fibras em conjunto",
    features: [
      [
        126,
        123,
        "Cardiomiócito",
        "Célula muscular estriada e ramificada. Sarcômeros encurtam durante a contração. A soma do trabalho celular produz pressão na câmara.",
      ],
      [
        294,
        128,
        "Disco intercalar",
        "Junções de adesão mantêm as células unidas. Junções comunicantes permitem circulação de íons entre células vizinhas, propagando a ativação.",
      ],
      [
        391,
        214,
        "Núcleo central",
        "Os cardiomiócitos costumam ter um ou dois núcleos centrais. Compare com a disposição periférica dos vários núcleos de uma fibra muscular esquelética.",
      ],
    ],
    landmark: "Procure a conexão que permite acoplamento mecânico e elétrico entre células.",
    development: [
      [
        "Campos cardíacos",
        "Células do mesoderma dão origem a regiões cardiogênicas. O dobramento do embrião aproxima os tubos endocárdicos.",
        "A fusão estabelece um tubo cardíaco primitivo.",
      ],
      [
        "Alça cardíaca",
        "O tubo alonga-se e se curva. Regiões que vão formar os ventrículos mudam de posição em relação aos átrios.",
        "A geometria prepara o alinhamento das entradas e saídas.",
      ],
      [
        "Septação",
        "Septos, coxins endocárdicos e a divisão da via de saída participam da separação das câmaras.",
        "A comunicação fetal pelo forame oval permite passagem entre átrios antes do nascimento.",
      ],
      [
        "Transição neonatal",
        "Com a expansão pulmonar aumenta o retorno ao átrio esquerdo. A retirada da placenta altera a circulação.",
        "O gradiente de pressão favorece o fechamento funcional do forame oval. A fusão anatômica pode ser posterior ou incompleta.",
      ],
    ],
    clinical:
      "Após um infarto, uma região da parede ventricular se move menos. Com a mesma frequência, qual variável do experimento pode diminuir?",
    bridge:
      "O tecido cicatricial não se contrai como o miocárdio. Se o volume sistólico cair sem compensação, o débito diminui. A extensão e a localização da lesão importam.",
    sources: [
      text("19-4-cardiac-physiology"),
      text("10-7-cardiac-muscle-tissue"),
      "https://embryology.ch/en/organogenesis/cardiovascular-system/",
    ],
  },
  lungs: {
    metric: "Ventilação alveolar",
    units: "L/min",
    dials: [
      ["Volume por respiração", "mL", 250, 850, 25, 500],
      ["Espaço morto por ciclo", "mL", 50, 225, 25, 150],
      ["Frequência respiratória", "irpm", 6, 30, 1, 12],
    ],
    calculate: ([v, d, f]) => ((v - d) * f) / 1000,
    expression: "(Volume corrente − espaço morto) × frequência ÷ 1.000",
    limit:
      "Estima quanto ar novo participa da ventilação alveolar a cada minuto. Não mede oxigenação, perfusão ou difusão através dos septos.",
    experiment: [
      "Dobre a frequência e reduza à metade o volume de cada respiração. A ventilação alveolar se mantém?",
      [250, 150, 24],
      "O volume total continua em 6 L/min, mas a ventilação alveolar cai de 4,20 para 2,40 L/min. Cada respiração usa parte do volume no espaço morto.",
    ],
    tissue: "Alvéolo · barreira ar-sangue",
    features: [
      [
        267,
        159,
        "Septo alveolar",
        "A parede fina entre espaços aéreos reúne epitélio, interstício e capilares. Sua perda diminui a área disponível para difusão.",
      ],
      [
        149,
        255,
        "Pneumócito tipo II",
        "Célula mais volumosa que secreta surfactante. Ele reduz a tensão superficial. Essas células também participam do reparo do epitélio.",
      ],
      [
        379,
        103,
        "Capilar",
        "Hemácias passam próximas ao ar alveolar. Entre as duas fases ficam o epitélio com pneumócitos tipo I, lâminas basais e endotélio.",
      ],
    ],
    landmark: "Localize a célula responsável pela secreção de surfactante.",
    development: [
      [
        "Broto respiratório",
        "Um broto surge na face ventral do intestino anterior. O endoderma origina o epitélio respiratório.",
        "O mesênquima ao redor participa da formação de cartilagem, músculo e tecido conjuntivo.",
      ],
      [
        "Ramificação",
        "Na fase pseudoglandular, sucessivas divisões formam os ramos condutores até os bronquíolos terminais.",
        "Conduzir ar e trocar gases dependem de estruturas distintas.",
      ],
      [
        "Canalículos e sacos",
        "Na fase canalicular a vascularização se aproxima do epitélio. Nos sacos terminais a barreira se torna mais fina.",
        "Pneumócitos tipo II passam a produzir surfactante, cuja disponibilidade aumenta com a maturação.",
      ],
      [
        "Alveolização",
        "Septos subdividem espaços aéreos distais. A formação e remodelação de alvéolos continuam após o nascimento.",
        "A área de contato com os capilares se amplia à medida que a rede amadurece.",
      ],
    ],
    clinical:
      "Uma pessoa com falta de ar aos esforços apresenta grandes espaços aéreos confluentes na lâmina. Por que mais espaço não significa melhor troca?",
    bridge:
      "A perda de septos reduz a área de difusão e o recolhimento elástico. A fórmula de ventilação sozinha não representa essas duas perdas.",
    sources: [
      text("22-3-the-process-of-breathing"),
      text("22-1-organs-and-structures-of-the-respiratory-system"),
      book("544372"),
    ],
  },
  kidney: {
    metric: "Pressão líquida de filtração",
    units: "mmHg",
    dials: [
      ["Pressão capilar glomerular", "mmHg", 40, 70, 1, 55],
      ["Pressão na cápsula", "mmHg", 5, 30, 1, 15],
      ["Pressão oncótica do plasma", "mmHg", 15, 35, 1, 30],
    ],
    calculate: ([g, c, p]) => g - c - p,
    expression: "Pressão capilar − pressão capsular − pressão oncótica",
    limit:
      "Modelo de um ponto do capilar com pressão oncótica capsular desprezível. Zero ou menos indica ausência de força líquida para filtrar para fora. Não estima a taxa de filtração nem o volume de urina.",
    experiment: [
      "Se a pressão no espaço capsular subir 8 mmHg, o que ocorre com a força para filtrar?",
      [55, 23, 30],
      "Cai de 10 para 2 mmHg com as demais pressões fixas. A pressão a jusante se opõe à saída de líquido do capilar.",
    ],
    tissue: "Corpúsculo renal · filtração",
    features: [
      [
        239,
        159,
        "Tufo glomerular",
        "Alças capilares oferecem uma superfície extensa para filtração. O endotélio fenestrado é a primeira camada da barreira.",
      ],
      [
        369,
        184,
        "Espaço capsular",
        "O líquido que cruzou endotélio, membrana basal e fendas entre prolongamentos de podócitos chega aqui antes de passar ao túbulo.",
      ],
      [
        449,
        190,
        "Túbulo proximal",
        "A borda em escova amplia a superfície para reabsorção. Grande parte da água e dos solutos filtrados volta ao sangue ao longo do néfron.",
      ],
    ],
    landmark: "Encontre o espaço que recebe o filtrado antes da entrada no túbulo.",
    development: [
      [
        "Mesoderma intermediário",
        "Formam-se sucessivamente pronefro, mesonefro e metanefro. O último origina o rim definitivo.",
        "Dois componentes em interação são essenciais à formação do rim definitivo.",
      ],
      [
        "Broto ureteral",
        "Uma evaginação do ducto mesonéfrico alcança o mesênquima metanéfrico e se ramifica.",
        "O broto origina ureter, pelve, cálices e sistema de ductos coletores.",
      ],
      [
        "Formação dos néfrons",
        "O mesênquima induzido forma vesículas renais que se remodelam e recebem capilares.",
        "O epitélio da cápsula glomerular e dos segmentos tubulares do néfron deriva desse mesênquima.",
      ],
      [
        "Posição definitiva",
        "Com o crescimento do embrião os rins passam de posição pélvica para abdominal e mudam de orientação.",
        "O hilo passa a se orientar medialmente. A ascensão e a ramificação se sobrepõem no tempo.",
      ],
    ],
    clinical:
      "Um ultrassom mostra cálices dilatados. Se houver obstrução urinária persistente, como a pressão pode interferir na filtração?",
    bridge:
      "Uma obstrução pode elevar a pressão tubular e capsular, reduzindo a força de filtração. A dilatação na imagem, isoladamente, não demonstra causa nem mede função.",
    sources: [
      text("25-5-physiology-of-urine-formation"),
      text("25-4-microscopic-anatomy-of-the-kidney"),
      book("549766"),
    ],
  },
  liver: {
    metric: "Fluxo sanguíneo de entrada",
    units: "mL/min",
    dials: [
      ["Fluxo da veia porta", "mL/min", 200, 1600, 50, 1100],
      ["Fluxo da artéria hepática", "mL/min", 100, 700, 25, 400],
    ],
    calculate: ([p, a]) => p + a,
    expression: "Fluxo portal + fluxo arterial hepático",
    limit:
      "O volume de sangue não informa sozinho a oferta de oxigênio. O experimento separa as entradas e omite a compensação arterial e os desvios vasculares.",
    experiment: [
      "Se a entrada portal diminuir 400 mL/min e a arterial aumentar 150, qual é o saldo?",
      [700, 550],
      "O total diminui 250 mL/min. A parcela arterial sobe de cerca de 27% para 44%. Uma fração maior pode coexistir com um total menor.",
    ],
    tissue: "Lóbulo clássico · dupla entrada",
    features: [
      [
        264,
        169,
        "Veia central",
        "Recebe sangue dos sinusoides e drena em direção às veias hepáticas. A bile segue em direção aos ductos periféricos.",
      ],
      [
        155,
        107,
        "Espaço porta",
        "A tríade inclui ramos da veia porta, artéria hepática e ducto biliar. Os dois primeiros trazem sangue, o último recolhe bile.",
      ],
      [
        340,
        211,
        "Sinusoide",
        "Canal vascular entre cordões de hepatócitos. O endotélio descontínuo favorece trocas com o espaço perissinusoidal.",
      ],
    ],
    landmark: "Encontre a unidade periférica que combina dois vasos de entrada e um ducto.",
    development: [
      [
        "Divertículo hepático",
        "O endoderma do intestino anterior forma um broto que invade o mesênquima do septo transverso.",
        "Os precursores epiteliais hepáticos se expandem nesse ambiente.",
      ],
      [
        "Cordões e vasos",
        "Cordões hepáticos crescem ao redor de canais das redes venosas vitelina e umbilical.",
        "A remodelação vascular contribui para a formação dos sinusoides.",
      ],
      [
        "Fígado fetal",
        "O fígado torna-se um importante local de produção de células sanguíneas. Parte do sangue umbilical passa pelo ducto venoso.",
        "Essa comunicação permite que parte do fluxo placentário contorne os sinusoides.",
      ],
      [
        "Depois do nascimento",
        "O fluxo umbilical cessa e a circulação se reorganiza. A veia umbilical esquerda e o ducto venoso se obliteram progressivamente.",
        "Os remanescentes são, respectivamente, o ligamento redondo e o ligamento venoso.",
      ],
    ],
    clinical:
      "A lâmina mostra faixas de fibrose circundando nódulos. Como uma alteração microscópica pode afetar o fluxo da veia porta?",
    bridge:
      "Fibrose e nódulos distorcem os canais vasculares e elevam a resistência intra-hepática. Isso favorece hipertensão portal. Somar fluxos não calcula essa pressão.",
    sources: [
      book("554589"),
      text("23-6-accessory-organs-in-digestion-the-liver-pancreas-and-gallbladder"),
      book("27068"),
    ],
  },
  brain: {
    metric: "Pressão de perfusão cerebral",
    units: "mmHg",
    dials: [
      ["Pressão arterial média", "mmHg", 60, 120, 1, 90],
      ["Pressão intracraniana", "mmHg", 5, 45, 1, 10],
    ],
    calculate: ([m, i]) => m - i,
    expression: "Pressão arterial média − pressão intracraniana",
    limit:
      "Aproximação quando a pressão intracraniana é a contrapressão relevante. Não mede fluxo local. Resistência vascular, autorregulação e obstruções também influem.",
    experiment: [
      "Se as duas pressões aumentarem 15 mmHg, a diferença também aumenta?",
      [105, 25],
      "O gradiente permanece em 80 mmHg. O mesmo resultado pode vir de pressões bem diferentes e não garante perfusão adequada em todos os territórios.",
    ],
    tissue: "Neurônio · condução do sinal",
    features: [
      [
        141,
        158,
        "Corpo celular",
        "O soma contém o núcleo e organelas responsáveis pela síntese de proteínas e manutenção celular. Depende do metabolismo energético contínuo.",
      ],
      [
        61,
        82,
        "Dendritos",
        "Ramificações que recebem muitas das entradas sinápticas. Esses sinais podem aumentar ou reduzir a probabilidade de um potencial de ação.",
      ],
      [
        345,
        170,
        "Bainha de mielina",
        "No sistema nervoso central, oligodendrócitos formam segmentos de mielina. Os nós entre segmentos permitem condução saltatória.",
      ],
    ],
    landmark: "Localize o revestimento que favorece condução rápida ao longo do axônio.",
    development: [
      [
        "Placa neural",
        "Uma região do ectoderma se espessa sob influência de sinais dos tecidos vizinhos.",
        "A placa neural origina o tubo neural e participa da formação da crista neural.",
      ],
      [
        "Neurulação",
        "As pregas neurais se elevam, aproximam-se e se fundem progressivamente.",
        "O lúmen do tubo dará origem aos ventrículos e ao canal central da medula.",
      ],
      [
        "Três vesículas",
        "A extremidade cranial se expande em prosencéfalo, mesencéfalo e rombencéfalo.",
        "As subdivisões permitem relacionar a posição embrionária às estruturas adultas.",
      ],
      [
        "Cinco vesículas",
        "O prosencéfalo se divide em telencéfalo e diencéfalo. O rombencéfalo forma metencéfalo e mielencéfalo. O mesencéfalo permanece.",
        "Os hemisférios derivam do telencéfalo. O tálamo pertence ao diencéfalo, e o cerebelo deriva do metencéfalo.",
      ],
    ],
    clinical:
      "Uma artéria cerebral está obstruída, mas o gradiente global do experimento não mudou. Isso exclui isquemia focal?",
    bridge:
      "Não. Um bloqueio regional pode comprometer a entrega de oxigênio apesar de um gradiente global preservado. A falta de energia prejudica as bombas iônicas neuronais.",
    sources: [book("537271"), text("12-2-nervous-tissue"), book("526024")],
  },
};
