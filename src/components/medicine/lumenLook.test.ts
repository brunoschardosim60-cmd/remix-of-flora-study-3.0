import * as T from "three";
import { describe, expect, it } from "vitest";
import { lookBehind, riseOf } from "./lumenLook";
import { lumenRoutes, prepareRoute } from "./lumenRoutes";

/** Olhar e "para cima" de quem entrou pela boca e agora olha `down` graus para baixo. A direita da pessoa é -x. */
const entering = (down: number) => { const a = (down * Math.PI) / 180; return { look: new T.Vector3(0, -Math.sin(a), -Math.cos(a)), above: new T.Vector3(0, Math.cos(a), -Math.sin(a)) }; };
const see = new T.Vector3(0, 0.42, 1).normalize();

describe("olhar para o nariz por trás", () => {
  it("chega de pé: o alto fica em cima e a direita da pessoa, à direita da tela", () => {
    for (const down of [0, 30, 60, 90, 100]) {
      const { look, above } = entering(down), turn = lookBehind(look, riseOf(see), 1);
      look.applyQuaternion(turn); above.applyQuaternion(turn);
      expect(look.distanceTo(see), `${down} graus`).toBeLessThan(1e-6);
      expect(above.y, `${down} graus`).toBeGreaterThan(0.9);
      expect(new T.Vector3().crossVectors(look, above).x, `${down} graus`).toBeLessThan(-0.99);
    }
  });
  it("começa sem tranco e nunca fica de cabeça para baixo no caminho", () => {
    for (const down of [0, 45, 90]) for (let w = 0, last = entering(down).look; w <= 1.0001; w += 0.02) {
      const { look, above } = entering(down), turn = lookBehind(look, riseOf(see), w);
      look.applyQuaternion(turn); above.applyQuaternion(turn);
      expect(last.angleTo(look)).toBeLessThan(0.16);
      expect(above.y).toBeGreaterThan(-1e-6);
      last = look;
    }
  });
  it("na parada em que se veem as coanas, o cartão ainda fala delas", () => {
    const route = lumenRoutes.digestao, P = prepareRoute(route), stop = P.sAt(...route.holds!.find((h) => h.why === "nose")!.at);
    const shown = route.stations.filter((st) => P.sAt(...st.at) <= stop + (st.lead ?? 0.8)).pop()!;
    expect(shown.title).toBe("O caminho do nariz se fecha");
  });
});
