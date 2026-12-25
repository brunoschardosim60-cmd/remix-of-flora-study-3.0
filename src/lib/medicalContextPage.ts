import { medicalSources, anatomyStructures, atlasImageForStructure } from "./medicineData";
function escapeNotebookText(value: string) {
  return value.replace(
    /[&<>"']/g,
    (character) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[character] ?? character,
  );
}

export type MedicalNotebookContext = {
  section: string;
  origin?: string;
  label: string;
  structureId?: string;
  summary?: string;
  image?: string;
  imageAlt?: string;
  sourceId?: string;
  /** Peças do corpo 3D enviadas uma depois da outra: todas vão para a mesma página. */
  pieces?: { label: string; summary?: string }[];
};

export function contextPages(incomingContext: MedicalNotebookContext) {
  const contextStructure = incomingContext?.structureId
    ? anatomyStructures.find((item) => item.id === incomingContext.structureId)
    : undefined;
  const contextSource = contextStructure
    ? medicalSources[contextStructure.sourceId]
    : incomingContext?.sourceId
      ? medicalSources[incomingContext.sourceId]
      : undefined;
  const contextImage = incomingContext?.image?.startsWith("/medicine/") ? incomingContext.image : undefined;
  const contextPage = incomingContext
    ? [
        {
          title: incomingContext.label,
          purpose: "Conteúdo selecionado na academia médica",
          paper: "blank" as const,
          html: contextStructure
            ? `
        <h1>${escapeNotebookText(contextStructure.name)}</h1>
        ${contextStructure.latin ? `<p><em>${escapeNotebookText(contextStructure.latin)}</em></p>` : ""}
        <p><strong>Região:</strong> ${escapeNotebookText(contextStructure.region)} · <strong>Sistema:</strong> ${escapeNotebookText(contextStructure.system)}</p>
        <img src="${atlasImageForStructure(contextStructure)}" alt="Localização anatômica de ${escapeNotebookText(contextStructure.name)}" />
        <h2>O que é</h2><p>${escapeNotebookText(contextStructure.summary)}</p>
        <h2>Para que serve</h2><p>${escapeNotebookText(contextStructure.function)}</p>
        ${contextStructure.relations ? `<h2>O que fica perto</h2><p>${escapeNotebookText(contextStructure.relations)}</p>` : ""}
        ${contextStructure.nearby.length ? `<h2>Vizinhos</h2><ul>${contextStructure.nearby.map((item) => `<li>${escapeNotebookText(item)}</li>`).join("")}</ul>` : ""}
        ${contextSource ? `<blockquote><strong>Fonte para conferência:</strong> ${escapeNotebookText(contextSource.title)} — ${escapeNotebookText(contextSource.organization)}</blockquote>` : ""}
        <h2>Minhas anotações</h2><p><br><br><br></p>
      `
            : `
        <h1>${escapeNotebookText(incomingContext.label)}</h1>
        <p><strong>Origem:</strong> ${escapeNotebookText(incomingContext.origin ?? incomingContext.section)}</p>
        ${contextImage ? `<img src="${escapeNotebookText(contextImage)}" alt="${escapeNotebookText(incomingContext.imageAlt ?? incomingContext.label)}" />` : ""}
        ${incomingContext.pieces?.length ? incomingContext.pieces.map((piece) => `<h2>${escapeNotebookText(piece.label)}</h2><p>${escapeNotebookText(piece.summary ?? "")}</p>`).join("") : incomingContext.summary ? `<h2>Visão geral</h2><p>${escapeNotebookText(incomingContext.summary)}</p>` : ""}
        ${contextSource ? `<blockquote><strong>Fonte para conferência:</strong> ${escapeNotebookText(contextSource.title)} — ${escapeNotebookText(contextSource.organization)}</blockquote>` : ""}
        <h2>Relações importantes</h2><p><br><br></p>
        <h2>Minhas anotações</h2><p><br><br><br></p>
      `,
        },
      ]
    : [];
  return contextPage;
}
