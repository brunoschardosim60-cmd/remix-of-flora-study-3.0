import type { LayerId, Part } from "./atlasLayers";
export type BodyProgram = {
  key: string;
  title: string;
  layer: LayerId;
  phys: string;
  emb: string;
  chapter: string;
  origin: string;
  dial: string;
  parts: { name: string; pattern: string; info: string; lab?: string }[];
  cycle: { name: string; info: string }[];
  growth: { name: string; info: string }[];
  question: string;
  right: string;
  wrong: string;
  why: string;
};
export const programs: BodyProgram[] = [
  {
    key: "gut",
    title: "Digestório",
    layer: "organs",
    phys: "Do esôfago ao reto",
    emb: "Formação do intestino",
    chapter: "23-2-digestive-system-processes-and-regulation",
    origin: "https://pubmed.ncbi.nlm.nih.gov/14745932/",
    dial: "Força da onda",
    parts: [
      {
        name: "Língua",
        pattern: "tongue",
        info: "Ajuda a formar o bolo alimentar e o impulsiona para a faringe.",
      },
      {
        name: "Parótida",
        pattern: "parotid gland",
        info: "A saliva umedece o alimento e inicia a digestão do amido.",
      },
      {
        name: "Faringe",
        pattern: "pharynx.j",
        info: "A deglutição coordena a passagem em direção ao esôfago.",
      },
      {
        name: "Esôfago",
        pattern: "oesophagus",
        info: "Ondas coordenadas de músculo transportam o bolo até o estômago.",
      },
      {
        name: "Estômago",
        pattern: "^stomach$",
        info: "Mistura o alimento com ácido e enzimas e regula a passagem do quimo.",
      },
      {
        name: "Duodeno",
        pattern: "^duodenum",
        info: "Recebe bile e secreção pancreática que participam da digestão.",
      },
      {
        name: "Jejuno",
        pattern: "^jejunum",
        info: "Vilosidades e microvilosidades ampliam a superfície para absorção.",
      },
      {
        name: "Cólon",
        pattern: "^\\w+ colon$",
        info: "Absorve água e eletrólitos e participa da formação das fezes.",
      },
      {
        name: "Apêndice",
        pattern: "vermiform appendix",
        info: "O apêndice se comunica com o ceco e contém tecido linfoide.",
      },
      {
        name: "Fígado",
        pattern: "^liver$",
        info: "Produz bile e processa nutrientes vindos da circulação portal.",
        lab: "liver",
      },
      {
        name: "Vesícula biliar",
        pattern: "gallbladder",
        info: "Armazena e concentra a bile entre refeições.",
      },
      {
        name: "Ducto biliar",
        pattern: "^bile duct",
        info: "A bile chega ao duodeno pelo sistema de ductos biliares.",
      },
      {
        name: "Pâncreas",
        pattern: "^pancreas$",
        info: "A porção exócrina fornece enzimas e bicarbonato ao duodeno.",
      },
    ],
    cycle: [
      {
        name: "Esôfago",
        info: "O músculo aperta atrás do bolo e relaxa à frente dele. Essa onda, o peristaltismo, leva o alimento até o estômago.",
      },
      {
        name: "Estômago",
        info: "As ondas misturam o alimento com o suco gástrico e formam o quimo, que passa aos poucos pelo piloro.",
      },
      {
        name: "Intestino delgado",
        info: "A segmentação mistura o quimo com a bile e o suco pancreático. Aqui acontece a maior parte da digestão química e da absorção.",
      },
      {
        name: "Intestino grosso",
        info: "O cólon absorve a água que restou e o conteúdo vira fezes. Movimentos de massa levam as fezes até o reto.",
      },
    ],
    growth: [
      {
        name: "Tubo primitivo",
        info: "O dobramento do embrião incorpora parte do saco vitelino e estabelece o intestino primitivo. O endoderma origina o epitélio.",
      },
      {
        name: "Alça média",
        info: "O intestino médio cresce em torno do eixo da artéria mesentérica superior. O espaço abdominal inicial é limitado.",
      },
      {
        name: "Herniação fisiológica",
        info: "Parte da alça projeta-se temporariamente no cordão umbilical e muda de orientação durante o crescimento.",
      },
      {
        name: "Retorno",
        info: "As alças voltam ao abdome e assumem relações mais definitivas. O esquema simplifica a rotação e não representa sua angulação exata.",
      },
    ],
    question: "Onde ocorre a contração que impulsiona o bolo?",
    right: "Atrás do bolo",
    wrong: "À frente do bolo",
    why: "Contrair atrás e relaxar adiante cria um gradiente favorável à propulsão.",
  },
  {
    key: "heart",
    title: "Cardiovascular",
    layer: "vascular",
    phys: "Ciclo cardíaco",
    emb: "Tubo e septação",
    chapter: "19-4-cardiac-physiology",
    origin: "https://embryology.ch/en/organogenesis/cardiovascular-system/",
    dial: "Volume ejetado",
    parts: [
      {
        name: "Átrio direito",
        pattern: "^right atrium",
        info: "Recebe o retorno venoso sistêmico.",
        lab: "heart",
      },
      {
        name: "Ventrículo direito",
        pattern: "^right ventricle",
        info: "Impulsiona o sangue ao tronco pulmonar.",
        lab: "heart",
      },
      {
        name: "Tronco pulmonar",
        pattern: "^pulmonary trunk",
        info: "Leva sangue do ventrículo direito às artérias pulmonares.",
      },
      {
        name: "Átrio esquerdo",
        pattern: "^left atrium",
        info: "Recebe o retorno venoso pulmonar.",
        lab: "heart",
      },
      {
        name: "Ventrículo esquerdo",
        pattern: "^left ventricle",
        info: "Desenvolve a pressão necessária para a ejeção sistêmica.",
        lab: "heart",
      },
      {
        name: "Aorta",
        pattern: "aorta",
        info: "Distribui o débito do ventrículo esquerdo à circulação sistêmica.",
      },
      {
        name: "Veia porta",
        pattern: "hepatic portal vein",
        info: "Conduz sangue dos órgãos digestivos ao fígado.",
      },
      {
        name: "Artérias renais",
        pattern: "^(left|right) renal artery|^(anterior|posterior) branch of renal artery",
        info: "Levam sangue aos rins e dão origem à rede de filtração.",
      },
      {
        name: "Artéria esplênica",
        pattern: "^splenic artery",
        info: "Irriga o baço e emite ramos para órgãos vizinhos.",
      },
    ],
    cycle: [
      {
        name: "Enchimento",
        info: "A pressão atrial supera a ventricular. As valvas atrioventriculares abrem e o volume ventricular cresce.",
      },
      {
        name: "Contração isovolumétrica",
        info: "As entradas fecham e as saídas continuam fechadas. A pressão aumenta com pouco movimento de sangue.",
      },
      {
        name: "Ejeção",
        info: "A pressão ventricular supera a arterial. As valvas de saída abrem e parte do volume sai.",
      },
      {
        name: "Relaxamento isovolumétrico",
        info: "As valvas de saída fecham. A pressão cai antes que o enchimento reinicie. Os dois lados atuam em paralelo.",
      },
    ],
    growth: [
      {
        name: "Tubos pares",
        info: "O dobramento lateral aproxima os tubos endocárdicos do mesoderma cardiogênico.",
      },
      {
        name: "Fusão e alça",
        info: "O tubo único alonga e curva, reorganizando futuras regiões atriais e ventriculares.",
      },
      {
        name: "Septação",
        info: "Septos e coxins endocárdicos participam da separação das câmaras. Há comunicação interatrial fetal.",
      },
      {
        name: "Transição ao nascer",
        info: "O aumento do retorno pulmonar favorece a aposição da lâmina do forame oval. O fechamento anatômico pode demorar.",
      },
    ],
    question: "Em que fase o volume cai?",
    right: "Ejeção",
    wrong: "Contração isovolumétrica",
    why: "A abertura das vias de saída permite que o volume ventricular diminua.",
  },
  {
    key: "lung",
    title: "Respiratório",
    layer: "organs",
    phys: "Ventilação pulmonar",
    emb: "Árvore respiratória",
    chapter: "22-3-the-process-of-breathing",
    origin: "https://www.ncbi.nlm.nih.gov/books/NBK544372/",
    dial: "Excursão do diafragma",
    parts: [
      {
        name: "Cavidade nasal",
        pattern: "mucosa of nasal cavity",
        info: "A mucosa participa do aquecimento e da umidificação do ar.",
      },
      {
        name: "Epiglote",
        pattern: "^epiglottis",
        info: "Ajuda a proteger a entrada da laringe durante a deglutição.",
      },
      {
        name: "Traqueia",
        pattern: "^trachea",
        info: "O suporte cartilaginoso mantém a via condutora aberta.",
      },
      {
        name: "Brônquios",
        pattern: "bronchus",
        info: "Distribuem o ar pelos lobos e segmentos pulmonares.",
      },
      {
        name: "Pulmão direito",
        pattern: "lobe of right lung",
        info: "Possui lobos superior, médio e inferior.",
        lab: "lung",
      },
      {
        name: "Pulmão esquerdo",
        pattern: "lobe of left lung",
        info: "A incisura cardíaca se relaciona com a posição do coração.",
        lab: "lung",
      },
    ],
    cycle: [
      {
        name: "Início da inspiração",
        info: "O diafragma contrai e desce. O aumento do volume torácico reduz a pressão alveolar em relação à atmosfera.",
      },
      {
        name: "Entrada de ar",
        info: "O ar percorre as vias condutoras. No fim da inspiração o gradiente de pressão tende a zero.",
      },
      {
        name: "Recuo elástico",
        info: "Na expiração tranquila, o diafragma relaxa e o recuo elástico favorece a saída de ar.",
      },
      {
        name: "Fim da expiração",
        info: "O fluxo cessa quando as pressões se equilibram. Os pulmões mantêm ar mesmo após uma expiração tranquila.",
      },
    ],
    growth: [
      {
        name: "Broto respiratório",
        info: "Uma evaginação da parede ventral do intestino anterior origina o epitélio da via respiratória inferior.",
      },
      {
        name: "Ramificação",
        info: "Os brotos brônquicos se subdividem em ramos lobares e segmentares.",
      },
      {
        name: "Sacos terminais",
        info: "A rede capilar se aproxima do epitélio. A diferenciação celular permite a produção de surfactante.",
      },
      {
        name: "Alveolização",
        info: "Septos subdividem espaços distais e ampliam a área de troca. O processo prossegue após o nascimento.",
      },
    ],
    question: "O que inicia a inspiração tranquila?",
    right: "Descida do diafragma",
    wrong: "Relaxamento do diafragma",
    why: "A contração aumenta o volume torácico e favorece a entrada de ar.",
  },
  {
    key: "kidney",
    title: "Urinário",
    layer: "organs",
    phys: "Filtração e reabsorção",
    emb: "Rim definitivo",
    chapter: "25-5-physiology-of-urine-formation",
    origin: "https://www.ncbi.nlm.nih.gov/books/NBK482385/",
    dial: "Fluxo de filtrado",
    parts: [
      {
        name: "Rim esquerdo",
        pattern: "^kidney.l",
        info: "O córtex abriga os corpúsculos renais e a medula concentra estruturas tubulares.",
        lab: "left",
      },
      {
        name: "Rim direito",
        pattern: "^kidney.r",
        info: "Fica geralmente um pouco mais baixo por sua relação com o fígado.",
        lab: "right",
      },
      {
        name: "Ureteres",
        pattern: "^ureter",
        info: "Ondas de contração conduzem urina à bexiga.",
      },
      {
        name: "Bexiga",
        pattern: "urinary bladder",
        info: "O detrusor relaxa para armazenamento e contrai durante o esvaziamento.",
      },
      {
        name: "Uretra",
        pattern: "^urethra",
        info: "Conduz a urina da bexiga ao exterior.",
      },
    ],
    cycle: [
      {
        name: "Filtração",
        info: "A pressão nos capilares favorece a passagem de água e pequenos solutos para a cápsula. As células ficam no sangue.",
      },
      {
        name: "Túbulo proximal",
        info: "Água e solutos retornam ao interstício e aos capilares. Filtrado ainda não é urina final.",
      },
      {
        name: "Alça e túbulo distal",
        info: "A permeabilidade à água e o transporte de sais variam entre segmentos e ajudam a manter o gradiente medular.",
      },
      {
        name: "Coleta",
        info: "A ação do hormônio antidiurético modifica a permeabilidade à água no coletor. O líquido restante segue para os cálices.",
      },
    ],
    growth: [
      {
        name: "Mesoderma intermediário",
        info: "O rim definitivo depende de interação entre mesênquima metanéfrico e broto ureteral.",
      },
      {
        name: "Ramificação do broto",
        info: "O broto ureteral forma a via coletora, da qual derivam ureter, pelve, cálices e ductos coletores.",
      },
      {
        name: "Indução",
        info: "As vesículas renais se remodelam ao redor dos capilares e dão origem a componentes dos néfrons.",
      },
      {
        name: "Posição abdominal",
        info: "O crescimento do embrião muda a posição relativa dos rins da pelve ao abdome. A maturação das unidades continua.",
      },
    ],
    question: "Qual estrutura deriva do broto ureteral?",
    right: "Ducto coletor",
    wrong: "Túbulo proximal",
    why: "O epitélio tubular do néfron deriva do mesênquima metanéfrico.",
  },
  {
    key: "nerve",
    title: "Nervoso",
    layer: "nervous",
    phys: "Condução saltatória",
    emb: "Neurulação",
    chapter: "12-4-the-action-potential",
    origin: "https://www.ncbi.nlm.nih.gov/books/NBK526024/",
    dial: "Ritmo dos impulsos",
    parts: [
      {
        name: "Córtex motor",
        pattern: "precentral gyrus",
        info: "O giro pré-central participa do controle voluntário dos movimentos.",
        lab: "brain",
      },
      {
        name: "Bulbo",
        pattern: "^medulla oblongata",
        info: "Abriga circuitos envolvidos no controle respiratório e cardiovascular.",
        lab: "brain",
      },
      {
        name: "Medula espinal",
        pattern: "spinal cord",
        info: "Integra reflexos e conduz informações entre corpo e encéfalo.",
      },
      {
        name: "Nervo mediano",
        pattern: "^median nerve",
        info: "Conduz fibras sensitivas e motoras para antebraço e mão.",
      },
      {
        name: "Nervo ciático",
        pattern: "^sciatic nerve",
        info: "Suas divisões levam fibras à perna e ao pé.",
      },
    ],
    cycle: [
      {
        name: "Estímulo",
        info: "A soma de potenciais locais pode levar a zona inicial do axônio ao limiar.",
      },
      {
        name: "Despolarização",
        info: "A abertura de canais de sódio dependentes de voltagem favorece entrada de sódio e mudança rápida do potencial.",
      },
      {
        name: "Condução",
        info: "Nos axônios mielinizados a corrente local alcança o próximo nó, onde o potencial é regenerado.",
      },
      {
        name: "Recuperação",
        info: "A inativação dos canais de sódio e a saída de potássio contribuem para repolarização e refratariedade.",
      },
    ],
    growth: [
      {
        name: "Placa neural",
        info: "O ectoderma dorsal se espessa sob influência de sinais de tecidos adjacentes.",
      },
      {
        name: "Sulco",
        info: "As bordas da placa elevam-se formando pregas ao redor do sulco neural.",
      },
      {
        name: "Fechamento",
        info: "As pregas se unem e separam o tubo do ectoderma superficial. Células da crista contribuem para o sistema periférico.",
      },
      {
        name: "Vesículas",
        info: "Na extremidade cranial surgem dilatações encefálicas. A parte caudal do tubo origina a medula espinal.",
      },
    ],
    question: "Onde o potencial de ação se regenera no axônio mielinizado?",
    right: "Nos nós entre bainhas",
    wrong: "No interior da mielina",
    why: "Os nós têm alta densidade de canais dependentes de voltagem.",
  },
  {
    key: "vision",
    title: "Sentidos e visão",
    layer: "nervous",
    phys: "Foco da luz",
    emb: "Olho e retina",
    chapter: "14-1-sensory-perception",
    origin: "https://www.ncbi.nlm.nih.gov/books/NBK526024/",
    dial: "Curvatura do cristalino",
    parts: [
      {
        name: "Córnea",
        pattern: "^cornea",
        info: "Contribui com grande parte da refração ao entrar no olho.",
      },
      {
        name: "Íris",
        pattern: "^iris",
        info: "Regula o tamanho da pupila e a quantidade de luz que entra.",
      },
      {
        name: "Cristalino",
        pattern: "^lens",
        info: "Muda de curvatura para o ajuste fino do foco.",
      },
      {
        name: "Retina",
        pattern: "^retina",
        info: "Fotorreceptores iniciam a conversão de luz em sinal elétrico.",
      },
      {
        name: "Nervo óptico",
        pattern: "^optic nerve",
        info: "Axônios de células ganglionares levam a informação até o quiasma.",
      },
      {
        name: "Quiasma óptico",
        pattern: "^optic chiasm",
        info: "As fibras provenientes das hemirretinas nasais cruzam a linha média.",
        lab: "brain",
      },
    ],
    cycle: [
      {
        name: "Entrada",
        info: "A córnea refrata os raios de luz. O desenho simplifica os índices de refração dos meios oculares.",
      },
      {
        name: "Pupila",
        info: "A abertura no centro da íris limita o feixe incidente.",
      },
      {
        name: "Acomodação",
        info: "Ao olhar para perto a contração do músculo ciliar reduz a tensão zonular e o cristalino torna-se mais convexo.",
      },
      {
        name: "Retina",
        info: "A posição do foco depende da curvatura e da distância do objeto. A retina converte luz em sinais neurais.",
      },
    ],
    growth: [
      {
        name: "Vesícula óptica",
        info: "Uma evaginação do prosencéfalo aproxima-se do ectoderma superficial.",
      },
      {
        name: "Placódio",
        info: "O ectoderma superficial se espessa e começa a se invaginar para formar o cristalino.",
      },
      {
        name: "Cálice óptico",
        info: "A vesícula se invagina e estabelece duas camadas de neuroectoderma.",
      },
      {
        name: "Diferenciação",
        info: "A camada interna origina retina neural e a externa epitélio pigmentado. O cristalino deriva do ectoderma superficial.",
      },
    ],
    question: "O que acontece ao focar um objeto próximo?",
    right: "Cristalino mais convexo",
    wrong: "Cristalino mais plano",
    why: "Maior curvatura aumenta o poder de convergência.",
  },
  {
    key: "endo",
    title: "Endócrino",
    layer: "organs",
    phys: "Insulina após a refeição",
    emb: "Desenvolvimento pancreático",
    chapter: "17-9-the-endocrine-pancreas",
    origin: "https://www.ncbi.nlm.nih.gov/books/NBK54135/",
    dial: "Carga de glicose",
    parts: [
      {
        name: "Hipófise",
        pattern: "hypophysis",
        info: "A porção anterior secreta hormônios tróficos. A posterior libera vasopressina e ocitocina de origem hipotalâmica.",
      },
      {
        name: "Tireoide",
        pattern: "^thyroid gland",
        info: "T3 e T4 influenciam metabolismo e desenvolvimento.",
      },
      {
        name: "Paratireoides",
        pattern: "parathyroid gland",
        info: "O paratormônio participa da regulação do cálcio.",
      },
      {
        name: "Suprarrenais",
        pattern: "suprarenal gland",
        info: "O córtex produz esteroides. A medula libera catecolaminas.",
      },
      {
        name: "Pineal",
        pattern: "pineal gland",
        info: "Produz melatonina sob controle dos ritmos de luz e escuridão.",
      },
      {
        name: "Pâncreas",
        pattern: "^pancreas$",
        info: "Ilhotas têm células beta que secretam insulina e células alfa que secretam glucagon.",
      },
    ],
    cycle: [
      {
        name: "Absorção",
        info: "Após uma refeição com carboidratos, parte da glicose absorvida chega à circulação portal.",
      },
      {
        name: "Detecção",
        info: "O metabolismo da glicose na célula beta aumenta a razão ATP sobre ADP e reduz a saída de potássio por canais sensíveis ao ATP.",
      },
      {
        name: "Secreção",
        info: "A despolarização leva à abertura de canais de cálcio. A entrada de cálcio favorece a liberação de insulina.",
      },
      {
        name: "Resposta",
        info: "A sinalização da insulina favorece a inserção de GLUT4 na membrana de músculo e tecido adiposo, aumentando captação.",
      },
    ],
    growth: [
      {
        name: "Dois brotos",
        info: "O endoderma da região duodenal origina brotos pancreáticos dorsal e ventral.",
      },
      {
        name: "Deslocamento",
        info: "Com a rotação do duodeno o broto ventral se aproxima da região dorsal.",
      },
      {
        name: "Fusão",
        info: "Os brotos e seus sistemas de ductos se integram. A organização final pode apresentar variações.",
      },
      {
        name: "Diferenciação",
        info: "Precursores epiteliais originam células exócrinas e endócrinas. As últimas se agrupam nas ilhotas.",
      },
    ],
    question: "Que sinal imediato favorece a exocitose de insulina?",
    right: "Entrada de cálcio",
    wrong: "Saída de glicose",
    why: "O cálcio citosólico favorece a fusão de vesículas com a membrana.",
  },
  {
    key: "lymph",
    title: "Linfático e imune",
    layer: "organs",
    phys: "Transporte da linfa",
    emb: "Vasos linfáticos",
    chapter: "21-1-anatomy-of-the-lymphatic-and-immune-systems",
    origin: "https://www.ncbi.nlm.nih.gov/books/NBK513247/",
    dial: "Compressão externa",
    parts: [
      {
        name: "Baço",
        pattern: "^spleen$",
        info: "O baço filtra sangue e participa da resposta a antígenos circulantes. A animação mostra um vaso linfático periférico.",
      },
      {
        name: "Timo",
        pattern: "lobe of thymus",
        info: "No timo amadurecem e são selecionados linfócitos T. Ele não é um linfonodo.",
      },
      {
        name: "Apêndice",
        pattern: "vermiform appendix",
        info: "O tecido linfoide da mucosa intestinal participa da vigilância imunológica.",
      },
    ],
    cycle: [
      {
        name: "Entrada",
        info: "Líquido intersticial entra nos capilares linfáticos iniciais através de junções sobrepostas.",
      },
      {
        name: "Coleta",
        info: "Vasos coletores com válvulas conduzem linfa. A contração muscular externa e a própria parede ajudam a impulsioná-la.",
      },
      {
        name: "Filtragem",
        info: "A linfa aferente passa por seios dos linfonodos, onde antígenos podem encontrar células imunes.",
      },
      {
        name: "Retorno",
        info: "A linfa sai pelos vasos eferentes e alcança a circulação venosa por ductos maiores.",
      },
    ],
    growth: [
      {
        name: "Especificação",
        info: "Na descrição clássica, populações de células endoteliais venosas assumem identidade linfática.",
      },
      {
        name: "Brotamento",
        info: "Grupos celulares deixam a parede venosa e formam redes e sacos linfáticos primários.",
      },
      {
        name: "Expansão",
        info: "Vasos se estendem e conectam territórios periféricos. Há contribuições adicionais conforme o tecido.",
      },
      {
        name: "Maturação",
        info: "A remodelação distingue capilares e coletores e estabelece válvulas em segmentos coletores.",
      },
    ],
    question: "Que estrutura filtra diretamente a linfa?",
    right: "Linfonodo",
    wrong: "Baço",
    why: "A polpa esplênica encontra antígenos no sangue. Linfonodos recebem linfa aferente.",
  },
  {
    key: "muscle",
    title: "Muscular",
    layer: "muscular",
    phys: "Encurtamento do sarcômero",
    emb: "Formação do músculo esquelético",
    chapter: "10-3-muscle-fiber-contraction-and-relaxation",
    origin: "https://pmc.ncbi.nlm.nih.gov/articles/PMC1571050/",
    dial: "Ativação contrátil",
    parts: [
      {
        name: "Bíceps braquial",
        pattern: "biceps brachii",
        info: "Participa da flexão do cotovelo e da supinação do antebraço.",
      },
      {
        name: "Deltoide",
        pattern: "deltoid muscle",
        info: "Suas fibras médias contribuem para a abdução do ombro.",
      },
      {
        name: "Peitoral maior",
        pattern: "pectoralis major",
        info: "Aduz e roda medialmente o braço.",
      },
      {
        name: "Flexores dos dedos",
        pattern: "flexor digitorum",
        info: "Os tendões transmitem a força ao longo dos dedos.",
      },
      {
        name: "Reto abdominal",
        pattern: "rectus abdominis muscle",
        info: "Participa da flexão do tronco e comprime o abdome.",
      },
      {
        name: "Reto femoral",
        pattern: "rectus femoris muscle",
        info: "Estende o joelho e contribui para a flexão do quadril.",
      },
      {
        name: "Gastrocnêmio",
        pattern: "gastrocnemius",
        info: "Contribui para a flexão plantar e cruza o joelho.",
      },
    ],
    cycle: [
      {
        name: "Excitação",
        info: "O impulso alcança a fibra muscular e se propaga pelos túbulos T. Há liberação de cálcio pelo retículo sarcoplasmático.",
      },
      {
        name: "Ligação",
        info: "O cálcio se liga à troponina e favorece o deslocamento da tropomiosina, expondo sítios na actina.",
      },
      {
        name: "Deslizamento",
        info: "As cabeças de miosina tracionam filamentos finos. Os discos Z se aproximam sem encurtar os próprios filamentos.",
      },
      {
        name: "Relaxamento",
        info: "ATP permite desfazer pontes e transportar cálcio de volta ao retículo. A fibra pode retornar ao comprimento inicial sob carga.",
      },
    ],
    growth: [
      {
        name: "Somito",
        info: "O mesoderma paraxial segmenta-se em somitos ao lado do tubo neural.",
      },
      {
        name: "Migração",
        info: "Precursores do dermomiótomo migram para o broto do membro.",
      },
      {
        name: "Fusão",
        info: "Mioblastos alinhados se fundem em miotubos multinucleados.",
      },
      {
        name: "Organização",
        info: "Miofibrilas passam a apresentar unidades contráteis alinhadas e recebem inervação.",
      },
    ],
    question: "Qual distância diminui durante o encurtamento?",
    right: "Entre discos Z",
    wrong: "Comprimento da actina",
    why: "O deslizamento aumenta a sobreposição sem reduzir o comprimento dos filamentos.",
  },
  {
    key: "bone",
    title: "Esquelético",
    layer: "skeletal",
    phys: "Remodelação óssea",
    emb: "Ossificação endocondral",
    chapter: "6-4-bone-formation-and-development",
    origin: "https://openstax.org/books/anatomy-and-physiology-2e/pages/6-4-bone-formation-and-development",
    dial: "Profundidade da reabsorção",
    parts: [
      {
        name: "Mandíbula",
        pattern: "^mandible",
        info: "Participa da mastigação. O exemplo de ossificação acompanha um osso longo.",
        lab: "skull",
      },
      {
        name: "Úmero",
        pattern: "^humerus",
        info: "Osso longo do braço, articula-se com escápula, rádio e ulna.",
      },
      {
        name: "Rádio",
        pattern: "^radius",
        info: "Na posição anatômica ocupa o lado do polegar.",
      },
      {
        name: "Esterno",
        pattern: "sternum",
        info: "O eixo anterior da caixa torácica inclui o manúbrio e o corpo do esterno.",
        lab: "chest",
      },
      {
        name: "Fêmur",
        pattern: "^femur",
        info: "Transmite carga da pelve ao joelho.",
      },
      {
        name: "Patela",
        pattern: "^patella",
        info: "Osso sesamoide que modifica a alavanca do quadríceps.",
      },
      {
        name: "Tíbia",
        pattern: "^tibia",
        info: "Principal osso de sustentação da perna.",
      },
      {
        name: "Calcâneo",
        pattern: "^calcaneus",
        info: "Forma a base do calcanhar.",
        lab: "foot",
      },
    ],
    cycle: [
      {
        name: "Ativação",
        info: "Sinais de osteócitos e células vizinhas participam da seleção de uma área para renovação.",
      },
      {
        name: "Reabsorção",
        info: "Osteoclastos acidificam a superfície e degradam matriz mineral e orgânica.",
      },
      {
        name: "Formação",
        info: "Após a reversão, osteoblastos depositam osteoide rico em colágeno.",
      },
      {
        name: "Mineralização",
        info: "O depósito mineral endurece a nova matriz. O balanço depende da relação entre formação e reabsorção.",
      },
    ],
    growth: [
      {
        name: "Molde",
        info: "Em muitos ossos longos células mesenquimais se condensam e formam um molde de cartilagem hialina.",
      },
      {
        name: "Hipertrofia",
        info: "Condrócitos centrais aumentam, a matriz calcifica e ocorre invasão vascular.",
      },
      {
        name: "Centro primário",
        info: "A substituição por tecido ósseo avança na diáfise com a chegada de precursores e vasos.",
      },
      {
        name: "Centros secundários",
        info: "Nas epífises aparecem outros centros. Placas cartilaginosas permitem crescimento longitudinal até seu fechamento.",
      },
    ],
    question: "Que célula deposita o osteoide?",
    right: "Osteoblasto",
    wrong: "Osteoclasto",
    why: "O osteoclasto reabsorve matriz e o osteoblasto produz matriz nova.",
  },
  {
    key: "skin",
    title: "Tegumentar",
    layer: "surface",
    phys: "Suor e termorregulação",
    emb: "Formação da epiderme",
    chapter: "5-3-functions-of-the-integumentary-system",
    origin: "https://www.ncbi.nlm.nih.gov/books/NBK441867/",
    dial: "Secreção de suor",
    parts: [
      {
        name: "Testa",
        pattern: "frontal region",
        info: "A evaporação do suor ajuda na perda de calor.",
      },
      {
        name: "Tórax",
        pattern: "pectoral region",
        info: "A pele participa da barreira e da regulação térmica.",
      },
      {
        name: "Dorso da mão",
        pattern: "dorsum of hand",
        info: "A epiderme é mais fina que na palma.",
      },
      {
        name: "Polpas digitais",
        pattern: "palmar surfaces",
        info: "Regiões palmares possuem muitas glândulas écrinas e pele espessa.",
      },
      {
        name: "Calcanhar",
        pattern: "heel region",
        info: "O estrato córneo espesso ajuda a suportar atrito e pressão.",
      },
      {
        name: "Planta dos dedos",
        pattern: "plantar surfaces",
        info: "O revestimento plantar suporta carga e não contém pelos.",
      },
    ],
    cycle: [
      {
        name: "Sinal térmico",
        info: "Circuitos hipotalâmicos integram informações de temperatura. Fibras simpáticas colinérgicas ativam glândulas écrinas.",
      },
      {
        name: "Secreção",
        info: "A porção enovelada na derme profunda produz o líquido precursor do suor.",
      },
      {
        name: "Ducto",
        info: "O ducto reabsorve parte dos sais antes de o líquido chegar ao poro.",
      },
      {
        name: "Evaporação",
        info: "A mudança para vapor retira calor da superfície. Em ambiente úmido a evaporação é menos eficiente.",
      },
    ],
    growth: [
      {
        name: "Ectoderma superficial",
        info: "O revestimento inicial origina a epiderme. A derme subjacente tem outras origens conforme a região.",
      },
      {
        name: "Estratificação",
        info: "Proliferação basal e diferenciação formam camadas com funções distintas.",
      },
      {
        name: "Anexos",
        info: "Prolongamentos epiteliais crescem para a derme e originam glândulas em interação com o mesênquima.",
      },
      {
        name: "Barreira",
        info: "A diferenciação de queratinócitos e organização de lipídios favorecem uma barreira à perda de água.",
      },
    ],
    question: "O que retira calor diretamente da pele?",
    right: "Evaporação do suor",
    wrong: "Produção do suor no interior da glândula",
    why: "A mudança de fase consome energia térmica.",
  },
  {
    key: "repro",
    title: "Reprodutor",
    layer: "organs",
    phys: "Transporte espermático",
    emb: "Diferenciação dos ductos",
    chapter: "27-1-anatomy-and-physiology-of-the-male-reproductive-system",
    origin:
      "https://openstax.org/books/anatomy-and-physiology-2e/pages/27-3-development-of-the-male-and-female-reproductive-systems",
    dial: "Propulsão ductal",
    parts: [
      {
        name: "Testículo",
        pattern: "^testis",
        info: "Os túbulos seminíferos são o local de formação dos espermatozoides.",
      },
      {
        name: "Epidídimo",
        pattern: "^epididymis",
        info: "Participa da maturação e do armazenamento de espermatozoides.",
      },
      {
        name: "Ducto deferente",
        pattern: "^ductus deferens",
        info: "A parede muscular conduz os espermatozoides na emissão.",
      },
      {
        name: "Glândulas seminais",
        pattern: "^seminal gland",
        info: "Contribuem com líquido rico em frutose.",
      },
      {
        name: "Próstata",
        pattern: "^prostate",
        info: "Acrescenta secreções ao sêmen e envolve parte da uretra.",
      },
      {
        name: "Ducto ejaculatório",
        pattern: "^ejaculatory duct",
        info: "Desemboca na uretra prostática.",
      },
    ],
    cycle: [
      {
        name: "Origem",
        info: "Células germinativas desenvolvem-se nos túbulos seminíferos com suporte das células de Sertoli.",
      },
      {
        name: "Maturação",
        info: "O trajeto pelo epidídimo modifica a capacidade funcional dos espermatozoides.",
      },
      {
        name: "Emissão",
        info: "A contração do ducto deferente favorece o transporte em direção ao ducto ejaculatório.",
      },
      {
        name: "Convergência",
        info: "Secreções das glândulas acessórias se somam ao conteúdo que chega à uretra. O tempo está comprimido.",
      },
    ],
    growth: [
      {
        name: "Estágio indiferenciado",
        info: "Os pares de ductos mesonéfricos e paramesonéfricos coexistem inicialmente. O desenho acompanha seus destinos típicos.",
      },
      {
        name: "Diferenciação gonadal",
        info: "Na via testicular, células de Sertoli secretam hormônio anti-mülleriano e células de Leydig produzem testosterona.",
      },
      {
        name: "Destinos masculinos",
        info: "A testosterona sustenta derivados mesonéfricos como epidídimo e ducto deferente. O hormônio anti-mülleriano promove regressão dos paramesonéfricos.",
      },
      {
        name: "Via alternativa",
        info: "Na ausência de ação anti-mülleriana, os ductos paramesonéfricos persistem e formam tubas, útero e parte superior da vagina. Esta é uma via alternativa, não continuação da masculina.",
      },
    ],
    question: "Qual ducto embrionário origina o deferente?",
    right: "Mesonéfrico",
    wrong: "Paramesonéfrico",
    why: "Na diferenciação masculina típica a testosterona sustenta derivados mesonéfricos.",
  },
];
export function programParts(program: BodyProgram, catalog: Part[]) {
  const available = catalog.filter((p) => p.layer === program.layer);
  return program.parts.map((step) => {
    const pattern = new RegExp(step.pattern, "i");
    return available.filter((p) => pattern.test(p.raw));
  });
}

export const extensions: BodyProgram[] = [
  {
    key: "liver",
    title: "Fígado e vias biliares",
    layer: "organs",
    phys: "O caminho da bile",
    emb: "Desenvolvimento hepático",
    chapter: "23-6-accessory-organs-in-digestion-the-liver-pancreas-and-gallbladder",
    origin: "https://www.ncbi.nlm.nih.gov/books/NBK27068/",
    dial: "Fluxo de bile",
    parts: [
      {
        name: "Fígado",
        pattern: "^liver$",
        info: "Produz bile e processa nutrientes vindos da circulação portal.",
        lab: "liver",
      },
      {
        name: "Pâncreas",
        pattern: "^pancreas$",
        info: "A porção exócrina fornece enzimas e bicarbonato ao duodeno.",
      },
      {
        name: "Ducto biliar",
        pattern: "^bile duct",
        info: "A bile chega ao duodeno pelo sistema de ductos biliares.",
      },
      { name: "Vesícula biliar", pattern: "gallbladder", info: "Armazena e concentra a bile entre refeições." },
      {
        name: "Duodeno",
        pattern: "^duodenum",
        info: "Recebe bile e secreção pancreática que participam da digestão.",
      },
    ],
    cycle: [
      {
        name: "Produção",
        info: "Hepatócitos secretam bile nos canalículos entre células vizinhas. Sais biliares favorecem a digestão e a absorção de lipídios.",
      },
      {
        name: "Drenagem",
        info: "Os canalículos drenam para ductos progressivamente maiores. O fluxo biliar tem direção oposta ao sangue no lóbulo clássico.",
      },
      {
        name: "Armazenamento",
        info: "Entre refeições a vesícula concentra a bile ao absorver água e eletrólitos.",
      },
      {
        name: "Liberação",
        info: "A chegada de gorduras ao duodeno favorece a liberação de colecistocinina, a contração da vesícula e a passagem de bile ao intestino.",
      },
    ],
    growth: [
      {
        name: "Divertículo hepático",
        info: "O epitélio do intestino anterior dá origem ao broto que cresce para o septo transverso.",
      },
      {
        name: "Cordões hepáticos",
        info: "Os precursores epiteliais proliferam entre canais vasculares em remodelação.",
      },
      {
        name: "Circulação fetal",
        info: "O sangue da placenta chega pela veia umbilical. Uma parte atravessa o ducto venoso em direção à cava inferior.",
      },
      {
        name: "Após o nascimento",
        info: "O fluxo umbilical cessa. A veia umbilical esquerda origina o ligamento redondo e o ducto venoso origina o ligamento venoso.",
      },
    ],
    question: "Onde a bile é produzida?",
    right: "Nos hepatócitos",
    wrong: "Na vesícula biliar",
    why: "A vesícula armazena e concentra a bile produzida pelo fígado.",
  },
  {
    key: "ovary",
    title: "Reprodutor feminino",
    layer: "organs",
    phys: "Ciclo ovariano",
    emb: "Tubas e útero",
    chapter: "27-2-anatomy-and-physiology-of-the-female-reproductive-system",
    origin: "https://www.ncbi.nlm.nih.gov/books/NBK470297/",
    dial: "Crescimento folicular",
    parts: [],
    cycle: [
      {
        name: "Fase folicular",
        info: "O FSH participa do recrutamento de folículos. As células foliculares contribuem para o aumento do estradiol.",
      },
      {
        name: "Folículo dominante",
        info: "Um folículo geralmente se torna dominante. Estradiol elevado por tempo suficiente favorece o pico de LH.",
      },
      {
        name: "Ovulação",
        info: "O pico de LH desencadeia eventos que levam à ruptura do folículo. As fímbrias auxiliam a captação do ovócito pela tuba.",
      },
      {
        name: "Fase lútea",
        info: "O corpo lúteo secreta progesterona. Na ausência de gestação, sua regressão leva à queda hormonal que antecede a menstruação.",
      },
    ],
    growth: [
      {
        name: "Ductos pares",
        info: "Os ductos paramesonéfricos se desenvolvem em ambos os lados. O esquema acompanha a via de sua persistência.",
      },
      {
        name: "Aproximação",
        info: "As porções caudais aproximam-se da linha média. As porções craniais permanecem separadas.",
      },
      {
        name: "Fusão",
        info: "A união caudal estabelece o primórdio uterovaginal. As partes craniais dão origem às tubas uterinas.",
      },
      {
        name: "Cavidade uterina",
        info: "A remodelação do septo central permite a formação da cavidade uterina. Os ovários têm origem distinta, nas cristas gonadais.",
      },
    ],
    question: "Qual estrutura se forma no ovário após a ovulação?",
    right: "Corpo lúteo",
    wrong: "Endométrio",
    why: "O folículo rompido se reorganiza e produz progesterona, que atua sobre o endométrio.",
  },
];
