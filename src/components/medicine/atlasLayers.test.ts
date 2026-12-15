import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { challenges, cutPosition, layers, matches, peel } from "./atlasLayers";

describe("atlas imersivo",()=>{
  it("remove as coberturas de fora para dentro, mantendo as vísceras no mesmo referencial",()=>{
    expect(peel(0).surface).toBe(1);
    expect(peel(1.5)).toMatchObject({surface:0,muscular:.5,skeletal:1,organs:1,vascular:1});
    expect(peel(2.8).skeletal).toBeCloseTo(.2);
    expect(peel(3)).toMatchObject({surface:0,muscular:0,skeletal:0,organs:1});
    expect(cutPosition(.5)).toBe(0);
    expect(cutPosition(1)).toBeGreaterThan(.335);
    for(let i=0;i<100;i++) expect(cutPosition(i/100)).toBeLessThan(cutPosition((i+1)/100));
  });
  it("encontra estruturas por grafia sem acentos e nome de origem",()=>{
    const part={id:"1",raw:"Humerus.l",title:"Úmero esquerdo",layer:"skeletal" as const};
    expect(matches(part,"umero")).toBe(true);
    expect(matches(part,"humerus")).toBe(true);
  });
  it("cada alvo de identificação existe nos GLBs locais e tem uma identidade única",()=>{
    const bones:string[]=[];
    for (const file of new Set(layers.map(l=>l.file))) {
      const buffer=readFileSync("public/medicine/models/zanatomy-"+file+"-hd-v2.glb");
      const {nodes}=JSON.parse(buffer.toString("utf8",20,20+buffer.readUInt32LE(12)));
      const names=new Set<string>();
      for (const node of nodes) {
        expect(names.has(node.name)).toBe(false);
        names.add(node.name);
        if(node.extras.anatomyType==="bone")bones.push(node.extras.anatomyName);
      }
    }
    for (const challenge of challenges) expect(bones.some(name=>challenge.pattern.test(name))).toBe(true);
  });
});
