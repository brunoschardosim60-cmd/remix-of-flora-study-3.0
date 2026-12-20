import { readFileSync, writeFileSync } from "node:fs";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { BufferGeometry, Float32BufferAttribute, Vector3, Box3 } from "three";
import draco from "draco3d";
import { MeshoptSimplifier as simp } from "meshoptimizer";
const dir = "public/medicine/models/";
const d = await draco.createDecoderModule({});
const loader = new GLTFLoader().setDRACOLoader({
  preload() {},
  decodeDracoFile(data, done, ids) {
    const decoder = new d.Decoder(),
      buffer = new d.DecoderBuffer(),
      m = new d.Mesh();
    buffer.Init(new Int8Array(data), data.byteLength);
    if (!decoder.DecodeBufferToMesh(buffer, m).ok()) throw Error("draco");
    const g = new BufferGeometry(),
      a = decoder.GetAttributeByUniqueId(m, ids.position),
      size = m.num_points() * 12,
      bytes = m.num_faces() * 12,
      ptr = d._malloc(Math.max(size, bytes));
    decoder.GetAttributeDataArrayForAllPoints(m, a, d.DT_FLOAT32, size, ptr);
    g.setAttribute("position", new Float32BufferAttribute(d.HEAPF32.slice(ptr / 4, (ptr + size) / 4), 3));
    decoder.GetTrianglesUInt32Array(m, bytes, ptr);
    g.setIndex(Array.from(d.HEAPU32.subarray(ptr / 4, (ptr + bytes) / 4)));
    d._free(ptr);
    d.destroy(m);
    d.destroy(buffer);
    d.destroy(decoder);
    done(g);
  },
});
async function load(file) {
  const scene = (await loader.parseAsync(readFileSync(dir + file + ".glb").buffer, "")).scene;
  scene.updateMatrixWorld(true);
  const out = [];
  scene.traverse((o) => {
    if (o.isMesh) {
      const g = o.geometry.applyMatrix4(o.matrixWorld);
      g.computeBoundingBox();
      out.push({
        name: o.userData.anatomyName || o.name,
        type: o.userData.anatomyType,
        g,
        box: g.boundingBox,
        center: g.boundingBox.getCenter(new Vector3()),
      });
    }
  });
  return out;
}

const enc = await draco.createEncoderModule({});
await simp.ready;
const thorax = new Set((await load("zanatomy-thorax-v1")).map((p) => p.name));
const groups = new Map();
const major = {
  Humerus: "Úmero",
  Radius: "Rádio",
  Ulna: "Ulna",
  Femur: "Fêmur",
  Tibia: "Tíbia",
  Fibula: "Fíbula",
  Patella: "Patela",
  Scapula: "Escápula",
  Clavicle: "Clavícula",
  Calcaneus: "Calcâneo",
  Mandible: "Mandíbula",
  "Frontal bone": "Frontal",
  "Parietal bone": "Parietal",
  "Occipital bone": "Occipital",
  "Median nerve": "Nervo mediano",
  "Radial nerve": "Nervo radial",
  "Ulnar nerve": "Nervo ulnar",
  "Sciatic nerve": "Nervo isquiático",
  "Tibial nerve": "Nervo tibial",
  "Femoral nerve": "Nervo femoral",
  "Vagus nerve (X)": "Nervo vago",
  "Spinal cord": "Medula espinal",
  "Facial nerve (VII)": "Nervo facial",
  "Radial artery": "Artéria radial",
  "Ulnar artery": "Artéria ulnar",
  "Dorsalis pedis artery": "Artéria dorsal do pé",
  "Brachial artery": "Artéria braquial",
  "Femoral artery": "Artéria femoral",
  "Great saphenous vein": "Veia safena magna",
  "Common carotid artery": "Artéria carótida comum",
  "Popliteal artery": "Artéria poplítea",
  "Internal jugular vein": "Veia jugular interna",
  "External jugular vein": "Veia jugular externa",
  "Abdominal aorta": "Aorta abdominal",
  "Thoracic aorta": "Aorta torácica",
};
function classify({ name, type, center }) {
  let { x, y } = center;
  x = Math.abs(x);
  const side = name.endsWith(".l") ? " · E" : name.endsWith(".r") ? " · D" : "";
  const plain = name.replace(/\.[lr]$/, "");
  if (
    type === "nervous" &&
    !/nerve|branch|gangli|plexus|root|spinal cord|rami|ramus|trunk|cauda equina/i.test(name)
  )
    return;
  if (type === "vascular") {
    if (/papillary|valve|leaflet|atrium|ventricle|\?/i.test(name)) return;
    type = /vein|sinus|venous|vena cava|venae|azygos/i.test(name) ? "vein" : "artery";
  }
  if (type === "muscle" && /bursa|fascia|sheath|retinaculum/i.test(name)) return;
  if (type === "bone" && thorax.has(name)) return ["bone", name, "thorax"];
  const place =
    y > 1.43
      ? "cabeça e pescoço"
      : y < 0.12
        ? "pé"
        : y < 0.48
          ? "perna"
          : y < 0.825 && x < 0.185
            ? "coxa"
            : y < 1.38 && x > 0.182
              ? y < 0.89
                ? "mão"
                : y < 1.145
                  ? "antebraço"
                  : "braço"
              : y < 1.06
                ? "abdome e pelve"
                : "tronco";
  let title = major[plain];
  if (type === "muscle")
    for (const [key, label] of Object.entries({
      "biceps brachii": "Bíceps braquial",
      "triceps brachii": "Tríceps braquial",
      "deltoid muscle": "Deltoide",
      "pectoralis major": "Peitoral maior",
      gastrocnemius: "Gastrocnêmio",
      "rectus femoris": "Reto femoral",
      "tibialis anterior": "Tibial anterior",
      "masseter muscle": "Masseter",
      "temporalis muscle": "Temporal",
      "rectus abdominis": "Reto do abdome",
      "trapezius muscle": "Trapézio",
      "latissimus dorsi": "Latíssimo do dorso",
      "gluteus maximus": "Glúteo máximo",
    }))
      if (plain.toLowerCase().includes(key)) title = label;
  return [
    type,
    (title ||
      { bone: "Ossos", muscle: "Músculos", nervous: "Nervos", artery: "Artérias", vein: "Veias" }[type] +
        " · " +
        place) + side,
    place,
  ];
}
for (const file of ["musculoskeletal", "nervous", "cardiovascular"]) {
  for (const p of await load("zanatomy-" + file + "-hd-v2")) {
    const meta = classify(p);
    if (!meta) continue;
    const [type, title, region] = meta,
      key = type + "/" + title;
    if (!groups.has(key)) groups.set(key, { type, title, region, names: [], points: [], indices: [] });
    const { names, points, indices } = groups.get(key);
    names.push(p.name);
    const { position } = p.g.attributes;
    const fraction = type === "muscle" ? 0.2 : type === "bone" ? 0.3 : 0.52;
    let faces = Uint32Array.from(p.g.index.array);
    if (faces.length > 168)
      [faces] = simp.simplify(
        faces,
        position.array,
        3,
        Math.max(168, 3 * Math.floor((faces.length * fraction) / 3)),
        0.06,
        ["Permissive"],
      );
    const remap = new Map(),
      v = new Vector3();
    for (const i of faces) {
      if (!remap.has(i)) {
        v.fromBufferAttribute(position, i);
        v.set(v.x * 3.92, v.y * 3.85 - 3.356, v.z * 3.72 + 0.315);

        remap.set(i, points.length / 3);
        points.push(v.x, v.y, v.z);
      }
      indices.push(remap.get(i));
    }
  }
  console.log(file, groups.size);
}
const ext = "KHR_draco_mesh_compression";
const json = {
  asset: {
    version: "2.0",
    generator: "Flora Study / Z-Anatomy HD regional study meshes",
    copyright: "Z-Anatomy, Gauthier Kervyn and contributors / BodyParts3D, DBCLS · CC BY-SA 4.0",
  },
  extensionsUsed: [ext],
  extensionsRequired: [ext],
  scene: 0,
  scenes: [{ nodes: [] }],
  nodes: [],
  meshes: [],
  accessors: [],
  bufferViews: [],
  buffers: [],
};
const chunks = [];
let offset = 0,
  total = 0;
for (const { type, title, region, names, points, indices } of groups.values()) {
  const i = json.nodes.length;
  const mesh = new enc.Mesh(),
    builder = new enc.MeshBuilder(),
    encoder = new enc.Encoder(),
    out = new enc.DracoInt8Array();
  builder.AddFacesToMesh(mesh, indices.length / 3, Uint32Array.from(indices));
  const attr = builder.AddFloatAttributeToMesh(
    mesh,
    enc.POSITION,
    points.length / 3,
    3,
    Float32Array.from(points),
  );
  encoder.SetAttributeQuantization(enc.POSITION, 15);
  encoder.SetSpeedOptions(6, 5);
  const len = encoder.EncodeMeshToDracoBuffer(mesh, out);
  if (len <= 0) throw Error(title);
  const data = Buffer.alloc((len + 3) & ~3);
  for (let j = 0; j < len; j++) data[j] = out.GetValue(j);
  for (const x of [mesh, builder, encoder, out]) enc.destroy(x);
  const box = new Box3().setFromArray(points);
  json.bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: len });
  json.accessors.push(
    {
      componentType: 5126,
      type: "VEC3",
      count: points.length / 3,
      min: box.min.toArray(),
      max: box.max.toArray(),
    },
    { componentType: 5125, type: "SCALAR", count: indices.length },
  );
  json.meshes.push({
    primitives: [
      {
        attributes: { POSITION: 2 * i },
        indices: 2 * i + 1,
        extensions: { [ext]: { bufferView: i, attributes: { POSITION: attr } } },
      },
    ],
  });
  json.nodes.push({ mesh: i, name: "region_" + i, extras: { type, title, region, names } });
  json.scenes[0].nodes.push(i);
  chunks.push(data);
  offset += data.length;
  total += points.length / 3;
}
json.buffers.push({ byteLength: offset });
const text = Buffer.from(JSON.stringify(json)),
  padded = Buffer.alloc((text.length + 3) & ~3, 32);
text.copy(padded);
const words = (...nums) => Buffer.from(new Uint32Array(nums).buffer);
writeFileSync(
  dir + "zanatomy-dissection-v1.glb",
  Buffer.concat([
    words(0x46546c67, 2, 28 + padded.length + offset, padded.length, 0x4e4f534a),
    padded,
    words(offset, 0x004e4942),
    ...chunks,
  ]),
);
console.log(total, offset);
