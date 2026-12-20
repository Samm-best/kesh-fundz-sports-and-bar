"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { formatLagosDateTime } from "@/lib/format";
import { roleLabel, type UserRole } from "@/lib/rbac";
import { PALETTES, useTheme } from "@/components/ThemeProvider";
import { useToast } from "@/components/ToastProvider";

export default function ProfilePage() {
  const { showToast } = useToast();
  const { theme, setTheme, palette, setPalette } = useTheme();
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<UserRole>("cashier");
  const [lastLoginAt, setLastLoginAt] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPass, setSavingPass] = useState(false);

  useEffect(() => {
    fetch("/api/profile")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.profile) {
          setName(data.profile.name);
          setEmail(data.profile.email);
          setPhone(data.profile.phone || "");
          setRole(data.profile.role);
          setLastLoginAt(data.profile.lastLoginAt);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  async function handleProfileSave(event: React.FormEvent) {
    event.preventDefault();
    setSavingProfile(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, phone }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Unable to update profile", "error");
        return;
      }
      showToast("Profile updated", "success");
    } finally {
      setSavingProfile(false);
    }
  }

  async function handlePasswordChange(event: React.FormEvent) {
    event.preventDefault();
    setSavingPass(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Unable to change password", "error");
        return;
      }
      showToast("Password changed securely", "success");
      setCurrentPassword("");
      setNewPassword("");
    } finally {
      setSavingPass(false);
    }
  }

  return (
    <AppShell title="My Profile" breadcrumb="Account / Security & Preferences">
      {loading ? (
        <div className="skeleton" style={{ height: "260px" }} />
      ) : (
        <div style={{ display: "grid", gap: "16px" }}>
          <section className="card panel">
            <div className="panel-head">
              <h2>Personal Appearance</h2>
              <Link href="/terms" className="panel-action">View Terms &amp; Conditions →</Link>
            </div>
            <div className="form-grid">
              <div className="form-field">
                Theme Mode
                <div className="slide-tabs" style={{ width: "fit-content" }}>
                  <button type="button" className={`slide-tab ${theme === "light" ? "active" : ""}`} onClick={() => setTheme("light")}>☀️ Light</button>
                  <button type="button" className={`slide-tab ${theme === "dark" ? "active" : ""}`} onClick={() => setTheme("dark")}>🌙 Dark</button>
                </div>
              </div>
              <div className="form-field">
                Color Palette
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                  {PALETTES.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setPalette(p.id)}
                      className={`category-chip ${palette === p.id ? "active" : ""}`}
                      style={{ minHeight: "36px", display: "inline-flex", alignItems: "center", gap: "7px" }}
                    >
                      <span style={{ width: "11px", height: "11px", borderRadius: "50%", background: p.swatch, border: "1.5px solid #fff" }} />
                      {p.name}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>

          <div className="dashboard-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", marginTop: 0 }}>
            <form onSubmit={handleProfileSave} className="card panel">
              <div className="panel-head">
                <h2>Personal Details</h2>
                <span className="status active">{roleLabel(role)}</span>
              </div>
              <div style={{ display: "grid", gap: "14px" }}>
                <label className="form-field">
                  Full Name
                  <input className="field-input" required value={name} onChange={(e) => setName(e.target.value)} />
                </label>
                <label className="form-field">
                  Email (Managed by Super Admin)
                  <input className="field-input" disabled value={email} />
                </label>
                <label className="form-field">
                  Phone Number
                  <input className="field-input" value={phone} onChange={(e) => setPhone(e.target.value)} />
                </label>
                <div style={{ fontSize: "12px", color: "var(--muted)" }}>
                  Last login: {lastLoginAt ? formatLagosDateTime(lastLoginAt) : "Current session"}
                </div>
                <button type="submit" className="primary-button" disabled={savingProfile}>
                  {savingProfile ? "Saving..." : "Update Profile"}
                </button>
              </div>
            </form>

            <form onSubmit={handlePasswordChange} className="card panel">
              <div className="panel-head"><h2>Change Password</h2></div>
              <div style={{ display: "grid", gap: "14px" }}>
                <label className="form-field">
                  Current Password
                  <input className="field-input" type="password" required value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
                </label>
                <label className="form-field">
                  New Password (min 8 characters)
                  <input className="field-input" type="password" required minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
                </label>
                {newPassword.length > 0 && (
                  <div style={{ fontSize: "12px", fontWeight: 700, color: newPassword.length >= 12 ? "var(--success)" : newPassword.length >= 8 ? "var(--warning)" : "var(--danger)" }}>
                    Strength: {newPassword.length >= 12 ? "Strong passphrase" : newPassword.length >= 8 ? "Acceptable (12+ recommended)" : "Too short"}
                  </div>
                )}
                <button type="submit" className="secondary-button" disabled={savingPass}>
                  {savingPass ? "Updating..." : "Update Password"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
