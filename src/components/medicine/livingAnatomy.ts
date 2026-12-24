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
  view: BodyView;
};
type Entry = [string, string, string];
const female: Entry[] = [
  [
    "Ovário esquerdo",
    "left_ovary",
    "Contém folículos em diferentes estágios. O folículo ampliado é um marcador didático do ciclo.",
  ],
  [
    "Ovário direito",
    "right_ovary",
    "A ovulação pode ocorrer em qualquer um dos ovários. A alternância não é obrigatória.",
  ],
  ["Fímbrias", "fibria", "Projeções próximas aos ovários ajudam a captar o ovócito."],
  ["Infundíbulos", "infundibulum", "Extremidades em funil das tubas, abertas para a cavidade peritoneal."],
  ["Ampolas uterinas", "ampulla_of_uterine", "A porção mais larga da tuba é o local habitual de fecundação."],
  ["Istmos das tubas", "isthmus_of_fallopian", "O trecho mais estreito conduz ao útero."],
  [
    "Útero",
    "uterus|cornua|cervix|uterine_segment|cervical_os",
    "O corpo muscular envolve a cavidade uterina. Use Isolar para examinar o conjunto.",
  ],
  ["Fundo uterino", "fundus_of_uterus", "É a cúpula acima das entradas das tubas."],
  ["Corpo uterino", "body_of_uterus", "O endométrio reveste a cavidade e responde aos hormônios ovarianos."],
  ["Colo do útero", "cervix|cervical_os", "O canal cervical liga a cavidade do útero à vagina."],
  [
    "Junção cervicovaginal",
    "cervicovaginal",
    "Transição entre o colo uterino e a vagina. O canal abaixo desta junção é uma reconstrução didática.",
  ],
  [
    "Pelve óssea",
    "pubis_compact|ilium_compact|ischium_compact|_sacrum|_coccyx",
    "O anel pélvico dá suporte e delimita a região em torno das vísceras.",
  ],
  [
    "Canal vaginal",
    "Flora_vagina",
    "Reconstrução didática. O canal segue do colo até o vestíbulo, atrás da uretra. Gire para a vista lateral.",
  ],
  [
    "Uretra feminina",
    "Flora_female_urethra",
    "Reconstrução didática. Canal curto entre a bexiga e o vestíbulo, anterior à vagina.",
  ],
  [
    "Clitóris e raízes",
    "Flora_clitoral|Flora_crus",
    "Reconstrução didática do corpo e das duas raízes. Observe como divergem lateralmente.",
  ],
  [
    "Bulbos do vestíbulo",
    "Flora_vestibular",
    "Reconstrução didática. Estruturas pares de tecido erétil laterais ao vestíbulo.",
  ],
  ["Pequenos lábios", "Flora_labium_minus", "Reconstrução didática das pregas que delimitam o vestíbulo."],
  [
    "Grandes lábios",
    "Flora_labium_majus",
    "Reconstrução didática das pregas externas. A forma varia entre pessoas.",
  ],
  ["Lobos mamários", "mammary_lobes", "As unidades secretoras drenam para um sistema de ductos."],
  ["Ductos lactíferos", "lactiferous_ducts", "Conduzem a secreção em direção à papila mamária."],
  [
    "Ligamentos suspensores",
    "suspensory_ligaments",
    "Septos de tecido conjuntivo participam da sustentação da mama.",
  ],
];
const more: Record<string, Entry[]> = {
  gut: [
    ["Íleo", "_ileum", "O segmento terminal participa da absorção de sais biliares e vitamina B12."],
    ["Valva ileocecal", "ileocecal_valve", "Transição entre íleo e ceco."],
    ["Ceco", "_caecum", "Porção inicial do intestino grosso."],
    ["Reto", "_rectum", "Recebe o conteúdo do sigmoide antes da evacuação."],
  ],
  lung: [
    [
      "Laringe",
      "arytenoid_cartilage|cricoid_cartilage|thyroid_cartilage|corniculate_cartilage",
      "O arcabouço cartilaginoso protege a entrada da via aérea e participa da produção da voz.",
    ],
  ],
  lymph: [
    [
      "Tonsilas palatinas",
      "palatine_tonsil",
      "Tecido linfoide na orofaringe, próximo à entrada dos tratos respiratório e digestório.",
    ],
    [
      "Linfonodos poplíteos",
      "Yao_",
      "O modelo traz dois exemplos na região posterior dos joelhos, com cápsula e vasos.",
    ],
    ["Folículos linfoides", "Yao_follicles", "Regiões do córtex do linfonodo ricas em linfócitos B."],
  ],
  nerve: [
    [
      "Medula cervical",
      "cervical_spinal_cord",
      "Identifique os segmentos cervicais. O nível de um segmento medular e o da vértebra de mesmo número podem divergir.",
    ],
    ["Medula torácica", "thoracic_spinal_cord", "Compare a série torácica com os segmentos cervicais e lombares."],
    [
      "Medula lombar",
      "lumbar_spinal_cord",
      "Localize a região que dá origem a raízes lombares. A raiz percorre uma distância até o forame de saída.",
    ],
    [
      "Medula sacral",
      "sacral_spinal_cord",
      "Os segmentos sacrais ficam na extremidade caudal da medula. A peça inclui uma seleção desses segmentos.",
    ],
  ],
  bone: [
    [
      "Discos cervicais",
      "^VH_F_intervertebral_disk_of_.*(axis|cervical)",
      "Comece entre C2 e C3. Observe os discos em vista lateral.",
    ],
    [
      "Discos torácicos",
      "^VH_F_intervertebral_disk_of_.*thoracic",
      "Gire a coluna para comparar sua curvatura com a da região cervical.",
    ],
    [
      "Discos lombares",
      "^VH_F_intervertebral_disk_of_.*lumbar",
      "Aproxime e faça um corte frontal para localizar a porção central de cada disco.",
    ],
    [
      "Núcleos pulposos",
      "nucleus_pulposus",
      "O centro do disco distribui carga sob compressão. Compare o núcleo com os limites do disco.",
    ],
  ],
  kidney: [["Pelves renais", "renal_pelvis", "Reúnem urina dos cálices e se continuam nos ureteres."]],
  heart: [
    [
      "Arco da aorta",
      "aortic arch",
      "Conecta a aorta ascendente à descendente e emite ramos para cabeça, pescoço e membros superiores.",
    ],
    [
      "Veia cava superior",
      "^superior vena cava",
      "Recebe as veias braquiocefálicas. O sangue da cabeça, pescoço e membros superiores retorna ao átrio direito.",
    ],
    [
      "Veia cava inferior",
      "^inferior vena cava",
      "Recebe o retorno da região abaixo do diafragma e chega ao átrio direito.",
    ],
    [
      "Artérias pulmonares",
      "^(left|right) pulmonary artery",
      "Transportam sangue menos oxigenado aos pulmões. A classificação como artéria depende da saída do coração.",
    ],
    ["Veias pulmonares", "pulmonary vein", "Trazem sangue mais oxigenado dos pulmões ao átrio esquerdo."],
    ["Veias renais", "renal vein", "Conduzem o sangue dos rins à veia cava inferior."],
    [
      "Veias hepáticas",
      "^hepatic veins",
      "Drenam o fígado para a cava inferior. A veia porta leva sangue ao fígado.",
    ],
    [
      "Jugulares internas",
      "^internal jugular vein",
      "Drenam a cabeça e o pescoço. Unem-se às subclávias para formar as braquiocefálicas.",
    ],
    [
      "Veias braquiocefálicas",
      "brachiocephalic vein",
      "Reúnem o retorno venoso da cabeça e dos membros superiores em direção à cava superior.",
    ],
    ["Veias subclávias", "subclavian vein", "Continuação das veias axilares junto à primeira costela."],
    ["Veias axilares", "^axillary vein", "Recebem o sangue do braço e continuam como subclávias."],
    [
      "Veias cefálicas",
      "^cephalic vein",
      "Via superficial lateral do membro superior, com drenagem habitual para a veia axilar.",
    ],
    ["Veias basílicas", "^basilic vein", "Via superficial medial que se une às veias profundas do braço."],
    ["Veias braquiais", "^brachial veins", "Retorno profundo do braço em direção à axila."],
    ["Veias radiais", "^radial veins", "Drenam a porção lateral do antebraço."],
    ["Veias ulnares", "^ulnar veins", "Drenam a porção medial do antebraço."],
    ["Veias ilíacas comuns", "^common iliac vein", "A união das duas veias ilíacas comuns forma a cava inferior."],
    ["Veias ilíacas externas", "^external iliac vein", "Continuação das femorais acima do ligamento inguinal."],
    ["Veias femorais", "^femoral vein", "Retorno profundo da coxa. Recebem as safenas magnas."],
    [
      "Safenas magnas",
      "^great saphenous vein",
      "Veias superficiais da face medial dos membros inferiores que desembocam nas femorais.",
    ],
    ["Safenas parvas", "^small saphenous vein", "Sobem pela panturrilha e geralmente desembocam nas poplíteas."],
    [
      "Veias poplíteas",
      "^popliteal vein",
      "Localize atrás do joelho. Continuam como femorais após o hiato dos adutores.",
    ],
    [
      "Veias tibiais",
      "^(anterior|posterior) tibial veins",
      "Retorno profundo da perna. A contração dos músculos ajuda o sangue a subir.",
    ],
    ["Carótidas comuns", "common carotid artery", "Levam sangue à cabeça e ao pescoço."],
    ["Artérias subclávias", "subclavian artery", "Conduzem sangue em direção aos membros superiores."],
    ["Artérias axilares", "^axillary artery", "Continuação das subclávias em direção ao braço."],
    ["Artérias braquiais", "^brachial artery", "Principais artérias do braço. Dividem-se em radial e ulnar."],
    ["Artérias radiais", "^radial artery", "Seguem em direção ao lado do polegar."],
    ["Artérias ulnares", "^ulnar artery", "Seguem em direção ao lado do dedo mínimo."],
    [
      "Artérias ilíacas",
      "^(external|common) iliac artery",
      "As comuns se dividem em internas e externas. As externas seguem para os membros inferiores.",
    ],
    ["Artérias femorais", "^femoral artery", "Continuação das ilíacas externas na coxa."],
    ["Artérias poplíteas", "^popliteal artery", "Continuação das femorais na região posterior do joelho."],
    ["Artérias tibiais", "^(anterior|posterior) tibial artery", "Distribuem sangue pela perna em direção ao pé."],
    ["Coronárias", "coronary artery|circumflex artery of heart|interventricular artery", "A rede coronária irriga o miocárdio."],
    [
      "Folhetos valvares",
      "leaflet",
      "Alguns folhetos estão segmentados individualmente. Isole o grupo para visualizar.",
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
        info: "Camada fibrosa que recobre o rim. Isole para examinar o contorno.",
      },
      {
        name: "Córtex renal",
        pattern: "outer_cortex_of_kidney",
        info: "Abriga os corpúsculos renais onde começa a filtração. O corte frontal expõe sua relação com as pirâmides.",
      },
      {
        name: "Colunas renais",
        pattern: "renal_column",
        info: "Prolongamentos de tecido cortical que separam as pirâmides medulares.",
      },
      {
        name: "Pirâmides renais",
        pattern: "renal_pyramid",
        info: "Observe a base voltada para o córtex e o ápice dirigido a um cálice menor. Os ductos coletores convergem para a papila.",
      },
      {
        name: "Papilas renais",
        pattern: "renal_papilla",
        info: "A urina sai pelos ductos papilares e chega aos cálices menores.",
      },
      {
        name: "Cálices menores",
        pattern: "minor_calyx",
        info: "Acompanhe o contorno de cada cálice ao redor da papila.",
      },
      {
        name: "Cálices maiores",
        pattern: "major_calyx",
        info: "Recebem a drenagem dos cálices menores e convergem para a pelve renal.",
      },
      {
        name: "Hilo renal",
        pattern: "hilum_of_kidney",
        info: "Região medial onde passam vasos e a via coletora. Compare os dois lados girando o modelo.",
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
        info: "Reconstrução didática do trajeto entre colo vesical e vestíbulo.",
      };
    entries.push(
      {
        name: "Trígono vesical",
        pattern: "trigone_of_urinary_bladder",
        info: "Localize a região triangular na base da bexiga. Compare com os dois óstios dos ureteres.",
      },
      {
        name: "Óstios ureterais",
        pattern: "ureteral_orifice",
        info: "Observe as duas aberturas de entrada dos ureteres na bexiga.",
      },
      {
        name: "Colo vesical",
        pattern: "bladder_neck_smooth_muscle",
        info: "Porção inferior da bexiga. O modelo mostra a musculatura do colo.",
      },
    );
  }
  if (isFemale && p.key === "skin")
    return [
      {
        name: "Superfície corporal",
        pattern: "VH_F_skin",
        info: "Superfície feminina do Visible Human. Aumente a transparência para investigar o interior.",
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
export const contextOrgan =
  /^(?:stomach|oesophagus|trachea|jejunum|duodenum|liver|gallbladder|pancreas|spleen|urinary bladder|thyroid gland|tongue|right atrium|left atrium|right ventricle|left ventricle|pulmonary trunk|aortic arch|ascending aorta|thoracic aorta|abdominal aorta|superior vena cava)$|^kidney[.]|^ureter[.]|lobe of (?:left|right) lung|^\w+ colon$|^inferior vena cava/i;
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
