import {useTheme} from "next-themes";
import {Moon,Sun} from "lucide-react";
import { AcademicHome } from "@/components/medicine/AcademicHome";
import { medicineStorage } from "@/lib/medicineStorage";
import { saveAtlas3DCard, sendPieceToNotebook } from "@/lib/atlas3DActions";
import { medicineWriter, waitForMedicineSave } from "@/lib/medicineSync";
import type { Json } from "@/integrations/supabase/types";
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import "./roomTabs.css";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Activity, ArrowLeft, ArrowRight, BookOpen, Brain, Check, ChevronRight, ClipboardCheck,
  AlertTriangle, CircleDot, ExternalLink, Eye, EyeOff, HeartPulse, Layers, ListChecks, MapPin, Menu, NotebookPen,
  Focus, Microscope, Orbit, PanelLeftClose, Play, Rotate3D, Route, RotateCcw, Search, ShieldCheck, Sparkles, Target, Timer, Wrench, X, ZoomIn, ZoomOut,
} from "lucide-react";
import { toast } from "sonner";
import { BodyAtlas } from "@/components/medicine/BodyAtlas";
import { programs as motionPrograms } from "@/components/medicine/bodySystems";
import { hasPlace, structureHref } from "@/components/medicine/atlasPlaces";
import { systemScenes } from "@/components/medicine/bodyTours";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import {
  anatomyPositionFor, anatomyStructures, atlasImageFor, atlasImageForStructure, bodyLayers, medicalClinicalCase, medicalClinicalCases, medicalQuestions,
  medicineLevelProfiles, medicalSources, medicalSystems, type AnatomyStructure, type BodyLayer, type MedicineLevel,
  preferredAnatomyView, sourceReviewLabel,
} from "@/lib/medicineData";
import { fingerSpread } from "@/lib/anatomyAtlasNavigation";
import { isMedicalImageReady, preloadMedicalImages } from "@/lib/medicineMedia";
import {
  emptyMedicineLearningState,
  medicineCompetencyProgress,
  mergeMedicineLearningStates,
  medicineReviewCategoryLabels,
  parseMedicineLearningState,
  pendingMedicineReviews,
  registerMedicineAttempt,
  type MedicineCompetency,
  type MedicineLearningState,
  type MedicineReviewCategory,
} from "@/lib/medicineLearning";
import "@/components/medicine/medicine.css";
import "@/components/medicine/instruments.css";
import "@/components/medicine/anatomy-3d.css";
import "@/components/medicine/surgery-simulator.css";
import "@/components/medicine/anamnesis-simulator.css";
import "@/components/medicine/semiology-academy.css";
import "@/components/medicine/pathology-lab.css";
import "@/components/medicine/medicine-enhancements.css";
import "@/components/medicine/study.css";
import "@/components/medicine/legibility.css";
const MedicalCards=lazy(()=>import("@/components/medicine/MedicalCards").then(m=>({default:m.MedicalCards})));
const PracticeLab=lazy(()=>import("@/components/medicine/PracticeLab").then(m=>({default:m.PracticeLab})));
const MedicalLibrary=lazy(()=>import("@/components/medicine/MedicalLibrary").then(m=>({default:m.MedicalLibrary})));


const Anatomy3DStudio = lazy(() => import("@/components/medicine/Anatomy3DStudio").then((module) => ({ default: module.Anatomy3DStudio })));
const InstrumentsStudio = lazy(() => import("@/components/medicine/InstrumentsStudio").then((module) => ({ default: module.InstrumentsStudio })));
const FloraChatPanel = lazy(() => import("@/components/FloraChatPanel").then((module) => ({ default: module.FloraChatPanel })));

type MedicineSection = "desk" | "cards" | "exam" | "osce" | "library" | "home" | "atlas" | "atlas3d" | "histology" | "instruments" | "surgery" | "systems" | "pathology" | "development" | "practice" | "questions" | "review" | "semiology" | "anamnesis" | "clinic" | "plan" | "notebook" | "sources";

type MedicalNotebookContext = {
  section: MedicineSection;
  label: string;
  structureId?: string;
  summary?: string;
  image?: string;
  imageAlt?: string;
  sourceId?: string;
};

const NAV: Array<{ id: MedicineSection; label: string; Icon: typeof Activity }> = [
  { id:"desk", label:"Mesa de estudo", Icon: NotebookPen },
  { id:"osce", label:"Prova prática (OSCE)", Icon: Timer },
  { id:"exam", label:"Simulado cronometrado", Icon: ClipboardCheck },
  { id:"cards", label:"Cartões", Icon: Layers },
  { id:"library", label:"Biblioteca médica", Icon: BookOpen },
  { id: "home", label: "Agenda e desempenho", Icon: Activity },
  { id: "atlas", label: "Órgãos e camadas", Icon: Search },
  { id: "atlas3d", label: "Explorar 3D", Icon: Rotate3D },
  { id: "instruments", label: "Instrumentos", Icon: Wrench },
  { id: "systems", label: "Sistemas", Icon: HeartPulse },
  { id: "practice", label: "Identificação", Icon: Target },
  { id: "questions", label: "Questões", Icon: ClipboardCheck },
  { id: "review", label: "Erros", Icon: ListChecks },
  { id: "plan", label: "Plano semanal", Icon: Timer },
  { id: "notebook", label: "Caderno médico", Icon: NotebookPen },
  { id: "sources", label: "Fontes e segurança", Icon: ShieldCheck },
];

const SECTION_PATHS: Record<MedicineSection, string> = {
  desk:"/notebooks/mesa?origem=medicina",
  library:"/medicina/biblioteca",
  osce:"/medicina/clinica/osce",
  cards:"/medicina/praticar/cartoes",
  exam:"/medicina/praticar/simulado",
  home: "/medicina",
  atlas: "/medicina/anatomia/atlas",
  atlas3d: "/medicina/anatomia/3d",
  histology: "/medicina/anatomia/histologia-e-sentidos",
  systems: "/medicina/anatomia/sistemas",
  development: "/medicina/anatomia/desenvolvimento",
  pathology: "/medicina/anatomia/patologia",
  practice: "/medicina/praticar/identificacao",
  questions: "/medicina/praticar/questoes",
  review: "/medicina/praticar/revisao",
  semiology: "/medicina/clinica/semiologia",
  anamnesis: "/medicina/clinica/anamnese",
  clinic: "/medicina/clinica/casos",
  instruments: "/medicina/procedimentos/instrumentos",
  surgery: "/medicina/procedimentos/cirurgia",
  plan: "/medicina/plano",
  notebook: "/notebooks?origem=medicina",
  sources: "/medicina/fontes",
};

/**
 * Anatomia em duas telas: Corpo reúne as pranchas e os sistemas; Explorar 3D reúne o atlas, o corpo em
 * movimento, a gestação, a patologia e o laboratório.
 */
const ANATOMY_SCREENS: Array<{ id: string; label: string; sections: MedicineSection[] }> = [
  { id: "corpo", label: "Corpo", sections: ["atlas", "systems"] },
  { id: "explorar", label: "Explorar 3D", sections: ["atlas3d"] },
];
const BODY_MODES: Array<{ id: MedicineSection; label: string }> = [
  { id: "atlas", label: "Órgãos e camadas" },
  { id: "systems", label: "Sistemas" },
];

/**
 * Telas que saíram do menu. O endereço antigo continua funcionando e leva ao lugar que ficou com o conteúdo:
 * histologia e desenvolvimento dentro do 3D, patologia no atlas 3D e cirurgia nos instrumentos.
 * Semiologia, consulta e casos clínicos saíram junto com o Hospital virtual.
 */
/** Estruturas do atlas em desenho que têm o par saudável e doente no 3D. */
const sickOrgan: Record<string, string> = { lungs: "lungs", liver: "liver", heart: "heart", kidneys: "kidney", brain: "brain" };
const RETIRED: Partial<Record<MedicineSection, string>> = {
  histology: "/medicina/anatomia/3d?lab=cell",
  development: "/medicina/anatomia/3d?sistema=gestacao",
  pathology: "/medicina/anatomia/3d?patologia=lungs",
  surgery: "/medicina/procedimentos/instrumentos",
  semiology: "/medicina",
  anamnesis: "/medicina",
  clinic: "/medicina",
};

const SECTION_FROM_PATH = Object.fromEntries(Object.entries(SECTION_PATHS).map(([section, path]) => [path, section])) as Record<string, MedicineSection>;

const SECTION_IMAGE_WARMUPS: Partial<Record<MedicineSection, string[]>> = {
  atlas: [atlasImageFor("organs", "anterior"), atlasImageFor("organs", "anterior", "female")],
  atlas3d: [],
  instruments: ["/medicine/instruments/stethoscope-v1.png", "/medicine/instruments/sphygmomanometer-v1.png"],
  systems: ["/medicine/systems/cardiovascular-v1.png", "/medicine/systems/respiratory-v1.png"],
  practice: [atlasImageFor("organs", "anterior")],
  notebook: [atlasImageFor("organs", "anterior"), "/medicine/systems/cardiovascular-v1.png"],
};

function warmMedicineSection(section: MedicineSection) {
  const images = preloadMedicalImages(SECTION_IMAGE_WARMUPS[section] ?? [], "high");
  const module = section === "atlas3d" ? import("@/components/medicine/Anatomy3DStudio")
    : section === "instruments" ? import("@/components/medicine/InstrumentsStudio")
      : section === "cards" ? import("@/components/medicine/MedicalCards")
        : section === "exam" || section === "osce" ? import("@/components/medicine/PracticeLab")
          : section === "library" ? import("@/components/medicine/MedicalLibrary")
            : Promise.resolve();
  return Promise.allSettled([images, module]);
}

const NAV_GROUPS: Array<{ id: string; label: string; shortLabel: string; Icon: typeof Activity; defaultSection: MedicineSection; items: MedicineSection[] }> = [
  { id: "overview", label: "Meu semestre", shortLabel: "Início", Icon: Activity, defaultSection: "home", items: ["home", "plan"] },
  { id: "anatomy", label: "Anatomia", shortLabel: "Anatomia", Icon: Layers, defaultSection: "atlas", items: ["atlas", "atlas3d", "systems"] },
  { id: "practice", label: "Prática e revisão", shortLabel: "Praticar", Icon: Target, defaultSection: "cards", items: ["cards", "exam", "practice", "questions", "review"] },
  { id: "instruments", label: "Instrumentos", shortLabel: "Instrumentos", Icon: Wrench, defaultSection: "instruments", items: ["instruments"] },
  { id: "sources", label: "Biblioteca médica", shortLabel: "Biblioteca", Icon: BookOpen, defaultSection: "library", items: ["library","sources"] },
];

/** Área do menu de uma seção. A estação OSCE é um modo do simulado, dentro de Prática e revisão. */
function groupFor(section: MedicineSection) {
  return NAV_GROUPS.find((group) => group.items.includes(section === "osce" ? "exam" : section));
}

function sectionForPath(pathname: string): MedicineSection {
  const normalized = pathname.replace(/\/$/, "") || "/medicina";
  return SECTION_FROM_PATH[normalized] ?? "home";
}


const levelOrder: MedicineLevel[] = ["Iniciante", "Ciclo básico", "Ciclo clínico", "Internato", "Residência"];
const beginnerPracticeIds = new Set([
  "heart", "lungs", "brain", "liver", "kidneys", "skin", "deltoid", "femur", "aorta", "scalp",
  "frontal-region", "oral-region", "vertebra-c1", "clavicle", "sternum", "rib-1", "humerus",
  "radius", "ulna", "patella", "tibia", "fibula", "pectoralis-major", "biceps-brachii", "triceps-brachii",
  "rectus-abdominis", "gluteus-maximus", "gastrocnemius", "trachea", "stomach", "pancreas", "spleen",
  "urinary-bladder", "thyroid-gland", "spinal-cord",
]);

/** Só se pergunta o nome do que o desenho mostra: a parte escondida atrás de outra fica de fora. */
const practiceStructures = anatomyStructures.filter((structure) => !anatomyPositionFor(structure, preferredAnatomyView(structure))?.hidden);

function practiceStructuresForLevel(level: MedicineLevel) {
  if (level === "Iniciante") return practiceStructures.filter((structure) => beginnerPracticeIds.has(structure.id));
  if (level === "Ciclo básico") return practiceStructures.filter((structure) => ["surface", "muscular", "skeletal", "organs"].includes(structure.layer));
  if (level === "Residência") return [...practiceStructures].sort((a, b) => Number(Boolean(b.latin)) - Number(Boolean(a.latin)) || a.name.localeCompare(b.name, "pt-BR"));
  return practiceStructures;
}

function randomPracticeStructure(pool: AnatomyStructure[], currentId?: string) {
  if (!pool.length) return null;
  const alternatives = pool.filter((structure) => structure.id !== currentId);
  const candidates = alternatives.length ? alternatives : pool;
  return candidates[Math.floor(Math.random() * candidates.length)];
}

function normalizeAnswer(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR").trim();
}

export default function Medicine() {
  useEffect(() => {
    const previous = document.title;
    document.title = "Flora Medicina";
    return () => { document.title = previous; };
  }, []);
  const { user, session } = useAuth();
  return user ? <MedicineWorkspace key={user.id} userId={user.id} /> : null;
}

function MedicineWorkspace({ userId }: { userId: string }) {
  const { loadMedicineState, saveMedicineState } = useMemo(() => medicineStorage(userId), [userId]);
  function loadAtlasLayer(): BodyLayer {
    const stored = loadMedicineState<string>("atlas_layer", "organs");
    return bodyLayers.some((layer) => layer.id === stored) ? stored as BodyLayer : "organs";
  }

  function loadAtlasStructure() {
    const storedId = loadMedicineState<string>("atlas_structure", "heart");
    return anatomyStructures.find((item) => item.id === storedId)
      ?? anatomyStructures.find((item) => item.id === "heart")
      ?? anatomyStructures[0];
  }
  const navigate = useNavigate();
  const location = useLocation();
  const reviewId = typeof location.state?.reviewId==="string" ? String(location.state.reviewId) : "";
  const [reviewKind,reviewTarget]=reviewId.split(":");
  const { user, session } = useAuth();
  const [section, setSection] = useState<MedicineSection>(() => { const first = sectionForPath(location.pathname); return RETIRED[first] ? "home" : first; });
  const [mobileNav, setMobileNav] = useState(false);
  const {resolvedTheme,setTheme}=useTheme();
  const night=resolvedTheme==="dark"||resolvedTheme==="black";
  const [focusMode, setFocusMode] = useState(false);
  const [level, setLevel] = useState<MedicineLevel>(() => loadMedicineState("level", "Ciclo básico"));
  const [activeLayer, setActiveLayer] = useState<BodyLayer>(loadAtlasLayer);
  const [selectedStructure, setSelectedStructure] = useState<AnatomyStructure | null>(loadAtlasStructure);
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => loadMedicineState("favorites", []));
  const [questionIndex, setQuestionIndex] = useState(0);
  const [answer, setAnswer] = useState<number | null>(null);
  const [reviewOnly, setReviewOnly] = useState(false);
  const [answered, setAnswered] = useState<Record<string, boolean>>(() => loadMedicineState("answered", {}));
  const [wrongIds, setWrongIds] = useState<string[]>(() => loadMedicineState("wrong", []));
  const [learningState, setLearningState] = useState<MedicineLearningState>(() => parseMedicineLearningState(loadMedicineState("learning", emptyMedicineLearningState)));
  const [practiceInput, setPracticeInput] = useState("");
  const [practiceResult, setPracticeResult] = useState<"correct" | "wrong" | null>(null);
  const [practiceStructure, setPracticeStructure] = useState(() => anatomyStructures.find((item) => item.id === "heart")!);
  const [activeCaseId] = useState(() => loadMedicineState("case_id", medicalClinicalCase.id));
  const [caseStep, setCaseStep] = useState(() => loadMedicineState<Record<string, number>>("case_steps", {})[activeCaseId] ?? 0);
  const [caseProgress, setCaseProgress] = useState<Record<string, number>>(() => loadMedicineState("case_steps", {}));
  const [plan] = useState(() => loadMedicineState("plan", { studyHours: 8, studyGoal: "Dominar anatomia e fisiologia" }));
  const [studyHours, setStudyHours] = useState(plan.studyHours);
  const [studyGoal, setStudyGoal] = useState(plan.studyGoal);
  const [cloudReady, setCloudReady] = useState(false);
  const [cloudSyncError, setCloudSyncError] = useState(false);
  const writer = useMemo(() => medicineWriter(userId,
    row => supabase.from("medicine_progress").upsert(row, { onConflict: "user_id" }),
    setCloudSyncError,
  ), [userId]);
  useEffect(() => writer.connect(), [writer]);
  const [resumeSection, setResumeSection] = useState<MedicineSection>(() => loadMedicineState("last_section", "home"));
  const [sectionMediaReady, setSectionMediaReady] = useState(() => (SECTION_IMAGE_WARMUPS[section] ?? []).every(isMedicalImageReady));
  const [floraMounted, setFloraMounted] = useState(false);
  const [floraOpen, setFloraOpen] = useState(false);
  const [floraPrompt, setFloraPrompt] = useState("");

  const levelProfile = medicineLevelProfiles[level];
  const filteredQuestions = useMemo(() => medicalQuestions.filter((item) => item.level === level), [level]);
  const practicePool = useMemo(() => practiceStructuresForLevel(level), [level]);
  const last = NAV.find(item => item.id === resumeSection && item.id !== "home");
  const competencyProgress = useMemo(() => medicineCompetencyProgress(learningState), [learningState]);
  const pendingReviews = useMemo(() => pendingMedicineReviews(learningState), [learningState]);
  const reviewQuestions = useMemo(() => filteredQuestions.filter((item) => wrongIds.includes(item.id)), [filteredQuestions, wrongIds]);
  const activeReview = reviewOnly && reviewQuestions.length > 0;
  const sessionQuestions = activeReview ? reviewQuestions : filteredQuestions.length > 0 ? filteredQuestions : medicalQuestions;
  const [pinned, setPinned] = useState<typeof medicalQuestions[number] | null>(null);
  const currentQuestion = pinned ?? sessionQuestions[questionIndex % sessionQuestions.length];
  const activeClinicalCase = medicalClinicalCases.find((item) => item.id === activeCaseId) ?? medicalClinicalCase;

  useEffect(() => {
    const next = sectionForPath(location.pathname);
    const moved = RETIRED[next];
    if (moved) { navigate(moved, { replace: true }); return; }
    setSection(next);
  }, [location.pathname, navigate]);

  useEffect(() => {
    let active = true;
    const images = SECTION_IMAGE_WARMUPS[section] ?? [];
    const alreadyReady = images.length === 0 || images.every(isMedicalImageReady);
    setSectionMediaReady(alreadyReady);
    void warmMedicineSection(section).then(() => { if (active) setSectionMediaReady(true); });
    return () => { active = false; };
  }, [section]);

  useEffect(() => {
    saveMedicineState("atlas_layer", activeLayer);
    if (selectedStructure) saveMedicineState("atlas_structure", selectedStructure.id);
  }, [activeLayer, selectedStructure, saveMedicineState]);

  useEffect(() => {
    if (!mobileNav) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") setMobileNav(false); };
    window.addEventListener("keydown", closeOnEscape);
    return () => { document.body.style.overflow = previousOverflow; window.removeEventListener("keydown", closeOnEscape); };
  }, [mobileNav]);

  useEffect(() => {
    setQuestionIndex(0);
    setAnswer(null);
    setReviewOnly(false);
    setPinned(null);
    setPracticeInput("");
    setPracticeResult(null);
    const randomStructure = randomPracticeStructure(practicePool);
    if (randomStructure) setPracticeStructure(randomStructure);
  }, [level, practicePool]);

  useEffect(() => {
    let active = true;
    async function hydrate() {
      await waitForMedicineSave(userId);
      if (!active) return;
      const { data, error } = await supabase.from("medicine_progress").select("*").eq("user_id", userId).maybeSingle();
      if (!active) return;
      // An unavailable row must never be treated as an empty profile.
      if (error) {
        setCloudSyncError(true);
        return;
      }
      if (data) {
        if (levelOrder.includes(data.level as MedicineLevel)) setLevel(data.level as MedicineLevel);
        setStudyHours(data.study_hours);
        setStudyGoal(data.study_goal);
        setFavoriteIds(Array.isArray(data.favorites) ? data.favorites.filter((item): item is string => typeof item === "string") : []);
        setWrongIds(Array.isArray(data.wrong_items) ? data.wrong_items.filter((item): item is string => typeof item === "string") : []);
        setAnswered(data.answered && typeof data.answered === "object" && !Array.isArray(data.answered) ? data.answered as Record<string, boolean> : {});
        const mergedLearning = mergeMedicineLearningStates(
          parseMedicineLearningState(loadMedicineState("learning", emptyMedicineLearningState)),
          parseMedicineLearningState(data.learning_state),
        );
        setLearningState(mergedLearning);
        saveMedicineState("learning", mergedLearning);
        if (typeof data.last_section === "string" && NAV.some((item) => item.id === data.last_section)) setResumeSection(data.last_section as MedicineSection);
        const locallySelectedCase = loadMedicineState("case_id", medicalClinicalCase.id);
        const cloudCaseSteps = data.case_progress && typeof data.case_progress === "object" && !Array.isArray(data.case_progress) ? data.case_progress as Record<string, number> : {};
        const localCaseSteps = loadMedicineState<Record<string, number>>("case_steps", {});
        const mergedCaseSteps = { ...localCaseSteps, ...cloudCaseSteps, [medicalClinicalCase.id]: cloudCaseSteps[medicalClinicalCase.id] ?? (Number(data.case_step) || 0) };
        setCaseProgress(mergedCaseSteps);
        const savedStep = mergedCaseSteps[locallySelectedCase] || 0;
        const savedCase = medicalClinicalCases.find((item) => item.id === locallySelectedCase) ?? medicalClinicalCase;
        setCaseStep(Math.min(Math.max(savedStep, 0), savedCase.steps.length));
      }
      setCloudReady(true);
    }
    void hydrate().catch(() => { if (active) setCloudSyncError(true); });
    return () => { active = false; };
  }, [userId, loadMedicineState, saveMedicineState]);

  useEffect(() => {
    if (user?.id !== userId || !cloudReady) return;
    writer.schedule({
        user_id: userId,
        level,
        study_hours: studyHours,
        study_goal: studyGoal,
        favorites: favoriteIds,
        answered,
        wrong_items: wrongIds,
        case_step: Math.min(5, Math.max(0, caseProgress[medicalClinicalCase.id] ?? 0)),
        learning_state: learningState as unknown as Json,
        case_progress: caseProgress as unknown as Json,
        last_section: section === "home" ? resumeSection : section,
        content_version: "MED-2026.08.26",
    });
  }, [answered, caseProgress, cloudReady, favoriteIds, learningState, level, resumeSection, section, studyGoal, studyHours, user?.id, userId, writer, wrongIds]);

  useEffect(() => {
    setCaseProgress((current) => {
      const next = { ...current, [activeClinicalCase.id]: caseStep };
      saveMedicineState("case_steps", next);
      return next;
    });
  }, [activeClinicalCase.id, caseStep, saveMedicineState]);

  useEffect(() => {
    if (!wrongIds.length) return;
    setLearningState((current) => {
      let next = current;
      wrongIds.forEach((legacyId) => {
        const isStructure = legacyId.startsWith("structure:");
        const structureId = isStructure ? legacyId.slice("structure:".length) : "";
        const reviewId = isStructure ? legacyId : `question:${legacyId}`;
        if (next.items[reviewId]) return;
        const structure = anatomyStructures.find((item) => item.id === structureId);
        const question = medicalQuestions.find((item) => item.id === legacyId);
        next = registerMedicineAttempt(next, {
          id: reviewId,
          label: structure?.name ?? question?.prompt ?? "Atividade anterior",
          category: isStructure ? "anatomia" : "questoes",
          competency: isStructure ? "anatomia" : "fisiologia",
          sourceSection: isStructure ? "practice" : "questions",
          correct: false,
        });
      });
      if (next !== current) saveMedicineState("learning", next);
      return next;
    });
  }, [wrongIds, saveMedicineState]);

  const recordLearning = (input: { id: string; label: string; category: MedicineReviewCategory; competency: MedicineCompetency; sourceSection: MedicineSection; correct: boolean }) => {
    setLearningState((current) => {
      const next = registerMedicineAttempt(current, input);
      saveMedicineState("learning", next);
      return next;
    });
  };

  const go = (next: MedicineSection, options: { reviewId?:string } = {}) => {
    if(next==="desk"||next==="notebook"){navigate(SECTION_PATHS[next]);return;}
    if(RETIRED[next]){setMobileNav(false);navigate(RETIRED[next]!);return;}
    void warmMedicineSection(next);
    if (next === "practice" && section !== "practice") {
      const randomStructure = randomPracticeStructure(practicePool, practiceStructure.id);
      if (randomStructure) setPracticeStructure(randomStructure);
      setPracticeInput("");
      setPracticeResult(null);
    }
    if (next !== "questions") { setPinned(null); setAnswer(null); }
    setSection(next);
    if (next !== "home") { setResumeSection(next); saveMedicineState("last_section", next); }

    setMobileNav(false);
    navigate(SECTION_PATHS[next],{state:options.reviewId?{reviewId:options.reviewId}:null});
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  /** Entra no atlas 3D já numa cena. A tela só troca quando o endereço chega: assim a cena abre com o que ele pede. */
  const openScene = (href: string) => {
    void warmMedicineSection("atlas3d");
    setResumeSection("atlas3d");
    saveMedicineState("last_section", "atlas3d");
    setMobileNav(false);
    navigate(href);
    window.scrollTo({ top: 0 });
  };
  /** Do atlas 2D ou do estudo por sistemas para a mesma estrutura no boneco 3D. */
  const open3D = (structureId: string) => openScene(structureHref(structureId));
  const sendToNotebook = (context: MedicalNotebookContext) => {
    if(!saveMedicineState("notebook_context", {...context,origin:NAV.find(item=>item.id===context.section)?.label})){toast.error("Não foi possível guardar a seleção.");return;}
    navigate("/notebooks?origem=medicina");
  };
  /** Do corpo 3D a pessoa segue explorando: a peça espera pelo caderno, com as outras. */
  const sendPiece = (piece: Parameters<typeof sendPieceToNotebook>[1]) => {
    const total = sendPieceToNotebook(userId, piece);
    if (!total) { toast.error("Não foi possível guardar a peça."); return; }
    toast.success(`${piece.label}: guardado para o caderno`, {
      description: total > 1 ? `${total} peças esperando, todas para a mesma página.` : undefined,
      action: { label: "Abrir caderno", onClick: () => navigate("/notebooks?origem=medicina") },
    });
  };
  const create3DCard = (card: Parameters<typeof saveAtlas3DCard>[1]) => {
    const result = saveAtlas3DCard(userId, card);
    if (result === "saved") toast.success("Cartão salvo em Meus cartões.");
    else if (result === "duplicate") toast.info("Você já tem este cartão.");
    else toast.error(result === "full" ? "Você já tem 100 cartões com foto. Apague alguns para criar outros." : "Não foi possível salvar o cartão.");
  };
  const updateLevel = (next: MedicineLevel) => {
    if (next === level) return;
    setLevel(next);
    saveMedicineState("level", next);
    toast.success(`${next} ativado`, { description: medicineLevelProfiles[next].focus });
  };
  const openFlora = (prompt?: string) => {
    const sectionLabel = NAV.find((item) => item.id === section)?.label ?? "Medicina";
    setFloraPrompt(prompt ?? `Estou estudando ${sectionLabel} no nível ${level}. Explique esta tela com clareza e com base nas fontes do módulo. Sinalize limites; não invente dados nem faça diagnóstico.`);
    setFloraMounted(true);
    setFloraOpen(true);
  };
  const toggleFavorite = (id: string) => {
    const next = favoriteIds.includes(id) ? favoriteIds.filter((item) => item !== id) : [...favoriteIds, id];
    setFavoriteIds(next); saveMedicineState("favorites", next);
  };
  const submitAnswer = (option: number) => {
    setPinned(currentQuestion);
    setAnswer(option);
    const correct = option === currentQuestion.answer;
    const nextAnswered = { ...answered, [currentQuestion.id]: correct };
    setAnswered(nextAnswered); saveMedicineState("answered", nextAnswered);
    const nextWrong = correct ? wrongIds.filter((id) => id !== currentQuestion.id) : Array.from(new Set([...wrongIds, currentQuestion.id]));
    setWrongIds(nextWrong); saveMedicineState("wrong", nextWrong);
    recordLearning({ id: `question:${currentQuestion.id}`, label: currentQuestion.prompt, category: "questoes", competency: currentQuestion.type==="Caso clínico"?"raciocinio-clinico":"fisiologia", sourceSection: "questions", correct });
  };
  const hasSyncError = cloudSyncError && Boolean(session);
  return (
    <div className={`med-app ${focusMode ? "med-focus" : ""} ${section !== "atlas3d" ? "med-with-bar med-touch-common" : ""}`}>
      <header className="med-header">
        <button className="med-back" onClick={() => navigate("/")} aria-label="Voltar ao Flora Study"><ArrowLeft /></button>
        <button className="med-brand" onClick={() => go("home")} aria-label="Abrir início de Medicina"><span><HeartPulse /></span><div><strong>Flora Medicina</strong><small>Área médica</small></div></button>
        <div className="med-header-context"><span>Ambiente educacional</span><strong>{NAV.find((item) => item.id === section)?.label}</strong></div>
        <div className="med-header-actions">
          <button className={`med-focus-toggle ${focusMode ? "active" : ""}`} onClick={() => setFocusMode((value) => !value)} aria-label={focusMode ? "Sair do modo foco" : "Entrar no modo foco"}><PanelLeftClose /></button>
          <button className="med-flora-button" onClick={() => openFlora()} title={`Estudar ${NAV.find((item) => item.id === section)?.label ?? "Medicina"} com a Flora`}><Sparkles /><span>Flora IA</span></button>
          <div className="med-level-chip" title={levelProfile.focus}><span>Nível</span><select aria-label="Nível de estudo" value={level} onChange={(event) => updateLevel(event.target.value as MedicineLevel)}>{levelOrder.map((item) => <option key={item}>{item}</option>)}</select></div>
          <button className={`med-source-status ${hasSyncError ? "sync-error" : ""}`} onClick={() => go("sources")} title={hasSyncError ? "Sincronização indisponível. Confira a conexão e recarregue para tentar novamente." : undefined}><ShieldCheck /> {!session ? "Salvo neste aparelho" : hasSyncError ? "Sincronização pendente" : cloudReady ? "Nuvem conectada" : "Consultando progresso"}</button>
          {section !== "atlas3d" && <button className="med-tablet-theme" onClick={() => setTheme(night ? "light" : "dark")} aria-label={night ? "Usar tema claro" : "Usar tema escuro"}>{night ? <Sun /> : <Moon />}</button>}
          <button className={`med-menu-button ${section === "atlas3d" ? "" : "med-menu-phone"}`} onClick={() => setMobileNav((value) => !value)} aria-label={mobileNav ? "Fechar navegação" : "Abrir navegação"} aria-expanded={mobileNav} aria-controls="medicine-navigation">{mobileNav ? <X /> : <Menu />}</button>
        </div>
      </header>

      <div className="med-shell">
        {mobileNav && <button className="med-nav-backdrop" aria-label="Fechar navegação" onClick={() => setMobileNav(false)} />}
        <aside id="medicine-navigation" className={`med-sidebar ${mobileNav ? "open" : ""}`} aria-label="Navegação da academia médica">
          <div className="med-sidebar-label">MEDICINA <button className="ms-theme" aria-label={night?"Usar tema claro":"Usar tema escuro"} onClick={()=>setTheme(night?"light":"dark")}>{night?<Sun/>:<Moon/>}</button></div>
          <nav className="med-nav-groups">
            {NAV_GROUPS.map((group) => {
              const active = groupFor(section) === group;
              return <div className={`med-nav-group ${active ? "active" : ""}`} key={group.id}>
                <button className="med-nav-hub" aria-current={active?"page":undefined} onClick={()=>go(group.defaultSection)}>
                  <group.Icon/><span>{group.label}</span>{group.id==="practice"&&pendingReviews.length>0&&<b>{pendingReviews.length}</b>}
                </button>
              </div>;
            })}
            <div className="med-nav-group"><button className="med-nav-hub" onClick={() => go("notebook")}><NotebookPen /><span>Caderno</span></button></div>
          </nav>
          <div className="med-safety-mini"><ShieldCheck /><div><strong>Uso educacional</strong><span>Não substitui supervisão, avaliação ou atendimento profissional.</span></div></div>
        </aside>

        <main className="med-main">
        {(groupFor(section)?.id === "anatomy" || (groupFor(section)?.items.length ?? 0) > 1) && <nav className="room-tabs" aria-label="Ferramentas desta área">
         {groupFor(section)?.id==="anatomy"
          ? ANATOMY_SCREENS.map(screen=><button key={screen.id} aria-current={screen.sections.includes(section)?"page":undefined} onClick={()=>go(screen.sections[0])}>{screen.label}</button>)
          : groupFor(section)?.items.map(id=>{
          const entry=NAV.find(item=>item.id===id)!;
          const current=section===id||(id==="exam"&&section==="osce");
          return <button key={id} aria-current={current?"page":undefined} onClick={()=>go(id)}>{entry.label}{id==="review"&&pendingReviews.length>0&&<b className="room-count">{pendingReviews.length}</b>}</button>
         })}
        </nav>}
        {BODY_MODES.some(mode=>mode.id===section) && <nav className="med-body-modes" aria-label="Modos da tela Corpo">
          {BODY_MODES.map(mode=><button key={mode.id} aria-pressed={section===mode.id} onClick={()=>go(mode.id)}>{mode.label}</button>)}
        </nav>}
          {!sectionMediaReady && <div className="med-media-loading" role="status" aria-live="polite"><span><Sparkles /></span><div><strong>Preparando imagens em alta definição</strong><small>Os arquivos originais estão sendo carregados sem compressão nem redução de qualidade.</small></div></div>}
          <Suspense fallback={section === "cards" ? (
            <div className="academic med-study med-cards-loading" role="status" aria-live="polite">
              <header className="ac-heading">
                <div><span className="ac-caption">Revisão espaçada · cada cartão volta no dia certo</span><h1>Cartões</h1></div>
              </header>
              <section className="ac-sheet ms-form">
                <span className="ac-caption">Carregando baralho</span>
                <h2>Preparando seus cartões de revisão…</h2>
                <p>Os cartões de anatomia, patologia, instrumentos e erros de simulados aparecem já já.</p>
              </section>
            </div>
          ) : <div className="med-3d-route-loading"><Sparkles /><strong>Preparando o módulo…</strong><span>Carregando apenas os recursos necessários para esta atividade.</span></div>}>
          {section === "home" && <AcademicHome userId={userId} level={level} hours={studyHours} competencies={competencyProgress}
            pending={pendingReviews.length} go={go} open3D={openScene} resume={last ? { label: last.label, open: () => go(last.id) } : undefined}
            tutor={openFlora} syncFailed={hasSyncError} />}
          {section === "atlas" && <div className="med-section-wrap"><BodyAtlas level={level} activeLayer={activeLayer} onLayerChange={setActiveLayer} selected={selectedStructure} onSelect={setSelectedStructure} onOpen3D={open3D} />{selectedStructure && <div className="med-atlas-actions">{hasPlace(selectedStructure.id) && <button onClick={() => open3D(selectedStructure.id)}><Rotate3D /> Ver no boneco 3D</button>}<button onClick={() => toggleFavorite(selectedStructure.id)}>{favoriteIds.includes(selectedStructure.id) ? <Check /> : <BookOpen />}{favoriteIds.includes(selectedStructure.id) ? "Salva para revisão" : "Salvar para revisão"}</button>{sickOrgan[selectedStructure.id] && <button onClick={() => openScene(`${SECTION_PATHS.atlas3d}?patologia=${sickOrgan[selectedStructure.id]}`)}><Microscope /> Saudável e doente</button>}<button onClick={() => go("questions")}><ListChecks /> Fazer questões</button><button onClick={() => sendToNotebook({ section: "atlas", label: selectedStructure.name, structureId: selectedStructure.id })}><NotebookPen /> Enviar ao Caderno</button><button onClick={() => { const source = medicalSources[selectedStructure.sourceId]; openFlora(`Explique a estrutura anatômica ${selectedStructure.name}${selectedStructure.latin ? ` (${selectedStructure.latin})` : ""}, no nível ${level}. Use como base estes dados revisados do Atlas Flora: região: ${selectedStructure.region}; sistema: ${selectedStructure.system}; descrição: ${selectedStructure.summary}; função: ${selectedStructure.function}${selectedStructure.relations ? `; relações: ${selectedStructure.relations}` : ""}. Fonte indicada: ${source?.organization ?? "fonte científica cadastrada"} — ${source?.title ?? selectedStructure.sourceId}. Se algo não estiver sustentado por esses dados, diga claramente que precisa ser conferido na fonte. Uso exclusivamente educacional; não faça diagnóstico nem prescrição.`); }}><Sparkles /> Explicar com a Flora</button></div>}</div>}
          {section === "atlas3d" && <Suspense fallback={<div className="med-3d-route-loading dark"><Rotate3D /><strong>Carregando o ambiente tridimensional…</strong><span>Preparando iluminação, câmera e estruturas.</span></div>}><Anatomy3DStudio onLearningEvent={(event) => recordLearning({ ...event, category: "anatomia", competency: "anatomia", sourceSection: "atlas3d" })} onSendToNotebook={sendPiece} onCreateCard={create3DCard} /></Suspense>}
          {section === "instruments" && <InstrumentsStudio quizId={reviewKind==="instrument"?reviewTarget:undefined} level={level} onLearningEvent={(event) => recordLearning({ ...event, category: "instrumentos", competency: "instrumentos", sourceSection: "instruments" })} />}
          {section === "systems" && <SystemsSection level={level} onOpenAtlas={(layer, structure) => { setActiveLayer(layer); if (structure) setSelectedStructure(structure); go("atlas"); }} onOpen3D={(structure) => open3D(structure.id)} onOpenQuestions={() => go("questions")} onOpenNotebook={(context) => sendToNotebook({ section: "systems", ...context })} onLearningEvent={(event) => recordLearning({ ...event, category: "questoes", competency: "fisiologia", sourceSection: "systems" })} />}
          {section === "practice" && <PracticeSection level={level} structure={practiceStructure} input={practiceInput} result={practiceResult} onInput={setPracticeInput} onSubmit={() => {
            const normalized = normalizeAnswer(practiceInput);
            const acceptedNames = [...practiceStructure.synonyms, practiceStructure.name, practiceStructure.latin ?? ""].map(normalizeAnswer);
            if (!normalized || practiceResult !== null) return;
            const correct = acceptedNames.includes(normalized);
            setPracticeResult(correct ? "correct" : "wrong");
            const reviewId = `structure:${practiceStructure.id}`;
            const next = correct ? wrongIds.filter((id) => id !== reviewId) : Array.from(new Set([...wrongIds, reviewId]));
            setWrongIds(next); saveMedicineState("wrong", next);
            recordLearning({ id: reviewId, label: practiceStructure.name, category: "anatomia", competency: "anatomia", sourceSection: "practice", correct });
          }} onNext={() => { const randomStructure = randomPracticeStructure(practicePool, practiceStructure.id); if (randomStructure) setPracticeStructure(randomStructure); setPracticeInput(""); setPracticeResult(null); }} />}
          {section === "questions" && <QuestionsSection level={level} question={currentQuestion} index={questionIndex % sessionQuestions.length} total={sessionQuestions.length} answer={answer} wrongCount={reviewQuestions.length} reviewOnly={activeReview} onToggleReview={() => { if (!reviewQuestions.length) { toast.info("Quando você errar uma questão deste nível, ela aparecerá aqui para revisão."); return; } setPinned(null); setReviewOnly((value) => !value); setQuestionIndex(0); setAnswer(null); }} onAnswer={submitAnswer} onNext={() => { setPinned(null); setQuestionIndex((value) => activeReview && !reviewQuestions.includes(currentQuestion) ? value % reviewQuestions.length : value + 1); setAnswer(null); }} />}
          {section === "review" && <ReviewCenterSection items={pendingReviews} competencies={competencyProgress} onOpen={(next, id) => {
            go(next,{reviewId:id});
            if (next === "questions" && id) {
              const item = medicalQuestions.find(q => "question:" + q.id === id);
              if (item) { setPinned(item); setAnswer(null); }
            }
            if (next === "practice" && id) {
              const item = anatomyStructures.find(q => "structure:" + q.id === id);
              if (item) { setPracticeStructure(item); setPracticeResult(null); setPracticeInput(""); }
            }
          }} />}
          {section === "plan" && <StudyPlanSection level={level} hours={studyHours} goal={studyGoal} onHours={setStudyHours} onGoal={setStudyGoal} onStart={() => { if (saveMedicineState("plan", { level, studyHours, studyGoal, createdAt: Date.now() })) toast.success("Plano médico salvo neste dispositivo."); else toast.error("Espaço indisponível no dispositivo."); }} />}
          {section === "sources" && <SourcesSection />}
          {section === "library" && <MedicalLibrary openExam={id=>{const first=medicalQuestions.find(q=>q.id==="laudo-"+id+"-0");if(!first)return;go("questions");setPinned(first);setAnswer(null);}} key={userId} userId={userId} tutor={openFlora} atlas={a=>{setActiveLayer(a.layer);setSelectedStructure(a);go("atlas");}}/>}
          {section === "cards" && <MedicalCards userId={userId}/>}
          {(section === "exam" || section === "osce") && <PracticeLab key={section+userId} level={level} tutor={openFlora} cards={()=>navigate("/medicina/praticar/cartoes?deck=erros")} userId={userId} station={section==="osce"} mode={(station)=>go(station?"osce":"exam")} review={()=>go("review")}
            record={(id,label,correct)=>{
              if(section==="exam"){
                const questionId=id.slice("question:".length);
                setAnswered(old=>{const next={...old,[questionId]:correct};saveMedicineState("answered",next);return next;});
                setWrongIds(old=>{const next=correct?old.filter(x=>x!==questionId):Array.from(new Set([...old,questionId]));saveMedicineState("wrong",next);return next;});
              }
              recordLearning({id,label,correct,...(section==="osce"?{category:"clinica",competency:"raciocinio-clinico",sourceSection:"clinic"}:{category:"questoes",competency:medicalQuestions.find(q=>"question:"+q.id===id)?.type==="Caso clínico"?"raciocinio-clinico":"fisiologia",sourceSection:"questions"})});
            }} />}

          </Suspense>
        </main>
      </div>
      {section !== "atlas3d" && (
        <nav className="med-bottom-nav" aria-label="Navegação principal de Medicina">
          {NAV_GROUPS.map((group) => {
            const active = groupFor(section) === group;
            return (
              <button key={group.id} aria-current={active ? "page" : undefined} onClick={() => go(group.defaultSection)}>
                <group.Icon />
                <span>{group.shortLabel}</span>
                {group.id === "practice" && pendingReviews.length > 0 && <b>{pendingReviews.length}</b>}
              </button>
            );
          })}
          <button className="med-bottom-wide" onClick={() => go("notebook")}><NotebookPen /><span>Caderno</span></button>
        </nav>
      )}
      {floraMounted && <Suspense fallback={null}><FloraChatPanel isOpen={floraOpen} onClose={() => setFloraOpen(false)} initialMessage={floraPrompt} variant="medicine" contextLabel={NAV.find((item) => item.id === section)?.label ?? "Medicina"} /></Suspense>}
    </div>
  );
}

function ReviewCenterSection({ items, competencies, onOpen }: { items: ReturnType<typeof pendingMedicineReviews>; competencies: ReturnType<typeof medicineCompetencyProgress>; onOpen: (section: MedicineSection, id?: string) => void }) {
  const grouped = (Object.keys(medicineReviewCategoryLabels) as MedicineReviewCategory[]).map((category) => ({
    category,
    label: medicineReviewCategoryLabels[category],
    items: items.filter((item) => item.category === category),
  })).filter((group) => group.items.length > 0);

  return <div className="med-page med-review-center">
    <PageHeading eyebrow="Revisão longitudinal" title="Central de revisão" description="Os erros de toda a Medicina entram aqui: anatomia, questões, simulados e instrumentos." />
    <section className="med-review-summary"><div><ListChecks /><span><strong>{items.length}</strong><small>itens pendentes</small></span></div>{competencies.map((item) => <article key={item.competency}><span>{item.label}</span><strong>{item.activities ? item.score + "%" : "—"}</strong><div><i style={{ width: `${item.score}%` }} /></div></article>)}</section>
    {!items.length ? <section className="med-review-empty"><Check /><h2>Nenhuma revisão pendente</h2><p>Continue praticando. Um erro em qualquer módulo aparecerá aqui automaticamente.</p><button onClick={() => onOpen("practice")}>Praticar identificação <ArrowRight /></button></section> : <div className="med-review-groups">{grouped.map((group) => <section key={group.category}><header><div><span>{group.label}</span><strong>{group.items.length}</strong></div><button onClick={() => onOpen(group.items[0].sourceSection as MedicineSection,group.items[0].id)}>Abrir módulo <ArrowRight /></button></header><div>{group.items.map((item) => <article key={item.id}><span><AlertTriangle /></span><div><strong>{item.label}</strong><small>{item.attempts} tentativa(s) · último estudo em {new Date(item.lastAttemptAt).toLocaleDateString("pt-BR")}</small></div><button onClick={() => onOpen(item.sourceSection as MedicineSection, item.id)}>Revisar <ChevronRight /></button></article>)}</div></section>)}</div>}
  </div>;
}

type SystemTab = "overview" | "structures" | "physiology" | "practice";

const systemLevelGuides: Record<MedicineLevel, { title: string; goal: string; question: string }> = {
  Iniciante: { title: "Conhecer as partes", goal: "Ache cada parte, aprenda o nome dela e para que serve.", question: "O que é, onde fica e para que serve?" },
  "Ciclo básico": { title: "Entender como funciona", goal: "Ligue cada parte ao que ela faz, passo a passo.", question: "Que partes trabalham juntas aqui, e em que ordem?" },
  "Ciclo clínico": { title: "Ligar à doença", goal: "Pense no que muda no corpo quando uma destas partes falha.", question: "Se esta parte falhar, o que a pessoa sente?" },
  Internato: { title: "Achar o problema", goal: "Use os achados do caso para descobrir qual parte falhou.", question: "Que dados mostram onde está o problema?" },
  Residência: { title: "Comparar causas", goal: "Compare mecanismos parecidos e o que separa um do outro.", question: "Que causas parecidas preciso comparar?" },
};

/** Sistema do menu → mecanismos do corpo em movimento (mesmas etapas e fontes do atlas 3D). */
const systemMotion: Record<string, string[]> = {
  cardiovascular: ["heart"], respiratory: ["lung"], nervous: ["nerve"], digestive: ["gut"],
  musculoskeletal: ["muscle", "bone"], endocrine: ["endo"], urinary: ["kidney"], immune: ["lymph"],
  integumentary: ["skin"], "special-senses": ["vision"], reproductive: ["repro"],
};
const sceneIcons = { inside: Route, outside: Orbit, zoom: ZoomIn };
const motionHref = (key: string) => `/medicina/anatomia/3d?sistema=${key}&perfil=homem`;

const systemTabs: Array<{ id: SystemTab; label: string; Icon: typeof Activity }> = [
  { id: "overview", label: "Resumo", Icon: Layers },
  { id: "structures", label: "Partes", Icon: MapPin },
  { id: "physiology", label: "Como funciona", Icon: Activity },
  { id: "practice", label: "Treino", Icon: ListChecks },
];

function SystemsSection({ level, onOpenAtlas, onOpen3D, onOpenQuestions, onOpenNotebook, onLearningEvent }: {
  level: MedicineLevel;
  onOpenAtlas: (layer: BodyLayer, structure?: AnatomyStructure) => void;
  onOpen3D: (structure: AnatomyStructure) => void;
  onOpenQuestions: () => void;
  onOpenNotebook: (context: Omit<MedicalNotebookContext, "section">) => void;
  onLearningEvent: (event: { id: string; label: string; correct: boolean }) => void;
}) {
  const [selectedId, setSelectedId] = useState(medicalSystems[0].id);
  const [tab, setTab] = useState<SystemTab>("overview");
  const [structureQuery, setStructureQuery] = useState("");
  const [activeStructureId, setActiveStructureId] = useState("");
  const [questionIndex, setQuestionIndex] = useState(0);
  const [systemAnswer, setSystemAnswer] = useState<number | null>(null);
  const selected = medicalSystems.find((system) => system.id === selectedId) ?? medicalSystems[0];
  const guide = systemLevelGuides[level];
  const systemStructures = useMemo(
    () => selected.atlasStructureIds.map((id) => anatomyStructures.find((structure) => structure.id === id)).filter((structure): structure is AnatomyStructure => Boolean(structure)),
    [selected],
  );
  const filteredStructures = useMemo(() => {
    const normalized = normalizeAnswer(structureQuery);
    if (!normalized) return systemStructures;
    return systemStructures.filter((structure) => normalizeAnswer(`${structure.name} ${structure.latin ?? ""} ${structure.region}`).includes(normalized));
  }, [structureQuery, systemStructures]);
  const systemQuestions = useMemo(() => {
    const candidates = medicalQuestions.filter((question) => selected.questionSystems.includes(question.system));
    const exactLevel = candidates.filter((question) => question.level === level);
    if (exactLevel.length) return exactLevel;
    const targetRank = levelOrder.indexOf(level);
    return [...candidates].sort((a, b) => Math.abs(levelOrder.indexOf(a.level) - targetRank) - Math.abs(levelOrder.indexOf(b.level) - targetRank));
  }, [level, selected]);
  const activeStructure = systemStructures.find((structure) => structure.id === activeStructureId) ?? systemStructures[0];
  const structureView = activeStructure ? preferredAnatomyView(activeStructure) : "anterior";
  const structurePosition = activeStructure ? anatomyPositionFor(activeStructure, structureView) : null;
  const currentQuestion = systemQuestions.length ? systemQuestions[questionIndex % systemQuestions.length] : null;
  const source = medicalSources[selected.sourceId];
  const mechanisms = (systemMotion[selected.id] ?? []).map((key) => motionPrograms.find((program) => program.key === key)).filter((program): program is (typeof motionPrograms)[number] => Boolean(program));
  const navigate = useNavigate();

  useEffect(() => {
    setTab("overview");
    setStructureQuery("");
    setActiveStructureId("");
    setQuestionIndex(0);
    setSystemAnswer(null);
  }, [selectedId]);

  useEffect(() => {
    const selectedIndex = medicalSystems.findIndex((system) => system.id === selected.id);
    const nextSystem = medicalSystems[(selectedIndex + 1) % medicalSystems.length];
    const anatomyPreview = activeStructure ? atlasImageForStructure(activeStructure, structureView) : null;
    const referenceImages = selected.referenceImages?.map((reference) => reference.image) ?? [];
    void preloadMedicalImages([selected.image, ...referenceImages, nextSystem?.image, anatomyPreview], "high");
  }, [activeStructure, selected, structureView]);

  const nextQuestion = () => {
    setQuestionIndex((value) => value + 1);
    setSystemAnswer(null);
  };

  return <div className="med-page med-systems-page">
    <PageHeading eyebrow={`Sistemas do corpo · ${level}`} title="Um sistema de cada vez" description="Escolha um sistema, veja como ele funciona e teste o que aprendeu." />
    <div className="med-systems-layout med-systems-workspace">
      <nav className="med-system-list" aria-label="Sistemas do corpo">
        <div className="med-system-list-heading"><span>{medicalSystems.length} sistemas</span><strong>Escolha um</strong></div>
        {medicalSystems.map((system) => <button key={system.id} onClick={() => setSelectedId(system.id)} className={selected.id === system.id ? "active" : ""} style={{ "--system": system.color } as CSSProperties}><span>{system.name.slice(0, 2)}</span><div><strong>{system.name}</strong><small>{system.description}</small></div><ChevronRight /></button>)}
      </nav>

      <article className="med-system-detail med-system-studio" style={{ "--system": selected.color } as CSSProperties}>
        <section className="med-system-hero">
          <div className="med-system-hero-copy">
            <span className="med-eyebrow">SISTEMA {selected.name.toUpperCase()}</span>
            <h2>{selected.name}</h2>
            <p>{selected.description}</p>
            <div className="med-system-hero-stats">
              <div><strong>{systemStructures.length}</strong><span>partes para ver</span></div>
              <div><strong>{selected.topics.length}</strong><span>temas</span></div>
              <div><strong>{systemQuestions.length}</strong><span>{systemQuestions.length === 1 ? "questão" : "questões"}</span></div>
            </div>
            <div className="med-system-hero-actions">{mechanisms[0] && <button onClick={() => navigate(motionHref(mechanisms[0].key))}><Play /> Ver funcionando em 3D</button>}{systemScenes(selected.id).map(({ kind, label, href }) => { const Icon = sceneIcons[kind]; return <button key={kind} onClick={() => navigate(href)}><Icon /> {label}</button>; })}<button onClick={() => setTab("practice")}>Testar agora <ArrowRight /></button><button onClick={() => onOpenNotebook({ label: `Sistema ${selected.name}`, summary: selected.description, image: selected.image, imageAlt: `Ilustração educacional do sistema ${selected.name}`, sourceId: selected.sourceId })}><NotebookPen /> Enviar ao Caderno</button></div>
          </div>
          <div className="med-system-visual med-system-hero-visual"><img key={selected.image} src={selected.image} alt={`Ilustração educacional do sistema ${selected.name}`} decoding="async" /><span>Desenho para estudo</span></div>
        </section>

        <nav className="med-system-tabs" aria-label="Conteúdo do sistema">
          {systemTabs.map(({ id, label, Icon }) => <button key={id} className={tab === id ? "active" : ""} onClick={() => setTab(id)}><Icon />{label}</button>)}
        </nav>

        <div className="med-system-content">
          {tab === "overview" && <div className="med-system-overview-grid">
            <section className="med-system-learning-map">
              <div className="med-system-section-title"><span className="med-eyebrow">POR ONDE COMEÇAR</span><h3>Três passos</h3><p>Siga na ordem ou vá direto ao que precisa.</p></div>
              <div className="med-system-route">
                <button onClick={() => setTab("structures")}><span>01</span><div><small>PARTES</small><strong>Conhecer cada parte</strong><p>{selected.structures.join(" · ")}</p></div><ChevronRight /></button>
                <button onClick={() => setTab("physiology")}><span>02</span><div><small>COMO FUNCIONA</small><strong>Entender passo a passo</strong><p>{selected.topics.join(" · ")}</p></div><ChevronRight /></button>
                <button onClick={() => setTab("practice")}><span>03</span><div><small>TREINO</small><strong>Responder e conferir</strong><p>Questões com explicação e fonte.</p></div><ChevronRight /></button>
              </div>
            </section>
            <aside className="med-system-level-panel">
              <span className="med-eyebrow">SEU NÍVEL</span><strong>{level}</strong><h3>{guide.title}</h3><p>{guide.goal}</p>
              <div><CircleDot /><span><b>Pense nisto</b>{guide.question}</span></div>
              <small>Para mudar o nível, use o botão no alto da página.</small>
            </aside>
            <section className="med-system-core-grid">
              <div><span><ShieldCheck /></span><p><small>FONTE</small><strong>{source.organization}</strong></p><a href={source.url} target="_blank" rel="noreferrer">Abrir a fonte <ExternalLink /></a></div>
            </section>
            {selected.referenceImages?.length ? <section className="med-system-reference-gallery">
              <header><div><span className="med-eyebrow">OUTROS DESENHOS</span><h3>Veja por outro ângulo</h3><p>Desenhos médicos abertos, com cortes e detalhes.</p></div><span><ShieldCheck /> CC BY 4.0</span></header>
              <div>{selected.referenceImages.map((reference) => {
                const referenceSource = medicalSources[reference.sourceId];
                return <figure key={reference.image}><div><img src={reference.image} alt={reference.alt} loading="lazy" decoding="async" /></div><figcaption><strong>{reference.title}</strong><p>{reference.caption}</p><a href={referenceSource.url} target="_blank" rel="noreferrer">Fonte e licença <ExternalLink /></a></figcaption></figure>;
              })}</div>
            </section> : null}
          </div>}

          {tab === "structures" && <div className="med-system-structure-explorer">
            <aside>
              <div className="med-system-section-title"><span className="med-eyebrow">PARTES</span><h3>Escolha uma parte</h3><p>Toque num nome para ver onde fica.</p></div>
              <label><Search /><input value={structureQuery} onChange={(event) => setStructureQuery(event.target.value)} placeholder="Buscar parte" aria-label="Buscar parte" /></label>
              <div className="med-system-structure-list">{filteredStructures.map((structure) => <button key={structure.id} className={activeStructure?.id === structure.id ? "active" : ""} onClick={() => setActiveStructureId(structure.id)}><span><MapPin /></span><div><strong>{structure.name}</strong><small>{structure.region}</small></div><ChevronRight /></button>)}</div>
              {!filteredStructures.length && <div className="med-system-no-results">Nada encontrado com esse nome.</div>}
            </aside>
            {activeStructure && structurePosition && <article>
              <div className="med-system-anatomy-preview" aria-label={`Ampliação de ${activeStructure.name}`}>
                <div className="med-anatomy-focus-grid" />
                <img key={`${activeStructure.layer}-${structureView}`} src={atlasImageForStructure(activeStructure, structureView)} alt={`Localização anatômica de ${activeStructure.name}`} decoding="async" style={{ height: "280%", left: "50%", top: "50%", transform: `translate(-${structurePosition.x}%, -${structurePosition.y}%)` }} />
                <i /><div><strong>{activeStructure.name}</strong><span>{activeStructure.region} · {structureView === "anterior" ? "de frente" : "de costas"}</span></div>
              </div>
              <div className="med-system-structure-copy"><span className="med-eyebrow">{bodyLayers.find((layer) => layer.id === activeStructure.layer)?.label}</span><h3>{activeStructure.name}</h3>{activeStructure.latin && <em>{activeStructure.latin}</em>}<p>{activeStructure.summary}</p><dl><div><dt>Para que serve</dt><dd>{activeStructure.function}</dd></div>{activeStructure.relations && <div><dt>O que fica perto</dt><dd>{activeStructure.relations}</dd></div>}</dl><div className="med-system-structure-actions"><button type="button" className="primary" onClick={() => onOpenAtlas(activeStructure.layer, activeStructure)}>Abrir no atlas <ArrowRight /></button>{hasPlace(activeStructure.id) && <button type="button" onClick={() => onOpen3D(activeStructure)}><Rotate3D /> Ver no boneco 3D</button>}<button type="button" onClick={() => onOpenNotebook({ label: activeStructure.name, structureId: activeStructure.id })}><NotebookPen /> Caderno</button></div></div>
            </article>}
          </div>}

          {tab === "physiology" && <section className="med-system-physiology">
            {mechanisms.map((program) => <div key={program.key} className="med-system-mechanism">
              <div className="med-system-section-title"><span className="med-eyebrow">PASSO A PASSO</span><h3>{program.phys}</h3><p>Leia aqui e depois veja acontecer no corpo em 3D.</p></div>
              <div className="med-system-flow">{program.cycle.map((step, index) => <article key={step.name}><span>{String(index + 1).padStart(2, "0")}</span><div><small>ETAPA {index + 1}</small><h4>{step.name}</h4><p>{step.info}</p></div></article>)}</div>
              <div className="med-system-mechanism-links"><button onClick={() => navigate(motionHref(program.key))}><Play /> Ver funcionando em 3D</button><a href={`https://openstax.org/books/anatomy-and-physiology-2e/pages/${program.chapter}`} target="_blank" rel="noreferrer">OpenStax · Anatomia e Fisiologia 2e <ExternalLink /></a></div>
            </div>)}
            <div className="med-system-physiology-footer"><div><Brain /><span><strong>Agora sem olhar</strong>Conte os passos com suas palavras. Onde travar, volte e releia.</span></div><button onClick={() => setTab("practice")}>Ir para o treino <ArrowRight /></button></div>
          </section>}

          {tab === "practice" && <section className="med-system-practice">
            <div className="med-system-section-title"><span className="med-eyebrow">TREINO · {level}</span><h3>Responda antes de reler</h3><p>Tentar lembrar ajuda a guardar. Se não houver questão do seu nível, aparece a mais próxima.</p></div>
            {currentQuestion ? <article className="med-system-question">
              <div className="med-question-meta"><span>{currentQuestion.level}</span><span>{currentQuestion.system}</span><span>{currentQuestion.type}</span></div>
              <h4>{currentQuestion.prompt}</h4>
              <div className="med-options">{currentQuestion.options.map((option, optionIndex) => { const state = systemAnswer === null ? "" : optionIndex === currentQuestion.answer ? "correct" : optionIndex === systemAnswer ? "wrong" : "muted"; return <button key={option} className={state} onClick={() => { if (systemAnswer !== null) return; setSystemAnswer(optionIndex); onLearningEvent({ id: `system:${currentQuestion.id}`, label: `${selected.name} · ${currentQuestion.prompt}`, correct: optionIndex === currentQuestion.answer }); }}><b>{String.fromCharCode(65 + optionIndex)}</b><span>{option}</span>{state === "correct" && <Check />}{state === "wrong" && <X />}</button>; })}</div>
              {systemAnswer !== null && <div className="med-explanation"><Sparkles /><div><strong>{systemAnswer === currentQuestion.answer ? "Certo!" : "Ainda não. Veja por quê:"}</strong><p>{currentQuestion.explanation}</p><a href={medicalSources[currentQuestion.sourceId].url} target="_blank" rel="noreferrer">Conferir fonte <ExternalLink /></a></div></div>}
              <footer><span>Questão {questionIndex % systemQuestions.length + 1} de {systemQuestions.length}</span><div><button type="button" className="secondary" onClick={onOpenQuestions}>Abrir banco completo</button><button type="button" className="primary" disabled={systemAnswer === null} onClick={nextQuestion}>Próxima <ArrowRight /></button></div></footer>
            </article> : <div className="med-system-no-results">Ainda não há questão deste sistema.</div>}
          </section>}
        </div>
      </article>
    </div>
  </div>;
}

function PracticeSection({ level, structure, input, result, onInput, onSubmit, onNext }: { level: MedicineLevel; structure: AnatomyStructure; input: string; result: "correct" | "wrong" | null; onInput: (value: string) => void; onSubmit: () => void; onNext: () => void }) {
  const modelView = preferredAnatomyView(structure);
  const modelImage = atlasImageForStructure(structure, modelView);
  const markerPosition = anatomyPositionFor(structure, modelView) ?? { x: 50, y: 50 };
  const [visualZoom, setVisualZoom] = useState(2.2);
  const [visualPan, setVisualPan] = useState({ x: 0, y: 0 });
  const [panning, setPanning] = useState(false);
  const [clueRevealed, setClueRevealed] = useState(false);
  const modelRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ pointerId: number; x: number; y: number } | null>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const fingersRef = useRef(new Map<number, { x: number; y: number }>());
  const pinchRef = useRef<{ gap: number; zoom: number; pan: { x: number; y: number } } | null>(null);
  const rank = levelOrder.indexOf(level);
  const profile = medicineLevelProfiles[level];
  const layerName = bodyLayers.find((layer) => layer.id === structure.layer)?.label ?? structure.layer;
  const clue = rank === 0 ? `Camada ${layerName} · começa com “${structure.name.charAt(0)}”` : rank === 1 ? `Camada anatômica: ${layerName}` : "Observe a estrutura destacada e informe o nome anatômico.";
  const eyebrow = rank <= 2 ? `REGIÃO: ${structure.region}` : rank === 3 ? `CAMADA: ${layerName}` : "IDENTIFICAÇÃO AVANÇADA · SEM PISTAS";

  const focusMarker = (targetZoom = Math.max(visualZoom, 2.2)) => {
    const width = modelRef.current?.clientWidth ?? 293;
    const height = modelRef.current?.clientHeight ?? 520;
    setVisualZoom(targetZoom);
    setVisualPan({
      x: -((markerPosition.x / 100) - .5) * width * targetZoom,
      y: -((markerPosition.y / 100) - .5) * height * targetZoom,
    });
  };

  const changeVisualZoom = (delta: number) => {
    const nextZoom = Math.min(5, Math.max(1, Number((visualZoom + delta).toFixed(2))));
    const ratio = nextZoom / visualZoom;
    setVisualZoom(nextZoom);
    setVisualPan((current) => ({ x: current.x * ratio, y: current.y * ratio }));
  };

  // A roda precisa de um ouvinte direto para a página não rolar junto.
  const wheelRef = useRef(changeVisualZoom);
  wheelRef.current = changeVisualZoom;
  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const onWheel = (event: WheelEvent) => { event.preventDefault(); wheelRef.current(event.deltaY < 0 ? .25 : -.25); };
    viewport.addEventListener("wheel", onWheel, { passive: false });
    return () => viewport.removeEventListener("wheel", onWheel);
  }, []);

  const liftFinger = (event: ReactPointerEvent<HTMLDivElement>) => {
    fingersRef.current.delete(event.pointerId);
    pinchRef.current = null;
    dragRef.current = null;
    setPanning(false);
  };

  useEffect(() => {
    setClueRevealed(false);
    void preloadMedicalImages([modelImage], "high");
    const frame = window.requestAnimationFrame(() => {
      const width = modelRef.current?.clientWidth ?? 293;
      const height = modelRef.current?.clientHeight ?? 520;
      const targetZoom = 2.2;
      setVisualZoom(targetZoom);
      setVisualPan({
        x: -((markerPosition.x / 100) - .5) * width * targetZoom,
        y: -((markerPosition.y / 100) - .5) * height * targetZoom,
      });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [markerPosition.x, markerPosition.y, modelImage, structure.id]);

  return <div className="med-page"><PageHeading eyebrow={`Aprendizado ativo · ${level}`} title="Identificação anatômica" description={profile.practiceDescription} />
    <div className="med-practice-card"><div className="med-practice-visual"><div className="pulse-ring"/>
      <div className="med-practice-zoom-controls">
        <button onClick={() => changeVisualZoom(-.35)} aria-label="Diminuir zoom da identificação"><ZoomOut /></button>
        <strong>{Math.round(visualZoom * 100)}%</strong>
        <button onClick={() => changeVisualZoom(.35)} aria-label="Aumentar zoom da identificação"><ZoomIn /></button>
        <button className="wide" onClick={() => focusMarker()}><Focus /> Focar ponto</button>
        <button className="wide" onClick={() => { setVisualZoom(1); setVisualPan({ x: 0, y: 0 }); }}><RotateCcw /> Corpo inteiro</button>
      </div>
      <div
        className={`med-practice-viewport ${panning ? "is-panning" : ""}`}
        ref={viewportRef}
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          event.preventDefault();
          event.currentTarget.setPointerCapture(event.pointerId);
          fingersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
          dragRef.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
          pinchRef.current = fingersRef.current.size === 2 ? { gap: fingerSpread(fingersRef.current.values()).gap, zoom: visualZoom, pan: visualPan } : null;
          setPanning(true);
        }}
        onPointerMove={(event) => {
          const fingers = fingersRef.current, pinch = pinchRef.current;
          if (fingers.has(event.pointerId)) fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
          if (pinch && fingers.size === 2) {
            const next = Math.min(5, Math.max(1, pinch.zoom * fingerSpread(fingers.values()).gap / pinch.gap)), ratio = next / pinch.zoom;
            setVisualZoom(next);
            setVisualPan({ x: pinch.pan.x * ratio, y: pinch.pan.y * ratio });
            return;
          }
          const drag = dragRef.current;
          if (!drag || drag.pointerId !== event.pointerId) return;
          const deltaX = event.clientX - drag.x;
          const deltaY = event.clientY - drag.y;
          drag.x = event.clientX;
          drag.y = event.clientY;
          const limitX = event.currentTarget.clientWidth * visualZoom;
          const limitY = event.currentTarget.clientHeight * visualZoom;
          setVisualPan((current) => ({
            x: Math.min(limitX, Math.max(-limitX, current.x + deltaX)),
            y: Math.min(limitY, Math.max(-limitY, current.y + deltaY)),
          }));
        }}
        onPointerUp={liftFinger}
        onPointerCancel={liftFinger}
        onLostPointerCapture={liftFinger}
        aria-label="Imagem anatômica ampliável; arraste para navegar"
      >
        <div ref={modelRef} className="med-practice-model" style={{ transform: `translate3d(${visualPan.x}px, ${visualPan.y}px, 0) scale(${visualZoom})` }}><img key={`${structure.layer}-${modelView}`} src={modelImage} alt={`Modelo anatômico educacional em vista ${modelView}`} decoding="async" draggable={false} /><i style={{ left: `${markerPosition.x}%`, top: `${markerPosition.y}%` } as CSSProperties}/></div>
      </div>
      <div className="med-practice-drag-help">Arraste para mover · roda ou dois dedos para aproximar</div><small>Desenho para estudo</small></div><div className="med-practice-prompt"><span className="med-eyebrow">{eyebrow}</span><h2>Qual é esta estrutura?</h2>{result ? <p>{structure.summary}</p> : <button type="button" className={`med-practice-clue ${clueRevealed ? "revealed" : ""}`} onClick={() => setClueRevealed(true)} aria-expanded={clueRevealed}><span>{clue}</span><b>{clueRevealed ? <><EyeOff /> Dica revelada</> : <><Eye /> Revelar dica</>}</b></button>}<div className="med-answer-box"><input value={input} onChange={(event) => onInput(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") onSubmit(); }} placeholder="Digite o nome da estrutura" disabled={result !== null}/>{result === null ? <button onClick={onSubmit}>Responder</button> : <button onClick={onNext}>Próxima <ArrowRight /></button>}</div>{result && <div className={`med-feedback ${result}`}><span>{result === "correct" ? <Check /> : <X />}</span><div><strong>{result === "correct" ? "Resposta correta" : `Resposta: ${structure.name}`}</strong><p><b>Função:</b> {structure.function}</p><p><b>Próximas:</b> {structure.nearby.length ? structure.nearby.join(", ") : "consulte a fonte anatômica"}</p></div></div>}</div></div>
  </div>;
}

function QuestionsSection({ level, question, index, total, answer, wrongCount, reviewOnly, onToggleReview, onAnswer, onNext }: { level: MedicineLevel; question: typeof medicalQuestions[number]; index: number; total: number; answer: number | null; wrongCount: number; reviewOnly: boolean; onToggleReview: () => void; onAnswer: (value: number) => void; onNext: () => void }) {
  return <div className="med-page"><PageHeading eyebrow={`Banco médico · ${level}`} title="Questões com explicação e fonte" description={medicineLevelProfiles[level].questionDescription} />
    <div className="med-question-layout"><aside><div><strong>{wrongCount}</strong><span>para revisar</span></div><div><strong>{index + 1}/{total}</strong><span>sessão atual</span></div><button className={reviewOnly ? "active" : ""} disabled={!reviewOnly && wrongCount === 0} onClick={onToggleReview}>{reviewOnly ? "Ver sessão normal" : wrongCount > 0 ? "Revisar meus erros" : "Sem erros para revisar"}</button></aside><article className="med-question-card"><div className="med-question-meta"><span>{question.level}</span><span>{question.system}</span><span>{question.type}</span><span>Questão Flora · fonte na explicação</span></div><h2>{question.prompt}</h2><div className="med-options">{question.options.map((option, optionIndex) => { const state = answer === null ? "" : optionIndex === question.answer ? "correct" : optionIndex === answer ? "wrong" : "muted"; return <button key={option} className={state} onClick={() => answer === null && onAnswer(optionIndex)}><b>{String.fromCharCode(65 + optionIndex)}</b><span>{option}</span>{state === "correct" && <Check />}{state === "wrong" && <X />}</button>; })}</div>{answer !== null && <div className="med-explanation"><Sparkles/><div><strong>Explicação</strong><p>{question.explanation}</p><a href={medicalSources[question.sourceId].url} target="_blank" rel="noreferrer">Fonte usada <ExternalLink /></a></div></div>}<footer><span>Questão {index + 1}</span><button disabled={answer === null} onClick={onNext}>Próxima <ArrowRight /></button></footer></article></div>
  </div>;
}

function StudyPlanSection({ level, hours, goal, onHours, onGoal, onStart }: { level: MedicineLevel; hours: number; goal: string; onHours: (value: number) => void; onGoal: (value: string) => void; onStart: () => void }) {
  const profile = medicineLevelProfiles[level];
  const cycle = profile.cycle;
  return <div className="med-page"><PageHeading eyebrow={`Plano adaptativo · ${level}`} title="Seu ciclo médico" description={`${profile.title}: ${profile.focus}. A distribuição é educacional e não substitui o currículo da instituição.`} /><div className="med-plan-grid"><section><label>Objetivo principal<input maxLength={240} value={goal} onChange={(event) => onGoal(event.target.value)} /></label><label>Horas disponíveis por semana<div className="med-range"><input type="range" min="2" max="40" value={hours} onChange={(event) => onHours(Number(event.target.value))}/><strong>{hours}h</strong></div></label><label>Nível atual<div className="med-static-field">{level} · {profile.title}</div></label><button onClick={onStart}>Salvar meu plano <Check /></button></section><article><span className="med-eyebrow">CICLO RECOMENDADO PARA {level}</span><h2>{cycle.length} {cycle.length === 1 ? "bloco" : "blocos"} por semana</h2><div className="med-cycle">{cycle.map((item, index) => <div key={item}><span>{index + 1}</span><div><strong>{item}</strong><small>{Math.max(20, Math.round((hours * 60) / cycle.length))} min sugeridos</small></div></div>)}</div></article></div>
  </div>;
}

function SourcesSection() {
  const { user, session } = useAuth();
  const [report, setReport] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const submitReport = async () => {
    if (report.trim().length < 12) { toast.info("Descreva a estrutura, tela e o possível problema."); return; }
    if (!user) return;
    setSubmitting(true);
    const { error } = await supabase.from("medicine_content_reports").insert({ user_id: user.id, description: report.trim(), content_version: "MED-2026.08.26" });
    setSubmitting(false);
    if (error) { toast.error("Não foi possível registrar agora. Seu texto foi mantido para tentar novamente."); return; }
    setReport("");
    toast.success("Sinalização registrada para revisão editorial.");
  };
  const auditItems = [
    ["Idioma da interface", "Português do Brasil"],
    ["Terminologia", "Português + latim anatômico identificado"],
    ["Cobertura do atlas", `${anatomyStructures.length} estruturas catalogadas`],
    ["Rastreabilidade", `${Object.keys(medicalSources).length} fontes identificadas`],
  ];
  return <div className="med-page"><PageHeading eyebrow="Governança clínica" title="Fontes, limites e revisão" description="Toda afirmação educacional aponta para uma referência identificável. A data mostra quando a fonte foi conferida; a revisão médica aparece separada e, quando ausente, consta como pendente." /><div className="med-safety-hero"><ShieldCheck/><div><h2>Segurança antes de velocidade</h2><p>O módulo não diagnostica, não prescreve e não processa casos de pacientes reais. Conteúdo com incerteza deve ser sinalizado e revisado antes da publicação.</p><span>Versão editorial MED-2026.08.26</span></div></div><div className="med-content-audit" aria-label="Resumo da auditoria editorial">{auditItems.map(([label, value]) => <article key={label}><Check/><span><small>{label}</small><strong>{value}</strong></span></article>)}</div><div className="med-source-grid">{Object.entries(medicalSources).map(([id, source]) => <article key={id}><span>{sourceReviewLabel(source)}</span><h3>{source.title}</h3><p>{source.organization}</p>{source.license && <small>{source.license}</small>}{source.attribution && <small>{source.attribution === "Access for free at openstax.org." ? "Acesso gratuito em openstax.org." : source.attribution}</small>}<a href={source.url} target="_blank" rel="noreferrer">Abrir fonte <ExternalLink /></a></article>)}</div><div className="med-governance"><h3>Regras editoriais do módulo</h3>{["Separar conteúdo educacional de orientação individual", "Exigir fonte e data de revisão para cada estrutura", "Usar modelos anatômicos validados e licenciados", "Manter nomes latinos identificados, sem misturá-los ao texto em português", "Registrar correções e manter histórico de versões", "Não incluir dados identificáveis em simulações clínicas"].map((rule) => <div key={rule}><Check />{rule}</div>)}</div><div className="med-report-card"><div><span className="med-eyebrow">VIGILÂNCIA DO CONTEÚDO</span><h3>Sinalizar possível erro</h3><p>Informe a tela, a estrutura e o ponto que precisa ser conferido. Não inclua dados de pacientes.</p></div><textarea value={report} onChange={(event) => setReport(event.target.value)} placeholder="Ex.: Atlas › Coração — conferir a descrição de…"/><button onClick={() => void submitReport()} disabled={submitting}>{submitting ? "Registrando…" : "Enviar para revisão"} {!submitting && <ArrowRight />}</button></div></div>;
}

function PageHeading({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return <header className="med-page-heading"><span className="med-eyebrow">{eyebrow}</span><h1>{title}</h1><p>{description}</p></header>;
}
