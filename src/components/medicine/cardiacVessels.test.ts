import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cardiacPart, showCardiacPart } from "./cardiacVessels";
import { activity } from "./anatomyMotion";
import { inOrgan } from "./zoomPath";

const data = readFileSync("public/medicine/models/zanatomy-heart-vessels-v1.glb");
const doc = JSON.parse(data.toString("utf8", 20, 20 + data.readUInt32LE(12)));
const names: string[] = doc.nodes.map((node: { extras: { anatomyName: string } }) => node.extras.anatomyName);

describe("Coração vascularizado", () => {
  it("preserva o conjunto do atlas com nomes em português e movimento compartilhado", () => {
    expect(names).toHaveLength(41);
    for (const name of names) {
      expect(inOrgan("heart", name), name).toBe(true);
      expect(cardiacPart(name)?.name, name).toBeTruthy();
      expect(cardiacPart(name)?.name).not.toContain("?");
      expect([1, 2, 6, 17], name).toContain(activity(name, "vascular"));
    }
  });
  it("separa os dois grupos sem incluir câmaras ou valvas", () => {
    const vessels = names.filter(n => showCardiacPart(n, "vessels"));
    expect(vessels).toHaveLength(24);
    expect(vessels.filter(n => showCardiacPart(n, "coronary"))).toHaveLength(12);
    expect(vessels.filter(n => showCardiacPart(n, "artery"))).toHaveLength(13);
    expect(vessels.filter(n => showCardiacPart(n, "vein"))).toHaveLength(11);
    expect(vessels.filter(n => n.endsWith("pulmonary vein"))).toHaveLength(4);
    expect(vessels).toContain("Coronary sinus");
    expect(vessels).not.toContain("Right coronary leaflet");
  });
  it("separa a oxigenação da classificação anatômica nos vasos pulmonares", () => {
    expect(cardiacPart("Right pulmonary artery")?.color).toBe(cardiacPart("Superior vena cava")?.color);
    expect(cardiacPart("Left superior pulmonary vein")?.color).toBe(cardiacPart("Ascending aorta")?.color);
    expect(showCardiacPart("Right pulmonary artery", "artery")).toBe(true);
    expect(showCardiacPart("Left superior pulmonary vein", "vein")).toBe(true);
    expect(cardiacPart("Right coronary artery")?.color).not.toBe(cardiacPart("Great cardiac vein")?.color);
  });
});
