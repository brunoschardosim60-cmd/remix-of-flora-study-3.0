export const destinations = {
  left: [
    "Rim esquerdo",
    "Artéria renal esquerda",
    "O sangue entra na rede renal. A filtração ocorre nos glomérulos. As hemácias normalmente ficam nos vasos. O zoom acompanha uma célula do tecido, não a passagem de uma hemácia para o filtrado.",
  ],
  right: [
    "Rim direito",
    "Artéria renal direita",
    "A artéria renal direita passa atrás da veia cava inferior. Após o glomérulo, a arteríola eferente abastece uma segunda rede capilar ao redor dos túbulos.",
  ],
  liver: [
    "Fígado",
    "Artéria hepática",
    "Aqui seguimos a chegada arterial. O fígado também recebe sangue pela veia porta. Os dois fluxos convergem nos sinusoides, próximos aos hepatócitos.",
  ],
  spleen: [
    "Baço",
    "Artéria esplênica",
    "Na polpa vermelha, macrófagos ajudam a retirar hemácias envelhecidas. A polpa branca participa da resposta imune a antígenos do sangue.",
  ],
} as const;
export type Destination = keyof typeof destinations;
export const lessons = {
  translation: {
    title: "Ribossomo 80S",
    parts: ["Entrada no sítio A", "Ligação peptídica", "Translocação", "Saída pelo sítio E"],
    text: [
      "O RNA transportador traz um aminoácido. Seu anticódon reconhece o códon exposto do RNA mensageiro.",
      "A subunidade maior catalisa a transferência da cadeia do transportador no sítio P para o aminoácido no sítio A.",
      "O ribossomo avança um códon. Em relação a ele, o RNA mensageiro e os transportadores se deslocam de A para P e de P para E.",
      "O transportador sem carga sai. A cadeia aumentou em um aminoácido e o sítio A pode receber o próximo transportador.",
    ],
    url: "https://openstax.org/books/biology-2e/pages/15-5-ribosomes-and-protein-synthesis",
  },
  bacteria: {
    title: "Bactéria e macrófago",
    parts: ["Reconhecimento", "Englobamento", "Fagolisossomo", "Degradação"],
    text: [
      "O macrófago reconhece padrões na superfície bacteriana. Observe a aproximação do bacilo.",
      "Prolongamentos da membrana envolvem a bactéria. Ela fica dentro de uma vesícula chamada fagossomo.",
      "O fagossomo se funde a lisossomos. A acidificação e as enzimas favorecem a digestão do material capturado.",
      "Neste exemplo, a bactéria é degradada. Alguns microrganismos resistem a essa defesa. A animação comprime o tempo.",
    ],
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/21-2-barrier-defenses-and-the-innate-immune-response",
  },
  virus: {
    title: "Vírus e anticorpos",
    parts: ["Aproximação", "Ligação específica", "Neutralização", "Bloqueio da entrada"],
    text: [
      "Um vírus envelopado se aproxima da membrana celular. As espículas podem reconhecer receptores na superfície.",
      "Anticorpos específicos já presentes se ligam a regiões das espículas. Os braços do Y fazem o reconhecimento.",
      "Ao ocupar pontos de ligação, os anticorpos podem impedir que o vírus se fixe à célula.",
      "Aqui a partícula é bloqueada antes da entrada. A neutralização não equivale à destruição imediata do vírus.",
    ],
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/21-5-the-immune-response-against-pathogens",
  },
};
export type Lesson = keyof typeof lessons;
export function stops(dest: Destination, lesson: Lesson) {
  const [organ, artery, detail] = destinations[dest];
  return [
    [
      "Corpo em 3D",
      "O traço mostra um percurso pelo coração, pelo pulmão esquerdo e até o órgão escolhido. Acompanhe a hemácia a partir da veia cava inferior.",
    ],
    [
      "Veia cava inferior",
      "O sangue com menos oxigênio retorna da parte inferior do corpo em direção ao átrio direito. As hemácias continuam vermelhas.",
    ],
    [
      "Coração direito",
      "O sangue passa do átrio pela valva tricúspide ao ventrículo direito. Na ejeção, atravessa a valva pulmonar rumo aos pulmões.",
    ],
    [
      "Circulação pulmonar",
      "A artéria pulmonar leva sangue aos capilares junto aos alvéolos. O sangue libera CO₂, recebe O₂ e volta pelas veias pulmonares.",
    ],
    [
      "Coração esquerdo",
      "O átrio esquerdo recebe sangue mais oxigenado. Ele passa pela valva mitral e chega ao ventrículo esquerdo.",
    ],
    [
      "Aorta",
      "O ventrículo ejeta sangue pela valva aórtica. Siga o arco e a aorta descendente até uma ramificação abdominal.",
    ],
    [
      artery,
      "A câmera acompanha uma das ramificações até o órgão. A rede de vasos menores foi resumida para facilitar a navegação.",
    ],
    [organ, detail],
    [
      "Célula humana",
      "O zoom deixa o sangue e focaliza uma célula nucleada representativa no tecido. Observe o núcleo, as mitocôndrias e o retículo. Escolha um processo para ampliar.",
    ],
    [lessons[lesson].title, "Observe o processo por etapas. Cada repetição reinicia a demonstração."],
  ];
}
