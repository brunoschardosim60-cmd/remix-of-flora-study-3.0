import fs from "node:fs";
// Grava as pranchas em public/medicine/atlas, os pontos em src/lib/atlasMarks.json e as silhuetas do teste, a partir do texto da página geradora.
const files = JSON.parse(fs.readFileSync(process.argv[2], "utf8")), root = new URL("../../", import.meta.url);
const views = { frente: "anterior", costas: "posterior" };
for (const [name, value] of Object.entries(files)) {
  const [, plate, side] = name.match(/^(.*)-(frente|costas)[.]webp$/) ?? [];
  if (plate) fs.writeFileSync(new URL(`public/medicine/atlas/${plate}-${views[side]}-v4.webp`, root), Buffer.from(value, "base64"));
}
const { "organs-female": mulher, ...corpo } = JSON.parse(files["marcas.json"]);
const lines = (list) => Object.entries(list).map(([id, mark]) => `    ${JSON.stringify(id)}: ${JSON.stringify(mark)}`).join(",\n");
fs.writeFileSync(new URL("src/lib/atlasMarks.json", root), `{\n  "corpo": {\n${lines(Object.assign({}, ...Object.values(corpo)))}\n  },\n  "mulher": {\n${lines(mulher)}\n  }\n}\n`);
fs.writeFileSync(new URL("scripts/pranchas/silhuetas.json", root), files["silhuetas.json"] + "\n");
