import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, Compass, ExternalLink, Info, Maximize2, Move, Rotate3D, RotateCcw, Search, Volume2, X, ZoomIn, ZoomOut } from "lucide-react";
import { hasPlace } from "./atlasPlaces";
import { BodyDirectionsBanner, BodyDirectionsOverlay, BodyDirectionsPanel, useBodyDirections } from "./BodyDirections";
import { atlasCoordinateAtReticle, fingerSpread, findAtlasSnapTarget, preserveAtlasSnapPan, zoomAroundPoint } from "@/lib/anatomyAtlasNavigation";
import { preloadMedicalImages } from "@/lib/medicineMedia";
import {
  anatomyPositionFor,
  anatomyStructures,
  atlasBodyProfileForStructure,
  atlasImageFor,
  atlasCoverageByLayer,
  bodyLayers,
  medicineLevelProfiles,
  medicalSources,
  preferredAnatomyView,
  structureMatchesAtlasBodyProfile,
  type AnatomyStructure,
  type AtlasBodyProfile,
  type AtlasView,
  type BodyLayer,
  type MedicineLevel,
} from "@/lib/medicineData";

interface BodyAtlasProps {
  level: MedicineLevel;
  activeLayer: BodyLayer;
  onLayerChange: (layer: BodyLayer) => void;
  selected: AnatomyStructure | null;
  onSelect: (structure: AnatomyStructure) => void;
  onOpen3D?: (structureId: string) => void;
}

/** Como dizer cada vista a quem está começando. */
const viewLabel: Record<AtlasView, string> = { anterior: "de frente", posterior: "de costas" };
const otherView = (view: AtlasView): AtlasView => view === "anterior" ? "posterior" : "anterior";
const behindNote = "Este desenho não mostra esta parte. O ponto marca o lugar dela.";
const levelOrder: MedicineLevel[] = ["Iniciante", "Ciclo básico", "Ciclo clínico", "Internato", "Residência"];

// O corpo inteiro precisa apresentar primeiro estruturas com grande extensão
// anatômica. Detalhes pequenos entram conforme o zoom aumenta, em vez de
// substituírem ossos longos, grandes músculos, troncos vasculares e órgãos.
const primaryAtlasStructureIds = new Set([
  // Superfície
  "skin", "scalp", "sternal-region", "abdominal-region", "dorsal-region", "brachial-region", "antebrachial-region",
  "palmar-region", "gluteal-region", "femoral-region", "patellar-region", "crural-region", "sural-region", "plantar-region",
  // Músculos
  "deltoid", "trapezius", "pectoralis-major", "rectus-abdominis", "external-oblique", "latissimus-dorsi", "erector-spinae",
  "biceps-brachii", "triceps-brachii", "gluteus-maximus", "gluteus-medius", "rectus-femoris", "biceps-femoris",
  "tibialis-anterior", "gastrocnemius", "soleus",
  // Esqueleto
  "frontal-bone", "parietal-bone", "temporal-bone", "occipital-bone", "mandible", "clavicle", "scapula", "sternum",
  "rib-1", "humerus", "radius", "ulna", "hip-bone", "sacrum", "femur", "patella", "tibia", "fibula", "calcaneus",
  // Vasos
  "aorta", "pulmonary-trunk", "pulmonary-arteries", "pulmonary-veins", "ascending-aorta", "aortic-arch", "thoracic-aorta",
  "abdominal-aorta", "common-carotid-artery", "subclavian-artery", "brachial-artery", "radial-artery", "ulnar-artery",
  "superior-vena-cava", "inferior-vena-cava", "internal-jugular-vein", "hepatic-portal-vein", "femoral-artery", "femoral-vein",
  "anterior-tibial-artery", "posterior-tibial-artery", "great-saphenous-vein",
  // Nervos
  "sciatic", "cerebrum", "cerebellum", "brainstem", "spinal-cord", "vagus-nerve", "brachial-plexus", "lumbar-plexus",
  "sacral-plexus", "median-nerve", "ulnar-nerve", "radial-nerve", "femoral-nerve", "tibial-nerve", "common-fibular-nerve",
  // Órgãos
  "brain", "heart", "lungs", "liver", "kidneys", "eyes", "tongue", "pharynx", "larynx", "thyroid-gland", "trachea",
  "main-bronchi", "diaphragm", "stomach", "pancreas", "spleen", "duodenum", "jejunum", "ileum", "ascending-colon",
  "transverse-colon", "descending-colon", "urinary-bladder", "uterus", "testes",
]);

const fineAtlasStructurePattern = /(?:^|\b)(?:c[1-7]|t(?:[1-9]|1[0-2])|l[1-5]|s[1-5]|co[1-4]|costela|falange|metacarp|metatars|carp|tars|valva|ramo|ducto|glândula|linfonodo|epitélio|retina|córnea|íris|cristalino|alvéolo|bronquíolo|nervo .*\([ivx]+\))/iu;
const maxAtlasZoom = 3;
const fineAtlasStructureIds = new Set(["malleus", "incus", "stapes", "lacrimal-bone", "inferior-nasal-concha", "vomer", "taste-buds"]);

export function atlasStructureDisplayPriority(structure: AnatomyStructure) {
  if (primaryAtlasStructureIds.has(structure.id)) return 0;
  if (fineAtlasStructureIds.has(structure.id) || fineAtlasStructurePattern.test(`${structure.id} ${structure.name}`)) return 2;
  return 1;
}

export function atlasPinLimitForZoom(baseLimit: number, total: number, zoom: number) {
  if (total <= baseLimit) return total;
  const progress = Math.min(1, Math.max(0, (zoom - 1) / 0.5));
  const easedProgress = Math.pow(progress, 1.25);
  return Math.min(total, Math.max(baseLimit, Math.round(baseLimit + (total - baseLimit) * easedProgress)));
}

export const minAtlasPinGapPx = 26;

export interface AtlasPinSpacing {
  position: (structure: AnatomyStructure) => { x: number; y: number } | null;
  width: number;
  height: number;
  minGap?: number;
}

export function atlasCanvasStructures(
  structures: AnatomyStructure[],
  pinLimit: number,
  revealAll: boolean,
  hidden: (structure: AnatomyStructure) => boolean = () => false,
  spacing?: AtlasPinSpacing,
) {
  if (revealAll) return structures;
  const checkGap = Boolean(spacing && spacing.width > 0 && spacing.height > 0);
  if (!checkGap && structures.length <= pinLimit) return structures;
  const ranked = structures
    .map((structure, index) => ({ structure, index, priority: atlasStructureDisplayPriority(structure) + (hidden(structure) ? 3 : 0) }))
    .sort((a, b) => a.priority - b.priority || a.index - b.index);
  const limit = Math.max(pinLimit, 1);
  if (!checkGap || !spacing) return ranked.slice(0, limit).map(({ structure }) => structure);

  // Separa pontos empilhados (rosto, pescoço…): só o mais importante aparece até aproximar.
  const minGap = spacing.minGap ?? minAtlasPinGapPx;
  const kept: Array<{ structure: AnatomyStructure; px: number; py: number }> = [];
  for (const { structure } of ranked) {
    if (kept.length >= limit) break;
    const pos = spacing.position(structure);
    if (!pos) continue;
    const px = (pos.x / 100) * spacing.width;
    const py = (pos.y / 100) * spacing.height;
    if (kept.some((item) => Math.hypot(px - item.px, py - item.py) < minGap)) continue;
    kept.push({ structure, px, py });
  }
  return kept.map(({ structure }) => structure);
}

export function BodyAtlas({ level, activeLayer, onLayerChange, selected, onSelect, onOpen3D }: BodyAtlasProps) {
  const [bodyProfile, setBodyProfile] = useState<AtlasBodyProfile>("male");
  const [zoom, setZoom] = useState(1);
  const [atlasPan, setAtlasPan] = useState({ x: 0, y: 0 });
  const [isAtlasPanning, setIsAtlasPanning] = useState(false);
  const [view, setView] = useState<AtlasView>("anterior");
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState<{ structure: AnatomyStructure; view: AtlasView } | null>(null);
  const [detailZoom, setDetailZoom] = useState(3);
  const [detailPan, setDetailPan] = useState({ x: 0, y: 0 });
  const [isDetailPanning, setIsDetailPanning] = useState(false);
  const [snapCandidate, setSnapCandidate] = useState<AnatomyStructure | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [loadedAtlasImage, setLoadedAtlasImage] = useState<string | null>(null);
  const [failedAtlasImage, setFailedAtlasImage] = useState<string | null>(null);
  const [viewportSize, setViewportSize] = useState({ width: 0, height: 0 });
  const directions = useBodyDirections();
  const layerListRef = useRef<HTMLDivElement | null>(null);
  const hasScrolledActiveLayerRef = useRef(false);
  const detailDragRef = useRef<{ pointerId: number; x: number; y: number } | null>(null);
  const detailPanRef = useRef({ x: 0, y: 0 });
  const detailImageRef = useRef<HTMLImageElement | null>(null);
  const detailImageMaskRef = useRef<{ src: string; context: CanvasRenderingContext2D; width: number; height: number } | null>(null);
  const atlasStageRef = useRef<HTMLDivElement | null>(null);
  const atlasViewportRef = useRef<HTMLDivElement | null>(null);
  const atlasPanRef = useRef({ x: 0, y: 0 });
  const atlasDragRef = useRef<{ pointerId: number; x: number; y: number; panX: number; panY: number; on: boolean } | null>(null);
  const zoomRef = useRef(1);
  const fingersRef = useRef(new Map<number, { x: number; y: number }>());
  const pinchRef = useRef<{ gap: number; zoom: number; pan: { x: number; y: number }; anchor: { x: number; y: number } } | null>(null);
  /** Depois de arrastar ou pinçar por cima de um ponto, o toque não escolhe esse ponto. */
  const draggedRef = useRef(false);
  const detailFingersRef = useRef(new Map<number, { x: number; y: number }>());
  const detailPinchRef = useRef<{ gap: number; zoom: number } | null>(null);
  const structuresInLayer = useMemo(
    () => anatomyStructures.filter((item) => item.layer === activeLayer && structureMatchesBodyProfile(item, bodyProfile)),
    [activeLayer, bodyProfile],
  );
  const placeOf = useCallback((structure: AnatomyStructure, atView: AtlasView) => anatomyPositionFor(structure, atView, bodyProfile), [bodyProfile]);
  const selectedInProfile = selected && structureMatchesBodyProfile(selected, bodyProfile) ? selected : null;
  const visibleStructures = useMemo(
    () => structuresInLayer.filter((item) => placeOf(item, view)),
    [placeOf, structuresInLayer, view],
  );
  const filteredStructures = useMemo(() => {
    const term = normalizeSearch(query);
    return term ? searchStructures(visibleStructures, term) : visibleStructures;
  }, [query, visibleStructures]);
  // O que a busca acha nas outras camadas, na outra vista ou no outro corpo.
  const elsewhere = useMemo(() => {
    const term = normalizeSearch(query);
    if (term.length < 3) return [];
    const here = new Set(filteredStructures.map((structure) => structure.id));
    return searchStructures(anatomyStructures.filter((structure) => !here.has(structure.id)), term).slice(0, 8);
  }, [query, filteredStructures]);
  const atlasImage = atlasImageFor(activeLayer, view, bodyProfile);
  const atlasImageStatus = failedAtlasImage === atlasImage ? "error" : loadedAtlasImage === atlasImage ? "ready" : "loading";
  const levelProfile = medicineLevelProfiles[level];
  const levelRank = levelOrder.indexOf(level);
  const activeCoverage = atlasCoverageByLayer[activeLayer];
  const canvasPinLimit = [18, 26, 36, 48, 60][Math.max(levelRank, 0)];
  const pinSpacing = useMemo<AtlasPinSpacing | undefined>(
    () => viewportSize.width > 0 && viewportSize.height > 0
      ? { position: (structure) => placeOf(structure, view), width: viewportSize.width * zoom, height: viewportSize.height * zoom }
      : undefined,
    [placeOf, view, viewportSize.height, viewportSize.width, zoom],
  );
  const layerStatistics = useMemo(() => new Map(bodyLayers.map((layer) => {
    const catalogued = anatomyStructures.filter((structure) => structure.layer === layer.id && structureMatchesBodyProfile(structure, bodyProfile));
    const inCurrentView = catalogued.filter((structure) => placeOf(structure, view));
    const candidates = layer.id === activeLayer ? filteredStructures : inCurrentView;
    const revealAll = layer.id === activeLayer && Boolean(query.trim());
    const zoomPinLimit = atlasPinLimitForZoom(canvasPinLimit, candidates.length, zoom);
    return [layer.id, {
      catalogued: catalogued.length,
      inCurrentView: inCurrentView.length,
      displayed: atlasCanvasStructures(candidates, zoomPinLimit, revealAll, (structure) => !!placeOf(structure, view)?.hidden, pinSpacing).length,
    }];
  })), [activeLayer, bodyProfile, canvasPinLimit, filteredStructures, pinSpacing, placeOf, query, view, zoom]);
  const canvasStructures = useMemo(() => {
    const zoomPinLimit = atlasPinLimitForZoom(canvasPinLimit, filteredStructures.length, zoom);
    return atlasCanvasStructures(filteredStructures, zoomPinLimit, Boolean(query.trim()), (structure) => !!placeOf(structure, view)?.hidden, pinSpacing);
  }, [canvasPinLimit, filteredStructures, pinSpacing, placeOf, query, view, zoom]);
  const selectedPlace = selectedInProfile && placeOf(selectedInProfile, view);
  const pinCounterScale = 1 / zoom;
  const pinVisualScale = Math.max(0.74, 1 - Math.max(0, zoom - 1) * 0.5);

  const constrainAtlasPan = useCallback((candidate: { x: number; y: number }, atZoom: number) => {
    const viewport = atlasViewportRef.current;
    const viewportWidth = viewport?.clientWidth || 400;
    const viewportHeight = viewport?.clientHeight || 700;
    const maxX = Math.max(0, viewportWidth * (atZoom - 1) / 2);
    // O Atlas amplia a partir dos pés (transform-origin 50% 100%). Assim,
    // o eixo vertical vai de 0 até o excedente ampliado, sem expor vazio.
    const maxY = Math.max(0, viewportHeight * (atZoom - 1));
    return {
      x: Math.round(Math.min(maxX, Math.max(-maxX, candidate.x)) * 100) / 100,
      y: Math.round(Math.min(maxY, Math.max(0, candidate.y)) * 100) / 100,
    };
  }, []);

  const applyAtlasPan = useCallback((candidate: { x: number; y: number }, atZoom = zoomRef.current) => {
    const next = constrainAtlasPan(candidate, atZoom);
    atlasPanRef.current = next;
    setAtlasPan(next);
  }, [constrainAtlasPan]);

  /** Ponto da tela medido a partir da origem da ampliação, que são os pés do desenho. */
  const atlasAnchor = useCallback((at?: { x: number; y: number }) => {
    const stage = atlasStageRef.current, viewport = atlasViewportRef.current;
    if (!stage || !viewport) return { x: 0, y: 0 };
    const box = stage.getBoundingClientRect();
    return {
      x: (at ? at.x - box.left : box.width / 2) - viewport.offsetLeft - viewport.offsetWidth / 2,
      y: (at ? at.y - box.top : box.height / 2) - viewport.offsetTop - viewport.offsetHeight,
    };
  }, []);

  /** Amplia sem tirar do lugar o que está sob o mouse. Sem posição, vale o meio do quadro. */
  const zoomAtlas = useCallback((wanted: number, at?: { x: number; y: number }) => {
    const next = Number(Math.min(maxAtlasZoom, Math.max(0.8, wanted)).toFixed(4));
    applyAtlasPan(zoomAroundPoint({ pan: atlasPanRef.current, zoom: zoomRef.current, next, anchor: atlasAnchor(at) }), next);
    zoomRef.current = next;
    setZoom(next);
  }, [applyAtlasPan, atlasAnchor]);

  // Mede o desenho na tela para afastar pontos que ficariam empilhados.
  useLayoutEffect(() => {
    const viewport = atlasViewportRef.current;
    if (!viewport) return;
    const measure = () => {
      const width = viewport.clientWidth;
      const height = viewport.clientHeight;
      setViewportSize((prev) => (prev.width === width && prev.height === height ? prev : { width, height }));
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const stage = atlasStageRef.current;
    if (!stage) return;
    const handleWheel = (event: WheelEvent) => {
      if (event.deltaY === 0) return;
      event.preventDefault();
      event.stopPropagation();
      const from = zoomRef.current;
      // Roda do mouse anda em passos. Touchpad manda muitos passos pequenos.
      const wanted = Math.abs(event.deltaY) < 40
        ? from * Math.exp(-event.deltaY * (event.ctrlKey ? 0.01 : 0.003))
        : from + (event.deltaY < 0 ? 1 : -1) * (from >= 1.5 ? 0.2 : 0.1);
      zoomAtlas(wanted, { x: event.clientX, y: event.clientY });
    };
    stage.addEventListener("wheel", handleWheel, { passive: false });
    return () => stage.removeEventListener("wheel", handleWheel);
  }, [zoomAtlas]);

  const beginAtlasPan = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button > 0 || (event.target as HTMLElement).closest("a, input, .med-atlas-stage-controls")) return;
    const stage = event.currentTarget, here = { x: event.clientX, y: event.clientY };
    draggedRef.current = false;
    if (event.pointerType === "touch") {
      if (event.isPrimary) fingersRef.current.clear();
      fingersRef.current.set(event.pointerId, here);
      if (fingersRef.current.size === 2) {
        const { gap, ...middle } = fingerSpread(fingersRef.current.values());
        pinchRef.current = { gap, zoom: zoomRef.current, pan: atlasPanRef.current, anchor: atlasAnchor(middle) };
        atlasDragRef.current = null;
        draggedRef.current = true;
        for (const id of fingersRef.current.keys()) stage.setPointerCapture?.(id);
        setIsAtlasPanning(true);
        return;
      }
    }
    if (zoomRef.current <= 1 || pinchRef.current) return;
    // Em cima de um ponto, só vira arraste depois de andar um pouco: um toque parado escolhe o ponto.
    const on = !(event.target as HTMLElement).closest("button");
    atlasDragRef.current = { pointerId: event.pointerId, ...here, panX: atlasPanRef.current.x, panY: atlasPanRef.current.y, on };
    if (!on) return;
    event.preventDefault();
    stage.setPointerCapture?.(event.pointerId);
    setIsAtlasPanning(true);
  };

  const moveAtlasPan = (event: ReactPointerEvent<HTMLDivElement>) => {
    const pinch = pinchRef.current;
    if (fingersRef.current.has(event.pointerId)) fingersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pinch) {
      if (fingersRef.current.size !== 2) return;
      const { gap, ...middle } = fingerSpread(fingersRef.current.values());
      const next = Number(Math.min(maxAtlasZoom, Math.max(Math.min(1, pinch.zoom), pinch.zoom * gap / pinch.gap)).toFixed(4));
      const still = zoomAroundPoint({ pan: pinch.pan, zoom: pinch.zoom, next, anchor: pinch.anchor });
      const moved = atlasAnchor(middle);
      applyAtlasPan({ x: still.x + moved.x - pinch.anchor.x, y: still.y + moved.y - pinch.anchor.y }, next);
      zoomRef.current = next;
      setZoom(next);
      return;
    }
    const drag = atlasDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    if (!drag.on) {
      if (Math.hypot(dx, dy) < 8) return;
      drag.on = draggedRef.current = true;
      event.currentTarget.setPointerCapture?.(event.pointerId);
      setIsAtlasPanning(true);
    }
    event.preventDefault();
    applyAtlasPan({ x: drag.panX + dx, y: drag.panY + dy });
  };

  const endAtlasPan = (event: ReactPointerEvent<HTMLDivElement>) => {
    const wasFinger = fingersRef.current.delete(event.pointerId);
    if (pinchRef.current && wasFinger) {
      pinchRef.current = null;
      // Ficou um dedo: ele segue arrastando dali.
      const [left] = fingersRef.current;
      atlasDragRef.current = left && zoomRef.current > 1 ? { pointerId: left[0], ...left[1], panX: atlasPanRef.current.x, panY: atlasPanRef.current.y, on: true } : null;
      if (!atlasDragRef.current) setIsAtlasPanning(false);
      return;
    }
    if (atlasDragRef.current?.pointerId !== event.pointerId) return;
    event.currentTarget.releasePointerCapture?.(event.pointerId);
    atlasDragRef.current = null;
    setIsAtlasPanning(false);
  };

  useEffect(() => {
    if (selected?.layer !== activeLayer) {
      const next = structuresInLayer.find((structure) => placeOf(structure, view)) ?? structuresInLayer[0];
      if (next) onSelect(next);
    } else if (!structureMatchesBodyProfile(selected, bodyProfile)) {
      setBodyProfile(atlasBodyProfileForStructure(selected));
    } else if (!placeOf(selected, view)) {
      // Veio de outra página uma parte que só aparece do outro lado: o corpo vira.
      setView(preferredAnatomyView(selected, bodyProfile));
    }
  }, [activeLayer, bodyProfile, onSelect, placeOf, selected, structuresInLayer, view]);

  useEffect(() => {
    const otherView: AtlasView = view === "anterior" ? "posterior" : "anterior";
    void preloadMedicalImages([
      atlasImage,
      atlasImageFor(activeLayer, otherView, bodyProfile),
      activeLayer === "organs" ? atlasImageFor(activeLayer, view, bodyProfile === "male" ? "female" : "male") : null,
    ], "high");
  }, [activeLayer, atlasImage, bodyProfile, view]);

  useEffect(() => {
    if (!focused) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setFocused(null);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [focused]);

  // A camada ligada fica sempre inteira à vista na faixa que rola de lado.
  useEffect(() => {
    const list = layerListRef.current;
    if (!list) return;
    const reveal = (smooth: boolean) => {
      const button = list.querySelector<HTMLButtonElement>("button.active");
      if (!button) return;
      const box = list.getBoundingClientRect(), pill = button.getBoundingClientRect(), pad = 28;
      const move = pill.left < box.left + pad ? pill.left - box.left - pad : pill.right > box.right - pad ? pill.right - box.right + pad : 0;
      if (Math.abs(move) < 1) return;
      if (smooth && typeof list.scrollTo === "function") list.scrollTo({ left: list.scrollLeft + move, behavior: "smooth" });
      else list.scrollLeft += move;
    };
    reveal(hasScrolledActiveLayerRef.current);
    hasScrolledActiveLayerRef.current = true;
    if (typeof ResizeObserver === "undefined") return;
    // A letra do site chega depois e alarga as pílulas: sem isto a última ficava cortada no celular.
    let settled = false;
    const observer = new ResizeObserver(() => {
      if (settled) reveal(false);
      settled = true;
    });
    observer.observe(list);
    for (const pill of Array.from(list.children)) observer.observe(pill);
    return () => observer.disconnect();
  }, [activeLayer]);

  useEffect(() => {
    if (focused || !sheetOpen) return;
    const closeSheetOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSheetOpen(false);
    };
    window.addEventListener("keydown", closeSheetOnEscape);
    return () => window.removeEventListener("keydown", closeSheetOnEscape);
  }, [focused, sheetOpen]);

  /** Com o desenho ampliado, traz para o meio do quadro a parte escolhida na lista. */
  const centerOn = (structure: AnatomyStructure, atView: AtlasView) => {
    const position = placeOf(structure, atView), viewport = atlasViewportRef.current;
    if (!position || !viewport || zoomRef.current <= 1) return;
    const middle = atlasAnchor();
    applyAtlasPan({
      x: middle.x - zoomRef.current * (position.x / 100 - 0.5) * viewport.offsetWidth,
      y: middle.y - zoomRef.current * (position.y / 100 - 1) * viewport.offsetHeight,
    });
  };

  const selectStructure = (structure: AnatomyStructure) => {
    onSelect(structure);
    setSheetOpen(true);
  };

  const selectLayer = (layer: BodyLayer) => {
    setFocused(null);
    setSheetOpen(false);
    onLayerChange(layer);
    setQuery("");
    const structures = anatomyStructures.filter((item) => item.layer === layer && structureMatchesBodyProfile(item, bodyProfile));
    const firstStructure = structures.find((item) => placeOf(item, view)) ?? structures[0];
    if (firstStructure) onSelect(firstStructure);
  };

  const changeView = () => {
    setFocused(null);
    setSheetOpen(false);
    // De costas, o lado troca: assim o mesmo braço continua no quadro.
    applyAtlasPan({ x: -atlasPanRef.current.x, y: atlasPanRef.current.y });
    const nextView = otherView(view);
    setView(nextView);
    const selectedIsVisible = selectedInProfile?.layer === activeLayer && placeOf(selectedInProfile, nextView);
    if (!selectedIsVisible) {
      const firstVisible = structuresInLayer.find((item) => placeOf(item, nextView));
      if (firstVisible) onSelect(firstVisible);
    }
  };

  const openElsewhere = (structure: AnatomyStructure) => {
    const nextView = placeOf(structure, view) ? view : preferredAnatomyView(structure, bodyProfile);
    setFocused(null);
    if (!structureMatchesBodyProfile(structure, bodyProfile)) setBodyProfile(atlasBodyProfileForStructure(structure));
    if (structure.layer !== activeLayer) onLayerChange(structure.layer);
    setView(nextView);
    setQuery("");
    selectStructure(structure);
    centerOn(structure, nextView);
  };

  const changeBodyProfile = (profile: AtlasBodyProfile) => {
    setBodyProfile(profile);
    setQuery("");
    setFocused(null);
    setSheetOpen(false);
    const next = anatomyStructures.find((structure) => structure.layer === activeLayer && structureMatchesBodyProfile(structure, profile) && anatomyPositionFor(structure, view, profile));
    if (next) onSelect(next);
  };

  const openDetail = (structure: AnatomyStructure, requestedView: AtlasView = view) => {
    const detailView = placeOf(structure, requestedView) ? requestedView : preferredAnatomyView(structure, bodyProfile);
    onSelect(structure);
    setSheetOpen(false);
    setDetailZoom(3);
    detailFingersRef.current.clear();
    detailPinchRef.current = null;
    detailPanRef.current = { x: 0, y: 0 };
    setDetailPan({ x: 0, y: 0 });
    setSnapCandidate(structure);
    setFocused({ structure, view: detailView });
  };

  const navigateDetail = useCallback((direction: -1 | 1) => {
    if (!focused) return;
    const structures = anatomyStructures.filter((structure) => structure.layer === focused.structure.layer && structureMatchesBodyProfile(structure, bodyProfile) && placeOf(structure, focused.view));
    const currentIndex = structures.findIndex((structure) => structure.id === focused.structure.id);
    const nextIndex = (Math.max(currentIndex, 0) + direction + structures.length) % structures.length;
    const nextStructure = structures[nextIndex];
    onSelect(nextStructure);
    setDetailZoom(3);
    detailPanRef.current = { x: 0, y: 0 };
    setDetailPan({ x: 0, y: 0 });
    setSnapCandidate(nextStructure);
    setFocused({ structure: nextStructure, view: focused.view });
  }, [bodyProfile, focused, onSelect, placeOf]);

  useEffect(() => {
    if (!focused) return;
    const navigateWithKeyboard = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.matches("input, textarea, select, [contenteditable='true']")) return;
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        navigateDetail(event.key === "ArrowLeft" ? -1 : 1);
      }
      if (event.key === "Home") {
        event.preventDefault();
        detailPanRef.current = { x: 0, y: 0 };
        setDetailPan({ x: 0, y: 0 });
        setDetailZoom(3);
        setSnapCandidate(focused.structure);
      }
    };
    window.addEventListener("keydown", navigateWithKeyboard);
    return () => window.removeEventListener("keydown", navigateWithKeyboard);
  }, [focused, navigateDetail]);

  const changeDetailView = () => {
    if (!focused) return;
    const nextView: AtlasView = focused.view === "anterior" ? "posterior" : "anterior";
    if (!placeOf(focused.structure, nextView)) return;
    setDetailZoom(3);
    detailPanRef.current = { x: 0, y: 0 };
    setDetailPan({ x: 0, y: 0 });
    setSnapCandidate(focused.structure);
    setFocused({ ...focused, view: nextView });
  };

  const resetDetailViewport = () => {
    setDetailZoom(3);
    detailPanRef.current = { x: 0, y: 0 };
    setDetailPan({ x: 0, y: 0 });
    setSnapCandidate(focused?.structure ?? null);
  };

  const focusedPosition = focused ? placeOf(focused.structure, focused.view) : null;
  const focusedLayer = focused ? bodyLayers.find((layer) => layer.id === focused.structure.layer) : null;
  const otherDetailView = focused && otherView(focused.view);
  const canChangeDetailView = Boolean(focused && otherDetailView && placeOf(focused.structure, otherDetailView));
  const focused3DStructureId = focused && hasPlace(focused.structure.id) ? focused.structure.id : null;

  const isDetailArtworkAt = (point: { x: number; y: number }) => {
    const image = detailImageRef.current;
    if (!image?.complete || image.naturalWidth <= 0 || image.naturalHeight <= 0) return false;
    if (point.x < 0 || point.x > 100 || point.y < 0 || point.y > 100) return false;

    const src = image.currentSrc || image.src;
    let mask = detailImageMaskRef.current;
    if (!mask || mask.src !== src || mask.width !== image.naturalWidth || mask.height !== image.naturalHeight) {
      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) return false;
      try {
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
      } catch {
        return false;
      }
      mask = { src, context, width: canvas.width, height: canvas.height };
      detailImageMaskRef.current = mask;
    }

    const centerX = Math.round((point.x / 100) * (mask.width - 1));
    const centerY = Math.round((point.y / 100) * (mask.height - 1));
    // A amostra acompanha a área visual do alvo, não apenas o pixel central.
    // Isso preserva o nome em estruturas curvas ou estreitas durante o arrasto.
    const radiusX = Math.max(3, Math.round(mask.width * .012));
    const radiusY = Math.max(3, Math.round(mask.height * .012));
    const left = Math.max(0, centerX - radiusX);
    const top = Math.max(0, centerY - radiusY);
    const width = Math.min(mask.width - left, radiusX * 2 + 1);
    const height = Math.min(mask.height - top, radiusY * 2 + 1);

    try {
      const pixels = mask.context.getImageData(left, top, width, height).data;
      for (let index = 3; index < pixels.length; index += 4) {
        if (pixels[index] >= 48) return true;
      }
    } catch {
      return false;
    }
    return false;
  };

  const findDetailSnapCandidate = (pan: { x: number; y: number }) => {
    if (!focused || !focusedPosition || !detailImageRef.current) return null;
    const imageSize = { width: detailImageRef.current.offsetWidth, height: detailImageRef.current.offsetHeight };
    const points = anatomyStructures.flatMap((structure) => {
      if (structure.layer !== focused.structure.layer || !structureMatchesBodyProfile(structure, bodyProfile)) return [];
      const position = placeOf(structure, focused.view);
      return position ? [{ ...position, id: structure.id, structure }] : [];
    });
    const reticlePoint = atlasCoordinateAtReticle({
      focusedPoint: { id: focused.structure.id, ...focusedPosition },
      pan,
      imageSize,
    });
    const reticleIsOnArtwork = Boolean(reticlePoint && isDetailArtworkAt(reticlePoint));
    return findAtlasSnapTarget({
      points,
      focusedPoint: { id: focused.structure.id, ...focusedPosition },
      pan,
      imageSize,
      threshold: reticleIsOnArtwork ? Number.POSITIVE_INFINITY : 68,
    })?.structure ?? null;
  };

  const snapDetailToClosest = () => {
    if (!focused || !focusedPosition || !detailImageRef.current) return;
    const target = findDetailSnapCandidate(detailPanRef.current);
    setSnapCandidate(target);
    if (!target) return;
    const targetPosition = placeOf(target, focused.view);
    if (!targetPosition) return;
    const image = detailImageRef.current;
    const preservedPan = preserveAtlasSnapPan({
      pan: detailPanRef.current,
      fromPoint: { id: focused.structure.id, ...focusedPosition },
      toPoint: { id: target.id, ...targetPosition },
      imageSize: { width: image.offsetWidth, height: image.offsetHeight },
    });
    onSelect(target);
    detailPanRef.current = preservedPan;
    setDetailPan(preservedPan);
    setFocused({ structure: target, view: focused.view });
    window.requestAnimationFrame(() => window.requestAnimationFrame(() => {
      detailPanRef.current = { x: 0, y: 0 };
      setDetailPan({ x: 0, y: 0 });
    }));
  };

  const sheetAtTop = Boolean(selectedPlace && selectedPlace.y > 56);
  const leftSide = view === "anterior" ? { full: "Direita", short: "Dir." } : { full: "Esquerda", short: "Esq." };
  const rightSide = view === "anterior" ? { full: "Esquerda", short: "Esq." } : { full: "Direita", short: "Dir." };

  return <>
    <section className={`med-atlas-shell${directions.open ? " is-directions-open" : ""}`} aria-label="Atlas anatômico visual interativo">
      <div className="med-atlas-topbar">
        <span className="med-eyebrow">Atlas em desenho</span>
        <span className="med-atlas-title-sep" aria-hidden="true">/</span>
        <h2>O corpo, camada por camada</h2>
      </div>

      <details className="med-atlas-level-context" aria-live="polite" title={`${levelProfile.title} — ${levelProfile.atlasDescription}`}>
        <summary>
          <span>{level}</span>
          <strong>{levelProfile.title}</strong>
        </summary>
        <small>{levelProfile.atlasDescription} Escolha uma camada e toque num ponto ou num nome para saber o que é.</small>
      </details>

      <nav className="med-layer-strip" aria-label="Camadas do corpo">
        <div ref={layerListRef} className="med-layer-list">
          {bodyLayers.map((layer) => {
            const statistics = layerStatistics.get(layer.id)!;
            return <button
              key={layer.id}
              type="button"
              className={activeLayer === layer.id ? "active" : ""}
              aria-pressed={activeLayer === layer.id}
              title={`${layer.description} — ${statistics.inCurrentView} partes ${viewLabel[view]}, ${statistics.catalogued} no total`}
              onClick={() => selectLayer(layer.id)}
            >
              <span className="dot" style={{ background: layer.color }} />
              <span className="med-layer-name">{layer.label}</span>
              <b aria-label={`${statistics.inCurrentView} partes ${viewLabel[view]}`}>
                <strong>{statistics.inCurrentView}</strong>
                <span className="sr-only" aria-label={`${statistics.displayed} estruturas visíveis na imagem`} />
              </b>
            </button>;
          })}
        </div>
      </nav>

      <div className="med-atlas-body">
        {directions.open && <BodyDirectionsBanner />}
        <div className="med-layer-rail" aria-label="Lista de partes do corpo">
          <label className="med-atlas-search">
            <Search />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar: joelho…" aria-label="Buscar uma parte do corpo" />
            {query && <button type="button" onClick={() => setQuery("")} aria-label="Limpar a busca"><X /></button>}
          </label>
          <div className="med-atlas-index">
            <div className="med-atlas-index-meta" aria-live="polite"><strong>{filteredStructures.length}</strong><span>{query.trim() ? "nesta camada" : `partes ${viewLabel[view]}`}</span></div>
            <div className="med-atlas-structure-list">
              {filteredStructures.map((structure) => (
                <button key={structure.id} type="button" className={selectedInProfile?.id === structure.id ? "active" : ""} onClick={() => { selectStructure(structure); centerOn(structure, view); }}>
                  <span>{structure.name}</span><small>{structure.region}</small>
                </button>
              ))}
              {!!elsewhere.length && <p>Em outras camadas</p>}
              {elsewhere.map((structure) => (
                <button key={structure.id} type="button" onClick={() => openElsewhere(structure)}>
                  <span>{structure.name}</span><small>{bodyLayers.find((layer) => layer.id === structure.layer)?.label}</small>
                </button>
              ))}
              {!filteredStructures.length && !elsewhere.length && <p>Nada encontrado com esse nome.</p>}
            </div>
          </div>
        </div>

        <div
          ref={atlasStageRef}
          className={`med-body-stage is-${atlasImageStatus}${zoom > 1 ? " is-pannable" : ""}${isAtlasPanning ? " is-panning" : ""}`}
          onPointerDown={beginAtlasPan}
          onPointerMove={moveAtlasPan}
          onPointerUp={endAtlasPan}
          onPointerCancel={endAtlasPan}
          onClickCapture={(event) => {
            if (!draggedRef.current) return;
            draggedRef.current = false;
            event.stopPropagation();
          }}
          aria-label="Imagem anatômica interativa; use a roda do mouse para controlar o zoom, ou dois dedos no celular, e arraste para navegar"
        >
          <div className="med-scan-grid" />
          <div className="med-atlas-stage-controls">
            <div className="med-atlas-controls" role="group" aria-label="Controles do desenho">
              <button type="button" onClick={() => zoomAtlas(zoomRef.current + 0.25)} title="Aumentar zoom"><ZoomIn /><span>Aproximar</span></button>
              <span className="med-atlas-zoom-badge" aria-live="polite">{Math.round(zoom * 100)}%</span>
              <button type="button" onClick={() => zoomAtlas(zoomRef.current - 0.25)} title="Diminuir zoom"><ZoomOut /><span>Afastar</span></button>
              <button type="button" className="wide" onClick={changeView}><RotateCcw /><span>Ver {viewLabel[otherView(view)]}</span></button>
              <button
                type="button"
                className={`wide bd-toggle${directions.open ? " active" : ""}`}
                aria-pressed={directions.open}
                onClick={() => { setFocused(null); setSheetOpen(false); directions.toggle(); }}
              >
                <Compass /><span>Posições</span>
              </button>
            </div>
            {activeLayer === "organs" && (
              <div className="med-atlas-profile-options" role="group" aria-label="Escolher anatomia masculina ou feminina">
                <button
                  type="button"
                  className={bodyProfile === "male" ? "active" : ""}
                  onClick={() => changeBodyProfile("male")}
                  aria-label="Homem"
                  title="Homem — Muda os órgãos genitais do desenho."
                  aria-pressed={bodyProfile === "male"}
                >
                  <span aria-hidden="true">♂</span>
                  <span>Homem</span>
                </button>
                <button
                  type="button"
                  className={bodyProfile === "female" ? "active" : ""}
                  onClick={() => changeBodyProfile("female")}
                  aria-label="Mulher"
                  title="Mulher — O intestino fica transparente embaixo, para aparecerem o útero, as tubas e os ovários."
                  aria-pressed={bodyProfile === "female"}
                >
                  <span aria-hidden="true">♀</span>
                  <span>Mulher</span>
                </button>
              </div>
            )}
          </div>
          {atlasImageStatus !== "ready" && <div className={`med-atlas-image-status ${atlasImageStatus}`} role="status" aria-live="polite">
            {atlasImageStatus === "error" ? <><Info /><strong>Não foi possível carregar o desenho.</strong><span>Recarregue a página para tentar novamente.</span></> : <><span className="med-atlas-loader" /><strong>Carregando o desenho</strong></>}
          </div>}
          <div ref={atlasViewportRef} className="med-body-viewport" style={{ transform: `translate3d(${atlasPan.x}px, ${atlasPan.y}px, 0) scale(${zoom})` }}>
            <img
              key={atlasImage}
              className="med-body-image"
              src={atlasImage}
              alt={activeLayer === "organs"
                ? `Ilustração educacional do corpo humano ${bodyProfile === "female" ? "feminino" : "masculino"}, vista ${view}, camada ${activeLayer}`
                : `Ilustração educacional de referência adulta, vista ${view}, camada ${activeLayer}`}
              decoding="async"
              loading="eager"
              onLoad={() => {
                setFailedAtlasImage(null);
                setLoadedAtlasImage(atlasImage);
              }}
              onError={() => setFailedAtlasImage(atlasImage)}
              draggable={false}
            />
            {!directions.open && canvasStructures.map((structure) => {
              const position = placeOf(structure, view);
              if (!position) return null;
              return <button
                key={structure.id}
                type="button"
                className={`med-anatomy-pin${selectedInProfile?.id === structure.id ? " active" : ""}${position.hidden ? " behind" : ""}${position.y < 10 ? " label-below" : ""}`}
                style={{
                  left: `${position.x}%`,
                  top: `${position.y}%`,
                  "--atlas-pin-counter-scale": pinCounterScale,
                  "--atlas-pin-visual-scale": pinVisualScale,
                } as CSSProperties}
                onClick={() => selectStructure(structure)}
                aria-label={`Selecionar ${structure.name}`}
                data-label={structure.name}
              ><span /></button>;
            })}
            {directions.open && <BodyDirectionsOverlay state={directions.state} view={view} zoom={zoom} />}
          </div>
          {activeLayer === "muscular" && <div className="med-atlas-halves" aria-hidden="true">{view === "anterior" ? <><span>Músculos de fora</span><span>Músculos de dentro</span></> : <><span>Músculos de dentro</span><span>Músculos de fora</span></>}</div>}
          <span className="med-atlas-image-note">{[
            zoom > 1 && "Arraste para mover",
            canvasStructures.length < filteredStructures.length && `${canvasStructures.length} de ${filteredStructures.length} pontos`,
            zoom < maxAtlasZoom && canvasStructures.length < filteredStructures.length && "aproxime para ver mais",
            activeLayer === "organs" && bodyProfile === "female" && "intestino transparente embaixo, para aparecerem o útero, as tubas e os ovários",
          ].filter(Boolean).join(" · ") || "Desenho para estudo"}</span>
          <div className="med-orientation" title="Direita e esquerda são as da pessoa desenhada, não as suas."><span className="med-orientation-side"><span className="full">{leftSide.full}</span><span className="short" aria-hidden="true">{leftSide.short}</span></span><strong>{viewLabel[view].toUpperCase()}</strong><span className="med-orientation-side"><span className="full">{rightSide.full}</span><span className="short" aria-hidden="true">{rightSide.short}</span></span></div>
        </div>

        {directions.open && (
          <BodyDirectionsPanel
            state={directions.state}
            view={view}
            onSelectTab={directions.setTab}
            onSelectDirection={directions.setDirection}
            onSelectPlane={directions.setPlane}
          />
        )}

        <aside className={`med-structure-panel${sheetOpen ? " is-sheet-open" : ""}${sheetAtTop ? " is-sheet-top" : ""}`} aria-label="Explicação da parte escolhida">
          {selectedInProfile ? <>
            <div className="med-structure-panel-head">
              <span className="med-eyebrow">{selectedInProfile.region}</span>
              <button type="button" className="med-structure-close" onClick={() => setSheetOpen(false)} aria-label="Fechar explicação"><X /></button>
            </div>
            <h3>{selectedInProfile.name}</h3>
            {selectedInProfile.latin && levelRank >= 1 && <em lang="la" title="Termo anatômico em latim"><span className="med-latin-tag">Latim</span>{selectedInProfile.latin}</em>}
            <p>{selectedInProfile.summary}</p>
            {selectedPlace?.hidden && <p className="med-atlas-behind">{behindNote}</p>}
            <dl>
              <div><dt>Para que serve</dt><dd>{selectedInProfile.function}</dd></div>
              {levelRank >= 1 && selectedInProfile.relations && <div><dt>O que fica perto</dt><dd>{selectedInProfile.relations}</dd></div>}
              {levelRank >= 2 && !!selectedInProfile.nearby.length && <div><dt>Vizinhos</dt><dd>{selectedInProfile.nearby.join(" · ")}</dd></div>}
            </dl>
            <div className="med-structure-actions"><button type="button" className="detail" onClick={() => openDetail(selectedInProfile)}><Maximize2 /> Abrir em detalhe</button><button type="button" onClick={() => speakStructure(selectedInProfile.name)}><Volume2 /> Ouvir nome</button><a href={medicalSourceUrl(selectedInProfile.sourceId)} target="_blank" rel="noreferrer">Ver a fonte <ExternalLink /></a></div>
          </> : <div className="med-empty-selection"><Search /><h3>Escolha uma parte</h3><p>Toque num ponto do desenho ou num nome da lista.</p></div>}
        </aside>
      </div>

      <footer className="med-atlas-footer">
        <details className="med-atlas-coverage-note">
          <summary><Info /><strong>{canvasStructures.length} pontos na imagem, {visibleStructures.length} {viewLabel[view]}</strong></summary>
          <span>{activeCoverage.humanReference} {activeCoverage.catalogNote}</span>
        </details>
        <div className="med-atlas-sources" aria-label="Fontes desta camada">
          {activeCoverage.sourceIds.map((sourceId, index) => (
            <a key={sourceId} href={medicalSources[sourceId].url} target="_blank" rel="noreferrer">
              {activeCoverage.sourceIds.length === 1 ? "Fonte" : `Fonte ${index + 1}`} <ExternalLink />
            </a>
          ))}
        </div>
      </footer>
    </section>
    {focused && focusedPosition && createPortal(
      <div className="med-anatomy-focus-root">
        <button className="med-anatomy-focus-backdrop" onClick={() => setFocused(null)} aria-label="Fechar detalhe anatômico" />
        <section className="med-anatomy-focus-dialog" role="dialog" aria-modal="true" aria-labelledby="med-anatomy-focus-title">
          <header>
            <div>
              <span className="med-eyebrow">{focusedLayer?.label} · {viewLabel[focused.view]}</span>
              <h2 id="med-anatomy-focus-title">{focused.structure.name}</h2>
              {focused.structure.latin && <em lang="la" title="Termo anatômico em latim"><span className="med-latin-tag">Latim</span>{focused.structure.latin}</em>}
            </div>
            <button className="med-anatomy-focus-close" onClick={() => setFocused(null)} aria-label="Fechar detalhe"><X /></button>
          </header>

          <div className="med-anatomy-focus-body">
            <div className="med-anatomy-focus-visual">
              <div className="med-anatomy-focus-toolbar">
                <button onClick={() => setDetailZoom((value) => Math.max(2.2, value - 0.4))} aria-label="Diminuir ampliação"><ZoomOut /></button>
                <strong>{Math.round(detailZoom * 100)}%</strong>
                <button onClick={() => setDetailZoom((value) => Math.min(5.4, value + 0.4))} aria-label="Aumentar ampliação"><ZoomIn /></button>
                <button className="wide" onClick={resetDetailViewport}><RotateCcw /> Centralizar</button>
                <button className="wide" onClick={changeDetailView} disabled={!canChangeDetailView}><Maximize2 /> Ver {viewLabel[otherDetailView ?? "posterior"]}</button>
              </div>

              <div
                className={`med-anatomy-focus-canvas ${isDetailPanning ? "is-panning" : ""}`}
                onWheel={(event) => setDetailZoom((value) => Math.min(5.4, Math.max(2.2, value + (event.deltaY < 0 ? 0.25 : -0.25))))}
                onPointerDown={(event) => {
                  if (event.button !== 0) return;
                  event.preventDefault();
                  event.currentTarget.setPointerCapture(event.pointerId);
                  detailFingersRef.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
                  if (detailFingersRef.current.size === 2) {
                    detailPinchRef.current = { gap: fingerSpread(detailFingersRef.current.values()).gap, zoom: detailZoom };
                    detailDragRef.current = null;
                    return;
                  }
                  detailDragRef.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
                  setIsDetailPanning(true);
                }}
                onPointerMove={(event) => {
                  const fingers = detailFingersRef.current, pinch = detailPinchRef.current;
                  if (fingers.has(event.pointerId)) fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
                  if (pinch && fingers.size === 2) {
                    setDetailZoom(Math.min(5.4, Math.max(2.2, pinch.zoom * fingerSpread(fingers.values()).gap / pinch.gap)));
                    return;
                  }
                  const drag = detailDragRef.current;
                  if (!drag || drag.pointerId !== event.pointerId) return;
                  const deltaX = event.clientX - drag.x;
                  const deltaY = event.clientY - drag.y;
                  drag.x = event.clientX;
                  drag.y = event.clientY;
                  const maxX = Math.max(100, event.currentTarget.clientWidth * (detailZoom - 1) * .25);
                  const maxY = Math.max(140, event.currentTarget.clientHeight * (detailZoom - 1) * .5);
                  const nextPan = {
                    x: Math.min(maxX, Math.max(-maxX, detailPanRef.current.x + deltaX)),
                    y: Math.min(maxY, Math.max(-maxY, detailPanRef.current.y + deltaY)),
                  };
                  detailPanRef.current = nextPan;
                  setDetailPan(nextPan);
                  setSnapCandidate(findDetailSnapCandidate(nextPan));
                }}
                onPointerUp={(event) => {
                  if (detailDragRef.current?.pointerId !== event.pointerId) return;
                  detailDragRef.current = null;
                  setIsDetailPanning(false);
                  if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
                  snapDetailToClosest();
                }}
                onPointerCancel={() => {
                  detailDragRef.current = null;
                  setIsDetailPanning(false);
                }}
                onLostPointerCapture={(event) => {
                  detailFingersRef.current.delete(event.pointerId);
                  detailPinchRef.current = null;
                  detailDragRef.current = null;
                  setIsDetailPanning(false);
                }}
                onDoubleClick={resetDetailViewport}
                onKeyDown={(event) => {
                  const directions: Record<string, { x: number; y: number }> = {
                    ArrowUp: { x: 0, y: 40 }, ArrowDown: { x: 0, y: -40 },
                  };
                  const direction = directions[event.key];
                  if (!direction) return;
                  event.preventDefault();
                  event.stopPropagation();
                  const nextPan = { x: detailPanRef.current.x + direction.x, y: detailPanRef.current.y + direction.y };
                  detailPanRef.current = nextPan;
                  setDetailPan(nextPan);
                  setSnapCandidate(findDetailSnapCandidate(nextPan));
                }}
                tabIndex={0}
                aria-label={`${focused.structure.name} de perto, ${viewLabel[focused.view]}`}
                aria-describedby="med-anatomy-drag-help"
              >
                <div className="med-anatomy-focus-grid" />
                <img
                  ref={detailImageRef}
                  key={`${focused.structure.layer}-${focused.view}`}
                  src={atlasImageFor(focused.structure.layer, focused.view, bodyProfile)}
                  alt={`Ampliação anatômica educacional de ${focused.structure.name}`}
                  decoding="async"
                  onLoad={() => { detailImageMaskRef.current = null; }}
                  style={{
                    height: `${detailZoom * 100}%`,
                    left: `calc(50% + ${detailPan.x}px)`,
                    top: `calc(50% + ${detailPan.y}px)`,
                    transform: `translate(-${focusedPosition.x}%, -${focusedPosition.y}%)`,
                  }}
                  draggable={false}
                />
                <div className={`med-anatomy-focus-reticle ${snapCandidate ? "is-locked" : ""}`} aria-hidden="true"><span /><i /><strong>{snapCandidate?.name ?? "Arraste até uma parte"}</strong></div>
                <div id="med-anatomy-drag-help" className={`med-anatomy-focus-drag-help ${snapCandidate ? "is-locked" : ""}`} aria-live="polite"><Move /> {isDetailPanning && snapCandidate ? `${snapCandidate.name}: solte para parar aqui` : "Arraste e veja o nome do que está no alvo"}</div>
                <div className="med-anatomy-focus-caption"><strong>{focused.structure.name}</strong><span>{focused.structure.region}</span></div>
              </div>

              <footer>
                <button onClick={() => navigateDetail(-1)} title="Também disponível na seta esquerda"><ChevronLeft /> Estrutura anterior</button>
                <span>Use as setas do teclado para trocar</span>
                <button onClick={() => navigateDetail(1)} title="Também disponível na seta direita">Próxima estrutura <ChevronRight /></button>
              </footer>
            </div>

            <aside className="med-anatomy-focus-info">
              <span className="med-eyebrow">{focused.structure.region}</span>
              <h3>{focused.structure.name}</h3>
              <p>{focused.structure.summary}</p>
              {focusedPosition.hidden && <p className="med-atlas-behind">{behindNote}</p>}
              <dl>
                <div><dt>Para que serve</dt><dd>{focused.structure.function}</dd></div>
                {focused.structure.relations && <div><dt>O que fica perto</dt><dd>{focused.structure.relations}</dd></div>}
                {!!focused.structure.nearby.length && <div><dt>Vizinhos</dt><dd>{focused.structure.nearby.join(" · ")}</dd></div>}
              </dl>
              <div className="med-anatomy-focus-actions">
                {focused3DStructureId && onOpen3D && <button className="med-anatomy-open-3d" onClick={() => {
                  setFocused(null);
                  onOpen3D(focused3DStructureId);
                }}><Rotate3D /> Ver no boneco 3D</button>}
                <button onClick={() => speakStructure(focused.structure.name)}><Volume2 /> Ouvir nome</button>
                <a href={medicalSourceUrl(focused.structure.sourceId)} target="_blank" rel="noreferrer">Ver a fonte <ExternalLink /></a>
              </div>
            </aside>
          </div>
        </section>
      </div>,
      document.body,
    )}
  </>;
}

function normalizeSearch(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR").trim();
}

/** Primeiro os nomes que começam com o que foi escrito, depois os que contêm, por fim a explicação (testa, joelho, barriga…). */
function searchStructures(list: AnatomyStructure[], term: string) {
  return list
    .map((structure) => {
      const names = [structure.name, structure.latin ?? "", ...structure.synonyms].map(normalizeSearch);
      const rank = names.some((name) => name.startsWith(term)) ? 0 : names.some((name) => name.includes(term)) ? 1
        : normalizeSearch(`${structure.region} ${structure.summary}`).includes(term) ? 2 : 3;
      return { structure, rank };
    })
    .filter(({ rank }) => rank < 3)
    .sort((a, b) => a.rank - b.rank)
    .map(({ structure }) => structure);
}

function structureMatchesBodyProfile(structure: AnatomyStructure, profile: AtlasBodyProfile) {
  return structureMatchesAtlasBodyProfile(structure, profile);
}

function medicalSourceUrl(sourceId: string) {
  return medicalSources[sourceId]?.url ?? medicalSources.openAnatomy.url;
}

function speakStructure(name: string) {
  if (!("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(name);
  utterance.lang = "pt-BR";
  utterance.rate = 0.82;
  window.speechSynthesis.speak(utterance);
}
