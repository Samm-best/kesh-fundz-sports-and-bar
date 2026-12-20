"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

export type ThemeMode = "light" | "dark";
export type ColorPalette = "teal" | "emerald" | "cobalt" | "amber" | "crimson";

export const PALETTES: Array<{
  id: ColorPalette;
  name: string;
  swatch: string;
  accent: string;
}> = [
  { id: "teal", name: "Kesh Gold", swatch: "#e6ad23", accent: "#946200" },
  { id: "emerald", name: "Emerald Lounge", swatch: "#10b981", accent: "#047857" },
  { id: "cobalt", name: "Ocean Cobalt", swatch: "#2563eb", accent: "#1d4ed8" },
  { id: "amber", name: "Royal Amber", swatch: "#d97706", accent: "#b45309" },
  { id: "crimson", name: "Velvet Ruby", swatch: "#e11d48", accent: "#be123c" },
];

type ThemeContextValue = {
  theme: ThemeMode;
  palette: ColorPalette;
  toggleTheme: () => void;
  setTheme: (mode: ThemeMode) => void;
  setPalette: (palette: ColorPalette) => void;
};

const ThemeContext = createContext<ThemeContextValue>({
  theme: "light",
  palette: "teal",
  toggleTheme: () => {},
  setTheme: () => {},
  setPalette: () => {},
});

export function useTheme() {
  return useContext(ThemeContext);
}

const THEME_KEY = "kf_theme_mode";
const PALETTE_KEY = "kf_color_palette";

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>("light");
  const [palette, setPaletteState] = useState<ColorPalette>("teal");

  useEffect(() => {
    const savedTheme = localStorage.getItem(THEME_KEY);
    const savedPalette = localStorage.getItem(PALETTE_KEY);
    const initialTheme: ThemeMode =
      savedTheme === "dark" || savedTheme === "light"
        ? savedTheme
        : window.matchMedia?.("(prefers-color-scheme: dark)").matches
          ? "dark"
          : "light";
    const initialPalette: ColorPalette =
      PALETTES.some((p) => p.id === savedPalette) ? (savedPalette as ColorPalette) : "teal";

    document.documentElement.setAttribute("data-theme", initialTheme);
    document.documentElement.setAttribute("data-palette", initialPalette);
    // Sync initial state asynchronously from browser storage
    queueMicrotask(() => {
      setThemeState(initialTheme);
      setPaletteState(initialPalette);
    });
  }, []);

  const setTheme = useCallback((mode: ThemeMode) => {
    setThemeState(mode);
    localStorage.setItem(THEME_KEY, mode);
    document.documentElement.setAttribute("data-theme", mode);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(theme === "light" ? "dark" : "light");
  }, [theme, setTheme]);

  const setPalette = useCallback((next: ColorPalette) => {
    setPaletteState(next);
    localStorage.setItem(PALETTE_KEY, next);
    document.documentElement.setAttribute("data-palette", next);
  }, []);

  return (
    <ThemeContext.Provider value={{ theme, palette, toggleTheme, setTheme, setPalette }}>
      {children}
    </ThemeContext.Provider>
  );
}
