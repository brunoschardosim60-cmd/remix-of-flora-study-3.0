import { useState } from "react";
import { ExternalLink, Search } from "lucide-react";
import { medicalSources } from "@/lib/medicineData";
import { medicalPathologies } from "@/lib/medicalPathology";
const portals = [
  ["Medicamentos", "Bulário Eletrônico", "Anvisa", "https://www.gov.br/anvisa/pt-br/sistemas/bulario-eletronico"],
  [
    "Protocolos",
    "Protocolos clínicos e diretrizes terapêuticas",
    "Ministério da Saúde",
    "https://www.gov.br/saude/pt-br/assuntos/pcdt",
  ],
  ["Sintomas", "Symptoms", "MedlinePlus · Em inglês", "https://medlineplus.gov/symptoms.html"],
  ["Artigos", "PubMed", "National Library of Medicine", "https://pubmed.ncbi.nlm.nih.gov/"],
  ["Artigos", "SciELO Brasil", "Scientific Electronic Library Online", "https://www.scielo.br/"],
];
const records = [
  ...portals.map(([kind, title, author, link]) => ({
    kind,
    title,
    author,
    link,
    note: "Portal externo · Consulte a versão na fonte",
    text: "",
  })),
  ...medicalPathologies.flatMap((p) => [
    {
      kind: "Patologias",
      title: p.condition,
      author: p.source.organization,
      link: p.source.url,
      text: p.pathological,
      note: p.organ,
    },
    ...p.tests.map((t) => ({
      kind: "Exames",
      title: t,
      author: p.source.organization,
      link: p.source.url,
      note: p.condition,
      text: p.organ,
    })),
    ...p.findings.map((t) => ({
      kind: "Achados",
      title: t,
      author: p.source.organization,
      link: p.source.url,
      note: p.condition,
      text: p.organ,
    })),
  ]),
  ...Object.values(medicalSources).map((s) => ({
    kind: "Referências",
    title: s.title,
    author: s.organization,
    link: s.url,
    note: "Revisão cadastrada · " + s.reviewedAt,
    text: "",
  })),
];
const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
export function MedicalLibrary() {
  const [kind, setKind] = useState("Tudo"),
    [search, setSearch] = useState(""),
    [limit, setLimit] = useState(12);
  const filtered = records.filter(
    (r) =>
      (kind === "Tudo" || kind === r.kind) &&
      normalize(Object.values(r).join(" ")).includes(normalize(search.trim())),
  );
  return (
    <div className="academic med-study">
      <header className="ac-heading">
        <div>
          <span className="ac-caption">Consulta e pesquisa</span>
          <h1>Biblioteca médica</h1>
        </div>
      </header>
      <section className="ac-sheet ms-form">
        <div className="ms-row">
          <label className="ms-search">
            <Search />
            <input
              type="search"
              placeholder="Pesquisar no acervo local"
              aria-label="Pesquisar na biblioteca"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setLimit(12);
              }}
            />
          </label>
          <select
            aria-label="Tipo de fonte"
            value={kind}
            onChange={(e) => {
              setKind(e.target.value);
              setLimit(12);
            }}
          >
            {["Tudo", ...new Set(records.map((r) => r.kind))].map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </div>
        <p>
          {filtered.length} resultados no catálogo. A busca por medicamentos e artigos é feita nos portais de
          origem.
        </p>
        {filtered.slice(0, limit).map((r, i) => (
          <article className="ms-citation" key={r.kind + i}>
            <span className="ac-caption">{r.kind}</span>
            <div>
              <h2>{r.title}</h2>
              <p>{r.note}</p>
              {r.text && <p>{r.text}</p>}
              <a href={r.link} target="_blank" rel="noreferrer">
                {r.author}
                <ExternalLink />
              </a>
            </div>
          </article>
        ))}
        {filtered.length > limit && <button onClick={() => setLimit(limit + 12)}>Mostrar mais resultados</button>}
      </section>
    </div>
  );
}
