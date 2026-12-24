export type PathologyOrganId = "lungs" | "heart" | "liver" | "kidney" | "brain";

export interface PathologyStage {
  label: string;
  title: string;
  description: string;
}

export interface PathologyHotspot {
  id: string;
  label: string;
  x: number;
  y: number;
  description: string;
}

export interface PathologyQuestion {
  prompt: string;
  options: string[];
  answer: number;
  explanation: string;
}

export type PathologyVisualKind = "comparison" | "histology" | "ultrasound" | "gross";

export interface PathologyVisual {
  id: string;
  title: string;
  kind: PathologyVisualKind;
  image: string;
  imageAlt: string;
  caption: string;
  source: { author: string; license: string; url: string };
}

export interface MedicalPathology {
  id: PathologyOrganId;
  organ: string;
  condition: string;
  system: string;
  accent: string;
  image: string;
  imageAlt: string;
  visuals: PathologyVisual[];
  healthy: string;
  pathological: string;
  visualLimit: string;
  stages: PathologyStage[];
  hotspots: PathologyHotspot[];
  causes: string[];
  findings: string[];
  tests: string[];
  question: PathologyQuestion;
  source: { title: string; organization: string; url: string };
}

export const medicalPathologies: MedicalPathology[] = [
  {
    id: "lungs",
    organ: "Pulmões",
    condition: "Enfisema relacionado ao tabagismo",
    system: "Respiratório",
    accent: "#a95f63",
    image: "/medicine/pathology/lungs-emphysema-comparison-v1.png",
    imageAlt: "Comparação educacional entre pulmões saudáveis e pulmões com alterações enfisematosas",
    visuals: [
      { id: "lungs-comparison", title: "Sadio e doente", kind: "comparison", image: "/medicine/pathology/lungs-emphysema-comparison-v1.png", imageAlt: "Comparação educacional entre pulmões saudáveis e pulmões com alterações enfisematosas", caption: "Desenho para comparar a forma do pulmão sadio e do doente. Não substitui um exame.", source: { author: "Flora Study · síntese educacional", license: "Material didático", url: "https://www.nhlbi.nih.gov/health/copd/causes" } },
      { id: "lungs-histology", title: "Enfisema ao microscópio", kind: "histology", image: "/medicine/pathology/clinical/lungs-emphysema-histology.jpg", imageAlt: "Micrografia histológica de enfisema grave corada por hematoxilina e eosina", caption: "Os espaços claros e grandes são alvéolos que se emendaram, porque as paredes entre eles se perderam.", source: { author: "Mikael Häggström, M.D.", license: "CC0 1.0", url: "https://commons.wikimedia.org/wiki/File:Histopathology_of_emphysema.jpg" } },
    ],
    healthy: "No pulmão sadio, os alvéolos são pequenos e elásticos, e há muita parede para o oxigênio passar.",
    pathological: "No enfisema, as paredes entre os alvéolos se desfazem. Os espaços de ar ficam grandes para sempre, e o pulmão perde a elasticidade.",
    visualLimit: "O desenho mostra um caso avançado. Só pela cor do pulmão não dá para dizer que a pessoa fuma nem que tem a doença.",
    stages: [
      { label: "1", title: "Fumaça e inflamação", description: "A fumaça do cigarro e outros irritantes machucam e inflamam o pulmão. Com os anos, isso pode virar enfisema." },
      { label: "2", title: "As paredes se desfazem", description: "Sem as paredes dos alvéolos, sobra menos lugar para o oxigênio passar, e os tubinhos mais finos ficam sem apoio." },
      { label: "3", title: "O ar fica preso", description: "Os espaços se emendam e o pulmão perde a elasticidade. O ar sai com dificuldade, e podem se formar bolhas." },
    ],
    hotspots: [
      { id: "bullae", label: "Bolhas enfisematosas", x: 75, y: 31, description: "Espaços de ar grandes demais, onde o tecido em volta se desfez." },
      { id: "septa", label: "Paredes perdidas", x: 68, y: 59, description: "Com menos paredes entre os alvéolos, menos oxigênio passa para o sangue." },
      { id: "hyperinflation", label: "Pulmão cheio demais (hiperinsuflação)", x: 84, y: 73, description: "O ar não sai todo, e o pulmão fica esticado." },
    ],
    causes: ["Cigarro, inclusive a fumaça dos outros", "Muito tempo respirando poeira, gases ou fumaça", "Em poucos casos, falta de uma proteína protetora, a alfa-1 antitripsina"],
    findings: ["Falta de ar que piora com o tempo (dispneia)", "Dificuldade para soltar o ar, que não some de todo nem com remédio", "Em alguns casos, ar preso no pulmão e menos oxigênio passando para o sangue"],
    tests: ["Espirometria, o teste de soprar, feito depois do remédio que abre os brônquios", "Medida do oxigênio no dedo (oximetria) e outros testes da função do pulmão", "Exame de imagem, quando o médico indicar"],
    question: {
      prompt: "O que muda no pulmão com enfisema?",
      options: ["As paredes entre os alvéolos se desfazem", "Só a pleura fica mais grossa", "Junta líquido em volta do coração", "A traqueia endurece com cálcio"],
      answer: 0,
      explanation: "No enfisema, as paredes entre os alvéolos se desfazem, e os espaços de ar ficam grandes para sempre. O pulmão perde área de troca e elasticidade.",
    },
    source: { title: "DPOC — causas e fatores de risco", organization: "NHLBI · NIH", url: "https://www.nhlbi.nih.gov/health/copd/causes" },
  },
  {
    id: "heart",
    organ: "Coração",
    condition: "Cicatriz após infarto do miocárdio",
    system: "Cardiovascular",
    accent: "#b9535f",
    image: "/medicine/pathology/heart-infarction-comparison-v1.png",
    imageAlt: "Comparação educacional entre coração saudável e coração com cicatriz após infarto",
    visuals: [
      { id: "heart-comparison", title: "Sadio e doente", kind: "comparison", image: "/medicine/pathology/heart-infarction-comparison-v1.png", imageAlt: "Comparação educacional entre coração saudável e coração com cicatriz após infarto", caption: "Desenho de uma cicatriz no coração. O lugar e o tamanho mudam de pessoa para pessoa.", source: { author: "Flora Study · síntese educacional", license: "Material didático", url: "https://www.heart.org/en/health-topics/heart-attack/about-heart-attacks" } },
      { id: "heart-histology", title: "As fases do infarto ao microscópio", kind: "histology", image: "/medicine/pathology/clinical/heart-infarction-stages-histology.jpg", imageAlt: "Painel de micrografias com estágios histológicos de infarto do miocárdio sem reperfusão", caption: "As fases, em ordem: fibras onduladas, células mortas, inflamação, tecido novo e, no fim, a cicatriz.", source: { author: "Michaud, Basso, d’Amati et al.", license: "CC BY 3.0", url: "https://commons.wikimedia.org/wiki/File:Histological_features_of_myocardial_infarction_at_different_stages.jpg" } },
    ],
    healthy: "No coração sadio, o músculo está vivo, a parede tem a espessura normal e tudo aperta junto.",
    pathological: "Depois do infarto, a parte que ficou sem sangue morre e pode virar cicatriz. A cicatriz não aperta como o músculo.",
    visualLimit: "O lugar e o tamanho da cicatriz dependem da artéria entupida, do tempo até o sangue voltar e do tratamento. O desenho não é um exame.",
    stages: [
      { label: "1", title: "Falta sangue", description: "A artéria entope e, de repente, uma parte do músculo do coração recebe pouco oxigênio. É a isquemia." },
      { label: "2", title: "O músculo morre", description: "Se o sangue não volta a tempo, as células podem morrer. É a necrose. O corpo manda células de defesa para limpar a área." },
      { label: "3", title: "Fica uma cicatriz", description: "A cicatriz toma o lugar do músculo perdido. O ventrículo pode mudar de forma e bombear menos." },
    ],
    hotspots: [
      { id: "scar", label: "Cicatriz", x: 82, y: 66, description: "A área clara, em que a cicatriz tomou o lugar do músculo." },
      { id: "wall", label: "Parede deformada", x: 76, y: 78, description: "A parede pode ficar mais fina ou mudar de curva, conforme o tamanho da lesão." },
      { id: "viable", label: "Músculo preservado", x: 68, y: 45, description: "As partes que não sofreram o infarto continuam trabalhando, às vezes com mais esforço." },
    ],
    causes: ["Uma placa de gordura se rompe e um coágulo entope a artéria coronária", "O coração precisa de mais oxigênio do que recebe", "Doenças menos comuns das artérias coronárias"],
    findings: ["Pode haver dor ou aperto no peito", "O eletrocardiograma pode mudar", "A troponina, uma proteína do músculo do coração, sobe no sangue; o médico junta isso com o resto do quadro"],
    tests: ["Eletrocardiograma repetido", "Exame de troponina no sangue", "Ultrassom do coração (ecocardiograma) e outras imagens, quando indicados"],
    question: {
      prompt: "Por que uma cicatriz grande pode fazer o coração bombear menos?",
      options: ["A cicatriz não aperta como o músculo vivo", "A cicatriz cria valvas novas", "O sangue para de entrar nos átrios", "Toda cicatriz tampa a aorta"],
      answer: 0,
      explanation: "A cicatriz segura a parede no lugar, mas não se contrai como o músculo que havia ali.",
    },
    source: { title: "O que é um infarto do miocárdio?", organization: "American Heart Association", url: "https://www.heart.org/en/health-topics/heart-attack/about-heart-attacks" },
  },
  {
    id: "liver",
    organ: "Fígado",
    condition: "Cirrose",
    system: "Digestório e metabólico",
    accent: "#9a6752",
    image: "/medicine/pathology/liver-cirrhosis-comparison-v1.png",
    imageAlt: "Comparação educacional entre fígado saudável e fígado com alterações cirróticas",
    visuals: [
      { id: "liver-comparison", title: "Sadio e doente", kind: "comparison", image: "/medicine/pathology/liver-cirrhosis-comparison-v1.png", imageAlt: "Comparação educacional entre fígado saudável e fígado com alterações cirróticas", caption: "Desenho da superfície cheia de caroços que a cirrose deixa no fígado.", source: { author: "Flora Study · síntese educacional", license: "Material didático", url: "https://www.niddk.nih.gov/health-information/liver-disease/cirrhosis" } },
      { id: "liver-histology", title: "As cicatrizes se ligam", kind: "histology", image: "/medicine/pathology/clinical/liver-cirrhosis-fibrosis.jpg", imageAlt: "Histologia de esteato-hepatite com cirrose estabelecida e bandas espessas de fibrose", caption: "As faixas grossas são cicatriz. Elas cercam uma ilha de células do fígado, o nódulo.", source: { author: "Alexander Boyd, Owen Cain, Abhishek Chauhan et al.", license: "CC BY 4.0", url: "https://commons.wikimedia.org/wiki/File:Histopathology_of_steatohepatitis_with_established_cirrhosis,_with_thick_bands_of_fibrosis_(van_Gieson).jpg" } },
    ],
    healthy: "O fígado sadio tem a superfície lisa e as células bem organizadas em volta dos vasos.",
    pathological: "Na cirrose, cicatrizes por toda parte cercam ilhas de células, os nódulos. O sangue passa com dificuldade, e o fígado trabalha pior.",
    visualLimit: "A superfície com caroços sugere doença avançada. Para saber a causa e a gravidade é preciso ouvir a pessoa e fazer exames de sangue e de imagem.",
    stages: [
      { label: "1", title: "Uma agressão que não para", description: "Algo agride o fígado por muito tempo. Ele fica inflamado e começa a formar cicatriz." },
      { label: "2", title: "As cicatrizes se ligam", description: "Faixas de cicatriz ligam uma região à outra e começam a deformar os vasos e os lóbulos." },
      { label: "3", title: "A cirrose está formada", description: "Ilhas de células cercadas por cicatriz mudam a forma, a dureza e o funcionamento do fígado." },
    ],
    hotspots: [
      { id: "nodules", label: "Nódulos", x: 77, y: 35, description: "Ilhas de células do fígado cercadas por cicatriz. São elas que deixam a superfície com caroços." },
      { id: "bands", label: "Faixas de cicatriz", x: 69, y: 56, description: "Faixas de colágeno que deformam a organização normal e o caminho do sangue." },
      { id: "contour", label: "Contorno irregular", x: 86, y: 70, description: "A superfície deixa de ser lisa quando as cicatrizes e os nódulos se espalham." },
    ],
    causes: ["Doença do fígado causada pelo álcool", "Gordura no fígado com inflamação (esteato-hepatite)", "Hepatites virais de longa duração e outras doenças do fígado"],
    findings: ["Pode não dar sinal por anos", "Sinais de pressão alta na veia porta (hipertensão portal)", "Aos poucos, o fígado fabrica menos e limpa menos o sangue"],
    tests: ["Exames de sangue do fígado", "Ultrassom, elastografia (que mede a dureza do fígado) ou outras imagens", "Em alguns casos, biópsia: um pedacinho para ver no microscópio"],
    question: {
      prompt: "O que define a cirrose?",
      options: ["Cicatrizes espalhadas que cercam nódulos de células", "Só uma vesícula biliar grande", "Só um estômago dilatado", "Falta total de vasos"],
      answer: 0,
      explanation: "Na cirrose, o fígado se enche de cicatrizes que cercam nódulos de células. A organização normal se perde.",
    },
    source: { title: "Cirrose", organization: "NIDDK · NIH", url: "https://www.niddk.nih.gov/health-information/liver-disease/cirrhosis" },
  },
  {
    id: "kidney",
    organ: "Rim",
    condition: "Hidronefrose",
    system: "Urinário",
    accent: "#8c6b70",
    image: "/medicine/pathology/kidney-hydronephrosis-comparison-v1.png",
    imageAlt: "Comparação educacional em corte entre rim saudável e rim com hidronefrose",
    visuals: [
      { id: "kidney-comparison", title: "Sadio e doente, cortados", kind: "comparison", image: "/medicine/pathology/kidney-hydronephrosis-comparison-v1.png", imageAlt: "Comparação educacional em corte entre rim saudável e rim com hidronefrose", caption: "Desenho da pelve e dos cálices do rim, que vão se alargando.", source: { author: "Flora Study · síntese educacional", license: "Material didático", url: "https://medlineplus.gov/ency/article/000506.htm" } },
      { id: "kidney-ultrasound", title: "Hidronefrose no ultrassom", kind: "ultrasound", image: "/medicine/pathology/clinical/kidney-hydronephrosis-ultrasound.jpg", imageAlt: "Ultrassom sagital de rim direito com hidronefrose moderada e cálice dilatado", caption: "Ultrassom real. As áreas escuras são cálices dilatados, cheios de urina. As palavras em inglês já estavam na imagem original.", source: { author: "Cerevisae", license: "CC BY-SA 4.0", url: "https://commons.wikimedia.org/wiki/File:Ultrasound_of_right_kidney_moderate_hydronephrosis.jpg" } },
    ],
    healthy: "No rim sadio, a urina escorre por cálices estreitos até a pelve renal e o ureter.",
    pathological: "Na hidronefrose, a urina sai com dificuldade, e a pelve e os cálices se alargam. Se dura muito, o tecido do rim é espremido e afina.",
    visualLimit: "Hidronefrose é o nome do alargamento, e não da causa. Só pela imagem não dá para saber o motivo, se o rim funciona bem ou se é urgente.",
    stages: [
      { label: "1", title: "A pelve se alarga", description: "A urina encontra dificuldade para sair, e a pelve renal, o funil do rim, começa a se alargar." },
      { label: "2", title: "Os cálices se alargam", description: "A pressão aumenta, e os cálices e as papilas vão perdendo a forma." },
      { label: "3", title: "O tecido do rim afina", description: "Um bloqueio grande, que dura muito, pode espremer o tecido do rim e prejudicar o trabalho dele." },
    ],
    hotspots: [
      { id: "pelvis", label: "Pelve alargada", x: 72, y: 55, description: "O funil do centro está bem mais largo que o do rim sadio." },
      { id: "calyces", label: "Cálices alargados", x: 82, y: 34, description: "Os cálices ficaram arredondados, porque estão esticados." },
      { id: "parenchyma", label: "Tecido espremido", x: 88, y: 70, description: "Nos casos avançados e longos, a faixa de tecido que faz a urina fica mais fina." },
    ],
    causes: ["Pedra ou um estreitamento no caminho da urina", "Algo que aperta o ureter por fora, ou uma falha no funcionamento da via urinária", "Alterações de nascença e outras causas"],
    findings: ["Quando entope de repente, pode doer", "Com infecção junto, fica mais urgente", "Quando aparece aos poucos, pode não dar sinal"],
    tests: ["Ultrassom", "Exame de urina e exame de sangue da função do rim", "Tomografia ou outros exames, conforme o caso"],
    question: {
      prompt: "O que se alarga na hidronefrose?",
      options: ["A pelve e os cálices do rim", "A artéria carótida", "O ducto da bile", "Um ventrículo do cérebro"],
      answer: 0,
      explanation: "Na hidronefrose, a pelve e os cálices do rim ficam alargados, em geral porque a urina tem dificuldade para sair.",
    },
    source: { title: "Hidronefrose unilateral", organization: "MedlinePlus · U.S. National Library of Medicine", url: "https://medlineplus.gov/ency/article/000506.htm" },
  },
  {
    id: "brain",
    organ: "Cérebro",
    condition: "AVC isquêmico (acidente vascular cerebral)",
    system: "Nervoso",
    accent: "#8f6c78",
    image: "/medicine/pathology/brain-stroke-comparison-v1.png",
    imageAlt: "Comparação educacional em corte entre cérebro saudável e cérebro com área de infarto isquêmico",
    visuals: [
      { id: "brain-comparison", title: "Sadio e doente, cortados", kind: "comparison", image: "/medicine/pathology/brain-stroke-comparison-v1.png", imageAlt: "Comparação educacional em corte entre cérebro saudável e cérebro com área de infarto isquêmico", caption: "Desenho de uma área do cérebro que ficou sem sangue. Numa tomografia do começo, a aparência é outra.", source: { author: "Flora Study · síntese educacional", license: "Material didático", url: "https://www.stroke.org/en/about-stroke/types-of-stroke/ischemic-stroke-clots" } },
      { id: "brain-gross", title: "Infarto cerebral visto a olho nu", kind: "gross", image: "/medicine/pathology/clinical/brain-cerebral-infarction.jpg", imageAlt: "Peça anatomopatológica de encéfalo em corte mostrando área de infarto cerebral", caption: "Peça real, conservada. A área clara mostra onde o tecido se perdeu depois do infarto.", source: { author: "Ala’a Najjar", license: "CC BY-SA 3.0", url: "https://commons.wikimedia.org/wiki/File:Cerebral_infarction.jpg" } },
    ],
    healthy: "No cérebro sadio, o sangue chega sem parar a todas as partes.",
    pathological: "No AVC isquêmico, uma artéria entope, e falta oxigênio a uma parte do cérebro. O estrago depende do lugar, do tempo e da ajuda de outras artérias.",
    visualLimit: "O AVC se reconhece pelos sintomas e se confirma com exame de imagem, com urgência. A área clara do desenho serve para estudar: não é um sinal confiável a olho nu.",
    stages: [
      { label: "1", title: "A artéria entope", description: "Um coágulo corta o sangue de uma parte do cérebro. Um pedaço dela ainda pode ser salvo." },
      { label: "2", title: "As células morrem", description: "Se o sangue não volta, as células morrem. O tecido pode inchar e apertar o que está em volta." },
      { label: "3", title: "A limpeza e a cicatriz", description: "O corpo retira o tecido morto. Com o tempo fica uma cicatriz, chamada gliose, e pode faltar um pedaço." },
    ],
    hotspots: [
      { id: "territory", label: "Lesão de um lado só", x: 83, y: 35, description: "A lesão fica de um lado e numa região, e não no cérebro todo." },
      { id: "cortex", label: "Córtex atingido", x: 88, y: 51, description: "O lugar ajuda a explicar o que falha: movimento, sensibilidade, fala ou atenção." },
      { id: "edema", label: "Inchaço", x: 76, y: 60, description: "No começo, o inchaço (edema) pode apertar os sulcos e apagar os limites. O tamanho e a duração variam." },
    ],
    causes: ["Um coágulo que se forma numa artéria do cérebro (trombose)", "Um coágulo que vem do coração ou de outra artéria (embolia)", "Outros problemas dos vasos"],
    findings: ["Uma função falha de repente: força, fala ou visão", "Rosto, braço, fala, visão ou equilíbrio podem ser afetados", "O que falha depende do lugar e do tamanho da lesão"],
    tests: ["Exame neurológico na hora", "Tomografia sem contraste, logo no começo", "Angiografia e ressonância, em alguns casos"],
    question: {
      prompt: "O que começa um AVC isquêmico?",
      options: ["Uma artéria do cérebro entope", "Uma artéria sempre se rompe", "Todos os neurônios pegam uma infecção", "Os ventrículos crescem normalmente"],
      answer: 0,
      explanation: "Um vaso que leva sangue ao cérebro entope, e a parte que depende dele fica com pouco oxigênio.",
    },
    source: { title: "AVC isquêmico (acidente vascular cerebral)", organization: "American Stroke Association", url: "https://www.stroke.org/en/about-stroke/types-of-stroke/ischemic-stroke-clots" },
  },
];
