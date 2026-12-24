import { readFileSync, writeFileSync } from "node:fs";

// Rins, baço e timo não vêm em zanatomy-organs-hd-v2.glb. Este recorte tira só
// essas cinco peças do pacote dos sistemas internos, com os dados Draco e as
// posições originais, para a camada Vísceras não baixar o pacote inteiro.
const directory = new URL("../public/medicine/models/", import.meta.url);
const source = readFileSync(new URL("vayu-human-internal-systems-v1.glb", directory));
const end = 20 + source.readUInt32LE(12);
const doc = JSON.parse(source.toString("utf8", 20, end));
const binary = source.subarray(end + 8);
const wanted = /^(?:kidney\.[lr]|spleen|(?:left|right) lobe of thymus)$/i;
const nodes = [], meshes = [], accessors = [], bufferViews = [], chunks = [];
let length = 0;
for (const node of doc.nodes) {
  if (node.mesh === undefined || !wanted.test(node.extras?.structureId ?? "")) continue;
  if (node.children) throw new Error("A hierarquia de origem mudou");
  const { translation, rotation, scale } = node;
  const primitives = doc.meshes[node.mesh].primitives.map((primitive) => {
    const draco = primitive.extensions.KHR_draco_mesh_compression, view = doc.bufferViews[draco.bufferView], start = view.byteOffset ?? 0;
    const padding = (4 - view.byteLength % 4) % 4;
    chunks.push(binary.subarray(start, start + view.byteLength), Buffer.alloc(padding));
    const bufferView = bufferViews.push({ buffer: 0, byteOffset: length, byteLength: view.byteLength }) - 1;
    length += view.byteLength + padding;
    const copy = (index) => {
      if (doc.accessors[index].bufferView != null) throw new Error("Atributo fora do bloco Draco");
      return accessors.push(doc.accessors[index]) - 1;
    };
    return {
      mode: primitive.mode ?? 4, indices: copy(primitive.indices),
      attributes: Object.fromEntries(Object.entries(primitive.attributes).map(([name, index]) => [name, copy(index)])),
      extensions: { KHR_draco_mesh_compression: { bufferView, attributes: draco.attributes } },
    };
  });
  nodes.push({
    name: node.extras.structureId, mesh: meshes.length, extras: { anatomyName: node.extras.structureId, anatomyType: "organ" },
    ...(translation && { translation }), ...(rotation && { rotation }), ...(scale && { scale }),
  });
  meshes.push({ name: node.extras.structureId, primitives });
}
if (nodes.length !== 5) throw new Error("Seleção incompleta: " + nodes.length);
const gltf = {
  asset: { version: "2.0", generator: "scripts/buildExtraOrgans.mjs", copyright: "Z-Anatomy / Gauthier Kervyn et al., BodyParts3D/DBCLS, via Vayu AI Anatomy, CC BY-SA 4.0" },
  extensionsUsed: ["KHR_draco_mesh_compression"], extensionsRequired: ["KHR_draco_mesh_compression"],
  scene: 0, scenes: [{ nodes: nodes.map((_, i) => i) }],
  nodes, meshes, accessors, bufferViews, buffers: [{ byteLength: length }],
};
const json = Buffer.from(JSON.stringify(gltf)), padding = Buffer.alloc((4 - json.length % 4) % 4, 32);
const header = Buffer.alloc(20), binHeader = Buffer.alloc(8);
header.write("glTF");
header.writeUInt32LE(2, 4);
header.writeUInt32LE(28 + json.length + padding.length + length, 8);
header.writeUInt32LE(json.length + padding.length, 12);
header.write("JSON", 16);
binHeader.writeUInt32LE(length);
binHeader.write("BIN\0", 4);
writeFileSync(new URL("zanatomy-organs-extra-v1.glb", directory), Buffer.concat([header, json, padding, binHeader, ...chunks]));
