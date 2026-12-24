import { describe, expect, it } from "vitest";
import { kindOf } from "./deepKinds";
import { routeFor } from "./deepRoutes";
import { hraPart } from "./hraParts";
import { hraLayer, hraRaws as raws } from "./hraRaws.check";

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
  it("têm todas um caminho até o átomo, pelo tecido certo", () => {
    const first = (raw: string) => routeFor({ raw, layer: "organs" })?.steps[0].title;
    for (const raw of raws) {
      const layer = hraLayer(raw);
      expect(kindOf(raw, layer), raw).toBe(hraPart(raw)?.kind);
      expect(routeFor({ raw, layer })?.steps.length, raw).toBeGreaterThan(4);
    }
    expect(first("VH_F_left_ovary")).toBe("Ovário em corte");
    expect(first("VH_F_basal_plate")).toBe("Placenta, lado da mãe");
    expect(first("VH_F_chorionic_plate")).toBe("Placenta, lado do bebê");
    expect(first("VH_F_ileocecal_valve")).toBe("Válvula ileocecal");
    expect(first("VH_F_sphincter_of_heptopancreatic_ampulla")).toBe("Anel de músculo");
    expect(first("VH_F_suspensory_ligaments_L")).toBe("Ligamento suspensor da mama");
    expect(first("VH_F_main_lactiferous_ducts_L")).toBe("Ducto de leite");
    expect(kindOf("VH_F_renal_pyramid_R_a", "organs")).toBe("rim");
    expect(kindOf("VH_F_skin", "surface")).toBe("pele");
    expect(routeFor({ raw: "VH_F_renal_pelvis_L", layer: "organs" })?.steps[0].title).toBe("Parede do funil do rim");
    expect(routeFor({ raw: "Ureter.l", layer: "organs" })?.steps[0].title).toBe("Parede do ureter");
  });
});
