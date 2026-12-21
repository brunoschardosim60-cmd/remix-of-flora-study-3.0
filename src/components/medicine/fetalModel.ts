import * as T from "three";
import { MarchingCubes } from "three/examples/jsm/objects/MarchingCubes.js";

type XYZ = [number, number, number];
export function oval(parent: T.Object3D, mat: T.Material, center: XYZ, r: XYZ) {
  const m = new T.Mesh(new T.SphereGeometry(1, 36, 24), mat);
  m.position.set(...center);
  m.scale.set(...r);
  parent.add(m);
  return m;
}
export function tube(parent: T.Object3D, mat: T.Material, points: XYZ[], r: number) {
  const path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
  const m = new T.Mesh(new T.TubeGeometry(path, Math.max(24, points.length * 2), r, 10, false), mat);
  parent.add(m);
  return path;
}
export function material(color: string, opacity = 1) {
  return new T.MeshStandardMaterial({
    color,
    roughness: 0.63,
    transparent: opacity < 1,
    opacity,
    depthWrite: opacity === 1,
  });
}
/** Quanto de lanugo e de verniz caseoso a pele mostra em cada semana (0 a 1). */
export function skinCover(week: number) {
  const ramp = (x: number, a: number, b: number) => Math.min(1, Math.max(0, (x - a) / (b - a)));
  // OpenStax 28.3: o lanugo surge entre as semanas 17 e 20 e é perdido depois; o verniz caseoso protege
  // e hidrata a pele a partir do mesmo período; a gordura subcutânea se acumula da semana 31 ao parto.
  return {
    lanugo: ramp(week, 16.5, 20) * (1 - 0.75 * ramp(week, 32, 40)),
    vernix: 0.7 * ramp(week, 19, 24),
    fat: ramp(week, 31, 40),
  };
}
/**
 * Pele do feto: brilho úmido do líquido amniótico, lanugo como um véu claro nas bordas (sheen) e
 * placas esbranquiçadas de verniz caseoso desenhadas no próprio sombreador.
 */
export function skinMaterial(week: number) {
  const { lanugo, vernix, fat } = skinCover(week);
  const color = new T.Color(week < 10 ? "#d67e69" : "#e9a08b").lerp(new T.Color("#efb29b"), fat * 0.6);
  const skin = new T.MeshPhysicalMaterial({
    color,
    roughness: 0.58 - 0.12 * fat,
    clearcoat: week < 10 ? 0.15 : 0.32,
    clearcoatRoughness: 0.42,
    sheen: 0.9 * lanugo,
    sheenRoughness: 0.55,
    sheenColor: new T.Color("#ffe8da"),
  });
  const amount = { value: vernix };
  skin.userData.vernix = amount;
  skin.onBeforeCompile = (shader) => {
    shader.uniforms.vernixAmount = amount;
    shader.vertexShader =
      "varying vec3 vSkin;\n" + shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvSkin = position;");
    shader.fragmentShader =
      `uniform float vernixAmount;
varying vec3 vSkin;
float skinHash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float skinNoise(vec3 x){
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(skinHash(i), skinHash(i + vec3(1,0,0)), f.x), mix(skinHash(i + vec3(0,1,0)), skinHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(skinHash(i + vec3(0,0,1)), skinHash(i + vec3(1,0,1)), f.x), mix(skinHash(i + vec3(0,1,1)), skinHash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
` +
      shader.fragmentShader
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
  float skinN = 0.7 * skinNoise(vSkin * 7.0) + 0.3 * skinNoise(vSkin * 19.0);
  float vernixPatch = vernixAmount * smoothstep(0.6, 0.78, skinN);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.9, 0.83), vernixPatch);
  diffuseColor.rgb *= 0.97 + 0.05 * skinNoise(vSkin * 45.0);`,
        )
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n  roughnessFactor = mix(roughnessFactor, 0.92, vernixPatch);")
        .replace("#include <lights_physical_fragment>", "#include <lights_physical_fragment>\n  material.clearcoat *= 1.0 - vernixPatch;");
  };
  skin.customProgramCacheKey = () => "flora-fetal-skin";
  return skin;
}
export function fetalModel(week: number) {
  const model = new T.Group();
  const flesh = skinMaterial(week),
    crease = material("#854532"),
    lip = material("#bd6b5a");
  if (week < 5) {
    if (week >= 2) {
      const count = week === 2 ? 1 : week === 3 ? 8 : 26;
      for (let i = 0; i < count; i++) {
        const a = i * 2.39996,
          b = Math.acos(1 - (2 * (i + 0.5)) / count),
          r = week === 2 ? 0 : 0.34;
        const size = count === 1 ? 0.52 : count === 8 ? 0.24 : 0.15;
        oval(
          model,
          flesh,
          [r * Math.cos(a) * Math.sin(b), r * Math.cos(b), r * Math.sin(a) * Math.sin(b)],
          [size, size, size],
        );
      }
      oval(model, material("#ffe7af", 0.2), [0, 0, 0], [0.6, 0.6, 0.6]);
    }
    return model;
  }
  // Smooth union of ellipsoids and tapered limb segments in a local signed-distance grid.
  const n = week < 9 ? 70 : 92,
    body = new MarchingCubes(n, flesh, false, false, 94000);
  body.isolation = 0;
  body.field.fill(-1);
  body.frustumCulled = false;
  const field = body.field;
  function volume([x, y, z]: XYZ, [rx, ry, rz]: XYZ, k = 0.055) {
    const low = (v: number) => Math.max(1, Math.floor(((v + 1 - k * 2) * n) / 2)),
      high = (v: number) => Math.min(n - 2, Math.ceil(((v + 1 + k * 2) * n) / 2));
    for (let a = low(z - rz); a <= high(z + rz); a++)
      for (let b = low(y - ry); b <= high(y + ry); b++)
        for (let c = low(x - rx); c <= high(x + rx); c++) {
          const index = (a * n + b) * n + c;
          const val =
            (1 -
              Math.sqrt(
                (((c * 2) / n - 1 - x) / rx) ** 2 +
                  (((b * 2) / n - 1 - y) / ry) ** 2 +
                  (((a * 2) / n - 1 - z) / rz) ** 2,
              )) *
            Math.min(rx, ry, rz);
          const h = Math.max(k - Math.abs(val - field[index]), 0);
          field[index] = Math.max(field[index], val) + (h * h) / (4 * k);
        }
  }
  function limb(p: XYZ, q: XYZ, r: number, r2 = r) {
    const steps = 10;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps,
        s = r + (r2 - r) * t;
      volume([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t], [s, s, s], 0.022);
    }
  }
  const age = Math.min(1, Math.max(0, (week - 10) / 30)),
    fat = 0.65 + 0.35 * age;
  if (week < 9) {
    const f = (week - 5) / 4;
    for (let i = 0; i < 26; i++) {
      const a = 0.88 + i * 0.175,
        r = 0.1 + 0.07 * f + 0.07 * Math.cos(i / 10);
      volume([0.07 + 0.46 * Math.cos(a), 0.55 * Math.sin(a), 0], [r, r, r], 0.03);
    }
    volume([0.15, 0.46, 0], [0.23 + 0.1 * f, 0.22 + 0.1 * f, 0.21 + 0.08 * f]);
    if (week >= 7)
      for (const side of [-1, 1]) {
        oval(model, crease, [0.29, 0.445, 0.206 * side], [0.052, 0.052, 0.032]);
        limb([-0.27, 0.12, 0.09 * side], [-0.12, 0.03, 0.27 * side], 0.073);
        limb([-0.22, -0.35, 0.08 * side], [-0.07, -0.4, 0.21 * side], 0.06);
      }
  } else {
    const h = 0.36 - 0.083 * age,
      dx = -0.032,
      dy = 0.435;
    volume([dx, dy, 0], [h * 1.06, h, h * 0.94]);
    volume([dx + 0.47 * h, dy - 0.42 * h, 0], [h * 0.66, h * 0.66, h * 0.76]);
    volume([dx + 0.49 * h, dy - 0.81 * h, 0], [h * 0.42, h * 0.38, h * 0.52]);
    volume([dx + 1.12 * h, dy - 0.45 * h, 0], [0.049, 0.044, 0.056], 0.025);
    volume([-0.24, 0.1, 0], [0.16, 0.24, 0.16]);
    volume([-0.227, -0.125, 0], [0.244, 0.338, 0.212]);
    volume([-0.14, -0.292, 0], [0.25, 0.242, 0.218]);
    volume([-0.188, -0.478, 0], [0.221, 0.196, 0.216]);
    function face(y: number, z: number): XYZ {
      const yy = ((y + 1) * n) / 2,
        zz = ((z + 1) * n) / 2;
      function sample(x: number) {
        const index = (Math.floor(zz) * n + Math.floor(yy)) * n + x,
          dy = yy % 1,
          dz = zz % 1;
        return (
          (field[index] * (1 - dy) + field[index + n] * dy) * (1 - dz) +
          (field[index + n * n] * (1 - dy) + field[index + n * n + n] * dy) * dz
        );
      }
      let i = n - 2;
      while (i > 1 && sample(i) < 0) i--;
      return [((i + sample(i) / (sample(i) - sample(i + 1))) * 2) / n - 1 + 0.001, y, z];
    }
    // Orbital ridges, cheeks and a rounded chin become more prominent with growth.
    for (const s of [-1, 1]) {
      volume([dx + 0.76 * h, dy - 0.5 * h, s * 0.405 * h], [h * 0.25, h * 0.235, h * 0.238], 0.036);
      volume([dx + 0.79 * h, dy - 0.11 * h, s * 0.365 * h], [h * 0.18, h * 0.103, h * 0.218], 0.028);
    }
    volume([dx + 0.7 * h, dy - 0.922 * h, 0], [0.056, 0.042, 0.074], 0.028);
    const flex = { value: 0 };
    model.userData.flex = flex;
    const skin = flesh.onBeforeCompile.bind(flesh);
    flesh.customProgramCacheKey = () => "flora-fetal-skin-flex";
    flesh.onBeforeCompile = (shader, renderer) => {
      skin(shader, renderer);
      shader.uniforms.flexClock = flex;
      shader.vertexShader =
        "uniform float flexClock;\n" +
        shader.vertexShader.replace(
          "#include <project_vertex>",
          `

      float footMask=smoothstep(.025,.14,position.x)*(1.-smoothstep(-.61,-.28,position.y));
      float belly=(1.-smoothstep(.08,.31,length(position-vec3(.018,-.074,0.))));
      transformed.x+=belly*.006*sin(flexClock*2.9);
      transformed.x+=footMask*.065*sin(flexClock*1.95+position.z*5.)*pow(.5+.5*sin(flexClock*.85),2.);
      #include <project_vertex>`,
        );
    };
    for (const side of [-1, 1]) {
      const s = side,
        shift = 0.04 * s;
      const ear = oval(model, flesh, [dx - 0.09 * h, dy - 0.5 * h, s * h * 0.83], [0.048, 0.07, 0.025]);
      ear.rotation.z = 0.29;
      oval(
        model,
        lip,
        [ear.position.x + 0.009, ear.position.y + 0.003, s * (h * 0.83 + 0.021)],
        [0.024, 0.04, 0.008],
      );
      tube(
        model,
        crease,
        [face(dy - 0.19 * h, s * h * 0.55), face(dy - 0.245 * h, s * h * 0.41), face(dy - 0.22 * h, s * h * 0.24)],
        0.006,
      );
      const lid = Array.from({ length: 10 }, (_, i) =>
        face(dy - h * (0.209 + 0.035 * Math.sin((i * Math.PI) / 9)), s * h * (0.24 + (0.31 * i) / 9)),
      );
      tube(
        model,
        lip,
        lid.map(([x, y, z]) => [x - 0.002, y + 0.008, z]),
        0.007,
      );
      tube(
        model,
        flesh,
        Array.from({ length: 18 }, (_, j): XYZ => {
          const a = (j / 17) * 5.4;
          return [
            ear.position.x + 0.032 * Math.cos(a),
            ear.position.y + 0.049 * Math.sin(a),
            s * (h * 0.83 + 0.02),
          ];
        }),
        0.008,
      );
      oval(model, crease, face(dy - 0.56 * h, s * 0.068 * h), [0.006, 0.004, 0.007]);
      const shoulder: XYZ = [-0.22, 0.035, s * 0.153],
        elbow: XYZ = [-0.04, -0.178 + shift, s * 0.292],
        hand: XYZ = [0.158, 0.012 + shift, s * 0.19];
      limb(shoulder, elbow, 0.095 * fat, 0.071 * fat);
      limb(elbow, hand, 0.076 * fat, 0.048 * fat);
      volume(hand, [0.071, 0.087, 0.055]);
      if (week > 10) {
        for (let d = 0; d < 4; d++) {
          const x = 0.126 + d * 0.024,
            tall = 0.117 + shift - 0.008 * Math.abs(d - 1.2);
          const tip: XYZ = [x + 0.01, tall, s * 0.146];
          tube(model, flesh, [[x, 0.046 + shift, s * 0.19], [x + 0.017, tall - 0.009, s * 0.179], tip], 0.012);
          oval(model, flesh, tip, [0.012, 0.012, 0.012]);
        }
        const thumb: XYZ = [0.208, 0.066 + shift, s * 0.175];
        tube(model, flesh, [[0.199, 0.007 + shift, s * 0.19], [0.22, 0.04 + shift, s * 0.195], thumb], 0.017);
        oval(model, flesh, thumb, [0.017, 0.017, 0.017]);
      }
      const knee: XYZ = [0.233, -0.27 + shift, s * 0.202],
        ankle: XYZ = [0.115, -0.598 + shift, s * 0.155];
      limb([-0.145, -0.477, s * 0.136], knee, 0.139 * fat, 0.102 * fat);
      limb(knee, ankle, 0.092 * fat, 0.06 * fat);
      limb(ankle, [0.308, -0.61 + shift, s * 0.15], 0.078 * fat, 0.067 * fat);
      volume([0.307, -0.609 + shift, s * 0.148], [0.073 * fat, 0.057 * fat, 0.083], 0.02);
      if (week >= 12)
        for (let d = 0; d < 5; d++)
          oval(
            model,
            flesh,
            [0.302 + 0.058 * fat - 0.004 * d, -0.606 + shift, s * (0.105 + 0.023 * d)],
            [0.03, 0.022, 0.016],
          );
    }
    tube(
      model,
      lip,
      [
        face(dy - 0.71 * h, -0.045),
        face(dy - 0.695 * h, -0.014),
        face(dy - 0.702 * h, 0),
        face(dy - 0.695 * h, 0.014),
        face(dy - 0.71 * h, 0.045),
      ],
      0.008,
    );
    tube(model, lip, [face(dy - 0.735 * h, -0.056), face(dy - 0.75 * h, 0), face(dy - 0.735 * h, 0.056)], 0.011);
  }
  for (const part of model.children) {
    if (part instanceof T.Mesh && part.material === flesh) {
      part.updateMatrix();
      part.geometry.applyMatrix4(part.matrix);
      part.position.set(0, 0, 0);
      part.scale.setScalar(1);
      part.rotation.set(0, 0, 0);
    }
  }
  body.update();
  const pos = body.geometry.attributes.position;
  const tint = new Float32Array(pos.count * 3);
  for (let i = 0; i < body.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = Math.abs(pos.getZ(i));
    const warm = Math.exp(-(((x - 0.19) / 0.14) ** 2 + ((y - 0.245) / 0.095) ** 2 + ((z - 0.172) / 0.12) ** 2));
    tint[i * 3] = 1;
    tint[i * 3 + 1] = 1 - 0.2 * warm;
    tint[i * 3 + 2] = 1 - 0.1 * warm;
  }
  body.geometry.setAttribute("color", new T.BufferAttribute(tint, 3));
  const surface = flesh.clone();
  surface.vertexColors = true;
  surface.onBeforeCompile = flesh.onBeforeCompile;
  body.material = surface;
  model.add(body);
  return model;
}
