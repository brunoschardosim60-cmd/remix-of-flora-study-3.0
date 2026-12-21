import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { biologicalMaterial } from "./labTissue";

type Add = (mesh: T.Mesh, name: string, detail: string, color: string, step: number) => void;
type Vec = [number, number, number];

/** Fases na ordem da animação. Textos de OpenStax A&P 2e, 3.5 (Crescimento e divisão celular). */
export const mitosisPhases = [
  {
    name: "Intérfase · G2",
    text: "O DNA já foi copiado na fase S, que costuma durar 8 a 10 horas, e a célula se prepara para dividir na G2, de cerca de 5 horas. O DNA está solto, como cromatina, e os dois centrossomos ainda estão juntos perto do núcleo.",
  },
  {
    name: "Prófase",
    text: "A cromatina se condensa em cromossomos visíveis, cada um com duas cromátides irmãs. O nucléolo some, o envoltório nuclear se desfaz, os centrossomos se afastam e o fuso mitótico começa a se formar.",
  },
  {
    name: "Prometáfase",
    text: "Microtúbulos do fuso se prendem aos cinetócoros, no centrômero de cada cromossomo, e começam a levá-los para o meio da célula.",
  },
  {
    name: "Metáfase",
    text: "As cromátides irmãs se alinham na placa metafásica, entre os dois polos. Ponto de checagem: a anáfase só começa quando todas estão presas ao fuso e alinhadas.",
  },
  {
    name: "Anáfase",
    text: "As cromátides irmãs se separam e são puxadas pelos cinetócoros para polos opostos, enquanto os microtúbulos encurtam. Dura poucos minutos.",
  },
  {
    name: "Telófase",
    text: "Formam-se dois núcleos-filhos: os cromossomos se descondensam, os nucléolos reaparecem, o envoltório nuclear se refaz e o fuso se desfaz.",
  },
  {
    name: "Citocinese",
    text: "Um sulco de clivagem, uma faixa contrátil de microfilamentos de actina, aperta o citoplasma até separar duas células-filhas, cada uma com 46 cromossomos.",
  },
] as const;

/** Tempo da animação em fases (0 a 7). Fica fora do React para o motor ler a cada quadro, como o olho. */
export const mitosisControl = { t: 0.4, playing: true, speed: 0.22 };
/** Instante que melhor mostra cada fase, para os botões. */
export const phaseMoments = [0.5, 1.7, 2.75, 3.5, 4.75, 5.8, 6.75];
export const phaseAt = (t: number) => Math.min(mitosisPhases.length - 1, Math.max(0, Math.floor(t)));

const smooth = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const ramp = (t: number, a: number, b: number) => smooth((t - a) / (b - a));

/** Estado de cada processo (0 a 1) no instante t. Separado da geometria para poder ser testado. */
export function mitosisState(t: number) {
  const poles = ramp(t, 1.0, 2.2);
  const elong = ramp(t, 4.2, 5.3);
  return {
    chromatin: 1 - ramp(t, 1.0, 1.6),
    condensed: ramp(t, 1.0, 1.8),
    chromosomes: ramp(t, 1.0, 1.3) * (1 - ramp(t, 5.3, 5.9)),
    nucleolus: 1 - ramp(t, 1.0, 1.35),
    envelope: 1 - ramp(t, 1.45, 2.0),
    poles,
    spindle: ramp(t, 1.3, 2.2) * (1 - ramp(t, 5.0, 5.6)),
    attach: ramp(t, 2.0, 2.6),
    align: ramp(t, 2.3, 3.0),
    separate: ramp(t, 4.0, 4.9),
    elong,
    daughterEnvelope: ramp(t, 5.1, 5.8),
    daughterChromatin: ramp(t, 5.3, 6.0),
    daughterNucleolus: ramp(t, 5.4, 6.0),
    furrow: ramp(t, 5.5, 6.9),
    /** Distância do polo ao centro no eixo do fuso. */
    pole: 0.82 * (1 + 0.28 * elong),
  };
}

// Quatro cromossomos com tamanhos diferentes (a célula humana tem 46).
const chromosomes: { half: number; color: string; start: Vec; axis: Vec; plate: number }[] = [
  { half: 0.15, color: "#e0627a", start: [-0.15, 0.12, 0.05], axis: [0.6, 0.7, 0.3], plate: 0.2 },
  { half: 0.125, color: "#5aa3e0", start: [0.12, 0.1, -0.08], axis: [-0.3, 0.4, 0.86], plate: 1.75 },
  { half: 0.105, color: "#f0b84a", start: [-0.05, -0.14, 0.1], axis: [0.8, -0.2, 0.55], plate: 3.3 },
  { half: 0.085, color: "#6cc58f", start: [0.16, -0.1, 0.06], axis: [0.1, 0.9, -0.4], plate: 4.85 },
];

/** Onde ficam centrômero e cinetócoro de cada cromátide no instante t. Sinal: -1 vai para o polo esquerdo, +1 para o direito. */
export function chromatidAt(t: number, c: number, sign: 1 | -1) {
  const k = mitosisState(t);
  const chromo = chromosomes[c];
  const plateAxis = new T.Vector3(0, Math.cos(chromo.plate), Math.sin(chromo.plate));
  const platePos = new T.Vector3(0, 0.22 * Math.cos(chromo.plate + 1.2), 0.22 * Math.sin(chromo.plate + 1.2));
  const centro = new T.Vector3(...chromo.start).lerp(platePos, k.align);
  const axis = new T.Vector3(...chromo.axis).normalize().lerp(plateAxis, k.align).normalize();
  // As irmãs ficam lado a lado; na metáfase cada uma olha para um polo.
  const side = new T.Vector3(1, 0, 0).cross(axis).cross(axis).normalize().multiplyScalar(-1);
  const face = side.lerp(new T.Vector3(1, 0, 0), k.align).normalize();
  const thick = 0.028 * (0.35 + 0.65 * k.condensed);
  const kinetochore = centro.clone().addScaledVector(face, sign * thick * 2);
  // Na anáfase o cinetócoro vai à frente e os braços ficam para trás, voltados para o meio.
  const goal = new T.Vector3(sign * (k.pole - 0.3), centro.y * 0.55, centro.z * 0.55);
  kinetochore.lerp(goal, k.separate);
  const bend = ramp(t, 4.0, 4.35);
  const dir = axis.clone().lerp(new T.Vector3(-sign, 0, 0), bend).normalize();
  const half = chromo.half * (1 + 1.4 * (1 - k.condensed)) * (1 - 0.35 * ramp(t, 5.2, 5.8));
  const center = kinetochore
    .clone()
    .addScaledVector(face, -sign * thick * (1 - bend))
    .addScaledVector(dir, half * 0.85 * bend);
  return { kinetochore, center, dir, half, thick, face };
}

export function mitosisModel(add: Add) {
  const up = new T.Vector3(0, 1, 0),
    zAxis = new T.Vector3(0, 0, 1);
  const m = new T.Matrix4(),
    q = new T.Quaternion(),
    v = new T.Vector3(),
    w = new T.Vector3(),
    size = new T.Vector3();
  const place = (mesh: T.InstancedMesh, i: number, at: T.Vector3, rot: T.Quaternion, scale: T.Vector3) => {
    m.compose(at, rot, scale);
    mesh.setMatrixAt(i, m);
  };
  const instanced = (geo: T.BufferGeometry, color: string, count: number) => {
    const mesh = new T.InstancedMesh(geo, biologicalMaterial(color, "cell"), count);
    mesh.frustumCulled = false;
    return mesh;
  };
  // Haste de 0 a 1 em y, para ligar dois pontos.
  const rod = new T.CylinderGeometry(1, 1, 1, 6, 1, true).translate(0, 0.5, 0);
  const link = (mesh: T.InstancedMesh, i: number, a: T.Vector3, b: T.Vector3, r: number) => {
    w.subVectors(b, a);
    const length = w.length();
    q.setFromUnitVectors(up, length > 1e-6 ? w.normalize() : up);
    place(mesh, i, a, q, size.set(r, Math.max(1e-4, length), r));
  };

  // Membrana: esfera que se alonga na anáfase e se estrangula no sulco de clivagem.
  const membraneGeo = new T.SphereGeometry(1, 72, 54);
  const base = Float32Array.from(membraneGeo.attributes.position.array);
  const membrane = new T.Mesh(membraneGeo, biologicalMaterial("#5fb3a8", "cell"));
  membrane.userData.glass = 0.2;
  membrane.frustumCulled = false;

  const tangle = mergeGeometries(
    [0, 1, 2, 3].map((n) => {
      let seed = 7 + n * 13;
      const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
      const p = new T.Vector3(rand() * 0.3, rand() * 0.3, rand() * 0.3);
      const points = Array.from({ length: 26 }, () => {
        p.add(new T.Vector3(rand(), rand(), rand()).multiplyScalar(0.32));
        if (p.length() > 0.8) p.multiplyScalar(0.8 / p.length());
        return p.clone();
      });
      return new T.TubeGeometry(new T.CatmullRomCurve3(points), 160, 0.022, 5, false);
    }),
  );
  const chromatin = instanced(tangle, "#8b5bb5", 3);
  const chromatids = instanced(new T.CapsuleGeometry(1, 2, 6, 12), "#ffffff", 8);
  chromosomes.forEach((c, i) => {
    chromatids.setColorAt(i * 2, new T.Color(c.color));
    chromatids.setColorAt(i * 2 + 1, new T.Color(c.color));
  });
  const kinetochores = instanced(new T.SphereGeometry(1, 12, 8), "#f2f0e6", 8);
  const tubes = instanced(rod, "#bfe8f5", 8 * 3 + 24 + 20);
  const centrioles = instanced(new T.CylinderGeometry(1, 1, 1, 12), "#f4d35e", 4);
  const patchCount = 110;
  const envelope = instanced(new T.SphereGeometry(1, 10, 6).scale(1, 1, 0.18), "#b98fd0", patchCount * 3);
  // Translúcido, para a cromatina aparecer dentro do núcleo.
  envelope.userData.glass = 0.55;
  const nucleoli = instanced(new T.SphereGeometry(1, 18, 12), "#4b2463", 3);
  const ring = new T.Mesh(new T.TorusGeometry(1, 0.04, 10, 64).rotateY(Math.PI / 2), biologicalMaterial("#e86f51", "cell"));
  ring.frustumCulled = false;

  const sphere = Array.from({ length: patchCount }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / patchCount,
      r = Math.sqrt(1 - y * y),
      a = i * 2.39996;
    return { n: new T.Vector3(r * Math.cos(a), y, r * Math.sin(a)), delay: ((i * 0.618) % 1) * 0.5 };
  });
  const polarAngles = Array.from({ length: 12 }, (_, i) => [(i / 12) * Math.PI * 2, 0.12 + 0.2 * ((i * 0.37) % 1)] as const);
  const astralAngles = Array.from({ length: 10 }, (_, i) => [(i / 10) * Math.PI * 2, 0.5 + 0.5 * ((i * 0.53) % 1)] as const);

  function shape(t: number) {
    const k = mitosisState(t);
    const pos = membraneGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = base[i * 3] * (1 + 0.28 * k.elong);
      const squeeze = 1 - 0.06 * k.elong - 0.93 * k.furrow * Math.exp(-((x / 0.32) ** 2));
      pos.setXYZ(i, x, base[i * 3 + 1] * squeeze, base[i * 3 + 2] * squeeze);
    }
    pos.needsUpdate = true;
    membraneGeo.computeVertexNormals();
    membraneGeo.computeBoundingSphere();
    const waist = 1 - 0.06 * k.elong - 0.93 * k.furrow;
    ring.scale.setScalar(waist * ramp(t, 5.3, 5.6) + 1e-4);

    const daughters = [-1, 1].map((s) => new T.Vector3(s * (k.pole - 0.32), 0, 0));
    const none = new T.Quaternion();
    place(chromatin, 0, v.set(0, 0, 0), none, size.setScalar(0.46 * k.chromatin + 1e-4));
    daughters.forEach((d, j) => place(chromatin, j + 1, d, none, size.setScalar(0.3 * k.daughterChromatin + 1e-4)));
    place(nucleoli, 0, v.set(0.08, 0.05, 0.05), none, size.setScalar(0.1 * k.nucleolus + 1e-4));
    daughters.forEach((d, j) => place(nucleoli, j + 1, v.copy(d).add(w.set(0.04, 0.03, 0)), none, size.setScalar(0.07 * k.daughterNucleolus + 1e-4)));

    // Envoltório nuclear em placas: se fragmenta na prófase e se refaz em volta dos núcleos-filhos.
    sphere.forEach(({ n, delay }, i) => {
      const gone = Math.min(1, Math.max(0, (1 - k.envelope) * 1.5 - delay));
      q.setFromUnitVectors(zAxis, n);
      place(envelope, i, v.copy(n).multiplyScalar(0.46 + 0.14 * gone), q, size.setScalar(0.46 * 0.24 * (1 - gone) + 1e-4));
      daughters.forEach((d, j) => {
        const built = Math.min(1, Math.max(0, k.daughterEnvelope * 1.5 - delay));
        place(envelope, patchCount * (j + 1) + i, v.copy(n).multiplyScalar(0.3).add(d), q, size.setScalar(0.3 * 0.24 * built + 1e-4));
      });
    });

    // Centrossomos: juntos acima do núcleo, depois um em cada polo.
    const poles = [-1, 1].map((s) => {
      const angle = Math.PI / 2 + (s * -Math.PI) / 2 * k.poles + (s < 0 ? 0.12 : -0.12) * (1 - k.poles);
      const r = 0.58 + (k.pole - 0.58) * k.poles;
      return new T.Vector3(r * Math.cos(angle), r * Math.sin(angle), 0.02 * s);
    });
    poles.forEach((p, j) => {
      place(centrioles, j * 2, p, q.identity(), size.set(0.024, 0.085, 0.024));
      q.setFromAxisAngle(new T.Vector3(1, 0, 0), Math.PI / 2);
      place(centrioles, j * 2 + 1, v.copy(p).add(w.set(0.03, 0.02, 0)), q, size.set(0.024, 0.085, 0.024));
    });

    // Cromátides e cinetócoros.
    let tube = 0;
    const fiber = 0.0055 * k.spindle;
    chromosomes.forEach((_, c) =>
      ([-1, 1] as const).forEach((sign, s) => {
        const i = c * 2 + s;
        const at = chromatidAt(t, c, sign);
        q.setFromUnitVectors(up, at.dir);
        const r = at.thick * k.chromosomes + 1e-4;
        place(chromatids, i, at.center, q, size.set(r, (at.half / 2) * k.chromosomes + 1e-4, r));
        q.setFromUnitVectors(zAxis, at.face.clone().multiplyScalar(sign));
        const kin = 0.026 * ramp(t, 1.9, 2.2) * (1 - ramp(t, 5.0, 5.4)) + 1e-4;
        place(kinetochores, i, at.kinetochore, q, size.set(kin, kin, kin * 0.45));
        // Microtúbulos do cinetócoro: saem do polo do mesmo lado e crescem até prender.
        const pole = poles[s];
        for (let f = 0; f < 3; f++) {
          w.set(0, (f - 1) * 0.012, (f - 1) * 0.008);
          const end = v.copy(pole).lerp(at.kinetochore, 0.35 + 0.65 * k.attach).add(w);
          link(tubes, tube++, pole, end.clone(), fiber);
        }
      }),
    );
    // Microtúbulos polares (se cruzam no meio) e astrais (abrem para a membrana).
    poles.forEach((pole, j) => {
      const s = j === 0 ? -1 : 1;
      polarAngles.forEach(([a, rad]) =>
        link(tubes, tube++, pole, new T.Vector3(-s * 0.12, rad * Math.cos(a), rad * Math.sin(a)), fiber),
      );
      astralAngles.forEach(([a, spread]) => {
        const out = new T.Vector3(s, spread * Math.cos(a), spread * Math.sin(a)).normalize().multiplyScalar(0.26);
        link(tubes, tube++, pole, pole.clone().add(out), fiber);
      });
    });
    for (const mesh of [chromatin, chromatids, kinetochores, tubes, centrioles, envelope, nucleoli]) {
      mesh.instanceMatrix.needsUpdate = true;
      // O raio de seleção precisa acompanhar as peças que se movem.
      mesh.boundingSphere = null;
    }
  }

  let shown = -1,
    last = -1;
  const step = (dt: number, now: number) => {
    if (now === last) return true;
    last = now;
    if (mitosisControl.playing) mitosisControl.t = (mitosisControl.t + Math.min(dt, 0.1) * mitosisControl.speed) % mitosisPhases.length;
    if (mitosisControl.t !== shown) {
      shown = mitosisControl.t;
      shape(shown);
    }
    return true;
  };

  // A caixa de cada peça é medida com tudo visível (metáfase); depois volta ao instante atual.
  shape(3.5);
  const parts: [T.Mesh, string, string, string][] = [
    [membrane, "Membrana plasmática", "Na anáfase a célula se alonga; na citocinese o sulco de clivagem a estrangula até separar duas células-filhas.", "#5fb3a8"],
    [chromatin, "Cromatina", "DNA descondensado. Na prófase ele se condensa em cromossomos; na telófase volta a se soltar dentro dos núcleos-filhos.", "#8b5bb5"],
    [chromatids, "Cromossomos · 4 de 46", "Cada cromossomo copiado tem duas cromátides irmãs unidas no centrômero. Depois da fase S a célula humana tem 46 cromossomos e 92 cromátides; aqui aparecem 4, cada um de uma cor.", "#e0627a"],
    [kinetochores, "Cinetócoros", "Ficam no centrômero. Na prometáfase os microtúbulos do fuso se prendem a eles; na anáfase puxam cada cromátide para um polo enquanto os microtúbulos encurtam.", "#f2f0e6"],
    [tubes, "Fuso mitótico", "Microtúbulos que saem dos centrossomos: uns se prendem aos cinetócoros, outros se cruzam no meio da célula ou se abrem em direção à membrana.", "#bfe8f5"],
    [centrioles, "Centrossomos", "Cada um tem um par de centríolos. Na prófase eles se afastam e vão para polos opostos.", "#f4d35e"],
    [envelope, "Envoltório nuclear", "Se desfaz no fim da prófase e se refaz em volta de cada núcleo-filho na telófase.", "#b98fd0"],
    [nucleoli, "Nucléolo", "Some no começo da prófase e reaparece na telófase.", "#4b2463"],
    [ring, "Sulco de clivagem", "Faixa contrátil de microfilamentos de actina que aperta a célula na citocinese.", "#e86f51"],
  ];
  for (const [mesh, name, detail, color] of parts) {
    mesh.userData.tick = step;
    add(mesh, name, detail, color, 0);
  }
  shape(mitosisControl.t);
  shown = mitosisControl.t;
}
