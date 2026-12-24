import type { Vector3 } from "three";

/**
 * Algumas peças vêm de outro corpo (HRA) e não caem no lugar no corpo do atlas. Aqui cada uma é levada ao lugar certo,
 * medido nas peças vizinhas: a medula entra no canal da coluna e encontra o bulbo, cada disco fica entre as duas vértebras dele,
 * a laringe encaixa na traqueia, as tonsilas palatinas ficam ao lado da língua e os linfonodos poplíteos, atrás do joelho.
 * Medidas em milímetros.
 */
/** Medula, de cima para baixo: altura, x e z do meio na peça; altura e z no canal da coluna; quanto engrossa. */
const cord = [
  [1560, -1.7, -10.5, 1548, -28.6, 1.39],
  [1545, -1.8, -10.2, 1533, -28, 1.38],
  [1530, -1.8, -9.1, 1518, -24.5, 1.33],
  [1515, -0.6, -8, 1503, -22.7, 1.28],
  [1500, 0.8, -10.5, 1488, -22.7, 1.4],
  [1485, 1.2, -15.6, 1473, -25.5, 1.43],
  [1470, 1.1, -22.8, 1458, -30.3, 1.4],
  [1455, 1.4, -30.4, 1443, -36.2, 1.38],
  [1440, 2, -37.3, 1425.8, -43.1, 1.42],
  [1425, 2.4, -44.4, 1408.3, -51.5, 1.38],
  [1410, 2, -51.2, 1390.7, -59.1, 1.33],
  [1395, 2.5, -58.2, 1373.2, -64.2, 1.28],
  [1380, 2.9, -64, 1355.6, -68.2, 1.25],
  [1365, 3, -68.7, 1338.1, -70.4, 1.27],
  [1350, 2.9, -72.1, 1320.5, -72, 1.31],
  [1335, 3.5, -74.9, 1303, -72.4, 1.36],
  [1320, 3.4, -77.3, 1285.5, -71.8, 1.37],
  [1305, 2.9, -79.1, 1267.9, -70.4, 1.44],
  [1290, 3, -79.6, 1250.4, -68.1, 1.48],
  [1275, 3.1, -80, 1232.8, -65.3, 1.49],
  [1260, 3, -80.6, 1215.3, -62.3, 1.46],
  [1245, 3.9, -81.1, 1197.7, -58.1, 1.39],
  [1230, 5.1, -80.5, 1180.2, -54.3, 1.34],
  [1215, 4.8, -80, 1162.6, -48.5, 1.27],
  [1200, 4.8, -78.6, 1144.3, -42, 1.2],
  [1185, 4.6, -77.6, 1126, -36.4, 1.19],
  [1170, 4.8, -77, 1107.4, -31.2, 1.21],
  [1155, 4.6, -76.3, 1083.3, -26.6, 1.08],
];
/** Disco: x, y, z e inclinação na peça; y, z e inclinação entre as vértebras; escala para os lados e na altura. */
const discs: Record<string, readonly number[]> = {
  axis: [-3.7, 1517.7, 7.4, -0.45, 1517.3, -7.7, -0.22, 1.08, 1.38],
  third_cervical_vertebra: [-4.7, 1501.7, 4, -0.49, 1501.6, -7.3, 0.02, 1.04, 1.81],
  fourth_cervical_vertebra: [-4, 1485.3, 0.6, -0.58, 1485.1, -8.3, -0.09, 1.01, 2.01],
  fifth_cervical_vertebra: [-2.3, 1471.6, -6.8, -0.56, 1469.6, -10.4, -0.09, 1.06, 2.15],
  sixth_cervical_vertebra: [-1.7, 1455.3, -11.9, -0.64, 1455.3, -14, -0.21, 1.2, 1.39],
  seventh_cervical_vertebra: [-0.3, 1437.3, -20.3, -0.63, 1439.9, -19.3, -0.15, 1.6, 1.4],
  first_thoracic_vertebra: [0.4, 1420.7, -29.5, -0.49, 1424, -25.3, -0.12, 1.46, 2.14],
  second_thoracic_vertebra: [1.1, 1401.6, -37.3, -0.45, 1404.3, -32.3, -0.15, 1.3, 2.27],
  third_thoracic_vertebra: [1.8, 1380.8, -42.4, -0.35, 1382.6, -39.6, -0.18, 0.97, 1.68],
  fourth_thoracic_vertebra: [2.3, 1361.8, -49.3, -0.22, 1359.6, -44.6, -0.23, 1.04, 2.28],
  fifth_thoracic_vertebra: [1.9, 1341.8, -50, -0.15, 1334.4, -47.2, -0.1, 1.09, 2.04],
  sixth_thoracic_vertebra: [2.5, 1320.3, -53.6, -0.06, 1308.6, -47.7, 0.03, 1.23, 2.44],
  seventh_thoracic_vertebra: [2.1, 1298.2, -55.7, -0.01, 1281.4, -45.8, 0.17, 1.19, 2.15],
  eighth_thoracic_vertebra: [1.9, 1276.1, -54.4, 0.01, 1253.7, -41.8, 0.19, 1.3, 1.83],
  ninth_thoracic_vertebra: [2.1, 1253, -54.1, 0.05, 1225.2, -36.7, 0.22, 1.27, 1.34],
  tenth_thoracic_vertebra: [3.7, 1228.1, -52.2, 0, 1196.1, -29.7, 0.23, 1.29, 1.03],
  eleventh_thoracic_vertebra: [4, 1202.3, -51.7, -0.04, 1165.5, -20.8, 0.26, 1.32, 1.17],
  twelfth_thoracic_vertebra: [5.1, 1173.2, -50.5, 0.05, 1133.5, -12, 0.21, 1.23, 1.16],
  first_lumbar_vertebra: [6.5, 1141.5, -49.2, 0.11, 1100.6, -4.8, 0.16, 1.11, 1.11],
  second_lumbar_vertebra: [6.1, 1108.5, -43.6, 0.13, 1066.2, -0.1, 0.03, 0.83, 1.06],
  third_lumbar_vertebra: [7.5, 1073.7, -36.1, 0.1, 1031.1, 0.1, -0.1, 0.93, 0.85],
  fourth_lumbar_vertebra: [4.7, 1039.6, -31.4, -0.05, 996.8, -5.3, -0.23, 1.05, 1.01],
  fifth_lumbar_vertebra: [2.7, 1005.4, -31.8, -0.2, 963.4, -11.4, -0.5, 0.95, 1.66],
};
/** Medula: cada fatia anda até o meio do canal, na altura do segmento. */
function seatCord(p: Vector3) {
  const y = p.y * 1000;
  let i = 1;
  while (i < cord.length - 1 && cord[i][0] > y) i++;
  const a = cord[i - 1], b = cord[i], t = (a[0] - y) / (a[0] - b[0]), at = (k: number) => a[k] + (b[k] - a[k]) * t, size = at(5);
  return p.set((p.x * 1000 - at(1)) * size * 0.001, at(3) * 0.001, (at(4) + (p.z * 1000 - at(2)) * size) * 0.001);
}
function seatDisc(p: Vector3, [x, y, z, tilt, toY, toZ, toTilt, wide, tall]: readonly number[]) {
  const dz = p.z * 1000 - z, dy = p.y * 1000 - y - tilt * dz;
  return p.set((p.x * 1000 - x) * wide * 0.001, (toY + dy * tall + toTilt * dz * wide) * 0.001, (toZ + dz * wide) * 0.001);
}
/** A laringe do HRA é maior: encolhe até a altura das cartilagens do corpo e apoia no alto da traqueia. */
const seatLarynx = (p: Vector3) => p.set((p.x + 0.0005) * 0.87, 1.457 + (p.y - 1.449) * 0.72, 0.019 + (p.z - 0.041) * 0.85);
const seatTonsil = (p: Vector3, left: boolean) => p.set((left ? 0.0185 : -0.0185) + (p.x - (left ? 0.019 : -0.014)) * 0.85, 1.53 + (p.y - (left ? 1.547 : 1.5435)) * 0.85, 0.024 + (p.z - 0.025) * 0.85);

export function hraSeat(raw: string): ((p: Vector3) => Vector3) | undefined {
  if (!raw.startsWith("VH_F_")) return;
  if (/spinal_cord/.test(raw)) return seatCord;
  const disc = discs[/intervertebral_disk_of_(\w+)$/.exec(raw)?.[1] ?? ""];
  if (disc) return (p) => seatDisc(p, disc);
  if (/_(arytenoid|cricoid|thyroid|corniculate|epiglotic)_cartilage/.test(raw)) return seatLarynx;
  if (/palatine_tonsil/.test(raw)) return (p) => seatTonsil(p, raw.endsWith("_L"));
}
