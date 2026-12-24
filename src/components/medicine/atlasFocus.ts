import { layers, type LayerId } from "./atlasLayers";
import { translateAnatomyName } from "./anatomyNames";
import { cardiacPart } from "./cardiacVessels";
import { absent, places, type Place } from "./atlasPlaces";
import { lumenForPart, lumenHref } from "./lumenRoutes";

/** Uma peça do boneco, mesmo que o modelo dela ainda não tenha sido baixado. */
export type Entry = { layer: LayerId; raw: string; title: string };

export const plain = (text: string) => text.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

let ready: Promise<Entry[]> | undefined;
/** Todas as peças do boneco, com o nome em português que a tela mostra. */
export const atlasEntries = () =>
  (ready ??= import("./atlasIndex.json").then(({ default: index }) =>
    layers.flatMap(({ id }) =>
      (index as Record<LayerId, string[]>)[id].map((raw, i) => ({
        layer: id,
        raw,
        title: (id === "vascular" ? cardiacPart(raw)?.name : undefined) ?? translateAnatomyName(raw, id === "surface" ? "muscular" : id, i),
      })),
    ),
  ));

/** Palavras do dia a dia e o nome que o modelo usa. */
const everyday: [RegExp, string][] = [
  [/\bbatata da perna\b|\bpanturrilhas?\b/, "gastrocnemio"],
  [/\bcanelas?\b/, "tibia"],
  [/\bbarriga\b/, "abdome"],
  [/\bbumbum\b|\bnadegas?\b|\bbunda\b/, "glute"],
  [/\bcostas\b/, "dorso"],
  [/\bbacia\b/, "osso do quadril"],
  [/\bmacas? do rosto\b|\bbochechas?\b/, "zigomatic"],
  [/\btesta\b/, "frontal"],
  [/\bnuca\b/, "occipital"],
  [/\bqueixo\b/, "mandibula"],
  [/\bceu da boca\b/, "palat"],
  [/\bcampainha\b|\bsininho\b/, "uvula"],
  [/\bgarganta\b|\bgoela\b/, "faringe"],
  [/\bgogo\b|\bpomo de adao\b/, "cartilagem tireoidea"],
  [/\bcoluna\b|\bespinha\b/, "vertebra"],
  [/\bpes?coco\b/, "pescoco"],
  [/\bcalcanhar\b/, "calcaneo"],
  [/\brotula\b/, "patela"],
  [/\bdedao do pe\b|\bdedao\b/, "halux"],
  [/\bvirilha\b/, "inguinal"],
  [/\bsovaco\b|\baxilas?\b/, "axilar"],
  [/\btendao de aquiles\b/, "tendao do calcaneo"],
  // A barra separa nomes que também servem.
  [/\bintestino grosso\b/, "caecum|colon|rectum"],
  [/\bintestino delgado\b/, "duodenum|jejunum|ileum"],
  [/\bintestinos?\b/, "duodenum|jejunum|ileum|caecum|colon|rectum"],
  [/\besofago\b/, "esofago"],
  [/\btimpano\b/, "membrana timpanica"],
  [/\bvasos? do coracao\b|\bcoronarias?\b/, "coronaria"],
  [/\bciatico\b/, "isquiatico"],
  [/\bmaos\b/, "mao"],
];
const ordinals = ["", "primeir", "segund", "terceir", "quart", "quint", "sext", "setim", "oitav", "non", "decim"];
/** "3ª costela" e "costela 3" acham "Terceira costela"; vértebras ("C3", "L4") ficam como estão. */
const spelled = (word: string) => {
  const number = Number(word.match(/^(\d{1,2})[ao]?$/)?.[1]);
  if (!number || number > 12) return word;
  return number > 10 ? (number === 11 ? "decima primeira" : "decima segunda") : ordinals[number];
};

/** O que foi digitado, sem acento e com o nome que o modelo usa. */
function understood(query: string) {
  let text = plain(query).trim().replace(/\s+/g, " ");
  for (const [said, means] of everyday) if (said.test(text)) text = text.replace(said, means);
  return text;
}

/** Todas as palavras digitadas aparecem no nome, em qualquer ordem, sem acento, em português ou inglês. */
export function finder(query: string) {
  const words = understood(query).split(/[\s,.;-]+/).filter((w) => w && !/^(d[aeo]s?|e|o|a|os|as|do|no|na)$/.test(w)).map(spelled);
  return (part: { title: string; raw: string }) => {
    const name = " " + plain(part.title + " " + part.raw).replace(/[().,]/g, " ");
    return words.every((word) => word.split("|").some((one) => name.includes(" " + one) || (one.length > 3 && name.includes(one))));
  };
}

/** As peças achadas, primeiro as de nome mais parecido: "reto" traz o reto antes do músculo reto femoral. */
export function search<T extends { title: string; raw: string }>(entries: T[], query: string): T[] {
  const found = entries.filter(finder(query)), wanted = understood(query).split("|");
  const far = (name: string, one: string) =>
    name === one ? 0 : name.replace(/ (direit|esquerd)[oa]s?$|\.[lr]$/, "") === one ? 1 : name.startsWith(one + " ") ? 2 : name.startsWith(one) ? 3 : (" " + name).includes(" " + one) ? 4 : 5;
  const score = ({ title, raw }: T) => Math.min(...[plain(title), plain(raw)].flatMap((name) => wanted.map((one) => far(name, one))));
  return wanted[0] ? found.map((part) => ({ part, at: score(part) })).sort((a, b) => a.at - b.at).map(({ part }) => part) : found;
}

type Structure = { id: string; name: string; layer: string };
const digits = ["", "First", "Second", "Third", "Fourth", "Fifth", "Sixth", "Seventh", "Eighth", "Ninth", "Tenth", "Eleventh", "Twelfth"];
/** Costelas, vértebras e ossos dos dedos, que o atlas 2D numera. */
function numbered(id: string): Place | undefined {
  const bone = (raw: string): Place => ({ layer: "skeletal", raw });
  const [, kind, number, part] = id.match(/^(rib|metacarpal|metatarsal|vertebra|hand-phalanx|foot-phalanx)-([a-z]?\d+)(?:-(\w+))?$/) ?? [];
  if (!kind) return;
  if (kind === "rib") return bone(digits[+number] + " rib.r");
  if (kind === "vertebra") return bone(number === "c1" ? "Atlas (C1)" : number === "c2" ? "Axis (C2)" : "Vertebra " + number.toUpperCase());
  if (kind.startsWith("meta")) return bone(`${digits[+number]} ${kind} bone.r`);
  const piece = { proximal: "Proximal", media: "Middle", distal: "Distal" }[part];
  return bone(`${piece} phalanx of ${digits[+number].toLowerCase()} finger of ${kind.slice(0, 4)}.r`);
}

/** Acha no boneco uma estrutura do atlas 2D: primeiro o mapa, depois o nome e, por fim, um trajeto por dentro. */
export function placeFor(structure: Structure, entries: Entry[]): Place | undefined {
  const known = places[structure.id] ?? numbered(structure.id);
  if (known) return known;
  if (absent.has(structure.id)) return;
  const wanted = plain(structure.name).replace(/^(musculos?|ossos?) /, "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const word = new RegExp(`(^|[^a-z])${wanted}($|[^a-z])`);
  const start = new RegExp(`^((musculos?|ossos?) )?${wanted}($|[^a-z])`);
  // "Artéria femoral" é ela mesma, não a "Artéria femoral profunda".
  const exact = new RegExp(`^((musculos?|ossos?) )?${wanted}( direit[oa]s?)?( \\(.*\\))?$`);
  const tries = (list: Entry[]) => list.find((e) => exact.test(plain(e.title))) ?? list.find((e) => start.test(plain(e.title)) && !/ esquerd/.test(plain(e.title))) ?? list.find((e) => start.test(plain(e.title)))
    // De um músculo em partes, vale o ventre, não o tendão nem a fáscia.
    ?? list.find((e) => word.test(plain(e.title)) && !/^(tendao|fascia|bainha|bolsa|arco|aponeurose|nucleo|ramos?)\b|esquerd/.test(plain(e.title)));
  const found = tries(entries.filter((e) => e.layer === structure.layer)) ?? tries(entries.filter((e) => e.layer !== structure.layer && e.layer !== "surface"));
  if (found) return { layer: found.layer, raw: found.raw };
  const route = lumenForPart(structure.name);
  return route && { href: lumenHref(route.route, route.trecho) };
}
