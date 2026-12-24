import { describe, expect, it } from "vitest";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import {
  anatomyPositionFor,
  anatomyStructures,
  atlasImageFor,
  atlasImageForStructure,
  atlasCoverageByLayer,
  bodyLayers,
  embryologyTimeline,
  medicineLevelProfiles,
  medicalClinicalCase,
  medicalClinicalCases,
  medicalQuestions,
  medicalSources,
  medicalSystems,
  preferredAnatomyView,
  structureMatchesAtlasBodyProfile,
  type AnatomyStructure,
  type AtlasBodyProfile,
  type AtlasView,
  type MedicineLevel,
} from "./medicineData";
import { atlasTextIds } from "./medicineAtlasTexts";

/** Largura e altura de um WebP com transparência, lidas do cabeçalho. */
function webpSize(file: string) {
  const bytes = readFileSync(file);
  expect(bytes.toString("ascii", 8, 16), file).toBe("WEBPVP8X");
  return { width: 1 + bytes.readUIntLE(24, 3), height: 1 + bytes.readUIntLE(27, 3) };
}

/** Desenho de cada prancha em 100 × 178 quadradinhos, feito junto com ela por scripts/pranchas. */
const outlines = JSON.parse(readFileSync(resolve(process.cwd(), "scripts/pranchas/silhuetas.json"), "utf8")) as Record<string, string>;
const drawnAt = (outline: string, column: number, row: number) => column >= 0 && column < 100 && row >= 0 && row < 178
  && (parseInt(outline[row * 25 + (column >> 2)], 16) & (8 >> (column & 3))) > 0;

const structure = (id: string) => anatomyStructures.find((item) => item.id === id)!;
const views = ["anterior", "posterior"] as const, bodies = ["male", "female"] as const;
/** O desenho mostra a estrutura nesta vista? */
const shownIn = (item: AnatomyStructure, view: AtlasView, body?: AtlasBodyProfile) => {
  const spot = anatomyPositionFor(item, view, body);
  return !!spot && !spot.hidden;
};

describe("medicine content integrity", () => {
  const publicAssetExists = (asset: string) => existsSync(resolve(process.cwd(), "public", asset.replace(/^\//, "")));

  it("audita a contagem editorial de cada camada e vista", () => {
    const audit = bodyLayers.map((layer) => {
      const structures = anatomyStructures.filter((structure) => structure.layer === layer.id);
      return {
        camada: layer.id,
        catalogadas: structures.length,
        anterior: structures.filter((structure) => anatomyPositionFor(structure, "anterior")).length,
        posterior: structures.filter((structure) => anatomyPositionFor(structure, "posterior")).length,
      };
    });
    expect(audit).toEqual([
      { camada: "surface", catalogadas: 54, anterior: 40, posterior: 24 },
      { camada: "muscular", catalogadas: 80, anterior: 50, posterior: 46 },
      { camada: "skeletal", catalogadas: 123, anterior: 108, posterior: 86 },
      { camada: "vascular", catalogadas: 68, anterior: 66, posterior: 61 },
      { camada: "nervous", catalogadas: 52, anterior: 49, posterior: 44 },
      { camada: "organs", catalogadas: 88, anterior: 78, posterior: 43 },
    ]);
    const normalizedNames = new Map<string, string[]>();
    for (const structure of anatomyStructures) {
      const key = `${structure.layer}:${structure.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR")}`;
      normalizedNames.set(key, [...(normalizedNames.get(key) ?? []), structure.id]);
    }
    expect([...normalizedNames.entries()].filter(([, ids]) => ids.length > 1)).toEqual([]);
  });

  it("keeps every content reference traceable", () => {
    for (const structure of anatomyStructures) {
      expect(medicalSources[structure.sourceId], `source for ${structure.id}`).toBeDefined();
      expect(structure.synonyms.length).toBeGreaterThan(0);
    }

    for (const question of medicalQuestions) {
      expect(medicalSources[question.sourceId], `source for ${question.id}`).toBeDefined();
      expect(question.answer).toBeGreaterThanOrEqual(0);
      expect(question.answer).toBeLessThan(question.options.length);
      expect(question.explanation.length).toBeGreaterThan(20);
    }

    for (const stage of embryologyTimeline) {
      expect(medicalSources[stage.sourceId], `source for ${stage.period}`).toBeDefined();
    }
  });

  it("uses secure source links and explicit review dates", () => {
    for (const source of Object.values(medicalSources)) {
      expect(source.url.startsWith("https://")).toBe(true);
      expect(source.reviewedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it("mantém os títulos exibidos em português e as referências OpenStax na edição atual", () => {
    const untranslatedTitleWords = /\b(anatomy|physiology|functions|development|assessment|clinical|patient|safe|signs|symptoms|diagnosis|interview|examination|perception|pathways)\b/i;
    const sourcesWithEnglishBrandNames = new Set(["openAnatomy", "zAnatomy3D", "zAnatomySystems3D", "zAnatomyOrgan3D", "vayuAnatomy3D"]);
    for (const [id, source] of Object.entries(medicalSources)) {
      if (sourcesWithEnglishBrandNames.has(id)) continue;
      expect(source.title, `${id} title`).not.toMatch(untranslatedTitleWords);
    }
    expect(medicalSources.openstaxPns.url).toContain("anatomy-and-physiology-2e");
    expect(medicalSources.openstaxSenses.url).toContain("anatomy-and-physiology-2e");
  });

  it("explica cada estrutura do atlas em frases próprias e curtas", () => {
    const known = new Set(anatomyStructures.map((structure) => structure.id));
    expect(atlasTextIds.filter((id) => !known.has(id))).toEqual([]);
    for (const structure of anatomyStructures) {
      for (const text of [structure.summary, structure.function]) {
        expect(text.length, structure.id).toBeGreaterThan(5);
        expect(text.length, structure.id).toBeLessThan(230);
        expect(text, structure.id).toMatch(/^[A-ZÀ-Ý0-9][^]*[.!]$/);
        expect(text, structure.id).not.toMatch(/undefined|identificável na região|sistema correspondente| {2}/);
      }
      expect(structure.region, structure.id).toMatch(/^[A-ZÀ-Ý]/);
    }
    // Uma explicação repetida só serve para peças da mesma série (vértebras, costelas, falanges).
    const seen = new Map<string, string>();
    const repeated: string[] = [];
    for (const { id, summary } of anatomyStructures) {
      if (seen.has(summary)) repeated.push(`${seen.get(summary)} = ${id}`);
      seen.set(summary, id);
    }
    expect(repeated).toEqual([]);
  });

  it("não confunde botões gustativos com papilas gustativas", () => {
    const tasteBuds = anatomyStructures.find((structure) => structure.id === "taste-buds");
    expect(tasteBuds).toBeDefined();
    expect(tasteBuds?.synonyms.map((item) => item.toLocaleLowerCase("pt-BR"))).not.toContain("papilas gustativas");
    expect(tasteBuds?.synonyms.map((item) => item.toLocaleLowerCase("pt-BR"))).toContain("calículos gustatórios");
  });

  it("classifica cada órgão no sistema correspondente e evita fontes genéricas", () => {
    const cataloguedOrgans = anatomyStructures.filter((structure) => structure.layer === "organs" && !["brain", "heart", "lungs", "liver", "kidneys"].includes(structure.id));
    for (const structure of cataloguedOrgans) {
      expect(structure.system, `${structure.id} system`).not.toBe("Anatomia de órgãos e sentidos");
      expect(structure.sourceId, `${structure.id} source`).not.toBe("openstax");
    }
    expect(anatomyStructures.find((item) => item.id === "eyes")?.system).toBe("Sentidos especiais");
    expect(anatomyStructures.find((item) => item.id === "pancreas")?.system).toBe("Digestório e endócrino");
    expect(anatomyStructures.find((item) => item.id === "urethra")?.system).toBe("Urinário");
  });

  it("covers the complete development journey with study-ready content", () => {
    expect(embryologyTimeline.length).toBeGreaterThanOrEqual(11);
    expect(embryologyTimeline[0].phase).toBe("Pré-natal");
    expect(embryologyTimeline.at(-1)?.phase).toBe("Pós-natal");
    expect(embryologyTimeline.at(-1)?.id).toBe("late-adulthood");
    expect(embryologyTimeline.at(-1)?.title).toContain("Envelhecimento");
    expect(new Set(embryologyTimeline.map((stage) => stage.id)).size).toBe(embryologyTimeline.length);

    for (const stage of embryologyTimeline) {
      expect(stage.detail.length, `${stage.id} detail`).toBeGreaterThan(90);
      expect(stage.milestones.length, `${stage.id} milestones`).toBeGreaterThanOrEqual(3);
      expect(stage.systems.length, `${stage.id} systems`).toBeGreaterThanOrEqual(3);
      expect(stage.studyQuestions.length, `${stage.id} questions`).toBeGreaterThanOrEqual(2);
    }
  });

  it("keeps the progressive clinical case concrete, answerable and completable", () => {
    expect(medicalClinicalCase.steps.length).toBeGreaterThanOrEqual(6);
    expect(new Set(medicalClinicalCase.steps.map((step) => step.id)).size).toBe(medicalClinicalCase.steps.length);
    expect(medicalClinicalCase.completion.takeaways.length).toBeGreaterThanOrEqual(4);

    for (const step of medicalClinicalCase.steps) {
      expect(step.release.length, `${step.id} released findings`).toBeGreaterThanOrEqual(4);
      expect(step.options.length, `${step.id} options`).toBe(4);
      expect(step.answer, `${step.id} answer`).toBeGreaterThanOrEqual(0);
      expect(step.answer, `${step.id} answer`).toBeLessThan(step.options.length);
      expect(step.explanation.length, `${step.id} explanation`).toBeGreaterThan(120);
      expect(step.reflectionPrompt.length, `${step.id} reflection`).toBeGreaterThan(70);
      expect(medicalSources[step.sourceId], `source for clinical step ${step.id}`).toBeDefined();
    }
  });

  it("offers a complete, source-backed clinical simulation library", () => {
    expect(medicalClinicalCases.length).toBeGreaterThanOrEqual(4);
    expect(new Set(medicalClinicalCases.map((item) => item.id)).size).toBe(medicalClinicalCases.length);
    expect(medicalClinicalCases.filter((item) => item.sensitive).length).toBeGreaterThanOrEqual(3);

    for (const clinicalCase of medicalClinicalCases) {
      expect(clinicalCase.patient.toLocaleLowerCase("pt-BR"), clinicalCase.id).toContain("fictício");
      expect(clinicalCase.triage.length, `${clinicalCase.id} triage`).toBeGreaterThanOrEqual(4);
      expect(clinicalCase.steps.length, `${clinicalCase.id} steps`).toBeGreaterThanOrEqual(6);
      expect(clinicalCase.completion.takeaways.length, `${clinicalCase.id} takeaways`).toBeGreaterThanOrEqual(4);

      if (clinicalCase.sensitive) {
        expect(clinicalCase.visual, `${clinicalCase.id} visual`).toBeDefined();
        expect(publicAssetExists(clinicalCase.visual!.image), clinicalCase.visual!.image).toBe(true);
        expect(clinicalCase.sensitivityNote?.length, `${clinicalCase.id} warning`).toBeGreaterThan(20);
      }

      for (const step of clinicalCase.steps) {
        expect(step.release.length, `${clinicalCase.id}/${step.id} findings`).toBeGreaterThanOrEqual(4);
        expect(step.options.length, `${clinicalCase.id}/${step.id} options`).toBe(4);
        expect(step.answer, `${clinicalCase.id}/${step.id} answer`).toBeGreaterThanOrEqual(0);
        expect(step.answer, `${clinicalCase.id}/${step.id} answer`).toBeLessThan(step.options.length);
        expect(step.explanation.length, `${clinicalCase.id}/${step.id} explanation`).toBeGreaterThan(120);
        expect(step.reflectionPrompt.length, `${clinicalCase.id}/${step.id} reflection`).toBeGreaterThan(70);
        expect(medicalSources[step.sourceId], `${clinicalCase.id}/${step.id} source`).toBeDefined();
      }
    }
  });

  it("covers every declared learning level", () => {
    const levels: MedicineLevel[] = ["Iniciante", "Ciclo básico", "Ciclo clínico", "Internato", "Residência"];
    for (const level of levels) {
      expect(medicalQuestions.filter((question) => question.level === level).length, level).toBeGreaterThanOrEqual(5);
      expect(medicineLevelProfiles[level].title.length, `${level} title`).toBeGreaterThan(5);
      expect(medicineLevelProfiles[level].focus.length, `${level} focus`).toBeGreaterThan(5);
      expect(medicineLevelProfiles[level].cycle.length, `${level} cycle`).toBeGreaterThanOrEqual(5);
    }
  });

  it("keeps identifiers unique and atlas layers represented", () => {
    expect(new Set(medicalQuestions.map((question) => question.id)).size).toBe(medicalQuestions.length);
    expect(new Set(anatomyStructures.map((structure) => structure.id)).size).toBe(anatomyStructures.length);
    expect(new Set(medicalSystems.map((system) => system.id)).size).toBe(medicalSystems.length);

    for (const layer of bodyLayers) {
      expect(anatomyStructures.some((structure) => structure.layer === layer.id), layer.label).toBe(true);
    }
  });

  it("distingue a cobertura editorial do atlas da escala anatômica humana", () => {
    for (const layer of bodyLayers) {
      const coverage = atlasCoverageByLayer[layer.id];
      expect(coverage.humanReference.length, layer.label).toBeGreaterThan(25);
      expect(coverage.catalogNote.length, layer.label).toBeGreaterThan(50);
      expect(coverage.sourceIds.length, layer.label).toBeGreaterThan(0);
      for (const sourceId of coverage.sourceIds) expect(medicalSources[sourceId], `${layer.id}/${sourceId}`).toBeDefined();
    }

    expect(atlasCoverageByLayer.skeletal.humanReference).toContain("206");
    expect(atlasCoverageByLayer.muscular.humanReference).toContain("mais de 600");
    expect(atlasCoverageByLayer.organs.humanReference).toContain("não há consenso");
  });

  it("keeps every system connected to atlas structures, questions and a reviewed source", () => {
    expect(medicalSystems.length).toBeGreaterThanOrEqual(11);
    expect(medicalSystems.map((system) => system.id)).toEqual(expect.arrayContaining(["integumentary", "special-senses", "reproductive"]));

    for (const system of medicalSystems) {
      expect(medicalSources[system.sourceId], `source for system ${system.id}`).toBeDefined();
      expect(system.atlasStructureIds.length, `atlas links for ${system.id}`).toBeGreaterThanOrEqual(4);
      expect(system.questionSystems.length, `question links for ${system.id}`).toBeGreaterThan(0);
      expect(system.referenceImages?.length, `licensed visual references for ${system.id}`).toBeGreaterThanOrEqual(1);

      for (const structureId of system.atlasStructureIds) {
        expect(anatomyStructures.some((structure) => structure.id === structureId), `${system.id} -> ${structureId}`).toBe(true);
      }

      expect(
        medicalQuestions.some((question) => system.questionSystems.includes(question.system)),
        `questions for ${system.id}`,
      ).toBe(true);
    }
  });

  it("provides broad whole-body atlas coverage with valid marker coordinates", () => {
    expect(anatomyStructures.length).toBeGreaterThanOrEqual(200);

    for (const layer of bodyLayers) {
      const structures = anatomyStructures.filter((structure) => structure.layer === layer.id);
      expect(structures.length, layer.label).toBeGreaterThanOrEqual(30);
    }

    for (const structure of anatomyStructures) {
      const positions = [anatomyPositionFor(structure, "anterior"), anatomyPositionFor(structure, "posterior")].filter(Boolean);
      expect(positions.length, `marker view for ${structure.id}`).toBeGreaterThan(0);
      for (const position of positions) {
        expect(position!.x, `${structure.id} x`).toBeGreaterThanOrEqual(0);
        expect(position!.x, `${structure.id} x`).toBeLessThanOrEqual(100);
        expect(position!.y, `${structure.id} y`).toBeGreaterThanOrEqual(0);
        expect(position!.y, `${structure.id} y`).toBeLessThanOrEqual(100);
      }
    }
  });

  it("põe cada ponto no lado certo do corpo", () => {
    // De frente, o lado direito da pessoa fica à esquerda da tela; de costas, à direita.
    const rightSide = ["liver", "gallbladder", "cecum", "vermiform-appendix", "ascending-colon", "superior-vena-cava", "inferior-vena-cava", "brachiocephalic-trunk"];
    const leftSide = ["stomach", "spleen", "descending-colon", "sigmoid-colon", "abdominal-aorta", "aortic-arch", "thoracic-aorta"];
    for (const [ids, side] of [[rightSide, -1], [leftSide, 1]] as const) for (const id of ids) {
      expect(structure(id), id).toBeDefined();
      for (const body of bodies) for (const view of views) {
        const spot = anatomyPositionFor(structure(id), view, body);
        if (spot) expect(Math.sign(spot.x - 50) * (view === "anterior" ? 1 : -1), `${id} ${view} ${body}`).toBe(side);
      }
    }
    // No antebraço com a palma para a frente, o rádio fica do lado do polegar, por fora da ulna.
    expect(anatomyPositionFor(structure("radius"), "anterior")!.x).toBeLessThan(anatomyPositionFor(structure("ulna"), "anterior")!.x);
    expect(anatomyPositionFor(structure("fibula"), "anterior")!.x).toBeLessThan(anatomyPositionFor(structure("tibia"), "anterior")!.x);
    // De cima para baixo.
    for (const line of [["brain", "thyroid-gland", "heart", "liver", "urinary-bladder"], ["femur", "patella", "tibia", "talus"], ["vertebra-c1", "vertebra-c7", "vertebra-t12", "vertebra-l5", "sacrum", "coccyx"], ["trachea", "lungs", "diaphragm", "kidneys", "rectum"]]) {
      const heights = line.map((id) => (anatomyPositionFor(structure(id), "anterior") ?? anatomyPositionFor(structure(id), "posterior"))!.y);
      expect(heights, line.join(" > ")).toEqual([...heights].sort((a, b) => a - b));
    }
  });

  it("mantém todos os pontos em cima do desenho", () => {
    const detached: string[] = [];
    for (const item of anatomyStructures) for (const body of bodies) for (const view of views) {
      const spot = structureMatchesAtlasBodyProfile(item, body) && anatomyPositionFor(item, view, body);
      if (!spot) continue;
      const outline = outlines[`${item.layer}${item.layer === "organs" && body === "female" ? "-female" : ""}-${view[0]}`];
      const column = Math.floor(spot.x), row = Math.floor(spot.y * 1.78);
      if (![-1, 0, 1].some((dx) => [-1, 0, 1].some((dy) => drawnAt(outline, column + dx, row + dy)))) detached.push(`${item.id} ${view} ${body}`);
    }
    expect(detached).toEqual([]);
  });

  it("só avisa que o desenho não mostra o que é pequeno, fundo ou de dentro", () => {
    const hidden = (body: AtlasBodyProfile) => anatomyStructures.filter((item) => structureMatchesAtlasBodyProfile(item, body) && !views.some((view) => shownIn(item, view, body))).map((item) => item.id).sort();
    const everyone = [
      // camadas e anexos da pele, axila e sola do pé
      "axillary-region", "dermis", "hair-follicle", "hypodermis", "plantar-region", "sebaceous-gland", "sweat-gland",
      "mylohyoid",
      // ossos de dentro do nariz, da órbita e do ouvido
      "incus", "inferior-nasal-concha", "lacrimal-bone", "malleus", "stapes", "vomer",
      "abducens-nerve", "cervical-plexus", "greater-occipital-nerve", "inferior-gluteal-nerve", "lumbar-plexus", "oculomotor-nerve", "phrenic-nerve", "sacral-plexus", "trochlear-nerve", "vestibulocochlear-nerve",
      // de dentro do olho, do ouvido, do nariz, da garganta, do pulmão, do coração e do encéfalo
      "alveoli", "aortic-valve", "bronchioles", "cochlea", "epiglottis", "hypothalamus", "left-ventricle", "lens-eye", "mitral-valve", "nasal-cavity", "olfactory-epithelium", "parathyroid-glands", "pericardium",
      "pineal-gland", "pituitary-gland", "pleura", "pulmonary-valve", "retina", "semicircular-canals", "sublingual-gland", "tricuspid-valve", "tympanic-membrane",
    ];
    expect(hidden("male")).toEqual([...everyone, "bulbourethral-glands", "scrotum", "urethra"].sort());
    expect(hidden("female")).toEqual([...everyone].sort());
    // Quem começa nunca encontra uma estrutura principal escondida.
    for (const id of ["heart", "lungs", "liver", "stomach", "kidneys", "spleen", "pancreas", "urinary-bladder", "uterus", "ovaries", "testes", "prostate", "thyroid-gland", "brain", "femur", "aorta", "sciatic"]) {
      expect(shownIn(structure(id), preferredAnatomyView(structure(id))), id).toBe(true);
    }
  });

  it("cataloga cada osso do adulto sem contar os grupos duas vezes", () => {
    const boneIds = [
      ...Array.from({ length: 7 }, (_, index) => `vertebra-c${index + 1}`),
      ...Array.from({ length: 12 }, (_, index) => `vertebra-t${index + 1}`),
      ...Array.from({ length: 5 }, (_, index) => `vertebra-l${index + 1}`),
      ...Array.from({ length: 12 }, (_, index) => `rib-${index + 1}`),
      "scaphoid",
      "lunate",
      "triquetrum",
      "pisiform",
      "trapezium",
      "trapezoid",
      "capitate",
      "hamate",
      "talus",
      "calcaneus",
      "navicular-bone",
      "cuboid-bone",
      "medial-cuneiform",
      "intermediate-cuneiform",
      "lateral-cuneiform",
      "sacrum",
      "coccyx",
    ];

    for (const id of boneIds) {
      expect(structure(id), id).toBeDefined();
      expect(structure(id).layer, id).toBe("skeletal");
      expect(views.some((view) => shownIn(structure(id), view)), id).toBe(true);
    }

    for (const digit of [1, 2, 3, 4, 5]) {
      expect(anatomyStructures.some((item) => item.id === `metacarpal-${digit}`), `metacarpal ${digit}`).toBe(true);
      expect(anatomyStructures.some((item) => item.id === `metatarsal-${digit}`), `metatarsal ${digit}`).toBe(true);
      expect(anatomyStructures.some((item) => item.id === `hand-phalanx-${digit}-proximal`), `hand phalanx ${digit}`).toBe(true);
      expect(anatomyStructures.some((item) => item.id === `foot-phalanx-${digit}-proximal`), `foot phalanx ${digit}`).toBe(true);
    }

    const redundantGroupIds = [
      "cervical-vertebrae", "thoracic-vertebrae", "lumbar-vertebrae", "ribs", "carpals",
      "metacarpals", "hand-phalanges", "tarsals", "metatarsals", "foot-phalanges",
      ...Array.from({ length: 5 }, (_, index) => `sacral-segment-s${index + 1}`),
      ...Array.from({ length: 4 }, (_, index) => `coccygeal-segment-co${index + 1}`),
    ];
    for (const id of redundantGroupIds) expect(anatomyStructures.some((item) => item.id === id), id).toBe(false);
    expect(anatomyStructures.filter((item) => item.layer === "skeletal")).toHaveLength(123);
  });

  it("amplia o atlas com estruturas regionais de alto valor sem inflar grupos redundantes", () => {
    const requiredByLayer = {
      surface: ["epigastric-region", "perineal-region", "carpal-region", "calcaneal-region"],
      muscular: ["buccinator", "transversus-abdominis", "subscapularis", "piriformis", "levator-ani"],
      skeletal: ["sphenoid-bone", "ethmoid-bone", "hyoid-bone", "malleus", "incus", "stapes"],
      vascular: ["pulmonary-trunk", "pulmonary-veins", "left-coronary-artery", "hepatic-veins", "small-saphenous-vein"],
      nervous: ["olfactory-nerve", "oculomotor-nerve", "vestibulocochlear-nerve", "accessory-nerve", "hypoglossal-nerve", "pudendal-nerve"],
      organs: ["cornea", "submandibular-gland", "epiglottis", "alveoli", "pericardium", "aortic-valve", "clitoris", "bulbourethral-glands"],
    } as const;

    for (const [layer, ids] of Object.entries(requiredByLayer)) {
      for (const id of ids) {
        const structure = anatomyStructures.find((item) => item.id === id);
        expect(structure, `${layer}/${id}`).toBeDefined();
        expect(structure?.layer, id).toBe(layer);
      }
    }

    const cranialNerveIds = [
      "olfactory-nerve", "optic-nerve", "oculomotor-nerve", "trochlear-nerve", "trigeminal-nerve", "abducens-nerve",
      "facial-nerve", "vestibulocochlear-nerve", "glossopharyngeal-nerve", "vagus-nerve", "accessory-nerve", "hypoglossal-nerve",
    ];
    for (const id of cranialNerveIds) expect(anatomyStructures.some((item) => item.id === id), id).toBe(true);
  });

  it("mantém as partes que entraram depois na lista", () => {
    const newlyDetailed = [
      "epidermis", "dermis", "hypodermis", "cochlea", "semicircular-canals",
      "ovaries", "uterine-tubes", "uterus", "testes", "epididymis", "prostate",
    ];
    for (const id of newlyDetailed) expect(anatomyStructures.some((item) => item.id === id), id).toBe(true);
  });

  it("keeps every medical illustration available in the public bundle", () => {
    expect(publicAssetExists("/medicine/medicine-hero-v2.png")).toBe(true);

    for (const system of medicalSystems) {
      expect(publicAssetExists(system.image), system.image).toBe(true);
      for (const reference of system.referenceImages ?? []) {
        expect(publicAssetExists(reference.image), reference.image).toBe(true);
        expect(medicalSources[reference.sourceId], `${system.id}/${reference.sourceId}`).toBeDefined();
      }
    }

    for (const stage of embryologyTimeline) {
      expect(publicAssetExists(stage.image), stage.image).toBe(true);
      if (stage.referenceImage) {
        expect(publicAssetExists(stage.referenceImage.image), stage.referenceImage.image).toBe(true);
        expect(medicalSources[stage.referenceImage.sourceId], `${stage.id}/${stage.referenceImage.sourceId}`).toBeDefined();
      }
    }

    for (const layer of bodyLayers) {
      expect(publicAssetExists(atlasImageFor(layer.id, "anterior"))).toBe(true);
      expect(publicAssetExists(atlasImageFor(layer.id, "posterior"))).toBe(true);
    }

    for (const clinicalCase of medicalClinicalCases) {
      if (clinicalCase.visual) expect(publicAssetExists(clinicalCase.visual.image), clinicalCase.visual.image).toBe(true);
    }
  });

  it("uses the current atlas artwork consistently in every integrated module", () => {
    expect(atlasImageForStructure(structure("skin"), "anterior")).toBe("/medicine/atlas/surface-anterior-v4.webp");
    expect(atlasImageForStructure(structure("skin"), "posterior")).toBe("/medicine/atlas/surface-posterior-v4.webp");
    expect(atlasImageForStructure(structure("uterus"), "anterior")).toBe("/medicine/atlas/organs-female-anterior-v4.webp");
    expect(atlasImageForStructure(structure("heart"), "anterior")).toBe("/medicine/atlas/organs-anterior-v4.webp");
  });

  it("leva o endereço das pranchas antigas para as novas, para as páginas já salvas no Caderno", () => {
    const { redirects } = JSON.parse(readFileSync(resolve(process.cwd(), "vercel.json"), "utf8")) as { redirects: { source: string; destination: string }[] };
    const follow = (url: string) => {
      for (const { source, destination } of redirects) {
        const names: string[] = [];
        const rule = source.replace(".", "[.]").replace(/:(\w+)\(([^)]*)\)/g, (_, name: string, list: string) => { names.push(name); return `(${list})`; });
        const hit = url.match(new RegExp(`^${rule}$`));
        if (hit) return destination.replace(/:(\w+)/g, (_, name: string) => hit[names.indexOf(name) + 1]);
      }
      return null;
    };
    const old = [...bodyLayers.map((layer) => [layer.id, 2]), ["surface", 3], ["organs-female", 3]] as [string, number][];
    for (const [plate, version] of old) for (const view of views) {
      const target = follow(`/medicine/atlas/${plate}-${view}-v${version}.png`);
      expect(target, `${plate} ${view}`).toBe(`/medicine/atlas/${plate}-${view}-v4.webp`);
      expect(publicAssetExists(target!), target!).toBe(true);
    }
    expect(follow("/medicine/atlas/organs-anterior-v4.webp")).toBeNull();
  });

  it("mantém todas as imagens médicas íntegras e em alta resolução", () => {
    const root = resolve(process.cwd(), "public", "medicine");
    const files = readdirSync(root, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile() && entry.name.toLocaleLowerCase("pt-BR").endsWith(".png"))
      .map((entry) => resolve(entry.parentPath, entry.name));

    expect(files.length).toBeGreaterThanOrEqual(90);
    for (const file of files) {
      const bytes = readFileSync(file);
      expect(bytes.subarray(0, 8).toString("hex"), file).toBe("89504e470d0a1a0a");
      expect(bytes.readUInt32BE(16), `${file} width`).toBeGreaterThanOrEqual(600);
      expect(bytes.readUInt32BE(20), `${file} height`).toBeGreaterThanOrEqual(400);
    }

    const activeAtlasImages = new Set([
      ...bodyLayers.flatMap((layer) => [atlasImageFor(layer.id, "anterior"), atlasImageFor(layer.id, "posterior")]),
      atlasImageFor("organs", "anterior", "female"),
      atlasImageFor("organs", "posterior", "female"),
    ]);
    for (const asset of activeAtlasImages) {
      expect(webpSize(resolve(process.cwd(), "public", asset.replace(/^\//, ""))), asset).toEqual({ width: 1600, height: 2843 });
    }
  });
});
