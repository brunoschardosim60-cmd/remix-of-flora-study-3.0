import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { repairAnatomyName } from "./anatomyNameRepair";
import { kindOf } from "./deepKinds";
import { routeFor } from "./deepRoutes";
import { hraPart } from "./hraParts";

const files = ["female", "pelvic", "renal", "spine", "extras", "placenta"];
const raws = files.flatMap((file) => {
  const b = readFileSync(`public/medicine/models/flora-hra-${file}.glb`);
  const nodes: { mesh?: number; name: string; extras?: { anatomyName?: string; structureId?: string } }[] = JSON.parse(b.toString("utf8", 20, 20 + b.readUInt32LE(12))).nodes;
  return nodes.filter((o) => o.mesh !== undefined).map((o) => repairAnatomyName(String(o.extras?.anatomyName || o.extras?.structureId || o.name)));
});

describe("Peças do corpo feminino", () => {
  it("têm nome em português, sem sobras do inglês", () => {
    expect(raws.length).toBeGreaterThan(270);
    for (const raw of raws) {
      const name = hraPart(raw)?.name;
      expect(name, raw).toBeTruthy();
      expect(name, raw).not.toMatch(/[_{}]|\b(of|the|left|right|bone|kidney|wall|tube|duct|VH|Flora|Yao)\b/i);
    }
  });
  it("trazem o lado e o segmento certos", () => {
    expect(hraPart("VH_F_left_ovary")?.name).toBe("Ovário esquerdo");
    expect(hraPart("VH_F_ampulla_of_uterine_tube_R")?.name).toBe("Ampola da tuba uterina direita");
    expect(hraPart("VH_F_renal_papilla_L_c")?.name).toBe("Papila do rim esquerdo");
    expect(hraPart("VH_F_eigth_thoracic_spinal_cord_segment")?.name).toBe("Medula espinal, segmento T8");
    expect(hraPart("VH_F_C5_segment_of_cervical_spinal_cord")?.name).toBe("Medula espinal, segmento C5");
  });
  it("entram no tecido certo, ou não entram", () => {
    for (const raw of raws) {
      const layer = raw === "VH_F_skin" ? "surface" : "organs", kind = kindOf(raw, layer);
      expect(kind, raw).toBe(hraPart(raw)?.kind);
      if (kind) expect(routeFor({ raw, layer })?.steps.length, raw).toBeGreaterThan(4);
    }
    expect(kindOf("VH_F_renal_pyramid_R_a", "organs")).toBe("rim");
    expect(kindOf("VH_F_skin", "surface")).toBe("pele");
    expect(routeFor({ raw: "VH_F_renal_pelvis_L", layer: "organs" })?.steps[0].title).toBe("Parede do funil do rim");
    expect(routeFor({ raw: "Ureter.l", layer: "organs" })?.steps[0].title).toBe("Parede do ureter");
  });
});
