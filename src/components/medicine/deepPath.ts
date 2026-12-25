import * as T from "three";
import { branchFor } from "./deepBranches";
import { smooth } from "./deepKit";
import { early, heightAt } from "./deepStage";
import type { DeepRoute, DeepStep } from "./deepSteps";

/** Marca de cada passo: a mesma conta de `measured`, em deepSteps. */
const markOf = (s: DeepStep, i: number) => (i >= 5 ? 0.42e-9 : (s.size ?? 1e-6) * (i === 4 ? 1.1 : 1.2));

const keyOf = (route: DeepRoute, scene: number, name: string) => `${route.key}|${scene}:${name}`;
/**
 * O caminho de uma peça quando se entra em `name`, uma estrutura da cena `scene` (1 = tecido).
 * As cenas já vistas ficam; as seguintes passam a ser as da estrutura. Nada, se o nome não leva a lugar próprio.
 */
export function divert(route: DeepRoute, scene: number, name: string): DeepRoute | undefined {
  const rest = branchFor(name, scene, route.kind);
  if (!rest) return undefined;
  // Cena que já fazia parte do caminho continua a mesma, para não ser montada de novo.
  const steps = [...route.steps.slice(0, scene), ...rest.map((s, i) => { const old = route.steps[scene + i]; return old && old.title === s.title && old.text === s.text ? old : s; })];
  const marks = [...route.marks.slice(0, scene), ...rest.map((s, i) => markOf(s, scene + i)), 0.05e-9];
  for (let i = scene; i < marks.length; i++) marks[i] = Math.min(marks[i], marks[i - 1] / 2);
  return { ...route, key: keyOf(route, scene, name), steps, marks };
}

/** Um desvio: a estrutura escolhida, onde ela fica e de onde a câmera a olhava. Tudo em metros, no espaço da cena. */
export type Turn = {
  name: string; scene: number;
  /** Lugar da régua e altura da tela na hora da escolha, e as marcas do caminho em que se estava. */
  from: number; height: number; marks: number[];
  /** Para onde a câmera olhava; para onde olharia sem o desvio; e o alvo. */
  start: T.Vector3; base: T.Vector3; spot: T.Vector3;
};
/** Até aqui, na régua, o alvo escolhido já chegou ao meio da tela. */
export const settled = (t: Pick<Turn, "scene" | "from">) => Math.max(t.scene - 0.12, t.from + 0.12);
/**
 * Para onde a câmera olha em `p`. O alvo anda na tela, sem tranco, de onde foi apontado até o meio, enquanto cresce.
 * Afastando, o caminho é o mesmo ao contrário; antes da escolha, a câmera volta ao rumo que teria sem ela.
 */
export function slide(t: Turn, p: number, height: number, base: T.Vector3) {
  if (p < t.from) return base.clone().addScaledVector(t.start.clone().sub(t.base), smooth((p - t.from + 0.3) / 0.3));
  const k = smooth((p - t.from) / (settled(t) - t.from));
  return t.start.clone().sub(t.spot).multiplyScalar((height / t.height) * (1 - k)).add(t.spot);
}
/** Os desvios feitos, da cena mais de fora para a mais de dentro. */
export type Turns = ReadonlyMap<number, Turn>;
/**
 * Para onde a câmera olha no espaço da cena `n`: cada desvio leva o ponto de chegada para dentro da estrutura escolhida.
 * `skip`: como seria sem o desvio dessa cena.
 */
export function aimIn(turns: Turns, n: number, p: number, height: number, plain: T.Vector3, skip = false) {
  let aim = plain.clone();
  for (let s = 1; s <= Math.max(1, n); s++) {
    const before = turns.get(s - 1), t = turns.get(s);
    if (before) aim.sub(before.spot);
    if (t && !(skip && s === n)) aim = slide(t, p, height, aim);
  }
  return aim;
}
/** Altura real da tela em `p`. De onde se escolheu até a chegada, o zoom anda por igual; antes disso, vale o caminho antigo. */
export function tallAt(marks: number[], turns: Turns, p: number) {
  for (const t of turns.values()) {
    if (p < t.from) return heightAt(t.marks, p);
    const k = (p - t.from) / (t.scene + early - t.from);
    if (k < 1) return t.height * (marks[t.scene] / t.height) ** k;
  }
  return heightAt(marks, p);
}
/** O caminho com todos os desvios que valem, na ordem em que se entra neles. `known` guarda os já feitos: o mesmo desvio dá sempre as mesmas cenas. */
export function routeWith(base: DeepRoute, turns: Iterable<Pick<Turn, "scene" | "name">>, known = new Map<string, DeepRoute>()) {
  let route = base;
  for (const { scene, name } of [...turns].sort((a, b) => a.scene - b.scene)) {
    const key = keyOf(route, scene, name), next = known.get(key) ?? divert(route, scene, name);
    if (next) { known.set(key, next); route = next; }
  }
  return route;
}
/** Onde se está, em palavras: a peça, o tecido e cada estrutura em que se entrou, até a escala `level`. */
export function trailOf(title: string, route: DeepRoute, turns: Map<number, Pick<Turn, "name">>, level: number) {
  const part = title.split(" · ")[0];
  // Num órgão o tecido tem o mesmo nome da peça: "Estômago › Parede do estômago", e não "Estômago › Estômago".
  return [part, ...Array.from({ length: level }, (_, i) => (i === 0 ? (route.tissue === part ? route.steps[0].title : route.tissue) : turns.get(i)?.name ?? route.steps[i].title))];
}
