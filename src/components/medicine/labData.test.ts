import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { collections, groupAtoms, parseAtoms, specimens, validSpecimen } from "./labData";
import { loadLab } from "./labModels";

const atomsFor = (id: string) => parseAtoms(readFileSync("public/medicine/molecules/" + id + ".pdb", "utf8"));

describe("Flora Lab", () => {
  it("aceita apenas modelos cadastrados nos links compartilháveis", () => {
    expect(collections.flatMap((c) => c.items).every(validSpecimen)).toBe(true);
    for (const key of ["constructor", "__proto__", "", null, "../"]) expect(validSpecimen(key)).toBe(false);
  });
  it("preserva as estruturas segmentadas nos seis GLBs locais", () => {
    // O olho é procedural (sem GLB); os outros órgãos vêm do Human Reference Atlas.
    const counts = collections[0].items.filter((s) => specimens[s][1]).map((s) => {
      const data = readFileSync("public/medicine/models/nih-hra-" + specimens[s][1] + "-v1.glb");
      const json = JSON.parse(data.toString("utf8", 20, 20 + data.readUInt32LE(12)));
      return json.nodes.filter((n: { mesh?: number }) => n.mesh !== undefined).length;
    });
    expect(counts).toEqual([14, 56, 283, 26, 15, 14]);
  });
  it("lê as duas fitas e as 24 bases do 1BNA", () => {
    const atoms = atomsFor("1BNA");
    expect(atoms).toHaveLength(486);
    const groups = groupAtoms(atoms);
    expect(groups.size).toBe(2);
    for (const chain of groups.values()) expect(new Set(chain.map((a) => a.number)).size).toBe(12);
  });
  it("distingue quatro grupos heme com um ferro cada no 2DN2", () => {
    const atoms = atomsFor("2DN2");
    expect(atoms).toHaveLength(4556);
    const groups = groupAtoms(atoms);
    expect(groups.size).toBe(8);
    for (const id of ["A", "B", "C", "D"]) {
      const heme = groups.get("Heme · " + id)!;
      expect(heme.filter((a) => a.element === "FE")).toHaveLength(1);
      expect(heme.filter((a) => ["NA", "NB", "NC", "ND"].includes(a.name))).toHaveLength(4);
    }
    expect(atoms.some((a) => a.element === "H" || a.residue === "HOH")).toBe(false);
  });
  it("separa as membranas e a parede dos dois esquemas bacterianos", async () => {
    const names = async (s: "bacillus" | "coccus") =>
      (await loadLab(s, (k) => k, new AbortController().signal)).items.map((p) => p.name);
    const common = ["Parede de peptidoglicano", "Membrana plasmática", "Nucleoide · DNA", "Ribossomos"];
    expect(await names("coccus")).toEqual(common);
    expect(await names("bacillus")).toEqual(["Membrana externa", ...common, "Fímbrias", "Flagelo"]);
  });
});
