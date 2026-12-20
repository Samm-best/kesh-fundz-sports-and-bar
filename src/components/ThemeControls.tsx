"use client";

import { useState } from "react";
import { PALETTES, useTheme } from "@/components/ThemeProvider";

export function ThemeControls({ compact = false }: { compact?: boolean }) {
  const { theme, palette, toggleTheme, setPalette } = useTheme();
  const [open, setOpen] = useState(false);

  return (
    <div className="theme-controls">
      <button
        type="button"
        className="icon-button theme-toggle"
        onClick={toggleTheme}
        aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
        title={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
        aria-pressed={theme === "dark"}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          {theme === "light" ? (
            <path d="M20.2 15.1A8.5 8.5 0 0 1 8.9 3.8 8.5 8.5 0 1 0 20.2 15.1Z" />
          ) : (
            <>
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" />
            </>
          )}
        </svg>
        {!compact && <span className="hidden md:inline">{theme === "light" ? "Dark" : "Light"}</span>}
      </button>

      <div style={{ position: "relative" }}>
        <button
          type="button"
          className="icon-button palette-toggle"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          aria-controls="color-palette-menu"
          aria-label="Choose color palette"
          title="Color Palette"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 3a9 9 0 1 0 0 18h1.1a2 2 0 0 0 1.5-3.3 1.5 1.5 0 0 1 1.1-2.5H18a3 3 0 0 0 3-3c0-5.1-4-9.2-9-9.2Z" />
            <circle cx="7.5" cy="11" r="1" />
            <circle cx="10" cy="7.5" r="1" />
            <circle cx="14" cy="7.5" r="1" />
            <circle cx="17" cy="11" r="1" />
          </svg>
          {!compact && <span className="hidden md:inline">Palette</span>}
        </button>

        {open && (
          <>
            <div
              onClick={() => setOpen(false)}
              style={{ position: "fixed", inset: 0, zIndex: 45 }}
              aria-hidden="true"
            />
            <div id="color-palette-menu" className="palette-popover card" role="menu" aria-label="Color palettes">
              <div className="palette-heading">
                <span>Accent color</span>
                <span className="palette-mode">{theme} mode</span>
              </div>
              <div style={{ display: "grid", gap: "6px" }}>
                {PALETTES.map((item) => {
                  const active = item.id === palette;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="menuitemradio"
                      aria-checked={active}
                      className={`palette-item ${active ? "active" : ""}`}
                      onClick={() => {
                        setPalette(item.id);
                        setOpen(false);
                      }}
                    >
                      <span
                        style={{
                          width: "16px",
                          height: "16px",
                          borderRadius: "50%",
                          background: `linear-gradient(135deg, ${item.swatch}, ${item.accent})`,
                          flexShrink: 0,
                        }}
                      />
                      <span>{item.name}</span>
                      {active && <span style={{ marginLeft: "auto", fontWeight: 900 }}>✓</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
