import {
  Group,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  TubeGeometry,
  CatmullRomCurve3,
  Vector3,
  DoubleSide,
  Color,
  BufferGeometry,
  PlaneGeometry,
} from "three";
import type { PathologyOrganId } from "@/lib/medicalPathology";

export const pairTitle: Record<PathologyOrganId, string> = {
  lungs: "Espaços aéreos e septos",
  heart: "Contração das fibras do miocárdio",
  brain: "Fluxo em um ramo arterial",
  liver: "Relevo da superfície hepática",
  kidney: "Pelve e cálices renais",
};

type Point = [number, number, number];
export function pathologyPair(id: PathologyOrganId, changed: boolean) {
  const root = new Group(),
    motion: ((phase: number) => void)[] = [];
  const materials = new Map<string, MeshStandardMaterial>();
  const geometries = new Set<BufferGeometry>();
  const ball = new SphereGeometry(1, 24, 16);
  function add(name: string, geometry: BufferGeometry, tint: string, opacity = 1) {
    const key = tint + opacity;
    if (!materials.has(key))
      materials.set(
        key,
        new MeshStandardMaterial({
          color: tint,
          roughness: 0.38,
          transparent: opacity < 1,
          opacity,
          depthWrite: opacity === 1,
          side: DoubleSide,
          vertexColors: !!geometry.attributes.color,
        }),
      );
    const mesh = new Mesh(geometry, materials.get(key));
    mesh.name = name;
    root.add(mesh);
    geometries.add(geometry);
    return mesh;
  }
  function bead(name: string, p: Point, r: Point, color: string, opacity = 1) {
    const mesh = add(name, ball, color, opacity);
    mesh.position.set(...p);
    mesh.scale.set(...r);
    return mesh;
  }
  function tube(name: string, points: Point[], radius: number, color: string, opacity = 1) {
    const path = new CatmullRomCurve3(points.map((p) => new Vector3(...p)));
    const mesh = add(name, new TubeGeometry(path, 32, radius, 14, false), color, opacity);
    return { mesh, path };
  }
  if (id === "lungs") {
    // Distância às duas cavidades mais próximas define o relevo dos septos.
    const tissue = new PlaneGeometry(1.94, 1.63, 156, 132);
    const pos = tissue.attributes.position,
      colors = pos.clone();
    const spacing = changed ? 0.68 : 0.34;
    const seeds: Point[] = [];
    for (let row = -4; row <= 4; row++)
      for (let col = -4; col <= 4; col++) {
        const seed = row * 13 + col * 21;
        seeds.push([
          spacing * (col + 0.42 * (row % 2) + 0.18 * Math.sin(seed)),
          spacing * (row + 0.21 * Math.cos(seed * 3)),
          0,
        ]);
      }
    const base = new Color("#70232d"),
      rim = new Color("#ffd1b5"),
      c = new Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        y = pos.getY(i);
      const u = x + 0.03 * Math.sin(10 * y + 4 * x),
        v = y + 0.024 * Math.cos(12 * x - 4 * y);
      let first = Infinity,
        second = Infinity;
      for (const seed of seeds) {
        const d = (u - seed[0]) ** 2 + (v - seed[1]) ** 2;
        if (d < first) {
          second = first;
          first = d;
        } else if (d < second) second = d;
      }
      const gap = Math.sqrt(second) - Math.sqrt(first);
      const wall = Math.exp(-gap * 15);
      const z = 0.13 * wall - 0.46 * Math.min(gap, spacing * 0.72) + 0.03 * Math.sin(x * 7 + y * 5);
      pos.setXYZ(i, x + 0.03 * Math.sin(9 * y), y + 0.03 * Math.cos(7 * x), z);
      c.copy(base).lerp(rim, 0.78 * wall + 0.09 * Math.cos(y * 65 + x * 31) ** 2);
      colors.setXYZ(i, c.r, c.g, c.b);
    }
    tissue.setAttribute("color", colors);
    tissue.computeVertexNormals();
    add(changed ? "Espaços aéreos ampliados" : "Espaços aéreos e septos", tissue, "#ffffff");
    motion.push((t) => root.scale.setScalar(0.94 + (changed ? 0.025 : 0.077) * Math.sin(t)));
  } else if (id === "heart") {
    for (let i = -6; i <= 6; i++) {
      const y = i * 0.105;
      const x0 = 0.06 * Math.sin(i * 9);
      const segments = [
        [-0.92, x0 - 0.27],
        [x0 - 0.27, x0 + 0.32],
        [x0 + 0.32, 0.92],
      ];
      segments.forEach(([a, b], k) => {
        const scar = changed && Math.abs(i) < 5 && k === 1;
        const points: Point[] = Array.from({ length: 9 }, (_, j) => a + ((b - a) * j) / 8).map((x) => [
          x,
          y + 0.12 * x + 0.069 * Math.sin(5 * x + y * 3) + 0.012 * Math.cos(i + 7 * x),
          0.17 * (1 - x * x) + 0.02 * Math.sin(i),
        ]);
        const { mesh } = tube(
          scar ? "Cicatriz fibrosa" : "Fibra muscular",
          points,
          0.061,
          scar ? "#ecd7b0" : i % 2 ? "#ac393b" : "#ce5d54",
        );
        const pos = mesh.geometry.attributes.position,
          tint = pos.clone();
        for (let j = 0; j < pos.count; j++) {
          const intensity = 0.8 + 0.11 * Math.sin(pos.getX(j) * 115 + i) + 0.08 * Math.sin((j % 15) * 3.59);
          tint.setXYZ(j, intensity, intensity, intensity);
        }
        mesh.geometry.setAttribute("color", tint);
        mesh.material.vertexColors = true;
        motion.push((t) => {
          const s = 0.5 - 0.5 * Math.cos(t);
          const edge = k === 0 ? b : a;
          mesh.scale.x = scar ? 1 : 1 - 0.13 * s;
          mesh.position.x = changed && Math.abs(i) < 5 ? edge * (1 - mesh.scale.x) : 0;
          mesh.scale.z = scar ? 1 : 1 + 0.26 * s;
        });
      });
    }
  } else if (id === "liver") {
    const surface = new PlaneGeometry(1.85, 1.48, 110, 88);
    const pos = surface.attributes.position;
    const colors = pos.clone(),
      c = new Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        y = pos.getY(i);
      const ridge = Math.abs(Math.sin(x * 12 + Math.sin(y * 6)) * Math.sin(y * 13 + Math.cos(x * 7)));
      const z =
        0.14 -
        0.18 * x * x -
        0.24 * y * y +
        0.007 * Math.cos(x * 36) * Math.sin(y * 23) +
        (changed ? 0.14 * Math.sqrt(ridge) : 0);
      pos.setZ(i, z);
      c.set(changed ? "#99523a" : "#843733");
      if (changed) c.lerp(new Color("#e8b68b"), 0.67 * Math.exp(-ridge * 18));
      colors.setXYZ(i, c.r, c.g, c.b);
    }
    surface.setAttribute("color", colors);
    surface.computeVertexNormals();
    const piece = add(changed ? "Nódulos e faixas de fibrose" : "Superfície lisa", surface, "#ffffff");
    piece.rotation.x = -0.52;
  } else if (id === "kidney") {
    const cortex = add(
      "Parênquima em corte",
      new SphereGeometry(1, 56, 38, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
      "#ac534b",
    );
    cortex.rotation.x = Math.PI / 2;
    cortex.scale.set(0.71, 0.51, 0.99);
    const p = changed ? 0.23 : 0.082;
    bead("Pelve renal", [0.06, 0, 0.05], [p * 1.5, p * 1.65, p], "#e5b678");
    tube(
      "Saída da pelve",
      [
        [0.06, 0, 0.03],
        [0.53, -0.15, 0.04],
        [0.68, -0.92, 0.02],
      ],
      0.056,
      "#dfac67",
    );
    for (let i = 0; i < 7; i++) {
      const theta = 1.17 + i * 0.65;
      const x = 0.46 * Math.cos(theta),
        y = 0.7 * Math.sin(theta);
      tube(
        "Cálice",
        [
          [0.04, 0, 0.05],
          [x * 0.7, y * 0.65, 0.09],
          [x, y, 0.08],
        ],
        p * 0.56,
        "#e7bb80",
      );
      bead("Cálice", [x, y, 0.08], [p * 0.73, p * 0.86, p * 0.68], "#f4cd98");
    }
  } else {
    const { path } = tube(
      "Artéria",
      [
        [-0.94, -0.54, 0],
        [-0.44, -0.03, 0.06],
        [0, 0.09, 0],
        [0.48, 0.25, 0.08],
        [0.88, 0.62, 0],
      ],
      0.143,
      "#e58777",
      0.4,
    );
    tube(
      "Ramo arterial",
      [
        [0.12, 0.11, 0],
        [0.43, -0.19, 0.05],
        [0.86, -0.41, 0],
      ],
      0.081,
      "#d15b56",
      0.75,
    );
    if (changed) bead("Obstrução", [-0.04, 0.075, 0.01], [0.18, 0.146, 0.14], "#712332");
    for (let i = 0; i < 11; i++) {
      const cell = bead("Fluxo ilustrativo", [0, 0, 0], [0.063, 0.044, 0.065], "#df363c");
      motion.push((t) => {
        const f = (t / (Math.PI * 2) + i / 11) % 1;
        cell.visible = !changed || f < 0.39;
        cell.position.copy(path.getPointAt(f));
      });
    }
  }
  return {
    root,
    tick: (t: number) => motion.forEach((fn) => fn(t)),
    dispose() {
      for (const g of geometries) g.dispose();
      if (!geometries.has(ball)) ball.dispose();
      for (const m of materials.values()) m.dispose();
    },
  };
}
