import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { usePresence } from "./usePresence";

describe("usePresence", () => {
  beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date("2026-12-24T12:00:00Z")); localStorage.clear(); });
  afterEach(() => vi.useRealTimers());

  it("anuncia a volta apenas quando há atividade depois da ausência", () => {
    const returned = vi.fn();
    window.addEventListener("flora-presence-return", returned);
    const { result, unmount } = renderHook(() => usePresence());
    act(() => vi.advanceTimersByTime(5 * 60 * 1000));
    expect(result.current.isIdle).toBe(true);
    expect(returned).not.toHaveBeenCalled();
    act(() => window.dispatchEvent(new Event("touchstart")));
    expect(returned).toHaveBeenCalledTimes(1);
    unmount();
    window.removeEventListener("flora-presence-return", returned);
  });
});
