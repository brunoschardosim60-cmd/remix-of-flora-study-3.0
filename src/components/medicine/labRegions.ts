import type { Specimen } from "./labData";
const skull: Record<string, string> = {
  "Parietal bone": "Parietal",
  "Frontal bone": "Frontal",
  "Occipital bone": "Occipital",
  "Sphenoid bone": "Esfenoide",
  "Temporal bone": "Temporal",
  "Ethmoid bone": "Etmoide",
  "Inferior nasal concha bone": "Concha nasal inferior",
  "Lacrimal bone": "Lacrimal",
  "Nasal bone": "Osso nasal",
  Maxilla: "Maxila",
  "Palatine bone": "Palatino",
  "Zygomatic bone": "Zigomático",
  Mandible: "Mandíbula",
  Malleus: "Martelo",
  Incus: "Bigorna",
  Stapes: "Estribo",
  Vomer: "Vômer",
  "Major alar cartilage": "Cartilagem alar maior",
  "Nasal septal cartilage": "Cartilagem do septo nasal",
  "Lateral process of nasal septal cartilage": "Processo lateral do septo nasal",
};
const face: Record<string, string> = {
  "Frontal region": "Região frontal",
  Eyebrow: "Sobrancelha",
  "Mastoid region": "Região mastóidea",
  "Occipital region": "Região occipital",
  "Parietal region": "Região parietal",
  "Temporal region": "Região temporal",
  "Cavity of concha": "Cavidade da concha",
  "Concha of auricle": "Concha auricular",
  "Cymba conchae": "Cimba da concha",
  "Anterior notch of auricle": "Incisura anterior da orelha",
  Antihelix: "Anti-hélice",
  Antitragus: "Antítrago",
  "Apex of auricle": "Ápice da orelha",
  "Auricular region": "Região auricular",
  "Auricular tubercle": "Tubérculo auricular",
  "Crura of antihelix": "Ramos da anti-hélice",
  "Eminentia conchae": "Eminência da concha",
  "Eminentia fossae triangularis": "Eminência da fossa triangular",
  "Eminentia scaphae": "Eminência da escafa",
  "Fossa antihelica": "Fossa da anti-hélice",
  Helix: "Hélice",
  "Intertragic incisure": "Incisura intertrágica",
  "Lobule of auricle": "Lóbulo da orelha",
  Scapha: "Escafa",
  Tragus: "Trago",
  "Triangular fossa": "Fossa triangular",
  "Posterior auricular groove": "Sulco auricular posterior",
  "Orbital region": "Região orbital",
  "Nasal region": "Região nasal",
  "Angle of mouth": "Ângulo da boca",
  "Labial commissure": "Comissura labial",
  "Oral region": "Região oral",
  Philtrum: "Filtro",
  "Tubercle of upper lip": "Tubérculo do lábio superior",
  "Buccal region": "Região bucal",
  "Infra-orbital region": "Região infraorbital",
  "Mental region": "Região mentual",
  "Mentolabial sulcus": "Sulco mentolabial",
  "Parotideomasseteric region": "Região parotidomassetérica",
  "Zygomatic region": "Região zigomática",
  "Nasolabial sulcus": "Sulco nasolabial",
};
const hand: Record<string, string> = {
  Capitate: "Capitato",
  Hamate: "Hamato",
  Lunate: "Semilunar",
  Pisiform: "Pisiforme",
  Scaphoid: "Escafoide",
  Trapezium: "Trapézio",
  Trapezoid: "Trapezoide",
  Triquetrum: "Piramidal",
};
const foot: Record<string, string> = {
  Talus: "Tálus",
  Calcaneus: "Calcâneo",
  Navicular: "Navicular",
  Cuboid: "Cuboide",
  "Intermediate cuneiform": "Cuneiforme intermédio",
  "Lateral cuneiform": "Cuneiforme lateral",
  "Medial cuneiform": "Cuneiforme medial",
  "Sesamoid bones of foot": "Sesamoides",
};
const ordinal = (n: string) =>
  1 +
  "first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth"
    .split(" ")
    .indexOf(n.toLowerCase());
export function regionalName(s: Specimen, raw: string, type: string) {
  if (type !== (s === "face" ? "surface" : "bone")) return;
  const base = raw.replace(/\.[rl]$/, ""),
    side = raw.endsWith(".r") ? " · D" : raw.endsWith(".l") ? " · E" : "";
  if (s === "face" || s === "skull") {
    const name = (s === "face" ? face : skull)[base];
    if (name) return name + side;
    const tooth = base.match(
      /^(Upper|Lower) (medial incisor|lateral incisor|canine|first premolar|second premolar|first molar tooth|second molar tooth)$/,
    );
    if (s === "skull" && tooth)
      return (
        (
          {
            "medial incisor": "Incisivo central",
            "lateral incisor": "Incisivo lateral",
            canine: "Canino",
            "first premolar": "1º pré-molar",
            "second premolar": "2º pré-molar",
            "first molar tooth": "1º molar",
            "second molar tooth": "2º molar",
          } as Record<string, string>
        )[tooth[2]] +
        (tooth[1] === "Upper" ? " superior" : " inferior") +
        side
      );
  }
  if ((s === "hand" || s === "foot") && side === " · D") {
    const bone = (s === "hand" ? hand : foot)[base.replace(/ bone$/, "")];
    if (bone) return bone;
    const digit = base.match(/^(Distal|Middle|Proximal) phalanx of (\w+) finger of (foot|hand)$/);
    if (digit && digit[3] === s)
      return (
        "Falange " +
        (digit[1] === "Middle" ? "média" : digit[1].toLowerCase()) +
        " · " +
        ordinal(digit[2]) +
        "º dedo"
      );
    const meta = base.match(/^(\w+) (metacarpal|metatarsal) bone$/);
    if (meta && meta[2] === (s === "hand" ? "metacarpal" : "metatarsal"))
      return ordinal(meta[1]) + "º " + (s === "hand" ? "metacarpal" : "metatarsal");
  }
  if (s === "spine" || (s === "chest" && base.startsWith("Vertebra T"))) {
    if (base.startsWith("Vertebra ")) return base.replace("Vertebra", "Vértebra");
    return (
      { "Atlas (C1)": "Atlas (C1)", "Axis (C2)": "Áxis (C2)", Sacrum: "Sacro", Coccyx: "Cóccix" } as Record<
        string,
        string
      >
    )[base];
  }
  if (s === "chest") {
    const rib = base.match(/^(Costal cartilage of )?(\w+) rib$/);
    if (rib) return (rib[1] ? "Cartilagem da " : "") + ordinal(rib[2]) + "ª costela" + side;
    return (
      {
        "Manubrium of sternum": "Manúbrio",
        "Xiphoid process": "Processo xifoide",
        "Body of sternum": "Corpo do esterno",
      } as Record<string, string>
    )[base];
  }
}
