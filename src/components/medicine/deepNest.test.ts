import { expect, it } from "vitest";
import { PerspectiveCamera, Quaternion, Vector3 } from "three";
import { arrival, fromBody, graft, toBody } from "./deepGraft";
import { recipes } from "./deepRoutes";
import { distanceFor, heightAt, nest } from "./deepStage";
import { bodyHeight, haltsOf, last } from "./deepStops";

const kinds = Object.keys(recipes) as (keyof typeof recipes)[];
const routes = kinds.map((kind) => ({ kind, ...recipes[kind]({ radius: 0.003, name: "" }) }));
const at = (r: (typeof routes)[number], p: number) => nest(p, p > 0 ? heightAt(r.marks, p) : bodyHeight(p, r.marks[0]), r.marks, haltsOf(r.steps));

it("a cena de dentro nasce pequena e nunca aparece ou some de repente", () => {
  const wrong: string[] = [];
  for (const r of routes) {
    let was = at(r, -1.4);
    for (let p = -1.4; p <= last; p += 0.005) {
      const now = at(r, p), say = (what: string) => wrong.push(`${r.kind} em ${p.toFixed(3)}: ${what}`);
      if (now.outer !== was.outer) {
        // Troca de par: a de dentro já cobria tudo, com o fundo dela.
        if (now.outer !== was.outer + 1 || Math.min(was.full, was.back) < 0.97) say("trocou antes de cobrir");
      } else if (now.inner && was.inner) {
        if (now.radius < was.radius * 0.999) say("a janela encolheu");
        for (const k of ["birth", "back", "full", "match", "soften"] as const) if (Math.abs(now[k] - was[k]) > 0.09) say(k + " pulou");
      } else if (now.inner && now.birth > 0.12) say("surgiu de repente");
      was = now;
    }
  }
  expect(wrong).toEqual([]);
});
it("a janela cresce junto com o zoom, presa ao tamanho real do alvo", () => {
  for (const r of routes) for (let n = 1; n < last; n++) {
    const a = at(r, n - 0.3), b = at(r, n - 0.15);
    if (a.inner && b.inner) expect(b.radius / a.radius, `${r.kind} ${n}`).toBeCloseTo(heightAt(r.marks, n - 0.3) / heightAt(r.marks, n - 0.15), 1);
  }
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
