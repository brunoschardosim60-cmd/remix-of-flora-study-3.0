import type { LayerId } from "./atlasLayers";
import { hraPart, hraPlain, isHra } from "./hraParts";

/** De que tecido é feita cada peça do corpo. É isso que decide o caminho do zoom até o átomo. */
export type Kind =
  | "musculo" | "liso" | "coracao" | "tendao" | "folha" | "valva" | "sinovia"
  | "osso" | "esmalte" | "hialina" | "elastica" | "disco" | "tuba" | "utero" | "coloUtero" | "vagina" | "ovario" | "mama" | "gorduraMama" | "placenta" | "cordao" | "amnio" | "arteriaUmbilical" | "veiaUmbilical" | "seio"
  | "arteria" | "aorta" | "veia" | "arteriaPulmonar" | "veiaPulmonar" | "seioVenoso"
  | "nervo" | "olfato" | "ganglio" | "branca" | "cortex" | "cerebelo" | "nucleo" | "medula" | "ependima" | "plexo"
  | "pele" | "peleGrossa" | "couro" | "pelo" | "unha"
  | "pulmao" | "traqueia" | "bronquio" | "nasal" | "pleura"
  | "esofago" | "boca" | "estomago" | "mucosaEstomago" | "delgado" | "grosso" | "vesicula" | "ducto" | "omento"
  | "figado" | "pancreas" | "salivar" | "lacrimal"
  | "tireoide" | "paratireoide" | "suprarrenal" | "hipofise" | "neuroHipofise" | "pineal"
  | "rim" | "ureter" | "bexiga" | "uretra"
  | "baco" | "timo" | "linfonodo" | "tonsila" | "linfatico"
  | "testiculo" | "epididimo" | "deferente" | "seminal" | "prostata" | "eretil"
  | "cornea" | "esclera" | "iris" | "cristalino" | "zonula" | "retina" | "vitreo" | "humor";

type Rule = [RegExp, Kind];

const surface: Rule[] = [
  [/^nail plate|^perionyx/i, "unha"],
  [/hairs of|eyelash|^eyebrow|pubic hair/i, "pelo"],
  [/^palm\b|palmar surface|^sole\b|plantar surface|heel region|arch of foot|hallucial|metatarsal region/i, "peleGrossa"],
  [/^(parietal|occipital|temporal) region/i, "couro"],
  [/./, "pele"],
];
const muscular: Rule[] = [
  [/fibrous sheath/i, "tendao"],
  [/bursa|sheath(s)? of|tendon sheath|synovial/i, "sinovia"],
  [/fasciae latae|\bmuscle\b/i, "musculo"],
  [/fascia|aponeurosis|septum|tarsus$|tendinous arch|iliopectineal arch|linea alba/i, "folha"],
  [/tendon|ligament|retinaculum|iliotibial tract|tendinous ring|raphe/i, "tendao"],
  [/./, "musculo"],
];
const skeletal: Rule[] = [
  [/^(upper|lower) .*(incisor|canine|molar)/i, "esmalte"],
  [/costal cartilage|thyroid cartilage|cricoid|arytenoid|septal cartilage|alar cartilage|process of nasal septal/i, "hialina"],
  [/corniculate|epiglottic/i, "elastica"],
  [/^sinus of|cells of ethmoid/i, "seio"],
  [/./, "osso"],
];
const vascular: Rule[] = [
  [/leaflet/i, "valva"],
  [/papillary muscle|^(left|right) (atrium|ventricle)/i, "coracao"],
  [/coronary sinus/i, "veia"],
  [/(cavernous|petrosal|sagittal|occipital|sigmoid|straight|transverse|sphenoparietal|marginal) sinus|confluence of sinuses/i, "seioVenoso"],
  [/pulmonary vein|vein of (left|right) lung|venous.*lung/i, "veiaPulmonar"],
  [/pulmonary (artery|trunk)|trunk of pulmonary|(artery|arteries) of (left|right) lung/i, "arteriaPulmonar"],
  [/aorta|aortic arch|brachiocephalic trunk/i, "aorta"],
  [/\b(vein|veins|vena|venae|venous)\b/i, "veia"],
  [/./, "arteria"],
];
const organs: Rule[] = [
  [/bronchus/i, "bronquio"],
  [/lobe of (left|right) lung/i, "pulmao"],
  [/lobe of thymus|^thymus/i, "timo"],
  [/^spleen/i, "baco"],
  [/^kidney/i, "rim"],
  [/^trachea/i, "traqueia"],
  [/nasal cavity|nasopharynx/i, "nasal"],
  [/^pleura/i, "pleura"],
  [/^epiglottis/i, "elastica"],
  [/pancreatic duct|bile duct|parotid duct|submandibular duct|ejaculatory duct/i, "ducto"],
  [/parotid|sublingual gland|submandibular gland/i, "salivar"],
  [/^pancreas/i, "pancreas"],
  [/liver/i, "figado"],
  [/gallbladder/i, "vesicula"],
  [/mucosa of stomach/i, "mucosaEstomago"],
  [/^stomach/i, "estomago"],
  [/duodenum|jejunum|ileum/i, "delgado"],
  [/omentum|mesocolon|meso-appendix|mesentery/i, "omento"],
  [/taenia/i, "liso"],
  [/colon|appendix|rectum|cecum|caecum/i, "grosso"],
  [/oesophagus|esophagus/i, "esofago"],
  [/tongue|pharynx|palate|gingiva/i, "boca"],
  [/parathyroid/i, "paratireoide"],
  [/thyroid gland/i, "tireoide"],
  [/suprarenal/i, "suprarrenal"],
  [/adenohypophysis/i, "hipofise"],
  [/neurohypophysis/i, "neuroHipofise"],
  [/pineal/i, "pineal"],
  [/ureter|renal pelvis/i, "ureter"],
  [/urinary bladder/i, "bexiga"],
  [/urethra/i, "uretra"],
  [/testis/i, "testiculo"],
  [/epididymis/i, "epididimo"],
  [/ductus deferens/i, "deferente"],
  [/seminal gland/i, "seminal"],
  [/prostate/i, "prostata"],
  [/corpus cavernosum|corpus spongiosum|glans penis/i, "eretil"],
];
const nervous: Rule[] = [
  [/^cornea/i, "cornea"], [/^iris/i, "iris"], [/^lens/i, "cristalino"], [/zonular/i, "zonula"], [/^retina/i, "retina"], [/^vitreous/i, "vitreo"],
  [/chamber of eyeball/i, "humor"], [/^sclera|segment of eyeball/i, "esclera"], [/suspensory ligament/i, "tendao"],
  [/lacrimal gland/i, "lacrimal"], [/lacrimal (sac|canaliculus)|nasolacrimal/i, "ducto"], [/auditory tube/i, "nasal"], [/tympanic membrane/i, "folha"],
  [/falx|tentorium|\bdura\b/i, "folha"],
  [/^optic nerve/i, "branca"], [/^olfactory nerve/i, "olfato"],
  [/choroid plexus/i, "plexo"], [/ventricle|aqueduct|central canal/i, "ependima"],
  [/ganglion|ganglia/i, "ganglio"],
  [/nucle(us|i)\b|horn of spinal cord/i, "nucleo"],
  [/spinocerebellar/i, "branca"],
  [/\b(nerves?|rami|ramus|branch(es)?|plexus|roots?|chorda tympani|cauda equina|sympathetic trunk|loop|filum)\b/i, "nervo"],
  [/cerebellar peduncle|peduncle of flocculus/i, "branca"],
  [/cerebell|vermis|culmen|declive|flocculus|(quadrangular|semilunar|gracile|biventral|central) lobule/i, "cerebelo"],
  [/tract\b|fasciculus|commissure|corpus callosum|fornix|stria |optic chiasm|white matter|base of peduncle|pyramid of medulla|septum pellucidum|capsule|lemniscus/i, "branca"],
  [/spinal cord|medulla oblongata|midbrain|^pons|cord\b/i, "medula"],
  [/thalamus|hypothalamus|putamen|globus pallidus|amygdal|habenula|geniculate|mamillary|colliculus|^olive|intermediate substance|reticular process|interpeduncular/i, "nucleo"],
  [/gyrus|gyri|sulcus|sulci|lobule|cuneus|insula|pole|plane|hippocamp|lat_fis|operculum|cortex|lobe|calcarine|uncus/i, "cortex"],
];
const rules: Record<LayerId, Rule[]> = { surface, muscular, skeletal, vascular, organs, nervous };

/** Tira o lado (.l/.r) e as numerações do nome original da peça. */
export const plainName = (raw: string) => (isHra(raw) ? hraPlain(raw) : raw.replace(/\.\d+$/, "").replace(/\.(l|r|i|j)$/i, "").trim());
export function kindOf(raw: string, layer: LayerId): Kind | undefined {
  if (isHra(raw)) return hraPart(raw)?.kind;
  const name = plainName(raw);
  return rules[layer].find(([test]) => test.test(name))?.[1];
}
