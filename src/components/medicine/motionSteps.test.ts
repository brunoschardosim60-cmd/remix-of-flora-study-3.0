import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { extensions, programs } from "./bodySystems";
import { livingEntries } from "./livingAnatomy";
import { journeyIds, journeys } from "./lumenJourneys";
import { isRouteId } from "./lumenRoutes";
import { useMotionClock } from "./motionClock";
import { advance, holdAt, insideOf, phaseOf, stepFocus } from "./motionSteps";
import { placenta } from "./placentalStudy";

const all = [...programs, ...extensions, placenta];

describe("etapas do Em movimento", () => {
  it.each(all.map((p) => [p.key, p] as const))("%s: cada etapa aponta estruturas que existem na lista", (key, program) => {
    expect(stepFocus[key]).toHaveLength(program.cycle.length);
    const [man, woman] = [false, true].map((female) => livingEntries(program, female).map((e) => e.name));
    for (const step of stepFocus[key]) {
      for (const name of step) expect([...man, ...woman]).toContain(name);
      // Nos dois perfis sobra algo para olhar.
      if (step.length) for (const names of [man, woman]) expect(step.some((name) => names.includes(name))).toBe(true);
    }
  });

  it("leva ao Por dentro só por trajetos que existem", () => {
    for (const { key } of all)
      for (const female of [false, true]) {
        const link = insideOf(key, female);
        if (!link) continue;
        const params = new URLSearchParams(link.href.split("?")[1]);
        const trip = params.get("viagem");
        if (trip) expect(journeyIds).toContain(trip);
        else expect(isRouteId(params.get("lumen"))).toBe(true);
        const via = params.get("via");
        if (via) expect(journeys[trip as "agua"].legs.some((l) => l.variants?.includes(via as never))).toBe(true);
      }
  });

  it("segue direto sem paradas e volta ao começo", () => {
    let t = 0.04;
    const seen = new Set<number>();
    for (let i = 0; i < 120; i++) {
      const step = advance(t, 0.01, false);
      expect(step.held).toBe(false);
      t = step.t;
      expect(t).toBeGreaterThanOrEqual(0);
      expect(t).toBeLessThan(1);
      seen.add(phaseOf(t));
    }
    expect([...seen].sort()).toEqual([0, 1, 2, 3]);
  });

  it("com paradas, segura uma vez em cada etapa, na ordem", () => {
    let t = 0.04;
    const held: number[] = [];
    for (let i = 0; i < 800 && held.length < 5; i++) {
      const step = advance(t, 0.007, true);
      t = step.t;
      if (step.held) {
        held.push(phaseOf(t));
        expect(t).toBeCloseTo(holdAt(phaseOf(t)), 10);
      }
    }
    expect(held).toEqual([0, 1, 2, 3, 0]);
  });
});

describe("relógio do Em movimento", () => {
  let now = 0;
  let queue: { id: number; run: FrameRequestCallback }[] = [];
  const frames = (seconds: number) =>
    act(() => {
      for (let i = 0; i < seconds * 60; i++) {
        now += 1000 / 60;
        const due = queue;
        queue = [];
        due.forEach((f) => f.run(now));
      }
    });
  beforeEach(() => {
    now = 0;
    queue = [];
    let id = 0;
    vi.spyOn(performance, "now").mockImplementation(() => now);
    vi.stubGlobal("requestAnimationFrame", (run: FrameRequestCallback) => (queue.push({ id: ++id, run }), id));
    vi.stubGlobal("cancelAnimationFrame", (gone: number) => (queue = queue.filter((f) => f.id !== gone)));
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });
  const start = (stops: boolean) =>
    renderHook((p: { stops: boolean }) => useMotionClock({ active: true, seconds: 20, speed: 1, stops: p.stops }), { initialProps: { stops } });

  it("anda a cada quadro, sem saltos, e refaz a tela só na troca de etapa", () => {
    let renders = 0;
    const { result } = renderHook(() => {
      renders++;
      return useMotionClock({ active: true, seconds: 20, speed: 1, stops: false });
    });
    const times: number[] = [];
    result.current.clock.listen((t) => times.push(t));
    frames(11);
    expect(times.length).toBeGreaterThan(600);
    for (let i = 1; i < times.length; i++) expect(times[i] - times[i - 1]).toBeLessThan(0.0011);
    expect(result.current.phase).toBe(2);
    expect(renders).toBeLessThan(8);
  });

  it("com paradas, espera a pessoa e segue para a próxima etapa", () => {
    const { result } = start(true);
    frames(10);
    expect(result.current.running).toBe(false);
    expect(result.current.clock.now()).toBeCloseTo(holdAt(0), 6);
    act(() => result.current.run(true));
    frames(10);
    expect(result.current.running).toBe(false);
    expect(result.current.clock.now()).toBeCloseTo(holdAt(1), 6);
  });

  it("desliza até a etapa pedida mesmo pausado", () => {
    const { result } = start(false);
    act(() => result.current.run(false));
    frames(1);
    act(() => result.current.slide(holdAt(3)));
    frames(0.4);
    expect(result.current.clock.now()).toBeLessThan(holdAt(3));
    frames(1);
    expect(result.current.clock.now()).toBeCloseTo(holdAt(3), 6);
    expect(result.current.phase).toBe(3);
  });
});
