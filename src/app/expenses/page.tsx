"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { formatLagosDate, formatNaira, koboToNaira, nairaToKobo } from "@/lib/format";
import { useToast } from "@/components/ToastProvider";

type ExpenseRow = {
  id: string;
  title: string;
  category: string;
  amountKobo: number;
  date: string;
  description: string;
  status: "approved" | "pending";
  recordedByName: string;
};

export default function ExpensesPage() {
  const { showToast } = useToast();
  const [expenses, setExpenses] = useState<ExpenseRow[]>([]);
  const [totalKobo, setTotalKobo] = useState(0);
  const [canDelete, setCanDelete] = useState(false);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [statusFilter, setStatusFilter] = useState<"all" | "approved" | "pending">("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ExpenseRow | null>(null);
  const [title, setTitle] = useState("");
  const [expCategory, setExpCategory] = useState("Utilities");
  const [amountNaira, setAmountNaira] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<"approved" | "pending">("approved");
  const [saving, setSaving] = useState(false);

  const loadExpenses = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (category !== "All") params.set("category", category);
      const res = await fetch(`/api/expenses?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Forbidden");
        return;
      }
      setExpenses(data.expenses || []);
      setTotalKobo(data.totalKobo || 0);
      setCanDelete(Boolean(data.canDelete));
    } finally {
      setLoading(false);
    }
  }, [search, category]);

  useEffect(() => {
    const t = setTimeout(loadExpenses, 180);
    return () => clearTimeout(t);
  }, [loadExpenses]);

  const visible = useMemo(
    () => expenses.filter((e) => (statusFilter === "all" ? true : e.status === statusFilter)),
    [expenses, statusFilter],
  );

  const categoryTotals = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of visible) {
      map.set(e.category, (map.get(e.category) || 0) + e.amountKobo);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [visible]);

  function openNew() {
    setEditing(null);
    setTitle("");
    setExpCategory("Utilities");
    setAmountNaira("");
    setDate(new Date().toISOString().slice(0, 10));
    setDescription("");
    setStatus("approved");
    setModalOpen(true);
  }

  function openEdit(row: ExpenseRow) {
    setEditing(row);
    setTitle(row.title);
    setExpCategory(row.category);
    setAmountNaira(String(koboToNaira(row.amountKobo)));
    setDate(new Date(row.date).toISOString().slice(0, 10));
    setDescription(row.description);
    setStatus(row.status);
    setModalOpen(true);
  }

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        category: expCategory,
        amountKobo: nairaToKobo(Number(amountNaira)),
        date,
        description: description.trim(),
        status,
      };
      const res = await fetch(editing ? `/api/expenses/${editing.id}` : "/api/expenses", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Unable to save expense", "error");
        return;
      }
      showToast(editing ? "Expense updated" : "Expense recorded", "success");
      setModalOpen(false);
      loadExpenses();
    } finally {
      setSaving(false);
    }
  }

  async function quickApprove(row: ExpenseRow) {
    const res = await fetch(`/api/expenses/${row.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "approved" }),
    });
    if (res.ok) {
      showToast(`Approved "${row.title}"`, "success");
      loadExpenses();
    }
  }

  async function handleDelete(row: ExpenseRow) {
    if (!confirm(`Delete expense "${row.title}"? This action is audited.`)) return;
    const res = await fetch(`/api/expenses/${row.id}`, { method: "DELETE" });
    if (res.ok) {
      showToast("Expense removed", "info");
      loadExpenses();
    } else {
      const data = await res.json();
      showToast(data.error || "Unable to delete expense", "error");
    }
  }

  return (
    <AppShell title="Expenses" breadcrumb="Business Records / Operating Costs">
      {error ? (
        <div className="card panel" style={{ color: "var(--danger)" }}>{error}</div>
      ) : (
        <>
          {categoryTotals.length > 0 && (
            <section className="card panel" style={{ marginBottom: "16px" }}>
              <div className="panel-head">
                <h2>Spend Breakdown</h2>
                <strong style={{ color: "var(--teal-dark)" }}>Total: {formatNaira(totalKobo)}</strong>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "12px" }}>
                {categoryTotals.map(([cat, amt]) => {
                  const pct = totalKobo > 0 ? Math.round((amt / totalKobo) * 100) : 0;
                  return (
                    <div key={cat}>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", fontWeight: 800, marginBottom: "5px" }}>
                        <span>{cat}</span>
                        <span>{formatNaira(amt)} ({pct}%)</span>
                      </div>
                      <div className="progress-track">
                        <div className="progress-fill" style={{ width: `${Math.max(4, pct)}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          <div className="toolbar">
            <div className="toolbar-actions">
              <input className="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search expenses..." />
              <select className="search" style={{ minWidth: "150px" }} value={category} onChange={(e) => setCategory(e.target.value)}>
                {["All", "Utilities", "Purchases", "Maintenance", "Operations", "Logistics", "Other"].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <div className="slide-tabs">
                {(["all", "approved", "pending"] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    className={`slide-tab ${statusFilter === st ? "active" : ""}`}
                    style={{ textTransform: "capitalize" }}
                    onClick={() => setStatusFilter(st)}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>
            <button type="button" className="primary-button" onClick={openNew}>+ Add Expense</button>
          </div>

          <div className="card table-wrap">
            {loading ? (
              <div style={{ padding: "20px", display: "grid", gap: "10px" }}>
                {[1, 2, 3].map((n) => <div key={n} className="skeleton" style={{ height: "42px" }} />)}
              </div>
            ) : visible.length === 0 ? (
              <div style={{ padding: "36px 20px", textAlign: "center", color: "var(--muted)" }}>
                No operating expenses match this filter.
              </div>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>Expense</th>
                    <th>Category</th>
                    <th>Date</th>
                    <th>Recorded By</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th style={{ textAlign: "right" }}>Actions</th>
                  </tr>
                </thead>
                <tbody className="kf-stagger">
                  {visible.map((e) => (
                    <tr key={e.id}>
                      <td>
                        <strong>{e.title}</strong>
                        {e.description && <div style={{ fontSize: "11px", color: "var(--muted)" }}>{e.description}</div>}
                      </td>
                      <td>{e.category}</td>
                      <td>{formatLagosDate(e.date)}</td>
                      <td>{e.recordedByName}</td>
                      <td><strong>{formatNaira(e.amountKobo)}</strong></td>
                      <td><span className={`status ${e.status}`}>{e.status === "approved" ? "Approved" : "Pending"}</span></td>
                      <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                        {e.status === "pending" && (
                          <button type="button" className="panel-action" style={{ color: "var(--success)" }} onClick={() => quickApprove(e)}>
                            Approve
                          </button>
                        )}
                        <button type="button" className="panel-action" onClick={() => openEdit(e)}>Edit</button>
                        {canDelete && (
                          <button type="button" className="panel-action" style={{ color: "var(--danger)" }} onClick={() => handleDelete(e)}>
                            Delete
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}

      {modalOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-panel">
            <div className="modal-head">
              <h2>{editing ? "Edit Expense" : "Record Expense"}</h2>
              <button type="button" className="icon-button" onClick={() => setModalOpen(false)} aria-label="Close">×</button>
            </div>
            <form onSubmit={handleSave} className="form-grid">
              <label className="form-field full">
                Title *
                <input className="field-input" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Generator diesel & electricity" />
              </label>
              <label className="form-field">
                Category *
                <select className="field-input" value={expCategory} onChange={(e) => setExpCategory(e.target.value)}>
                  {["Utilities", "Purchases", "Maintenance", "Operations", "Logistics", "Other"].map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label className="form-field">
                Amount (₦) *
                <input className="field-input" type="number" min="1" step="0.01" required value={amountNaira} onChange={(e) => setAmountNaira(e.target.value)} />
              </label>
              <label className="form-field">
                Date *
                <input className="field-input" type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
              </label>
              <label className="form-field">
                Status
                <select className="field-input" value={status} onChange={(e) => setStatus(e.target.value as "approved" | "pending")}>
                  <option value="approved">Approved</option>
                  <option value="pending">Pending</option>
                </select>
              </label>
              <label className="form-field full">
                Notes (Optional)
                <textarea className="field-input" value={description} onChange={(e) => setDescription(e.target.value)} />
              </label>
              <div className="form-field full" style={{ flexDirection: "row", justifyContent: "flex-end", gap: "8px" }}>
                <button type="button" className="secondary-button" onClick={() => setModalOpen(false)}>Cancel</button>
                <button type="submit" className="primary-button" disabled={saving}>{saving ? "Saving..." : "Save Expense"}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
