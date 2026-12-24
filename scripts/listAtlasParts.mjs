/**
 * Lista as peças do boneco 3D em `src/components/medicine/atlasIndex.json`: camada → nomes do modelo.
 * Com ela a busca acha qualquer peça sem baixar todos os modelos. Rode de novo se algum modelo mudar.
 *   node scripts/listAtlasParts.mjs
 */
import { readFileSync, writeFileSync } from "node:fs";
import { pieceNames } from "../src/components/medicine/anatomyNameRepair.ts";

const models = "public/medicine/models/";
const files = ["surface", "musculoskeletal", "organs", "cardiovascular", "nervous"].map((name) => `zanatomy-${name}-hd-v2.glb`);
const kinds = { bone: "skeletal", muscle: "muscular", organ: "organs" };
const index = { surface: [], muscular: [], skeletal: [], organs: [], vascular: [], nervous: [] };

function parts(file) {
  const data = readFileSync(models + file);
  const json = JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)).toString());
  return json.nodes.filter((n) => n.mesh != null).flatMap((n) => pieceNames(String(n.extras?.anatomyName || n.extras?.structureId || n.name)).map((raw) => ({ raw, type: n.extras?.anatomyType })));
}
for (const file of files) for (const { raw, type } of parts(file)) index[kinds[type] ?? type]?.push(raw);
for (const { raw } of parts("zanatomy-organs-extra-v1.glb")) index.organs.push(raw);
for (const { raw } of JSON.parse(readFileSync("src/components/medicine/heartVessels.json", "utf8"))) index.vascular.push(raw);

for (const layer of Object.keys(index)) index[layer] = [...new Set(index[layer])].sort();
writeFileSync("src/components/medicine/atlasIndex.json", JSON.stringify(index).replaceAll("],", "],\n") + "\n");
console.log(Object.entries(index).map(([layer, list]) => layer + " " + list.length).join(", "));
