import * as T from "three";
import { describe, expect, it } from "vitest";
import { branchFor } from "./deepBranches";
import type { Kind } from "./deepKinds";
import { aimIn, routeWith, settled, tallAt, trailOf, type Turn } from "./deepPath";
import { recipes } from "./deepRoutes";
import type { DeepRoute } from "./deepSteps";
import { deepWords } from "./deepWords";

const kinds = Object.keys(recipes) as Kind[];
const routeOf = (kind: Kind): DeepRoute => ({ ...recipes[kind]({ radius: 3e-3, name: "" }), key: kind, kind });
const names = Object.keys(deepWords);
/** Um desvio qualquer, em metros, feito no meio da cena `scene`. */
function turn(route: DeepRoute, scene: number, name: string, before: Map<number, Turn>, plain = new T.Vector3(), from = scene - 0.5): Turn {
  const height = tallAt(route.marks, before, from), aim = aimIn(before, scene, from, height, plain);
  return { name, scene, from, height, marks: route.marks, start: aim, base: aim.clone(), spot: new T.Vector3(0.3, -0.2, 0.15).multiplyScalar(height).add(aim) };
}

describe("caminho de cada estrutura", () => {
  it("entrar em qualquer nome dá seis cenas, cada uma menor que a anterior, e guarda as que já foram vistas", () => {
    const wrong: string[] = [];
    let made = 0;
    for (const kind of kinds) for (let scene = 1; scene <= 5; scene++) for (const name of names) {
      const base = routeOf(kind);
      if (!branchFor(name, scene, kind)) continue;
      const route = routeWith(base, [{ scene, name }]);
      made++;
      if (route.steps.length !== 6 || route.marks.length !== 7) wrong.push(`${kind} ${scene} ${name}: ${route.steps.length} cenas`);
      if (route.marks.some((m, i) => i > 0 && !(m > 0 && m < route.marks[i - 1]))) wrong.push(`${kind} ${scene} ${name}: marcas ${route.marks}`);
      if (route.steps.slice(0, scene).some((s, i) => s !== base.steps[i]) || route.marks.slice(0, scene).some((m, i) => m !== base.marks[i])) wrong.push(`${kind} ${scene} ${name}: mudou o que já tinha sido visto`);
      if (route.key === base.key || route.kind !== base.kind) wrong.push(`${kind} ${scene} ${name}: chave`);
    }
    expect(made).toBeGreaterThan(1000);
    expect(wrong).toEqual([]);
  });

  it("o mesmo desvio usa sempre as mesmas cenas, e sem desvio volta o caminho da peça", () => {
    const base = routeOf("osso"), known = new Map<string, DeepRoute>(), a = routeWith(base, [{ scene: 1, name: "Capilar" }], known);
    expect(a.steps[1].title).not.toBe(base.steps[1].title);
    expect(routeWith(base, [{ scene: 1, name: "Capilar" }], known)).toBe(a);
    const deeper = routeWith(base, [{ scene: 2, name: "Hemácia" }, { scene: 1, name: "Capilar" }], known);
    expect(deeper.steps.slice(0, 2)).toEqual(a.steps.slice(0, 2));
    expect(routeWith(base, [], known)).toBe(base);
    expect(routeWith(base, [{ scene: 1, name: "nome que não existe" }], known)).toBe(base);
  });

  it("a trilha diz por onde se passou", () => {
    const base = routeOf("osso"), turns = new Map([[1, { name: "Canal central" }], [2, { name: "Capilar" }]]), route = routeWith(base, [{ scene: 1, name: "Canal central" }]);
    expect(trailOf("Fêmur direito · osso", route, turns, 3)).toEqual(["Fêmur direito", route.tissue, "Canal central", "Capilar"]);
    expect(trailOf("Fêmur direito", base, new Map(), 2)).toEqual(["Fêmur direito", base.tissue, base.steps[1].title]);
  });
});

describe("a câmera até a estrutura", () => {
  const base = routeOf("osso"), plain = new T.Vector3(), turns = new Map<number, Turn>();
  turns.set(1, turn(base, 1, "Capilar", turns));
  const once = routeWith(base, [...turns.values()]);
  turns.set(2, turn(once, 2, "Hemácia", turns));
  const route = routeWith(base, [...turns.values()]);
  /** Ponto da cena `n` no meio da tela, em alturas de tela. */
  const seen = (n: number, p: number) => { const h = tallAt(route.marks, turns, p); return aimIn(turns, n, p, h, plain).divideScalar(h); };

  it("o zoom não volta atrás nem pula, de ida e de volta", () => {
    const wrong: string[] = [];
    let was = tallAt(route.marks, turns, 0.02);
    for (let p = 0.021; p < 6; p += 0.001) {
      const now = tallAt(route.marks, turns, p);
      if (!(now < was) || now < was * 0.975) wrong.push(`${p.toFixed(3)}: ${was} → ${now}`);
      was = now;
    }
    expect(wrong).toEqual([]);
  });

  it("o alvo sai de onde foi apontado e chega ao meio da tela sem tranco", () => {
    for (const [n, t] of turns) {
      expect(aimIn(turns, n, t.from, t.height, plain).distanceTo(t.start) / t.height).toBeLessThan(1e-6);
      const end = settled(t) + 0.001, h = tallAt(route.marks, turns, end);
      expect(aimIn(turns, n, end, h, plain).distanceTo(t.spot) / h).toBeLessThan(1e-6);
      // Onde o alvo aparece na tela, quadro a quadro.
      let was: T.Vector3 | undefined;
      for (let p = t.from; p < n + 0.3; p += 0.002) {
        const height = tallAt(route.marks, turns, p), now = t.spot.clone().sub(aimIn(turns, n, p, height, plain)).divideScalar(height);
        if (was) expect(now.distanceTo(was)).toBeLessThan(0.02);
        expect(now.length()).toBeLessThan(0.4);
        was = now;
      }
    }
  });

  it("a cena de dentro fica presa à estrutura, e antes da escolha vale o caminho da peça", () => {
    // A mesma câmera vista das duas cenas: a diferença é sempre o lugar da estrutura.
    for (const p of [0.7, 0.95, 1.2]) { const h = tallAt(route.marks, turns, p); expect(aimIn(turns, 1, p, h, plain).sub(aimIn(turns, 2, p, h, plain)).distanceTo(turns.get(1)!.spot) / h).toBeLessThan(1e-9); }
    expect(seen(1, 0.15).length()).toBeLessThan(1e-9);
    expect(tallAt(route.marks, turns, 0.3)).toBeCloseTo(tallAt(base.marks, new Map(), 0.3), 12);
  });

  it("trocar de estrutura no meio do caminho não dá pulo", () => {
    const first = turns.get(1)!, p = 0.62, h = tallAt(once.marks, new Map([[1, first]]), p), only = new Map([[1, first]]);
    const other: Turn = { ...first, name: "Osteócito", from: p, height: h, start: aimIn(only, 1, p, h, plain), base: aimIn(only, 1, p, h, plain, true), spot: new T.Vector3(-1e-4, 2e-4, 0) }, now = new Map([[1, other]]);
    expect(aimIn(now, 1, p, h, plain).distanceTo(aimIn(only, 1, p, h, plain)) / h).toBeLessThan(1e-9);
    let was = aimIn(now, 1, p, h, plain);
    for (let q = p; q > 0.25; q -= 0.002) { const tall = tallAt(once.marks, now, q), aim = aimIn(now, 1, q, tall, plain); expect(aim.distanceTo(was) / tall).toBeLessThan(0.02); was = aim; }
    expect(was.length() / h).toBeLessThan(1e-9);
  });
});
