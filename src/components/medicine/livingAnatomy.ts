import type { BodyProgram } from "./bodySystems";
import type { Part } from "./atlasLayers";
export type BodyView = "Corpo" | "Região" | "Ampliar" | "Isolar";
export type LivingSettings = {
  female: boolean;
  growth: boolean;
  key: string;
  skin: number;
  slice: number;
  flow: boolean;
  labels: boolean;
  context: boolean;
  ids: string[];
  targets: string[];
  /** As peças de cada estrutura da lista: cada estrutura leva um nome só. */
  groups?: string[][];
  view: BodyView;
};
type Entry = [string, string, string];
const female: Entry[] = [
  [
    "Ovário esquerdo",
    "left_ovary",
    "Guarda os ovócitos dentro de folículos. O folículo grande mostra o ciclo acontecendo, de forma simplificada.",
  ],
  [
    "Ovário direito",
    "right_ovary",
    "A ovulação pode acontecer em qualquer um dos dois ovários. Eles não precisam se revezar.",
  ],
  ["Fímbrias", "fibria", "São as franjas na ponta da tuba. Ajudam a recolher o ovócito que sai do ovário."],
  ["Infundíbulos", "infundibulum", "É a ponta da tuba, em forma de funil, aberta perto do ovário."],
  ["Ampolas uterinas", "ampulla_of_uterine", "É a parte mais larga da tuba. A fecundação costuma acontecer aqui."],
  ["Istmos das tubas", "isthmus_of_fallopian", "É a parte mais estreita da tuba, ligada ao útero."],
  [
    "Útero",
    "uterus|cornua|cervix|uterine_segment|cervical_os",
    "Órgão de músculo onde o bebê se desenvolve. Toque em Isolar para ver a peça sozinha.",
  ],
  ["Fundo uterino", "fundus_of_uterus", "É a parte de cima do útero, acima da entrada das tubas."],
  ["Corpo uterino", "body_of_uterus", "É a parte do meio do útero. O forro de dentro, o endométrio, muda com os hormônios do ovário."],
  ["Colo do útero", "cervix|cervical_os", "É a parte de baixo do útero. Tem um canal que liga o útero à vagina."],
  [
    "Junção cervicovaginal",
    "cervicovaginal",
    "É onde o colo do útero encontra a vagina. Daqui para baixo o canal foi desenhado para estudo.",
  ],
  [
    "Pelve óssea",
    "pubis_compact|ilium_compact|ischium_compact|_sacrum|_coccyx",
    "Anel de ossos que sustenta o tronco e protege os órgãos da pelve.",
  ],
  [
    "Canal vaginal",
    "Flora_vagina",
    "Canal de músculo que vai do colo do útero até fora. Fica atrás da uretra. Foi desenhado para estudo: gire para ver de lado.",
  ],
  [
    "Uretra feminina",
    "Flora_female_urethra",
    "Canal curto que leva a urina da bexiga para fora, na frente da vagina. Foi desenhado para estudo.",
  ],
  [
    "Clitóris e raízes",
    "Flora_clitoral|Flora_crus",
    "Órgão com muitos nervos, ligado ao prazer. Por dentro ele se divide em duas raízes: gire para ver. Foi desenhado para estudo.",
  ],
  [
    "Bulbos do vestíbulo",
    "Flora_vestibular",
    "São duas massas de tecido erétil, uma de cada lado da entrada da vagina. Foram desenhadas para estudo.",
  ],
  ["Pequenos lábios", "Flora_labium_minus", "Dobras finas de pele que protegem a uretra e a entrada da vagina. Foram desenhadas para estudo."],
  [
    "Grandes lábios",
    "Flora_labium_majus",
    "Dobras de pele por fora dos pequenos lábios. A forma varia de pessoa para pessoa. Foram desenhadas para estudo.",
  ],
  ["Lobos mamários", "mammary_lobes", "São as partes da mama que fazem o leite."],
  ["Ductos lactíferos", "lactiferous_ducts", "São os canais que levam o leite até o mamilo."],
  [
    "Ligamentos suspensores",
    "suspensory_ligaments",
    "Faixas de tecido que ajudam a sustentar a mama.",
  ],
];
const more: Record<string, Entry[]> = {
  gut: [
    ["Íleo", "^ileum$", "É a última parte do intestino delgado. O final dele absorve a vitamina B12 e os sais da bile."],
    ["Válvula ileocecal", "ileocecal_valve", "Passagem entre o intestino delgado e o grosso. Controla quanto conteúdo passa."],
    ["Ceco", "^caecum$", "É o começo do intestino grosso, em forma de bolsa."],
    ["Reto", "^rectum and anal canal$", "É o fim do intestino grosso, na frente do sacro. Guarda as fezes por pouco tempo. Os últimos centímetros são o canal anal, que termina no ânus."],
  ],
  lung: [
    [
      "Laringe",
      "arytenoid_cartilage|cricoid_cartilage|thyroid_cartilage|corniculate_cartilage",
      "Caixa de cartilagem entre a garganta e a traqueia. Protege a entrada do ar, e nela ficam as pregas vocais.",
    ],
    [
      "Diafragma",
      "^diaphragm$",
      "É o músculo em forma de cúpula embaixo dos pulmões. Quando ele contrai, a cúpula desce, o peito aumenta e o ar entra.",
    ],
  ],
  lymph: [
    [
      "Tonsilas palatinas",
      "palatine_tonsil",
      "São as amígdalas, uma de cada lado da garganta. Têm tecido de defesa contra germes que entram pela boca.",
    ],
    [
      "Linfonodos poplíteos",
      "Yao_",
      "São filtros da linfa atrás do joelho. O modelo mostra dois, com a cápsula e os vasos.",
    ],
    ["Folículos linfoides", "Yao_follicles", "São grupos de linfócitos B, células de defesa, dentro do linfonodo."],
  ],
  nerve: [
    [
      "Medula espinal cervical",
      "cervical_spinal_cord",
      "É a parte da medula espinal que fica no pescoço. Dela saem nervos para os braços.",
    ],
    ["Medula espinal torácica", "thoracic_spinal_cord", "É a parte da medula espinal que fica no peito. Dela saem nervos para o tronco."],
    [
      "Medula espinal lombar",
      "lumbar_spinal_cord",
      "Dela saem nervos para as pernas. Fica mais alta que as vértebras de mesmo nome, porque a medula espinal é mais curta que a coluna.",
    ],
    [
      "Medula espinal sacral",
      "sacral_spinal_cord",
      "É a ponta de baixo da medula espinal. O modelo mostra só alguns segmentos.",
    ],
    ["Cauda equina", "^cauda equina", "É o feixe de raízes que continua descendo depois do fim da medula espinal. Vai para as pernas, a bexiga e o intestino."],
    [
      "Trato corticoespinal",
      "^corticospinal tract",
      "É o feixe de fibras que leva o comando do córtex motor até a medula espinal. No fim do bulbo, a maior parte cruza de lado: por isso o lado esquerdo do cérebro move o lado direito do corpo. Foi desenhado para estudo, com uma cor para cada lado.",
    ],
    ["Mesencéfalo", "^midbrain", "É a parte de cima do tronco encefálico. Por ele passam os comandos que descem do cérebro."],
    ["Ponte", "^pons", "É a parte do meio do tronco encefálico, entre o mesencéfalo e o bulbo."],
    ["Plexo braquial", "brachial plexus", "É uma rede de nervos que sai da medula espinal no pescoço e passa pela axila. Dela nascem os nervos do braço, como o mediano."],
    ["Nervo tibial", "^tibial nerve", "Continua o ciático atrás do joelho. Comanda a batata da perna e a sola do pé."],
  ],
  vision: [["Pupila", "^lens through pupil", "É a abertura no meio da íris, por onde a luz entra. Parece preta porque dentro do olho é escuro."]],
  bone: [
    [
      "Discos cervicais",
      "^VH_F_intervertebral_disk_of_.*(axis|cervical)",
      "São as almofadas entre as vértebras do pescoço. O primeiro disco fica entre a segunda e a terceira.",
    ],
    [
      "Discos torácicos",
      "^VH_F_intervertebral_disk_of_.*thoracic",
      "São as almofadas entre as vértebras do peito. Gire para ver a curva da coluna.",
    ],
    [
      "Discos lombares",
      "^VH_F_intervertebral_disk_of_(?!sixth).*lumbar",
      "São as almofadas entre as vértebras lombares, as que carregam mais peso.",
    ],
    [
      "Núcleos pulposos",
      "nucleus_pulposus_of_intervertebral_disk_of_(?!sixth_lumbar)",
      "É o miolo do disco, parecido com um gel. Ele amortece o peso.",
    ],
  ],
  kidney: [["Pelves renais", "renal_pelvis", "É um funil que junta a urina dos cálices e continua como ureter."]],
  heart: [
    [
      "Arco da aorta",
      "aortic arch",
      "É a curva da aorta logo depois do coração. Dela saem as artérias da cabeça, do pescoço e dos braços.",
    ],
    [
      "Veia cava superior",
      "^superior vena cava",
      "Traz de volta ao átrio direito o sangue da cabeça, do pescoço, dos braços e do peito.",
    ],
    [
      "Veia cava inferior",
      "^inferior vena cava",
      "Traz de volta ao átrio direito o sangue das pernas e da barriga.",
    ],
    [
      "Artérias pulmonares",
      "^(left|right) pulmonary artery",
      "Levam aos pulmões sangue com pouco oxigênio. São artérias porque saem do coração.",
    ],
    ["Veias pulmonares", "pulmonary vein", "Trazem dos pulmões sangue com muito oxigênio. São veias porque chegam ao coração."],
    ["Veias renais", "renal vein", "Levam o sangue já filtrado dos rins para a veia cava inferior."],
    [
      "Veias hepáticas",
      "^hepatic veins",
      "Levam o sangue do fígado para a veia cava inferior.",
    ],
    [
      "Jugulares internas",
      "^internal jugular vein",
      "Trazem de volta o sangue da cabeça e do pescoço.",
    ],
    [
      "Veias braquiocefálicas",
      "brachiocephalic vein",
      "Juntam o sangue da cabeça e dos braços. As duas se unem e formam a veia cava superior.",
    ],
    ["Veias subclávias", "subclavian vein", "Passam embaixo da clavícula e trazem o sangue dos braços."],
    ["Veias axilares", "^axillary vein", "Passam pela axila. Recebem o sangue do braço e continuam como subclávias."],
    [
      "Veias cefálicas",
      "^cephalic vein",
      "Sobem pelo braço logo embaixo da pele, do lado do polegar, e chegam à veia axilar.",
    ],
    ["Veias basílicas", "^basilic vein", "Sobem pelo braço do lado do dedo mínimo e se juntam às veias fundas."],
    ["Veias braquiais", "^brachial veins", "São as veias fundas do braço. Levam o sangue até a axila."],
    ["Veias radiais", "^radial veins", "São as veias fundas do antebraço, do lado do polegar."],
    ["Veias ulnares", "^ulnar veins", "São as veias fundas do antebraço, do lado do dedo mínimo."],
    ["Veias da mão", "^dorsal venous network of hand", "É a rede de veias que aparece nas costas da mão. Dela nascem as veias cefálica e basílica."],
    ["Veias ilíacas comuns", "^common iliac vein", "Trazem o sangue das pernas e da pelve. As duas se juntam e formam a veia cava inferior."],
    ["Veias ilíacas externas", "^external iliac vein", "São a continuação das veias femorais, depois da virilha."],
    ["Veias femorais", "^femoral vein", "São as veias fundas da coxa."],
    [
      "Safenas magnas",
      "^great saphenous vein",
      "Sobem pelo lado de dentro da perna e da coxa, embaixo da pele, até a veia femoral.",
    ],
    ["Safenas parvas", "^small saphenous vein", "Sobem pela batata da perna, embaixo da pele, até a veia poplítea."],
    [
      "Veias poplíteas",
      "^popliteal vein",
      "Ficam atrás do joelho. Na coxa passam a se chamar femorais.",
    ],
    [
      "Veias tibiais",
      "^(anterior|posterior) tibial veins",
      "São as veias fundas da perna. Os músculos, ao apertar, ajudam o sangue a subir.",
    ],
    ["Arcos venosos do pé", "^dorsal venous arch of foot", "Juntam o sangue que volta dos dedos do pé. Deles nascem as veias safenas."],
    ["Carótidas comuns", "common carotid artery", "Levam sangue à cabeça e ao pescoço. É nelas que se sente o pulso do pescoço."],
    ["Carótidas internas", "^internal carotid artery", "Sobem pelo pescoço e entram no crânio. Levam sangue ao cérebro e aos olhos."],
    ["Carótidas externas", "^external carotid artery", "Levam sangue ao rosto, à boca e ao couro cabeludo."],
    ["Artérias subclávias", "subclavian artery", "Passam embaixo da clavícula e levam sangue aos braços."],
    ["Artérias axilares", "^axillary artery", "São a continuação das subclávias, na axila."],
    ["Artérias braquiais", "^brachial artery", "São as artérias do braço. No cotovelo, cada uma se divide em radial e ulnar."],
    ["Artérias radiais", "^radial artery", "Descem pelo antebraço do lado do polegar. É nelas que se sente o pulso do punho."],
    ["Artérias ulnares", "^ulnar artery", "Descem pelo antebraço do lado do dedo mínimo."],
    ["Artérias da mão", "^(deep|superficial) palmar arch|^(common|proper) palmar digital arteries", "Na palma, a radial e a ulnar se juntam em dois arcos. Deles saem as artérias dos dedos."],
    [
      "Artérias ilíacas",
      "^(external|common) iliac artery",
      "Nascem da divisão da aorta. Um ramo vai para a pelve e o outro para a perna.",
    ],
    ["Artérias femorais", "^femoral artery", "São as artérias da coxa, a continuação das ilíacas externas."],
    ["Artérias poplíteas", "^popliteal artery", "São a continuação das femorais, atrás do joelho."],
    ["Artérias tibiais", "^(anterior|posterior) tibial artery", "Levam sangue à perna e ao pé."],
    ["Artérias do pé", "^dorsalis pedis artery|^(lateral|medial) plantar artery|^plantar arch|^plantar metatarsal arteries|^(common|proper) plantar digital arteries", "Continuam as artérias da perna. Levam sangue à sola e aos dedos do pé."],
    ["Coronárias", "coronary artery|circumflex artery of heart|interventricular artery", "São as artérias do próprio coração. Levam sangue ao músculo dele."],
    [
      "Folhetos valvares",
      "leaflet",
      "São as abas das valvas do coração. Abrem e fecham para o sangue não voltar. Isole para ver melhor.",
    ],
  ],
};
export function livingEntries(p: BodyProgram, isFemale: boolean): BodyProgram["parts"] {
  const add = p.key === "ovary" ? female : (more[p.key] ?? []);
  const entries = p.parts.map((e) => ({ ...e }));
  if (p.key === "nerve") {
    const cord = entries.find((e) => e.name === "Medula espinal");
    if (cord) cord.pattern = "spinal_cord";
  }
  if (p.key === "kidney") {
    for (const part of entries) {
      if (part.name.startsWith("Rim "))
        part.pattern =
          "^VH_F_(kidney_capsule|outer_cortex_of_kidney|renal_pyramid|renal_column|renal_papilla|hilum_of_kidney)_" +
          (part.name.endsWith("esquerdo") ? "L" : "R");
      if (part.name === "Ureteres") part.pattern = "^VH_F_(left|right)_ureter$";
    }
    entries.push(
      {
        name: "Cápsula renal",
        pattern: "kidney_capsule",
        info: "Capa resistente que cobre o rim e ajuda a manter a forma dele.",
      },
      {
        name: "Córtex renal",
        pattern: "outer_cortex_of_kidney",
        info: "É a camada de fora do rim. Aqui ficam os glomérulos, que filtram o sangue.",
      },
      {
        name: "Colunas renais",
        pattern: "renal_column",
        info: "São as partes do córtex que descem entre as pirâmides. Por elas passam vasos de sangue.",
      },
      {
        name: "Pirâmides renais",
        pattern: "renal_pyramid",
        info: "Formam a medula do rim. Os túbulos descem por elas até a ponta, a papila.",
      },
      {
        name: "Papilas renais",
        pattern: "renal_papilla",
        info: "São as pontas das pirâmides. Por elas a urina pinga nos cálices.",
      },
      {
        name: "Cálices menores",
        pattern: "minor_calyx",
        info: "São os copinhos que recebem a urina de cada papila.",
      },
      {
        name: "Cálices maiores",
        pattern: "major_calyx",
        info: "Juntam a urina de vários cálices menores e a levam para a pelve do rim.",
      },
      {
        name: "Hilo renal",
        pattern: "hilum_of_kidney",
        info: "É a entrada do rim, do lado de dentro. Por aqui passam a artéria, a veia e o ureter.",
      },
    );
  }
  if (isFemale && p.key === "kidney") {
    const i = entries.findIndex((e) => e.name === "Bexiga");
    if (i >= 0) entries[i].pattern = "urinary_bladder|ureteral_orifice";
    // The male urethra must not appear in the female profile.
    const u = entries.findIndex((e) => e.name === "Uretra");
    if (u >= 0)
      entries[u] = {
        name: "Uretra feminina",
        pattern: "Flora_female_urethra",
        info: "Canal curto que leva a urina da bexiga para fora, na frente da vagina. Foi desenhado para estudo.",
      };
    entries.push(
      {
        name: "Trígono vesical",
        pattern: "trigone_of_urinary_bladder",
        info: "É um triângulo no fundo da bexiga. Os cantos são as duas entradas dos ureteres e a saída para a uretra.",
      },
      {
        name: "Óstios ureterais",
        pattern: "ureteral_orifice",
        info: "São as duas aberturas por onde a urina entra na bexiga.",
      },
      {
        name: "Colo vesical",
        pattern: "bladder_neck_smooth_muscle",
        info: "É a parte de baixo da bexiga, onde começa a uretra.",
      },
    );
  }
  if (isFemale && p.key === "skin")
    return [
      {
        name: "Superfície corporal",
        pattern: "VH_F_skin",
        info: "É a pele do corpo inteiro. Protege o que está por dentro e ajuda a controlar a temperatura.",
      },
    ];
  return [...entries, ...add.map(([name, pattern, info]) => ({ name, pattern, info }))];
}
export function bodyGroups(p: BodyProgram, entries: BodyProgram["parts"], parts: Part[]) {
  return entries.map((e) => {
    const re = new RegExp(e.pattern, "i");
    return parts.filter(
      (x) =>
        !(p.key === "kidney" && x.id.startsWith("hra-extras:")) &&
        (x.layer === p.layer || x.id.startsWith("hra")) &&
        re.test(x.raw),
    );
  });
}
const organsAround =
  /^(?:stomach|oesophagus|trachea|jejunum|ileum|caecum|rectum and anal canal|duodenum|liver|gallbladder|pancreas|spleen|urinary bladder|thyroid gland|tongue|right atrium|left atrium|right ventricle|left ventricle|pulmonary trunk|aortic arch|ascending aorta|thoracic aorta|abdominal aorta|superior vena cava)$|^kidney[.]|^ureter[.]|lobe of (?:left|right) lung|^\w+ colon$|^inferior vena cava/i;
/** Vizinhos que só aparecem num sistema, em vulto, para as peças dele não boiarem: o cérebro em volta do córtex motor, o branco do olho, os ossos atrás dos músculos. */
export const brainAround = /gyr(?:us|i)\b|lobule|cuneus|vermis|^pons|^midbrain|^(?:lingula|tonsil) of cerebellum|^corpus callosum/i;
/** Peça de trás do corpo: vista de frente, só aparece pela beirada e não leva nome. */
export const rearPiece = /gastrocnemius/i;
/** O contrário: músculo da frente, que por trás só se vê entre os ossos. */
export const frontPiece = /pectoralis major|rectus (?:abdominis|femoris)|tibialis anterior/i;
/** Como mostrar o olho: a córnea de lado, a pupila de frente e o que fica por dentro com o olho aberto. */
export function eyePose(raws: string[]): "lado" | "frente" | "corte" {
  if (raws.some((raw) => /^(?:lens[.]|retina)/i.test(raw))) return "corte";
  return raws.length && raws.every((raw) => /^cornea/i.test(raw)) ? "lado" : "frente";
}
const neighbours: Record<string, RegExp> = {
  nerve: brainAround,
  vision: /^optic tract/i,
  muscle:
    /^(?:clavicle|scapula|humerus|ulna|radius|hip bone|sacrum|coccyx|femur|patella|tibia|fibula|calcaneus|talus|atlas|axis|vertebra [ctl]\d+)\b|^\w+ rib(?:[.]|$)|^costal cartilage|sternum$|metacarpal bone|metatarsal bone|phalanx of/i,
};
let system = "";
/** O sistema que está na tela, para saber quais vizinhos mostrar. */
export const setNeighbours = (key: string) => { system = key; };
export const contextOrgan = { test: (raw: string) => organsAround.test(raw) || !!neighbours[system]?.test(raw) };
/** O tubo digestório inteiro vem do Z-Anatomy. As peças do HRA ficam por cima dele: só aparecem ampliadas ou isoladas. */
export const doubledGut = /^VH_F_.*(?:colon|caecum|rectum|ileum|appendix|ileocecal|duoden)/i;
export const femaleContext =
  /ovary|uterine_tube|fallopian_tube|uterus|cervix|urinary_bladder|mammary_lobes|lactiferous_ducts/i;
export function tissueTint(raw: string) {
  if (/umbilical_artery/.test(raw)) return "#416ca6";
  if (/umbilical_vein/.test(raw)) return "#d24443";
  if (/placenta_vessels|renal_pyramid/.test(raw)) return "#9e3c4a";
  if (/spinal_cord|calyx|ureter|papilla|nucleus_pulposus/.test(raw)) return "#edc58c";
  if (/intervertebral_disk/.test(raw)) return "#9aafbb";
  if (/ovary|lactiferous|renal_pelvis|ileocecal/.test(raw)) return "#ebb77b";
  if (/uterus|uterine|fallopian|cervix|cornua/.test(raw)) return "#ca656e";
  if (/_cartilage|_compact_bone|_sacrum|_coccyx/.test(raw)) return "#e8d7be";
  if (/mammary|tonsil|Yao/.test(raw)) return "#c4899c";
  if (/urinary_bladder/.test(raw)) return "#ca916e";
  if (/kidney|spleen/i.test(raw)) return "#8d3c44";
  return "#b56e5c";
}
