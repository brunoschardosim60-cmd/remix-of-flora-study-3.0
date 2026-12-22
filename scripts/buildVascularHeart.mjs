import { readFileSync, writeFileSync } from "node:fs";

// Recorte da exportação HD do Z-Anatomy. Mantém os dados Draco e todas as
// transformações do tórax, inclusive a rotação das quatro paredes cardíacas.
const directory = new URL("../public/medicine/models/", import.meta.url);
const source = readFileSync(new URL("zanatomy-cardiovascular-hd-v2.glb", directory));
const end = 20 + source.readUInt32LE(12);
const doc = JSON.parse(source.toString("utf8", 20, end));
const binary = source.subarray(end + 8);
const nodes = [], meshes = [], accessors = [], bufferViews = [], chunks = [];
let length = 0;
const include = /^(?:left|right) pulmonary artery$|pulmonary vein$|^(?:ascending aorta|aortic arch|superior vena cava|inferior vena cava \(thoracic part\))$/i;
for (const node of doc.nodes) {
  // Os índices se referem à versão HD v2. 0–18 inclui as câmaras e o tronco
  // pulmonar. 59–70 reúne a circulação coronariana, inclusive a peça sem nome.
  if (!(node.mesh <= 18 || (node.mesh >= 59 && node.mesh <= 70) || include.test(node.extras.anatomyName))) continue;
  if (node.children) throw new Error("A hierarquia de origem mudou");
  const mesh = doc.meshes[node.mesh];
  nodes.push({ ...node, mesh: meshes.length });
  meshes.push(mesh);
  for (const primitive of mesh.primitives) {
    const ext = primitive.extensions.KHR_draco_mesh_compression;
    const view = doc.bufferViews[ext.bufferView];
    const start = view.byteOffset ?? 0;
    chunks.push(binary.subarray(start, start + view.byteLength));
    ext.bufferView = bufferViews.push({ ...view, byteOffset: length }) - 1;
    const padding = (4 - view.byteLength % 4) % 4;
    chunks.push(Buffer.alloc(padding));
    length += view.byteLength + padding;
    const remap = index => {
      if (doc.accessors[index].bufferView != null) throw new Error("Atributo fora do bloco Draco");
      return accessors.push(doc.accessors[index]) - 1;
    };
    if (primitive.indices !== undefined) primitive.indices = remap(primitive.indices);
    for (const name of Object.keys(primitive.attributes)) primitive.attributes[name] = remap(primitive.attributes[name]);
  }
}
if (nodes.length !== 41) throw new Error("Seleção incompleta: " + nodes.length);
const gltf = {
  ...doc, nodes, meshes, accessors, bufferViews, buffers: [{ byteLength: length }],
  asset: { ...doc.asset, copyright: "Z-Anatomy / Gauthier Kervyn et al., BodyParts3D/DBCLS, CC BY-SA 4.0" },
  scene: 0, scenes: [{ nodes: nodes.map((_, i) => i) }],
};
const json = Buffer.from(JSON.stringify(gltf));
const header = Buffer.alloc(20), binHeader = Buffer.alloc(8);
const padding = Buffer.alloc((4 - json.length % 4) % 4, 32);
header.write("glTF");
header.writeUInt32LE(2,4);
header.writeUInt32LE(28 + json.length + padding.length + length,8);
header.writeUInt32LE(json.length + padding.length,12);
header.write("JSON",16);
binHeader.writeUInt32LE(length);
binHeader.write("BIN\0",4);
writeFileSync(new URL("zanatomy-heart-vessels-v1.glb", directory), Buffer.concat([header,json,padding,binHeader,...chunks]));
