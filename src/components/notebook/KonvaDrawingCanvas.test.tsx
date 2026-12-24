import { fireEvent, render } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { KonvaDrawingCanvas, renderStrokesToDataUrl } from "./KonvaDrawingCanvas";
import type { Stroke } from "./drawingTypes";

beforeAll(() => {
  globalThis.Path2D = class { moveTo() {} quadraticCurveTo() {} lineTo() {} closePath() {} } as unknown as typeof Path2D;
  globalThis.ResizeObserver = class { observe() {} disconnect() {} unobserve() {} } as unknown as typeof ResizeObserver;
  const ctx = new Proxy({}, { get: (target: Record<string, unknown>, key: string) => target[key] ?? (() => {}) });
  HTMLCanvasElement.prototype.getContext = (() => ctx) as unknown as typeof HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.toDataURL = () => "data:image/png;base64,x";
  if (!globalThis.PointerEvent) {
    globalThis.PointerEvent = class extends MouseEvent {
      pointerId: number; pointerType: string; pressure: number; width: number; isPrimary: boolean;
      constructor(type: string, init: PointerEventInit = {}) {
        super(type, init);
        this.pointerId = init.pointerId ?? 1; this.pointerType = init.pointerType ?? "mouse";
        this.pressure = init.pressure ?? 0; this.width = init.width ?? 1; this.isPrimary = init.isPrimary ?? false;
      }
    } as unknown as typeof PointerEvent;
  }
});

const old: Stroke = { color: "#000", width: 3, tool: "pen", points: [{ x: 1, y: 1 }, { x: 20, y: 9 }] };

function setup(strokes: Stroke[] = [], extra: Partial<Parameters<typeof KonvaDrawingCanvas>[0]> = {}) {
  const onStrokesChange = vi.fn();
  const onUndo = vi.fn();
  const view = render(<div><KonvaDrawingCanvas strokes={strokes} onStrokesChange={onStrokesChange} active penColor="#111" penWidth={3} tool="pen" onUndo={onUndo} {...extra} /></div>);
  const live = view.container.querySelectorAll("canvas")[1];
  const send = (type: string, pointerType: string, x: number, pointerId = 1, more: PointerEventInit = {}) =>
    fireEvent(live, new PointerEvent(type, { bubbles: true, cancelable: true, pointerType, pointerId, clientX: x, clientY: x, pressure: 0.6, buttons: 1, ...more }));
  return { onStrokesChange, onUndo, send };
}

describe("folha de desenho", () => {
  it("traço da caneta guarda a pressão e não mexe no desenho antigo", () => {
    const { onStrokesChange, send } = setup([old]);
    send("pointerdown", "pen", 10);
    send("pointermove", "pen", 30);
    send("pointerup", "pen", 30, 1, { pressure: 0 });
    const [saved] = onStrokesChange.mock.calls[0];
    expect(saved[0]).toBe(old);
    expect(saved[1]).toMatchObject({ tool: "pen", pressureReal: true });
    expect(saved[1].points.map((q: { x: number }) => q.x)).toEqual([10, 30]);
  });

  it("palma antes da caneta não vira traço", () => {
    const { onStrokesChange, send } = setup();
    send("pointerdown", "touch", 200, 1, { isPrimary: true });
    send("pointerdown", "pen", 10, 2);
    send("pointerup", "pen", 10, 2);
    send("pointerup", "touch", 200, 1);
    expect(onStrokesChange).toHaveBeenCalledTimes(1);
    expect(onStrokesChange.mock.calls[0][0][0].points[0].x).toBe(10);
  });

  it("dois dedos desfazem sem riscar; botão da caneta apaga", () => {
    const { onStrokesChange, onUndo, send } = setup([old]);
    send("pointerdown", "touch", 100, 1, { isPrimary: true });
    send("pointerdown", "touch", 160, 2);
    send("pointerup", "touch", 100, 1);
    send("pointerup", "touch", 160, 2);
    expect(onUndo).toHaveBeenCalledTimes(1);
    expect(onStrokesChange).not.toHaveBeenCalled();
    send("pointerdown", "pen", 10, 3, { buttons: 32, button: 5 });
    send("pointerup", "pen", 10, 3);
    expect(onStrokesChange.mock.calls[0][0][1].tool).toBe("eraser");
  });

  it("com 'só caneta', um dedo não risca", () => {
    const { onStrokesChange, send } = setup([], { penOnly: true });
    send("pointerdown", "touch", 100, 1, { isPrimary: true });
    send("pointermove", "touch", 140, 1);
    send("pointerup", "touch", 140, 1);
    expect(onStrokesChange).not.toHaveBeenCalled();
  });

  it("desenho no formato antigo continua sendo exportado", () => {
    expect(renderStrokesToDataUrl([old, { ...old, tool: "eraser" }])).toMatch(/^data:image/);
  });
});
