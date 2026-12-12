"use client";

import { useCallback, useState } from "react";

type History = { past: unknown[]; draft: unknown; future: unknown[] };

/** Scene edits use immutable updates. Keep their shared objects and leave the
 * persisted revision outside history so undoing a saved change is still dirty. */
export function useEpisodeHistory(initial: unknown) {
  const [history, update] = useState<History>(() => ({
    past: [],
    draft: structuredClone(initial),
    future: [],
  }));
  const setDraft = useCallback((edit: unknown) => {
    update((current) => {
      const draft = typeof edit === "function" ? edit(current.draft) : edit;
      if (Object.is(current.draft, draft)) return current;
      return {
        past: [...current.past.slice(-49), current.draft],
        draft,
        future: [],
      };
    });
  }, []);
  const move = (back: boolean) =>
    update((current) => {
      const from = back ? "past" : "future";
      const to = back ? "future" : "past";
      if (!current[from].length) return current;
      return {
        ...current,
        draft: current[from].at(-1),
        [from]: current[from].slice(0, -1),
        [to]: [...current[to], current.draft],
      };
    });
  return {
    draft: history.draft,
    setDraft,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    undo: () => move(true),
    redo: () => move(false),
  };
}
