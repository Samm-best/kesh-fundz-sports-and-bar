"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { PALETTES, useTheme } from "@/components/ThemeProvider";
import { useToast } from "@/components/ToastProvider";

export default function SettingsPage() {
  const { showToast } = useToast();
  const { theme, setTheme, palette, setPalette } = useTheme();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [canWrite, setCanWrite] = useState(false);
  const [error, setError] = useState("");

  const [businessName, setBusinessName] = useState("");
  const [description, setDescription] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [receiptWidth, setReceiptWidth] = useState<"80mm" | "58mm" | "a4">("80mm");
  const [receiptFooter, setReceiptFooter] = useState("");
  const [defaultLowStockThreshold, setDefaultLowStockThreshold] = useState("10");
  const [allowCashierDiscount, setAllowCashierDiscount] = useState(false);
  const [maxDiscountPercent, setMaxDiscountPercent] = useState("20");
  const [allowNegativeStock, setAllowNegativeStock] = useState(false);
  const [backupPolicyNote, setBackupPolicyNote] = useState("");

  useEffect(() => {
    fetch("/api/settings")
      .then((res) => (res.ok ? res.json() : res.json().then((d) => Promise.reject(new Error(d.error || "Forbidden")))))
      .then((data) => {
        const s = data.settings;
        setCanWrite(Boolean(data.canWrite));
        setBusinessName(s.businessName || "");
        setDescription(s.description || "");
        setAddress(s.address || "");
        setPhone(s.phone || "");
        setEmail(s.email || "");
        setReceiptWidth(s.receiptWidth || "80mm");
        setReceiptFooter(s.receiptFooter || "");
        setDefaultLowStockThreshold(String(s.defaultLowStockThreshold ?? 10));
        setAllowCashierDiscount(Boolean(s.allowCashierDiscount));
        setMaxDiscountPercent(String(s.maxDiscountPercent ?? 20));
        setAllowNegativeStock(Boolean(s.allowNegativeStock));
        setBackupPolicyNote(s.backupPolicyNote || "");
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    if (!confirm("Save updated business and security settings?")) return;
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessName,
          description,
          address,
          phone,
          email,
          receiptWidth,
          receiptFooter,
          defaultLowStockThreshold: Number(defaultLowStockThreshold),
          allowCashierDiscount,
          maxDiscountPercent: Number(maxDiscountPercent),
          allowNegativeStock,
          backupPolicyNote,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Unable to save settings", "error");
        return;
      }
      showToast("Settings saved", "success");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell title="Settings" breadcrumb="Administration / Business & Appearance">
      <section className="card panel" style={{ maxWidth: "860px", marginBottom: "16px" }}>
        <div className="panel-head">
          <h2>Workspace Theme &amp; Color Palette</h2>
          <Link href="/terms" className="panel-action">Terms &amp; Conditions →</Link>
        </div>
        <div className="form-grid">
          <div className="form-field">
            Display Mode
            <div className="slide-tabs" style={{ width: "fit-content" }}>
              <button type="button" className={`slide-tab ${theme === "light" ? "active" : ""}`} onClick={() => setTheme("light")}>
                ☀️ Light Mode
              </button>
              <button type="button" className={`slide-tab ${theme === "dark" ? "active" : ""}`} onClick={() => setTheme("dark")}>
                🌙 Dark Mode
              </button>
            </div>
          </div>
          <div className="form-field">
            Brand Accent Palette
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              {PALETTES.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPalette(p.id)}
                  className={`category-chip ${palette === p.id ? "active" : ""}`}
                  style={{ minHeight: "38px", display: "inline-flex", alignItems: "center", gap: "8px" }}
                >
                  <span style={{ width: "12px", height: "12px", borderRadius: "50%", background: p.swatch, border: "1.5px solid #fff" }} />
                  {p.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {error ? (
        <div className="card panel" style={{ color: "var(--danger)", maxWidth: "860px" }}>{error}</div>
      ) : loading ? (
        <div className="skeleton" style={{ height: "320px", maxWidth: "860px" }} />
      ) : (
        <form onSubmit={handleSave} className="card panel" style={{ maxWidth: "860px" }}>
          <div className="panel-head"><h2>Business Profile, Receipts &amp; Policy</h2></div>
          <div className="form-grid">
            <label className="form-field">
              Business Display Name
              <input className="field-input" disabled={!canWrite} value={businessName} onChange={(e) => setBusinessName(e.target.value)} />
            </label>
            <label className="form-field full">
              Business Description
              <textarea className="field-input" maxLength={1000} disabled={!canWrite} value={description} onChange={(e) => setDescription(e.target.value)} />
            </label>
            <label className="form-field">
              Phone
              <input className="field-input" disabled={!canWrite} value={phone} onChange={(e) => setPhone(e.target.value)} />
            </label>
            <label className="form-field">
              Contact Email
              <input className="field-input" disabled={!canWrite} value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
            <label className="form-field">
              Receipt Width
              <select className="field-input" disabled={!canWrite} value={receiptWidth} onChange={(e) => setReceiptWidth(e.target.value as "80mm" | "58mm" | "a4")}>
                <option value="80mm">Thermal 80mm</option>
                <option value="58mm">Thermal 58mm</option>
                <option value="a4">Standard A4</option>
              </select>
            </label>
            <label className="form-field full">
              Business Address
              <input className="field-input" disabled={!canWrite} value={address} onChange={(e) => setAddress(e.target.value)} />
            </label>
            <label className="form-field full">
              Receipt Footer Message
              <input className="field-input" disabled={!canWrite} value={receiptFooter} onChange={(e) => setReceiptFooter(e.target.value)} />
            </label>
            <label className="form-field">
              Default Low-Stock Threshold
              <input className="field-input" type="number" min="0" disabled={!canWrite} value={defaultLowStockThreshold} onChange={(e) => setDefaultLowStockThreshold(e.target.value)} />
            </label>
            <label className="form-field">
              Max Discount (%)
              <input className="field-input" type="number" min="0" max="100" disabled={!canWrite} value={maxDiscountPercent} onChange={(e) => setMaxDiscountPercent(e.target.value)} />
            </label>
            <label className="form-field full" style={{ flexDirection: "row", alignItems: "center", gap: "10px" }}>
              <input type="checkbox" disabled={!canWrite} checked={allowCashierDiscount} onChange={(e) => setAllowCashierDiscount(e.target.checked)} />
              Allow cashiers to apply POS discounts
            </label>
            <label className="form-field full" style={{ flexDirection: "row", alignItems: "center", gap: "10px" }}>
              <input type="checkbox" disabled={!canWrite} checked={allowNegativeStock} onChange={(e) => setAllowNegativeStock(e.target.checked)} />
              Allow negative stock override (leave unchecked to block out-of-stock sales)
            </label>
            <label className="form-field full">
              Backup &amp; Retention Policy Note
              <textarea className="field-input" disabled={!canWrite} value={backupPolicyNote} onChange={(e) => setBackupPolicyNote(e.target.value)} />
            </label>
          </div>
          {canWrite && (
            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "18px" }}>
              <button type="submit" className="primary-button" disabled={saving}>{saving ? "Saving..." : "Save Settings"}</button>
            </div>
          )}
        </form>
      )}
    </AppShell>
  );
}
