import { describe, expect, it } from "vitest";
import { InkGestures, onlyAppended, predictedTip, pressureOf, samplesOf, wantsEraser, type InkPointer } from "./inkInput";

const p = (pointerType: string, pointerId: number, t: number, x = 0, y = 0, extra: Partial<InkPointer> = {}): InkPointer =>
  ({ pointerType, pointerId, timeStamp: t, clientX: x, clientY: y, pressure: 0.5, width: 10, isPrimary: false, ...extra });

describe("caneta, dedo e palma", () => {
  it("a caneta escreve e o dedo move a página quando 'só caneta' está ligado", () => {
    const g = new InkGestures();
    expect(g.down(p("pen", 1, 0), true)).toBe("draw");
    g.up(p("pen", 1, 100));
    expect(g.down(p("touch", 2, 1000, 0, 0, { isPrimary: true }), true)).toBe("pan");
  });

  it("palma que encosta antes da caneta vira nada assim que a caneta chega", () => {
    const g = new InkGestures();
    expect(g.down(p("touch", 1, 0, 300, 300, { isPrimary: true }), false)).toBe("draw");
    expect(g.down(p("pen", 2, 50), false)).toBe("draw");
    expect(g.activeFingers()).toHaveLength(0);
    expect(g.up(p("touch", 1, 80, 300, 300))).toBeNull();
  });

  it("ignora toques enquanto a caneta encosta, logo depois dela e de contato grande", () => {
    const g = new InkGestures();
    g.down(p("pen", 1, 0), true);
    expect(g.down(p("touch", 2, 10, 0, 0, { isPrimary: true }), true)).toBe("ignore");
    g.up(p("pen", 1, 20));
    expect(g.down(p("touch", 3, 100), true)).toBe("ignore");
    expect(g.down(p("touch", 4, 900, 0, 0, { isPrimary: true, width: 80 }), true)).toBe("ignore");
  });

  it("toque curto de dois dedos desfaz, de três refaz; arrastar ou demorar não", () => {
    const tap = (n: number, duration: number, move = 0) => {
      const g = new InkGestures();
      for (let i = 1; i <= n; i++) g.down(p("touch", i, i, i * 50, 0, { isPrimary: i === 1 }), true);
      g.move(p("touch", 1, 20, 50 + move, 0));
      let result: number | null = null;
      for (let i = 1; i <= n; i++) result = g.up(p("touch", i, duration, i * 50, 0));
      return result;
    };
    expect(tap(2, 150)).toBe(2);
    expect(tap(3, 200)).toBe(3);
    expect(tap(1, 100)).toBeNull();
    expect(tap(2, 500)).toBeNull();
    expect(tap(2, 150, 40)).toBeNull();
  });

  it("usa todos os pontos do quadro (coalescência) e, sem isso, o próprio evento", () => {
    const e = p("pen", 1, 0);
    expect(samplesOf(e)).toEqual([e]);
    const many = [p("pen", 1, 1), p("pen", 1, 2), p("pen", 1, 3)];
    expect(samplesOf({ ...e, getCoalescedEvents: () => many } as InkPointer)).toBe(many);
  });

  it("previsão é curta: no máximo 2 pontos e perto da ponta", () => {
    const e = { ...p("pen", 1, 0), getPredictedEvents: () => [p("pen", 1, 1, 5), p("pen", 1, 2, 90), p("pen", 1, 3, 6)] };
    expect(predictedTip(e as InkPointer).map((q) => q.clientX)).toEqual([5]);
  });

  it("pressão zero nunca some com o traço; mouse e dedo valem 0,5", () => {
    expect(pressureOf(p("pen", 1, 0, 0, 0, { pressure: 0 }), 0.7)).toBe(0.7);
    expect(pressureOf(p("pen", 1, 0, 0, 0, { pressure: 0.01 }))).toBe(0.08);
    expect(pressureOf(p("mouse", 1, 0, 0, 0, { pressure: 0 }))).toBe(0.5);
  });

  it("ponta de borracha e botão da caneta apagam", () => {
    expect(wantsEraser(p("pen", 1, 0, 0, 0, { button: 5, buttons: 32 }))).toBe(true);
    expect(wantsEraser(p("pen", 1, 0, 0, 0, { buttons: 2 }))).toBe(true);
    expect(wantsEraser(p("pen", 1, 0, 0, 0, { buttons: 1 }))).toBe(false);
    expect(wantsEraser(p("mouse", 1, 0, 0, 0, { buttons: 2 }))).toBe(false);
  });

  it("sabe quando basta pintar os traços novos", () => {
    const a = {}, b = {};
    expect(onlyAppended([a], [a, b])).toBe(true);
    expect(onlyAppended([a, b], [a])).toBe(false);
    expect(onlyAppended([a], [b, a])).toBe(false);
  });
});
