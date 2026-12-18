import {
  BoxGeometry,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  Shape,
  Vector3,
  type PerspectiveCamera,
} from "three";

// Instrument coordinates start at the tip. Keep the cutting edge on the
// raycast hit, independent of zoom, instead of placing a cursor over the scene.
export function scalpel(camera: PerspectiveCamera, canvas: HTMLCanvasElement) {
  const root = new Group();
  root.visible = false;
  const steel = new MeshStandardMaterial({ color: 0xb4c1ca, roughness: 0.32, metalness: 0.42 });
  const edge = new MeshStandardMaterial({ color: 0xf2faff, roughness: 0.19, metalness: 0.23 });
  const groove = new MeshStandardMaterial({ color: 0x455967, roughness: 0.44, metalness: 0.26 });
  const shape = new Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(-0.049, 0.047, -0.052, 0.118, -0.045, 0.212);
  shape.lineTo(-0.016, 0.255);
  shape.lineTo(0.019, 0.255);
  shape.lineTo(0.015, 0.072);
  shape.lineTo(0, 0);
  const blade = new ExtrudeGeometry(shape, {
    depth: 0.004,
    bevelSize: 0.002,
    bevelThickness: 0.002,
    bevelSegments: 2,
  });
  root.add(new Mesh(blade, [steel, edge]));
  function box(w: number, h: number, d: number, y: number, z: number, material = steel) {
    const m = new Mesh(new BoxGeometry(w, h, d), material);
    m.position.set(-0.009, y, z);
    root.add(m);
  }
  box(0.019, 0.112, 0.003, 0.171, 0.008, groove);
  box(0.014, 0.087, 0.005, 0.181, 0.01, edge);
  box(0.045, 0.19, 0.024, 0.301, 0.005);
  box(0.086, 0.73, 0.042, 0.73, 0.005);
  box(0.006, 0.724, 0.005, 0.73, 0.026, edge);
  for (let j = 0; j < 15; j++) box(0.083, 0.006, 0.005, 0.415 + j * 0.016, 0.027, groove);
  const eye = new Vector3();
  function place(hit: Vector3) {
    const scale =
      (2 * Math.tan((camera.fov * Math.PI) / 360) * camera.position.distanceTo(hit)) /
      Math.max(canvas.clientHeight, 1);
    root.position.copy(hit).addScaledVector(eye.subVectors(camera.position, hit).normalize(), scale);
    root.quaternion.copy(camera.quaternion);
    root.rotateZ(-0.86);
    root.rotateX(0.75);
    root.rotateY(0.25);
    root.scale.setScalar(scale * Math.min(canvas.clientWidth * 0.42, 218));
    root.visible = true;
  }
  function dispose() {
    root.traverse((o) => {
      if (o instanceof Mesh) o.geometry.dispose();
    });
    for (const material of [steel, edge, groove]) material.dispose();
  }
  return { root, place, dispose };
}
