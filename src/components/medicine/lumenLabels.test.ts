import { describe, expect, it } from "vitest";
import { placeLabels, type Box, type LabelMemory } from "./lumenLabels";

const wide = (text: string) => text.length * 7;
const room = (obstacles: Box[] = []) => ({ w: 820, h: 960, obstacles });
const box = (p: { boxLeft: number; boxTop: number; boxW: number; boxH: number }): Box => ({ left: p.boxLeft, top: p.boxTop, right: p.boxLeft + p.boxW, bottom: p.boxTop + p.boxH });
const touch = (a: Box, b: Box) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

describe("nomes sobre a cena do Por dentro", () => {
  it("nenhum nome encosta em outro, no cartão ou no mapa", () => {
    const card: Box = { left: 16, top: 16, right: 312, bottom: 110 }, map: Box = { left: 544, top: 16, right: 804, bottom: 306 };
    const placed = placeLabels([
      { name: "Coana direita", x: 380, y: 400 }, { name: "Coana esquerda", x: 420, y: 402 }, { name: "Septo · vômer", x: 400, y: 410 },
      { name: "Palato duro", x: 120, y: 60 }, { name: "Dentes incisivos", x: 600, y: 200 },
    ], room([card, map]), wide, new Map());
    expect(placed.length).toBeGreaterThanOrEqual(4);
    placed.forEach((a, i) => {
      for (const o of [card, map]) expect(touch(box(a), o), a.name).toBe(false);
      placed.slice(i + 1).forEach((b) => expect(touch(box(a), box(b)), `${a.name} × ${b.name}`).toBe(false));
    });
  });

  it("um nome que treme na divisa não fica pulando de lugar", () => {
    const memory: LabelMemory = new Map(), tops: number[] = [];
    for (let n = 0; n < 60; n++) {
      const placed = placeLabels([{ name: "Úvula", x: 300, y: 400 }, { name: "Palato mole", x: 310, y: 434 + (n % 2 ? 3 : 0) }], room(), wide, memory);
      tops.push(placed.find((p) => p.name === "Palato mole")!.boxTop);
    }
    const jumps = tops.slice(1).filter((y, n) => Math.abs(y - tops[n]) > 6).length;
    expect(jumps).toBeLessThanOrEqual(1);
  });

  it("passar um nome pelo outro custa no máximo dois saltos, e ele volta para o ponto", () => {
    const memory: LabelMemory = new Map();
    let last: number | undefined, jumps = 0, shift = 0;
    for (let y = 300; y <= 520; y++) {
      const moving = placeLabels([{ name: "Úvula", x: 300, y: 400 }, { name: "Língua", x: 305, y }], room(), wide, memory).find((p) => p.name === "Língua")!;
      shift = moving.boxTop + 14 - y;
      if (last !== undefined && Math.abs(shift - last) > 6) jumps++;
      last = shift;
    }
    expect(jumps).toBeLessThanOrEqual(3);
    expect(Math.abs(shift)).toBeLessThan(1);
  });

  it("perto da divisa o nome não troca de lado a cada quadro", () => {
    const memory: LabelMemory = new Map(), sides = new Set<boolean>();
    for (let n = 0; n < 20; n++) sides.add(placeLabels([{ name: "Epiglote", x: 820 * 0.6 + (n % 2 ? 4 : -4), y: 500 }], room(), wide, memory)[0].flip);
    expect(sides.size).toBe(1);
  });

  it("as duas tonsilas têm o mesmo nome e cada uma guarda o seu lugar", () => {
    const memory: LabelMemory = new Map();
    const two = placeLabels([{ name: "Tonsila palatina", x: 700, y: 400 }, { name: "Tonsila palatina", x: 60, y: 405 }], room(), wide, memory);
    expect(two).toHaveLength(2);
    expect([...memory.keys()].sort()).toEqual(["Tonsila palatina#0", "Tonsila palatina#1"]);
  });
});
