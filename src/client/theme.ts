import { useCallback, useSyncExternalStore } from "react";

type Theme = "light" | "dark";
const KEY = "vmail_theme";

function current(): Theme {
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

function apply(theme: Theme) {
  document.documentElement.classList.toggle("dark", theme === "dark");
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    /* ignore */
  }
}

const listeners = new Set<() => void>();
function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function useTheme() {
  const theme = useSyncExternalStore(subscribe, current, () => "light" as Theme);
  const toggle = useCallback(() => {
    apply(current() === "dark" ? "light" : "dark");
    listeners.forEach((cb) => cb());
  }, []);
  return { theme, toggle };
}
