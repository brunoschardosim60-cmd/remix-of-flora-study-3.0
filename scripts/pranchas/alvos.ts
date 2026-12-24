/** Que peças do boneco formam cada estrutura do atlas 2D. O que não está aqui é achado pelo nome (`placeFor`). */
import { anatomyStructures, structureMatchesAtlasBodyProfile } from "../../src/lib/medicineData";
import { atlasEntries, placeFor } from "../../src/components/medicine/atlasFocus";
import type { Piece } from "./desenhar";

const h = "(hand)?[.][rl]$";
export const parts: Record<string, RegExp> = {
  // músculos feitos de várias peças
  deltoid: /part of deltoid muscle/, masseter: /part of masseter/, "orbicularis-oculi": /part of orbicularis oculi/, trapezius: /part of trapezius muscle/, "pectoralis-major": /pectoralis major muscle/,
  "erector-spinae": /^(iliocostalis|longissimus|spinalis) (colli|thoracis|lumborum|capitis)/i, "biceps-brachii": /head of biceps brachii/, "triceps-brachii": /head of triceps brachii/, "biceps-femoris": /head of biceps femoris/,
  "forearm-flexors": /^(flexor carpi radialis|palmaris longus muscle|humer.* head of flexor carpi ulnaris|humero-ulnar head of flexor digitorum superficialis|radial head of flexor digitorum superficialis)/i,
  "forearm-extensors": /^(extensor carpi radialis (longus|brevis)|extensor digitorum[.]|extensor digiti minimi|.*head of extensor carpi ulnaris)/i,
  "thenar-muscles": /^(abductor pollicis brevis|(superficial|deep) head of flexor pollicis brevis|opponens pollicis)/i, "hypothenar-muscles": new RegExp("^(abductor digiti minimi of|flexor digiti minimi of|opponens digiti minimi muscle of) " + h, "i"),
  iliopsoas: /^(iliacus muscle|psoas major)/i, gastrocnemius: /head of gastrocnemius/, "calcaneal-tendon": /^calcaneal tendon/i, "scalene-muscles": /^scalenus/i, digastric: /(belly|tendon) of digastric/i, multifidus: /^multifidus/i,
  "pronator-teres": /head of pronator teres/, "flexor-carpi-ulnaris": /head of flexor carpi ulnaris/, "extensor-digitorum": /^extensor digitorum[.]/i, "levator-ani": /^(pubococcygeus|iliococcygeus|pubo-analis)/i, buccinator: /^bucinator/i,
  // pele
  "auricular-region": /^(auricular region|helix|antihelix|concha of auricle|cavity of concha|cymba conchae|scapha|lobule of auricle|tragus|antitragus|crura of antihelix)[.]/i,
  // ossos
  sternum: /^(manubrium of sternum|body of sternum|xiphoid process)/i,
  // vasos
  aorta: /^(ascending aorta|aortic arch|thoracic aorta|abdominal aorta)$/i, "pulmonary-trunk": /^(pulmonary trunk|bifurcation of pulmonary trunk)$/i, "pulmonary-arteries": /^(left|right) pulmonary artery$/i, "pulmonary-veins": /^(left|right) (superior|inferior) pulmonary vein$/i,
  "left-coronary-artery": /^(left coronary artery|anterior interventricular artery|circumflex artery of heart)$/i, "right-coronary-artery": /^right coronary artery$/i, "middle-cerebral-artery": /^middle cerebral artery/i, "subclavian-artery": /^(left|right) subclavian artery$/i,
  "common-carotid-artery": /^(left|right) common carotid artery$/i, "renal-artery": /^(left|right) renal artery$/i, "gonadal-artery": /^(left|right) testicular artery/i, "brachiocephalic-veins": /^(left|right) brachiocephalic vein$/i, "subclavian-vein": /^(left|right) subclavian vein$/i,
  "inferior-vena-cava": /^inferior vena cava/i, "renal-vein": /^(left|right) renal vein$/i, "gonadal-vein": /^(left|right) testicular vein$/i, "celiac-trunk": /^coeliac trunk$/i,
  // nervos e sentidos
  cerebrum: /gyr(us|i)|sulc(us|i)|parietal lobule|precuneus|cuneus|insula|(temporal|occipital) pole/i, cerebellum: /vermis|semilunar lobule|quadrangular lobule|biventral|gracile lobule|tonsil of cerebellum|culmen|declive/i, brainstem: /^(midbrain|pons|medulla oblongata|pyramid of medulla|olive)/i,
  "spinal-cord": /^white matter of spinal cord$/i, "olfactory-nerve": /^olfactory nerve/i, "optic-nerve": /^optic nerve/i, "oculomotor-nerve": /^oculomotor nerve/i, "trochlear-nerve": /^trochlear nerve/i, "trigeminal-nerve": /^(trigeminal nerve|maxillary nerve|ophthalmic nerve|mental nerve|inferior alveolar nerve|lingual nerve)/i,
  "abducens-nerve": /^abducens nerve/i, "facial-nerve": /^facial nerve/i, "vestibulocochlear-nerve": /^vestibulocochlear nerve/i, "glossopharyngeal-nerve": /^glossopharyngeal/i, "vagus-nerve": /^vagus nerve/i, "accessory-nerve": /^accessory nerve/i, "hypoglossal-nerve": /^hypoglossal nerve/i,
  "brachial-plexus": /of brachial plexus/i, "radial-nerve": /^(radial nerve|superficial branch of radial|deep branch of radial)/i, "sympathetic-trunk": /^(sympathetic trunk|ganglia of sympathetic trunk)/i, "ulnar-nerve": /^ulnar nerve/i, "median-nerve": /^median nerve/i,
  "tibial-nerve": /^tibial nerve/i, "deep-fibular-nerve": /^deep fibular nerve/i, "superficial-fibular-nerve": /^superficial fibular nerve/i, "iliohypogastric-nerve": /^iliohypogastric/i, "ilioinguinal-nerve": /^ilio-inguinal/i,
  // vísceras
  brain: /gyr(us|i)|sulc(us|i)|parietal lobule|precuneus|cuneus|insula|(temporal|occipital) pole/i, heart: /^(left|right) (atrium|ventricle)$/i, lungs: /lobe of (left|right) lung$/i, liver: /^liver$/i, kidneys: /^kidney[.]/i, eyes: /^(sclera|iris)[.]/i, iris: /^iris[.]/i, sclera: /^sclera[.]/i,
  "main-bronchi": /^(left|right) main bronchus$/i, pharynx: /pharynx/i, larynx: /^(thyroid|cricoid) cartilage$/i, "parathyroid-glands": /parathyroid gland/i, thymus: /lobe of thymus/i, stomach: /^stomach$/i, penis: /^(corpus cavernosum|corpus spongiosum|glans)/i, testes: /^testis/i, epididymis: /^epididymis/i,
  "ductus-deferens": /^ductus deferens/i, "seminal-vesicles": /^seminal gland/i, "adrenal-glands": /^suprarenal gland/i, ureters: /^ureter[.]/i, "common-bile-duct": /^bile duct/i, "ascending-colon": /^ascending colon$/i, "right-atrium": /^right atrium$/i, "left-atrium": /^left atrium$/i, "right-ventricle": /^right ventricle$/i, "left-ventricle": /^left ventricle$/i,
  "tricuspid-valve": /leaflet of right atrioventricular valve/i, "mitral-valve": /leaflet of left atrioventricular valve/i, "pulmonary-valve": /leaflet of pulmonary valve/i, "aortic-valve": /^(left|right|non-)\s?coronary leaflet$/i,
  "palatine-tonsils": /^palatine tonsil/i, cochlea: /^cochlea[.]/i, "semicircular-canals": /^vestibule[.]/i,
  "cervical-lymph-nodes": /cervical nodes|jugular nodes?[.]|jugulodigastric|submandibular nodes|submental nodes|supraclavicular nodes/i, "axillary-lymph-nodes": /axillary nodes/i, "inguinal-lymph-nodes": /inguinal nodes?[)]?[.]/i,
  // mulher
  ovaries: /_ovary$/, "uterine-tubes": /uterine_tube|fallopian_tube/, uterus: /of_uterus$|VH_F_cornua|lower_uterine_segment/, cervix: /VH_F_cervix|external_cervical_os/, vagina: /^Flora_vagina$/, vulva: /^Flora_labium/, clitoris: /^Flora_clitoral/, "mammary-glands": /mammary_lobes/,
};
/** Nomes que também aparecem em outras camadas: vale só a camada certa. */
const only: Record<string, string> = { brain: "nervous", cerebrum: "nervous", cerebellum: "nervous", brainstem: "nervous" };
const womanOnly = new Set(["ovaries", "uterine-tubes", "uterus", "cervix", "vagina", "vulva", "clitoris", "mammary-glands"]);
/** Na mulher, a bexiga e a uretra são outras peças. */
const inWoman: Record<string, RegExp> = { "urinary-bladder": /fundus_of_urinary_bladder|trigone_of_urinary_bladder|urinary_bladder_neck/, urethra: /^Flora_female_urethra$/ };

export type Target = { id: string; name: string; layer: string; is: (p: Piece) => boolean; how: string };
/** Cada estrutura com o teste que diz se uma peça faz parte dela. Sem peça no modelo, `how` fica vazio. */
export async function targets(woman = false): Promise<Target[]> {
  const entries = await atlasEntries();
  return anatomyStructures.filter((s) => structureMatchesAtlasBodyProfile(s, woman ? "female" : "male")).map((s) => {
    const own = (woman && inWoman[s.id]) || parts[s.id];
    if (own) return { id: s.id, name: s.name, layer: s.layer, how: "conjunto", is: (p: Piece) => own.test(p.raw) && (!only[s.id] || p.layer === only[s.id]) && p.file.startsWith("hra-") === ((woman && !!inWoman[s.id]) || womanOnly.has(s.id)) };
    const place = placeFor(s, entries);
    if (!place || !("raw" in place) || place.level) return { id: s.id, name: s.name, layer: s.layer, how: "", is: () => false };
    const bare = place.raw.replace(/[.][rl]$/, "");
    return { id: s.id, name: s.name, layer: s.layer, how: place.raw, is: (p: Piece) => !p.file.startsWith("hra-") && p.layer === place.layer && p.raw.replace(/[.][rl]$/, "") === bare };
  });
}
