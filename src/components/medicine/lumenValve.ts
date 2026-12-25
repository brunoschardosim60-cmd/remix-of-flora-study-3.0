import * as T from "three";
import { angleOf, ringWall, vectorOf, wallColor, type Feature, type FlowState, type PreparedRoute, type Region } from "./lumenRoutes";
import { mix, sheet, smooth } from "./lumenShapes";

/**
 * Valvas do coração com folhetos de verdade. As semilunares (pulmonar e aórtica) são três bolsinhas presas à parede
 * da artéria, com a boca virada para ela; a tricúspide e a mitral são véus que caem para dentro do ventrículo.
 */
export type ValveFeature = Extract<Feature, { kind: "valve" }>;
export type Valve = {
  f: ValveFeature;
  region: Region;
  /** Lugar no caminho, em cm. */
  s: number;
  half: number;
  front: number;
  /** Ponto na altura `z` (cm depois da valva), no ângulo e na fração do raio pedidos. */
  at: (z: number, theta: number, part: number, out: T.Vector3) => T.Vector3;
  /** Cor da parede na altura `z` e no ângulo pedidos: o folheto nasce dela. */
  tint: (z: number, theta: number, out: T.Color) => T.Color;
  /** Tamanho da valva, em cm. */
  r: number;
};
/** Até onde os folhetos fechados chegam, antes e depois da linha da valva, em frações do raio. */
export const valveReach = { av: [0.3, 0.3], semilunar: [0.5, 0.45] } as const;

export function valvesOf(P: PreparedRoute, state: FlowState): Valve[] {
  return P.route.regions.flatMap((region) =>
    (region.features ?? []).flatMap((f): Valve[] => {
      if (f.kind !== "valve") return [];
      const s = P.sAt(region.id, f.at),
        i = Math.min(P.rings.length - 1, Math.round(s / P.step)),
        walls = new Map<number, (theta: number) => number>();
      const point = (k: number, theta: number, part: number, out: T.Vector3) => {
        let wall = walls.get(k);
        if (!wall) walls.set(k, (wall = ringWall(P, k, state, true)));
        const ring = P.rings[k],
          rho = wall(theta) * part;
        return out.copy(ring.c).addScaledVector(ring.n, rho * Math.cos(theta)).addScaledVector(ring.b, rho * Math.sin(theta));
      };
      const next = new T.Vector3();
      const at: Valve["at"] = (z, theta, part, out) => {
        const x = Math.min(P.rings.length - 1.001, Math.max(0, (s + z) / P.step)),
          k = Math.floor(x);
        return point(k, theta, part, out).lerp(point(k + 1, theta, part, next), x - k);
      };
      const tint: Valve["tint"] = (z, theta, out) => {
        const k = Math.min(P.rings.length - 1, Math.max(0, Math.round((s + z) / P.step)));
        return wallColor(P, k, theta, P.rings[k].r, out);
      };
      return [{ f, region, s, tint, half: Math.PI / f.cusps, front: angleOf(P.rings[i], vectorOf(f.toward ?? { anterior: 1 })), at, r: P.rings[i].r }];
    }),
  );
}

const shut = new T.Vector3(),
  wide = new T.Vector3();
/**
 * Ponto do folheto `cusp`: `a` vai de uma comissura (-1) à outra (1) e `b` da parede (0) à borda livre (1).
 * `open` vai de 0 (fechada) a 1 (aberta).
 */
export function leafPoint(v: Valve, cusp: number, a: number, b: number, open: number, out: T.Vector3) {
  const { half, f } = v,
    turn = cusp * 2 * half,
    away = Math.abs(a),
    side = Math.sign(a) * half,
    phi = a * half,
    mid = 1 - a * a;
  // Fechado: a borda livre encosta na do vizinho, sobre a linha que vai da comissura ao centro.
  const lean = side - Math.sign(a) * (Math.PI / 2),
    hair = a ? 0.012 : 0,
    fx = away * Math.cos(side) + hair * Math.cos(lean) + (a ? 0 : 0.012),
    fy = away * Math.sin(side) + hair * Math.sin(lean);
  const x = mix(1.01 * Math.cos(phi), fx, b),
    y = mix(1.01 * Math.sin(phi), fy, b);
  if (f.type === "semilunar") {
    const base = -0.4 + 0.75 * away ** 2.4,
      top = 0.35 - 0.12 * (1 - away) ** 1.5;
    // Da parede o folheto corre raso, forma o fundo da bolsa e só então sobe até a borda.
    shut.set(x, y, base + (top - base) * b ** 2.4 - 0.16 * Math.sin(Math.PI * b) * mid);
    const rho = 1.01 - 0.15 * Math.sin((b * Math.PI) / 2) * (1 - away ** 4);
    wide.set(rho * Math.cos(phi), rho * Math.sin(phi), mix(base, 0.4, b));
  } else {
    // O véu abaula um pouco para o átrio e mergulha na linha em que se encosta no vizinho.
    shut.set(x, y, -0.2 * Math.sin(Math.PI * Math.min(1, b * 1.04)) * (1 - 0.6 * away ** 3) + 0.18 * b ** 5 * (1 - away ** 6));
    // Aberta, a boca da valva é uma curva só: a borda chega à comissura sem inclinação, e os dois folhetos se emendam sem canto.
    const edge = smooth(away),
      rho = 1.01 - 0.25 * b ** 1.3 * (1 - 0.35 * edge);
    wide.set(rho * Math.cos(phi), rho * Math.sin(phi), 0.62 * b * (1 - 0.4 * edge));
  }
  shut.lerp(wide, open);
  let gx = shut.x * Math.cos(turn) - shut.y * Math.sin(turn);
  const gy = shut.x * Math.sin(turn) + shut.y * Math.cos(turn);
  // Na mitral, a linha de contato é curva como um sorriso: o folheto da frente é mais alto.
  if (f.cusps === 2) gx -= 0.26 * mid * b ** 1.5 * (1 - open);
  return v.at(shut.z * v.r, v.front + Math.atan2(gy, gx), Math.hypot(gx, gy), out);
}

const COLS = 36,
  ROWS = 16,
  /** Voltas do lábio redondo da borda livre. */
  ROLL = 8;
/** Os folhetos de uma valva: uma malha por folheto, refeita quando ela abre ou fecha. */
export function valveLeaves(v: Valve) {
  const pocket = v.f.type === "semilunar",
    pale = new T.Color(pocket ? "#e6b3a2" : "#d99a8b"),
    root = new T.Color(v.region.color),
    deep = root.clone().multiplyScalar(pocket ? 0.34 : 0.5),
    ground = new T.Color(),
    inner = new T.Vector3(),
    axis = v.at(0.4, 0, 0, new T.Vector3()).sub(v.at(-0.4, 0, 0, new T.Vector3())).normalize();
  const all = ROWS + ROLL;
  const build = (cusp: number, open: number) =>
    sheet(
      all,
      COLS,
      (row, w, out) => {
        const a = w * 2 - 1,
          step = Math.round(row * all);
        if (step <= ROWS) return void leafPoint(v, cusp, a, step / ROWS, open, out);
        // A borda livre termina num lábio redondo: dois vizinhos encostados fecham sem fresta.
        const thick = 0.03 * v.r * Math.sqrt(1 - a * a),
          turn = ((step - ROWS) / ROLL) * Math.PI * 2;
        leafPoint(v, cusp, a, 0.86, open, inner);
        leafPoint(v, cusp, a, 1, open, out);
        inner.sub(out).addScaledVector(axis, -inner.dot(axis)).normalize();
        out.addScaledVector(inner, thick * (0.55 - Math.cos(turn))).addScaledVector(axis, thick * Math.sin(turn));
      },
      (row, w, tint) => {
        const b = Math.min(1, (row * all) / ROWS),
          a = Math.abs(w * 2 - 1),
          // Junto da parede o folheto tem a cor dela; o fundo da bolsa é mais escuro e a borda, mais clara.
          wall = smooth((a - 0.72) / 0.28);
        tint.copy(root).lerp(deep, (pocket ? 0.75 : 0.3) * Math.sin(Math.PI * Math.min(1, b * 1.25 + 0.1)) ** 2 * (1 - wall));
        tint.lerp(pale, (pocket ? 0.6 : 0.45) * smooth((b - 0.45) / 0.55) * (1 - 0.8 * wall));
        // Na raiz a cor é a mesma da parede naquele ponto e só muda aos poucos: sem beirada entre as duas.
        const born = pocket ? (-0.4 + 0.75 * a ** 2.4) * v.r : 0;
        v.tint(born, v.front + (cusp * 2 + w * 2 - 1) * v.half, ground);
        tint.lerp(ground, 1 - smooth(b / 0.6));
      },
    );
  const leaves = Array.from({ length: v.f.cusps }, (_, cusp) => build(cusp, 0));
  let built = 0;
  // Abrir e fechar passa sempre pelas mesmas formas: cada uma é feita uma vez e guardada, e o quadro mistura as duas vizinhas.
  const STEPS = 20,
    kept: { at: Float32Array; n: Float32Array }[][] = [];
  const formOf = (step: number) =>
    (kept[step] ??= leaves.map((_, cusp) => {
      const g = build(cusp, step / STEPS),
        form = { at: g.attributes.position.array as Float32Array, n: g.attributes.normal.array as Float32Array };
      g.dispose();
      return form;
    }));
  return {
    valve: v,
    leaves,
    set(open: number) {
      if (Math.abs(open - built) < 0.004 && !(open !== built && (open === 0 || open === 1))) return;
      built = open;
      const x = Math.min(STEPS, Math.max(0, open * STEPS)),
        low = Math.min(STEPS - 1, Math.floor(x)),
        k = x - low,
        from = formOf(low),
        to = formOf(low + 1);
      leaves.forEach((g, cusp) => {
        const at = g.attributes.position as T.BufferAttribute,
          normal = g.attributes.normal as T.BufferAttribute,
          a = from[cusp],
          b = to[cusp];
        for (let n = 0; n < at.array.length; n++) {
          at.array[n] = a.at[n] + (b.at[n] - a.at[n]) * k;
          normal.array[n] = a.n[n] + (b.n[n] - a.n[n]) * k;
        }
        at.needsUpdate = normal.needsUpdate = true;
        g.computeBoundingSphere();
      });
    },
  };
}
/** Folheto e posição nele (`a`) para um ângulo em volta da valva. */
export function leafAt(v: Valve, theta: number) {
  const wide = v.half * 2,
    turn = theta - v.front,
    cusp = Math.round(turn / wide);
  return { cusp: ((cusp % v.f.cusps) + v.f.cusps) % v.f.cusps, a: (turn - cusp * wide) / v.half };
}
