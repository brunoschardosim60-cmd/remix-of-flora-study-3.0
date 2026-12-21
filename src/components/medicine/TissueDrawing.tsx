import type { PathologyOrganId } from "@/lib/medicalPathology";

const range = (length: number) => Array.from({ length }, (_, i) => i);
function Muscle() {
  return (
    <g transform="rotate(-4 260 170)">
      {range(4).map((i) => (
        <g key={i} transform={`translate(0 ${i * 86 - 2})`}>
          <rect x="-20" width="570" height="80" rx="20" fill="url(#muscle)" />
          {range(54).map((k) => (
            <path key={k} d={`M${10 * k} 3l6 73`} stroke="#843551" opacity=".44" strokeWidth="3" />
          ))}
          {[98, 225, 383, 487].map((x) => (
            <ellipse
              key={x}
              cx={x + (i % 2) * 18}
              cy="40"
              rx="23"
              ry="11"
              fill="#5e3159"
              stroke="#ffc8ae"
              strokeWidth="4"
            />
          ))}
          {[0, 1, 2, 3].map((k) => (
            <path
              key={k}
              d={`M${k * 155 - 34 + (i % 2) * 16} 0l4 21h9l-3 12h-8l5 24h6l1 22`}
              stroke="#562039"
              fill="none"
              strokeWidth="7"
            />
          ))}
        </g>
      ))}
    </g>
  );
}
function Alveoli() {
  return (
    <g fill="#361d39" stroke="#e39194" strokeWidth="14">
      {[
        [56, 45, 94, 100],
        [198, 70, 73, 85],
        [372, 46, 97, 74],
        [513, 116, 56, 117],
        [358, 191, 94, 74],
        [182, 207, 82, 46],
        [45, 218, 52, 68],
        [66, 336, 88, 52],
        [209, 320, 57, 62],
        [368, 340, 99, 67],
        [518, 318, 50, 83],
      ].map(([x, y, w, h], i) => (
        <ellipse key={i} cx={x} cy={y} rx={w} ry={h} />
      ))}
      <path d="M295 106Q376 145 429 93" stroke="#7d243e" strokeWidth="12" fill="none" />
      {range(7).map((i) => (
        <ellipse key={i} cx={306 + i * 18} cy={119 - (i - 2) ** 2} rx="7" ry="4" fill="#ff8682" stroke="none" />
      ))}
      <circle cx="149" cy="255" r="20" fill="#d07dac" stroke="#ecafb3" strokeWidth="3" />
      <circle cx="149" cy="255" r="10" fill="#542448" stroke="none" />
    </g>
  );
}
function Renal() {
  return (
    <g>
      <path
        d="M235 30A156 140 0 1 0 244 312Q330 312 381 222L560 243V131L381 147Q344 32 235 30"
        stroke="#dd8694"
        strokeWidth="22"
        fill="#ffdbc2"
      />
      <path d="M395 182L545 187" stroke="#fff1dd" strokeWidth="34" />
      {range(10).map((i) => (
        <ellipse
          key={i}
          transform={`rotate(${i * 36} 221 168)`}
          cx="223"
          cy="126"
          rx="64"
          ry="72"
          stroke="#933657"
          strokeWidth="9"
          fill="#d77899"
        />
      ))}
      {range(17).map((i) => (
        <circle
          key={i}
          cx={214 + Math.sin(i * 2.4) * Math.sqrt(i) * 24}
          cy={164 + Math.cos(i * 2.4) * Math.sqrt(i) * 24}
          r="22"
          fill="#ffb4a7"
          stroke="#922e51"
          strokeWidth="7"
        />
      ))}
      <path d="M-20 143H139M-20 194H140" stroke="#b63755" strokeWidth="25" />
      {range(6).map((i) => (
        <g key={i} fill="#713b64">
          <circle cx={400 + i * 26} cy="142" r="7" />
          <circle cx={400 + i * 26} cy="229" r="7" />
        </g>
      ))}
    </g>
  );
}
function Lobule() {
  return (
    <g>
      <path
        d="M155 107L264 43 375 107 375 232 264 297 155 232Z"
        stroke="#f39d9a"
        fill="#98455e"
        strokeWidth="30"
      />
      {range(18).map((i) => (
        <g key={i} transform={`rotate(${i * 20} 264 169)`}>
          <path d="M264 167Q277 118 264 45" stroke="#6d344f" strokeWidth="9" fill="none" />
          {range(5).map((j) => (
            <circle key={j} cx={250 + j * 1.8} cy={59 + j * 19} r="8" fill="#ef9a8a" />
          ))}
        </g>
      ))}
      <circle cx="264" cy="169" r="32" fill="#fdcdc4" stroke="#6a304f" strokeWidth="7" />
      {range(6).map((i) => (
        <g key={i} transform={`rotate(${i * 60} 264 169)`} strokeWidth="5">
          <circle cx="155" cy="107" r="19" fill="#c7ddea" stroke="#804465" />
          <circle cx="180" cy="95" r="9" fill="#e55767" stroke="#812445" />
          <circle cx="155" cy="77" r="9" fill="#f5dbac" stroke="#6c7663" />
        </g>
      ))}
    </g>
  );
}
function Neuron() {
  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      {range(6).map((i) => (
        <path
          key={i}
          transform={`rotate(${46 * i + 64} 141 158)`}
          d="M141 158Q134 206 55 242L43 280M65 236L13 221M103 211L98 274"
          stroke="#f4ac93"
          strokeWidth="9"
          fill="none"
        />
      ))}
      <path
        d="M138 158Q222 161 290 174T481 148L513 98M477 150L510 179M481 148L530 124"
        stroke="#ffc093"
        strokeWidth="10"
        fill="none"
      />
      <path
        d="M140 95Q162 139 221 164Q160 170 147 226Q115 180 66 181Q115 160 98 115Q121 132 140 95"
        fill="#e8878f"
      />
      <circle cx="140" cy="158" r="24" fill="#743362" stroke="#ffd4b2" strokeWidth="4" />
      {range(4).map((i) => (
        <rect
          key={i}
          transform={`rotate(${7 - 7 * i} ${240 + i * 60} 171)`}
          x={214 + i * 60}
          y={[155, 162, 162, 151][i]}
          width="51"
          height="29"
          rx="13"
          fill="#87c6b6"
          stroke="#cde9c5"
          strokeWidth="4"
        />
      ))}
    </g>
  );
}
const diagrams = { heart: Muscle, kidney: Renal, brain: Neuron, lungs: Alveoli, liver: Lobule };
export function TissueDrawing({ organ }: { organ: PathologyOrganId }) {
  const Diagram = diagrams[organ];
  return (
    <svg viewBox="0 0 530 340" aria-hidden="true">
      <defs>
        <linearGradient id="muscle" x2="0" y2="1">
          <stop stopColor="#ab4761" />
          <stop offset=".5" stopColor="#fdab90" />
          <stop offset="1" stopColor="#b54660" />
        </linearGradient>
      </defs>
      <rect width="530" height="340" fill="#502940" />
      <Diagram />
    </svg>
  );
}
