"use client";

import { Moon, Sun } from "lucide-react";
import { useEffect } from "react";
import { useMessages } from "@/i18n";
import { DARK_QUERY, THEME_KEY } from "@/lib/theme";
import { layoutMessages } from "./navigation";

export function ThemeSwitch() {
  const t = useMessages(layoutMessages);

  useEffect(() => {
    const device = window.matchMedia(DARK_QUERY);
    function syncPreference() {
      let saved;
      try {
        saved = localStorage.getItem(THEME_KEY);
      } catch {
        return;
      }
      const fallback = device.matches ? "dark" : "light";
      document.documentElement.dataset.theme = saved === "dark" || saved === "light" ? saved : fallback;
    }
    function onStorage(event: StorageEvent) {
      if (event.key === THEME_KEY || event.key === null) syncPreference();
    }
    // The device preference can change between first paint and hydration.
    syncPreference();
    device.addEventListener("change", syncPreference);
    window.addEventListener("storage", onStorage);
    return () => {
      device.removeEventListener("change", syncPreference);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  function toggle() {
    const root = document.documentElement;
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      // The choice still applies to the current document.
    }
  }

  return (
    <button type="button" className="theme-switch" onClick={toggle}>
      <span title={t.darkMode}><Moon aria-hidden="true" size={19} /><span className="sr-only">{t.darkMode}</span></span>
      <span title={t.lightMode}><Sun aria-hidden="true" size={20} /><span className="sr-only">{t.lightMode}</span></span>
    </button>
  );
}
