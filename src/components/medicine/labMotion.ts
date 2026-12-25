import { isBody } from "./labData";
import { heartShift as atlasShift } from "./anatomyMotion";
import { prepareBedMotion } from "./labBed";
import { BufferAttribute, MathUtils, Vector3 } from "three";
import type { LabGroup, LabPart } from "./labModels";
import type { Specimen } from "./labData";
import { interiorField, openingTargets } from "./heartInterior";

const ease = (t: number, a: number, b: number) => MathUtils.smoothstep(t, a, b);
export const beats = (s: Specimen) => s === "heart" || s === "lung" || isBody(s);

// Normalized teaching timeline. No patient data or measured pressure/volume curve.
export function phaseAt(t: number) {
  const atrial = ease(t, 0, 0.12) - ease(t, 0.12, 0.38);
  const ventricular = ease(t, 0.13, 0.45) - ease(t, 0.54, 0.88);
  const inlet = 1 - ease(t, 0.095, 0.145) + ease(t, 0.56, 0.65);
  const outlet = ease(t, 0.19, 0.23) - ease(t, 0.44, 0.49);
  const breath = ease(t, 0, 0.42) - ease(t, 0.42, 1);
  return {
    atrial,
    ventricular,
    inlet,
    outlet,
    breath,
    heart:
      t < 0.13
        ? "Contração atrial"
        : t < 0.19
          ? "Contração ventricular"
          : t < 0.49
            ? "Ejeção"
            : t < 0.56
              ? "Relaxamento"
              : "Enchimento",
    lung: t < 0.42 ? "Inspiração" : "Expiração",
  };
}

function heartField(v: Vector3, atrial: Vector3, ventricle: Vector3, lever: Vector3, radial: Vector3) {
  interiorField(v, atrial, ventricle, lever, radial);
}
export function heartShift(point: Vector3, t: number) {
  const a = new Vector3(),
    b = new Vector3();
  heartField(point, a, b, new Vector3(), new Vector3());
  const state = phaseAt(t);
  return a.multiplyScalar(state.atrial).addScaledVector(b, state.ventricular);
}

// Build displacements once. The GPU and Three's raycaster use the same interpolated positions.
export function prepareMotion(model: LabGroup, s: Specimen) {
  if (isBody(s)) {
    model.items.forEach(prepareBedMotion);
    return;
  }
  if (!beats(s)) return;
  // Usa o mesmo campo de contração do tórax nos vasos e no miocárdio.
  if (model.cardiacFrame) {
    const inverse = model.cardiacFrame.clone().invert();
    const scale = model.cardiacFrame.elements[0];
    const point = new Vector3();
    for (const { mesh } of model.items) {
      const g = mesh.geometry, position = g.attributes.position;
      const targets = [0, 1].map(() => new BufferAttribute(new Float32Array(position.count * 3), 3));
      for (let i = 0; i < position.count; i++) {
        point.fromBufferAttribute(position, i).applyMatrix4(inverse);
        const p = point.toArray();
        for (let j = 0; j < 2; j++) {
          const [x, y, z] = atlasShift(p, j, 1 - j);
          targets[j].setXYZ(i, x * scale, y * scale, z * scale);
        }
      }
      g.morphTargetsRelative = true;
      g.morphAttributes.position = targets;
      mesh.updateMorphTargets();
      g.computeBoundingSphere();
    }
    return;
  }
  const v = new Vector3(),
    d = new Vector3(),
    radial = new Vector3(),
    lever = new Vector3();
  const atrial = new Vector3();
  const tip = model.bounds.max.y,
    height = tip - model.bounds.min.y;
  for (const part of model.items) {
    const { mesh, raw, center } = part;
    const g = mesh.geometry,
      position = g.attributes.position;
    if (model.interior) {
      const opening = openingTargets(mesh);
      const shifts = [0, 1].map(() => new BufferAttribute(new Float32Array(position.count * 3), 3));
      for (let i = 0; i < position.count; i++) {
        heartField(v.fromBufferAttribute(position, i), atrial, d, lever, radial);
        shifts[0].setXYZ(i, atrial.x, atrial.y, atrial.z);
        shifts[1].setXYZ(i, d.x, d.y, d.z);
      }
      g.morphTargetsRelative = true;
      g.morphAttributes.position = opening ? [...shifts, opening.shift] : shifts;
      // Os folhetos giram bastante ao abrir: a normal acompanha, senão a luz fica presa na posição fechada.
      if (opening) {
        const still = new BufferAttribute(new Float32Array(position.count * 3), 3);
        g.morphAttributes.normal = [still, still, opening.spin];
      }
      mesh.userData.valve = opening && (/aortic|pulmonary/.test(raw) ? "outlet" : "inlet");
      mesh.updateMorphTargets();
      g.computeBoundingSphere();
      continue;
    }
    const lung = s === "lung";
    const valve = raw.includes("valve");
    const openingAxis = raw.includes("mitral")
      ? new Vector3(0.8, -0.5, 0.29)
      : raw.includes("tricuspid")
        ? new Vector3(0.94, -0.15, 0.29)
        : raw.includes("pulmonary")
          ? new Vector3(-0.42, 0.86, -0.26)
          : new Vector3(-0.45, 0.86, 0.22);
    openingAxis.normalize();
    const targets = Array.from(
      { length: lung ? 1 : valve ? 3 : 2 },
      () => new BufferAttribute(new Float32Array(position.count * 3), 3),
    );
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i);
      if (lung) {
        // More excursion at the bases than the apices. Shared field keeps segments together.
        const h = (tip - v.y) / height;
        targets[0].setXYZ(
          i,
          v.x * (0.034 + 0.067 * h),
          -0.151 * h ** 1.65,
          v.z * (0.055 + 0.082 * h) + 0.035 * h,
        );
        continue;
      }
      heartField(v, atrial, d, lever, radial);
      targets[0].setXYZ(i, atrial.x, atrial.y, atrial.z);
      targets[1].setXYZ(i, d.x, d.y, d.z);
      if (valve) {
        // Radial leaflet excursion tapers at the annulus.
        radial.copy(v).sub(center);
        const axial = radial.dot(openingAxis);
        radial.addScaledVector(openingAxis, -axial);
        const r = radial.length();
        const width = part.size * (raw.includes("pulmonary") ? 0.19 : 0.24);
        const free = 1 - ease(r, width * 0.32, width);
        d.copy(radial).multiplyScalar((free * width * 0.46) / Math.max(0.021, r));
        d.addScaledVector(openingAxis, free * width * 0.032);
        if (raw.includes("mitral")) {
          // Align with the oblique leaflet seam of VH_F_mitral_valve.
          const x = lever.set(0.172, 0, -0.985).dot(radial.copy(v).sub(center));
          const y = lever.set(0.239, 0.97, 0.042).dot(radial);
          const signed = (y + 0.095 - 0.96 * x) * 0.72;
          const excursion =
            0.081 *
            (1 - ease(Math.abs(signed), 0.005, 0.15)) *
            (1 - ease(Math.abs(x + y + 0.065), 0.04, 0.245));
          d.set(0.053, 0.7, 0.713).multiplyScalar(Math.tanh(signed * 100) * excursion);
        }
        if (raw.includes("tricuspid")) {
          const x = lever.set(0.287, 0, -0.958).dot(radial.copy(v).sub(center));
          const y = lever.set(-0.489, 0.86, -0.146).dot(radial);
          const signed = x - 0.18 * y - 0.016;
          d.set(0.287, 0, -0.958).multiplyScalar(
            Math.tanh(signed * 55) *
              0.055 *
              (1 - ease(Math.abs(signed), 0.04, 0.21)) *
              (1 - ease(Math.abs(y), 0.08, 0.23)),
          );
        }
        targets[2].setXYZ(i, d.x, d.y, d.z);
      }
    }
    g.morphTargetsRelative = true;
    g.morphAttributes.position = targets;
    mesh.updateMorphTargets();
    g.computeBoundingSphere();
  }
}

export function pose(part: LabPart, s: Specimen, state: ReturnType<typeof phaseAt>, retraction: number) {
  const morph = part.mesh.morphTargetInfluences;
  if (!morph?.length) return;
  if (s === "lung" || isBody(s)) morph[0] = state.breath;
  if (s === "heart") {
    morph[0] = state.atrial;
    morph[1] = state.ventricular;
    if (part.mesh.userData.valve) morph[2] = part.mesh.userData.valve === "inlet" ? state.inlet : state.outlet;
    else if (part.raw.startsWith("VH_F_") && part.raw.includes("valve")) {
      const closure = part.raw.includes("mitral") ? 0.31 : 0.44;
      morph[2] = /mitral|tricuspid/.test(part.raw) ? state.inlet * (1 + closure) - closure : state.outlet;
    }
  }
  if (part.mesh.geometry.userData.retract) morph[morph.length - 1] = retraction;
}
