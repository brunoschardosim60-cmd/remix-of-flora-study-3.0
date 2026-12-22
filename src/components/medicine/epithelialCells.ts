import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { biologicalMaterial, type Finish } from "./labTissue";

type Add = (mesh: T.Mesh, name: string, detail: string, color: string, step: number) => void;
type Point = [number, number, number];
const list = <R>(n: number, f: (i: number) => R) => Array.from({ length: n }, (_, i) => f(i));
const noise = (i: number) => .5 + .5 * Math.sin(i * 47.83 + 3.01 * Math.cos(i * 3.9));
const ball = (x: number, y: number, z: number, r: number, sy = r, sz = r, sides = 12) =>
  new T.SphereGeometry(1, sides, Math.max(6, sides / 2)).scale(r, sy, sz).translate(x, y, z);
const tube = (points: Point[], r: number, sides = 9) =>
  new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p))), Math.max(12, points.length * 2), r, sides);

// Corte frontal. O fundo da célula é fechado e a borda em relevo acompanha
// todo o contorno. As organelas ficam em planos distintos diante do citosol.
function body(contour: number[][], depth: number) {
  const shape = new T.Shape(contour.map(([x, y]) => new T.Vector2(x, y)));
  const slab = new T.ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelThickness: .046, bevelSize: .038, bevelSegments: 5,
  });
  return slab.translate(0, 0, -depth - .13);
}

export function epithelialCell(kind: "hepatocyte" | "proximalCell", add: Add) {
  const renal = kind === "proximalCell";
  function part(name: string, info: string, color: string, pieces: T.BufferGeometry[], finish: Finish = "cell") {
    // As geometrias de uma mesma parte usam o mesmo material e uma única chamada de desenho.
    const geometry = pieces.length === 1 ? pieces[0] : mergeGeometries(pieces);
    if (pieces.length > 1) for (const piece of pieces) piece.dispose();
    const mesh = new T.Mesh(geometry, biologicalMaterial(color, finish, 1.4));
    add(mesh, name, info, color, 0);
  }
  const contour = renal
    ? [[-.79,-.72],[.79,-.72],[.76,.19],[.69,.68],[.32,.704],[-.26,.69],[-.68,.68],[-.76,.21]]
    : [[-.92,-.32],[-.57,-.79],[.36,-.8],[.79,-.45],[.85,.32],[.5,.77],[-.51,.77],[-.89,.35]];
  const rim = contour.map(([x,y]) => new T.Vector3(x, y, .022));
  const edge = rim.flatMap((p, i) => [p.clone().lerp(rim[(i + rim.length - 1) % rim.length], .12), p, p.clone().lerp(rim[(i+1) % rim.length], .12)]);
  const path = new T.CatmullRomCurve3(edge, true);
  const shell = new T.TubeGeometry(path, 180, .031, 10, true);
  const wall = new T.PlaneGeometry(1,1,180,5);
  const coords = wall.attributes.position;
  path.getSpacedPoints(180).forEach(({x,y},i) => {
    for (let j=0;j<=5;j++) {
      const bulge = 1 + (.018 + .008 * Math.sin(8*x+6*y)) * Math.sin(j/5*Math.PI);
      coords.setXYZ(i+j*181, x*bulge, y*bulge, .02 - .035*j);
    }
  });
  wall.computeVertexNormals();
  part("Citoplasma em corte", "A abertura permite comparar as posições das organelas. A face posterior preserva o volume da célula.",
    renal ? "#744449" : "#723c43", [body(contour, .41)], "viscera");
  part("Membrana plasmática", renal
    ? "A face apical fica voltada para o filtrado. As faces basal e laterais têm proteínas de transporte diferentes."
    : "O hepatócito tem regiões voltadas para o sangue e regiões que, ao lado de outra célula, delimitam a passagem da bile.",
    renal ? "#de9b86" : "#d48a73", [shell, wall]);

  const granules: T.BufferGeometry[] = [];
  // Os polirribossomos livres ocupam o citosol entre as demais organelas.
  for (let i=0;i<185;i++) {
    const x = 1.31 * (noise(i*.974)-.5), y = 1.24 * (noise(26+i*1.319)-.5);
    if (Math.hypot(x,y)<.286 || (!renal && Math.hypot(x,y)>.73)) continue;
    for (let j=0;j<4;j++) {
      const a = j*1.3+i;
      granules.push(ball(x+.018*Math.cos(a), y+.015*Math.sin(a), -.073+.005*j, .007,.006,.006,6));
    }
  }
  part("Ribossomos livres", "Pequenos grupos de ribossomos traduzem RNA mensageiro no citosol. Compare com os ribossomos presos ao retículo.",
    "#d58f80", granules);
  const ny = renal ? .015 : .02;
  const nucleus = new T.SphereGeometry(.265, 54, 32, Math.PI * .79, Math.PI * 1.42).translate(0, ny, .045);
  part("Núcleo", "O envoltório separa o material genético do citosol. A abertura do modelo expõe o nucléolo e a cromatina.", "#9475b7", [nucleus]);
  part("Nucléolo", "Aqui ocorre a produção de RNA ribossômico e parte da montagem das subunidades dos ribossomos.",
    "#c081b3", [ball(-.044, ny+.01, .065, .098,.09,.085,32)]);
  part("Cromatina", "O DNA do núcleo se associa a proteínas. A etapa molecular mostra um pequeno trecho de dupla hélice.",
    "#b6abef", list(3, k => tube(list(38, i => {
      const a = i / 37 * 5.85 + k * 2;
      const r = .153 + .027 * k + .015 * Math.sin(a*7+k);
      return [Math.cos(a)*r, ny+Math.sin(a)*r, .06+.04*Math.cos(a*4+k*2)];
    }), .008, 6)));

  // Cisternas dispostas junto ao envoltório. Os ribossomos seguem a superfície
  // das cisternas, sem ocupar o espaço do núcleo ou do nucléolo.
  const er = (k: number, t: number): Point => {
    const a = (renal ? .1 : .34) + t * (renal ? 1.88 : 2.82);
    const r = .327 + .058*k + .016 * Math.sin(5*a + k*.3);
    return [r*Math.cos(a), ny + r*Math.sin(a), .027 + .026*Math.sin(a*4)];
  };
  part("Retículo endoplasmático rugoso", "Cisternas com ribossomos na face citosólica recebem proteínas destinadas à secreção ou às membranas.",
    "#547fa1", list(3,k => tube(list(28,i => er(k,i/27)),.024,12)));
  part("Ribossomos ligados", "Leem o RNA mensageiro e unem aminoácidos. Os grânulos aqui representados estão associados ao retículo rugoso.",
    "#f1c390", list(3,k => list(22, i => {
      const [x,y,z] = er(k, i/21);
      return ball(x,y,z+.026,.011,.011,.011,8);
    })).flat());

  const mito: T.BufferGeometry[] = [], folds: T.BufferGeometry[] = [];
  function mitochondrion(x: number, y: number, angle: number, length: number, width: number) {
    const place = (g: T.BufferGeometry) => g.rotateZ(angle).translate(x,y,.01);
    const outer = new T.SphereGeometry(1,24,16).scale(width,length,width*.89);
    const surface = outer.attributes.position;
    const bend = (t: number) => width * (renal ? .14 : .44) * (1-t*t);
    for (let i=0;i<surface.count;i++) {
      const t = surface.getY(i)/length;
      surface.setX(i,surface.getX(i)*(1+.07*Math.sin(t*6))+bend(t));
    }
    outer.computeVertexNormals();
    mito.push(place(outer));
    const count = length > .115 ? 5 : 3;
    for (let i=0;i<count;i++) {
      const t = (i/(count-1) - .5) * 1.14;
      const z = width * .89 * Math.sqrt(1-t*t);
      folds.push(place(tube([[-width*.62, t*length, z*.71], [0, t*length+.009, z], [width*.62, t*length, z*.71]], .006, 5).translate(bend(t),0,0)));
    }
  }
  if (renal) {
    // Polo apical acima, lâmina basal abaixo.
    part("Borda em escova", "Microvilosidades voltadas para o lúmen aumentam a área disponível para a reabsorção do filtrado.",
      "#edb58e", list(4, row => list(42, j => {
        const k = row * 42 + j;
        const h = .114 + noise(k)*.056;
        return new T.CapsuleGeometry(.013, h, 3, 7).rotateZ(.13*Math.sin(k*3.8))
          .translate(-.665 + j*.0323 + .006*(row%2), .691+h*.5, .022-row*.075);
      })).flat());
    part("Vesículas de endocitose", "Logo abaixo da borda em escova, pequenas vesículas internalizam material retirado do filtrado.",
      "#8ac8bf", list(32,i=>ball(-.605+i*.039, .548+.073*noise(i),.014,.012+.013*noise(i+42))));
    part("Lisossomos", "Enzimas no interior dessas organelas degradam proteínas recolhidas por endocitose.",
      "#ce8499", list(7,i=>ball(-.59+.22*noise(i),.3+.15*noise(i+3),.003,.041)));
    part("Lâmina basal", "Camada de matriz extracelular que sustenta a base do epitélio tubular.",
      "#8fb4ad", [tube([[-.86,-.8,0],[-.4,-.798,0],[0,-.805,0],[.42,-.799,0],[.86,-.8,0]],.035)]);
    part("Pregas basolaterais", "Dobras da membrana ampliam a área para transporte. Entre elas, as mitocôndrias fornecem energia para esse trabalho.",
      "#d88b77", list(10,i => {
        const x = -.683+i*.152, y = -.38+.06*noise(i);
        return tube([[x-.024,-.72,0],[x-.018,y-.05,0],[x,y,0],[x+.022,y-.04,0],[x+.024,-.72,0]],.012);
      }));
    for(let i=0;i<9;i++) mitochondrion(-.607+i*.152,-.504,.036*Math.sin(i*2),.14+.032*noise(i),.039);
    for(const dir of [-1,1]) for(let i=0;i<2;i++) mitochondrion(dir*(.52+.113*i),-.124+.043*i,dir*.105,.163,.045);
  } else {
    part("Face sinusoidal", "Microvilosidades voltadas para o espaço de Disse favorecem as trocas de substâncias com o plasma dos sinusoides.",
      "#dd977d", list(40,i=>new T.CapsuleGeometry(.01,.059+.051*noise(i),3,7).rotateZ(.23*Math.cos(i*7.3)).translate(-.493+.025*i,.825,-.013)));
    part("Canalículo biliar", "A bile ocupa um canal delimitado pelas membranas de dois hepatócitos vizinhos. A faixa dourada indica o lúmen entre as duas bordas.",
      "#c7bc61",[tube([[.875,-.428,-.013],[.902,-.105,-.013],[.935,.291,-.013]],.044)]);
    part("Membrana do hepatócito vizinho", "A membrana da célula vizinha completa a parede do canalículo. Não há um tubo independente entre os hepatócitos.",
      "#cf7968",[tube([[.855,-.488,.009],[.937,-.412,.009],[.958,-.11,.009],[.996,.294,.009],[.924,.363,.009]],.032)]);
    part("Glicogênio", "Grânulos de reserva de glicose agrupam-se no citosol. A quantidade de glicogênio varia com o estado alimentar.",
      "#e1b266", list(9,i=>list(15,j=>{
        const a=j*2.4, r=.013*Math.sqrt(j);
        return ball(-.639+.124*(i%3)+r*Math.cos(a)+.035*Math.cos(i*4),-.376+.119*Math.floor(i/3)+r*Math.sin(a)+.025*Math.sin(i*2),.02+.018*noise(i+j),.016,.016,.016,8);
      })).flat());
    part("Retículo endoplasmático liso", "A rede de túbulos sem ribossomos participa do metabolismo de lipídios e da transformação de várias substâncias.",
      "#568da4", list(6,k=>tube(list(24,i=>[.28+i*.014+.028*Math.sin(i*.7+k),-.48+k*.056+.036*Math.cos(i*.61+k*3),.034*Math.cos(i*.85+k)]),.013,7)));
    for (const [x,y,a] of [[-.67,.29,.66],[-.59,.1,.43],[-.306,.545,-.72],[.12,.592,1.56],[.425,.502,.73],[.58,.351,.83],[-.28,-.451,-.34],[-.03,-.585,1.36],[.195,-.624,.7],[.69,-.207,.02]])
      mitochondrion(x,y,a,.105,.049);
  }
  part("Mitocôndrias", renal
    ? "As mitocôndrias alongadas junto à base produzem ATP para sustentar o transporte ativo de solutos."
    : "Produzem ATP e participam do metabolismo de nutrientes. As linhas claras representam as cristas internas.",
    "#c96845",mito,"viscera");
  part("Cristas mitocondriais", "Dobras da membrana interna ampliam a superfície onde ocorre a produção de ATP por fosforilação oxidativa.",
    "#edab75",folds);
  const gx = renal ? -.507 : .566, gy = renal ? .112 : .098;
  part("Vesículas de transporte", "Pequenos compartimentos de membrana levam moléculas de uma organela a outra e até a superfície da célula.",
    "#daa4ba", list(16,i=>ball(gx+.25*noise(i),gy+(i%2===0?-1:1)*(.122+.052*noise(27+i)),.029+.04*noise(i*2),.009+.012*noise(i*1.5))));
  part("Complexo de Golgi", "As pilhas de cisternas modificam e encaminham proteínas e lipídios a diferentes destinos celulares.",
    "#d78baf", list(4,k=>tube(list(18,i=>{
      const t=i/17;
      return [gx + k*.049 + .049*Math.sin(t*Math.PI),gy+(t-.5)*.229,.06+.031*Math.sin(t*6+k*.4)];
    }),.018,10)));
}
