import type { Database } from "@/integrations/supabase/types";

type Progress = Database["public"]["Tables"]["medicine_progress"]["Insert"];
type Writer = (progress: Progress) => PromiseLike<{ error: unknown }>;

// A rapid return to Medicine must wait for the previous screen's final write.
const inFlight = new Map<string, Promise<boolean>>();
export async function waitForMedicineSave(userId: string) {
  while (inFlight.has(userId)) await inFlight.get(userId);
}

export function medicineWriter(userId: string, write: Writer, status: (failed: boolean) => void) {
  let pending: Progress | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let version = 0;
  let mounted = false;
  function flush() {
    clearTimeout(timer);
    if (!pending) return;
    const snapshot = pending;
    pending = undefined;
    const current = version;
    const previous = inFlight.get(userId);
    const task = (async () => {
      if (previous) await previous;
      try {
        const { error } = await write(snapshot);
        return !error;
      } catch {
        return false;
      }
    })();
    inFlight.set(userId, task);
    void task.then(ok => {
      if (inFlight.get(userId) === task) inFlight.delete(userId);
      if (mounted && current === version) {
        if (!ok) pending = snapshot;
        status(!ok);
      }
    });
  }
  function onVisibility() {
    if (document.visibilityState === "hidden") flush();
  }
  return {
    schedule(snapshot: Progress) {
      if (snapshot.user_id !== userId) throw new Error("Conta de destino incorreta");
      version++;
      pending = snapshot;
      clearTimeout(timer);
      timer = setTimeout(flush, 650);
    },
    connect() {
      mounted = true;
      window.addEventListener("online", flush);
      document.addEventListener("visibilitychange", onVisibility);
      return () => {
        mounted = false;
        window.removeEventListener("online", flush);
        document.removeEventListener("visibilitychange", onVisibility);
        flush();
      };
    },
  };
}
