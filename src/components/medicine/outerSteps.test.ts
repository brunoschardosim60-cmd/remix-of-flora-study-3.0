import { describe, expect, it } from "vitest";
import { medicalSources } from "@/lib/medicineData";
import index from "./atlasIndex.json";
import { cardiacVein, coronaryPart, feeders, greatPart, heartName, wallPart } from "./outerHeart";
import { airPart, hilum, lobePart, lungArtery, lungName, lungVein, segments, segmentsOf } from "./outerLungs";
import { feederTint, feederView, outerTours, readingTime, type OuterOrgan } from "./outerSteps";

const organs = Object.keys(outerTours) as OuterOrgan[];
const vascular = index.vascular as string[], viscera = index.organs as string[], bones = [...index.skeletal, ...index.muscular] as string[];
/** Nome de cada peça do modelo que aparece no passeio. Nas coronárias o nome vem do ramo; aqui basta o da peça. */
const branchNames: Record<string, string[]> = {
  "Right coronary artery": ["Artéria coronária direita", "Ramos para o ventrículo direito", "Ramo marginal direito"],
  "Branches of right coronary artery": ["Ramos para o ventrículo direito", "Ramo marginal direito"],
  "Right inferolateral branch of right coronary artery": ["Ramo posterolateral direito"],
  "Posterior interventricular artery": ["Ramo interventricular posterior"],
  "Left coronary artery": ["Tronco da coronária esquerda"],
  "Anterior interventricular artery": ["Ramo interventricular anterior", "Ramos diagonais", "Ramos para o ventrículo direito"],
  "Circumflex artery of heart": ["Ramo circunflexo", "Ramo marginal esquerdo"],
  "Septal branches of anterior interventricular artery": ["Ramos septais"],
  "Great cardiac vein": ["Veia cardíaca magna"],
  "Middle cardiac vein": ["Veia cardíaca média"],
  "Small cardiac vein": ["Veia cardíaca parva"],
  "Coronary sinus": ["Seio coronário"],
  "Anterior cardiac veins": ["Veias cardíacas anteriores"],
};

describe("passeio por fora: textos", () => {
  for (const organ of organs) {
    const { steps, words, title } = outerTours[organ];

    it(title + ": cada passo tem texto curto, algo para reparar e fonte que existe", () => {
      expect(new Set(steps.map((s) => s.id)).size).toBe(steps.length);
      for (const s of steps) {
        expect(s.short.length, s.id).toBeLessThan(28);
        expect(s.text.split(/\s+/).length, s.id).toBeGreaterThan(12);
        expect(s.text.split(/\s+/).length, s.id).toBeLessThan(42);
        expect(s.look.split(/\s+/).length, s.id).toBeLessThan(36);
        expect(medicalSources[s.source], s.id + " " + s.source).toBeDefined();
        if (s.second) expect(medicalSources[s.second], s.id + " " + s.second).toBeDefined();
        expect(readingTime(s)).toBeGreaterThan(8000);
        expect(Math.hypot(...s.view.dir)).toBeGreaterThan(0.5);
      }
    });

    it(title + ": todo nome que aparece ou acende tem explicação", () => {
      for (const s of steps) for (const name of [...s.names, ...(s.lit ?? [])]) expect(words[name], s.id + " · " + name).toBeDefined();
    });

    it(title + ": toda explicação é curta, tem fonte e aponta para uma peça do modelo", () => {
      const raws = [...vascular, ...viscera, ...bones];
      for (const [name, w] of Object.entries(words)) {
        expect(medicalSources[w.source], name + " " + w.source).toBeDefined();
        expect(w.text.split(/\s+/).length, name).toBeLessThan(40);
        expect(w.text, name).toMatch(/[.!]$/);
        if (w.on) expect(raws.some((raw) => w.on!.test(raw)), name).toBe(true);
        expect(!!w.at, name).toBe(!!w.on);
      }
    });
  }
});

describe("passeio por fora: coração", () => {
  const { words } = outerTours.heart;
  const pieces = vascular.filter((raw) => wallPart.test(raw) || greatPart.test(raw) || coronaryPart(raw) || cardiacVein(raw));

  it("acha as quatro câmaras, as artérias e as veias no modelo", () => {
    expect(pieces.filter((raw) => wallPart.test(raw))).toHaveLength(4);
    expect(pieces.filter(coronaryPart)).toHaveLength(8);
    expect(pieces.filter(cardiacVein).length).toBeGreaterThanOrEqual(6);
  });

  it("toda peça à vista tem nome e explicação", () => {
    for (const raw of pieces) {
      const list = branchNames[raw] ?? (/^inferior vein of left ventricle/i.test(raw) ? ["Veia posterior do ventrículo esquerdo"] : [heartName(raw)]);
      for (const name of list) expect(name && words[name], raw + " => " + name).toBeTruthy();
    }
  });

  it("separa a aurícula do átrio e a ponta do resto do ventrículo", () => {
    expect(heartName("Right atrium", { x: -4, y: 38, z: 54 })).toBe("Aurícula direita");
    expect(heartName("Right atrium", { x: -34, y: 2, z: 36 })).toBe("Átrio direito");
    expect(heartName("Left atrium", { x: 62, y: 22, z: 44 })).toBe("Aurícula esquerda");
    expect(heartName("Left atrium", { x: 12, y: 6, z: -30 })).toBe("Átrio esquerdo");
    expect(heartName("Left ventricle", { x: 74, y: -56, z: 60 })).toBe("Ápice");
    expect(heartName("Left ventricle", { x: 80, y: -20, z: 42 })).toBe("Ventrículo esquerdo");
    expect(heartName("Right ventricle", { x: 18, y: -26, z: 79 })).toBe("Ventrículo direito");
  });

  it("cada artéria principal tem cor, área explicada e um lado para ser vista", () => {
    for (const f of feeders) { expect(words[feederTint[f].area], f).toBeDefined(); expect(feederView[f].high).toBeGreaterThan(80); }
    expect(new Set(feeders.map((f) => feederTint[f].color)).size).toBe(3);
  });
});

describe("passeio por fora: pulmões", () => {
  const { words } = outerTours.lungs;
  const airs = viscera.filter((raw) => airPart.test(raw)), lobes = viscera.filter((raw) => lobePart.test(raw));

  it("três lobos à direita e dois à esquerda", () => {
    expect(lobes.filter((raw) => /right/i.test(raw))).toHaveLength(3);
    expect(lobes.filter((raw) => /left/i.test(raw))).toHaveLength(2);
  });

  it("toda peça à vista tem nome e explicação", () => {
    for (const raw of [...airs, ...lobes, ...vascular.filter((r) => lungArtery.test(r) || lungVein.test(r))]) {
      const name = lungName(raw);
      expect(name && words[name], raw + " => " + name).toBeTruthy();
    }
  });

  it("dez segmentos à direita e oito à esquerda, cada um com o seu brônquio no modelo", () => {
    expect(segments.filter((s) => lobes.some((raw) => /right/i.test(raw) && s.lobe.test(raw)))).toHaveLength(10);
    expect(segments.filter((s) => lobes.some((raw) => /left/i.test(raw) && s.lobe.test(raw)))).toHaveLength(8);
    const used = new Set<string>();
    for (const s of segments) {
      const own = airs.filter((raw) => s.tube.test(raw));
      expect(own.length, s.name).toBeGreaterThan(0);
      for (const raw of own) { expect(used.has(raw), raw).toBe(false); used.add(raw); }
      expect(words[s.name], s.name).toBeDefined();
    }
    for (const raw of lobes) expect(segmentsOf(raw).length, raw).toBeGreaterThan(1);
    for (const raw of lobes) expect(segmentsOf(raw).length, raw).toBeLessThanOrEqual(5);
  });

  it("no hilo de cada pulmão entram um brônquio, uma artéria e duas veias, com a artéria acima das veias e o brônquio atrás", () => {
    for (const side of ["r", "l"] as const) {
      const own = hilum.filter((h) => h.side === side), at = (kind: string) => own.filter((h) => h.kind === kind).map((h) => h.at);
      expect([at("ar").length, at("arteria").length, at("veia").length]).toEqual([1, 1, 2]);
      const [artery] = at("arteria"), [air] = at("ar");
      for (const vein of at("veia")) expect(artery[1]).toBeGreaterThan(vein[1]);
      expect(air[2]).toBeLessThan(artery[2]);
      for (const h of own) expect(words[h.name], h.name).toBeDefined();
    }
  });
});
