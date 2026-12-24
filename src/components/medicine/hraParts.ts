import type { Kind } from "./deepKinds";

/** Peças do Human Reference Atlas e as nossas (corpo feminino, rim aberto, coluna, linfonodo, placenta).
 *  Os arquivos trazem o nome em inglês: aqui ficam o nome em português e o tecido de cada uma.
 *  {o} e {a} viram o lado (esquerdo, direita). O terceiro item é o tecido por onde o zoom entra. */
const prefix = /^(VH_[FM]|Flora|Yao)_/;
const parts: [test: RegExp, name: string, kind: Kind][] = [
  [/^skin/, "Pele", "pele"],
  // Tubas, ovários e útero
  [/^uterine tube infundibulum/, "Infundíbulo da tuba uterina {a}", "tuba"],
  [/^fibria of uterine tube/, "Fímbrias da tuba uterina {a}", "tuba"],
  [/^isthmus of fallopian tube/, "Istmo da tuba uterina {a}", "tuba"],
  [/^ampulla of uterine tube/, "Ampola da tuba uterina {a}", "tuba"],
  [/^abdominal ostium/, "Abertura da tuba uterina, perto do ovário", "tuba"],
  [/^ovary/, "Ovário {o}", "ovario"],
  [/^body of uterus/, "Corpo do útero", "utero"],
  [/^fundus of uterus/, "Fundo do útero", "utero"],
  [/^cornua/, "Cornos do útero, onde entram as tubas", "utero"],
  [/^lower uterine segment/, "Parte de baixo do útero", "utero"],
  [/^posterior wall of uterus/, "Parede de trás do útero", "utero"],
  [/^anterior wall of uterus/, "Parede da frente do útero", "utero"],
  [/^cervix/, "Colo do útero", "coloUtero"],
  [/^internal cervical os/, "Orifício interno do colo do útero", "coloUtero"],
  [/^external cervical os/, "Orifício externo do colo do útero", "coloUtero"],
  [/^cervicovaginal junction/, "Passagem do colo do útero para a vagina", "coloUtero"],
  [/^vagina/, "Vagina", "vagina"],
  [/^clitoral body/, "Corpo do clitóris", "eretil"],
  [/^crus/, "Ramo {o} do clitóris", "eretil"],
  [/^vestibular bulb/, "Bulbo do vestíbulo {o}", "eretil"],
  [/^labium minus/, "Lábio menor {o}", "pele"],
  [/^labium majus/, "Lábio maior {o}", "pele"],
  // Mama
  [/^fat/, "Gordura da mama {a}", "gorduraMama"],
  [/^areolar tubercles/, "Tubérculos da aréola {a}", "pele"],
  [/^nipple/, "Mamilo {o}", "pele"],
  [/^areola/, "Aréola {a}", "pele"],
  [/^mammary lobes/, "Lobos da mama {a}", "mama"],
  [/^main lactiferous ducts/, "Ductos de leite da mama {a}", "ducto"],
  [/^main lactiferous sinuses/, "Seios lactíferos da mama {a}", "ducto"],
  [/^suspensory ligaments/, "Ligamentos suspensores da mama {a}", "folha"],
  // Pelve
  [/^sacrum/, "Sacro", "osso"],
  [/^coccyx/, "Cóccix", "osso"],
  [/^pubis spongy/, "Osso esponjoso do púbis {o}", "osso"],
  [/^pubis compact/, "Osso compacto do púbis {o}", "osso"],
  [/^ilium spongy/, "Osso esponjoso do ílio {o}", "osso"],
  [/^ilium compact/, "Osso compacto do ílio {o}", "osso"],
  [/^ischium spongy/, "Osso esponjoso do ísquio {o}", "osso"],
  [/^ischium compact/, "Osso compacto do ísquio {o}", "osso"],
  // Bexiga e uretra
  [/^fundus of urinary bladder dome/, "Cúpula da bexiga", "bexiga"],
  [/^fundus of urinary bladder base/, "Fundo da bexiga", "bexiga"],
  [/^urinary bladder neck/, "Colo da bexiga", "bexiga"],
  [/^trigone of urinary bladder/, "Trígono da bexiga", "bexiga"],
  [/^ureteral orifice/, "Abertura do ureter {o} na bexiga", "bexiga"],
  [/^female urethra/, "Uretra feminina", "uretra"],
  // Rim aberto
  [/^kidney capsule/, "Cápsula do rim {o}", "rim"],
  [/^hilum of kidney/, "Hilo do rim {o}", "rim"],
  [/^outer cortex of kidney/, "Córtex do rim {o}", "rim"],
  [/^renal column/, "Coluna do rim {o}", "rim"],
  [/^renal pyramid/, "Pirâmide do rim {o}", "rim"],
  [/^renal papilla/, "Papila do rim {o}", "rim"],
  [/^minor calyx/, "Cálice menor do rim {o}", "ureter"],
  [/^major calyx/, "Cálice maior do rim {o}", "ureter"],
  [/^renal pelvis/, "Pelve do rim {o}", "ureter"],
  [/^ureter/, "Ureter {o}", "ureter"],
  // Coluna e medula espinal
  [/^nucleus pulposus/, "Miolo do disco da coluna, o núcleo pulposo", "disco"],
  [/^intervertebral disk of .*(axis|cervical)/, "Disco da coluna, no pescoço", "disco"],
  [/^intervertebral disk of .*thoracic/, "Disco da coluna, no tórax", "disco"],
  [/^intervertebral disk of .*lumbar/, "Disco da coluna, na região lombar", "disco"],
  [/segment of cervical spinal cord|spinal cord segment/, "Medula espinal, segmento {n}", "medula"],
  // Intestino
  [/^hepatic flexure of colon/, "Curva direita do cólon", "grosso"],
  [/^splenic flexure of colon/, "Curva esquerda do cólon", "grosso"],
  [/^ascending colon/, "Cólon ascendente", "grosso"],
  [/^transverse colon/, "Cólon transverso", "grosso"],
  [/^descending colon/, "Cólon descendente", "grosso"],
  [/^sigmoid colon/, "Cólon sigmoide", "grosso"],
  [/^vermiform appendix/, "Apêndice", "grosso"],
  [/^ileocecal valve/, "Válvula ileocecal", "grosso"],
  [/^caecum/, "Ceco", "grosso"],
  [/^rectum/, "Reto", "grosso"],
  [/^duodenum superior/, "Duodeno, parte superior", "delgado"],
  [/^duodenum descending/, "Duodeno, parte descendente", "delgado"],
  [/^duodenum horizontal/, "Duodeno, parte horizontal", "delgado"],
  [/^duodenum ascending/, "Duodeno, parte ascendente", "delgado"],
  [/^duodenal ampulla/, "Ampola do duodeno", "delgado"],
  [/^sphincter of/, "Esfíncter da ampola, por onde saem a bile e o suco do pâncreas", "liso"],
  [/^jejenum/, "Jejuno", "delgado"],
  [/^ileum terminal/, "Final do íleo", "delgado"],
  [/^ileum/, "Íleo", "delgado"],
  // Laringe
  [/^arytenoid cartilage/, "Cartilagem aritenóidea {a}", "hialina"],
  [/^corniculate cartilage/, "Cartilagem corniculada {a}", "elastica"],
  [/^epiglotic cartilage/, "Cartilagem da epiglote", "elastica"],
  [/^cricoid cartilage/, "Cartilagem cricóidea", "hialina"],
  [/^thyroid cartilage/, "Cartilagem tireóidea", "hialina"],
  // Defesa
  [/^afferent lymphatic vessel/, "Vaso que leva a linfa ao linfonodo", "linfatico"],
  [/^efferent lymph node/, "Vaso por onde a linfa sai do linfonodo", "linfatico"],
  [/^capsule of lymph node/, "Cápsula do linfonodo", "linfonodo"],
  [/^follicles/, "Folículos do linfonodo", "linfonodo"],
  [/^paracortex/, "Paracórtex do linfonodo", "linfonodo"],
  [/^medulla of lymph node/, "Medula do linfonodo", "linfonodo"],
  [/^vasculature/, "Vasos de sangue do linfonodo", "arteria"],
  [/^palatine tonsil/, "Tonsila palatina {a}", "tonsila"],
  // Placenta
  [/^basal plate/, "Placa basal, o lado da mãe", "placenta"],
  [/^chorionic plate/, "Placa coriônica, o lado do bebê", "placenta"],
  [/^placenta vessels/, "Vasos da placenta", "placenta"],
  [/^amnion/, "Âmnio", "amnio"],
  [/^umbilical cord/, "Cordão umbilical", "cordao"],
  [/^umbilical artery/, "Artéria umbilical", "arteriaUmbilical"],
  [/^umbilical vein/, "Veia umbilical", "veiaUmbilical"],
];
const order = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eig(?:h)?th", "ninth", "tenth", "eleventh", "twelfth"];
/** "third thoracic spinal cord segment" → T3; "C5 segment of cervical spinal cord" → C5. */
function segment(name: string) {
  const ready = name.match(/^(C\d)\b/)?.[1];
  if (ready) return ready;
  const n = order.findIndex((word) => new RegExp("^" + word + "\\b").test(name)) + 1;
  return (/thoracic/.test(name) ? "T" : /lumbar/.test(name) ? "L" : "S") + n;
}

export const isHra = (raw: string) => prefix.test(raw);
/** O nome original sem o prefixo, a letra de ordem e o lado. */
export function hraPlain(raw: string) {
  return raw.replace(prefix, "").replace(/_/g, " ").replace(/ [a-k]$/, "").replace(/ [LR]$/, "").replace(/^(left|right) /, "").trim();
}
export function hraPart(raw: string): { name: string; kind: Kind } | undefined {
  if (!isHra(raw)) return undefined;
  const plain = hraPlain(raw), found = parts.find(([test]) => test.test(plain));
  if (!found) return undefined;
  const left = /_L(_[a-k])?$|^VH_[FM]_left_/.test(raw), right = /_R(_[a-k])?$|^VH_[FM]_right_/.test(raw);
  const side = (end: string) => (left ? "esquerd" + end : right ? "direit" + end : "");
  return { name: found[1].replace("{o}", side("o")).replace("{a}", side("a")).replace("{n}", () => segment(plain)).replace(/ {2,}/g, " ").trim(), kind: found[2] };
}
