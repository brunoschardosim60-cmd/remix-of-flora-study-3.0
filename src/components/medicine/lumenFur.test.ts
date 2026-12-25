import * as T from "three";
import { describe, expect, it } from "vitest";
import {
  FUR_BUDGET,
  FUR_FAR,
  FUR_NEAR,
  createFurLayer,
  createFurScratch,
  detailedFinger,
  fillFurRing,
  furHalf,
  furRingOrder,
  furScale,
  furTriangleCount,
  simpleFinger,
  updateFurLayer,
  type FurWave,
  type VilliFeature,
} from "./lumenFur";
import { lumenRoutes, prepareRoute, type FlowState, type Region } from "./lumenRoutes";

const still: FlowState = { breath: 0.5, voiding: 0, time: 0 };
const waveOf = (region: Region) => region.features?.find((f): f is FurWave => f.kind === "peristalsis" || f.kind === "segments");
const hashOf = (a: number, b: number) => {
  const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

describe("vilosidades em duas malhas", () => {
  it("usa dedo simples de ~16 triângulos, da mesma cor e por dentro do detalhado", () => {
    const detailed = detailedFinger();
    const simple = simpleFinger();
    const detailedTris = detailed.index!.count / 3;
    const simpleTris = simple.index!.count / 3;
    expect(detailedTris).toBe(112);
    expect(simpleTris).toBe(16);

    // Cada ponto do dedo simples cabe dentro do apótema do dedo detalhado (7 lados) naquela altura.
    const apothem = Math.cos(Math.PI / 7);
    const pos = simple.attributes.position as T.BufferAttribute;
    for (let k = 0; k < pos.count; k++) {
      const y = pos.getY(k);
      const r = Math.hypot(pos.getX(k), pos.getZ(k));
      const detailedR = 0.5 * (1 - Math.min(1, y) ** 5) ** 0.5 + 0.001;
      expect(y).toBeLessThan(1);
      expect(r).toBeLessThan(detailedR * apothem);
    }

    // Mesmas cores na base e na ponta.
    const colorRange = (g: T.BufferGeometry) => {
      const p = g.attributes.position as T.BufferAttribute;
      const c = g.attributes.color as T.BufferAttribute;
      let lo = 0;
      let hi = 0;
      for (let k = 1; k < p.count; k++) {
        if (p.getY(k) < p.getY(lo)) lo = k;
        if (p.getY(k) > p.getY(hi)) hi = k;
      }
      return {
        root: [c.getX(lo), c.getY(lo), c.getZ(lo)],
        tip: [c.getX(hi), c.getY(hi), c.getZ(hi)],
      };
    };
    const dColors = colorRange(detailed);
    const sColors = colorRange(simple);
    for (let i = 0; i < 3; i++) {
      expect(sColors.root[i]).toBeCloseTo(dColors.root[i], 4);
      expect(sColors.tip[i]).toBeCloseTo(dColors.tip[i], 4);
    }
    detailed.dispose();
    simple.dispose();
  });

  it("cai aos poucos até zero perto do fim do alcance, sem salto", () => {
    expect(furScale(0, "near")).toEqual({ width: 1, height: 1 });
    expect(furScale(FUR_NEAR.fadeStart, "near")).toEqual({ width: 1, height: 1 });
    expect(furScale(FUR_NEAR.fadeEnd, "near")).toEqual({ width: 0, height: 0 });
    expect(furScale(FUR_NEAR.fadeEnd + 1, "near")).toEqual({ width: 0, height: 0 });

    expect(furScale(0, "far")).toEqual({ width: 1, height: 1 });
    expect(furScale(FUR_FAR.fadeStart, "far")).toEqual({ width: 1, height: 1 });
    expect(furScale(FUR_FAR.fadeEnd, "far")).toEqual({ width: 0, height: 0 });
    expect(furScale(FUR_FAR.fadeEnd + 2, "far")).toEqual({ width: 0, height: 0 });

    // A altura cai de forma contínua na faixa de saída da malha de longe.
    let prev = 1;
    for (let k = 0; k <= 20; k++) {
      const d = FUR_FAR.fadeStart + (FUR_FAR.fadeEnd - FUR_FAR.fadeStart) * (k / 20);
      const { height } = furScale(d, "far");
      expect(height).toBeLessThanOrEqual(prev + 1e-9);
      prev = height;
    }
    expect(prev).toBeCloseTo(0, 6);
  });

  it("mantém a conta leve (no máximo +350 mil triângulos em relação ao antigo)", () => {
    const P = prepareRoute(lumenRoutes.digestao);
    const villusOf = lumenRoutes.digestao.regions.map((r) => r.features?.find((f): f is VilliFeature => f.kind === "villi"));
    let perRing = 0;
    for (const ring of P.rings) {
      const f = villusOf[ring.region];
      if (f) perRing = Math.max(perRing, Math.round((2 * Math.PI * ring.r) / f.spacing));
    }
    const oldRings = Math.round(0.9 / P.step) + Math.round(5.8 / P.step) + 1;
    const oldTris = oldRings * perRing * 112;
    const now = furTriangleCount(perRing, P.step);
    expect(now.total - oldTris).toBeLessThanOrEqual(350_000);
  });

  it("cobre frente e trás por igual, preenche aos poucos e respeita os trechos de vilosidades", () => {
    const P = prepareRoute(lumenRoutes.digestao);
    const villusOf = lumenRoutes.digestao.regions.map((r) => r.features?.find((f): f is VilliFeature => f.kind === "villi"));
    let perRing = 0;
    for (const ring of P.rings) {
      const f = villusOf[ring.region];
      if (f) perRing = Math.max(perRing, Math.round((2 * Math.PI * ring.r) / f.spacing));
    }

    // Ordem simétrica: cada passo à frente tem o par atrás.
    const half = furHalf(FUR_FAR.reach, P.step);
    const order = furRingOrder(500, half);
    expect(order).toHaveLength(half * 2 + 1);
    expect(order[0]).toBe(500);
    expect(Math.max(...order) - 500).toBe(500 - Math.min(...order));
    expect(half * P.step).toBeGreaterThanOrEqual(9);

    // Preenchimento aos poucos respeita o limite por quadro.
    const layer = createFurLayer(simpleFinger(), new T.MeshStandardMaterial(), half, perRing);
    const tmp = createFurScratch();
    const jejunoRing = Math.round(P.sAt("jejuno", 0.4) / P.step);
    const firstBatch = updateFurLayer(layer, jejunoRing, false, FUR_BUDGET, (slot, i) =>
      fillFurRing(layer, slot, i, P, villusOf, waveOf, still, perRing, hashOf, tmp),
    );
    expect(firstBatch).toBe(FUR_BUDGET);

    // Com `all = true`, completa o restante e não refaz o que já estava pronto.
    const rest = updateFurLayer(layer, jejunoRing, true, FUR_BUDGET, (slot, i) =>
      fillFurRing(layer, slot, i, P, villusOf, waveOf, still, perRing, hashOf, tmp),
    );
    expect(firstBatch + rest).toBe(layer.rings);
    expect(
      updateFurLayer(layer, jejunoRing, true, FUR_BUDGET, (slot, i) =>
        fillFurRing(layer, slot, i, P, villusOf, waveOf, still, perRing, hashOf, tmp),
      ),
    ).toBe(0);

    // No intestino grosso não há vilosidades: a camada fica zerada e oculta.
    const colonRing = Math.round(P.sAt("transverso", 0.5) / P.step);
    updateFurLayer(layer, colonRing, true, FUR_BUDGET, (slot, i) =>
      fillFurRing(layer, slot, i, P, villusOf, waveOf, still, perRing, hashOf, tmp),
    );
    expect(layer.active).toBe(0);
    expect(layer.mesh.visible).toBe(false);

    // Só os mesmos trechos do delgado têm `villi` na digestão.
    const withVilli = lumenRoutes.digestao.regions.filter((r) => r.features?.some((f) => f.kind === "villi")).map((r) => r.id);
    expect(withVilli).toEqual(["bulbo", "duodeno", "jejuno", "ileo", "ileo-distal"]);

    layer.mesh.geometry.dispose();
    (layer.mesh.material as T.Material).dispose();
  });
});
