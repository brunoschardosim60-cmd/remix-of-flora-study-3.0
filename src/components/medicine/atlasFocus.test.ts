import { readFileSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { anatomyStructures } from "@/lib/medicineData";
import { pieceNames } from "./anatomyNameRepair";
import { atlasEntries, finder, placeFor, search } from "./atlasFocus";
import { absent } from "./atlasPlaces";
import { resolveRoute } from "./lumenRoutes";
import { extensions, programs } from "./bodySystems";
import { validSpecimen } from "./labData";
import { isOrganKey } from "./zoomPath";
import index from "./atlasIndex.json";
import traced from "./heartVessels.json";

const models = ["surface", "musculoskeletal", "organs", "cardiovascular", "nervous"].map((name) => `zanatomy-${name}-hd-v2`).concat("zanatomy-organs-extra-v1");
function rawNames(file: string): string[] {
  const data = readFileSync(`public/medicine/models/${file}.glb`);
  const json = JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)).toString());
  return json.nodes.filter((n: { mesh?: number }) => n.mesh != null).flatMap((n: { name: string; extras?: Record<string, string> }) => pieceNames(n.extras?.anatomyName || n.extras?.structureId || n.name));
}

describe("peças do boneco 3D", () => {
  it("a lista da busca tem todas as peças dos modelos e os vasos do coração traçados pelo Flora", () => {
    expect(new Set(Object.values(index).flat())).toEqual(new Set([...models.flatMap(rawNames), ...traced.map(({ raw }) => raw)]));
    // Nome quebrado no arquivo do modelo não chega à busca.
    for (const raw of Object.values(index).flat()) expect(raw).not.toContain("?");
  });

  it("cada estrutura do atlas 2D abre uma peça que existe ou outra tela do 3D", async () => {
    const entries = await atlasEntries();
    const exists = new Set(entries.map((e) => e.layer + ":" + e.raw));
    const lost: string[] = [], shown: string[] = [];
    for (const s of anatomyStructures) {
      const place = placeFor(s, entries);
      if (absent.has(s.id)) { expect(place, s.id).toBeUndefined(); continue; }
      if (!place) { lost.push(`${s.id} (${s.name})`); continue; }
      if ("raw" in place) {
        if (!exists.has(place.layer + ":" + place.raw)) lost.push(`${s.id} → ${place.layer}:${place.raw}`);
        shown.push(`${s.layer}\t${s.name}\t${entries.find((e) => e.layer === place.layer && e.raw === place.raw)?.title}${place.level ? " #" + place.level : ""}`);
        continue;
      }
      if ("organ" in place) { expect(isOrganKey(place.organ), s.id).toBe(true); continue; }
      shown.push(`${s.layer}\t${s.name}\t${place.href}`);
      const q = new URL(place.href, "https://flora.test").searchParams;
      const ok = q.has("lumen") ? resolveRoute(q.get("lumen"), q.get("trecho"))?.trecho === q.get("trecho")
        : q.has("sistema") ? [...programs, ...extensions].some((p) => p.key === q.get("sistema")) : validSpecimen(q.get("lab"));
      if (!ok) lost.push(`${s.id} → ${place.href}`);
    }
    if (process.env.PASTA) writeFileSync(process.env.PASTA + "/lugares.tsv", shown.join("\n"));
    expect(lost).toEqual([]);
  });

  it("a busca entende palavras do dia a dia, números e qualquer ordem", async () => {
    const entries = await atlasEntries();
    const first = (query: string) => entries.filter(finder(query)).map((e) => e.title);
    expect(first("3ª costela")).toContain("Terceira costela direita");
    expect(first("costela 12 esquerda")).toEqual(["Décima segunda costela esquerda"]);
    expect(first("batata da perna").join()).toMatch(/gastrocnêmio/);
    expect(first("bíceps braquial direito").length).toBeGreaterThan(0);
    expect(first("femur")).toContain("Fêmur direito");
    expect(first("C5").join()).toMatch(/vértebra cervical/);
    expect(first("nervo ciatico").join()).toMatch(/isquiático/);
    expect(first("intestino delgado").sort()).toEqual(["Duodeno", "Jejuno", "Íleo"]);
    expect(first("intestino grosso")).toEqual(expect.arrayContaining(["Ceco", "Cólon ascendente", "Cólon sigmoide", "Reto e canal anal"]));
    expect(first("xyz")).toEqual([]);
  });

  it("a busca mostra primeiro o nome mais parecido", async () => {
    const entries = [...(await atlasEntries())].sort((a, b) => a.title.localeCompare(b.title, "pt-BR"));
    const top = (query: string) => search(entries, query)[0]?.title;
    expect(top("reto")).toBe("Reto e canal anal");
    expect(top("ileo")).toBe("Íleo");
    expect(top("femur")).toBe("Fêmur direito");
    expect(top("aorta")).toMatch(/^Aorta/);
    expect(top("stomach")).toBe("Estômago");
    expect(top("intestino grosso")).toMatch(/^(Ceco|Cólon|Reto)/);
    expect(search(entries, "")).toHaveLength(entries.length);
    for (const query of ["reto", "costela", "nervo", "veia cava"]) expect(search(entries, query).length).toBe(entries.filter(finder(query)).length);
  });
});
