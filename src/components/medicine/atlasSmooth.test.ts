import { BoxGeometry, IcosahedronGeometry, BufferAttribute } from "three";
import { describe, expect, it } from "vitest";
import { soften, weldFacets } from "./atlasSmooth";

/** Uma bola com um ponto por canto de triângulo, como o oblíquo externo vem no arquivo. */
function faceted() {
  const ball = new IcosahedronGeometry(0.02, 3);
  ball.deleteAttribute("uv");
  ball.setIndex(new BufferAttribute(Uint32Array.from({ length: ball.attributes.position.count }, (_, i) => i), 1));
  return ball;
}

describe("Músculos sem facetas", () => {
  it("junta os pontos repetidos sem perder triângulo e deixa a luz lisa", () => {
    const ball = faceted(), faces = ball.index!.count, before = ball.attributes.position.count;
    expect(weldFacets(ball)).toBeGreaterThan(before / 2);
    expect(ball.index!.count).toBe(faces);
    const p = ball.attributes.position, n = ball.attributes.normal;
    for (let i = 0; i < p.count; i++) expect((p.getX(i) * n.getX(i) + p.getY(i) * n.getY(i) + p.getZ(i) * n.getZ(i)) / 0.02).toBeGreaterThan(0.98);
    // A segunda passada não acha mais nada.
    expect(weldFacets(ball)).toBe(0);
  });

  it("arredonda as quinas sem tirar nada mais de 1,5 mm do lugar", () => {
    const box = new BoxGeometry(0.03, 0.03, 0.03);
    box.deleteAttribute("uv");
    weldFacets(box, true);
    const was = Array.from(box.attributes.position.array), now = soften(box, 2);
    expect(now.index!.count).toBe(box.index!.count * 16);
    for (let i = 0; i < was.length; i += 3) {
      const p = now.attributes.position.array;
      expect(Math.hypot(p[i] - was[i], p[i + 1] - was[i + 1], p[i + 2] - was[i + 2])).toBeLessThan(0.0015001);
    }
    for (const x of now.attributes.normal.array) expect(Number.isFinite(x)).toBe(true);
  });
});
