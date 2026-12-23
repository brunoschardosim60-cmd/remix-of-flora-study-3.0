import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { LabGroup } from "./labModels";
import { biologicalMaterial, type Finish } from "./labTissue";

// O modelo de referência contém uma célula aberta. O entorno é ilustrativo,
// gerado com a mesma semente em cada visita, sem reproduzir a janela de corte.
export function tissueField(model: LabGroup, cardiac: boolean, origin: T.Vector3) {
  const field = new T.Group();
  const owned: T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>[] = [];
  function add(geometries: T.BufferGeometry[], color: string, finish: Finish, label: string) {
    const geo = mergeGeometries(geometries);
    geometries.forEach(g => g.dispose());
    const mesh = new T.Mesh(geo, biologicalMaterial(color, finish));
    mesh.userData.label = label;
    field.add(mesh);
    owned.push(mesh);
  }
  if (cardiac) {
    const fibres: T.BufferGeometry[] = [], seams: T.BufferGeometry[] = [], vessels: T.BufferGeometry[] = [];
    for (let row = -3; row <= 3; row++) {
      const phase = row * 1.89;
      const depth = -.18 - Math.abs(row) * .086;
      const y = row * .45;
      const point = (x: number) => new T.Vector3(x, y + .05 * Math.sin(phase + 1.9 * x), depth + .055 * Math.sin(x * 3 + phase));
      const curve = new T.CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => point((i - 6) * .35)));
      if (row === 0) {
        // Conecta os dois extremos da peça central às fibras vizinhas.
        for (const dir of [-1, 1]) {
          const continuation = new T.CatmullRomCurve3([new T.Vector3(dir * .91, 0, -.04), point(dir * 1.4), point(dir * 2.1)]);
          fibres.push(new T.TubeGeometry(continuation, 28, .166, 20));
        }
        continue;
      }
      const radius = .195 + .013 * Math.sin(phase);
      const tube = new T.TubeGeometry(curve, 144, radius, 24);
      const pos = tube.attributes.position;
      for (let j = 0; j <= 144; j++) {
        const center = curve.getPointAt(j / 144);
        const scale = 1 + .025 * Math.cos(phase + j * 1.69) + .049 * Math.sin(j * .135);
        for (let k = 0; k <= 24; k++) {
          const i = j * 25 + k;
          const p = new T.Vector3().fromBufferAttribute(pos, i).sub(center).multiplyScalar(scale).add(center);
          pos.setXYZ(i, p.x, p.y, p.z);
        }
      }
      tube.computeVertexNormals();
      fibres.push(tube);
      for (let j = 0; j < 5; j++) {
        const at = .07 + j * .205 + .046 * Math.sin(phase + j);
        const disc = new T.TorusGeometry(radius, .012, 6, 28);
        disc.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), curve.getTangentAt(at)));
        seams.push(disc.translate(...curve.getPointAt(at).toArray()));
      }
      const branch = Math.sin(phase) * 1.4;
      fibres.push(new T.TubeGeometry(new T.CatmullRomCurve3([
        point(branch), point(branch + .24).add(new T.Vector3(0, .18, -.06)),
        point(branch + .49).add(new T.Vector3(0, .41, -.04)),
      ]), 15, .095, 14));
      if (row !== -1) {
        const capillary = new T.CatmullRomCurve3(Array.from({ length: 11 }, (_, j) =>
          point((j - 5) * .41).add(new T.Vector3(0, .23, .13 + .035 * Math.cos(phase + j)))));
        vessels.push(new T.TubeGeometry(capillary, 60, .035, 12));
      }
    }
    add(fibres, "#893e46", "muscle", "Fibras do miocárdio");
    add(seams, "#612734", "muscle", "Discos intercalares");
    add(vessels, "#a72839", "vessel", "Capilares");
  } else {
    // Os prolongamentos se entrelaçam em planos distintos. Só a célula em
    // primeiro plano exibe o núcleo. As outras compartilham as malhas da peça.
    const somas: T.BufferGeometry[] = [];
    for (const [x, y, z, angle] of [
      [-1.1, .48, -.45, -1.03], [.99, .83, -.68, -2.85], [.93, -.75, -.44, 2.7],
      [-.48, -.97, -.85, .28], [-.25, 1.2, -.81, -.67], [-1.38, -.52, -.65, 1.04],
    ]) {
      const neighbour = model.root.clone();
      neighbour.scale.setScalar(.83 + .12 * Math.cos(angle));
      neighbour.rotation.set(.23 * Math.sin(angle), .19, angle);
      const soma = origin.clone().add(new T.Vector3(x, y, z));
      neighbour.position.copy(soma).sub(origin.clone().applyQuaternion(neighbour.quaternion).multiplyScalar(neighbour.scale.x));
      field.add(neighbour);
      somas.push(new T.SphereGeometry(.201 * neighbour.scale.x, 22, 16).translate(...soma.toArray()));
    }
    add(somas, "#ae7796", "brain", "Corpo celular de neurônio vizinho");
  }
  return {
    field,
    dispose() { for (const mesh of owned) { mesh.geometry.dispose(); mesh.material.dispose(); } },
  };
}
