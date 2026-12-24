import { CatmullRomCurve3, MathUtils, Vector3 } from "three";

// Milímetros no referencial do Z-Anatomy HD v2, com a origem 1,30 m acima dos pés.
// Centros e raios aproximados a partir de cortes das malhas de zanatomy-heart-vessels-v1.
// As ligações intramiocárdicas são esquemáticas, não uma segmentação de angiografia.
type Section = [number, number, number, number];
const left: Section[] = [[22,30.8,21.3,1.8],[27,29.6,22,1.9],[34,24.8,24.2,1.7],[37.5,24,24.6,1.5]];
const sinus: Section[] = [[46,-16,-13.5,2.4],[44,-20.4,-14.5,2.5],[40,-25.6,-15.3,2.5],
  [32,-31.9,-13.3,2.4],[24,-35.7,-8.6,2.4],[16,-36.9,-1.9,2.5],[8,-34.3,8.2,2.2],[4,-30.7,12.2,2.3],
  [0,-25.3,13.5,1.8],[-4,-22.4,15.2,1.9],[-9,-18,21,3.5],[-14,-11,28,6]];
export const territories = [
  { name: "Interventricular anterior", artery: "Ramo interventricular anterior", vein: "Veia cardíaca magna",
    region: "Parede anterior", inward: [-.28,.24,-1],
    supply: [...left, [43.4,20,28.7,1.4],[49.9,16,36.4,1.3],[53.4,12,45.2,1.3],[54.7,4,54.7,1.2],
      [55.3,-8,64,1],[54.4,-16,68.3,.9],[53.5,-24,71.7,.9],[56.3,-32,73.6,.85],[56.5,-40,72.2,.8],
      [54.5,-44,71.4,.7],[53.7,-48,69.8,.62]],
    drain: [[55.6,-48,68,.7],[56.4,-44,69.6,.75],[58.4,-40,70.4,.8],[58.3,-32,71.9,.9],[54.6,-24,69.8,.9],
      [56.2,-16,66.6,.94],[57.3,-8,62.4,1],[56.7,0,56.3,1.2],[55.1,8,47,1.3],[53.8,12,40,1.3],
      [48.9,16.9,28,1.3],[48.5,17.3,16,1.4],[48.1,12.9,4,1.7],[47.3,4,-5.3,2],[47.9,-8,-11.2,2.2]], sinus },
  { name: "Circunflexa", artery: "Ramo circunflexo", vein: "Veia inferior do ventrículo esquerdo",
    region: "Parede lateral", inward: [-1,.34,.25],
    supply: [...left,[42.2,19,20.5,1.4],[49.2,14,10.8,1.1],[50.9,9,1.1,1.1],[49.5,4,-4.1,1.1],
      [49.5,-1,-7.2,1],[50.9,-11,-10.3,.9],[53.5,-16,-10,.8],[60.4,-21,-6.3,.65],
      [66.2,-26,-1.3,.65],[73.9,-31,8.8,.6],[79.1,-36,19.8,.5],[79.4,-41,25.2,.48]],
    drain: [[78.3,-43,23.2,.43],[79.5,-38,22.5,.45],[78.6,-33,17.6,.5],[73.2,-31.1,8,.5],[69.5,-30.6,3,.55],
      [65.5,-27.1,-2,.6],[59.7,-22.4,-7,.6],[52.9,-19.5,-11,.63],[48.2,-20,-13,.65]], sinus: sinus.slice(1) },
  { name: "Coronária direita", artery: "Artéria coronária direita", vein: "Veia cardíaca média",
    region: "Face inferior", inward: [.3,1,.13],
    supply: [[4.9,31.7,41,1.7],[7.4,30.4,51,1.6],[8.3,25,57.4,1.5],[4.9,15,63.1,1.5],[1.7,10,65.3,1.6],
      [-4.7,0,64.9,1.6],[-10.3,-10,64.8,1.6],[-12.8,-15,65,1.5],[-19.6,-25,57.2,1.3],[-21.2,-30,52.8,1.3],
      [-19.9,-38.3,41,1.2],[-16,-42,37,1],[-8,-46.7,34.2,1],[-2,-49,28.6,.9],[2.1,-47,23.5,.9],[4,-44,20.5,.82]],
    drain: [[6.8,-47.1,20,1.35],[5,-43.6,18,1.3],[4,-39.4,16,1.55],[3.8,-35.2,14,1.5]], sinus: sinus.slice(7) },
] satisfies { name: string; artery: string; vein: string; region: string; inward: number[];
  supply: Section[]; drain: Section[]; sinus: Section[] }[];

export const coronaryHref = "/medicina/anatomia/3d?orgao=heart&escala=orgao&fluxo=coronario";
export const coronaryDuration = 48;
export const chapters = [
  ["Coronária", .13], ["Arteríola", .345], ["Capilares", .5], ["Vênula", .65],
  ["Veia", .835], ["Seio", .923], ["Átrio", 1],
] as const;
export const flowStage = (t: number) => [ .29, .4, .6, .71, .89, .97 ].filter(x => t >= x).length;
export const oxygenShift = (t: number) => MathUtils.smoothstep(t, .415, .585);
export function describeCoronary(id: number, t: number) {
  const { artery, vein, region } = territories[id];
  if (t < .071 && id !== 2) return ["Coronária esquerda", "Siga a hemácia em destaque: é um glóbulo vermelho do sangue. A coronária nasce na aorta, logo na saída do coração."];
  if (t >= .22 && t < .29) return ["Ramo dentro do músculo", region + ". O ramo sai da superfície do coração, entra no músculo e se divide."];
  if (t >= .71 && t < .78) return ["Pequena veia", "O sangue de várias vênulas se junta e segue para uma veia maior."];
  return [
    [artery, "O sangue cheio de oxigênio corre pela superfície do coração até os ramos que alimentam o músculo dele, o miocárdio."],
    ["Arteríola", "É uma artéria bem fina. O músculo da parede aperta ou relaxa e controla quanto sangue vai para os capilares, os vasos mais finos."],
    ["Capilar do músculo do coração", "O vaso é tão fino que a hemácia passa espremida. O oxigênio sai do sangue, atravessa a parede e chega às células do coração."],
    ["Vênula", "É uma veia bem fina, que recebe o sangue dos capilares. A hemácia agora leva menos oxigênio."],
    [vein, "O sangue volta pelas veias do coração. O azul do desenho só marca que é uma veia: o sangue continua vermelho."],
    ["Seio coronário", "Fica na parte de trás do coração, encostado nele. É uma veia larga, que junta o sangue de várias veias do coração."],
    ["Átrio direito", "O seio coronário termina no átrio direito. Aqui acaba a volta da hemácia pelo músculo do coração."],
  ][flowStage(t)];
}

export type Sample = { p: Vector3; r: number; t: number };
const xyz = (a: Section) => new Vector3(a[0],a[1],a[2]);
export function coronaryPath(id: number) {
  const { supply, drain, sinus, inward } = territories[id];
  const knots: Sample[] = [];
  const add = (p: Vector3, r: number, t: number) => knots.push({p,r,t});
  function measured(rows: Section[], start: number, end: number, skipFirst = false) {
    const pts = rows.map(xyz);
    let length = 0;
    const distances = pts.map((p,i) => length += i ? p.distanceTo(pts[i-1]) : 0);
    pts.forEach((p,i) => {
      if (i || !skipFirst) add(p, rows[i][3], MathUtils.lerp(start,end,distances[i]/length));
    });
  }
  if (id === 2) measured(supply,0,.22);
  else {
    measured(supply.slice(0,4),0,.07);
    measured(supply.slice(3),.07,.22,true);
  }
  const last = supply[supply.length-1];
  const a = xyz(last), v = xyz(drain[0]);
  const mid = a.clone().lerp(v,.5).addScaledVector(new Vector3(...inward).normalize(), 4.5);
  const axis = v.clone().sub(a).normalize();
  const lateral = axis.clone().cross(new Vector3(...inward)).normalize();
  const normal = axis.clone().cross(lateral).normalize();
  // Leito em três dimensões. Os capilares acompanham as fibras musculares.
  const local = (x:number, y:number, z:number) => mid.clone().addScaledVector(axis,x)
    .addScaledVector(lateral,y).addScaledVector(normal,z);
  function taper(from: Vector3, radius: number, sign: number) {
    const end = local(sign*.064,0,0);
    for (let j=1; j<=16; j++) {
      const u = sign < 0 ? j/16 : 1-j/16;
      const distance = (Math.pow(100,1-u)-1)/99;
      const p = end.clone().lerp(from,distance)
        .addScaledVector(axis,sign*.055*Math.sin(Math.PI*u))
        .addScaledVector(lateral,.12*Math.sin(3*Math.PI*u)*(1-u)**2);
      add(p, .0038 * (radius/.0038)**(1-u), sign < 0 ? .22+.18*u : .78-.18*u);
    }
  }
  taper(a, last[3], -1);
  for (let i=1;i<=16;i++) {
    const u=i/16;
    add(local((u-.5)*.128, .0025*Math.sin(2*Math.PI*u), .001*Math.sin(4*Math.PI*u)),
      .0038-.0006*Math.sin(Math.PI*u)**2,.4+.2*u);
  }
  taper(v, drain[0][3], 1);
  measured([...drain,sinus[0]],.78,.89,true);
  measured(sinus.slice(0,-2),.89,.97,true);
  measured(sinus.slice(-3),.97,1,true);
  const curve = new CatmullRomCurve3(knots.map(k => k.p));
  function at(value: number): Sample {
    const t = MathUtils.clamp(value,0,1);
    let lo=0, hi=knots.length-1;
    while (hi-lo>1) {
      const m = (lo+hi)>>1;
      if (knots[m].t <= t) lo=m;
      else hi=m;
    }
    const u = (t-knots[lo].t)/(knots[hi].t-knots[lo].t);
    return {t, p:curve.getPoint((lo+u)/(knots.length-1)),r:MathUtils.lerp(knots[lo].r,knots[hi].r,u)};
  }
  return { at, local, mid, axis, lateral, normal, knots };
}
export type CoronaryPath = ReturnType<typeof coronaryPath>;
