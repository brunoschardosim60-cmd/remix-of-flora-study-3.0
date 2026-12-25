import * as T from "three";
import { describe, expect, it } from "vitest";
import { boreSleeve, boresOf, SLEEVE_REACH } from "./lumenBore";
import { angleOf, lumenRoutes, prepareRoute, ringWall, type FlowState } from "./lumenRoutes";

/**
 * Peça dentro de peça no "Por dentro". Estes números só podem diminuir: quem conserta um trecho baixa o dele.
 * `FOLD`: quanto a parede pode voltar para trás do anel anterior, em cm.
 */
const FOLD = 0.03;
/** Aberturas cujo tubo ainda atravessa a parede de outro trecho, e de quais. */
const tubes: Record<string, string[]> = {};

const state = { breath: 0.4, voiding: 1, beat: 0.6, time: 0 } as FlowState;
const around = 24;

// Os outros caminhos do ar repetem os mesmos trechos.
describe.each(Object.keys(lumenRoutes).filter((id) => !id.startsWith("via-aerea-")))("caminho %s", (id) => {
  const P = prepareRoute(lumenRoutes[id as keyof typeof lumenRoutes]);
  const regionOf = (i: number) => P.route.regions[P.rings[i].region];

  it("a parede não dobra sobre si mesma", () => {
    const worst = new Map<string, number>();
    let before: T.Vector3[] = [];
    P.rings.forEach((ring, i) => {
      const wall = ringWall(P, i, state, true);
      const now = Array.from({ length: around }, (_, k) => {
        const a = (k / around) * Math.PI * 2;
        return ring.c.clone().addScaledVector(ring.n, Math.cos(a) * wall(a)).addScaledVector(ring.b, Math.sin(a) * wall(a));
      });
      const region = regionOf(i);
      if (i && !region.room) for (let k = 0; k < around; k++) worst.set(region.id, Math.max(worst.get(region.id) ?? 0, -now[k].clone().sub(before[k]).dot(ring.t)));
      before = now;
    });
    const over = [...worst].filter(([region, fold]) => fold > FOLD).map(([region, fold]) => `${region} ${fold.toFixed(2)}`);
    expect(over).toEqual([]);
  });

  it("a parede de um trecho não aparece dentro de outro", () => {
    const found = new Set<string>(),
      p = new T.Vector3();
    P.rings.forEach((ring, i) => {
      if (i % 3 || regionOf(i).room) return;
      const wall = ringWall(P, i, state, true);
      for (let j = Math.max(0, i - 100); j < Math.min(P.rings.length, i + 100); j++) {
        const other = P.rings[j];
        if (Math.abs(i - j) < 8 || regionOf(j).room || regionOf(j) === regionOf(i) || other.c.distanceTo(ring.c) > 5) continue;
        const inside = ringWall(P, j, state, true);
        for (let k = 0; k < 12; k++) {
          const a = (k / 12) * Math.PI * 2;
          p.copy(ring.c).addScaledVector(ring.n, Math.cos(a) * wall(a)).addScaledVector(ring.b, Math.sin(a) * wall(a)).sub(other.c);
          if (Math.abs(p.dot(other.t)) < P.step * 0.6 && p.length() < inside(angleOf(other, p)) * 0.85) found.add(`${regionOf(i).id} dentro de ${regionOf(j).id}`);
        }
      }
    });
    expect([...found]).toEqual([]);
  }, 40000);

  it("nenhum tubo de abertura atravessa outra parede", () => {
    const found: string[] = [];
    for (const bore of boresOf(P, state)) {
      const name = `${bore.region.id}@${bore.f.at.toFixed(2)}`, position = boreSleeve(P, bore).geometry.getAttribute("position"), p = new T.Vector3(), hit = new Set<string>();
      // As primeiras voltas são o funil, que encosta na própria parede de propósito.
      for (let n = 14 * 45; n < position.count; n += 5)
        for (let i = 0; i < P.rings.length; i += 2) {
          const ring = P.rings[i], region = regionOf(i);
          // Trechos longe demais no caminho nunca aparecem junto com este tubo.
          if (region.room || Math.abs(i - bore.ring) * P.step > SLEEVE_REACH || (Math.abs(i - bore.ring) * P.step < bore.reach * 1.3 && ring.region === P.rings[bore.ring].region)) continue;
          p.fromBufferAttribute(position, n).sub(ring.c);
          const along = p.dot(ring.t);
          if (Math.abs(along) > 0.1) continue;
          if (p.addScaledVector(ring.t, -along).length() < ringWall(P, i, state, true)(angleOf(ring, p)) * 0.97) hit.add(region.id);
        }
      for (const region of hit) if (!tubes[name]?.includes(region)) found.push(`${name} entra em ${region}`);
    }
    expect(found).toEqual([]);
  }, 40000);
});
