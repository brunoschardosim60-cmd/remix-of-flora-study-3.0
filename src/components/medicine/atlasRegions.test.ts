import { describe, expect, it } from "vitest";
import { inRegion, isSuperficialVessel } from "./atlasLayers";

// Centros medidos no modelo (metros): y para cima, x para o lado.
const at = (x: number, y: number) => ({ x, y });
const bones = {
  "Frontal bone": at(0, 1.646),
  Mandible: at(0, 1.537),
  "Hyoid bone": at(0, 1.501),
  "Atlas (C1)": at(0, 1.543),
  "First rib.r": at(-0.044, 1.417),
  "Twelfth rib.r": at(-0.052, 1.105),
  "Body of sternum": at(0, 1.299),
  "Clavicle.r": at(-0.083, 1.407),
  "Scapula.l": at(0.117, 1.336),
  "Humerus.r": at(-0.197, 1.246),
  "Capitate bone.l": at(0.265, 0.844),
  "Vertebra L5": at(0, 0.983),
  "Hip bone.r": at(-0.069, 0.905),
  Coccyx: at(0, 0.846),
  "Femur.l": at(0.09, 0.657),
  "Calcaneus.r": at(-0.078, 0.037),
};
const members = (region: Parameters<typeof inRegion>[0]) =>
  Object.entries(bones)
    .filter(([raw, c]) => inRegion(region, raw, c))
    .map(([raw]) => raw);

describe("regiões do atlas", () => {
  it("a cabeça tem o crânio e a mandíbula, sem vértebras nem o hioide", () => {
    expect(members("Cabeça")).toEqual(["Frontal bone", "Mandible"]);
  });
  it("o tórax tem as costelas, o esterno e a cintura escapular, sem o úmero", () => {
    expect(members("Tórax")).toEqual(["First rib.r", "Twelfth rib.r", "Body of sternum", "Clavicle.r", "Scapula.l"]);
  });
  it("os braços vão da cintura escapular à mão", () => {
    expect(members("Braço")).toEqual(["Clavicle.r", "Scapula.l", "Humerus.r", "Capitate bone.l"]);
  });
  it("abdome, pelve e pernas não se misturam com as mãos", () => {
    expect(members("Abdome")).toEqual(["Vertebra L5"]);
    expect(members("Pelve")).toEqual(["Hip bone.r", "Coccyx"]);
    expect(members("Perna")).toEqual(["Femur.l", "Calcaneus.r"]);
  });
  it("o corpo inteiro tem tudo", () => {
    expect(members("Corpo")).toHaveLength(Object.keys(bones).length);
  });
});

describe("vasos por fora da fáscia", () => {
  it("veias superficiais e vasos da face ficam à vista sobre as fáscias", () => {
    for (const raw of ["Cephalic vein.l", "Basilic vein.r", "Great saphenous vein.l", "External jugular vein.r", "Facial artery.l", "Superficial temporal artery.r"])
      expect(isSuperficialVessel(raw), raw).toBe(true);
  });
  it("vasos profundos ficam por baixo", () => {
    for (const raw of ["Brachial artery.l", "Femoral artery.r", "Radial artery.l", "Internal jugular vein.r", "Deep femoral vein.l", "Abdominal aorta", "Axillary vein.r"])
      expect(isSuperficialVessel(raw), raw).toBe(false);
  });
});
