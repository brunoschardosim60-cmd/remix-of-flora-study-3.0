import fs from "node:fs";
// Grava as imagens em public/medicine/mapa e os caminhos em lumenMapData.ts, a partir do texto da página geradora.
const { feitas, chapas } = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const root = new URL("../../", import.meta.url);
fs.mkdirSync(new URL("public/medicine/mapa/", root), { recursive: true });
for (const [id, url] of Object.entries(feitas)) fs.writeFileSync(new URL(`public/medicine/mapa/${id}.webp`, root), Buffer.from(url.split(",")[1], "base64"));
const text = chapas
  .map(({ id, size, lines }) => `  ${JSON.stringify(id)}: {\n    size: ${JSON.stringify(size)},\n    lines: {\n${Object.entries(lines).map(([k, v]) => `      ${JSON.stringify(k)}: ${JSON.stringify(v)},`).join("\n")}\n    },\n  },`)
  .join("\n");
fs.writeFileSync(
  new URL("src/components/medicine/lumenMapData.ts", root),
  `/** Feito por scripts/mapa-por-dentro. Medidas em milímetros, a partir do canto de cima à esquerda de cada imagem. */\nexport const mapPlates = {\n${text}\n} satisfies Record<string, { size: number[]; lines: Record<string, number[][]> }>;\n`,
);
