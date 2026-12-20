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
        className="icon-button"
        onClick={toggleTheme}
        aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
        title={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
      >
        <span aria-hidden="true" style={{ fontSize: "15px" }}>
          {theme === "light" ? "🌙" : "☀️"}
        </span>
        {!compact && <span className="hidden md:inline">{theme === "light" ? "Dark" : "Light"}</span>}
      </button>

      <div style={{ position: "relative" }}>
        <button
          type="button"
          className="icon-button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          aria-label="Choose color palette"
          title="Color Palette"
        >
          <span
            aria-hidden="true"
            style={{
              width: "14px",
              height: "14px",
              borderRadius: "50%",
              background: PALETTES.find((p) => p.id === palette)?.swatch || "#10afb2",
              border: "2px solid var(--surface)",
              boxShadow: "0 0 0 1px var(--line)",
            }}
          />
          {!compact && <span className="hidden md:inline">Palette</span>}
        </button>

        {open && (
          <>
            <div
              onClick={() => setOpen(false)}
              style={{ position: "fixed", inset: 0, zIndex: 45 }}
              aria-hidden="true"
            />
            <div className="palette-popover card" role="menu" aria-label="Color palettes">
              <div style={{ fontSize: "11px", fontWeight: 800, color: "var(--muted)", textTransform: "uppercase", letterSpacing: "0.8px", marginBottom: "8px" }}>
                Color Palette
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
