import { semiologyVitalChecks } from "@/lib/semiologyCurriculum";
import { useEffect, useRef, useState } from "react";
import type { AnamnesisCase, AnamnesisVitalSigns } from "@/lib/anamnesisSimulation";
import { LabViewer } from "./LabViewer";
import "./bedside.css";
const label = (raw: string) => raw;
const zones: Record<string, number> = { Cabeça: 2.83, Tórax: 1.74, Braço: 1.31, Abdome: 0.94, Pernas: -1.82 };
export function examOptions(zone: string, c: AnamnesisCase, v?: AnamnesisVitalSigns) {
  const findings: Record<string, string> = {};
  if (zone === "Cabeça") findings["Observar paciente"] = c.demeanor;
  if (zone === "Tórax" && v) {
    findings["Respiração"] = v.respiratoryRate + " irpm";
    findings["Frequência cardíaca"] = v.heartRate + " bpm";
  }
  if (zone === "Braço" && v) {
    findings["Pressão arterial"] = v.bloodPressure + " mmHg";
    findings["Oximetria"] = v.oxygenSaturation + "%";
    if (v.temperatureC !== undefined)
      findings["Temperatura"] = String(v.temperatureC).replace(".", ",") + " °C";
  }
  return findings;
}
export function BedsideExam({
  patient,
  vitals,
  state,
  add,
  ask,
  history,
  disabled,
}: {
  patient: AnamnesisCase;
  vitals?: AnamnesisVitalSigns;
  state: string;
  add: (line: string) => void;
  ask: (q: string) => void;
  history: string[];
  disabled: boolean;
}) {
  const [zone, choose] = useState("Tórax"),
    [focus, setFocus] = useState<{ y: number }>(),
    [expanded, expand] = useState(false);
  const [result, setResult] = useState(""),
    [listening, listen] = useState(false);
  const audio = useRef<AudioContext>();
  useEffect(() => {
    setResult("");
    listen(false);
  }, [patient, state, zone]);
  useEffect(() => {
    if (!listening || !vitals) return;
    const ctx = new AudioContext();
    audio.current = ctx;
    const pulse = () => {
      for (const [delay, hz] of [
        [0, 82],
        [0.22, 105],
      ]) {
        const osc = ctx.createOscillator(),
          gain = ctx.createGain(),
          at = ctx.currentTime + delay;
        osc.frequency.setValueAtTime(hz, at);
        osc.frequency.exponentialRampToValueAtTime(47, at + 0.105);
        gain.gain.setValueAtTime(0.001, at);
        gain.gain.exponentialRampToValueAtTime(0.24, at + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, at + 0.125);
        osc.connect(gain).connect(ctx.destination);
        osc.start(at);
        osc.stop(at + 0.14);
      }
    };
    pulse();
    const timer = setInterval(pulse, 60000 / vitals.heartRate);
    return () => {
      clearInterval(timer);
      void ctx.close();
      audio.current = undefined;
    };
  }, [listening, vitals]);
  const female = patient.patient.pronouns.startsWith("ela");
  const findings = examOptions(zone, patient, vitals);
  const measure = semiologyVitalChecks.find(
    (t) =>
      t.id ===
      (
        {
          "Pressão arterial": "bp",
          Oximetria: "spo2",
          "Frequência cardíaca": "pulse",
          Respiração: "respiration",
          Temperatura: "temperature",
        } as Record<string, string>
      )[result.split(" · ")[0]],
  );
  const question =
    patient.questions.find(
      (q) => q.category === "Sintoma atual" && q.value !== "poor" && !history.includes(q.id),
    ) ?? patient.questions.find((q) => q.value === "critical" && !history.includes(q.id));
  function select(name: string) {
    choose(name);
    setFocus({ y: zones[name] });
  }
  return (
    <div className="bedside">
      <div className="bed-id">
        <div>
          <strong>{patient.patient.alias}</strong> · {patient.patient.age}
          <small>
            {patient.patient.occupation} · {state}
          </small>
        </div>
        <span>CASO FICTÍCIO</span>
      </div>
      <LabViewer
        specimen={female ? "female" : "male"}
        translate={label}
        change={() => {
          if (document.fullscreenElement?.classList.contains("fl-lab")) void document.exitFullscreen();
          expand(false);
        }}
        bedside={{
          inline: !expanded,
          rate: vitals?.respiratoryRate ?? 15,
          onRegion: select,
          focus,
          expand: () => {
            listen(false);
            expand(true);
          },
        }}
      />
      <div className="bed-exam">
        <small>EXAME FÍSICO · Toque no corpo ou escolha uma região</small>
        <div>
          {Object.keys(zones).map((name) => (
            <button key={name} aria-pressed={name === zone} onClick={() => select(name)}>
              {name}
            </button>
          ))}
        </div>
        <div>
          {Object.entries(findings).map(([name, value]) => (
            <button key={name} onClick={() => setResult(name + " · " + value)}>
              {name}
            </button>
          ))}
          {zone === "Tórax" && vitals && typeof AudioContext !== "undefined" && (
            <button aria-pressed={listening} onClick={() => listen(!listening)}>
              {listening ? "Parar som" : "Ouvir batimentos"}
            </button>
          )}
        </div>
        {listening && (
          <p>Ritmo sintetizado a partir da frequência do caso. Sem achados de ausculta gravados.</p>
        )}
        {!Object.keys(findings).length && (
          <p>Esta região está disponível para exploração anatômica. O caso não informa um exame regional.</p>
        )}
        {result && (
          <div role="status">
            <strong>{result}</strong>
            <button disabled={disabled} onClick={() => add(zone + " · " + result + " (" + state + ")")}>
              Registrar na síntese
            </button>
          </div>
        )}
        {measure && (
          <details>
            <summary>Como conferir esta medida</summary>
            <p>{measure.equipment}</p>
            <p>{measure.verify}</p>
          </details>
        )}
        {question && (
          <details>
            <summary>Ajuda para continuar a entrevista</summary>
            <p>{question.text}</p>
            <button disabled={disabled} onClick={() => ask(question.text)}>
              Editar pergunta
            </button>
          </details>
        )}
        <small>Manequim ilustrativo · A cirurgia é um treino separado da decisão clínica.</small>
      </div>
    </div>
  );
}
