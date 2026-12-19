import { trunkPlane } from "./labBed";
import { PlaneGeometry } from "three";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, cleanup, screen, fireEvent } from "@testing-library/react";
import { anamnesisCases } from "@/lib/anamnesisSimulation";
import { CaseRecord } from "./CaseRecord";
import { examOptions } from "./BedsideExam";
import { bodyRegions, specimens, sourceFor, validSpecimen } from "./labData";
import { readFileSync } from "node:fs";
afterEach(cleanup);
describe("consulta e corpo em pé", () => {
  it("enquadra o corpo em pé da cabeça aos pés e distingue os lados", () => {
    expect(specimens.male[0]).toBe("Homem em pé");
    expect(specimens.female[0]).toBe("Mulher em pé");
    expect(new Set(bodyRegions.map(([name]) => name)).size).toBe(13);
    for (const [name, , x, height] of bodyRegions) {
      expect(height).toBeGreaterThan(0);
      if (name.includes("direit")) expect(x).toBeLessThan(0);
      if (name.includes("esquerd")) expect(x).toBeGreaterThan(0);
    }
  });
  it("só mostra as medidas cadastradas para o estado atual", () => {
    const c = anamnesisCases[0],
      vitals = c.baselineVitals!;
    expect(examOptions("Tórax", c, vitals)["Respiração"]).toBe(vitals.respiratoryRate + " irpm");
    expect(examOptions("Braço", c, { ...vitals, oxygenSaturation: 91 })["Oximetria"]).toBe("91%");
    expect(examOptions("Tórax", c)).toEqual({});
    expect(examOptions("Pernas", c, vitals)).toEqual({});
  });
  it("reconhece os dois perfis e as malhas de superfície e órgãos", () => {
    for (const mode of ["male", "female"] as const) {
      expect(validSpecimen(mode)).toBe(true);
      expect(sourceFor(mode)[0]).toContain("BodyParts3D");
    }
    for (const name of ["skin", "organs"]) {
      const data = readFileSync("public/medicine/models/bodyparts3d-" + name + "-v1.glb");
      const json = JSON.parse(data.toString("utf8", 20, 20 + data.readUInt32LE(12)));
      expect(json.meshes).toHaveLength(name === "skin" ? 1 : 16);
    }
  });
  it("mantém relatos e medidas em blocos distintos e não duplica entradas", () => {
    const send = vi.fn();
    render(
      <CaseRecord
        quotes={["relato fictício de teste"]}
        measurements={["medida fictícia de teste"]}
        onSynthesis={send}
      />,
    );
    const quote = screen.getByText("+ relato fictício de teste");
    fireEvent.click(quote);
    expect(quote).toBeDisabled();
    fireEvent.click(screen.getByText("+ medida fictícia de teste"));
    const fields = screen.getAllByRole("textbox");
    expect(fields[0]).toHaveValue("relato fictício de teste");
    expect(fields[1]).toHaveValue("medida fictícia de teste");
    expect(screen.getByText("Revisar meu registro")).toBeDisabled();
    for (const field of fields.slice(2))
      fireEvent.change(field, { target: { value: "Exemplo de registro de teste." } });
    fireEvent.click(screen.getByText("Revisar meu registro"));
    fireEvent.click(screen.getByText("Acrescentar à síntese"));
    expect(send).toHaveBeenCalledTimes(1);
  });
});

it("mantém as camadas do tronco independentes e com conectividade", () => {
  const skin = new PlaneGeometry(0.9, 1.4, 20, 30).translate(0, 1.3, 0.7);
  const inner = trunkPlane(skin, 0.08);
  expect(inner.index?.count).toBe(skin.index?.count);
  expect(inner.attributes.position.getZ(0)).toBeCloseTo(0.62);
  inner.attributes.position.setZ(0, 1);
  expect(skin.attributes.position.getZ(0)).toBeCloseTo(0.7);
});

it("inclui 24 costelas, 20 cartilagens, esterno e coluna torácica no modelo em pé", () => {
  const data = readFileSync("public/medicine/models/zanatomy-thorax-v1.glb");
  const glb = JSON.parse(data.toString("utf8", 20, 20 + data.readUInt32LE(12)));
  const names: string[] = glb.nodes.map((n: { extras: { anatomyName: string } }) => n.extras.anatomyName);
  expect(new Set(names).size).toBe(59);
  expect(names.filter((n) => /^Costal cartilage/.test(n))).toHaveLength(20);
  expect(names.filter((n) => / rib\.[rl]$/.test(n) && !n.includes("cartilage"))).toHaveLength(24);
  expect(names.filter((n) => /^Vertebra T/.test(n))).toHaveLength(12);
  expect(names).toEqual(
    expect.arrayContaining(["Body of sternum", "Manubrium of sternum", "Xiphoid process"]),
  );
});
