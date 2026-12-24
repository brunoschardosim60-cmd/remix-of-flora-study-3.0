import { repairAnatomyName } from "./anatomyNameRepair";
import { anatomyTerm, withSide } from "./anatomyTerms";

/**
 * Tradução dos nomes das malhas 3D (Z-Anatomy, Vayu, HRA) para o português.
 * Usada pelo atlas, pelo corpo em ação e pelo laboratório.
 */
type DenseAnatomyLayer = "muscular" | "skeletal" | "vascular" | "nervous";

const anatomyNameDictionary: Record<string, string> = {
  "branches of right coronary artery": "Ramos da artéria coronária direita",
  "nasal septal arterial network": "Rede arterial do septo nasal",
  "thoracic skeleton": "Esqueleto torácico",
  "bones of thorax": "Ossos do tórax",
  "true ribs": "Costelas verdadeiras",
  "false ribs": "Costelas falsas",
  "floating ribs": "Costelas flutuantes",
  ribs: "Costelas",
  heart: "Coração",
  brain: "Encéfalo",
  cerebrum: "Cérebro",
  cerebellum: "Cerebelo",
  "spinal cord": "Medula espinal",
  stomach: "Estômago",
  liver: "Fígado",
  pancreas: "Pâncreas",
  spleen: "Baço",
  "urinary bladder": "Bexiga urinária",
  prostate: "Próstata",
  testis: "Testículo",
  uterus: "Útero",
  ovary: "Ovário",
  trachea: "Traqueia",
  epiglottis: "Epiglote",
  pleura: "Pleura",
  esophagus: "Esôfago",
  gallbladder: "Vesícula biliar",
  duodenum: "Duodeno",
  jejunum: "Jejuno",
  ileum: "Íleo",
  rectum: "Reto",
  "pituitary gland": "Hipófise",
  "pineal gland": "Glândula pineal",
  "thyroid gland": "Glândula tireoide",
  "seminal gland": "Vesícula seminal",
  "abdominal aorta": "Aorta abdominal",
  "ascending aorta": "Aorta ascendente",
  "thoracic aorta": "Aorta torácica",
  "aortic arch": "Arco da aorta",
  "corpus cavernosum of penis": "Corpo cavernoso do pênis",
  "corpus spongiosum of penis": "Corpo esponjoso do pênis",
  "glans penis": "Glande do pênis",
  "central canal": "Canal central",
  "soft palate": "Palato mole",
  "uvula of palate": "Úvula palatina",
  "greater omentum": "Omento maior",
  "lesser omentum": "Omento menor",
  "vermiform appendix": "Apêndice vermiforme",
  "mucosa of stomach": "Mucosa do estômago",
  "mucosa of nasal cavity": "Mucosa da cavidade nasal",
  "inferior vena cava abdominal part": "Parte abdominal da veia cava inferior",
  "inferior vena cava thoracic part": "Parte torácica da veia cava inferior",
  "superior vena cava": "Veia cava superior",
  "inferior vena cava": "Veia cava inferior",
  "brachiocephalic trunk": "Tronco braquiocefálico",
  "portal vein": "Veia porta",
  "basilar artery": "Artéria basilar",
  "sciatic nerve": "Nervo isquiático",
  "medulla oblongata": "Bulbo",
  midbrain: "Mesencéfalo",
  pons: "Ponte",
  thalamus: "Tálamo",
  hypothalamus: "Hipotálamo",
  hippocampus: "Hipocampo",
  putamen: "Putâmen",
  cochlea: "Cóclea",
  vestibule: "Vestíbulo",
  nasopharynx: "Nasofaringe",
  oropharynx: "Orofaringe",
  laryngopharynx: "Laringofaringe",
  adenohypophysis: "Adeno-hipófise",
  neurohypophysis: "Neuro-hipófise",
  "ductus deferens": "Ducto deferente",
  epididymis: "Epidídimo",
  "renal pelvis": "Pelve renal",
  "meso appendix": "Mesoapêndice",
  "cingulate gyrus posteroventral part": "Parte posteroventral do giro do cíngulo",
  "olfactory bulb": "Bulbo olfatório",
  "piriform region": "Região piriforme",
  "porta hepatis": "Porta do fígado",
  "ligamentum venosum": "Ligamento venoso",
  "superomedial segment 1": "Segmento I superomedial",
  "inferior nasal concha bone": "Osso da concha nasal inferior",
  "tendon sheath": "Bainha tendínea",
  "common tendon sheath": "Bainha tendínea comum",
  "plantar tendon sheath": "Bainha tendínea plantar",
  "fibrous sheath": "Bainha fibrosa",
};

const anatomyWordDictionary: Record<string, string> = {
  bifurcation: "bifurcação", artery: "artéria", arteries: "artérias", vein: "veia", veins: "veias",
  bone: "osso", bones: "ossos", tendon: "tendão", tendons: "tendões", sheath: "bainha", sheaths: "bainhas", muscles: "músculos",
  rib: "costela", ribs: "costelas", sternum: "esterno", vertebra: "vértebra", vertebrae: "vértebras", skeleton: "esqueleto", thorax: "tórax",
  true: "verdadeiro", false: "falso", floating: "flutuante", system: "sistema", systems: "sistemas", organ: "órgão", organs: "órgãos",
  scapula: "escápula", clavicle: "clavícula", humerus: "úmero", radius: "rádio", ulna: "ulna",
  femur: "fêmur", tibia: "tíbia", fibula: "fíbula", patella: "patela",
  fibrous: "fibroso", digit: "dedo", digits: "dedos", extensor: "extensor", flexor: "flexor",
  tibialis: "tibial", fibularis: "fibular", hallucis: "do hálux", digitorum: "dos dedos", longus: "longo",
  brevis: "curto", carpi: "do carpo", ulnaris: "ulnar", radialis: "radial", cruciform: "cruciforme",
  deltoid: "deltoide", pectoralis: "peitoral", biceps: "bíceps", triceps: "tríceps", abdominis: "abdominal",
  gluteus: "glúteo", maximus: "máximo", medius: "médio", quadriceps: "quadríceps",
  gastrocnemius: "gastrocnêmio", soleus: "sóleo", trapezius: "trapézio", latissimus: "latíssimo", dorsi: "do dorso",
  nerve: "nervo", nerves: "nervos", branch: "ramo", branches: "ramos", trunk: "tronco", root: "raiz", roots: "raízes",
  plexus: "plexo", ganglion: "gânglio", division: "divisão", part: "parte", segment: "segmento", leaflet: "folheto",
  valve: "valva", arch: "arco", sinus: "seio", canal: "canal", tract: "trato", nucleus: "núcleo", nuclei: "núcleos",
  gyrus: "giro", gyri: "giros", sulcus: "sulco", sulci: "sulcos", lobe: "lobo", lobule: "lóbulo", peduncle: "pedúnculo",
  gland: "glândula", glands: "glândulas", duct: "ducto", bronchus: "brônquio", lung: "pulmão", kidney: "rim",
  liver: "fígado", heart: "coração", muscle: "músculo", body: "corpo", cord: "cordão", eyeball: "bulbo ocular",
  ventricle: "ventrículo", foot: "pé", hand: "mão", palate: "palato", tongue: "língua", gingiva: "gengiva",
  superior: "superior", inferior: "inferior", upper: "superior", lower: "inferior",
  anterior: "anterior", posterior: "posterior", medial: "medial", lateral: "lateral",
  internal: "interno", external: "externo", common: "comum", deep: "profundo", superficial: "superficial", middle: "médio",
  central: "central", proper: "próprio", long: "longo", free: "livre", accessory: "acessório", ascending: "ascendente",
  descending: "descendente", communicating: "comunicante", perforating: "perfurante", circumflex: "circunflexo",
  segmental: "segmentar", lobar: "lobar", basal: "basal", apical: "apical", lingular: "lingular", septal: "septal",
  pulmonary: "pulmonar", coronary: "coronário", cardiac: "cardíaco", cerebral: "cerebral", cerebellar: "cerebelar",
  spinal: "espinal", brachial: "braquial", femoral: "femoral", ulnar: "ulnar", radial: "radial", tibial: "tibial",
  fibular: "fibular", axillary: "axilar", iliac: "ilíaco", renal: "renal", hepatic: "hepático", mesenteric: "mesentérico",
  carotid: "carótido", subclavian: "subclávio", intercostal: "intercostal", thoracic: "torácico", lumbar: "lombar",
  phrenic: "frênico", suprarenal: "suprarrenal", epigastric: "epigástrico", gluteal: "glúteo", pudendal: "pudendo",
  plantar: "plantar", dorsal: "dorsal", palmar: "palmar", digital: "digital", cutaneous: "cutâneo", collateral: "colateral",
  genicular: "genicular", interosseous: "interósseo", metatarsal: "metatarsal", saphenous: "safeno", venous: "venoso",
  facial: "facial", mental: "mentoniano", mandibular: "mandibular", maxillary: "maxilar", ophthalmic: "oftálmico",
  meningeal: "meníngeo", lacrimal: "lacrimal", optic: "óptico", oculomotor: "oculomotor", trigeminal: "trigêmeo",
  vestibular: "vestibular", cochlear: "coclear", vagus: "vago", hypoglossal: "hipoglosso", abducens: "abducente",
  trochlear: "troclear", olfactory: "olfatório", lingual: "lingual", cervical: "cervical", temporal: "temporal",
  frontal: "frontal", parietal: "parietal", occipital: "occipital", orbital: "orbitário", cingulate: "cingulado",
  precentral: "pré-central", postcentral: "pós-central", transverse: "transverso", colic: "cólico", ileocolic: "ileocólico",
  testicular: "testicular", muscular: "muscular", parotid: "parótido", sublingual: "sublingual", submandibular: "submandibular",
  pancreatic: "pancreático", bile: "biliar", urinary: "urinário", pineal: "pineal", thyroid: "tireóideo",
  parathyroid: "paratireóideo", seminal: "seminal", nasal: "nasal", cavity: "cavidade", right: "direito", left: "esquerdo",
  iliolumbar: "iliolombar", labial: "labial", alveolar: "alveolar", ethmoidal: "etmoidal", humeral: "umeral",
  penis: "pênis", angular: "angular", basilar: "basilar", carpal: "carpal", retromandibular: "retromandibular",
  jugular: "jugular", median: "mediano", subcostal: "subcostal", intrarenal: "intrarrenal", sigmoid: "sigmoide",
  submental: "submentoniano", sphenopalatine: "esfenopalatino", ciliary: "ciliar", callosomarginal: "calosomarginal",
  striate: "estriado", pontine: "pontino", vertebral: "vertebral", musculophrenic: "musculofrênico",
  suprascapular: "supraescapular", acromial: "acromial", thoracodorsal: "toracodorsal", metacarpal: "metacarpal",
  anastomosis: "anastomose", recurrent: "recorrente", calcaneal: "calcâneo", popliteal: "poplíteo",
  petrosal: "petroso", scapular: "escapular", subscapular: "subescapular", palatine: "palatino",
  papillary: "papilar", great: "magno", brachiocephalic: "braquiocefálico", aorta: "aorta", sacral: "sacral",
  azygos: "ázigos", vena: "veia", cava: "cava", atrioventricular: "atrioventricular", semilunar: "semilunar",
  interventricular: "interventricular", splenic: "esplênico", pancreaticoduodenal: "pancreatoduodenal",
  abdominal: "abdominal", pharyngeal: "faríngeo", mylohyoid: "milo-hióideo", pterygoid: "pterigóideo",
  retinal: "retiniano", supratrochlear: "supratroclear", pericallosal: "pericaloso", orbitofrontal: "orbitofrontal",
  proximal: "proximal", distal: "distal", insular: "insular", prefrontal: "pré-frontal", frontobasal: "frontobasal",
  arterial: "arterial", thyrocervical: "tireocervical", first: "primeiro", second: "segundo", third: "terceiro",
  fourth: "quarto", fifth: "quinto", sixth: "sexto", seventh: "sétimo", eighth: "oitavo", ninth: "nono",
  tenth: "décimo", eleventh: "décimo primeiro", twelfth: "décimo segundo",
  costocervical: "costocervical", pectoral: "peitoral", arcuate: "arqueado", dorsalis: "dorsal", pedis: "do pé",
  tarsal: "tarsal", patellar: "patelar", auricular: "auricular", sagittal: "sagital", network: "rede",
  cephalic: "cefálico", cubital: "cubital", antebrachial: "antebraquial", basilic: "basílico",
  intercapitular: "intercapitular", small: "pequeno", gastro: "gástrico", omental: "omental",
  supreme: "supremo", intercavernous: "intercavernoso", buccal: "bucal", infra: "infra", greater: "maior",
  obturator: "obturatório", atrium: "átrio", cavernous: "cavernoso", coeliac: "celíaco", gastric: "gástrico",
  gastroduodenal: "gastroduodenal", portal: "porta", anorectal: "anorretal", sural: "sural",
  genitofemoral: "genitofemoral", sympathetic: "simpático", vermis: "vérmis", occipitotemporal: "occipitotemporal",
  fasciculus: "fascículo", forearm: "antebraço", medulla: "bulbo", oblongata: "oblongo", salivatory: "salivatório",
  motor: "motor", quadrangular: "quadrangular", flocculus: "flóculo", stria: "estria", paracentral: "paracentral",
  insula: "ínsula", proprius: "próprio", intermediate: "intermediário", midbrain: "mesencéfalo", gracile: "grácil",
  geniculate: "geniculado", commissure: "comissura", pole: "polo", white: "branca", matter: "substância",
  chorda: "corda", tympani: "do tímpano", vestibulocochlear: "vestibulococlear", glossopharyngeal: "glossofaríngeo",
  musculocutaneous: "musculocutâneo", iliohypogastric: "ílio-hipogástrico", inguinal: "inguinal",
  infrapatellar: "infrapatelar", crural: "crural", genital: "genital", sciatic: "isquiático", piriformis: "piriforme",
  quadratus: "quadrado", femoris: "femoral", olive: "oliva", pyramid: "pirâmide", ambiguus: "ambíguo",
  solitary: "solitário", colliculus: "colículo", pons: "ponte", biventral: "biventral", tonsil: "tonsila",
  chiasm: "quiasma", thalamus: "tálamo", caudate: "caudado", putamen: "putâmen", globus: "globo",
  pallidus: "pálido", lentiform: "lentiforme", opercular: "opercular", subcentral: "subcentral",
  circular: "circular", hippocampus: "hipocampo", calcarine: "calcarino", cuneus: "cúneo", precuneus: "pré-cúneo",
  intraparietal: "intraparietal", supramarginal: "supramarginal", parahippocampal: "para-hipocampal",
  terminalis: "terminal", fornix: "fórnix", telencephalon: "telencéfalo", tentorium: "tentório", cerebelli: "do cerebelo",
  choroid: "coroide", horn: "corno", corticospinal: "corticoespinal", vestibulospinal: "vestibuloespinal",
  reticulospinal: "reticuloespinal", spinothalamic: "espinotalâmico", spinocerebellar: "espinocerebelar",
  ganglia: "gânglios", sensory: "sensitivo", tympanic: "timpânico", membrane: "membrana", cochlea: "cóclea",
  vestibule: "vestíbulo", auditory: "auditivo", tube: "tuba", canaliculus: "canalículo", suspensory: "suspensor",
  ligament: "ligamento", chamber: "câmara", zonular: "zonular", colon: "cólon", taenia: "tênia",
  ureter: "ureter", ductus: "ducto", deferens: "deferente", ejaculatory: "ejaculatório", omentum: "omento",
  appendix: "apêndice", corpus: "corpo", testis: "testículo", pelvis: "pelve", oesophagus: "esôfago",
  jejunum: "jejuno", urethra: "uretra", anteromedial: "anteromedial", lesser: "menor", mesocolon: "mesocolo",
  mesocolic: "mesocólico", vermiform: "vermiforme", duodenum: "duodeno", circle: "círculo", stomach: "estômago",
  gallbladder: "vesícula biliar", laryngopharynx: "laringofaringe", nasopharynx: "nasofaringe", oropharynx: "orofaringe",
  pharynx: "faringe", uvula: "úvula", pancreas: "pâncreas", adenohypophysis: "adeno-hipófise",
  neurohypophysis: "neuro-hipófise", cavernosum: "cavernoso", spongiosum: "esponjoso", glans: "glande",
  prostate: "próstata", epiglottis: "epiglote", mucosa: "mucosa", trachea: "traqueia", pleura: "pleura",
  bladder: "bexiga", main: "principal", appendicular: "apendicular", amygdaloid: "amigdaloide",
  aqueduct: "aqueduto", cornea: "córnea", callosum: "caloso", cuneate: "cuneiforme", dura: "dura-máter",
  process: "processo", hippocampal: "hipocampal", straight: "reto", frontomarginal: "frontomarginal",
  frontopolar: "frontopolar", posteroventral: "posteroventral", rectus: "reto",
  amygdala: "amígdala", ampulla: "ampola",
  bulb: "bulbo", region: "região", area: "área", cortex: "córtex", complex: "complexo", group: "grupo",
  head: "cabeça", tail: "cauda", accumbens: "accumbens", forebrain: "prosencéfalo", hindbrain: "rombencéfalo",
  claustrum: "claustro", habenular: "habenular",
  zona: "zona", incerta: "incerta", supraoptic: "supraóptica", preoptic: "pré-óptica", tuberal: "tuberal",
  mammillothalamic: "mamilotalâmico", ventricular: "ventricular",
  agranular: "agranular", operculum: "opérculo", planum: "plano", polare: "polar",
  fusiform: "fusiforme", subcallosal: "subcaloso",
  ambiens: "ambiente", perirhinal: "perirrinal", pretectal: "pré-tectal", substantia: "substância", nigra: "negra",
  tegmentum: "tegmento", pyramidal: "piramidal", radiation: "radiação",
  subthalamic: "subtalâmico", mammillary: "mamilar", bronchopulmonary: "broncopulmonar", hilum: "hilo",
  cartilage: "cartilagem", tertiary: "terciário", lingula: "língula", impression: "impressão", capsule: "cápsula",
  bare: "nua", diaphragmatic: "diafragmática", surface: "superfície", quadrate: "quadrado",
  falciform: "falciforme", round: "redondo", outer: "externo", column: "coluna",
  esophageal: "esofágico", hepataduodenal: "hepatoduodenal",
  thoraco: "toraco", iliacus: "ilíaco", short: "curto", supra: "supra", temporo: "temporo", parieto: "parieto",
  hemi: "hemi", apicoposterior: "apicoposterior", inferolateral: "inferolateral", aortic: "aórtico", ileal: "ileal",
  marginal: "marginal", non: "não", ant: "anterior", lat: "lateral", fis: "fissura", post: "posterior",
  cerebellum: "cerebelo", base: "base", red: "vermelho", wing: "asa", medullaris: "medular", thalami: "do tálamo",
  shaped: "formato", fibres: "fibras", iris: "íris", lens: "cristalino", vitreous: "vítreo", retina: "retina",
  sclera: "esclera", cauda: "cauda", equina: "equina", interpeduncular: "interpeduncular",
  fossa: "fossa", culmen: "cúlmen", declive: "declive", folium: "fólio", nodule: "nódulo",
  pyramis: "pirâmide", tuber: "túber", habenula: "habênula", mamillary: "mamilar",
  horizont: "horizontal", vertical: "vertical", subparietal: "subparietal",
  interm: "intermediário", prim: "primário", lunate: "semilunar", plane: "plano", septum: "septo",
  pellucidum: "pelúcido", falx: "foice", cerebri: "do cérebro", intermediolateral: "intermediolateral",
  intermediomedial: "intermediomedial", substance: "substância", reticular: "reticular", tectospinal: "tectoespinal",
  spinotectal: "espinotectal", rubrospinal: "rubroespinal", posterolateral: "posterolateral", sac: "saco",
  nasolacrimal: "nasolacrimal", soft: "mole",
  to: "para", and: "e", the: "o",
};

const anatomyHeadNouns: Record<string, { translated: string; gender: "m" | "f"; plural?: boolean }> = {
  artery: { translated: "artéria", gender: "f" }, arteries: { translated: "artérias", gender: "f", plural: true },
  vein: { translated: "veia", gender: "f" }, veins: { translated: "veias", gender: "f", plural: true },
  nerve: { translated: "nervo", gender: "m" }, nerves: { translated: "nervos", gender: "m", plural: true },
  branch: { translated: "ramo", gender: "m" }, branches: { translated: "ramos", gender: "m", plural: true },
  trunk: { translated: "tronco", gender: "m" }, root: { translated: "raiz", gender: "f" }, roots: { translated: "raízes", gender: "f", plural: true },
  plexus: { translated: "plexo", gender: "m" }, ganglion: { translated: "gânglio", gender: "m" }, division: { translated: "divisão", gender: "f" },
  gland: { translated: "glândula", gender: "f" }, glands: { translated: "glândulas", gender: "f", plural: true },
  duct: { translated: "ducto", gender: "m" }, bronchus: { translated: "brônquio", gender: "m" }, lung: { translated: "pulmão", gender: "m" },
  kidney: { translated: "rim", gender: "m" }, ventricle: { translated: "ventrículo", gender: "m" }, lobe: { translated: "lobo", gender: "m" },
  lobule: { translated: "lóbulo", gender: "m" }, segment: { translated: "segmento", gender: "m" }, canal: { translated: "canal", gender: "m" },
  sinus: { translated: "seio", gender: "m" }, gyrus: { translated: "giro", gender: "m" }, gyri: { translated: "giros", gender: "m", plural: true },
  sulcus: { translated: "sulco", gender: "m" }, sulci: { translated: "sulcos", gender: "m", plural: true }, nucleus: { translated: "núcleo", gender: "m" },
  tract: { translated: "trato", gender: "m" }, muscle: { translated: "músculo", gender: "m" }, body: { translated: "corpo", gender: "m" },
  aorta: { translated: "aorta", gender: "f" }, colon: { translated: "cólon", gender: "m" }, penis: { translated: "pênis", gender: "m" },
  atrium: { translated: "átrio", gender: "m" }, valve: { translated: "valva", gender: "f" }, network: { translated: "rede", gender: "f" },
  commissure: { translated: "comissura", gender: "f" }, matter: { translated: "substância", gender: "f" }, membrane: { translated: "membrana", gender: "f" },
  fasciculus: { translated: "fascículo", gender: "m" }, ganglia: { translated: "gânglios", gender: "m", plural: true },
  taenia: { translated: "tênia", gender: "f" }, pelvis: { translated: "pelve", gender: "f" },
  leaflet: { translated: "folheto", gender: "m" }, canaliculus: { translated: "canalículo", gender: "m" },
  chamber: { translated: "câmara", gender: "f" }, eyeball: { translated: "bulbo ocular", gender: "m" },
  horn: { translated: "corno", gender: "m" }, corpus: { translated: "corpo", gender: "m" }, dura: { translated: "dura-máter", gender: "f" },
  fibres: { translated: "fibras", gender: "f", plural: true }, iris: { translated: "íris", gender: "f" }, lens: { translated: "cristalino", gender: "m" },
  retina: { translated: "retina", gender: "f" }, sclera: { translated: "esclera", gender: "f" }, fossa: { translated: "fossa", gender: "f" },
  nodule: { translated: "nódulo", gender: "m" }, septum: { translated: "septo", gender: "m" }, substance: { translated: "substância", gender: "f" },
  sac: { translated: "saco", gender: "m" },
  arch: { translated: "arco", gender: "m" }, cord: { translated: "cordão", gender: "m" },
  part: { translated: "parte", gender: "f" }, nuclei: { translated: "núcleos", gender: "m", plural: true },
  tube: { translated: "tuba", gender: "f" }, peduncle: { translated: "pedúnculo", gender: "m" },
  chorda: { translated: "corda", gender: "f" }, cornea: { translated: "córnea", gender: "f" },
  cuneus: { translated: "cúneo", gender: "m" }, stria: { translated: "estria", gender: "f" },
  flocculus: { translated: "flóculo", gender: "m" }, fornix: { translated: "fórnix", gender: "m" },
  globus: { translated: "globo", gender: "m" }, colliculus: { translated: "colículo", gender: "m" },
  fis: { translated: "fissura", gender: "f" }, pole: { translated: "polo", gender: "m" },
  olive: { translated: "oliva", gender: "f" }, chiasm: { translated: "quiasma", gender: "m" },
  pyramid: { translated: "pirâmide", gender: "f" }, precuneus: { translated: "pré-cúneo", gender: "m" },
  telencephalon: { translated: "telencéfalo", gender: "m" },
  bulb: { translated: "bulbo", gender: "m" }, region: { translated: "região", gender: "f" },
  area: { translated: "área", gender: "f" }, cortex: { translated: "córtex", gender: "m" },
  complex: { translated: "complexo", gender: "m" }, group: { translated: "grupo", gender: "m" },
  surface: { translated: "superfície", gender: "f" }, impression: { translated: "impressão", gender: "f" },
  capsule: { translated: "cápsula", gender: "f" }, column: { translated: "coluna", gender: "f" },
  cartilage: { translated: "cartilagem", gender: "f" }, hilum: { translated: "hilo", gender: "m" },
  liver: { translated: "fígado", gender: "m" }, ligament: { translated: "ligamento", gender: "m" },
  bone: { translated: "osso", gender: "m" }, bones: { translated: "ossos", gender: "m", plural: true },
  skeleton: { translated: "esqueleto", gender: "m" }, system: { translated: "sistema", gender: "m" }, systems: { translated: "sistemas", gender: "m", plural: true },
  organ: { translated: "órgão", gender: "m" }, organs: { translated: "órgãos", gender: "m", plural: true }, thorax: { translated: "tórax", gender: "m" },
  rib: { translated: "costela", gender: "f" }, ribs: { translated: "costelas", gender: "f", plural: true },
  sternum: { translated: "esterno", gender: "m" }, vertebra: { translated: "vértebra", gender: "f" }, vertebrae: { translated: "vértebras", gender: "f", plural: true },
  scapula: { translated: "escápula", gender: "f" }, clavicle: { translated: "clavícula", gender: "f" }, humerus: { translated: "úmero", gender: "m" },
  radius: { translated: "rádio", gender: "m" }, ulna: { translated: "ulna", gender: "f" }, femur: { translated: "fêmur", gender: "m" },
  tibia: { translated: "tíbia", gender: "f" }, fibula: { translated: "fíbula", gender: "f" }, patella: { translated: "patela", gender: "f" },
  tendon: { translated: "tendão", gender: "m" }, tendons: { translated: "tendões", gender: "m", plural: true },
  sheath: { translated: "bainha", gender: "f" }, sheaths: { translated: "bainhas", gender: "f", plural: true },
  digit: { translated: "dedo", gender: "m" }, digits: { translated: "dedos", gender: "m", plural: true },
  muscles: { translated: "músculos", gender: "m", plural: true },
};

const anatomyAdjectiveKeys = new Set([
  "superior", "inferior", "upper", "lower", "anterior", "posterior", "medial", "lateral", "internal", "external", "common", "deep", "superficial", "middle",
  "central", "proper", "long", "free", "accessory", "ascending", "descending", "communicating", "perforating", "circumflex", "segmental", "lobar",
  "basal", "apical", "lingular", "septal", "pulmonary", "coronary", "cardiac", "cerebral", "cerebellar", "spinal", "brachial", "femoral", "ulnar",
  "radial", "tibial", "fibular", "axillary", "iliac", "renal", "hepatic", "mesenteric", "carotid", "subclavian", "intercostal", "thoracic",
  "lumbar", "phrenic", "suprarenal", "epigastric", "gluteal", "pudendal", "plantar", "dorsal", "palmar", "digital", "cutaneous", "collateral",
  "genicular", "interosseous", "metatarsal", "saphenous", "venous", "facial", "mental", "mandibular", "maxillary", "ophthalmic", "meningeal",
  "lacrimal", "optic", "oculomotor", "trigeminal", "vestibular", "cochlear", "lingual", "cervical", "temporal", "frontal", "parietal", "occipital",
  "orbital", "cingulate", "precentral", "postcentral", "transverse", "colic", "ileocolic", "testicular", "muscular", "parotid", "sublingual",
  "submandibular", "pancreatic", "urinary", "thyroid", "parathyroid", "seminal", "nasal", "iliolumbar", "labial", "alveolar", "ethmoidal",
  "humeral", "angular", "basilar", "carpal", "retromandibular", "jugular", "median", "subcostal", "intrarenal", "sigmoid", "submental",
  "sphenopalatine", "ciliary", "callosomarginal", "striate", "pontine", "vertebral", "musculophrenic", "suprascapular", "acromial",
  "thoracodorsal", "metacarpal", "recurrent", "calcaneal", "popliteal", "petrosal", "scapular", "subscapular", "palatine", "papillary",
  "brachiocephalic", "sacral", "atrioventricular", "semilunar", "interventricular", "splenic", "pancreaticoduodenal", "abdominal", "pharyngeal",
  "retinal", "proximal", "distal", "insular", "prefrontal", "frontobasal", "arterial", "pectoral", "arcuate", "tarsal", "patellar", "auricular",
  "sagittal", "cephalic", "cubital", "antebrachial", "basilic", "buccal", "obturator", "cavernous", "coeliac", "gastric", "gastroduodenal",
  "anorectal", "sural", "genitofemoral", "sympathetic", "occipitotemporal", "salivatory", "motor", "quadrangular", "paracentral", "intermediate",
  "gracile", "geniculate", "vestibulocochlear", "glossopharyngeal", "musculocutaneous", "iliohypogastric", "inguinal", "infrapatellar", "crural",
  "genital", "sciatic", "biventral", "opercular", "subcentral", "circular", "calcarine", "intraparietal", "supramarginal", "parahippocampal",
  "terminalis", "corticospinal", "vestibulospinal", "reticulospinal", "spinothalamic", "spinocerebellar", "sensory", "tympanic", "auditory",
  "suspensory", "zonular", "ejaculatory", "mesocolic", "omental", "vermiform", "anteromedial",
  "olfactory", "piriform", "bronchopulmonary", "diaphragmatic", "falciform", "outer", "bare", "round",
  "esophageal", "hepataduodenal", "tibialis", "fibularis",
  "deltoid", "pectoralis", "gluteus", "maximus", "medius",
  "first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth", "eleventh", "twelfth",
  "true", "false", "floating",
]);

function agreeAnatomyAdjective(rawWord: string, translated: string, head: { gender: "m" | "f"; plural?: boolean } | undefined) {
  if (!head || !anatomyAdjectiveKeys.has(rawWord)) return translated;
  const feminine = head.gender === "f";
  const plural = Boolean(head.plural);
  if (/o$/i.test(translated)) return translated.replace(/o$/i, feminine ? (plural ? "as" : "a") : (plural ? "os" : "o"));
  if (/a$/i.test(translated)) return plural ? `${translated}s` : translated;
  if (!plural) return translated;
  if (/al$/i.test(translated)) return translated.replace(/al$/i, "ais");
  if (/el$/i.test(translated)) return translated.replace(/el$/i, "éis");
  if (/il$/i.test(translated)) return translated.replace(/il$/i, "is");
  if (/r$/i.test(translated)) return `${translated}es`;
  if (/m$/i.test(translated)) return translated.replace(/m$/i, "ns");
  if (/z$/i.test(translated)) return `${translated}es`;
  return `${translated}s`;
}

function translatedArticle(head: { gender: "m" | "f"; plural?: boolean } | undefined) {
  if (!head) return "de";
  if (head.plural) return head.gender === "f" ? "das" : "dos";
  return head.gender === "f" ? "da" : "do";
}

function translateSimpleAnatomyPhrase(value: string) {
  const words = value.replace(/[()'"]/g, "").trim().split(/\s+/).filter((word) => Boolean(word) && !/^(the|a|an)$/i.test(word));
  const sideIndex = words.findIndex((word) => /^(left|right)$/i.test(word));
  const side = sideIndex >= 0 ? words.splice(sideIndex, 1)[0].toLocaleLowerCase("en-US") : null;
  let headIndex = -1;
  for (let wordIndex = words.length - 1; wordIndex >= 0; wordIndex -= 1) {
    if (anatomyHeadNouns[words[wordIndex].toLocaleLowerCase("en-US")]) { headIndex = wordIndex; break; }
  }
  const rawHead = headIndex >= 0 ? words[headIndex].toLocaleLowerCase("en-US") : null;
  const head = rawHead ? anatomyHeadNouns[rawHead] : undefined;
  const exact = anatomyNameDictionary[words.join(" ").toLocaleLowerCase("en-US")];
  if (exact && !side) return exact;
  const ordered = headIndex >= 0 ? [words[headIndex], ...words.slice(0, headIndex).reverse(), ...words.slice(headIndex + 1)] : words;
  const translated = ordered.map((word) => {
    const normalizedWord = word.toLocaleLowerCase("en-US");
    return agreeAnatomyAdjective(normalizedWord, anatomyWordDictionary[normalizedWord] ?? word, head);
  }).join(" ");
  if (!side) return translated;
  const feminine = head?.gender === "f";
  const plural = Boolean(head?.plural);
  const ending = side === "left" ? (feminine ? (plural ? "esquerdas" : "esquerda") : (plural ? "esquerdos" : "esquerdo")) : (feminine ? (plural ? "direitas" : "direita") : (plural ? "direitos" : "direito"));
  return `${translated} ${ending}`;
}

function translateCompoundAnatomyPhrase(value: string) {
  const toParts = value.split(/\s+to\s+/i);
  if (toParts.length === 2) return `${translateSimpleAnatomyPhrase(toParts[0])} para o ${translateSimpleAnatomyPhrase(toParts[1]).toLocaleLowerCase("pt-BR")}`;
  const parts = value.split(/\s+of\s+/i);
  let translated = translateSimpleAnatomyPhrase(parts[0]);
  for (const relation of parts.slice(1)) {
    const relationWords = relation.replace(/[()'"]/g, "").trim().split(/\s+/);
    const relationHead = [...relationWords].reverse().map((word) => anatomyHeadNouns[word.toLocaleLowerCase("en-US")]).find(Boolean);
    const relationTranslation = translateSimpleAnatomyPhrase(relation);
    translated += ` ${translatedArticle(relationHead)} ${relationTranslation.charAt(0).toLocaleLowerCase("pt-BR")}${relationTranslation.slice(1)}`;
  }
  return translated;
}

// Exportada para os testes de nomenclatura; não é um componente React.
export function translateAnatomyName(rawName: string, layer: DenseAnatomyLayer | "organs", index: number) {
  const normalizedSourceName = repairAnatomyName(rawName).replace(/^VH_[FM]_/i, "").replace(/^Allen_/i, "");
  const rawSide = normalizedSourceName.match(/(?:[._*\s)]([lr]))[.\s]*$/i)?.[1];
  const cleaned = normalizedSourceName
    .replace(/(?:[._*\s)]([lr]))[.\s]*$/i, "")
    .replace(/\*/g, "")
    .replace(/[.]+$/g, "")
    .replace(/[_]+/g, " ")
    .replace(/\s+/g, " ")
    .replace(/\buppe\b/gi, "upper")
    .replace(/\blowe\b/gi, "lower")
    .replace(/\bsegmennt\b|\bsegm\b/gi, "segment")
    .replace(/\bsegment(\d+)\b/gi, "segment $1")
    .replace(/\bbronchi\b/gi, "bronchus")
    .replace(/^\((.*)\)$/, "$1")
    .trim();
  const explicitSide = rawSide;
  const compactCandidate = explicitSide ? null : cleaned.match(/([lr])$/i);
  const compactCandidateBase = compactCandidate ? cleaned.slice(0, -1).trim() : "";
  const compactCandidateWords = compactCandidateBase.replace(/[()'"-]/g, " ").trim().split(/\s+/).map((word) => word.toLocaleLowerCase("en-US"));
  const compactCandidateLastWord = compactCandidateWords.at(-1) ?? "";
  const compactSide = compactCandidate && (anatomyHeadNouns[compactCandidateLastWord] || anatomyNameDictionary[compactCandidateBase.toLocaleLowerCase("en-US")]) ? compactCandidate[1] : undefined;
  // "Right testicular artery.r" já diz o lado no nome: ele não entra duas vezes.
  const sideCode = /^(left|right)\b/i.test(cleaned) ? undefined : explicitSide ?? compactSide;
  const withoutSide = compactSide ? cleaned.slice(0, -1) : cleaned;
  const known = anatomyTerm(withoutSide, sideCode);
  if (known) return known;
  // Pares cranianos (VI) e brônquios (BVIII): o número fica no fim, entre parênteses.
  const numbered = withoutSide.match(/^(.*\S)\s*\((B?[IVX]+(?:\+B?[IVX]+)*)\)$/);
  if (numbered) return `${translateAnatomyName(numbered[1] + (sideCode ? "." + sideCode : ""), layer, index)} (${numbered[2].startsWith("B") ? "B " + numbered[2].replace(/B/g, "") : numbered[2]})`;
  const indexedRenalPyramid = withoutSide.match(/^renal pyramid ([lr])(?: ([a-z]))?$/i);
  if (indexedRenalPyramid) {
    const sideName = indexedRenalPyramid[1].toLocaleLowerCase("en-US") === "l" ? "esquerda" : "direita";
    const suffix = indexedRenalPyramid[2] ? ` ${indexedRenalPyramid[2].toLocaleUpperCase("pt-BR")}` : "";
    return `Pirâmide renal ${sideName}${suffix}`;
  }
  const sideWords = withoutSide.replace(/[()'"-]/g, " ").trim().split(/\s+/);
  const sideHead = [...sideWords].reverse().map((word) => anatomyHeadNouns[word.toLocaleLowerCase("en-US")]).find(Boolean);
  const feminineSide = sideHead?.gender === "f";
  const pluralSide = Boolean(sideHead?.plural);
  const side = sideCode?.toLocaleLowerCase() === "l"
    ? ` ${feminineSide ? (pluralSide ? "esquerdas" : "esquerda") : (pluralSide ? "esquerdos" : "esquerdo")}`
    : sideCode?.toLocaleLowerCase() === "r"
      ? ` ${feminineSide ? (pluralSide ? "direitas" : "direita") : (pluralSide ? "direitos" : "direito")}`
      : "";
  const exactKey = withoutSide.replace(/[()'"]/g, "").replace(/\s+/g, " ").trim().toLocaleLowerCase("en-US");
  const exact = anatomyNameDictionary[exactKey];
  if (exact) return `${exact}${side}`;
  const segment = withoutSide.replace(/[()'"]/g, "").match(/^(.*?)\s+([a-z]+\d+)-segment$/i);
  if (segment) {
    const translatedBase = translateCompoundAnatomyPhrase(segment[1]);
    const capitalizedBase = `${translatedBase.charAt(0).toLocaleUpperCase("pt-BR")}${translatedBase.slice(1)}`;
    const feminine = /^(art[ée]ria|veia)/i.test(capitalizedBase);
    return withSide(`${capitalizedBase} (segmento ${segment[2].toLocaleUpperCase("pt-BR")})`, feminine ? side.replace(/o(s?)$/, "a$1") : side);
  }
  if (/^mesh(?:\.\d+)?$/i.test(withoutSide)) return layer === "organs" ? `Estrutura visceral ${index + 1}` : `Estrutura anatômica ${index + 1}`;
  const translated = translateCompoundAnatomyPhrase(withoutSide);
  return `${translated.charAt(0).toLocaleUpperCase("pt-BR")}${translated.slice(1)}${side}`;
}
