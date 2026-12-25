import { describe, expect, it } from "vitest";
import { BufferAttribute, BufferGeometry, Mesh, Object3D, SphereGeometry, Vector3 } from "three";
import { closeStomach } from "./stomachWall";

describe("parede do estômago", () => {
  it("fecha a janela da frente seguindo a curva da parede", () => {
    // Uma bola aberta em cima, virada para que a abertura fique onde está a janela do modelo.
    const radius = 0.05, open = 0.5, ball = new SphereGeometry(radius, 40, 24, 0, Math.PI * 2, open).rotateX(Math.PI / 2);
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(new Float32Array(ball.attributes.position.array), 3));
    geometry.setAttribute("normal", new BufferAttribute(new Float32Array(ball.attributes.normal.array), 3));
    geometry.setIndex(Array.from(ball.index!.array));
    const mesh = new Mesh(geometry), root = new Object3D(), middle = new Vector3(0.0602, 1.1526, 0.081 - radius * Math.cos(open));
    mesh.userData.anatomyName = "Stomach";
    mesh.position.copy(middle);
    root.add(mesh);
    const before = geometry.attributes.position.count;
    closeStomach(root);
    const { position, normal } = mesh.geometry.attributes, v = new Vector3(), n = new Vector3();
    expect(position.count).toBeGreaterThan(before);
    for (let i = before; i < position.count; i++) {
      v.fromBufferAttribute(position, i);
      expect(Math.abs(v.length() - radius)).toBeLessThan(0.001);
      expect(n.fromBufferAttribute(normal, i).dot(v.normalize())).toBeGreaterThan(0.97);
    }
  });
});
