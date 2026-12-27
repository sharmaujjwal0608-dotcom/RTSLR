import { THEME_KEY } from "./storageKeys";

export { THEME_KEY };
export const DARK_QUERY = "(prefers-color-scheme: dark)";

// Apply the saved preference before the first paint.
export const initialThemeScript = `(() => {
  let theme;
  try { theme = localStorage.getItem("${THEME_KEY}"); } catch {}
  if (theme !== "light" && theme !== "dark") {
    theme = matchMedia("${DARK_QUERY}").matches ? "dark" : "light";
  }
  document.documentElement.dataset.theme = theme;
})();`;
