import * as T from "three";
import { type CoronaryPath, type Sample, oxygenShift } from "./coronaryPath";

const smooth = T.MathUtils.smoothstep;
type Track = { start: number; end: number; at: (t: number) => Sample };
export const capillaryCount = 32;
export function capillaryBed(path: CoronaryPath, selected=0) {
  const tracks: Track[] = [{ at: path.at, start: 0, end: 1 }];
  // Cada filha sai de um ponto da mãe e desemboca na árvore venosa.
  // A derivada da separação se anula nas junções, inclusive no sentido inverso.
  const forks = [
    [.27, .15, -.18], [.312, -.084, -.043], [.35, .041, -.025],
    [.368, -.023, -.006], [.381, .008, -.022],
  ];
  for (const [start,y,z] of forks) {
    const parents = [...tracks];
    for (const parent of parents) {
      const shift = path.lateral.clone().multiplyScalar(y).addScaledVector(path.normal,z);
      const child = {start, end:1-start, at(t:number) {
        const {p,r} = parent.at(t);
        const u = smooth(Math.min(t,1-t),start, Math.min(.412,start+.055));
        p.addScaledVector(shift,u).addScaledVector(path.normal, .0017*u*Math.sin(55*t+start*90));
        return {p,r:r*(1-.085*u),t};
      } };
      // Um bit por bifurcação. O trajeto escolhido sempre ocupa a posição
      // zero, para poder ser seguido desde a coronária até o átrio.
      if (parent===parents[0] && (selected & parents.length)) {
        tracks[0]={ start:0, end:1, at:child.at };
        tracks.push({ start, end:1-start, at:parent.at });
      } else tracks.push(child);
    }
  }
  return tracks;
}

// Transporta os anéis ao longo do eixo sem inverter a seção nas inflexões.
export function vascularMesh(tracks: Track[]) {
  const pos: number[] = [], normal: number[] = [], info: number[] = [], indices: number[] = [], phase: number[] = [];
  const tangent = new T.Vector3(), n = new T.Vector3(), b = new T.Vector3(), radial = new T.Vector3();
  function tube(rows: Sample[], sides: number, main: boolean) {
    let length = 0;
    for (let i=0; i<rows.length; i++) {
      const { p,r,t } = rows[i];
      tangent.subVectors(rows[Math.min(i+1,rows.length-1)].p, rows[Math.max(i-1,0)].p).normalize();
      if (!i) n.set(Math.abs(tangent.x) < .85 ? 1 : 0,Math.abs(tangent.x) < .85 ? 0 : 1,0);
      b.crossVectors(tangent,n).normalize();
      n.crossVectors(b,tangent).normalize();
      if (i) length += p.distanceTo(rows[i-1].p)/r;
      const first = pos.length/3;
      for (let j=0;j<=sides;j++) {
        const a=j*2*Math.PI/sides;
        radial.copy(n).multiplyScalar(Math.cos(a)).addScaledVector(b,Math.sin(a));
        pos.push(p.x+r*radial.x,p.y+r*radial.y,p.z+r*radial.z);
        normal.push(radial.x,radial.y,radial.z);
        info.push(j/sides,length,oxygenShift(t),main ? 1 : 0);
        phase.push(t);
        const k=first+j, last=k-sides-1;
        if (i && j<sides) indices.push(last,last+1,k,k,last+1,k+1);
      }
    }
  }
  tracks.forEach(({at,start,end},i) => {
    const segments = i ? 72 : 560;
    tube(Array.from({length:segments+1},(_,j)=>at(T.MathUtils.lerp(start,end,j/segments))),i ? 9 : 24,!i);
  });
  // Comunicações transversais entre pares de capilares, com ambas as extremidades conectadas.
  for (let i=0;i<tracks.length/2;i++) {
    const t=.43+(i%5)*.024;
    const a=tracks[i].at(t), b=tracks[i+tracks.length/2].at(t+.03);
    tube(Array.from({length:9},(_,j)=>({p:a.p.clone().lerp(b.p,j/8), r:.0027,t:t+.03*j/8})),8,false);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(pos,3));
  g.setAttribute("normal",new T.Float32BufferAttribute(normal,3));
  g.setAttribute("flow",new T.Float32BufferAttribute(info,4));
  g.setAttribute("station",new T.Float32BufferAttribute(phase,1));
  g.setIndex(indices);
  return g;
}

// Parede translúcida por fora. A face interna mostra o relevo endotelial.
export function endothelium() {
  const material = new T.ShaderMaterial({
    transparent:true, depthWrite:false, side:T.DoubleSide,
    uniforms: { clock: {value:0}, travel:{value:0}, inside: {value:0}, overview: {value:0} },
    vertexShader:`
      attribute vec4 flow;
      attribute float station;
      varying float passage;
      varying vec4 vFlow;
      varying vec3 vN, vEye;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        vEye=-p.xyz; vN=normalMatrix*normal; vFlow=flow;
        passage=station;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec4 vFlow;
      varying vec3 vN, vEye;
      varying float passage;
      uniform float clock, travel, inside, overview;
      void main(){
        if (inside>.997 && (vFlow.w<.5 || gl_FrontFacing || abs(passage-travel)>.115)) discard;
        vec3 n=normalize(vN), eye=normalize(vEye);
        float facing=dot(n,eye);
        float edge=pow(1.-abs(facing),1.8);
        float u=vFlow.x*6.2831853, s=vFlow.y;
        vec2 uv=vec2(u*1.27324+.07*sin(s*2.+sin(3.*u)), s*.31+.06*cos(u*5.));
        uv.y+=.48*floor(uv.x);
        vec2 q=abs(fract(uv)-.5);
        float relief=1.-smoothstep(.41,.5,max(q.x,q.y)+.022*cos(s*9.));
        float grain=sin(91.*u+3.*sin(s*4.))*sin(57.*s+sin(66.*u));
        float shine=pow(max(0.,dot(n,normalize(vec3(.5,.71,.3)))),12.);
        float ripple=.5+.5*cos(u*6.+sin(s*.42)+s*.8-clock*.75);
        float film=.09*ripple+.06*relief+.06*sin(s*12.+u*14.)+.027*grain;
        vec3 outside=mix(vec3(.91,.102,.053),vec3(.048,.35,.95),vFlow.z);
        vec3 lumen=mix(vec3(.39,.042,.028),vec3(.21,.028,.052),vFlow.z);
        float interior=inside*(1.-smoothstep(-.16,.0,facing));
        vec3 c=mix(outside,lumen,interior)*(.54+.29*n.y+film+.37*relief*interior);
        c+=outside*edge*.42+vec3(.64,.51,.39)*shine*(.4+film)+vec3(.15,.052,.018)*ripple*interior;
        float a=mix(.13+.66*edge+shine*.24,1.,interior);
        a=mix(a,.75,overview)*mix(.47,1.,vFlow.w);
        a*=1.-smoothstep(.963,.974,passage);
        float range=length(vEye);
        float adjacent=abs(passage-travel);
        float mainWall=vFlow.w*step(.001,interior);
        a*=1.-smoothstep(.015,.10,adjacent)*inside;
        a*=mix(1.,mainWall,smoothstep(.38,.98,inside));
        a*=mix(1.-smoothstep(8.5,13.,range),1.,inside);
        a*=smoothstep(mix(2.8,.05,inside),mix(5.,.33,inside),range);
        c*=1.-.96*smoothstep(3.,17.,range)*inside;
        if (a<.003) discard;
        gl_FragColor=vec4(c,a);
        #include <colorspace_fragment>
      }`,
  });
  material.forceSinglePass = true;
  return material;
}

export function heartFibres(path: CoronaryPath) {
  const group = new T.Group();
  const material = new T.MeshStandardMaterial({ color:"#6b292d",roughness:.54,transparent:true,depthWrite:false });
  material.onBeforeCompile = shader => {
    shader.vertexShader = "varying vec2 sarcomere;\n"+shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nsarcomere=uv;");
    shader.fragmentShader = "varying vec2 sarcomere;\n"+shader.fragmentShader.replace("#include <color_fragment>", `#include <color_fragment>
      float along=sarcomere.y*1290.+.7*sin(sarcomere.x*12.566);
      float strand=sin(288.496*sarcomere.x+cos(sarcomere.y*18.));
      diffuseColor.rgb*=.91+.12*strand+.13*cos(along)+.045*cos(along*2.);
      diffuseColor.a*=smoothstep(0.,.24,min(sarcomere.y,1.-sarcomere.y));
      diffuseColor.rgb*=1.-.39*pow(.5+.5*cos(along/39.),38.);
    `);
  };
  const tube = new T.CylinderGeometry(.0083,.0083,.42,24,60, true);
  const attr=tube.attributes.position;
  for(let i=0;i<attr.count;i++) {
    const y=attr.getY(i),r=.97+.04*Math.sin(254*y)+.034*Math.sin(504*y);
    attr.setXYZ(i,attr.getX(i)*r+.0012*Math.sin(75*y),y,attr.getZ(i)*r+.001*Math.cos(95*y));
  }
  tube.computeVertexNormals();
  const nucleus = new T.SphereGeometry(1,14,10);
  const violet = new T.MeshStandardMaterial({color:"#482440",roughness:.42,transparent:true,depthWrite:false});
  for (let i=-5;i<=5;i++) {
    const muscle = new T.Mesh(tube,material);
    muscle.position.copy(path.local(.033*Math.sin(i*21),.022*i+.007,-.015-.002*Math.cos(i)));
    muscle.renderOrder=-4;
    muscle.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),path.axis);
    group.add(muscle);
    for (const x of [-.054,.035]) {
      const core = new T.Mesh(nucleus,violet);
      core.quaternion.copy(muscle.quaternion);
      core.scale.set(.003,.008,.003);
      core.renderOrder=-3;
      core.position.copy(path.local(x+.017*Math.sin(i*7),.022*i+.009,-.009-.002*Math.cos(i)));
      group.add(core);
    }
  }
  return group;
}
