import { placenta } from "./placentalStudy";
import { livingEntries, bodyGroups } from "./livingAnatomy";
import { pieceNames } from "./anatomyNameRepair";
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { programs, extensions, programParts } from "./bodySystems";
import { layers, type Part } from "./atlasLayers";

function readParts(file: string): Part[] {
  const data = readFileSync("public/medicine/models/" + file + ".glb");
  const json = JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)).toString());
  return json.nodes
    .filter((n: { mesh?: number }) => n.mesh != null)
    .flatMap(({ extras, name }: { extras: Record<string, string>; name: string }) => pieceNames(extras?.anatomyName || extras?.structureId || name).map((raw) => {
      const type = extras?.anatomyType;
      return {
        raw,
        title: raw,
        id: file.startsWith("flora-hra") ? file.slice(6) + ":" + name : name + "/" + raw,
        layer:
          raw === "VH_F_skin"
            ? "surface"
            : type === "bone"
              ? "skeletal"
              : type === "muscle"
                ? "muscular"
                : type === "organ" || !type
                  ? "organs"
                  : type,
      };
    }));
}
describe("Corpo em ação", () => {
  const catalog = [...new Set(layers.map((layer) => "zanatomy-" + layer.file + "-hd-v2"))].flatMap(readParts);
  catalog.push(...readParts("zanatomy-organs-extra-v1"));
  // O recorte do diafragma entra como "hra-diaphragm", só no modo em movimento.
  catalog.push(...readParts("zanatomy-diaphragm-v1").map((part) => ({ ...part, id: "hra-diaphragm:" + part.raw })));
  // Peças feitas na hora sobre o modelo (motionPieces.ts).
  catalog.push(...["Lens through pupil.l", "Corticospinal tract.l"].map((raw): Part => ({ raw, title: raw, id: "hra-motion:" + raw, layer: "nervous" })));
  for (const female of [true, false]) {
    const parts = catalog.concat(
      ...["extras", "renal", "spine", "placenta", "pelvic"].map((file) => readParts("flora-hra-" + file)),
      female ? readParts("flora-hra-female") : [],
    );
    it.each([...programs, ...extensions, placenta].filter((p) => p.key !== (female ? "repro" : "ovary")))(
      "perfil " + (female ? "feminino" : "masculino") + " • $title",
      (program) => {
        const entries = livingEntries(program, female);
        expect(entries.length).toBeGreaterThan(0);
        bodyGroups(program, entries, parts).forEach((result, i) =>
          expect(result.length, entries[i].name).toBeGreaterThan(0),
        );
      },
    );
  }
  it.each([...programs, ...extensions])("cobertura de $title", (program) => {
    expect(program.cycle).toHaveLength(4);
    expect(program.growth).toHaveLength(4);
    expect(program.right).not.toEqual(program.wrong);
    if (program.key !== "ovary") expect(program.parts.length).toBeGreaterThan(0);
    programParts(program, catalog).forEach((result, i) =>
      expect(result.length, program.parts[i].name).toBeGreaterThan(0),
    );
  });
});
