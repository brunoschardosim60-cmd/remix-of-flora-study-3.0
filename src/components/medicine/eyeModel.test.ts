// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import * as T from "three";
import { eyeControl, eyeModel, irisGeometry } from "./eyeModel";

// O jsdom não desenha em canvas: a textura da íris recebe um contexto falso.
HTMLCanvasElement.prototype.getContext = vi.fn(() =>
  new Proxy({}, { get: (_, key) => (key === "createRadialGradient" || key === "createLinearGradient" ? () => ({ addColorStop() {} }) : () => {}) }),
) as unknown as typeof HTMLCanvasElement.prototype.getContext;

function build() {
  const parts: { mesh: T.Mesh; name: string; detail: string }[] = [];
  eyeModel((mesh, name, detail) => parts.push({ mesh, name, detail }));
  return parts;
}
const size = (mesh: T.Mesh) => {
  mesh.geometry.computeBoundingBox();
  return mesh.geometry.boundingBox!.getSize(new T.Vector3());
};

describe("Olho em corte", () => {
  it("tem as três túnicas, o cristalino, os humores e os seis músculos extraoculares", () => {
    const names = build().map((p) => p.name);
    for (const n of ["Esclera", "Córnea", "Coroide", "Corpo ciliar", "Íris", "Retina", "Fóvea", "Disco óptico", "Nervo óptico", "Cristalino", "Fibras da zônula", "Humor aquoso", "Humor vítreo"])
      expect(names).toContain(n);
    expect(names.filter((n) => n.startsWith("Reto ")).length).toBe(4);
    expect(names.filter((n) => n.startsWith("Oblíquo ")).length).toBe(2);
    expect(new Set(names).size).toBe(names.length);
  });

  it("monta peças válidas e sem textos inventados", () => {
    for (const { mesh, name, detail } of build()) {
      const count = mesh.geometry.getAttribute("position").count;
      expect(count, name).toBeGreaterThan(8);
      expect(Array.from(mesh.geometry.getAttribute("position").array).every(Number.isFinite), name).toBe(true);
      expect(detail.length, name).toBeGreaterThan(30);
      // OpenStax 14.1 não usa "mácula": o modelo também não.
      expect(detail.toLowerCase()).not.toContain("mácula");
    }
  });

  it("deixa o cristalino mais grosso para perto e fecha a pupila na luz forte", () => {
    eyeControl.near = false;
    eyeControl.bright = false;
    const parts = build();
    const lens = parts.find((p) => p.name === "Cristalino")!.mesh;
    const iris = parts.find((p) => p.name === "Íris")!.mesh;
    // O eixo óptico fica em +x depois do giro: a espessura do cristalino é a medida em x.
    const far = size(lens).x;
    const hole = () => {
      const pos = iris.geometry.getAttribute("position");
      let min = Infinity;
      for (let i = 0; i < pos.count; i++) min = Math.min(min, Math.hypot(pos.getY(i), pos.getZ(i)));
      return min;
    };
    const dim = hole();
    eyeControl.near = true;
    eyeControl.bright = true;
    for (let k = 0; k < 240; k++) {
      lens.userData.tick(1 / 60, k / 60);
      iris.userData.tick(1 / 60, k / 60);
    }
    expect(size(lens).x).toBeGreaterThan(far * 1.2);
    expect(hole()).toBeLessThan(dim * 0.5);
    eyeControl.near = false;
    eyeControl.bright = false;
  });

  it("forma a imagem invertida na retina quando o foco está certo", () => {
    eyeControl.near = false;
    const parts = build();
    const vitreous = parts.find((p) => p.name === "Humor vítreo")!.mesh;
    expect(vitreous.userData.tick(1 / 60, 0)).toBe(true);
    const [, , object, image] = vitreous.children[0].children as T.Mesh[];
    // Cada seta junta a haste e a ponta, nessa ordem: a média do fim mostra para onde ela aponta.
    const pointsUp = (mesh: T.Mesh) => {
      const pos = mesh.geometry.getAttribute("position");
      const avg = (from: number, to: number) => {
        let sum = 0;
        for (let i = from; i < to; i++) sum += pos.getY(i);
        return sum / (to - from);
      };
      const cut = Math.floor(pos.count * 0.8);
      return avg(cut, pos.count) > avg(0, cut);
    };
    expect(pointsUp(object)).toBe(true);
    expect(pointsUp(image)).toBe(false);
    // Em foco, a imagem aparece; com o cristalino errado, some.
    expect((image.material as T.MeshBasicMaterial).opacity).toBeGreaterThan(0.9);
    eyeControl.near = true;
    vitreous.userData.tick(1 / 60, 0.02);
    expect((image.material as T.MeshBasicMaterial).opacity).toBeLessThan(0.1);
    eyeControl.near = false;
  });

  it("a borda escura da textura da íris acompanha a pupila quando ela abre e fecha", () => {
    for (const radius of [0.1, 0.27]) {
      const g = irisGeometry(radius);
      const pos = g.getAttribute("position"),
        uv = g.getAttribute("uv");
      let inner = Infinity,
        vAtInner = 0;
      for (let i = 0; i < pos.count; i++) {
        // Depois do giro do olho, o eixo óptico é x: o raio fica no plano y-z.
        const r = Math.hypot(pos.getY(i), pos.getZ(i));
        if (r < inner) {
          inner = r;
          vAtInner = uv.getY(i);
        }
      }
      expect(inner).toBeCloseTo(radius, 3);
      expect(vAtInner).toBe(1);
    }
  });

  it("tem vasos finos na esclera, por fora dela", () => {
    const vessels = build().find((p) => p.name === "Vasos episclerais")!;
    expect(vessels).toBeTruthy();
    const pos = vessels.mesh.geometry.getAttribute("position");
    for (let i = 0; i < pos.count; i += 97) expect(new T.Vector3().fromBufferAttribute(pos, i).length()).toBeGreaterThan(0.99);
  });
});
