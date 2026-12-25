import * as T from "three";
import { describe, expect, it } from "vitest";
import { boreSleeve, boresOf } from "./lumenBore";
import { angleOf, lumenRoutes, prepareRoute, ringWall, type FlowState } from "./lumenRoutes";

/**
 * Peça dentro de peça no "Por dentro". Estes números só podem diminuir: quem conserta um trecho baixa o dele.
 * `folds`: quanto a parede volta para trás do anel anterior, em cm; os trechos fora da lista não passam de 0,05.
 */
const folds: Record<string, number> = {
  duodeno: 0.13,
  ampola: 0.12,
  "alca-ascendente": 0.07,
  "arteria-pulmonar": 0.07,
  "atrio-direito": 0.50,
  "flexura-esquerda": 0.08,
  glomerulo: 0.19,
  ileo: 0.06,
  "ileo-distal": 0.06,
  istmo: 0.08,
  jejuno: 0.06,
  orofaringe: 0.11,
  proximal: 0.09,
  "ventriculo-direito": 0.15,
  "ventriculo-esquerdo": 0.28,
};
/** Aberturas cujo tubo ainda atravessa a parede de outro trecho, e de quais. */
const tubes: Record<string, string[]> = {
  "atrio-direito@0.30": ["tricuspide"],
  "atrio-direito@0.55": ["arteria-pulmonar", "arteria-pulmonar-divisao", "tricuspide"],
  "atrio-direito@0.78": ["atrio-direito", "atrio-esquerdo", "esofago"],
  "atrio-esquerdo@0.35": ["vci"],
  "atrio-esquerdo@0.38": ["aorta-descendente"],
  "atrio-esquerdo@0.50": ["aorta-descendente", "esofago"],
  "calice-maior@0.45": ["corpo"],
  "coletor@0.24": ["proximal"],
  "coletor@0.80": ["cardia"],
  "pelve@0.34": ["corpo"],
  "pelve@0.58": ["corpo"],
};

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
    const over = [...worst].filter(([region, fold]) => fold > (folds[region] ?? 0.05)).map(([region, fold]) => `${region} ${fold.toFixed(2)}`);
    expect(over).toEqual([]);
  });

  it("nenhum tubo de abertura atravessa outra parede", () => {
    const found: string[] = [];
    for (const bore of boresOf(P, state)) {
      const name = `${bore.region.id}@${bore.f.at.toFixed(2)}`, position = boreSleeve(P, bore).geometry.getAttribute("position"), p = new T.Vector3(), hit = new Set<string>();
      // As primeiras voltas são o funil, que encosta na própria parede de propósito.
      for (let n = 14 * 45; n < position.count; n += 5)
        for (let i = 0; i < P.rings.length; i += 2) {
          const ring = P.rings[i], region = regionOf(i);
          if (region.room || (Math.abs(i - bore.ring) * P.step < bore.reach * 1.3 && ring.region === P.rings[bore.ring].region)) continue;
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
