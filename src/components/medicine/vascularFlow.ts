import * as T from "three";
import type { Part } from "./atlasLayers";
import { heartShift } from "./anatomyMotion";
type Piece = Part & { mesh: T.Mesh };
type Route = {
  mesh: T.Mesh;
  path: T.Vector3[];
  rich: boolean;
  phase: "fill" | "eject" | "vein" | "artery";
  n: number;
  /** Distância do meio do vaso até a parede, em metros. */
  wall: number;
};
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
  // O ponto corre no meio do vaso. Na conta do que está na frente, ele vale como se estivesse na parede: aparece no próprio
  // vaso e some atrás dos outros. Sem isso, o azul da veia de trás apareceria em cima da artéria.
  const walls = new T.InstancedBufferAttribute(new Float32Array(1024), 1), lift = { value: 0 };
  walls.setUsage(T.DynamicDrawUsage);
  geom.setAttribute("wall", walls);
  const paint = new T.MeshBasicMaterial({ transparent: true, opacity: 0.93, depthWrite: false });
  paint.onBeforeCompile = (shader) => {
    shader.uniforms.lift = lift;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float wall;\nuniform float lift;")
      .replace("#include <project_vertex>", `#include <project_vertex>
        vec4 atWall = projectionMatrix * vec4(mvPosition.xyz * max(0.03, 1.0 - max(wall, lift) / length(mvPosition.xyz)), 1.0);
        gl_Position.z = atWall.z / atWall.w * gl_Position.w;`);
  };
  paint.customProgramCacheKey = () => "flora-sangue";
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
        !/vein|vena cava|artery|aorta|aortic arch|pulmonary trunk/i.test(raw) ||
        /coronary|portal|splenic|hepatic veins/i.test(raw)
      )
        continue;
      const points = vesselPath(mesh, raw);
      if (points.length < 2) continue;
      const curve = new T.CatmullRomCurve3(points);
      const vein = /vein|vena cava/i.test(raw), path = curve.getSpacedPoints(100);
      routes.set(id, {
        mesh,
        path,
        wall: vesselRadius(mesh, path) * 1.3 + 0.0015,
        rich: vein === /pulmonary/i.test(raw),
        phase: vein ? "vein" : /ascending aorta|pulmonary trunk/i.test(raw) ? "eject" : "artery",
        n: T.MathUtils.clamp(Math.round(curve.getLength() / 0.024), 3, 18),
      });
    }
    const center = (re: RegExp) => {
      const p = parts.find((p) => re.test(p.raw));
      return p && { mesh: p.mesh, c: new T.Box3().setFromObject(p.mesh).getCenter(new T.Vector3()) };
    };
    for (const side of ["right", "left"]) {
      const atrium = center(new RegExp("^" + side + " atrium$", "i")),
        vent = center(new RegExp("^" + side + " ventricle$", "i"));
      if (!atrium || !vent) continue;
      const rich = side === "left";
      const outlet = parts.find((p) => (rich ? /^ascending aorta$/i : /^pulmonary trunk$/i).test(p.raw));
      const out = outlet && routes.get(outlet.id)?.path[0];
      routes.set(side + " inlet", {
        mesh: atrium.mesh,
        wall: 0.07,
        rich,
        phase: "fill",
        n: 4,
        path: new T.LineCurve3(atrium.c, vent.c).getPoints(100),
      });
      if (out)
        routes.set(side + " outlet", {
          mesh: vent.mesh,
          wall: 0.07,
          rich,
          phase: "eject",
          n: 4,
          path: new T.LineCurve3(vent.c, out).getPoints(100),
        });
    }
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
      const { phase, path, n, wall } = route;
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
          dot * (0.58 + level * 0.42) * Math.min(1, u * 15, (1 - u) * 15),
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
