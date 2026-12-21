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
export function bloodStreams() {
  const routes = new Map<string, Route>();
  const geom = new T.SphereGeometry(1, 12, 8),
    pos = geom.attributes.position;
  for (let i = 0; i < pos.count; i++)
    pos.setZ(i, pos.getZ(i) * (0.21 + 0.54 * (pos.getX(i) ** 2 + pos.getY(i) ** 2)));
  const markers = new T.InstancedMesh(
    geom,
    new T.MeshBasicMaterial({ transparent: true, opacity: 0.93, depthTest: false, depthWrite: false }),
    1024,
  );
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
      const vein = /vein|vena cava/i.test(raw);
      routes.set(id, {
        mesh,
        path: curve.getSpacedPoints(100),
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
        rich,
        phase: "fill",
        n: 4,
        path: new T.LineCurve3(atrium.c, vent.c).getPoints(100),
      });
      if (out)
        routes.set(side + " outlet", {
          mesh: vent.mesh,
          rich,
          phase: "eject",
          n: 4,
          path: new T.LineCurve3(vent.c, out).getPoints(100),
        });
    }
  }
  /** `beat`: [ventrículos, átrios] do batimento, para o sangue acompanhar a parede perto do coração. */
  function tick(t: number, level: number, wide: boolean, focus?: Set<string>, beat?: readonly [number, number]) {
    const e = T.MathUtils.smoothstep(t, 0.5, 0.75),
      fill = T.MathUtils.smoothstep(t, 0, 0.25);
    let index = 0;
    for (const route of routes.values()) {
      if (!route.mesh.visible || (focus && !focus.has(route.mesh.userData.atlasId))) continue;
      const { phase, path, n } = route;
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
          (wide ? 0.0046 : 0.00215) * (0.58 + level * 0.42) * Math.min(1, u * 15, (1 - u) * 15),
        );
        particle.updateMatrix();
        markers.setMatrixAt(index, particle.matrix);
        markers.setColorAt(index++, route.rich ? hot : cool);
      }
    }
    markers.count = index;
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
