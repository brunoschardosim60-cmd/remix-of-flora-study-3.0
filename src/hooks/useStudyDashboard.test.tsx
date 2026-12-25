import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { StudySession, StudyTopic } from "@/lib/studyData";
import { useStudyDashboard } from "./useStudyDashboard";

const mocks = vi.hoisted(() => ({
  student: { id: "student" },
  initialTopics: [] as StudyTopic[],
  handlers: {} as Record<string, (payload: { new: unknown }) => void | Promise<void>>,
  sessionRows: [] as unknown[],
  saveRemote: vi.fn(),
  reportError: vi.fn(),
}));

vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: mocks.student, loading: false }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  channel: () => ({
    on(_event: string, filter: { table: string }, handler: (payload: { new: unknown }) => void) {
      mocks.handlers[filter.table] = handler;
      return this;
    },
    subscribe() { return this; },
  }),
  removeChannel: vi.fn(),
  from: () => ({ select: () => ({ eq: () => ({ order: () => Promise.resolve({ data: mocks.sessionRows }) }) }) }),
} }));
vi.mock("@/lib/studyData", async (importOriginal) => ({
  normalizeSessions: (await importOriginal<typeof import("@/lib/studyData")>()).normalizeSessions,
  createTopic: vi.fn(),
  getDailyStudyHours: () => [],
  getLocalStudyStateSnapshot: () => ({ topics: mocks.initialTopics, weekly: [], sessions: [] }),
  getOverdueRevisions: () => [],
  getStudyHoursStats: () => ({}),
  getStudyMomentum: () => ({}),
  getStudyStats: () => ({}),
  getTodayRevisions: () => [],
  getUpcomingRevisions: () => [],
  loadSessions: () => [],
  loadTopics: () => mocks.initialTopics,
  loadWeekly: () => [],
  rescheduleTopicRevision: vi.fn(),
  saveSessions: vi.fn(),
  saveTopics: vi.fn(),
  saveWeekly: vi.fn(),
  toggleTopicRevision: vi.fn(),
}));
vi.mock("@/lib/gamification", () => ({
  ensureDailyReset: (value: unknown) => value,
  getDefaultGamificationState: () => ({}),
  goalsCompleted: () => false,
  loadGamification: () => ({}),
  registerQuiz: vi.fn(),
  registerRevision: vi.fn(),
  registerStudySession: (state: unknown) => state,
  saveGamification: vi.fn(),
}));
vi.mock("@/lib/gamificationStore", () => ({
  getGamificationSyncMode: () => "local_only",
  loadGamificationForUser: vi.fn(),
  saveGamificationForUser: vi.fn(),
}));
vi.mock("@/lib/studyStateStore", () => ({
  canRestoreLocalStudyState: () => false,
  getInitialRemoteStudyState: () => ({ topics: [], weekly: [], sessions: [] }),
  getStudySyncMode: () => "remote",
  hasCompletedInitialMerge: () => true,
  loadRemoteStudyState: () => Promise.resolve({ topics: mocks.initialTopics, weekly: [], sessions: [] }),
  markInitialMergeComplete: vi.fn(),
  mergeStudyStates: vi.fn(),
  restoreStudyStateFromLocal: vi.fn(),
  saveRemoteStudyState: mocks.saveRemote,
}));
vi.mock("@/lib/errorHandling", () => ({ reportError: mocks.reportError }));

const topic = (): StudyTopic => ({
  id: "topic", tema: "Coração", materia: "Biologia", studyDate: "2026-12-24",
  skipWeekendsRevisions: false, notas: "A", flashcards: [], revisions: [], rating: 3,
  quizAttempts: 0, quizLastScore: null, quizErrors: [],
});
const reordered = (item: StudyTopic): StudyTopic => ({ notas: item.notas, rating: item.rating, ...item });

async function mountDashboard() {
  const hook = renderHook(() => useStudyDashboard());
  await waitFor(() => expect(hook.result.current.hydrated).toBe(true));
  mocks.saveRemote.mockClear();
  return hook;
}

function event(topics: StudyTopic[]) {
  act(() => mocks.handlers.study_state({ new: { topics } }));
}

beforeEach(() => {
  mocks.initialTopics = [topic()];
  mocks.handlers = {};
  mocks.sessionRows = [];
  mocks.saveRemote.mockReset().mockResolvedValue(undefined);
  mocks.reportError.mockClear();
  Object.defineProperty(window.navigator, "onLine", { configurable: true, value: true });
});

describe("useStudyDashboard sincronização", () => {
  it("não grava outra vez o eco da própria edição com chaves reordenadas", async () => {
    const { result } = await mountDashboard();
    act(() => result.current.setTopics([{
      ...result.current.topics[0], notas: "Local",
    }]));
    await waitFor(() => expect(mocks.saveRemote).toHaveBeenCalledTimes(1));
    event([reordered({ ...result.current.topics[0] })]);
    await new Promise((resolve) => setTimeout(resolve, 450));
    expect(mocks.saveRemote).toHaveBeenCalledTimes(1);
    expect(result.current.topics[0].notas).toBe("Local");
  });

  it("mostra a mudança de outro aparelho sem devolvê-la ao banco", async () => {
    const { result } = await mountDashboard();
    act(() => result.current.setTopics([reordered(result.current.topics[0])]));
    await waitFor(() => expect(mocks.saveRemote).toHaveBeenCalledTimes(1));
    mocks.saveRemote.mockClear();
    event([{ ...topic(), notas: "Outro aparelho" }]);
    expect(result.current.topics[0].notas).toBe("Outro aparelho");
    await new Promise((resolve) => setTimeout(resolve, 450));
    expect(mocks.saveRemote).not.toHaveBeenCalled();
  });

  it("guarda e grava uma edição local ao receber um evento antigo", async () => {
    const { result } = await mountDashboard();
    act(() => result.current.setTopics([{ ...topic(), notas: "Local" }]));
    event([topic()]);
    expect(result.current.topics[0].notas).toBe("Local");
    await waitFor(() => expect(mocks.saveRemote).toHaveBeenCalled());
    expect(mocks.saveRemote.mock.lastCall?.[1].topics[0].notas).toBe("Local");
  });

  it("não ressuscita uma exclusão local com evento antigo", async () => {
    const { result } = await mountDashboard();
    act(() => result.current.handleDelete("topic"));
    event([topic()]);
    expect(result.current.topics).toEqual([]);
    await waitFor(() => expect(mocks.saveRemote).toHaveBeenCalled());
    expect(mocks.saveRemote.mock.lastCall?.[1].topics).toEqual([]);
  });

  it("grava a edição seguinte mesmo se a anterior nunca responder", async () => {
    const { result } = await mountDashboard();
    mocks.saveRemote.mockImplementationOnce(() => new Promise(() => {})).mockResolvedValue(undefined);
    act(() => result.current.setTopics([{ ...topic(), notas: "Primeira" }]));
    await waitFor(() => expect(mocks.saveRemote).toHaveBeenCalledTimes(1));
    act(() => result.current.setTopics([{ ...topic(), notas: "Segunda" }]));
    await waitFor(() => expect(mocks.saveRemote).toHaveBeenCalledTimes(2));
    expect(mocks.saveRemote.mock.calls[1][1].topics[0].notas).toBe("Segunda");
  });

  it("remove uma sessão apagada em outro aparelho após o banco mudar o formato da data", async () => {
    const { result } = await mountDashboard();
    const session: StudySession = {
      id: "session", topicId: null, subject: "Biologia",
      start: "2026-12-24T20:00:00.000Z", end: "2026-12-24T20:05:00.000Z", durationMs: 300000,
    };
    act(() => result.current.handleSessionEnd(session));
    await waitFor(() => expect(mocks.saveRemote).toHaveBeenCalledTimes(1));
    mocks.sessionRows = [{
      id: "session", topic_id: null, subject: "Biologia",
      start_at: "2026-12-24T20:00:00+00:00", end_at: "2026-12-24T20:05:00+00:00", duration_ms: 300000,
    }];
    await act(async () => { await mocks.handlers.study_sessions({ new: {} }); });
    expect(result.current.sessions).toHaveLength(1);
    mocks.sessionRows = [];
    await act(async () => { await mocks.handlers.study_sessions({ new: {} }); });
    expect(result.current.sessions).toEqual([]);
    await new Promise((resolve) => setTimeout(resolve, 450));
    expect(mocks.saveRemote).toHaveBeenCalledTimes(1);
  });
});
