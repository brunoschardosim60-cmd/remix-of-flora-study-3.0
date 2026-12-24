export const destinations = {
  left: [
    "Rim esquerdo",
    "Artéria renal esquerda",
    "O sangue entra no rim e passa pelos glomérulos, os novelos que filtram. As hemácias, os glóbulos vermelhos, ficam nos vasos e não vão para a urina. O zoom entra numa célula do rim, e não numa hemácia.",
  ],
  right: [
    "Rim direito",
    "Artéria renal direita",
    "A artéria renal direita passa atrás da veia cava inferior. Depois do glomérulo, o sangue segue para uma segunda rede de capilares, os vasos mais finos, em volta dos túbulos.",
  ],
  liver: [
    "Fígado",
    "Artéria hepática",
    "Aqui o sangue chega pela artéria. O fígado também recebe sangue pela veia porta, que vem do intestino. Os dois se juntam nos sinusoides, bem perto das células do fígado.",
  ],
  spleen: [
    "Baço",
    "Artéria esplênica",
    "O baço tem duas partes. Na polpa vermelha, células de defesa engolem as hemácias velhas. Na polpa branca, outras vigiam o sangue contra micróbios.",
  ],
} as const;
export type Destination = keyof typeof destinations;
export const lessons = {
  translation: {
    title: "Ribossomo 80S",
    parts: ["Entrada no sítio A", "Ligação peptídica", "Translocação", "Saída pelo sítio E"],
    text: [
      "O RNA transportador traz um aminoácido, uma peça da proteína. As três letras dele combinam com três letras da receita, o RNA mensageiro.",
      "A metade maior do ribossomo emenda a proteína que já estava pronta na peça que acabou de chegar.",
      "O ribossomo anda três letras na receita. Os transportadores passam para o lugar seguinte: do A para o P e do P para o E.",
      "O transportador vazio vai embora. A proteína cresceu uma peça, e o lugar A fica livre para a próxima.",
    ],
    url: "https://openstax.org/books/biology-2e/pages/15-5-ribosomes-and-protein-synthesis",
  },
  bacteria: {
    title: "Bactéria e macrófago",
    parts: ["Reconhecimento", "A célula engole", "Digestão", "Destruição"],
    text: [
      "O macrófago, uma célula de defesa, reconhece sinais na superfície da bactéria. Observe a bactéria chegando perto.",
      "A membrana se estica em volta da bactéria e a engole. Ela fica presa numa bolsa chamada fagossomo.",
      "A bolsa se junta aos lisossomos, que têm ácido e enzimas. Eles digerem o que foi engolido.",
      "Aqui a bactéria é destruída. Alguns micróbios resistem a essa defesa. Na vida real leva mais tempo.",
    ],
    url: "https://openstax.org/books/anatomy-and-physiology-2e/pages/21-2-barrier-defenses-and-the-innate-immune-response",
  },
  virus: {
    title: "Vírus e anticorpos",
    parts: ["Aproximação", "Ligação específica", "Neutralização", "Bloqueio da entrada"],
    text: [
      "O vírus chega perto da célula. As pontas dele, as espículas, podem se encaixar em receptores da membrana.",
      "Anticorpos que já existiam no corpo se prendem às espículas. São os braços do Y que reconhecem o vírus.",
      "Com as pontas ocupadas, o vírus pode não conseguir se prender à célula.",
      "Aqui o vírus é barrado antes de entrar. Neutralizar não quer dizer destruir na hora.",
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
      "A linha mostra o caminho: coração, pulmão esquerdo, coração de novo e o órgão escolhido. Siga a hemácia desde a veia cava inferior.",
    ],
    [
      "Veia cava inferior",
      "Por aqui o sangue com menos oxigênio volta da parte de baixo do corpo para o átrio direito. As hemácias continuam vermelhas.",
    ],
    [
      "Coração direito",
      "O sangue passa do átrio para o ventrículo direito pela valva tricúspide. Quando o ventrículo aperta, ele sai pela valva pulmonar para os pulmões.",
    ],
    [
      "Circulação pulmonar",
      "A artéria pulmonar leva o sangue aos capilares, os vasos mais finos, encostados nos alvéolos. Ele solta o gás carbônico, pega o oxigênio e volta pelas veias pulmonares.",
    ],
    [
      "Coração esquerdo",
      "O átrio esquerdo recebe o sangue cheio de oxigênio. Ele passa pela valva mitral e chega ao ventrículo esquerdo.",
    ],
    [
      "Aorta",
      "O ventrículo empurra o sangue pela valva aórtica. Siga a curva da aorta e a descida até um ramo no abdome.",
    ],
    [
      artery,
      "A câmera segue um dos ramos até o órgão. Os vasos menores foram resumidos para o caminho ficar claro.",
    ],
    [organ, detail],
    [
      "Célula humana",
      "O zoom sai do sangue e entra numa célula do órgão. Veja o núcleo, as mitocôndrias e o retículo. Escolha um processo para ver de perto.",
    ],
    [lessons[lesson].title, "Veja o processo passo a passo. No fim ele começa de novo."],
  ];
}
