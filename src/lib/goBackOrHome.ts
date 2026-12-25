import type { NavigateFunction } from "react-router-dom";

/** Volta apenas quando esta aba já navegou dentro do aplicativo. */
export function goBackOrHome(navigate: NavigateFunction, historyState: unknown = window.history.state) {
  const index = (historyState as { idx?: unknown } | null)?.idx;
  if (typeof index === "number" && index > 0) {
    navigate(-1);
  } else {
    navigate("/", { replace: true });
  }
}
