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
    phys: "O caminho do alimento",
    emb: "Como o intestino se forma",
    chapter: "23-2-digestive-system-processes-and-regulation",
    origin: "https://pubmed.ncbi.nlm.nih.gov/14745932/",
    dial: "Força da onda",
    parts: [
      {
        name: "Língua",
        pattern: "tongue",
        info: "Junta o alimento mastigado numa bola, o bolo alimentar, e o empurra para a garganta.",
      },
      {
        name: "Parótida",
        pattern: "parotid gland",
        info: "Glândula de saliva perto da orelha. A saliva molha o alimento e começa a quebrar o amido.",
      },
      {
        name: "Faringe",
        pattern: "^(naso|oro|laryngo)pharynx",
        info: "É a garganta. Por ela passam o alimento e o ar. Quando você engole, os músculos fecham o caminho do ar.",
      },
      {
        name: "Esôfago",
        pattern: "oesophagus",
        info: "Tubo de músculo com uns 25 cm. Leva o alimento da garganta ao estômago, em ondas.",
      },
      {
        name: "Estômago",
        pattern: "^stomach$",
        info: "Mistura o alimento com ácido e enzimas. A pasta que se forma, o quimo, sai aos poucos para o intestino.",
      },
      {
        name: "Duodeno",
        pattern: "^duodenum",
        info: "É o começo do intestino delgado. Aqui chegam a bile e o suco do pâncreas.",
      },
      {
        name: "Jejuno",
        pattern: "^jejunum",
        info: "É a parte do meio do intestino delgado. As dobrinhas da parede aumentam a área que absorve os nutrientes.",
      },
      {
        name: "Cólon",
        pattern: "^\\w+ colon$",
        info: "É a maior parte do intestino grosso. Absorve água, e o que sobra vira fezes.",
      },
      {
        name: "Apêndice",
        pattern: "vermiform appendix",
        info: "Tubinho preso ao ceco, o começo do intestino grosso. A parede tem tecido de defesa.",
      },
      {
        name: "Fígado",
        pattern: "^liver$",
        info: "Faz a bile e processa os nutrientes que chegam do intestino pela veia porta.",
        lab: "liver",
      },
      {
        name: "Vesícula biliar",
        pattern: "gallbladder",
        info: "Guarda a bile entre as refeições e a deixa mais concentrada.",
      },
      {
        name: "Ducto biliar",
        pattern: "^bile duct",
        info: "É o canal que leva a bile até o duodeno.",
      },
      {
        name: "Pâncreas",
        pattern: "^pancreas$",
        info: "Manda para o duodeno enzimas que digerem e bicarbonato, que corta o ácido vindo do estômago.",
      },
    ],
    cycle: [
      {
        name: "Esôfago",
        info: "O músculo aperta atrás do alimento e relaxa na frente dele. Essa onda se chama peristaltismo e leva tudo até o estômago.",
      },
      {
        name: "Estômago",
        info: "O estômago amassa o alimento e o mistura com o suco gástrico. Forma-se uma pasta, o quimo, que sai aos poucos pelo piloro, a porta de saída.",
      },
      {
        name: "Intestino delgado",
        info: "A parede aperta em vários pontos e mistura o quimo com a bile e o suco do pâncreas: é a segmentação. Aqui acontece quase toda a digestão química e a absorção.",
      },
      {
        name: "Intestino grosso",
        info: "O cólon absorve a água que restou, e o que sobra vira fezes. Ondas mais fortes, os movimentos de massa, levam as fezes até o reto.",
      },
    ],
    growth: [
      {
        name: "Tubo primitivo",
        info: "O embrião começa plano, como uma folha. Ao se dobrar, forma um tubo por dentro: é o intestino primitivo, forrado pelo endoderma.",
      },
      {
        name: "A alça cresce",
        info: "A parte do meio cresce mais depressa que a barriga e se dobra numa alça, em volta da artéria que a alimenta.",
      },
      {
        name: "No cordão umbilical",
        info: "Por algum tempo não cabe tudo na barriga. Parte da alça cresce dentro do cordão umbilical. Isso é normal: é a hérnia fisiológica.",
      },
      {
        name: "De volta à barriga",
        info: "Depois as alças voltam para a barriga e ficam perto da posição final. O desenho é simplificado e não mostra os giros exatos.",
      },
    ],
    question: "Onde o músculo aperta para empurrar o alimento?",
    right: "Atrás do alimento",
    wrong: "Na frente do alimento",
    why: "Apertar atrás e relaxar na frente faz o alimento andar para a frente.",
  },
  {
    key: "heart",
    title: "Cardiovascular",
    layer: "vascular",
    phys: "Uma batida do coração",
    emb: "Como o coração se forma",
    chapter: "19-4-cardiac-physiology",
    origin: "https://embryology.ch/en/organogenesis/cardiovascular-system/",
    dial: "Sangue por batida",
    parts: [
      {
        name: "Átrio direito",
        pattern: "^right atrium",
        info: "Recebe o sangue que volta do corpo, com pouco oxigênio.",
        lab: "heart",
      },
      {
        name: "Ventrículo direito",
        pattern: "^right ventricle",
        info: "Bombeia para os pulmões o sangue com pouco oxigênio.",
        lab: "heart",
      },
      {
        name: "Tronco pulmonar",
        pattern: "^pulmonary trunk",
        info: "Artéria grande que sai do ventrículo direito e se divide em duas, uma para cada pulmão.",
      },
      {
        name: "Átrio esquerdo",
        pattern: "^left atrium",
        info: "Recebe o sangue que volta dos pulmões, com muito oxigênio.",
        lab: "heart",
      },
      {
        name: "Ventrículo esquerdo",
        pattern: "^left ventricle",
        info: "Bombeia o sangue para o corpo todo. Faz mais força, por isso tem a parede bem mais grossa.",
        lab: "heart",
      },
      {
        name: "Aorta",
        pattern: "aorta",
        info: "É a maior artéria do corpo. Leva o sangue do ventrículo esquerdo para todos os órgãos.",
      },
      {
        name: "Veia porta",
        pattern: "hepatic portal vein",
        info: "Leva ao fígado o sangue que vem do estômago, do intestino e do baço, com os nutrientes.",
      },
      {
        name: "Artérias renais",
        pattern: "^(left|right) renal artery|^(anterior|posterior) branch of renal artery",
        info: "Saem da aorta e levam sangue aos rins, onde ele é filtrado.",
      },
      {
        name: "Artéria esplênica",
        pattern: "^splenic artery",
        info: "Leva sangue ao baço.",
      },
    ],
    cycle: [
      {
        name: "Enchimento",
        info: "O coração relaxa. As valvas entre os átrios e os ventrículos abrem e o sangue desce. No fim, os átrios apertam e completam o enchimento.",
      },
      {
        name: "Contração isovolumétrica",
        info: "Os ventrículos começam a apertar e as valvas de entrada fecham. As de saída ainda não abriram. A pressão sobe, mas o volume não muda: é isso que quer dizer isovolumétrica.",
      },
      {
        name: "Ejeção",
        info: "A pressão nos ventrículos passa a das artérias. As valvas de saída abrem e o sangue vai para a aorta e para o tronco pulmonar.",
      },
      {
        name: "Relaxamento isovolumétrico",
        info: "Os ventrículos relaxam e as valvas de saída fecham. Por um instante está tudo fechado e a pressão cai. Depois começa outro enchimento.",
      },
    ],
    growth: [
      {
        name: "Dois tubos",
        info: "O coração começa como dois tubos, um de cada lado do embrião. Quando o embrião se dobra, eles se aproximam.",
      },
      {
        name: "Um tubo que se dobra",
        info: "Os dois se juntam num tubo só, que começa a bater por volta do 22º dia. Ele cresce e se curva, e as futuras câmaras tomam seu lugar.",
      },
      {
        name: "Quatro câmaras",
        info: "Paredes, os septos, crescem por dentro e separam os dois lados. Até o nascimento fica uma passagem entre os átrios: o forame oval.",
      },
      {
        name: "Ao nascer",
        info: "O bebê respira, mais sangue volta dos pulmões e a pressão do lado esquerdo sobe. Isso encosta uma aba de tecido no forame oval e fecha a passagem. Ela costuma colar no primeiro ano.",
      },
    ],
    question: "Em que fase o sangue sai dos ventrículos?",
    right: "Ejeção",
    wrong: "Contração isovolumétrica",
    why: "Só na ejeção as valvas de saída estão abertas.",
  },
  {
    key: "lung",
    title: "Respiratório",
    layer: "organs",
    phys: "O ar entra e sai",
    emb: "Como os pulmões se formam",
    chapter: "22-3-the-process-of-breathing",
    origin: "https://www.ncbi.nlm.nih.gov/books/NBK544372/",
    dial: "Descida do diafragma",
    parts: [
      {
        name: "Cavidade nasal",
        pattern: "mucosa of nasal cavity",
        info: "Limpa, aquece e umedece o ar que entra.",
      },
      {
        name: "Faringe",
        pattern: "^(naso|oro|laryngo)pharynx",
        info: "É a garganta. Liga o nariz e a boca à laringe. O alimento também passa por ela.",
      },
      {
        name: "Epiglote",
        pattern: "^epiglottis",
        info: "Tampa de cartilagem que cobre a entrada da laringe quando você engole.",
      },
      {
        name: "Traqueia",
        pattern: "^trachea",
        info: "Tubo por onde passa o ar. Anéis de cartilagem em forma de C o mantêm aberto.",
      },
      {
        name: "Brônquios",
        pattern: "bronchus",
        info: "São os ramos da traqueia. Levam o ar a cada pulmão, a cada lobo e a cada segmento.",
      },
      {
        name: "Pulmão direito",
        pattern: "lobe of right lung",
        info: "Tem três lobos: superior, médio e inferior.",
        lab: "lung",
      },
      {
        name: "Pulmão esquerdo",
        pattern: "lobe of left lung",
        info: "Tem dois lobos e um recorte, a incisura cardíaca, onde fica o coração.",
        lab: "lung",
      },
    ],
    cycle: [
      {
        name: "Começa a inspiração",
        info: "O diafragma contrai e desce, e o peito aumenta. Com mais espaço, a pressão dentro dos pulmões fica menor que a do ar lá fora.",
      },
      {
        name: "O ar entra",
        info: "O ar vai de onde a pressão é maior para onde é menor. Ele entra até as duas pressões ficarem iguais.",
      },
      {
        name: "Começa a expiração",
        info: "Na respiração calma, soltar o ar não gasta força. O diafragma relaxa e os pulmões, que são elásticos, encolhem e empurram o ar para fora.",
      },
      {
        name: "Fim da expiração",
        info: "O ar para de sair quando as pressões se igualam. Os pulmões nunca ficam vazios: sempre sobra ar neles.",
      },
    ],
    growth: [
      {
        name: "Um broto",
        info: "Os pulmões nascem de um broto do intestino anterior, a parte de cima do tubo digestivo do embrião.",
      },
      {
        name: "Os galhos",
        info: "O broto se divide muitas vezes, como os galhos de uma árvore. Assim surgem os brônquios de cada lobo e de cada segmento.",
      },
      {
        name: "Saquinhos na ponta",
        info: "Na ponta dos ramos surgem saquinhos com vasos de sangue bem perto. Algumas células começam a fazer surfactante, que ajuda os alvéolos a ficarem abertos.",
      },
      {
        name: "Mais alvéolos",
        info: "Os saquinhos se dividem em alvéolos, e a área de troca aumenta. Isso continua depois do nascimento, até por volta dos 8 anos.",
      },
    ],
    question: "O que começa a inspiração calma?",
    right: "O diafragma desce",
    wrong: "O diafragma relaxa",
    why: "Quando ele desce, o peito aumenta, a pressão dentro dele cai e o ar entra.",
  },
  {
    key: "kidney",
    title: "Urinário",
    layer: "organs",
    phys: "Do sangue à urina",
    emb: "Como o rim se forma",
    chapter: "25-5-physiology-of-urine-formation",
    origin: "https://www.ncbi.nlm.nih.gov/books/NBK482385/",
    dial: "Filtração",
    parts: [
      {
        name: "Rim esquerdo",
        pattern: "^kidney.l",
        info: "Por fora fica o córtex, onde o sangue é filtrado. Por dentro fica a medula do rim, onde a urina é concentrada.",
        lab: "left",
      },
      {
        name: "Rim direito",
        pattern: "^kidney.r",
        info: "Faz o mesmo trabalho do esquerdo. Fica um pouco mais baixo por causa do fígado, que está em cima.",
        lab: "right",
      },
      {
        name: "Ureteres",
        pattern: "^ureter",
        info: "São os canais que levam a urina de cada rim à bexiga. Ondas de músculo empurram a urina.",
      },
      {
        name: "Bexiga",
        pattern: "urinary bladder",
        info: "Guarda a urina. O músculo da parede, o detrusor, relaxa enquanto ela enche e aperta para esvaziar.",
      },
      {
        name: "Uretra",
        pattern: "^urethra",
        info: "É o canal que leva a urina da bexiga para fora do corpo.",
      },
    ],
    cycle: [
      {
        name: "Filtração",
        info: "O sangue passa por um novelo de vasinhos, o glomérulo. A pressão empurra água e moléculas pequenas para a cápsula em volta. As células do sangue e as proteínas grandes ficam.",
      },
      {
        name: "Túbulo proximal",
        info: "O corpo pega de volta a maior parte da água e dos sais e quase toda a glicose. O líquido do túbulo ainda não é a urina pronta.",
      },
      {
        name: "Alça e túbulo distal",
        info: "Na alça, o trecho que desce deixa sair água e o que sobe só deixa sair sal. Isso deixa a medula do rim salgada, e ele usa esse sal para guardar água.",
      },
      {
        name: "Coleta",
        info: "O hormônio antidiurético (ADH) decide quanta água ainda volta ao sangue. O que sobra é a urina, que segue para os cálices.",
      },
    ],
    growth: [
      {
        name: "Dois tecidos",
        info: "O rim nasce do encontro de dois tecidos do embrião: o broto ureteral e o mesênquima metanéfrico. Um avisa o outro do que formar.",
      },
      {
        name: "Os canais",
        info: "O broto ureteral se divide e forma o caminho da urina: ductos coletores, cálices, pelve e ureter.",
      },
      {
        name: "Os filtros",
        info: "O outro tecido forma os néfrons, as unidades que filtram o sangue, junto de vasinhos novos.",
      },
      {
        name: "Subida para o abdome",
        info: "Os rins começam na pelve. Conforme o embrião cresce, eles ficam mais altos, no abdome.",
      },
    ],
    question: "O que nasce do broto ureteral?",
    right: "Os ductos coletores",
    wrong: "Os túbulos proximais",
    why: "O broto ureteral forma os canais de saída. O túbulo proximal faz parte do néfron, que vem do outro tecido.",
  },
  {
    key: "nerve",
    title: "Nervoso",
    layer: "nervous",
    phys: "Como o impulso viaja",
    emb: "Como o cérebro e a medula espinal se formam",
    chapter: "12-4-the-action-potential",
    origin: "https://www.ncbi.nlm.nih.gov/books/NBK526024/",
    dial: "Ritmo dos impulsos",
    parts: [
      {
        name: "Córtex motor",
        pattern: "precentral gyrus",
        info: "Parte do cérebro que comanda os movimentos que você decide fazer.",
        lab: "brain",
      },
      {
        name: "Bulbo",
        pattern: "^medulla oblongata",
        info: "É a parte de baixo do tronco encefálico. Ajuda a controlar a respiração e o coração.",
        lab: "brain",
      },
      {
        name: "Medula espinal",
        pattern: "spinal cord",
        info: "Liga o encéfalo ao corpo. Também resolve sozinha os reflexos, que são respostas rápidas.",
      },
      {
        name: "Nervo mediano",
        pattern: "^median nerve",
        info: "Leva comandos aos músculos e traz sensações do antebraço e da mão.",
      },
      {
        name: "Nervo ciático",
        pattern: "^sciatic nerve",
        info: "Passa pelo quadril e desce atrás da coxa. Seus ramos chegam à perna e ao pé.",
      },
    ],
    cycle: [
      {
        name: "Estímulo",
        info: "Os sinais que chegam ao neurônio se somam. Se passarem de um limite, o limiar, o impulso dispara.",
      },
      {
        name: "Despolarização",
        info: "Canais de sódio se abrem e o sódio entra depressa. O lado de dentro da membrana, que era negativo, fica positivo.",
      },
      {
        name: "Condução",
        info: "Nos axônios com mielina, o sinal corre por dentro e é renovado em cada nó, o espaço entre uma bainha e outra. É a condução saltatória, bem mais rápida.",
      },
      {
        name: "Recuperação",
        info: "Os canais de sódio se fecham e o potássio sai. A membrana volta ao repouso e, depois de um instante, pode disparar de novo.",
      },
    ],
    growth: [
      {
        name: "Placa neural",
        info: "Nas costas do embrião, as células da camada de fora engrossam e formam a placa neural.",
      },
      {
        name: "Sulco neural",
        info: "O meio da placa afunda e as bordas sobem, como uma calha.",
      },
      {
        name: "Tubo neural",
        info: "As bordas se encontram e fecham um tubo, que vira o encéfalo e a medula espinal. Células da beirada, a crista neural, vão formar parte dos nervos do corpo.",
      },
      {
        name: "Vesículas",
        info: "A ponta da cabeça incha em bolsas, as vesículas, que viram as partes do encéfalo. O resto do tubo vira a medula espinal.",
      },
    ],
    question: "Onde o impulso é renovado no axônio com mielina?",
    right: "Nos nós, entre as bainhas",
    wrong: "Embaixo da mielina",
    why: "É nos nós que ficam os canais de sódio que refazem o sinal.",
  },
  {
    key: "vision",
    title: "Sentidos e visão",
    layer: "nervous",
    phys: "Como o olho foca",
    emb: "Como o olho se forma",
    chapter: "14-1-sensory-perception",
    origin: "https://www.ncbi.nlm.nih.gov/books/NBK526024/",
    dial: "Curva do cristalino",
    parts: [
      {
        name: "Córnea",
        pattern: "^cornea",
        info: "Janela transparente na frente do olho. Junto com o cristalino, foca a luz na retina.",
      },
      {
        name: "Íris",
        pattern: "^iris",
        info: "É a parte colorida do olho. Abre e fecha a pupila e controla quanta luz entra.",
      },
      {
        name: "Esclera",
        pattern: "^sclera",
        info: "É o branco do olho: uma capa resistente que protege o globo e mantém a forma dele.",
      },
      {
        name: "Cristalino",
        pattern: "^lens[.]",
        info: "É a lente do olho. Muda de forma para focar de perto e de longe.",
      },
      {
        name: "Retina",
        pattern: "^retina",
        info: "Camada do fundo do olho. Suas células transformam a luz em sinal elétrico.",
      },
      {
        name: "Nervo óptico",
        pattern: "^optic nerve",
        info: "Leva os sinais da retina para o cérebro.",
      },
      {
        name: "Quiasma óptico",
        pattern: "^optic chiasm",
        info: "É onde os dois nervos ópticos se encontram. As fibras da metade interna de cada retina cruzam para o outro lado.",
        lab: "brain",
      },
    ],
    cycle: [
      {
        name: "Córnea",
        info: "A luz entra pela córnea, que já desvia os raios. O desenho mostra a ideia, sem medidas exatas.",
      },
      {
        name: "Pupila",
        info: "A pupila é a abertura no meio da íris. No claro ela fica menor; no escuro, maior.",
      },
      {
        name: "Acomodação",
        info: "Para ver de perto, o músculo ciliar aperta. Os fios que seguram o cristalino afrouxam e ele fica mais redondo.",
      },
      {
        name: "Retina",
        info: "A imagem fica nítida quando a luz se junta bem em cima da retina. Ali ela vira sinal para o cérebro.",
      },
    ],
    growth: [
      {
        name: "Vesícula óptica",
        info: "Uma bolsa sai do cérebro em formação e cresce até encostar na camada de fora do embrião.",
      },
      {
        name: "Nasce o cristalino",
        info: "No ponto de encontro, a camada de fora engrossa e afunda. Esse pedaço vira o cristalino.",
      },
      {
        name: "Cálice óptico",
        info: "A bolsa se dobra para dentro, como uma taça de parede dupla.",
      },
      {
        name: "As duas camadas",
        info: "A camada de dentro da taça vira a parte da retina que percebe a luz. A de fora vira o epitélio pigmentado, uma camada escura atrás dela.",
      },
    ],
    question: "O que o cristalino faz para ver de perto?",
    right: "Fica mais redondo",
    wrong: "Fica mais achatado",
    why: "Mais curvo, ele desvia mais a luz e traz o foco para a retina.",
  },
  {
    key: "endo",
    title: "Endócrino",
    layer: "organs",
    phys: "A insulina depois da refeição",
    emb: "Como o pâncreas se forma",
    chapter: "17-9-the-endocrine-pancreas",
    origin: "https://www.ncbi.nlm.nih.gov/books/NBK54135/",
    dial: "Açúcar no sangue",
    parts: [
      {
        name: "Hipófise",
        pattern: "hypophysis",
        info: "Glândula do tamanho de um feijão, embaixo do cérebro. Seus hormônios comandam outras glândulas.",
      },
      {
        name: "Tireoide",
        pattern: "^thyroid gland",
        info: "Fica no pescoço. Seus hormônios, T3 e T4, controlam quanta energia o corpo gasta.",
      },
      {
        name: "Paratireoides",
        pattern: "parathyroid gland",
        info: "Glândulas bem pequenas atrás da tireoide, em geral quatro. Controlam o cálcio do sangue.",
      },
      {
        name: "Suprarrenais",
        pattern: "suprarenal gland",
        info: "Ficam em cima dos rins. A parte de fora, o córtex, faz cortisol. A de dentro, a medula da suprarrenal, solta adrenalina.",
      },
      {
        name: "Pineal",
        pattern: "pineal gland",
        info: "Glândula pequena no meio do cérebro. Faz melatonina, que aumenta no escuro.",
      },
      {
        name: "Pâncreas",
        pattern: "^pancreas$",
        info: "Grupos de células, as ilhotas, soltam hormônios no sangue: a insulina baixa o açúcar e o glucagon sobe.",
      },
    ],
    cycle: [
      {
        name: "O açúcar sobe",
        info: "Depois de comer, a glicose, um açúcar, passa do intestino para o sangue.",
      },
      {
        name: "O pâncreas percebe",
        info: "As células beta das ilhotas usam a glicose para fazer energia (ATP). Com mais ATP, canais de potássio da célula se fecham.",
      },
      {
        name: "A insulina sai",
        info: "Com esses canais fechados, a carga da célula muda e o cálcio entra. É o cálcio que faz a insulina sair para o sangue.",
      },
      {
        name: "O açúcar entra nas células",
        info: "A insulina faz as células de músculo e de gordura colocarem mais portas de glicose (GLUT4) na membrana. O açúcar do sangue baixa.",
      },
    ],
    growth: [
      {
        name: "Dois brotos",
        info: "O pâncreas nasce de dois brotos do duodeno: o dorsal, atrás, e o ventral, na frente.",
      },
      {
        name: "O giro",
        info: "O duodeno gira e leva o broto ventral para perto do dorsal.",
      },
      {
        name: "A união",
        info: "Os dois se juntam e seus canais se ligam. O resultado varia um pouco de pessoa para pessoa.",
      },
      {
        name: "Dois tipos de célula",
        info: "Algumas células passam a fazer suco digestivo. Outras se agrupam nas ilhotas e fazem hormônios.",
      },
    ],
    question: "O que faz a célula beta soltar a insulina?",
    right: "A entrada de cálcio",
    wrong: "A saída de glicose",
    why: "O cálcio faz as bolsinhas cheias de insulina se abrirem para fora da célula.",
  },
  {
    key: "lymph",
    title: "Linfático e imune",
    layer: "organs",
    phys: "O caminho da linfa",
    emb: "Como os vasos linfáticos se formam",
    chapter: "21-1-anatomy-of-the-lymphatic-and-immune-systems",
    origin: "https://www.ncbi.nlm.nih.gov/books/NBK513247/",
    dial: "Aperto dos músculos",
    parts: [
      {
        name: "Baço",
        pattern: "^spleen$",
        info: "Filtra o sangue: retira hemácias velhas e reage contra germes. A animação mostra outra coisa, um vaso linfático.",
      },
      {
        name: "Timo",
        pattern: "lobe of thymus",
        info: "Fica atrás do osso do peito. É onde amadurecem os linfócitos T, células de defesa.",
      },
      {
        name: "Apêndice",
        pattern: "vermiform appendix",
        info: "A parede tem tecido de defesa, o tecido linfoide, como outras partes do intestino.",
      },
    ],
    cycle: [
      {
        name: "Entrada",
        info: "O sangue deixa líquido entre as células, e nem tudo volta sozinho. O que sobra entra nos capilares linfáticos e passa a se chamar linfa.",
      },
      {
        name: "Nos vasos",
        info: "As válvulas só deixam a linfa ir para a frente. Os músculos, quando se mexem, e a própria parede do vaso a empurram.",
      },
      {
        name: "Nos linfonodos",
        info: "A linfa passa por filtros, os linfonodos. Ali as células de defesa encontram os germes.",
      },
      {
        name: "De volta ao sangue",
        info: "A linfa filtrada segue por vasos maiores e volta ao sangue por veias na base do pescoço.",
      },
    ],
    growth: [
      {
        name: "Células mudam de função",
        info: "Pela explicação clássica, algumas células da parede das veias viram células de vaso linfático.",
      },
      {
        name: "Brotamento",
        info: "Elas saem da veia e formam os primeiros sacos e redes linfáticas.",
      },
      {
        name: "Expansão",
        info: "Os vasos crescem, se ligam e alcançam o resto do corpo.",
      },
      {
        name: "Maturação",
        info: "Os mais finos viram capilares. Os maiores ganham válvulas e conduzem a linfa.",
      },
    ],
    question: "Quem filtra a linfa?",
    right: "O linfonodo",
    wrong: "O baço",
    why: "O baço filtra o sangue. Quem recebe a linfa é o linfonodo.",
  },
  {
    key: "muscle",
    title: "Muscular",
    layer: "muscular",
    phys: "Como o músculo encurta",
    emb: "Como o músculo se forma",
    chapter: "10-3-muscle-fiber-contraction-and-relaxation",
    origin: "https://pmc.ncbi.nlm.nih.gov/articles/PMC1571050/",
    dial: "Força da contração",
    parts: [
      {
        name: "Bíceps braquial",
        pattern: "biceps brachii",
        info: "Dobra o cotovelo e vira a palma da mão para cima.",
      },
      {
        name: "Deltoide",
        pattern: "deltoid muscle",
        info: "Cobre o ombro. A parte do meio levanta o braço para o lado.",
      },
      {
        name: "Peitoral maior",
        pattern: "pectoralis major",
        info: "Puxa o braço para perto do corpo e o gira para dentro.",
      },
      {
        name: "Flexores dos dedos",
        pattern: "flexor digitorum (superficialis|profundus)",
        info: "Ficam no antebraço. Dobram os dedos puxando tendões compridos.",
      },
      {
        name: "Reto abdominal",
        pattern: "rectus abdominis muscle",
        info: "Fica na frente da barriga. Dobra o tronco para a frente.",
      },
      {
        name: "Reto femoral",
        pattern: "rectus femoris muscle",
        info: "Fica na frente da coxa. Estica o joelho e ajuda a levantar a coxa.",
      },
      {
        name: "Tibial anterior",
        pattern: "^tibialis anterior muscle",
        info: "Fica na frente da canela. Levanta a ponta do pé e vira a sola para dentro.",
      },
      {
        name: "Gastrocnêmio",
        pattern: "^(lateral|medial) head of gastrocnemius",
        info: "É a batata da perna. Levanta o calcanhar, como quando você fica na ponta do pé.",
      },
    ],
    cycle: [
      {
        name: "A ordem chega",
        info: "O impulso do nervo se espalha pela fibra e entra por canais, os túbulos T. Lá dentro, o estoque de cálcio se abre.",
      },
      {
        name: "O encaixe",
        info: "O cálcio se prende à troponina e destrava a actina. Agora a miosina consegue se encaixar nela.",
      },
      {
        name: "Deslizamento",
        info: "A miosina puxa a actina. Os filamentos deslizam um sobre o outro e a fibra encurta, mas eles continuam do mesmo tamanho.",
      },
      {
        name: "Relaxamento",
        info: "O ATP solta a miosina e leva o cálcio de volta ao estoque. A fibra relaxa e pode voltar ao comprimento de antes.",
      },
    ],
    growth: [
      {
        name: "Somitos",
        info: "Ao lado da futura medula espinal surgem blocos de células: os somitos.",
      },
      {
        name: "A viagem",
        info: "Algumas células dos somitos viajam até o broto do braço ou da perna.",
      },
      {
        name: "Fibras compridas",
        info: "Essas células, os mioblastos, se juntam e formam fibras compridas, cada uma com muitos núcleos.",
      },
      {
        name: "Fibras prontas",
        info: "Dentro das fibras, a actina e a miosina se organizam em faixas. Os nervos chegam e se ligam a elas.",
      },
    ],
    question: "O que diminui quando o músculo encurta?",
    right: "A distância entre os discos Z",
    wrong: "O comprimento da actina",
    why: "Os filamentos só deslizam. O que se aproxima são os discos Z, as pontas de cada sarcômero.",
  },
  {
    key: "bone",
    title: "Esquelético",
    layer: "skeletal",
    phys: "Como o osso se renova",
    emb: "Como o osso se forma",
    chapter: "6-4-bone-formation-and-development",
    origin: "https://openstax.org/books/anatomy-and-physiology-2e/pages/6-4-bone-formation-and-development",
    dial: "Osso retirado",
    parts: [
      {
        name: "Crânio",
        pattern: "^(frontal|parietal|occipital|temporal|sphenoid|ethmoid|nasal|lacrimal|zygomatic|palatine) bone|^(maxilla|vomer|inferior nasal concha bone)",
        info: "É a caixa de ossos que protege o cérebro. Os ossos da frente formam o rosto.",
        lab: "skull",
      },
      {
        name: "Mandíbula",
        pattern: "^mandible",
        info: "É o osso de baixo da boca, o único osso do crânio que se move.",
        lab: "skull",
      },
      {
        name: "Dentes",
        pattern: "incisor|canine|premolar|molar",
        info: "Cortam e trituram o alimento. O modelo mostra 28. O adulto pode ter até 32, contando os sisos.",
      },
      {
        name: "Vértebras cervicais",
        pattern: "^(atlas|axis) \\(c\\d\\)|^vertebra c\\d",
        info: "São as 7 vértebras do pescoço. A primeira, o atlas, segura o crânio. A segunda, o áxis, deixa a cabeça girar.",
      },
      {
        name: "Vértebras torácicas",
        pattern: "^vertebra t\\d",
        info: "São as 12 vértebras do peito. Em cada uma se prende um par de costelas.",
      },
      {
        name: "Vértebras lombares",
        pattern: "^vertebra l\\d",
        info: "São as 5 vértebras da parte de baixo das costas. São as maiores, porque sustentam mais peso.",
      },
      {
        name: "Sacro e cóccix",
        pattern: "^(sacrum|coccyx)$",
        info: "É o fim da coluna. O sacro são 5 vértebras unidas num osso só. O cóccix é a pontinha.",
      },
      {
        name: "Costelas",
        pattern: "^\\w+ rib([.]|$)|^costal cartilage",
        info: "São 12 pares. Protegem o coração e os pulmões. Na frente, cartilagens ligam quase todas ao esterno.",
        lab: "chest",
      },
      {
        name: "Clavícula",
        pattern: "^clavicle",
        info: "É o osso comprido entre o esterno e o ombro.",
      },
      {
        name: "Escápula",
        pattern: "^scapula",
        info: "É o osso chato do alto das costas. Nela se encaixa a cabeça do úmero.",
      },
      {
        name: "Úmero",
        pattern: "^humerus",
        info: "É o osso do braço, do ombro ao cotovelo.",
      },
      {
        name: "Rádio",
        pattern: "^radius",
        info: "É o osso do antebraço que fica do lado do polegar.",
      },
      {
        name: "Ulna",
        pattern: "^ulna([.]|$)",
        info: "É o osso do antebraço que fica do lado do dedo mínimo. A ponta de cima forma o cotovelo.",
      },
      {
        name: "Ossos da mão",
        pattern: "^(scaphoid|lunate|triquetrum|pisiform|trapezium|trapezoid|capitate|hamate) bone|metacarpal bone|phalanx of .* of hand",
        info: "São 27 em cada mão: 8 no punho, 5 na palma e 14 nos dedos.",
      },
      {
        name: "Esterno",
        pattern: "sternum|^xiphoid process",
        info: "É o osso do meio do peito. As costelas de cima se prendem a ele por cartilagens.",
        lab: "chest",
      },
      {
        name: "Osso do quadril",
        pattern: "^hip bone",
        info: "É um de cada lado. Com o sacro e o cóccix, forma a pelve. Nele se encaixa a cabeça do fêmur.",
      },
      {
        name: "Fêmur",
        pattern: "^femur",
        info: "É o osso da coxa, o mais comprido e mais forte do corpo.",
      },
      {
        name: "Patela",
        pattern: "^patella",
        info: "É o osso da frente do joelho. Fica dentro do tendão da coxa e o protege do atrito.",
      },
      {
        name: "Tíbia",
        pattern: "^tibia",
        info: "É o osso da canela. É ela que sustenta o peso na perna.",
      },
      {
        name: "Fíbula",
        pattern: "^fibula",
        info: "É o osso fino do lado de fora da perna. A ponta de baixo é a bolinha do lado de fora do tornozelo.",
      },
      {
        name: "Calcâneo",
        pattern: "^calcaneus",
        info: "É o osso do calcanhar, o maior do pé.",
        lab: "foot",
      },
      {
        name: "Outros ossos do pé",
        pattern: "^(talus|navicular bone|cuboid bone|\\w+ cuneiform bone)|metatarsal bone|phalanx of .* of foot|^sesamoid bones of foot",
        info: "Com o calcâneo, são 26 em cada pé: 7 no tornozelo, 5 no meio e 14 nos dedos.",
        lab: "foot",
      },
    ],
    cycle: [
      {
        name: "Ativação",
        info: "O osso vivo se renova o tempo todo. As células de dentro dele, os osteócitos, avisam onde é hora de trocar.",
      },
      {
        name: "Reabsorção",
        info: "Os osteoclastos retiram o osso velho. Eles soltam ácido e enzimas que o dissolvem.",
      },
      {
        name: "Formação",
        info: "Os osteoblastos chegam e põem uma massa nova, rica em colágeno: o osteoide.",
      },
      {
        name: "Mineralização",
        info: "Sais de cálcio endurecem essa massa. Se sai mais osso do que entra, o osso enfraquece.",
      },
    ],
    growth: [
      {
        name: "Molde de cartilagem",
        info: "Muitos ossos, como o fêmur, começam como um molde de cartilagem com a forma do osso.",
      },
      {
        name: "A cartilagem muda",
        info: "No meio do molde, as células incham e a cartilagem endurece. Depois entram vasos de sangue.",
      },
      {
        name: "Osso no meio",
        info: "Os vasos trazem células que trocam a cartilagem por osso. Isso começa no meio do molde: é o centro primário.",
      },
      {
        name: "Osso nas pontas",
        info: "Surgem centros também nas pontas. Entre eles e o meio fica a placa de crescimento, de cartilagem, que faz o osso crescer até o começo da vida adulta.",
      },
    ],
    question: "Que célula faz osso novo?",
    right: "Osteoblasto",
    wrong: "Osteoclasto",
    why: "O osteoblasto constrói. O osteoclasto retira.",
  },
  {
    key: "skin",
    title: "Tegumentar",
    layer: "surface",
    phys: "Como o suor refresca",
    emb: "Como a pele se forma",
    chapter: "5-3-functions-of-the-integumentary-system",
    origin: "https://www.ncbi.nlm.nih.gov/books/NBK441867/",
    dial: "Quantidade de suor",
    parts: [
      {
        name: "Testa",
        pattern: "frontal region",
        info: "Tem muitas glândulas de suor. Quando o suor evapora, a pele esfria.",
      },
      {
        name: "Tórax",
        pattern: "pectoral region",
        info: "A pele daqui é fina. Protege o corpo e ajuda a controlar a temperatura.",
      },
      {
        name: "Dorso da mão",
        pattern: "dorsum of hand",
        info: "A pele das costas da mão é fina, bem mais que a da palma.",
      },
      {
        name: "Polpas digitais",
        pattern: "palmar surfaces",
        info: "Pele grossa, sem pelos e com muitas glândulas de suor.",
      },
      {
        name: "Calcanhar",
        pattern: "heel region",
        info: "A camada de cima, de células mortas, é bem grossa e aguenta peso e atrito.",
      },
      {
        name: "Planta dos dedos",
        pattern: "plantar surfaces",
        info: "Pele grossa e sem pelos, feita para aguentar o peso e o chão.",
      },
    ],
    cycle: [
      {
        name: "O corpo esquenta",
        info: "O hipotálamo, uma parte do cérebro, percebe o calor. Os nervos simpáticos mandam as glândulas de suor trabalharem.",
      },
      {
        name: "A glândula trabalha",
        info: "No fundo da pele, a parte enrolada da glândula faz o líquido do suor.",
      },
      {
        name: "Até o poro",
        info: "Um canal leva o líquido até o poro. No caminho, parte do sal volta para o corpo.",
      },
      {
        name: "Evaporação",
        info: "Para virar vapor, o suor tira calor da pele, e o corpo esfria. No ar úmido ele evapora menos e refresca menos.",
      },
    ],
    growth: [
      {
        name: "A camada de fora",
        info: "A camada de fora do embrião, o ectoderma, vira a epiderme. A derme, embaixo dela, vem de outros tecidos.",
      },
      {
        name: "Várias camadas",
        info: "As células de baixo se dividem e as novas vão subindo. Assim a pele ganha camadas.",
      },
      {
        name: "As glândulas",
        info: "Pontas da epiderme crescem para dentro da derme e formam as glândulas.",
      },
      {
        name: "A barreira",
        info: "As células de cima endurecem, e gorduras tapam os espaços entre elas. A pele passa a segurar a água.",
      },
    ],
    question: "O que tira calor da pele?",
    right: "O suor evaporar",
    wrong: "A glândula fazer o suor",
    why: "A água precisa de calor para virar vapor. Ela tira esse calor da pele.",
  },
  {
    key: "repro",
    title: "Reprodutor",
    layer: "organs",
    phys: "O caminho do espermatozoide",
    emb: "Como os canais se formam",
    chapter: "27-1-anatomy-and-physiology-of-the-male-reproductive-system",
    origin:
      "https://openstax.org/books/anatomy-and-physiology-2e/pages/27-3-development-of-the-male-and-female-reproductive-systems",
    dial: "Força do empurrão",
    parts: [
      {
        name: "Testículo",
        pattern: "^testis",
        info: "Faz os espermatozoides, dentro de túbulos bem enrolados, e a testosterona.",
      },
      {
        name: "Epidídimo",
        pattern: "^epididymis",
        info: "Tubo enrolado, preso ao testículo. É onde os espermatozoides amadurecem e ficam guardados.",
      },
      {
        name: "Ducto deferente",
        pattern: "^ductus deferens",
        info: "Tubo de músculo que leva os espermatozoides do epidídimo para dentro da pelve.",
      },
      {
        name: "Glândulas seminais",
        pattern: "^seminal gland",
        info: "Fazem mais da metade do sêmen. O líquido tem frutose, um açúcar que dá energia ao espermatozoide.",
      },
      {
        name: "Próstata",
        pattern: "^prostate",
        info: "Fica embaixo da bexiga, em volta da uretra. Junta seu líquido ao sêmen.",
      },
      {
        name: "Ducto ejaculatório",
        pattern: "^ejaculatory duct",
        info: "Canal curto que passa por dentro da próstata e se abre na uretra.",
      },
    ],
    cycle: [
      {
        name: "No testículo",
        info: "Os espermatozoides se formam nos túbulos seminíferos. As células de Sertoli os sustentam.",
      },
      {
        name: "No epidídimo",
        info: "Eles passam pelo epidídimo, amadurecem e ganham a capacidade de nadar.",
      },
      {
        name: "No ducto deferente",
        info: "Na ejaculação, o músculo do ducto deferente aperta e empurra os espermatozoides.",
      },
      {
        name: "Forma-se o sêmen",
        info: "As glândulas seminais e a próstata juntam seus líquidos, e o sêmen segue pela uretra. Aqui o tempo está encurtado.",
      },
    ],
    growth: [
      {
        name: "Igual em todos",
        info: "No começo, todo embrião tem dois pares de canais: os mesonéfricos e os paramesonéfricos.",
      },
      {
        name: "Os hormônios",
        info: "Quando se formam testículos, eles soltam dois hormônios: a testosterona e o antimülleriano.",
      },
      {
        name: "Caminho masculino",
        info: "A testosterona mantém os canais mesonéfricos, que viram epidídimo e ducto deferente. O antimülleriano faz os outros sumirem.",
      },
      {
        name: "O outro caminho",
        info: "Sem o antimülleriano, ficam os canais paramesonéfricos, que viram as tubas, o útero e a parte de cima da vagina. É outro caminho, não a continuação do masculino.",
      },
    ],
    question: "Que canal do embrião vira o ducto deferente?",
    right: "O mesonéfrico",
    wrong: "O paramesonéfrico",
    why: "A testosterona mantém o mesonéfrico. O paramesonéfrico forma as tubas e o útero.",
  },
];
/** O nome do dia a dia, ao lado do nome do sistema. */
export const everyday: Record<string, string> = {
  gut: "da boca ao intestino",
  heart: "coração e vasos",
  lung: "pulmões",
  kidney: "rins e bexiga",
  nerve: "cérebro e nervos",
  vision: "olho",
  endo: "hormônios",
  lymph: "defesa do corpo",
  muscle: "músculos",
  bone: "ossos",
  skin: "pele",
  repro: "homem e mulher",
};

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
    emb: "Como o fígado se forma",
    chapter: "23-6-accessory-organs-in-digestion-the-liver-pancreas-and-gallbladder",
    origin: "https://www.ncbi.nlm.nih.gov/books/NBK27068/",
    dial: "Fluxo de bile",
    parts: [
      {
        name: "Fígado",
        pattern: "^liver$",
        info: "Faz a bile e processa os nutrientes que chegam do intestino pela veia porta.",
        lab: "liver",
      },
      {
        name: "Pâncreas",
        pattern: "^pancreas$",
        info: "Manda para o duodeno enzimas que digerem e bicarbonato, que corta o ácido vindo do estômago.",
      },
      {
        name: "Ducto biliar",
        pattern: "^bile duct",
        info: "É o canal que leva a bile até o duodeno.",
      },
      { name: "Vesícula biliar", pattern: "gallbladder", info: "Guarda a bile entre as refeições e a deixa mais concentrada." },
      {
        name: "Duodeno",
        pattern: "^duodenum",
        info: "É o começo do intestino delgado. Aqui chegam a bile e o suco do pâncreas.",
      },
    ],
    cycle: [
      {
        name: "Produção",
        info: "As células do fígado fazem a bile e a soltam em canais bem finos entre elas. A bile ajuda a digerir e a absorver a gordura.",
      },
      {
        name: "Drenagem",
        info: "Os canais finos se juntam em ductos cada vez maiores. A bile anda no sentido contrário ao do sangue.",
      },
      {
        name: "Armazenamento",
        info: "Entre as refeições, a bile vai para a vesícula. A parede tira água e a bile fica mais concentrada.",
      },
      {
        name: "Liberação",
        info: "Quando chega gordura ao duodeno, ele solta um hormônio, a colecistocinina. A vesícula aperta e a bile vai para o intestino.",
      },
    ],
    growth: [
      {
        name: "Um broto",
        info: "O fígado começa como um broto do tubo digestivo do embrião.",
      },
      {
        name: "O broto cresce",
        info: "As células do broto se multiplicam e se organizam entre os vasos de sangue.",
      },
      {
        name: "Antes de nascer",
        info: "O sangue da placenta chega pela veia umbilical. Parte dele pega um atalho, o ducto venoso, até a veia cava inferior.",
      },
      {
        name: "Depois de nascer",
        info: "Sem a placenta, o sangue para de passar ali. A veia umbilical vira o ligamento redondo e o ducto venoso vira o ligamento venoso.",
      },
    ],
    question: "Onde a bile é feita?",
    right: "Nas células do fígado",
    wrong: "Na vesícula biliar",
    why: "A vesícula só guarda e concentra a bile.",
  },
  {
    key: "ovary",
    title: "Reprodutor feminino",
    layer: "organs",
    phys: "O ciclo do ovário",
    emb: "Como as tubas e o útero se formam",
    chapter: "27-2-anatomy-and-physiology-of-the-female-reproductive-system",
    origin: "https://www.ncbi.nlm.nih.gov/books/NBK470297/",
    dial: "Tamanho do folículo",
    parts: [],
    cycle: [
      {
        name: "Fase folicular",
        info: "A hipófise solta o hormônio FSH, e alguns folículos crescem. Cada folículo guarda um ovócito, o futuro óvulo, e faz estrogênio.",
      },
      {
        name: "Folículo dominante",
        info: "Em geral só um folículo continua crescendo: o dominante. O estrogênio sobe muito e provoca o pico de outro hormônio, o LH.",
      },
      {
        name: "Ovulação",
        info: "O pico de LH faz o folículo se romper e o ovócito sai. As fímbrias, franjas da tuba, ajudam a recolhê-lo.",
      },
      {
        name: "Fase lútea",
        info: "O que sobrou do folículo vira o corpo lúteo, que faz progesterona. Sem gravidez, ele para de funcionar, a progesterona cai e vem a menstruação.",
      },
    ],
    growth: [
      {
        name: "Dois canais",
        info: "O embrião tem dois canais, um de cada lado: os ductos paramesonéfricos.",
      },
      {
        name: "Aproximação",
        info: "As partes de baixo se aproximam do meio do corpo. As de cima continuam separadas.",
      },
      {
        name: "O útero e as tubas",
        info: "As partes de baixo se juntam e formam o útero. As de cima viram as duas tubas.",
      },
      {
        name: "Cavidade do útero",
        info: "A parede que ficou no meio some e sobra um espaço só. Os ovários vêm de outro tecido.",
      },
    ],
    question: "O que se forma no ovário depois da ovulação?",
    right: "O corpo lúteo",
    wrong: "O endométrio",
    why: "O folículo rompido vira o corpo lúteo. O endométrio é o forro do útero.",
  },
];
