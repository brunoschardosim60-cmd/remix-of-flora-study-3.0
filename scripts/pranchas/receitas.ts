/** O que entra em cada prancha, em camadas do fundo para a frente, e com que cor. */
import { Plane, Vector3, type Material } from "three";
import { cardiacPart } from "../../src/components/medicine/cardiacVessels";
import type { Finish } from "../../src/components/medicine/labTissue";
import { tissue, type Piece } from "./desenhar";

/** Uma camada da prancha: que peças entram, com que material, e quanto dela se vê. */
export type Stratum = { pick: (p: Piece) => Material | null; see?: number; glass?: boolean; gain?: number; lines?: boolean; fade?: Fade };
/** A camada some aos poucos entre `from` e `to` (altura em %), até sobrar `left` dela. */
export type Fade = { from: number; to: number; left: number };
export type Side = 1 | -1;

const left = (p: Piece) => /[.]l$/.test(p.raw);
const cover = /\bfascia\b|aponeuros|rectus sheath|bursa|sheath|tarsus|tendinous ring|trochlea|intermuscular septum/i;
const pale = /ligament|tendon|retinaculum|linea alba|tract|arch/i;
export const meat = "#a93c33", sinew = "#e9dcc6";

const bone = (p: Piece) => tissue(/cartilage|disc/i.test(p.raw) ? "#b4bcbe" : /molar|canine|incisor/i.test(p.raw) ? "#f1ead9" : "#e4d4b5", "bone");
const isBone = (p: Piece) => p.layer === "skeletal" && !/^sinus of|cells of ethmoid/i.test(p.raw);

// ---------------------------------------------------------------- músculos: de um lado do corpo os de fora, do outro os de dentro
const face = "zygomaticus|risorius|levator labii|levator nasolabialis|levator anguli|.*part of masseter|depressor anguli|orbital part of orbicularis";
const deepFront = new RegExp(`^(platysma|sternocleidomastoid|.*part of trapezius|.*pectoralis major|.*part of deltoid|external abdominal oblique|.*head of biceps brachii|brachioradialis|flexor carpi radialis|palmaris longus|.*head of flexor carpi ulnaris|.*head of flexor digitorum superficialis|.*head of pronator teres|flexor retinaculum of wrist|superficial transverse metacarpal|extensor carpi radialis|sartorius|rectus femoris|tensor fasciae latae|iliotibial tract|tibialis anterior|fibularis longus|(superior|inferior) extensor retinaculum|inguinal ligament|${face})`, "i");
const deepBack = /^(platysma|sternocleidomastoid|.*part of trapezius|latissimus dorsi|.*part of deltoid|gluteus (maximus|medius)|iliotibial tract|tensor fasciae latae|long head of biceps femoris|semitendinosus|.*head of gastrocnemius|soleus|calcaneal tendon|extensor (digitorum[.]|digiti minimi|carpi)|.*head of extensor carpi ulnaris|brachioradialis|extensor retinaculum of wrist|serratus posterior|external abdominal oblique|.*head of flexor carpi ulnaris)/i;

/** Janelas do lado aberto: a peça é cortada reto para mostrar a que está atrás. Cada plano guarda o lado que fica. */
const plane = (x: number, y: number, at: number) => new Plane(new Vector3(x, y, 0), -at);
const windows: { side: Side; test: RegExp; planes: Plane[] }[] = [
  // Oblíquo interno só embaixo e do lado: aparecem o reto inteiro e, em cima, o transverso.
  { side: 1, test: /^internal abdominal oblique muscle[.]l/i, planes: [plane(1, 0, 0.078), plane(0, -1, -1.052)] },
  // Eretores da espinha só até as costelas de baixo: na lombar aparecem o multífido e o quadrado lombar.
  { side: -1, test: /^(iliocostalis (lumborum|thoracis)|longissimus thoracis|spinalis thoracis) muscle[.]l/i, planes: [plane(0, 1, 1.128)] },
];
const opened = new Map<string, Material>();
function windowed(p: Piece, side: Side, mat: Material) {
  const w = windows.find((one) => one.side === side && one.test.test(p.raw));
  if (!w) return mat;
  if (!opened.has(p.raw)) opened.set(p.raw, Object.assign(mat.clone(), { onBeforeCompile: mat.onBeforeCompile, customProgramCacheKey: mat.customProgramCacheKey, clippingPlanes: w.planes, clipShadows: true }));
  return opened.get(p.raw)!;
}

/** Na frente do reto, o oblíquo externo já é aponeurose (a bainha do reto): fica claro. */
export function sheathMask(p: Piece, rectus: Piece) {
  const cell = 0.004, over = new Set<string>(), v = new Vector3(), from = rectus.mesh.geometry.attributes.position, pos = p.mesh.geometry.attributes.position;
  for (let i = 0; i < from.count; i++) { v.fromBufferAttribute(from, i).applyMatrix4(rectus.mesh.matrixWorld); over.add(`${Math.round(v.x / cell)},${Math.round(v.y / cell)}`); }
  const mask = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(p.mesh.matrixWorld);
    const x = Math.round(v.x / cell), y = Math.round(v.y / cell);
    let hits = 0;
    for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) if (over.has(`${x + a},${y + b}`)) hits++;
    mask[i] = Math.min(1, hits / 34);
  }
  return mask;
}

export function muscles(side: Side, tendons: Map<Piece, Float32Array>): Stratum[] {
  const open = side > 0 ? deepFront : deepBack;
  return [{ pick: (p) => {
    if (isBone(p)) return bone(p);
    if (p.layer === "nervous") return eyeball(p);
    if (p.layer !== "muscular" || cover.test(p.raw) || (left(p) && open.test(p.raw))) return null;
    if (/^diaphragm/i.test(p.raw)) return tissue("#8f3a34", "muscle");
    return windowed(p, side, tendons.has(p) ? tissue("#ffffff", "muscle", true) : tissue(pale.test(p.raw) ? "#e3d3ba" : meat, "muscle"));
  } }];
}

export const bones = (): Stratum[] => [{ pick: (p) => (isBone(p) ? bone(p) : null) }];

// ---------------------------------------------------------------- vidro em volta e ossos apagados
const skin = (p: Piece, woman: boolean) => (woman ? p.raw === "VH_F_skin" : p.file === "surface" && !/^hair|eyelash/i.test(p.raw));
const limb = /humerus|radius|ulna|carp|phalanx|scaphoid|lunate|triquetrum|pisiform|trapezi|trapezoid|capitate|hamate|femur|patella|tibia|fibula|talus|calcaneus|navicular|cuboid|cuneiform|tarsal|sesamoid/i;
const spine = /^(atlas|axis|vertebra|sacrum|coccyx)/i;
const glass = (woman: boolean): Stratum => ({ glass: true, pick: (p) => (skin(p, woman) ? tissue("#c98f6e", "skin") : null) });
const ghost = (woman: boolean, see: number, which: (p: Piece) => boolean = () => true): Stratum => ({
  see, pick: (p) => (which(p) && (woman ? /VH_F_(sacrum|coccyx|.*compact_bone)/.test(p.raw) || (isBone(p) && !limb.test(p.raw) && !/^(hip bone|sacrum|coccyx)/i.test(p.raw)) : isBone(p)) ? bone(p) : null),
});
/** Rosto de vidro por cima, para a cabeça continuar sendo a de alguém. */
const above = new Plane(new Vector3(0, 1, 0), -1.452);
const faceSkin = new Map<string, Material>();
const veil = (woman: boolean, see = 0.24): Stratum => ({ see, pick: (p) => {
  if (!skin(p, woman)) return null;
  if (!faceSkin.has("a")) { const m = tissue("#dcae90", "skin"); faceSkin.set("a", Object.assign(m.clone(), { onBeforeCompile: m.onBeforeCompile, customProgramCacheKey: m.customProgramCacheKey, clippingPlanes: [above], clipShadows: true })); }
  return faceSkin.get("a")!;
} });
/** Olhos, para as órbitas não ficarem vazias. */
const eye: [RegExp, string, Finish][] = [[/^sclera/i, "#efe8dc", "valve"], [/^iris/i, "#5b7f8f", "valve"], [/^lacrimal gland/i, "#d79a86", "viscera"]];
const senses = (p: Piece) => { const e = eye.find(([r]) => r.test(p.raw)); return e ? tissue(e[1], e[2]) : null; };
const eyeball = (p: Piece) => (p.layer === "nervous" && /^(sclera|iris)[.]/i.test(p.raw) ? senses(p) : null);

// ---------------------------------------------------------------- vasos
const vein = /vein|venous|sinus|vena/i;
const vessel = (p: Piece) => {
  if (/leaflet|papillary/i.test(p.raw)) return null;
  const heart = cardiacPart(p.raw);
  if (/pulmonary vein|vein of (left|right) lung/i.test(p.raw)) return tissue("#cf3a3c", "vessel");
  if (/pulmonary (trunk|artery)|bifurcation of pulm|arter.* of (left|right) lung/i.test(p.raw)) return tissue("#3f6ea8", "vessel");
  if (/atrium|ventricle$/i.test(p.raw)) return tissue("#a8483f", "muscle");
  if (heart?.vessel) return tissue(heart.color, "vessel");
  return tissue(vein.test(p.raw) ? "#3f6ea8" : "#cf3a3c", "vessel");
};
/** Os vasos com nome no atlas aparecem fortes; os ramos menores, mais claros, atrás deles. */
export const vessels = (side: Side, main: (p: Piece) => boolean): Stratum[] => {
  const chest = (p: Piece) => /atrium|ventricle$|coronary|interventricular|cardiac vein|circumflex artery of heart/i.test(p.raw);
  const kidney: Stratum = { see: 0.45, pick: (p) => (/^kidney[.]/i.test(p.raw) ? tissue("#8d3c44", "viscera") : null) };
  const small: Stratum = { see: 0.42, pick: (p) => (p.layer === "vascular" && !main(p) && !chest(p) ? vessel(p) : null) };
  const big: Stratum = { pick: (p) => (p.layer === "vascular" && (main(p) || chest(p)) ? vessel(p) : null) };
  return side > 0 ? [glass(false), ghost(false, 0.36), kidney, small, big, veil(false, 0.16)] : [glass(false), ghost(false, 0.36, (p) => !spine.test(p.raw)), kidney, small, big, ghost(false, 0.3, (p) => spine.test(p.raw))];
};

// ---------------------------------------------------------------- nervos e sentidos
const brain = /gyr(us|i)|sulc(us|i)|lobule|pole|precuneus|cuneus[.*]|insula|lat_fis|temporal plane|plane[*.]/i;
const cerebellum = /vermis|cerebell|declive|culmen|semilunar|quadrangular|flocculus|biventral|gracile lobule|folium|tuber of|pyramis/i;
const stem = /^(midbrain|pons|medulla oblongata|olive|pyramid of medulla|base of peduncle)/i;
const cord = /^(white matter of spinal cord|cauda equina|(gracile|cuneate) fasciculus|(anterior|posterior) horn of spinal cord)/i;
const inside = /ventricle|dura|tentorium|falx|choroid|nucle(us|i)|putamen|pallidus|hippocamp|amygdal|fornix|stria|septum|septal|habenula|thalamus|hypothalamus|commissure|callosum|white matter of telencephalon|colliculus|geniculate|mamillary|aqueduct|fossa|central canal|tract$|tract[.]|tectospinal|proprius|intermediate substance|reticular process|zonular|vitreous|retina|segment of eyeball|lens|cornea|chamber|suspensory|auditory tube|tympanic|olfactory sulcus/i;
const head = (p: Piece) => (cerebellum.test(p.raw) ? tissue("#c98a7d", "brain") : stem.test(p.raw) ? tissue("#e2bd9c", "brain") : brain.test(p.raw) ? tissue("#dba898", "brain") : null);
export const nerves = (side: Side, main: (p: Piece) => boolean): Stratum[] => {
  const inSpine = (p: Piece) => cord.test(p.raw) || /^(anterior|posterior) root of spinal nerve|^spinal ganglion/i.test(p.raw);
  const nerve = (p: Piece) => (p.layer === "nervous" && !inside.test(p.raw) && !cord.test(p.raw) && !senses(p) && !head(p) ? tissue("#efb93f", "vessel") : null);
  return [
    glass(false), ghost(false, 0.36, (p) => !spine.test(p.raw)),
    // A medula corre dentro da coluna: as vértebras passam por cima, apagadas.
    { pick: (p) => (p.layer === "nervous" && inSpine(p) ? tissue(cord.test(p.raw) ? "#f6d070" : "#efb93f", "vessel") : null) },
    ghost(false, 0.42, (p) => spine.test(p.raw)),
    { see: 0.5, pick: (p) => (!main(p) && !inSpine(p) ? nerve(p) : null) },
    { pick: (p) => (p.layer !== "nervous" ? null : senses(p) ?? head(p) ?? (main(p) && !inSpine(p) ? nerve(p) : null)) },
    ...(side > 0 ? [veil(false)] : []),
  ];
};

// ---------------------------------------------------------------- vísceras
const organ: [RegExp, string, Finish][] = [
  [/\bnodes?\b/i, "#7f9d5c", "viscera"], [/^palatine tonsil/i, "#d9897f", "viscera"],
  [/lobe of (left|right) lung/i, "#cf8f8d", "lung"], [/^trachea|bronch/i, "#dfb9a2", "viscera"], [/^(thyroid|cricoid|arytenoid|corniculate) cartilage/i, "#b4bcbe", "bone"],
  [/^thyroid gland/i, "#a4453f", "viscera"], [/parathyroid/i, "#d8a75c", "viscera"], [/thymus/i, "#d9a58c", "viscera"], [/^liver$/i, "#7d322b", "viscera"], [/^gallbladder|^bile duct/i, "#6f8a45", "viscera"],
  [/^stomach/i, "#d98a78", "viscera"], [/^mucosa of stomach/i, "#b9574f", "viscera"], [/^duodenum/i, "#d99a6c", "viscera"], [/^jejunum/i, "#e0a48c", "viscera"], [/^ileum/i, "#cf8a7a", "viscera"], [/^caecum/i, "#b5694f", "viscera"], [/^rectum/i, "#b87563", "viscera"], [/colon|taenia|vermiform/i, "#c47a62", "viscera"], [/^pancrea|accessory pancreatic/i, "#dcae6a", "viscera"],
  [/^spleen/i, "#74304a", "viscera"], [/^kidney/i, "#8d3c38", "viscera"], [/^suprarenal/i, "#dba34e", "viscera"], [/^ureter/i, "#e3c199", "viscera"], [/^urinary bladder|^urethra/i, "#d5947d", "viscera"],
  [/^prostate|^seminal gland|^ejaculatory|^ductus deferens/i, "#d3a184", "viscera"], [/^testis/i, "#d9b7a0", "viscera"], [/^epididymis/i, "#c08d78", "viscera"], [/^(corpus|glans)/i, "#cf9281", "viscera"],
  [/^oesophagus/i, "#c98876", "viscera"], [/pharynx/i, "#c4786c", "viscera"], [/^tongue/i, "#cf7f7a", "viscera"], [/parotid|submandibular|sublingual/i, "#dcae86", "viscera"], [/^epiglottis/i, "#e2cbb0", "viscera"], [/soft palate|uvula|gingiva/i, "#cf8278", "viscera"],
];
const hiddenOrgan = /omentum|mesocolon|meso-appendix|^pleura|segment of liver|^mucosa of nasal|hypophysis|pineal/i;
const trunkVessel = /^(ascending aorta|aortic arch|thoracic aorta|abdominal aorta|superior vena cava|inferior vena cava|pulmonary trunk|bifurcation of pulmonary|(left|right) pulmonary artery|(left|right) (superior|inferior) pulmonary vein|brachiocephalic trunk|(left|right) (common carotid|subclavian) artery|(left|right) brachiocephalic vein|(left|right) renal (artery|vein)|right coronary artery|left coronary artery|anterior interventricular artery|circumflex artery|great cardiac|middle cardiac|coronary sinus|posterior interventricular|small cardiac|anterior cardiac|common iliac)/i;
const maleOnly = /testis|epididymis|ductus deferens|seminal gland|prostate|ejaculatory|corpus|glans penis|^urethra/i;
const womb: [RegExp, string][] = [[/ovary/i, "#e6bd86"], [/tube|fibria|infundibulum/i, "#d98d80"], [/uterus|cornua|uterine_segment|wall_of_uterus|cervix/i, "#c65f66"], [/vagina|vestibular|labium|crus|clitor|female_urethra/i, "#d08078"], [/bladder|trigone|ureteral_orifice/i, "#d5947d"]];
const breast = /mammary_lobes|lactiferous/i;

/** Na mulher, de frente, as alças do íleo ficam transparentes na pelve: por trás delas aparecem útero, tubas e ovários. */
export const pelvicWindow: Fade = { from: 43.4, to: 45.4, left: 0.1 };
export const organs = (side: Side, woman: boolean): Stratum[] => {
  const viscera = (p: Piece) => {
    if (woman && p.file.startsWith("hra")) {
      if (breast.test(p.raw)) return tissue(/lobes/.test(p.raw) ? "#e3a8a0" : "#ecd2a4", "viscera");
      if (/sacrum|coccyx|bone|skin|Yao|ureteral|colon|flexure|appendix|caecum|rectum|duoden|jejenum|ileum|ileocecal|cartilage|corniculate|tonsil|renal|sphincter|fat|areol|nipple|suspensory/i.test(p.raw)) return null;
      const w = womb.find(([r]) => r.test(p.raw)); return w ? tissue(w[1], "viscera") : null;
    }
    if (p.layer === "nervous") return senses(p) ?? head(p);
    if (p.layer === "vascular") return trunkVessel.test(p.raw) || /atrium|ventricle$/i.test(p.raw) ? vessel(p) : null;
    if (p.layer !== "organs" && !/^(thyroid|cricoid|arytenoid|corniculate) cartilage/i.test(p.raw)) return null;
    if (hiddenOrgan.test(p.raw) || (woman && (maleOnly.test(p.raw) || p.raw === "Urinary bladder"))) return null;
    const o = organ.find(([r]) => r.test(p.raw)); return o ? tissue(o[1], o[2]) : null;
  };
  return [
    glass(woman), ghost(woman, 0.36, (p) => side > 0 || !spine.test(p.raw)),
    // O diafragma fica atrás dos outros, para não esconder o fígado e o estômago.
    { see: 0.92, pick: (p) => (/^diaphragm$/i.test(p.raw) ? tissue("#bd7466", "muscle") : null) },
    ...(woman && side > 0 ? [{ pick: (p: Piece) => (p.raw === "Ileum" ? null : viscera(p)) }, { pick: viscera, fade: pelvicWindow }] : [{ pick: viscera }]),
    // De costas, as costelas e a coluna passam na frente dos órgãos, bem apagadas.
    side > 0 ? veil(woman) : ghost(woman, 0.2, (p) => spine.test(p.raw) || /rib[.]/i.test(p.raw)),
  ];
};

// ---------------------------------------------------------------- pele
export const surface = (): Stratum[] => [{ lines: true, pick: (p) => {
  if (p.layer === "nervous") return eyeball(p);
  if (p.file !== "surface" || /^hair|eyelash/i.test(p.raw)) return null;
  return tissue(/nail plate/i.test(p.raw) ? "#ecc9b4" : /^eyebrow/i.test(p.raw) ? "#7a4f3a" : /tubercle of upper lip|labial/i.test(p.raw) ? "#c4826e" : "#d2a283", "skin");
} }];
