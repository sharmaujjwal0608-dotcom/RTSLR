"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * A number setting kept in this browser; values outside the range are ignored.
 * Shared by the Studio (which also changes the value) and Call (which reads it),
 * so both apply the same range and the same default.
 */
export function useSavedNumber(key: string, range: { min: number; max: number; default: number }): [number, (value: number) => void] {
  const [value, setValue] = useState<number>(range.default);
  useEffect(() => {
    try {
      const saved = Number(window.localStorage.getItem(key));
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (saved >= range.min && saved <= range.max) setValue(saved);
    } catch {
      /* storage unavailable */
    }
  }, [key, range]);
  const update = useCallback((next: number) => {
    setValue(next);
    try {
      window.localStorage.setItem(key, String(next));
    } catch {
      /* storage unavailable */
    }
  }, [key]);
  return [value, update];
}
