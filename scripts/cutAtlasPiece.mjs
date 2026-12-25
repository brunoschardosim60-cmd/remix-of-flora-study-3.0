// Recorta uma peça de um modelo do atlas para um arquivo pequeno, sem mexer na forma (a malha sai comprimida como estava).
// uso: node scripts/cutAtlasPiece.mjs <modelo.glb> <nome da peça> <saida.glb>
import { readFileSync, writeFileSync } from "node:fs";
const [, , source, name, target] = process.argv, file = readFileSync(source), size = file.readUInt32LE(12);
const doc = JSON.parse(file.subarray(20, 20 + size).toString("utf8")), body = file.subarray(28 + size);
const node = doc.nodes.find((n) => (n.extras?.anatomyName ?? n.name) === name && n.mesh !== undefined);
if (!node) throw Error("Peça não encontrada: " + name);
const part = structuredClone(doc.meshes[node.mesh].primitives[0]), draco = part.extensions.KHR_draco_mesh_compression, view = doc.bufferViews[draco.bufferView];
const data = body.subarray(view.byteOffset ?? 0, (view.byteOffset ?? 0) + view.byteLength), accessors = [];
const keep = (i) => accessors.push(doc.accessors[i]) - 1;
for (const key of Object.keys(part.attributes)) part.attributes[key] = keep(part.attributes[key]);
part.indices = keep(part.indices);
draco.bufferView = 0;
delete part.material;
const out = {
  asset: doc.asset, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ ...node, mesh: 0, children: undefined }], meshes: [{ name, primitives: [part] }], accessors,
  bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: data.length }], buffers: [{ byteLength: Math.ceil(data.length / 4) * 4 }],
  extensionsUsed: ["KHR_draco_mesh_compression"], extensionsRequired: ["KHR_draco_mesh_compression"],
};
const pad = (b, fill) => Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4, fill)]), json = pad(Buffer.from(JSON.stringify(out)), 0x20), bin = pad(data, 0);
const head = (length, type) => { const b = Buffer.alloc(8); b.writeUInt32LE(length, 0); b.writeUInt32LE(type, 4); return b; }, start = Buffer.alloc(12);
start.write("glTF", 0); start.writeUInt32LE(2, 4); start.writeUInt32LE(28 + json.length + bin.length, 8);
writeFileSync(target, Buffer.concat([start, head(json.length, 0x4e4f534a), json, head(bin.length, 0x004e4942), bin]));
console.log(name, data.length, "bytes");
