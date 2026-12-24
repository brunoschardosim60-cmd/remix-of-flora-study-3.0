import { readFileSync } from "node:fs";
import type { LayerId } from "./atlasLayers";
import { repairAnatomyName } from "./anatomyNameRepair";

type Node = { mesh?: number; name: string; extras?: { anatomyName?: string; structureId?: string } };
/** Peças do corpo feminino, lidas direto dos modelos. Só para os testes. */
export const hraRaws = ["female", "pelvic", "renal", "spine", "extras", "placenta"].flatMap((file) => {
  const b = readFileSync(`public/medicine/models/flora-hra-${file}.glb`), nodes: Node[] = JSON.parse(b.toString("utf8", 20, 20 + b.readUInt32LE(12))).nodes;
  return nodes.filter((o) => o.mesh !== undefined).map((o) => repairAnatomyName(String(o.extras?.anatomyName || o.extras?.structureId || o.name)));
});
export const hraLayer = (raw: string): LayerId => (raw === "VH_F_skin" ? "surface" : "organs");
