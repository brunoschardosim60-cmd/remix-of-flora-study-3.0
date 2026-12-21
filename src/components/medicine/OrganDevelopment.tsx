import type { PathologyOrganId } from "@/lib/medicalPathology";

type StageProps = { stage: number };
const coral = "#ed917d",
  mint = "#92e4c9",
  rose = "#be5a76",
  gold = "#ffd39d",
  blue = "#77bade";
const notes: Record<PathologyOrganId, string[]> = {
  brain: [
    "Placa neural em corte transversal",
    "Fechamento das pregas em torno do lúmen",
    "Três dilatações na extremidade cranial",
    "Cinco regiões encefálicas secundárias",
  ],
  kidney: [
    "Três sistemas renais sucessivos",
    "Contato do broto com o mesênquima",
    "Coletor ramificado em contato com néfrons",
    "Mudança relativa de posição e orientação",
  ],
  heart: [
    "Aproximação dos tubos endocárdicos",
    "Curvatura do tubo primitivo",
    "Comunicação entre os átrios na vida fetal",
    "Aposição dos septos após o nascimento",
  ],
  lungs: [
    "Evaginação do intestino anterior",
    "Divisão da via aérea condutora",
    "Sacos terminais em contato com vasos",
    "Septos secundários ampliam a superfície",
  ],
  liver: [
    "Broto de origem endodérmica",
    "Cordões celulares entre canais vasculares",
    "Passagem fetal pelo ducto venoso",
    "Remanescentes fibrosos após o nascimento",
  ],
};

function Tube({ d, tint = coral, size = 24 }: { d: string; tint?: string; size?: number }) {
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} stroke={tint} strokeWidth={size} />
      <path d={d} stroke="#142b37" strokeWidth={size * 0.45} />
    </g>
  );
}

function Brain({ stage }: StageProps) {
  if (stage < 2)
    return (
      <g>
        <path d="M46 137Q210 240 374 137" stroke={rose} strokeWidth="15" fill="none" />
        <circle cx="210" cy="149" r="11" fill={gold} />
        {stage === 0 ? (
          <path d="M54 78H141Q210 99 279 78H366" fill="none" stroke={mint} strokeWidth="24" />
        ) : (
          <>
            <path d="M54 55H366" stroke={mint} strokeWidth="12" />
            <ellipse cx="210" cy="99" rx="45" ry="26" fill="#142b37" stroke={mint} strokeWidth="22" />
          </>
        )}
      </g>
    );
  const regions =
    stage === 2
      ? ["Prosencéfalo", "Mesencéfalo", "Rombencéfalo"]
      : ["Telencéfalo", "Diencéfalo", "Mesencéfalo", "Metencéfalo", "Mielencéfalo"];
  return (
    <g>
      {regions.map((label, i) => {
        const y = stage === 2 ? 46 + i * 63 : 30 + i * 38;
        return (
          <g key={label}>
            <ellipse
              cx="135"
              cy={y}
              rx={65 - i * 7}
              ry={stage === 2 ? 34 : 22}
              fill={[mint, gold, coral, rose, blue][i]}
              stroke="#142b37"
              strokeWidth="2"
            />
            <text x="220" y={y + 5} fill="#d8efed" fontSize="15">
              {label}
            </text>
          </g>
        );
      })}
      <path d="M135 20V196" stroke="#142b37" strokeWidth="8" />
    </g>
  );
}

function Heart({ stage }: StageProps) {
  if (stage === 0)
    return (
      <>
        <Tube d="M139 36Q195 92 162 176" tint={mint} size={39} />
        <Tube d="M281 36Q225 92 258 176" size={39} />
        <path
          d="M75 105H125l-14 -12m14 12-14 12M345 105H295l14-12m-14 12 14 12"
          stroke={gold}
          strokeWidth="3"
          fill="none"
        />
      </>
    );
  if (stage === 1)
    return <Tube d="M205 19C181 69 279 46 285 104C296 191 130 203 132 113C132 48 240 90 215 186" size={47} />;
  return (
    <g>
      <rect x="96" y="21" width="228" height="170" rx="65" fill="#633553" stroke={coral} strokeWidth="11" />
      <path d="M210 190V89M97 99H134M180 99H244M286 99H322" stroke={coral} strokeWidth="11" />
      <path d="M210 21V65" stroke={gold} strokeWidth="10" />
      <path
        d={stage === 2 ? "M210 101Q255 67 250 47" : "M210 101Q218 73 218 45"}
        stroke={mint}
        strokeWidth="8"
        fill="none"
      />
      {stage === 2 && (
        <path d="M146 62Q219 118 273 37l-18 6m18-6-1 18" fill="none" stroke="#fff" strokeWidth="3" />
      )}
      <text x="131" y="58" fill="white">
        AD
      </text>
      <text x="271" y="58" fill="white">
        AE
      </text>
    </g>
  );
}

function Lung({ stage }: StageProps) {
  if (!stage)
    return (
      <>
        <Tube d="M179 25V184" tint={gold} size={55} />
        <Tube d="M190 80Q274 76 264 150" size={46} />
      </>
    );
  if (stage === 1)
    return (
      <>
        <Tube d="M210 19V70L126 113M210 70L294 113" />
        {[126, 294].map((x) => (
          <g key={x} transform={`translate(${x},113)`}>
            <Tube d="M0 0L-46 30M0 0L46 30" tint={mint} size={16} />
            <Tube d="M-46 30L-72 55M-46 30L-25 70M46 30L72 55M46 30L25 70" tint={mint} size={10} />
          </g>
        ))}
      </>
    );
  return (
    <g>
      <path
        d="M184 20V50C35 40 58 194 153 177Q207 224 266 179C391 175 341 33 236 50V20"
        stroke={coral}
        fill="#402e47"
        strokeWidth="12"
      />
      <path d="M70 66C9 173 163 224 176 193M305 43Q414 133 294 195" fill="none" stroke={blue} strokeWidth="9" />
      {stage === 3 && (
        <path
          d="M153 177L147 132M102 68L152 108M209 196V137M266 179L244 101M316 77L276 100M328 142L292 129"
          stroke={coral}
          strokeWidth="10"
          strokeLinecap="round"
        />
      )}
    </g>
  );
}

function Kidney({ stage }: StageProps) {
  if (stage === 0)
    return (
      <g>
        {["Pronefro", "Mesonefro", "Metanefro"].map((name, i) => (
          <g key={name} transform={`translate(${85 + 125 * i} 92)`}>
            <ellipse ry={24 + i * 13} rx={18 + i * 9} fill={[gold, mint, coral][i]} />
            <text textAnchor="middle" y="84" fill="white" fontSize="14">
              {name}
            </text>
          </g>
        ))}
      </g>
    );
  if (stage === 3)
    return (
      <g>
        {[1, -1].map((x) => (
          <g key={x} transform={`translate(210 0) scale(${x} 1)`}>
            <ellipse cx="43" cy="170" rx="21" ry="27" fill={coral} opacity=".3" />
            <path d="M49 137L76 103l-16 2m16-2 2 17" fill="none" stroke={gold} strokeWidth="3" />
            <path d="M68 42C92 1 149 30 128 76S62 111 70 86Q88 65 68 42" fill={coral} />
            <path d="M86 66Q44 56 35 182" stroke={mint} strokeWidth="5" fill="none" />
          </g>
        ))}
      </g>
    );
  return (
    <>
      <ellipse cx="235" cy="90" rx="125" ry="77" fill={rose} opacity=".55" />
      <Tube d="M83 188H178Q235 188 235 112" tint={mint} size={19} />
      {stage === 2 &&
        [-1, 1].map((x) => (
          <g key={x} transform={`translate(235 112) scale(${x} 1)`}>
            <Tube d="M0 0L54 -32V-54M54 -32H75" size={12} tint={mint} />
            <path d="M75 -32C119 -24 86 19 69 0S36 18 21 2" stroke={gold} strokeWidth="8" fill="none" />
            <circle cx="21" cy="2" r="12" fill={coral} />
          </g>
        ))}
    </>
  );
}
function Liver({ stage }: StageProps) {
  if (!stage)
    return (
      <>
        <Tube d="M189 21C189 120 127 127 180 187" tint={gold} size={45} />
        <path d="M199 86C355 -1 349 189 195 115Z" fill={coral} />
      </>
    );
  return (
    <g>
      <path
        d="M64 143Q59 39 152 26T356 79Q354 126 207 140L124 182Q61 196 64 143"
        fill="#983e57"
        stroke={coral}
        strokeWidth="3"
      />
      {stage === 1 ? (
        <>
          {[0, 1, 2].map((i) => (
            <g key={i} transform={`translate(${96 + i * 65},${80 - i * 8})`}>
              <path d="M0 60Q48 22 21 -24" stroke={blue} strokeWidth="12" fill="none" />
              {[0, 1, 2, 3].map((j) => (
                <circle key={j} cx={43} cy={j * 20 - 23} r="9" fill={gold} />
              ))}
            </g>
          ))}
        </>
      ) : (
        <>
          <Tube d="M278 185V15" tint={blue} size={28} />
          <path
            d="M97 201L168 111L278 53"
            stroke={stage === 2 ? mint : gold}
            strokeWidth={stage === 2 ? 15 : 7}
            strokeDasharray={stage === 2 ? undefined : "6 3"}
            fill="none"
          />
          <path d="M168 111L129 55M168 111L220 117" stroke={blue} strokeWidth="10" fill="none" />
          {stage === 2 && <path d="M114 163l20-16 1 20M215 76l26-3-13 19" fill="white" />}
        </>
      )}
    </g>
  );
}
const diagrams = { heart: Heart, lungs: Lung, kidney: Kidney, brain: Brain, liver: Liver };
export function OrganDevelopment({ organ, stage }: { organ: PathologyOrganId; stage: number }) {
  const Form = diagrams[organ];
  const caption = notes[organ][stage];
  return (
    <figure className="ol-origin">
      <svg viewBox="0 0 420 214" role="img" aria-label={caption}>
        <Form stage={stage} />
      </svg>
      <figcaption>{caption} · esquema simplificado</figcaption>
    </figure>
  );
}
