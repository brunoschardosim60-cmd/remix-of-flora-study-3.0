import {DayPlan,useDayPlan} from "@/components/dashboard/DayPlan";
import { useState, useEffect, useCallback, useMemo, lazy, Suspense } from "react";
import { useNavigate } from "react-router-dom";
import { CalendarDays, LayoutGrid } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { createTopic, StudyTopic, WeeklySlot, ALL_SUBJECTS, Subject, CONCURSO_SUBJECTS, ENEM_SUBJECTS } from "@/lib/studyData";
import { DashboardHero } from "@/components/DashboardHero";
import { AddTopicForm } from "@/components/AddTopicForm";
import { StudyTimer } from "@/components/StudyTimer";
import { FocusMiniPlayer } from "@/components/FocusMiniPlayer";
import { QuickStartChecklist } from "@/components/QuickStartChecklist";
import { DashboardCustomizer, useDashboardWidgets } from "@/components/DashboardCustomizer";
import { BottomNav } from "@/components/BottomNav";
import { useStudyDashboard } from "@/hooks/useStudyDashboard";
import { useStudyTimer } from "@/hooks/useStudyTimer";
import { useOnboardingGuard } from "@/hooks/useOnboardingGuard";
import { useFloraEvents } from "@/hooks/useFloraEvents";
import { useStudyNow } from "@/hooks/useStudyNow";
import { useDashboardDialogs } from "@/hooks/useDashboardDialogs";
import { useDashboardBootstrap } from "@/hooks/useDashboardBootstrap";
import { useStudentObjetivo } from "@/hooks/useStudentObjetivo";
import { useDashboardHeroData } from "@/hooks/useDashboardHeroData";
import { useDashboardPrimaryAction } from "@/hooks/useDashboardPrimaryAction";
import { usePresence } from "@/hooks/usePresence";
import { useFatigueDetector } from "@/hooks/useFatigueDetector";
import { useFloraProactive } from "@/hooks/useFloraProactive";
import { loadStringStorage } from "@/lib/storage";
import { Loader2 as Loader2Icon } from "lucide-react";
import { loadAIActivities } from "@/lib/aiActivityStore";
import { toast } from "sonner";
import { FloraConfirmationBanner } from "@/components/FloraConfirmationBanner";
import { FloraFirstAction } from "@/components/FloraFirstAction";
import { FloraCheckinDialog } from "@/components/FloraCheckinDialog";
import { FloraMemoryCard } from "@/components/FloraMemoryCard";
import { FloraIcon } from "@/components/FloraIcon";
import { toLocalDateStr } from "@/lib/dateUtils";
import { countDueFlashcards } from "@/lib/flashcardScheduler";
import { Sparkles } from "lucide-react";
import { DashboardHeader } from "@/components/dashboard/DashboardHeader";
import { StudyNowDialog } from "@/components/dashboard/StudyNowDialog";
import { StudyChoiceDialog } from "@/components/dashboard/StudyChoiceDialog";
import { FloraButton } from "@/components/dashboard/FloraButton";
import { Button } from "@/components/ui/button";
// Lazy: diálogos pesados que só aparecem após interação
const QuizDialog = lazy(() => import("@/components/QuizDialog").then(m => ({ default: m.QuizDialog })));
const FlashcardSessionDialog = lazy(() => import("@/components/FlashcardSessionDialog").then(m => ({ default: m.FlashcardSessionDialog })));
const WeeklySummaryCard = lazy(() => import("@/components/WeeklySummaryCard").then(m => ({ default: m.WeeklySummaryCard })));
const FloraTour = lazy(() => import("@/components/onboarding/FloraTour").then(m => ({ default: m.FloraTour })));

// Lazy: heavy components that DON'T appear on first render
const FocusModeOverlay = lazy(() => import("@/components/FocusModeOverlay").then(m => ({ default: m.FocusModeOverlay })));
const TopicNotesDialog = lazy(() => import("@/components/TopicNotesDialog").then(m => ({ default: m.TopicNotesDialog })));
const WeeklySchedule = lazy(() => import("@/components/WeeklySchedule").then(m => ({ default: m.WeeklySchedule })));

// Lazy: below-fold heavy components (recharts = 212KB, revision tables, stats)
const StudyHoursCards = lazy(() => import("@/components/StudyHoursCards").then(m => ({ default: m.StudyHoursCards })));
const GamificationCard = lazy(() => import("@/components/GamificationCard").then(m => ({ default: m.GamificationCard })));
const StatsCards = lazy(() => import("@/components/StatsCards").then(m => ({ default: m.StatsCards })));
const WeeklyRevisionSummary = lazy(() => import("@/components/WeeklyRevisionSummary").then(m => ({ default: m.WeeklyRevisionSummary })));
const RevisionsPanel = lazy(() => import("@/components/RevisionsPanel").then(m => ({ default: m.RevisionsPanel })));
const RevisionTable = lazy(() => import("@/components/RevisionTable").then(m => ({ default: m.RevisionTable })));

// Lazy: concurso-specific dashboards (only mounted for users with objetivo === "concurso")
const ConcursoDashboard = lazy(() => import("@/components/ConcursoDashboard").then(m => ({ default: m.ConcursoDashboard })));
const ConcursoTrails = lazy(() => import("@/components/ConcursoTrails").then(m => ({ default: m.ConcursoTrails })));

// Skeleton fallback for sections that take space
function SectionSkeleton({ className = "" }: { className?: string }) {
  return (
    <div className={`animate-pulse rounded-2xl border border-border/50 bg-card/50 ${className}`}>
      <div className="p-4 sm:p-5 space-y-3">
        <div className="h-4 w-1/3 rounded bg-muted" />
        <div className="h-3 w-2/3 rounded bg-muted/70" />
        <div className="h-20 rounded-xl bg-muted/50" />
      </div>
    </div>
  );
}

type Tab = "revisao" | "semanal";

export default function Index() {
  const { user, profile, isAdmin, signOut } = useAuth();
  const navigate = useNavigate();

  // Bootstrap: deep-link, custom colors, idle prefetch, análise Flora
  useDashboardBootstrap(user);

  // Force onboarding for logged-in users who haven't completed it (admins skip)
  const onboardingChecked = useOnboardingGuard(user, isAdmin);

  // Objetivo do aluno → rota/label do "Banco"
  const { objetivo, isConcurso, bancoRoute, bancoLabel } = useStudentObjetivo(user);
  const subjectOptions = isConcurso ? CONCURSO_SUBJECTS : ENEM_SUBJECTS;

  const {
    topics,
    setTopics,
    weekly,
    sessions,
    hydrated,
    canRestoreFromLocal,
    syncStatus,
    todayRevisions,
    overdueRevisions,
    upcomingRevisions,
    stats,
    momentum,
    hoursStats,
    dailyData,
    gamification,
    goalStatus,
    activeTopic,
    recommendedTopic: suggestedTopic,
    weakTopics,
    topicsWithoutNotes,
    topicsWithoutFlashcards,
    setWeekly,
    handleSessionEnd,
    handleToggleRevision,
    handleRatingChange,
    handleDelete,
    handleStartStudy,
    handleClearActiveStudy,
    handleRescheduleOverdue,
    handleAdd,
    handleUpdateNotes,
    handleUpdateFlashcards,
    handleSaveQuizResult,
    handleRestoreFromLocal,
  } = useStudyDashboard();

  
  const [tab, setTab] = useState<Tab>(() => {
    if (typeof window === "undefined") return "revisao";
    const savedTab = loadStringStorage("studyflow.activeTab");
    return savedTab === "semanal" ? "semanal" : "revisao";
  });
  const [minimalistMode, setMinimalistMode] = useState(() => {
    if (typeof window === "undefined") return false;
    return localStorage.getItem("studyflow.minimalist") === "true";
  });
  const { isVisible: isWidgetVisible } = useDashboardWidgets();

  const {
    notesTopic,
    quizTopic,
    quizInitialQuestions,
    flashcardSessionOpen,
    addTopicOpenSignal,
    setNotesTopic,
    setQuizTopic,
    setQuizInitialQuestions,
    openAddTopic,
    openQuiz,
    closeQuiz,
    openFlashcardSession,
    closeFlashcardSession,
    patchNotesTopic,
  } = useDashboardDialogs();
  const hasNotebookActivity = useMemo(
    () => loadAIActivities().some((item) => item.notebookId),
    []
  );
  const timer = useStudyTimer({
    onSessionEnd: (session) => {
      handleSessionEnd(session);
      // Dispara prompt do check-in leve (o dialog decide se abre baseado em cooldown/estado).
      window.dispatchEvent(new CustomEvent("flora-checkin-prompt"));
    },
    activeTopicId: activeTopic?.id ?? null,
    activeSubject: activeTopic?.materia ?? null,
  });

  // ── Flora event listeners (extraídos para hook dedicado) ──
  useFloraEvents({
    topics,
    setTopics,
    setWeekly,
    setQuizTopic,
    setQuizInitialQuestions,
    setNotesTopic,
    setTab,
    timer,
    dailyGoals: gamification.dailyGoals,
  });

  const { firstName, dailyGoals } = useDashboardHeroData(user, profile, gamification);
  const { minutesAway, timeOfDay } = usePresence();
  useFatigueDetector(user?.id);
  useFloraProactive(user?.id);
  const studyNightMode = new Date().getHours() >= 20 || new Date().getHours() < 5;

  const handleNotesDialogUpdate = useCallback((topicId: string, notas: string) => {
    handleUpdateNotes(topicId, notas);
    patchNotesTopic(topicId, { notas });
  }, [handleUpdateNotes, patchNotesTopic]);

  const handleFlashcardsDialogUpdate = useCallback((topicId: string, flashcards: StudyTopic["flashcards"]) => {
    handleUpdateFlashcards(topicId, flashcards);
    patchNotesTopic(topicId, { flashcards });
  }, [handleUpdateFlashcards, patchNotesTopic]);

  const plan=useDayPlan(user?.id??"guest",topics);
  const recommendedTopic=plan.topic??suggestedTopic;
  const dueFlashcardsCount = useMemo(() => countDueFlashcards(topics), [topics]);

  const handleStartStudyNow = useCallback((topic: StudyTopic) => {
    handleStartStudy(topic);
    timer.start();
  }, [handleStartStudy, timer]);

  useEffect(() => {
    window.localStorage.setItem("studyflow.activeTab", tab);
  }, [tab]);

  useEffect(() => {
    window.localStorage.setItem("studyflow.minimalist", String(minimalistMode));
  }, [minimalistMode]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("flashcards") !== "rapid") return;
    if (dueFlashcardsCount <= 0) return;
    openFlashcardSession();
    params.delete("flashcards");
    const next = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ""}`;
    window.history.replaceState({}, "", next);
  }, [dueFlashcardsCount, openFlashcardSession]);


  const tabs = [
    { id: "revisao" as Tab, label: "Revisões", icon: CalendarDays },
    { id: "semanal" as Tab, label: "Semana", icon: LayoutGrid },
  ];

  const {
    studyChoiceOpen,
    studyNowLoading,
    studyNowContent,
    studyNowMessages,
    studyNowFollowupInput,
    studyNowFollowupLoading,
    setStudyChoiceOpen,
    setStudyNowFollowupInput,
    runFloraStudyNow,
    sendStudyNowFollowup,
    closeStudyNow,
  } = useStudyNow({ recommendedTopic, handleStartStudyNow });

  const { handlePrimaryAction, primaryLabel } = useDashboardPrimaryAction({
    user,
    topics,
    recommendedTopic,
    studyNowLoading,
    comebackMode: momentum.comebackMode,
    setTab,
    openAddTopic,
    setStudyChoiceOpen,
    handleStartStudyNow,
  });

  if (!hydrated || (user && !onboardingChecked)) {
    return (
      <div className="min-h-dvh bg-background flex items-center justify-center">
        <Loader2Icon className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className={`min-h-dvh bg-background pb-16 md:pb-0 ${studyNightMode ? "study-night" : ""}`}>
      <DashboardHeader user={user} bancoRoute={bancoRoute} bancoLabel={bancoLabel} onSignOut={signOut} />
      <main className="w-full px-4 sm:px-6 lg:px-10 xl:px-16 py-4 sm:py-6 space-y-4 sm:space-y-6">
        <div className="w-full">
          <DashboardHero
            planner={<DayPlan plan={plan} choose={handlePrimaryAction} create={()=>{setTab("revisao");openAddTopic()}}/>}
            blockMinutes={plan.next?.minutes}
            nextTopic={recommendedTopic?.tema} due={overdueRevisions.length+todayRevisions.length}
            firstName={firstName}
            isLoggedIn={Boolean(user)}
            streakDays={momentum.streakDays}
            weeklyProgressPercent={momentum.weeklyProgressPercent}
            weeklyCompleted={momentum.weeklyCompleted}
            weeklyTotal={momentum.weeklyTotal}
            dailyGoals={dailyGoals}
            todayMinutes={momentum.todayMinutes}
            revisionsCompletedToday={momentum.revisionsCompletedToday}
            comebackMode={momentum.comebackMode}
            onPrimaryAction={handlePrimaryAction}
            onFocusAction={timer.start}
            primaryLabel={primaryLabel}
            timeOfDay={timeOfDay}
            minutesAway={minutesAway}
          />

        </div>


        {/* Flora: confirmações pendentes */}
        {user && <FloraConfirmationBanner />}

        {/* Flora: primeira ação recomendada (pós-onboarding) */}
        {user && <FloraFirstAction onStartStudy={handlePrimaryAction} />}

        {/* Check-in semanal migrou pra modal disparado ao encerrar o cronômetro. */}
        {user && <FloraCheckinDialog user={user} />}

        {/* Flora: memória acadêmica (o que ela tem observado) */}
        {user && <FloraMemoryCard user={user} />}

        {/* Metas migradas pra Configurações → aba Estudo. */}

        {/* Sync agora é automático e silencioso em segundo plano */}

        {dueFlashcardsCount > 0 && isWidgetVisible("flashcards_banner") && (
          <button
            onClick={openFlashcardSession}
            className="w-full flex items-center justify-between gap-3 rounded-2xl border border-accent/30 bg-accent/5 hover:bg-accent/10 transition-colors px-4 py-3 text-left"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-full bg-accent/15 flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4 text-accent" />
              </div>
              <div className="min-w-0">
                <p className="font-heading font-semibold text-sm">Flashcards pendentes</p>
                <p className="text-xs text-muted-foreground truncate">
                  {dueFlashcardsCount} card{dueFlashcardsCount > 1 ? "s" : ""} para revisar hoje
                </p>
              </div>
            </div>
            <span className="shrink-0 inline-flex items-center justify-center min-w-[28px] h-7 px-2 rounded-full bg-accent text-accent-foreground text-xs font-bold">
              {dueFlashcardsCount}
            </span>
          </button>
        )}

        {/* Timer + Hours + Media */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-4">
          <StudyTimer
            running={timer.running}
            formattedTime={timer.formattedTime}
            onStart={timer.start}
            onPause={timer.pause}
            onResume={timer.resume}
            onStop={timer.stop}
            onReset={timer.reset}
            onOpenFocusMode={timer.openFocusMode}
            activeTopicName={activeTopic?.tema}
            onClearActiveTopic={activeTopic ? handleClearActiveStudy : undefined}
          />
          <Suspense fallback={<SectionSkeleton className="min-h-[180px]" />}>
            <StudyHoursCards {...hoursStats} sessions={sessions} />
          </Suspense>
        </div>

        {/* Painéis específicos de concurso */}
        {isConcurso && (
          <>
            <Suspense fallback={<SectionSkeleton className="min-h-[120px]" />}>
              <ConcursoDashboard />
            </Suspense>
            <Suspense fallback={<SectionSkeleton className="min-h-[120px]" />}>
              <ConcursoTrails onAddTopic={handleAdd} />
            </Suspense>
          </>
        )}

        {!minimalistMode && (isWidgetVisible("overdue") || isWidgetVisible("today_revisions")) && (
          <Suspense fallback={<SectionSkeleton className="min-h-[160px]" />}>
            <div id="revisoes" className="scroll-mt-20">
              <RevisionsPanel
                overdue={overdueRevisions}
                today={todayRevisions}
                upcoming={upcomingRevisions}
                onComplete={handleToggleRevision}
                onReschedule={handleRescheduleOverdue}
              />
            </div>
          </Suspense>
        )}

        {/* Tabs */}
        <div className="overflow-x-auto">
          <div className="flex gap-1 bg-muted rounded-xl p-1 w-max min-w-full sm:min-w-0 sm:w-fit">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-2 px-3 sm:px-4 py-2 rounded-lg text-sm font-medium transition-all whitespace-nowrap
                ${tab === t.id ? "bg-card shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"}`}
            >
              <t.icon className="w-4 h-4" />
              {t.label}
            </button>
          ))}
          </div>
        </div>

        {/* Content */}
        <div
          key={tab}
          className="animate-fade-in"
        >
          {tab === "revisao" ? (
            <div className="space-y-4">
              <AddTopicForm onAdd={handleAdd} openSignal={addTopicOpenSignal} subjects={subjectOptions} />
              <Suspense fallback={<SectionSkeleton className="min-h-[200px]" />}>
                <RevisionTable
                  topics={topics}
                  onToggleRevision={handleToggleRevision}
                  onRatingChange={handleRatingChange}
                  onDelete={handleDelete}
                  onOpenNotes={setNotesTopic}
                  onOpenQuiz={(topic) => openQuiz(topic)}
                  onStartStudy={handleStartStudyNow}
                />
              </Suspense>
            </div>
          ) : (
            <Suspense fallback={<SectionSkeleton className="min-h-[300px]" />}>
              <WeeklySchedule slots={weekly} onChange={setWeekly} subjects={subjectOptions} />
            </Suspense>
          )}
        </div>
        <div className="flora-extras">
        <QuickStartChecklist
          isLoggedIn={Boolean(user)}
          topicCount={topics.length}
          sessionCount={sessions.length}
          hasStartedStudySession={sessions.length > 0}
          onCreateTopic={() => {
            setTab("revisao");
            openAddTopic();
          }}
          onStartStudy={() => {
            if (recommendedTopic) {
              handleStartStudyNow(recommendedTopic);
              return;
            }
            setTab("revisao");
            openAddTopic();
          }}
        />


        {!minimalistMode&&<details><summary>Progresso e resumo semanal</summary><div className="space-y-4 pt-4">
        {!minimalistMode && isWidgetVisible("gamification") && (
          <Suspense fallback={<SectionSkeleton className="min-h-[120px]" />}>
            <GamificationCard
              streak={gamification.streak}
              xp={gamification.xp}
              level={gamification.level}
              todayStudyMinutes={gamification.todayStudyMinutes}
              todayRevisions={gamification.todayRevisions}
              todayQuizCount={gamification.todayQuizCount}
              goals={gamification.dailyGoals}
            />
          </Suspense>
        )}

        {!minimalistMode && isWidgetVisible("stats") && (
          <Suspense fallback={<SectionSkeleton className="min-h-[80px]" />}>
            <StatsCards {...stats} />
          </Suspense>
        )}


        {!minimalistMode && isWidgetVisible("weekly_summary") && (
          <Suspense fallback={<SectionSkeleton className="min-h-[120px]" />}>
            <WeeklyRevisionSummary topics={topics} />
          </Suspense>
        )}

        {!minimalistMode && <WeeklySummaryCard userId={user?.id} />}



        </div></details>}
        </div>
      </main>

      {/* Dialogs — lazy, only mount when open */}
      {notesTopic && (
        <Suspense fallback={null}>
          <TopicNotesDialog
            topic={notesTopic}
            open={!!notesTopic}
            onClose={() => setNotesTopic(null)}
            onUpdateNotes={handleNotesDialogUpdate}
            onUpdateFlashcards={handleFlashcardsDialogUpdate}
          />
        </Suspense>
      )}
      {quizTopic && (
        <Suspense fallback={null}>
          <QuizDialog
            topic={quizTopic}
            open={!!quizTopic}
            onClose={closeQuiz}
            onSaveResult={handleSaveQuizResult}
            initialQuestions={quizInitialQuestions}
          />
        </Suspense>
      )}
      {flashcardSessionOpen && (
        <Suspense fallback={null}>
          <FlashcardSessionDialog
            open={flashcardSessionOpen}
            topics={topics}
            onClose={closeFlashcardSession}
            onUpdateFlashcards={handleFlashcardsDialogUpdate}
          />
        </Suspense>
      )}
      {timer.isFocusModeOpen && (
        <Suspense fallback={
          <div className="fixed inset-0 z-50 bg-background flex items-center justify-center">
            <Loader2Icon className="w-8 h-8 animate-spin text-primary" />
          </div>
        }>
          <FocusModeOverlay
            isOpen={timer.isFocusModeOpen}
            onClose={timer.closeFocusMode}
            formattedTime={timer.formattedTime}
            elapsed={timer.elapsed}
            topicName={activeTopic?.tema}
            subjectName={activeTopic?.materia}
            running={timer.running}
            onPause={timer.pause}
            onResume={timer.resume}
            onStop={timer.stop}
            onReset={timer.reset}
          />
        </Suspense>
      )}

      <FocusMiniPlayer
        visible={!timer.isFocusModeOpen && (timer.running || timer.elapsed > 0)}
        formattedTime={timer.formattedTime}
        topicName={activeTopic?.tema}
        running={timer.running}
        onOpen={timer.openFocusMode}
      />

      {/* Flora Chat */}
      <FloraButton />

      {studyNowContent && (
        <StudyNowDialog
          content={studyNowContent}
          messages={studyNowMessages}
          followupInput={studyNowFollowupInput}
          followupLoading={studyNowFollowupLoading}
          onChangeFollowupInput={setStudyNowFollowupInput}
          onSendFollowup={sendStudyNowFollowup}
          onClose={closeStudyNow}
          onConfirmStart={() => {
            closeStudyNow();
            timer.start();
            toast.success("Tudo certo. Boa sessão!");
          }}
        />
      )}

      <StudyChoiceDialog
        open={studyChoiceOpen}
        onClose={() => setStudyChoiceOpen(false)}
        recommendedTopic={recommendedTopic}
        onChooseRecommended={() => {
          setStudyChoiceOpen(false);
          if (recommendedTopic) handleStartStudyNow(recommendedTopic);
        }}
        onChooseFloraResume={() => {
          setStudyChoiceOpen(false);
          void runFloraStudyNow();
        }}
        onChooseTimerOnly={() => {
          setStudyChoiceOpen(false);
          timer.start();
          toast.success("Cronômetro iniciado. Boa sessão!");
        }}
      />

      {/* Loading overlay for Study Now */}
      {studyNowLoading && (
        <div className="fixed inset-0 z-50 bg-background/60 backdrop-blur-sm flex items-center justify-center">
          <div className="text-center space-y-3">
            <FloraIcon className="w-10 h-10 text-primary mx-auto animate-pulse" />
            <p className="text-sm text-muted-foreground">Flora esta preparando seu estudo...</p>
          </div>
        </div>
      )}

      {/* Bottom Navigation - mobile only */}
      <BottomNav />

      {/* Tour de boas-vindas (1ª visita) */}
      <FloraTour />
    </div>
  );
}
