"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { formatLagosDateTime } from "@/lib/format";
import { roleLabel, type UserRole } from "@/lib/rbac";
import { useToast } from "@/components/ToastProvider";

type StaffRow = {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  active: boolean;
  lastLoginAt: string | null;
};

type LogRow = {
  id: string;
  actorName: string;
  actorRole: string;
  action: string;
  summary: string;
  createdAt: string;
};

export default function StaffPage() {
  const { showToast } = useToast();
  const [staff, setStaff] = useState<StaffRow[]>([]);
  const [logs, setLogs] = useState<LogRow[]>([]);
  const [canManage, setCanManage] = useState(false);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<UserRole>("cashier");
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);

  const [resetTarget, setResetTarget] = useState<StaffRow | null>(null);
  const [newPassword, setNewPassword] = useState("");

  const loadStaff = useCallback(async () => {
    try {
      const res = await fetch("/api/staff");
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Forbidden");
        return;
      }
      setStaff(data.staff || []);
      setLogs(data.activityLogs || []);
      setCanManage(Boolean(data.canManage));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/staff")
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (!active) return;
        if (!ok) setError(data.error || "Forbidden");
        else {
          setStaff(data.staff || []);
          setLogs(data.activityLogs || []);
          setCanManage(Boolean(data.canManage));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const visibleStaff = useMemo(
    () => staff.filter((u) => !search || `${u.name} ${u.email} ${u.role}`.toLowerCase().includes(search.toLowerCase())),
    [staff, search],
  );

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/staff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, phone, role, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Unable to create staff account", "error");
        return;
      }
      showToast("Staff account created", "success");
      setCreateOpen(false);
      setName("");
      setEmail("");
      setPhone("");
      setPassword("");
      loadStaff();
    } finally {
      setSaving(false);
    }
  }

  async function updateStaff(id: string, patch: Record<string, unknown>, message: string) {
    const res = await fetch(`/api/staff/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || "Update failed", "error");
      return;
    }
    showToast(message, "success");
    loadStaff();
  }

  async function handlePasswordReset(event: React.FormEvent) {
    event.preventDefault();
    if (!resetTarget) return;
    await updateStaff(resetTarget.id, { newPassword }, `Password reset for ${resetTarget.name}`);
    setResetTarget(null);
    setNewPassword("");
  }

  return (
    <AppShell title="Staff & Access" breadcrumb="Administration / Roles & Audit">
      {error ? (
        <div className="card panel" style={{ color: "var(--danger)" }}>{error}</div>
      ) : (
        <>
          <div className="kpi-grid kf-stagger" style={{ gridTemplateColumns: "repeat(3, minmax(0, 1fr))", marginBottom: "16px" }}>
            <div className="card kpi"><div className="kpi-top"><span>Total Staff</span><span className="kpi-icon">#</span></div><div className="kpi-value">{staff.length}</div></div>
            <div className="card kpi"><div className="kpi-top"><span>Active Accounts</span><span className="kpi-icon">✓</span></div><div className="kpi-value">{staff.filter((s) => s.active).length}</div></div>
            <div className="card kpi"><div className="kpi-top"><span>Cashiers</span><span className="kpi-icon">POS</span></div><div className="kpi-value">{staff.filter((s) => s.role === "cashier").length}</div></div>
          </div>

          <div className="toolbar">
            <input className="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search staff name, email or role..." />
            {canManage && (
              <button type="button" className="primary-button" onClick={() => setCreateOpen(true)}>+ Add Staff</button>
            )}
          </div>

          <div className="card table-wrap">
            {loading ? (
              <div style={{ padding: "20px", display: "grid", gap: "10px" }}>
                {[1, 2, 3].map((n) => <div key={n} className="skeleton" style={{ height: "42px" }} />)}
              </div>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Last Login</th>
                    <th>Status</th>
                    {canManage && <th style={{ textAlign: "right" }}>Actions</th>}
                  </tr>
                </thead>
                <tbody className="kf-stagger">
                  {visibleStaff.map((u) => (
                    <tr key={u.id}>
                      <td><strong>{u.name}</strong></td>
                      <td>{u.email}</td>
                      <td>
                        {canManage ? (
                          <select
                            className="field-input"
                            style={{ minHeight: "36px", width: "145px" }}
                            value={u.role}
                            onChange={(e) => updateStaff(u.id, { role: e.target.value }, `Role updated for ${u.name}`)}
                          >
                            <option value="super_admin">Super Admin</option>
                            <option value="manager">Manager</option>
                            <option value="cashier">Cashier</option>
                          </select>
                        ) : (
                          roleLabel(u.role)
                        )}
                      </td>
                      <td>{u.lastLoginAt ? formatLagosDateTime(u.lastLoginAt) : "Never"}</td>
                      <td><span className={`status ${u.active ? "active" : "inactive"}`}>{u.active ? "Active" : "Inactive"}</span></td>
                      {canManage && (
                        <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                          <button type="button" className="panel-action" onClick={() => setResetTarget(u)}>Reset Password</button>
                          <button
                            type="button"
                            className="panel-action"
                            style={{ color: u.active ? "var(--danger)" : "var(--success)" }}
                            onClick={() => updateStaff(u.id, { active: !u.active }, `${u.name} ${u.active ? "deactivated" : "activated"}`)}
                          >
                            {u.active ? "Deactivate" : "Activate"}
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {logs.length > 0 && (
            <section className="card panel" style={{ marginTop: "16px" }}>
              <div className="panel-head"><h2>Recent Activity &amp; Audit Trail</h2></div>
              {logs.map((l) => (
                <div className="list-row" key={l.id}>
                  <div>
                    <div className="row-title">{l.summary}</div>
                    <div className="row-sub">{l.actorName} ({l.actorRole}) · {l.action}</div>
                  </div>
                  <div style={{ fontSize: "12px", color: "var(--muted)" }}>{formatLagosDateTime(l.createdAt)}</div>
                </div>
              ))}
            </section>
          )}
        </>
      )}

      {createOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-panel">
            <div className="modal-head">
              <h2>Provision Staff Account</h2>
              <button type="button" className="icon-button" onClick={() => setCreateOpen(false)} aria-label="Close">×</button>
            </div>
            <form onSubmit={handleCreate} className="form-grid">
              <label className="form-field">
                Full Name *
                <input className="field-input" required value={name} onChange={(e) => setName(e.target.value)} />
              </label>
              <label className="form-field">
                Email *
                <input className="field-input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
              </label>
              <label className="form-field">
                Phone
                <input className="field-input" value={phone} onChange={(e) => setPhone(e.target.value)} />
              </label>
              <label className="form-field">
                Role *
                <select className="field-input" value={role} onChange={(e) => setRole(e.target.value as UserRole)}>
                  <option value="cashier">Cashier</option>
                  <option value="manager">Manager</option>
                  <option value="super_admin">Super Admin</option>
                </select>
              </label>
              <label className="form-field full">
                Initial Password (min 8 characters) *
                <input className="field-input" type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
              </label>
              <div className="form-field full" style={{ flexDirection: "row", justifyContent: "flex-end", gap: "8px" }}>
                <button type="button" className="secondary-button" onClick={() => setCreateOpen(false)}>Cancel</button>
                <button type="submit" className="primary-button" disabled={saving}>{saving ? "Creating..." : "Create Staff"}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {resetTarget && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-panel">
            <div className="modal-head">
              <h2>Reset Password: {resetTarget.name}</h2>
              <button type="button" className="icon-button" onClick={() => setResetTarget(null)} aria-label="Close">×</button>
            </div>
            <form onSubmit={handlePasswordReset} style={{ display: "grid", gap: "14px" }}>
              <label className="form-field">
                New Password (min 8 characters) *
                <input className="field-input" type="password" required minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
              </label>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
                <button type="button" className="secondary-button" onClick={() => setResetTarget(null)}>Cancel</button>
                <button type="submit" className="primary-button">Update Password</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
