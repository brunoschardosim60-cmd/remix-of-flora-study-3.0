import * as T from "three";
import { middle } from "../../src/components/medicine/bodyPassage";

type P2 = [number, number];
type Find = (raw: RegExp, file?: string) => T.Mesh;
/** Por onde a câmera passa em cada imagem, em metros na própria imagem (de lado, o primeiro número é -z). */
export function caminhos(find: Find): Record<string, Record<string, P2[]>> {
  const eixo = (raw: RegExp, axis: "x" | "y", sense: 1 | -1, count = 12, file?: string, lado = false): P2[] => middle(find(raw, file), axis, sense, count).map((p) => [lado ? -p.z : p.x, p.y]);
  const dentro = (raw: RegExp, spots: P2[], file?: string): P2[] => {
    const { min, max } = new T.Box3().setFromObject(find(raw, file));
    return spots.map(([x, y]) => [min.x + (max.x - min.x) * x, min.y + (max.y - min.y) * y]);
  };
  const lado = (...spots: P2[]): P2[] => spots.map(([z, y]) => [-z, y]);
  const estomago = (...spots: P2[]) => dentro(/^stomach$/i, spots, "organs");
  const duodeno = (...spots: P2[]) => dentro(/^duodenum$/i, spots, "organs");
  const delgado = (...spots: P2[]) => dentro(/^jejunum$/i, spots, "organs");
  const alcas = (from: number, to: number, rows: number, start: 0 | 1) => {
    const line: P2[] = [];
    for (let k = 0; k < rows; k++) {
      const y = from + ((to - from) * k) / Math.max(1, rows - 1),
        [a, b] = (k + start) % 2 ? [0.18, 0.82] : [0.82, 0.18];
      line.push([a, y], [0.5, y - 0.02], [b, y - 0.04]);
    }
    return delgado(...line);
  };
  const boca = {
    labios: lado([0.103, 1.529], [0.094, 1.53], [0.084, 1.532]),
    "cavidade-oral": lado([0.084, 1.532], [0.066, 1.542], [0.048, 1.545], [0.034, 1.543]),
    istmo: lado([0.034, 1.543], [0.026, 1.539], [0.019, 1.533]),
  };
  const garganta = lado([0.015, 1.548], [0.014, 1.53], [0.016, 1.512]);
  const vias = (main: RegExp, sense: 1 | -1, ...rest: P2[][]) => [eixo(main, "x", sense, 6, "organs"), ...rest];
  const fim = (line: P2[], dx: number, dy: number) => {
    const [x, y] = line[line.length - 1];
    return {
      bronquiolo: [[x, y], [x + dx * 0.3, y + dy * 0.25]] as P2[],
      terminal: [[x + dx * 0.3, y + dy * 0.25], [x + dx * 0.5, y + dy * 0.5]] as P2[],
      respiratorio: [[x + dx * 0.5, y + dy * 0.5], [x + dx * 0.72, y + dy * 0.7]] as P2[],
      ducto: [[x + dx * 0.72, y + dy * 0.7], [x + dx * 0.88, y + dy * 0.88]] as P2[],
      saco: [[x + dx * 0.88, y + dy * 0.88], [x + dx, y + dy]] as P2[],
    };
  };
  const pulmao = (main: RegExp, sense: 1 | -1, lobo: P2[], segmentar: P2[], dx: number, dy: number, intermedio?: P2[]) => {
    const [principal] = vias(main, sense);
    return { principal, ...(intermedio ? { intermedio } : {}), lobo, segmentar, ...fim(segmentar, dx, dy) };
  };
  const inter = eixo(/^intermediate bronchus/i, "y", -1, 5);
  const ureter = eixo(/^VH_F_left_ureter$/i, "y", -1, 26, "hra-renal");
  // Pontos lidos na própria imagem do rim esquerdo: o néfron desenhado é bem maior do que o de verdade.
  const rim = (...spots: P2[]): P2[] => spots.map(([x, y]) => [x * 0.000398, 1.175 - y * 0.000398]);
  return {
    cabeca: {
      vestibulo: lado([0.112, 1.545], [0.106, 1.553], [0.099, 1.561]),
      "cavidade-nasal": lado([0.099, 1.561], [0.084, 1.568], [0.064, 1.57], [0.046, 1.569]),
      coanas: lado([0.046, 1.569], [0.038, 1.569]),
      nasofaringe: lado([0.038, 1.569], [0.026, 1.567], [0.018, 1.559], [0.015, 1.548]),
      orofaringe: garganta,
      laringofaringe: lado([0.016, 1.512], [0.02, 1.506], [0.021, 1.499]),
      laringe: lado([0.021, 1.499], [0.021, 1.486], [0.015, 1.472], [0.011, 1.461]),
      ...boca,
      "boca/orofaringe": lado([0.019, 1.533], [0.015, 1.524], [0.016, 1.512]),
      "comida/laringofaringe": lado([0.016, 1.512], [0.008, 1.497], [0.002, 1.482]),
      "esfincter-superior": lado([0.002, 1.482], [0.001, 1.472], [-0.001, 1.46]),
    },
    peito: {
      traqueia: eixo(/^trachea$/i, "y", -1, 10, "organs"),
      ...Object.fromEntries(
        Object.entries({
          "inferior-direito": pulmao(/^right main bronchus$/i, -1, eixo(/^right inferior lobar bronchus$/i, "y", -1, 5), eixo(/^posterior basal segmental bronchus of right/i, "y", -1, 6), -0.012, -0.01, inter),
          "medio-direito": pulmao(/^right main bronchus$/i, -1, eixo(/^middle lobar bronchus/i, "y", -1, 4), eixo(/^medial segmental bronchus of right/i, "y", -1, 5), -0.01, -0.012, inter),
          "superior-direito": pulmao(/^right main bronchus$/i, -1, eixo(/^right superior lobar bronchus$/i, "x", -1, 4), eixo(/^apical segmental bronchus of right/i, "y", 1, 6), -0.012, 0.008),
          "inferior-esquerdo": pulmao(/^left main bronchus$/i, 1, eixo(/^left inferior lobar bronchus$/i, "y", -1, 5), eixo(/^posterior basal segmental bronchus of left/i, "y", -1, 6), 0.014, -0.01),
          "superior-esquerdo": pulmao(/^left main bronchus$/i, 1, eixo(/^left superior lobar bronchus$/i, "x", 1, 5), eixo(/^apicoposterior segmental bronchus/i, "y", 1, 6), 0.01, 0.01),
        }).flatMap(([ramo, parts]) => Object.entries(parts).map(([k, line]) => [ramo + "/" + k, line])),
      ),
    },
    digestao: {
      esofago: eixo(/^oesophagus$/i, "y", -1, 18, "organs"),
      cardia: estomago([0.36, 0.8], [0.46, 0.76]),
      corpo: estomago([0.46, 0.76], [0.68, 0.72], [0.8, 0.5], [0.7, 0.28]),
      antro: estomago([0.7, 0.28], [0.5, 0.14], [0.3, 0.14]),
      "canal-pilorico": estomago([0.3, 0.14], [0.17, 0.2], [0.07, 0.28]),
      bulbo: duodeno([0.36, 0.93], [0.2, 0.88]),
      duodeno: duodeno([0.2, 0.88], [0.1, 0.72], [0.1, 0.36], [0.3, 0.1], [0.64, 0.12], [0.92, 0.36]),
      jejuno: alcas(0.92, 0.56, 3, 0),
      ileo: alcas(0.44, 0.24, 2, 1),
      "ileo-distal": [...delgado([0.18, 0.12], [0.1, 0.2]), [-0.066, 0.985]],
      "valva-ileocecal": [[-0.066, 0.985], [-0.075, 0.993]],
      ceco: [[-0.075, 0.993], [-0.088, 0.975], [-0.093, 0.995]],
      ascendente: eixo(/^ascending colon$/i, "y", 1, 10, "organs").slice(4, 9),
      transverso: eixo(/^transverse colon$/i, "x", 1, 12, "organs").slice(1, 11),
      descendente: eixo(/^descending colon$/i, "y", -1, 14, "organs").slice(1),
      sigmoide: eixo(/^sigmoid colon$/i, "y", -1, 10, "organs").slice(0, 5),
      reto: eixo(/^sigmoid colon$/i, "y", -1, 10, "organs").slice(4),
      "canal-anal": [[0, 0.814], [0, 0.8]],
    },
    figado: {
      vilosidade: [[-0.022, 1.02], [-0.026, 1.032]],
      porta: [...eixo(/^superior mesenteric vein$/i, "y", 1, 8).slice(3), ...eixo(/^hepatic portal vein$/i, "y", 1, 5)],
      sinusoide: [[-0.012, 1.2], [-0.03, 1.21], [-0.042, 1.222]],
      "veia-hepatica": [[-0.042, 1.222], [-0.028, 1.238], [-0.014, 1.245]],
      vci: [[-0.013, 1.246], [-0.013, 1.258]],
    },
    coracao: {
      vcs: eixo(/^superior vena cava$/i, "y", -1, 6),
      "atrio-direito": [[-0.02, 1.33], [-0.022, 1.305], [-0.012, 1.285]],
      tricuspide: [[-0.012, 1.285], [0.004, 1.276]],
      "ventriculo-direito": [[0.004, 1.276], [0.024, 1.262], [0.036, 1.272]],
      infundibulo: [[0.036, 1.272], [0.036, 1.3]],
      "valva-pulmonar": [[0.036, 1.3], [0.032, 1.32]],
      "tronco-pulmonar": [[0.032, 1.32], [0.028, 1.342]],
      bifurcacao: [[0.028, 1.342], [0.016, 1.345]],
      "arteria-pulmonar": eixo(/^right pulmonary artery$/i, "x", -1, 6),
      "ramo-pulmonar": [[-0.045, 1.33], [-0.06, 1.322]],
      arteriola: [[-0.06, 1.322], [-0.074, 1.316]],
      capilar: [[-0.074, 1.316], [-0.086, 1.306], [-0.076, 1.295]],
      venula: [[-0.076, 1.295], [-0.05, 1.291]],
      "veia-pulmonar": eixo(/^right inferior pulmonary vein$/i, "x", 1, 4),
      "atrio-esquerdo": [[0, 1.297], [0.022, 1.303], [0.036, 1.294]],
      mitral: [[0.036, 1.294], [0.046, 1.283]],
      "ventriculo-esquerdo": [[0.046, 1.283], [0.064, 1.262], [0.05, 1.285]],
      "valva-aortica": [[0.05, 1.285], [0.02, 1.312]],
      "aorta-ascendente": eixo(/^ascending aorta$/i, "y", 1, 6),
      arco: [[0.004, 1.364], [0.008, 1.384], [0.018, 1.39], [0.026, 1.378]],
      "aorta-descendente": eixo(/^thoracic aorta$/i, "y", -1, 10),
    },
    rim: {
      "aorta-abdominal": eixo(/^abdominal aorta$/i, "y", -1, 12).filter(([, y]) => y < 1.172 && y > 1.115),
      "arteria-renal": rim([24, 148], [82, 151], [150, 172], [186, 214], [228, 224], [262, 200], [276, 188]),
      "arteriola-aferente": rim([276, 188], [281, 191]),
      glomerulo: rim([281, 191], [285, 195], [281, 198]),
      capsula: rim([281, 191], [285, 195], [281, 198]),
      proximal: rim([281, 198], [288, 204], [277, 208], [286, 214], [276, 218]),
      "alca-descendente": rim([276, 218], [255, 214], [232, 203]),
      "alca-ascendente": rim([232, 203], [230, 198], [252, 203], [272, 206]),
      distal: rim([272, 206], [276, 199], [270, 195], [272, 189]),
      coletor: rim([272, 189], [250, 192], [223, 186]),
      "calice-menor": rim([223, 186], [216, 184]),
      "colo-do-calice": rim([216, 184], [209, 184]),
      "calice-maior": rim([209, 184], [202, 192], [197, 204]),
      pelve: rim([197, 204], [189, 222], [181, 242]),
      juncao: rim([181, 242], [174, 262], [160, 276]),
    },
    rins: { abdominal: ureter.slice(2, 18), pelvico: ureter.slice(17) },
    "pelve-homem": {
      intramural: lado([-0.041, 0.856], [-0.034, 0.851]),
      bexiga: lado([-0.034, 0.851], [-0.016, 0.858], [-0.011, 0.839]),
      "colo-vesical": lado([-0.011, 0.839], [-0.011, 0.83]),
      prostatica: lado([-0.011, 0.83], [-0.01, 0.811]),
      membranosa: lado([-0.01, 0.811], [-0.003, 0.8085]),
      bulbar: lado([-0.003, 0.8085], [0.014, 0.8095]),
      esponjosa: lado([0.014, 0.8095], [0.034, 0.8115], [0.054, 0.81], [0.069, 0.8], [0.0785, 0.781], [0.0855, 0.755]),
      meato: lado([0.0855, 0.755], [0.088, 0.744]),
    },
    "pelve-mulher": {
      intramural: lado([-0.041, 0.856], [-0.034, 0.851]),
      bexiga: lado([-0.034, 0.851], [-0.014, 0.858], [0.001, 0.839]),
      "colo-vesical": lado([0.001, 0.839], [0.0065, 0.831]),
      uretra: lado([0.0065, 0.831], [0.031, 0.806]),
      meato: lado([0.031, 0.806], [0.036, 0.801]),
    },
    bile: {
      "hepatico-direito": [[-0.047, 1.192], [-0.03, 1.183]],
      "hepatico-comum": [[-0.03, 1.183], [-0.02, 1.173], [-0.017, 1.161]],
      cistico: [[-0.017, 1.161], [-0.0145, 1.152]],
      coledoco: [[-0.0145, 1.152], [-0.0135, 1.138], [-0.0255, 1.12], [-0.05, 1.099]],
      ampola: [[-0.05, 1.099], [-0.057, 1.091]],
      duodeno: [[-0.057, 1.091], [-0.062, 1.08], [-0.058, 1.062]],
    },
    cerebro: {
      "corpo-lateral": lado([-0.024, 1.644], [-0.006, 1.646], [0.012, 1.641]),
      forame: lado([0.012, 1.641], [0.01, 1.63]),
      terceiro: lado([0.01, 1.63], [0.004, 1.622], [-0.008, 1.617]),
      aqueduto: lado([-0.008, 1.617], [-0.013, 1.608], [-0.017, 1.6]),
      quarto: lado([-0.017, 1.6], [-0.023, 1.586], [-0.026, 1.573]),
      abertura: lado([-0.026, 1.573], [-0.03, 1.566]),
      subaracnoide: lado([-0.03, 1.566], [-0.04, 1.556]),
    },
  };
}
