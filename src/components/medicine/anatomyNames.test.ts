import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { pieceNames } from "./anatomyNameRepair";
import { translateAnatomyName } from "./anatomyNames";
import { layers } from "./atlasLayers";

describe("translateAnatomyName", () => {
  it.each([
    ["Inferior_vena_cava_(abdominal_part)", "Parte abdominal da veia cava inferior"],
    // Malhas que vieram com o nome corrompido no arquivo do Z-Anatomy.
    ["????????", "Ramos da artéria coronária direita"],
    ["?x.l", "Rede arterial do septo nasal esquerda"],
    ["?x.r", "Rede arterial do septo nasal direita"],
    ["Angular_artery.r", "Artéria angular direita"],
    ["(Accessory_parotid_gland)l", "Glândula parótida acessória esquerda"],
    ["Ductus_deferensl", "Ducto deferente esquerdo"],
    ["Anterior_semilunar_leaflet_of_pulmonary_valve", "Folheto semilunar anterior da valva pulmonar"],
    ["Cingulate_gyrus_(Posteroventral_part*)l.", "Parte posteroventral do giro do cíngulo esquerda"],
    ["Superficial_palmar_archl", "Arco palmar superficial esquerdo"],
    ["Posterior_cord_of_brachial_plexus.r", "Cordão posterior do plexo braquial direito"],
    ["Middle_cerebral_artery_M1-segment.r", "Artéria cerebral média direita (segmento M1)"],
    ["Middle_cerebral_artery_(M1-segment)r.", "Artéria cerebral média direita (segmento M1)"],
    ["Middle_cerebral_artery_(M3-segment).l", "Artéria cerebral média esquerda (segmento M3)"],
    ["Pons.r", "Metade direita da ponte (tronco encefálico)"],
    ["Olfactory_bulb_L", "Bulbo olfatório esquerdo"],
    ["Piriform_region_R", "Região piriforme direita"],
    ["VH_F_porta_hepatis", "Porta do fígado"],
    ["Bronchopulmonary_segment_L", "Segmento broncopulmonar esquerdo"],
    ["Hilum_uppe_L", "Hilo superior esquerdo"],
    ["Lateral_bronchopulmonary_segmennt_R", "Segmento broncopulmonar lateral direito"],
    ["VH_F_gastric_impression_of_right_liver", "Impressão gástrica do fígado direito"],
    ["VH_F_capsule_of_the_right_liver", "Cápsula do fígado direito"],
    ["VH_F_coronary_ligament_of_liver", "Ligamento coronário do fígado"],
    ["VH_F_ligamentum_venosum", "Ligamento venoso"],
    ["VH_F_superomedial_segment1_L", "Segmento I superomedial esquerdo"],
    ["VH_F_renal_pyramid_L_h", "Pirâmide renal esquerda H"],
    ["VH_F_renal_pyramid_R_c", "Pirâmide renal direita C"],
    ["Parietal Bone", "Osso parietal"],
    ["Inferior Nasal Concha Bone", "Osso da concha nasal inferior"],
    ["Deltoid Muscle", "Músculo deltoide"],
  ])("traduz %s com ordem e concordância anatômicas", (rawName, expected) => {
    expect(translateAnatomyName(rawName, "organs", 0)).toBe(expected);
  });

  it.each([
    ["Distal phalanx of second finger of hand.r", "Falange distal do dedo indicador da mão direita"],
    ["Splenius capitis muscle.l", "Músculo esplênio da cabeça esquerdo"],
    ["Costal cartilage of fifth rib.r", "Cartilagem costal da quinta costela direita"],
    ["Calcaneal tendon.l", "Tendão do calcâneo esquerdo (tendão de Aquiles)"],
    ["Optic nerve (II).l", "Nervo óptico esquerdo (II)"],
    ["Apicoposterior segmental bronchus of left lung (BI+BII)", "Brônquio segmentar apicoposterior do pulmão esquerdo (B I+II)"],
    ["Right testicular artery.r", "Artéria testicular direita"],
    ["Vertebra T5", "5ª vértebra torácica (T5)"],
    ["Left lobe of thymus", "Lobo esquerdo do timo"],
  ])("dá a %s o nome da Terminologia Anatômica", (raw, expected) => {
    expect(translateAnatomyName(raw, "organs", 0)).toBe(expected);
  });

  it("nenhuma peça do corpo 3D fica com nome em inglês", () => {
    const english = /\b(of|the|and|with|to|bone|bones|muscle|muscles|region|head|part|parts|sheath|bursa|bursae|tendon|ligament|cartilage|phalanx|finger|digit|digits|foot|hand|arm|leg|knee|elbow|wrist|ankle|neck|thigh|forearm|tooth|incisor|canine|rib|border|layer|surface|surfaces|groove|fold|triangle|hairs|nail|lip|mouth|process|cells|plane|leaflet|thymus|brachii|femoris|capitis|colli|thoracis|lumborum|pollicis|hallucis|digitorum|carpi|major|brevis|longus|oculi|oris|artery|vein|nerve|branch|gland|lobe)\b/i;
    const files = [...new Set(layers.map((layer) => "zanatomy-" + layer.file + "-hd-v2")), "zanatomy-organs-extra-v1"];
    const wrong: string[] = [];
    for (const file of files) {
      const data = readFileSync("public/medicine/models/" + file + ".glb");
      const { nodes } = JSON.parse(data.toString("utf8", 20, 20 + data.readUInt32LE(12))) as { nodes: { name: string; extras?: { anatomyName?: string } }[] };
      nodes.forEach((node, i) => {
        for (const raw of pieceNames(String(node.extras?.anatomyName || node.name))) {
          const title = translateAnatomyName(raw, "organs", i);
          if (english.test(title) || /((?:direit|esquerd)(?:o|a|os|as)) \1/.test(title) || /Estrutura (visceral|anatômica) \d/.test(title)) wrong.push(raw + " => " + title);
        }
      });
    }
    expect(wrong).toEqual([]);
  });
});
