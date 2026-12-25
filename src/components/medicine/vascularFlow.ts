import * as T from "three";
import type { Part } from "./atlasLayers";
import { heartShift } from "./anatomyMotion";
import { follow } from "./atlasFit";
import { throughWall } from "./flowDepth";
import { vesselLines } from "./vesselLines";
type Piece = Part & { mesh: T.Mesh };
type Route = {
  mesh: T.Mesh;
  path: T.Vector3[];
  rich: boolean;
  phase: "fill" | "eject" | "vein" | "artery";
  n: number;
  /** Distância do meio do vaso até a parede, em metros. */
  wall: number;
  /** Raio do vaso, em metros: em vaso fino o ponto encolhe para não sair dele. */
  radius: number;
};
/**
 * O sangue dentro do coração, pelo meio de cada câmara e de cada valva, em milímetros. O lado direito nunca encontra o esquerdo.
 * Medido no vão das câmaras e nas abas das valvas do modelo.
 */
const chambers: { from: RegExp; rich: boolean; phase: "fill" | "eject"; spots: [number, number, number][] }[] = [
  // Cavas, átrio direito, valva tricúspide e ventrículo direito.
  { from: /^right atrium$/i, rich: false, phase: "fill", spots: [[-19, 1339, 12], [-17, 1318, 22], [-18, 1300, 17], [-13, 1286, 21], [-3, 1277, 31], [9, 1268, 46], [22, 1257, 51]] },
  { from: /^right atrium$/i, rich: false, phase: "fill", spots: [[-12.5, 1251, 9.5], [-16, 1268, 7], [-16, 1279, 13], [-9, 1280, 25], [2, 1273, 37], [14, 1262, 48]] },
  { from: /^right ventricle$/i, rich: false, phase: "eject", spots: [[28, 1253, 50], [14, 1264, 52], [12, 1279, 56], [15.5, 1294, 58], [18, 1306, 58], [25, 1316, 51], [29, 1325, 46]] },
  // Veias pulmonares, átrio esquerdo, valva mitral e ventrículo esquerdo.
  { from: /^left atrium$/i, rich: true, phase: "fill", spots: [[-3, 1306, -14], [10, 1305, -12], [22, 1297, -3], [32, 1288, 8], [42, 1279, 19], [49, 1266, 25]] },
  { from: /^left atrium$/i, rich: true, phase: "fill", spots: [[32, 1321, 2], [21, 1314, -8], [23, 1300, -3], [34, 1289, 10], [45, 1277, 22], [52, 1260, 27]] },
  { from: /^left ventricle$/i, rich: true, phase: "eject", spots: [[51.5, 1256, 26], [48, 1271, 25], [44, 1287, 23], [36, 1302, 20], [26, 1310, 19], [15, 1316, 24], [9, 1327, 26]] },
];
export function vesselPath(mesh: T.Mesh, name: string) {
  const vein = /vein|vena cava/i.test(name);
  const transverse = /subclavian|renal|pulmonary (artery|vein)|brachiocephalic vein|aortic arch/i.test(name);
  const axis = transverse ? "x" : "y";
  const bounds = new T.Box3().setFromObject(mesh);
  const length = bounds.max[axis] - bounds.min[axis];
  if (length < 0.004) return [];
  const pts = mesh.geometry.attributes.position;
  const bins = Array.from({ length: Math.min(64, Math.max(6, Math.round(length / 0.006))) }, () => ({
    v: new T.Vector3(),
    n: 0,
  }));
  const p = new T.Vector3();
  for (let i = 0; i < pts.count; i++) {
    p.fromBufferAttribute(pts, i).applyMatrix4(mesh.matrixWorld);
    const bin =
      bins[
        T.MathUtils.clamp(Math.floor(((p[axis] - bounds.min[axis]) / length) * bins.length), 0, bins.length - 1)
      ];
    bin.v.add(p);
    bin.n++;
  }
  const path = bins.filter((b) => b.n).map((b) => b.v.divideScalar(b.n));
  // In the reference frame, +x points to the subject's left and +y to the head.
  const reverse = transverse
    ? !/aortic arch/i.test(name) && bounds.min.x + bounds.max.x > 0 === vein
    : vein
      ? /jugular|superior vena cava/i.test(name)
      : !/ascending aorta|carotid|pulmonary trunk/i.test(name);
  return reverse ? path.reverse() : path;
}
/** Raio médio do vaso em volta do caminho do sangue. */
export function vesselRadius(mesh: T.Mesh, path: T.Vector3[]) {
  const pts = mesh.geometry.attributes.position, p = new T.Vector3(), step = Math.max(1, Math.floor(pts.count / 90));
  let sum = 0, n = 0;
  for (let i = 0; i < pts.count; i += step, n++) {
    p.fromBufferAttribute(pts, i).applyMatrix4(mesh.matrixWorld);
    sum += Math.sqrt(path.reduce((least, q) => Math.min(least, q.distanceToSquared(p)), Infinity));
  }
  return n ? sum / n : 0;
}
export function bloodStreams() {
  const routes = new Map<string, Route>();
  const geom = new T.SphereGeometry(1, 12, 8),
    pos = geom.attributes.position;
  for (let i = 0; i < pos.count; i++)
    pos.setZ(i, pos.getZ(i) * (0.21 + 0.54 * (pos.getX(i) ** 2 + pos.getY(i) ** 2)));
  // O ponto corre no meio do vaso, aparece no próprio vaso e some atrás dos outros. Sem isso, o azul da veia de trás apareceria
  // em cima da artéria.
  const walls = new T.InstancedBufferAttribute(new Float32Array(1024), 1);
  walls.setUsage(T.DynamicDrawUsage);
  geom.setAttribute("wall", walls);
  const paint = new T.MeshBasicMaterial({ transparent: true, opacity: 0.93, depthWrite: false });
  const lift = throughWall(paint, "sangue");
  const markers = new T.InstancedMesh(geom, paint, 1024);
  markers.renderOrder = 12;
  markers.frustumCulled = false;
  markers.visible = false;
  const particle = new T.Object3D(),
    hot = new T.Color("#ff936f"),
    cool = new T.Color("#74e9ff");
  function build(parts: Piece[]) {
    for (const { id, raw, mesh } of parts) {
      if (
        routes.has(id) ||
        !/vein|vena cava|arter(y|ies)|aorta|aortic arch|pulmonary trunk|(palmar|plantar|venous) (arch|network)/i.test(raw) ||
        /coronary|interventricular|circumflex artery of heart|portal|splenic|hepatic veins/i.test(raw)
      )
        continue;
      const vein = /vein|vena cava|venous/i.test(raw);
      const add = (key: string, points: T.Vector3[], radius?: number) => {
        const curve = new T.CatmullRomCurve3(points, false, "centripetal"), path = curve.getSpacedPoints(100), r = radius ?? vesselRadius(mesh, path);
        routes.set(key, {
          mesh,
          path,
          wall: r * 1.3 + 0.0015,
          radius: r,
          rich: vein === /pulmonary/i.test(raw),
          phase: vein ? "vein" : /ascending aorta|pulmonary trunk/i.test(raw) ? "eject" : "artery",
          n: T.MathUtils.clamp(Math.round(curve.getLength() / 0.024), radius ? 1 : 3, 18),
        });
      };
      // Vasos em par, com ramos ou muito curvos: um caminho medido por tubo. Os outros são retos e saem da própria malha.
      const traced = vesselLines(raw);
      if (traced.length)
        traced.forEach(({ points, radius }, n) => {
          const way = points.map((p) => follow(mesh, raw, p));
          add(n ? id + "/" + n : id, vein ? way.reverse() : way, radius);
        });
      else {
        const points = vesselPath(mesh, raw);
        if (points.length > 1) add(id, points);
      }
    }
    chambers.forEach(({ from, rich, phase, spots }, n) => {
      const chamber = parts.find((p) => from.test(p.raw));
      if (!chamber || routes.has("câmara " + n)) return;
      const path = new T.CatmullRomCurve3(spots.map(([x, y, z]) => new T.Vector3(x, y, z).multiplyScalar(0.001)), false, "centripetal").getSpacedPoints(100);
      routes.set("câmara " + n, { mesh: chamber.mesh, wall: 0.07, radius: 0.01, rich, phase, n: 4, path });
    });
  }
  /** `dot`: raio de cada ponto, em metros. `through`: quanto de corpo o sangue atravessa para continuar à vista (de longe, tudo).
   *  `beat`: [ventrículos, átrios] do batimento, para o sangue acompanhar a parede perto do coração. */
  function tick(t: number, level: number, dot: number, through: number, focus?: Set<string>, beat?: readonly [number, number]) {
    lift.value = through;
    const e = T.MathUtils.smoothstep(t, 0.5, 0.75),
      fill = T.MathUtils.smoothstep(t, 0, 0.25);
    let index = 0;
    for (const route of routes.values()) {
      if (!route.mesh.visible || (focus && !focus.has(route.mesh.userData.atlasId))) continue;
      const { phase, path, n, wall, radius } = route, bead = Math.min(dot, Math.max(radius * 0.85, dot * 0.45));
      if ((phase === "fill" && t >= 0.25) || (phase === "eject" && (t < 0.5 || t >= 0.75))) continue;
      const progress =
        phase === "fill" ? fill : phase === "eject" ? e : phase === "vein" ? t : t * 0.55 + 0.45 * e;
      for (let i = 0; i < n && index < 1024; i++) {
        const u = ((i + progress * (phase === "eject" || phase === "fill" ? n : 2)) % n) / n;
        const j = Math.min(99, Math.floor(u * 100));
        particle.position.lerpVectors(path[j], path[j + 1], u * 100 - j);
        if (beat) {
          const [dx, dy, dz] = heartShift([particle.position.x, particle.position.y, particle.position.z], beat[0], beat[1]);
          particle.position.x += dx;
          particle.position.y += dy;
          particle.position.z += dz;
        }
        particle.rotation.set(0.35 * Math.sin(u * 14), 0.6 * Math.sin(u * 18), i);
        particle.scale.setScalar(
          bead * (0.58 + level * 0.42) * Math.min(1, u * 15, (1 - u) * 15),
        );
        particle.updateMatrix();
        walls.setX(index, wall);
        markers.setMatrixAt(index, particle.matrix);
        markers.setColorAt(index++, route.rich ? hot : cool);
      }
    }
    markers.count = index;
    walls.needsUpdate = true;
    markers.instanceMatrix.needsUpdate = true;
    if (markers.instanceColor) markers.instanceColor.needsUpdate = true;
  }
  return {
    markers,
    invalidate: () => routes.clear(),
    build,
    tick,
    dispose() {
      routes.clear();
      markers.dispose();
      geom.dispose();
      markers.material.dispose();
    },
  };
}
