import { describe, it, expect } from "vitest";
import { Vector3 } from "three";
import { coronaryPath, flowStage, oxygenShift, territories } from "./coronaryPath";
import { capillaryBed, vascularMesh } from "./coronaryBed";
import { bloodColumn, insideFrames } from "./coronaryScene";

describe.each(territories.map(({name},i)=>[name,i] as const))("Perfusão · %s", (_, id) => {
  const path=coronaryPath(id);
  it("percorre um único eixo contínuo entre a origem arterial e o átrio direito",()=>{
    for(let i=1;i<path.knots.length;i++){
      const knot=path.knots[i];
      expect(knot.t).toBeGreaterThan(path.knots[i-1].t);
      expect(path.at(knot.t).p.distanceTo(knot.p)).toBeLessThan(1e-6);
      expect(knot.r).toBeGreaterThan(0);
    }
    expect(path.at(1).p.distanceTo(new Vector3(-14,-11,28))).toBeLessThan(1e-8);
    expect(path.at(.5).r*2000).toBeCloseTo(6.4);
    expect(flowStage(1)).toBe(6);
    expect(oxygenShift(.4)).toBe(0);
    expect(oxygenShift(.5)).toBeCloseTo(.5);
    expect(oxygenShift(.6)).toBe(1);
  });
  it("liga os dois extremos de cada ramo e mantém as superfícies finitas",()=>{
    const bed=capillaryBed(path);
    expect(bed).toHaveLength(32);
    bed.slice(1).forEach(({at,start,end},i)=>{
      for(const t of [start,end]) {
        expect(bed.slice(0,i+1).some(parent=>parent.at(t).p.distanceTo(at(t).p)<1e-7)).toBe(true);
      }
    });
    const mesh=vascularMesh(bed);
    for(const attr of Object.values(mesh.attributes)) expect(attr.array.every(Number.isFinite)).toBe(true);
    expect(mesh.index!.array.every(i=>i<mesh.attributes.position.count)).toBe(true);
    mesh.dispose();
  });
  it("conserva a ordem das hemácias e a direção de observação",()=>{
    const offset=bloodColumn(path);
    const frames=insideFrames(path);
    let worst=0;
    for(let i=1;i<frames.length;i++) {
      const t=i/(frames.length-1);
      const before=offset(t,-2.65),after=offset(t,2.65);
      expect(before).toBeLessThan(t);
      expect(after<0 || after>t).toBe(true);
      const look=new Vector3(0,0,-1).applyQuaternion(frames[i]);
      const direction=path.at(t+.002).p.sub(path.at(t-.002).p).normalize();
      expect(look.dot(direction)).toBeCloseTo(1,4);
      worst=Math.max(worst,frames[i].angleTo(frames[i-1]));
    }
    expect(worst).toBeLessThan(Math.PI/2);
  });
  it("permite seguir cada capilar sem abrir as junções nem alterar a origem ou o retorno",()=>{
    const bed=capillaryBed(path);
    const centers=new Set<string>();
    bed.forEach((track,i)=>{
      const focus=capillaryBed(path,i)[0];
      for(const t of [0,.22,.265,.5,.78,.93,1]) {
        expect(focus.at(t).p.distanceTo(track.at(t).p)).toBeLessThan(1e-7);
      }
      centers.add(focus.at(.5).p.toArray().join(","));
    });
    expect(centers.size).toBe(32);
  });
});
