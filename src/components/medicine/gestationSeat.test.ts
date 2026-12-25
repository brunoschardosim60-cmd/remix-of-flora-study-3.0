import { Object3D, Vector3 } from "three";
import { expect, it } from "vitest";
import { drawToNeck, neckTop, placeCervix, uterusSeat, WALL } from "./gestationSeat";

const weeks = Array.from({ length: 36 }, (_, i) => i + 5);
it("mantém o útero encostado no colo, que fica embaixo, em todas as semanas", () => {
  for (const week of weeks) {
    const { radius, center } = uterusSeat(week), neck = neckTop.clone().sub(center).divideScalar(radius);
    const tip = drawToNeck(neck.clone().normalize(), neck).multiplyScalar(radius).add(center);
    expect(tip.distanceTo(neckTop), "semana " + week).toBeLessThan(1e-6);
    // O colo não entra na cavidade e a parede não precisa se esticar demais para chegar nele.
    const depth = Math.hypot(neck.x / WALL[0], neck.y / WALL[1], neck.z / WALL[2]);
    expect(depth, "semana " + week).toBeGreaterThan(0.99);
    expect(depth, "semana " + week).toBeLessThan(1.45);
    expect(neckTop.y).toBeLessThan(center.y - 0.8 * radius);
  }
});
it("põe o colo em pé sobre a vagina, sem soltar a boca de baixo", () => {
  const colo = new Object3D(), below = new Vector3(-0.0113, 0.0158, -0.0823), above = new Vector3(-0.0113, 0.027, -0.0668);
  placeCervix(colo, 3);
  colo.updateMatrixWorld();
  expect(above.clone().applyMatrix4(colo.matrixWorld).distanceTo(above)).toBeLessThan(1e-9);
  placeCervix(colo, 20);
  colo.updateMatrixWorld();
  expect(below.clone().applyMatrix4(colo.matrixWorld).distanceTo(below)).toBeLessThan(1e-9);
  expect(above.clone().applyMatrix4(colo.matrixWorld).distanceTo(neckTop)).toBeLessThan(1e-9);
  expect(neckTop.y - below.y).toBeGreaterThan(5 * Math.abs(neckTop.z - below.z));
});
it("cresce sem saltos entre uma semana e outra e só mexe na parte de baixo da parede", () => {
  for (const week of weeks.slice(1)) {
    const a = uterusSeat(week - 1), b = uterusSeat(week);
    expect(b.radius).toBeGreaterThan(a.radius);
    expect(b.center.distanceTo(a.center)).toBeLessThan(0.02);
  }
  const top = new Vector3(0, 1.11, 0), neck = new Vector3(0, -1.2, -0.4);
  expect(drawToNeck(top.clone(), neck).distanceTo(top)).toBeLessThan(1e-3);
});
