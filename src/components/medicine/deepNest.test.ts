import { expect, it } from "vitest";
import { PerspectiveCamera, Quaternion, Vector3 } from "three";
import { arrival, fromBody, graft, toBody } from "./deepGraft";
import { recipes } from "./deepRoutes";
import { distanceFor, heightAt, nest } from "./deepStage";
import { bodyHeight, haltsOf, last } from "./deepStops";

const kinds = Object.keys(recipes) as (keyof typeof recipes)[];
const routes = kinds.map((kind) => ({ kind, ...recipes[kind]({ radius: 0.003, name: "" }) }));
const at = (r: (typeof routes)[number], p: number) => nest(p, p > 0 ? heightAt(r.marks, p) : bodyHeight(p, r.marks[0]), r.marks, haltsOf(r.steps));

it("a cena de dentro surge aos poucos, e a de fora só sai depois de coberta", () => {
  const wrong: string[] = [];
  for (const r of routes) {
    let was = at(r, -1.4);
    for (let p = -1.4; p <= last; p += 0.002) {
      const now = at(r, p), say = (what: string) => wrong.push(`${r.kind} em ${p.toFixed(3)}: ${what}`);
      if (now.outer !== was.outer) {
        // Troca de par: a de dentro já cobria tudo, com o fundo dela.
        if (now.outer !== was.outer + 1 || Math.min(was.birth, was.back) < 0.97 || now.inner) say("trocou antes de cobrir");
      } else for (const k of ["birth", "back", "match", "soften"] as const) if (now.inner && was.inner && Math.abs(now[k] - was[k]) > 0.09) say(k + " pulou");
      if (now.inner && !was.inner && now.birth > 0.05) say("surgiu de repente");
      was = now;
    }
  }
  expect(wrong).toEqual([]);
});
it("nada da próxima cena aparece antes de o alvo encher a tela", () => {
  for (const r of routes) {
    const halts = haltsOf(r.steps);
    // No corpo, nem um pedaço do tecido; lá dentro, só perto da parada seguinte, com a cena nova quase do tamanho em que ela vai ficar.
    for (let p = -1.4; p <= 0; p += 0.02) expect(at(r, p).inner, `${r.kind} no corpo`).toBeUndefined();
    for (let n = 1; n < last; n++) for (let p = halts[n - 1] + 0.01; p < halts[n]; p += 0.01) {
      const now = at(r, p);
      if (now.inner) expect(heightAt(r.marks, p) / heightAt(r.marks, halts[n]), `${r.kind} ${n} em ${p.toFixed(2)}`).toBeLessThan(2.4);
    }
  }
});
it("em cada parada a cena dela está inteira na tela, sem resto da anterior", () => {
  for (const r of routes) haltsOf(r.steps).forEach((p, i) => { const now = at(r, p); expect([now.outer, now.inner], `${r.kind} ${i}`).toEqual([i + 1, undefined]); });
});
it("a primeira parada mostra só o tecido", () => {
  for (const r of routes) expect(at(r, haltsOf(r.steps)[0]).outer, r.kind).toBe(1);
});
it("o tecido fica preso ao corpo: ir para o espaço da cena e voltar devolve a mesma câmera", () => {
  const spot = { point: new Vector3(0.1, 0.9, 0.12), normal: new Vector3(0.4, 0.2, 0.9).normalize(), axis: new Vector3(0, 1, 0.1).normalize() };
  const camera = new PerspectiveCamera(34, 1.4, 0.002, 12);
  camera.position.set(0.3, 1.05, 0.5);
  camera.lookAt(0.08, 0.92, 0.1);
  camera.updateMatrixWorld();
  const g = graft(spot, camera.quaternion, [0, 0.12], new Vector3(0, 0.001, 0.004)), pose = fromBody(g, camera), back = toBody(g, pose, new PerspectiveCamera());
  expect(back.position.distanceTo(camera.position)).toBeLessThan(1e-6);
  expect(back.quaternion.angleTo(camera.quaternion)).toBeLessThan(1e-4);
  // O ponto tocado e o ponto da cena aparecem no mesmo lugar da tela.
  const there = g.skin.clone().sub(pose.aim).applyQuaternion(pose.q.clone().invert()), here = spot.point.clone().applyMatrix4(camera.matrixWorldInverse);
  expect(there.x).toBeCloseTo(here.x, 6);
  expect(there.y).toBeCloseTo(here.y, 6);
  expect(pose.height).toBeCloseTo(pose.far * 2 * Math.tan((17 * Math.PI) / 180), 6);
  expect(distanceFor(pose.height, 34)).toBeCloseTo(pose.far, 6);
});
it("ao chegar, a câmera do corpo olha a superfície de frente", () => {
  const q = arrival(new Vector3(0, 0, 1), new Quaternion());
  expect(new Vector3(0, 0, -1).applyQuaternion(q).distanceTo(new Vector3(0, 0, -1))).toBeLessThan(1e-6);
});
