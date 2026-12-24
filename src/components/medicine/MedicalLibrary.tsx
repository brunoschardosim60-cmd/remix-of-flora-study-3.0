import {casesByExam,examSources} from "@/lib/diagnosticCases"
import { medicineStorage } from "@/lib/medicineStorage";
import { toast } from "sonner";
import { useState } from "react";
import { ChevronRight, ExternalLink, Search } from "lucide-react";
import { medicalInstruments } from "@/lib/medicalInstruments";
import { anatomyStructures, type AnatomyStructure, medicalSources, sourceReviewLabel } from "@/lib/medicineData";
import { medicalPathologies } from "@/lib/medicalPathology";
const portals = [
  [
    "Medicamentos",
    "Bulário Eletrônico",
    "Anvisa",
    "https://www.gov.br/anvisa/pt-br/sistemas/bulario-eletronico",
  ],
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

type Entry = {
  caseId?:string;
  kind: string;
  title: string;
  author: string;
  link: string;
  note: string;
  text: string;
  details?: string[];
  anatomy?: AnatomyStructure;
  aliases?: string[];
  fields?: Record<string, string>;
};
const records: Entry[] = [
  ...casesByExam.map(c=>({
    caseId:c.id,kind:"Exames",title:c.test,author:examSources["laudo-"+c.id].organization,link:c.source,note:c.system,text:c.concept,
    details:["Laudo simulado · "+c.result,"Interpretação · "+c.decisions[1].options[c.decisions[1].answer][1],"Limites · "+c.limit],
    fields:{"O que mede":c.concept,"Exemplo simulado":c.result,Limites:c.limit}
  })),
  ...portals.map(([kind, title, author, link]) => ({
    kind,
    title,
    author,
    link,
    note: "Site de fora · Leia o texto original lá",
    text: "",
  })),
  ...medicalPathologies.flatMap((p) => [
    {
      kind: "Patologias",
      title: p.condition,
      author: p.source.organization,
      link: p.source.url,
      text: p.pathological,
      fields: {
        Referência: p.healthy,
        Alteração: p.pathological,
        Mecanismos: p.causes.join(" · "),
        Achados: p.findings.join(" · "),
        Investigação: p.tests.join(" · "),
        Limites: p.visualLimit,
      },
      details: [
        "Referência · " + p.healthy,
        "Mecanismos · " + p.causes.join(" · "),
        "Achados · " + p.findings.join(" · "),
        "Investigação · " + p.tests.join(" · "),
        p.visualLimit,
      ],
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

  ...anatomyStructures
    .filter((a) => medicalSources[a.sourceId])
    .map((a) => ({
      kind: "Anatomia",
      title: a.name,
      author: medicalSources[a.sourceId].organization,
      link: medicalSources[a.sourceId].url,
      note: a.region + " · " + a.system,
      text: a.summary,
      anatomy: a,
      fields: {
        Região: a.region,
        Sistema: a.system,
        "O que é": a.summary,
        "Para que serve": a.function,
        ...(a.relations ? { "O que fica perto": a.relations } : {}),
      },
      aliases: [a.latin ?? "", ...a.synonyms].filter(Boolean),
      details: ["Para que serve · " + a.function, ...(a.relations ? ["O que fica perto · " + a.relations] : [])],
    })),
  ...medicalInstruments
    .filter((i) => medicalSources[i.sourceId])
    .map((i) => ({
      kind: "Instrumentos",
      title: i.name,
      author: medicalSources[i.sourceId].organization,
      link: medicalSources[i.sourceId].url,
      note: i.category,
      text: i.summary,
      aliases: i.aliases,
      fields: {
        Categoria: i.category,
        Descrição: i.summary,
        Finalidade: i.function,
        Reconhecimento: i.recognition.join(" · "),
        Segurança: i.safety,
      },
      details: ["Finalidade · " + i.function, ...i.recognition, i.safety],
    })),
  ...Object.values(medicalSources).map((s) => ({
    kind: "Referências",
    title: s.title,
    author: s.organization,
    link: s.url,
    note: sourceReviewLabel(s),
    text: "",
  })),
];
const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

const identity = (r: (typeof records)[number]) => JSON.stringify([r.kind, r.title, r.note, r.link]);

const index = records.map((r) =>
  normalize(
    [r.kind, r.title, r.author, r.note, r.text, ...(r.aliases ?? []), ...(r.details ?? [])].join(" "),
  ),
);
export function MedicalLibrary({
  openExam,
  userId,
  tutor,
  atlas,
}: {
  openExam?:(id:string)=>void;
  userId: string;
  tutor: (s: string) => void;
  atlas: (a: AnatomyStructure) => void;
}) {
  const store = medicineStorage(userId),
    key = "library-stars-v1";
  const [stars, setStars] = useState(() => store.loadMedicineState<string[]>(key, []));
  const [pair, choose] = useState<Entry[]>([]);
  const [hidden, hide] = useState(false);
  const [revealed, toggleCell] = useState<string[]>([]);
  function compare(item: Entry) {
    const selected = pair.includes(item);
    const next = selected ? pair.filter((r) => r !== item) : [...pair, item];
    choose(next);
    hide(false);
    toggleCell([]);
    if (next.length)
      requestAnimationFrame(() =>
        document.querySelector(".reading-pair")?.scrollIntoView({ block: "center" }),
      );
    if (next.length === 1 && !selected) {
      setKind(item.kind);
      setSearch("");
      setOnly(false);
      setLimit(12);
    }
  }
  const [only, setOnly] = useState(false);
  function toggle(id: string) {
    const latest = store.loadMedicineState<string[]>(key, []);
    const next = latest.includes(id) ? latest.filter((k) => k !== id) : [...latest, id];
    if (store.saveMedicineState(key, next)) setStars(next);
    else toast.error("Não foi possível atualizar os favoritos.");
  }

  const [kind, setKind] = useState("Tudo"),
    [search, setSearch] = useState(""),
    [limit, setLimit] = useState(12);
  const terms = normalize(search.trim()).split(/\s+/);
  const filtered = records.filter(
    (r, i) =>
      (!only || stars.includes(identity(r))) &&
      (kind === "Tudo" || kind === r.kind) &&
      terms.every((t) => index[i].includes(t)),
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
              placeholder="Pesquisar na biblioteca do Flora"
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
            disabled={pair.length > 0}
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
          <button
            className="ms-filter-btn"
            aria-pressed={only}
            onClick={() => {
              setOnly(!only);
              setLimit(12);
            }}
          >
            {only ? "Ver acervo completo" : "Favoritos · " + stars.length}
          </button>
        </div>
        <p>
          {filtered.length} resultados no catálogo. A busca por medicamentos e artigos é feita nos portais de
          origem.
        </p>
        {pair.length > 0 && (
          <section className="reading-pair" aria-label="Comparação de fichas">
            <div className="ms-row">
              <h2>
                {pair.length === 1
                  ? "Escolha outra ficha de " + pair[0].kind.toLowerCase()
                  : "Comparação de fichas"}
              </h2>
              {pair.length === 2 && (
                <button
                  onClick={() => {
                    hide(!hidden);
                    toggleCell([]);
                  }}
                >
                  {hidden ? "Mostrar respostas" : "Ocultar respostas"}
                </button>
              )}
              <button
                onClick={() => {
                  choose([]);
                  setKind("Tudo");
                  setSearch("");
                  setLimit(12);
                }}
              >
                Encerrar comparação
              </button>
            </div>
            <div className="reading-cols">
              {pair.map((r) => (
                <div key={identity(r)}>
                  <strong>{r.title}</strong>
                  <a href={r.link} target="_blank" rel="noreferrer">
                    {r.author} ↗
                  </a>
                  <button onClick={() => compare(r)}>Retirar ficha</button>
                </div>
              ))}
            </div>
            {pair.length === 2 &&
              Object.keys(pair[0].fields!).map((label) => (
                <div key={label}>
                  <h3>{label}</h3>
                  <div className="reading-cols">
                    {pair.map((r, i) => {
                      const id = label + i;
                      return (
                        <div key={id}>
                          {hidden && !revealed.includes(id) ? (
                            <button
                              aria-label={"Revelar " + label + " de " + r.title}
                              onClick={() => toggleCell([...revealed, id])}
                            >
                              Revelar
                            </button>
                          ) : (
                            <p>{r.fields![label]}</p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
          </section>
        )}
        {!filtered.length && (
          <button
            onClick={() => {
              setOnly(false);
              setSearch("");
              setKind(pair[0]?.kind ?? "Tudo");
              setLimit(12);
            }}
          >
            Limpar filtros
          </button>
        )}
        {filtered.slice(0, limit).map((r, i) => (
          <article className="ms-citation" key={identity(r) + i}>
            <span className="ac-caption">{r.kind}</span>
            <div>
              <h2>{r.title}</h2>
              <p>{r.note}</p>
              {r.text && <p>{r.text}</p>}
              {r.details && (
                <details>
                  <summary><ChevronRight aria-hidden="true" />Ficha de estudo</summary>
                  {!!r.aliases?.length && <p>Outros nomes · {r.aliases.join(", ")}</p>}
                  {r.details.map((line, i) => (
                    <p key={i}>{line}</p>
                  ))}
                  {r.anatomy && <button onClick={() => atlas(r.anatomy!)}>Localizar no atlas</button>}
                </details>
              )}
              <a href={r.link} target="_blank" rel="noreferrer">
                {r.author}
                <ExternalLink />
              </a>
              <div className="ms-row ms-citation-actions mt-3">
                {openExam&&r.caseId&&<button className="ms-citation-primary" onClick={()=>openExam(r.caseId!)}>Praticar com caso clínico →</button>}
                {r.fields &&
                  (!pair.length || pair[0].kind === r.kind) &&
                  (pair.length < 2 || pair.includes(r)) && (
                    <button aria-pressed={pair.includes(r)} onClick={() => compare(r)}>
                      {pair.includes(r)
                        ? "Retirar da comparação"
                        : pair.length
                          ? "Comparar com esta"
                          : "Comparar fichas"}
                    </button>
                  )}
                <button aria-pressed={stars.includes(identity(r))} onClick={() => toggle(identity(r))}>
                  {stars.includes(identity(r)) ? "Remover dos favoritos" : "Salvar nos favoritos"}
                </button>
                <button
                  onClick={() =>
                    tutor(
                      [
                        "Prepare perguntas para orientar minha leitura. Não suponha que consultou a página. Separe informações do catálogo de pontos que devo verificar na fonte.",
                        r.title,
                        r.author,
                        r.note,
                        r.text,
                        ...(r.details ?? []),
                        r.link,
                      ].join("\n"),
                    )
                  }
                >
                  Preparar leitura com a Flora
                </button>
              </div>
            </div>
          </article>
        ))}
        {filtered.length > limit && (
          <button onClick={() => setLimit(limit + 12)}>Mostrar mais resultados</button>
        )}
      </section>
    </div>
  );
}
