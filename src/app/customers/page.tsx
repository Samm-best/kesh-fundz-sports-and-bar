"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { formatLagosDate, formatNaira, koboToNaira, nairaToKobo } from "@/lib/format";
import { useToast } from "@/components/ToastProvider";

type CustomerRow = {
  id: string;
  name: string;
  phone: string;
  email: string;
  notes: string;
  visitCount: number;
  totalSpentKobo: number;
  lastPurchaseAt: string | null;
  outstandingBalanceKobo?: number;
};

export default function CustomersPage() {
  const { showToast } = useToast();
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [canSeeBalance, setCanSeeBalance] = useState(false);
  const [selected, setSelected] = useState<CustomerRow | null>(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CustomerRow | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [balanceNaira, setBalanceNaira] = useState("0");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      const res = await fetch(`/api/customers?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setCustomers(data.customers || []);
        setCanSeeBalance(Boolean(data.canSeeBalance));
      }
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    const t = setTimeout(loadCustomers, 180);
    return () => clearTimeout(t);
  }, [loadCustomers]);

  const stats = useMemo(() => {
    const totalSpendKobo = customers.reduce((s, c) => s + c.totalSpentKobo, 0);
    const totalVisits = customers.reduce((s, c) => s + c.visitCount, 0);
    const totalOutstanding = customers.reduce((s, c) => s + (c.outstandingBalanceKobo || 0), 0);
    return { count: customers.length, totalSpendKobo, totalVisits, totalOutstanding };
  }, [customers]);

  function openNew() {
    setEditing(null);
    setName("");
    setPhone("");
    setEmail("");
    setBalanceNaira("0");
    setNotes("");
    setModalOpen(true);
  }

  function openEdit(c: CustomerRow) {
    setEditing(c);
    setName(c.name);
    setPhone(c.phone);
    setEmail(c.email);
    setBalanceNaira(String(koboToNaira(c.outstandingBalanceKobo || 0)));
    setNotes(c.notes);
    setModalOpen(true);
  }

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim(),
        notes: notes.trim(),
        ...(canSeeBalance ? { outstandingBalanceKobo: nairaToKobo(Number(balanceNaira) || 0) } : {}),
      };
      const res = await fetch(editing ? `/api/customers/${editing.id}` : "/api/customers", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Unable to save customer", "error");
        return;
      }
      showToast(editing ? "Customer updated" : "Customer added", "success");
      setModalOpen(false);
      loadCustomers();
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell title="Customers" breadcrumb="Business Records / Loyalty & Profiles">
      <div className="kpi-grid kf-stagger" style={{ marginBottom: "16px" }}>
        <div className="card kpi"><div className="kpi-top"><span>Registered Customers</span><span className="kpi-icon">#</span></div><div className="kpi-value">{stats.count}</div></div>
        <div className="card kpi"><div className="kpi-top"><span>Recorded Visits</span><span className="kpi-icon">✓</span></div><div className="kpi-value">{stats.totalVisits}</div></div>
        <div className="card kpi"><div className="kpi-top"><span>Lifetime Spend</span><span className="kpi-icon">₦</span></div><div className="kpi-value">{formatNaira(stats.totalSpendKobo)}</div></div>
        <div className="card kpi"><div className="kpi-top"><span>Outstanding Credit</span><span className="kpi-icon">!</span></div><div className="kpi-value">{canSeeBalance ? formatNaira(stats.totalOutstanding) : "Restricted"}</div></div>
      </div>

      <div className="toolbar">
        <input className="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search customer name or phone..." />
        <button type="button" className="primary-button" onClick={openNew}>+ Add Customer</button>
      </div>

      <div className="dashboard-grid" style={{ gridTemplateColumns: selected ? "minmax(0, 1.4fr) minmax(280px, 0.8fr)" : "1fr", marginTop: 0 }}>
        <div className="card table-wrap">
          {loading ? (
            <div style={{ padding: "20px", display: "grid", gap: "10px" }}>
              {[1, 2, 3].map((n) => <div key={n} className="skeleton" style={{ height: "42px" }} />)}
            </div>
          ) : customers.length === 0 ? (
            <div style={{ padding: "36px 20px", textAlign: "center", color: "var(--muted)" }}>
              No customer records yet. Walk-in sales do not require a customer profile.
            </div>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Phone</th>
                  <th>Visits</th>
                  <th>Total Spent</th>
                  {canSeeBalance && <th>Outstanding</th>}
                  <th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody className="kf-stagger">
                {customers.map((c) => (
                  <tr key={c.id} onClick={() => setSelected(c)} style={{ cursor: "pointer" }}>
                    <td><strong>{c.name}</strong></td>
                    <td>{c.phone || "—"}</td>
                    <td>{c.visitCount}</td>
                    <td><strong>{formatNaira(c.totalSpentKobo)}</strong></td>
                    {canSeeBalance && (
                      <td>
                        <span className={`status ${(c.outstandingBalanceKobo || 0) > 0 ? "low" : "active"}`}>
                          {formatNaira(c.outstandingBalanceKobo || 0)}
                        </span>
                      </td>
                    )}
                    <td style={{ textAlign: "right" }}>
                      <button type="button" className="panel-action" onClick={(e) => { e.stopPropagation(); openEdit(c); }}>Edit</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {selected && (
          <aside className="card panel kf-slide-panel">
            <div className="panel-head">
              <h2>{selected.name}</h2>
              <button type="button" className="panel-action" onClick={() => setSelected(null)}>Close</button>
            </div>
            <div style={{ display: "grid", gap: "8px", fontSize: "13px" }}>
              <div className="summary-row"><span>Phone</span><strong>{selected.phone || "—"}</strong></div>
              <div className="summary-row"><span>Email</span><strong>{selected.email || "—"}</strong></div>
              <div className="summary-row"><span>Visits</span><strong>{selected.visitCount}</strong></div>
              <div className="summary-row"><span>Lifetime Spend</span><strong>{formatNaira(selected.totalSpentKobo)}</strong></div>
              <div className="summary-row"><span>Last Purchase</span><strong>{selected.lastPurchaseAt ? formatLagosDate(selected.lastPurchaseAt) : "Never"}</strong></div>
              {canSeeBalance && (
                <div className="summary-row"><span>Outstanding Balance</span><strong>{formatNaira(selected.outstandingBalanceKobo || 0)}</strong></div>
              )}
              {selected.notes && (
                <div style={{ marginTop: "8px", padding: "10px", background: "var(--surface-alt)", borderRadius: "8px", color: "var(--muted)" }}>
                  {selected.notes}
                </div>
              )}
            </div>
          </aside>
        )}
      </div>

      {modalOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-panel">
            <div className="modal-head">
              <h2>{editing ? "Edit Customer" : "Add Customer"}</h2>
              <button type="button" className="icon-button" onClick={() => setModalOpen(false)} aria-label="Close">×</button>
            </div>
            <form onSubmit={handleSave} className="form-grid">
              <label className="form-field full">
                Customer Name *
                <input className="field-input" required value={name} onChange={(e) => setName(e.target.value)} />
              </label>
              <label className="form-field">
                Phone Number
                <input className="field-input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0803 000 0000" />
              </label>
              <label className="form-field">
                Email
                <input className="field-input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              </label>
              {canSeeBalance && (
                <label className="form-field full">
                  Outstanding Credit Balance (₦)
                  <input className="field-input" type="number" min="0" step="0.01" value={balanceNaira} onChange={(e) => setBalanceNaira(e.target.value)} />
                </label>
              )}
              <label className="form-field full">
                Notes
                <textarea className="field-input" value={notes} onChange={(e) => setNotes(e.target.value)} />
              </label>
              <div className="form-field full" style={{ flexDirection: "row", justifyContent: "flex-end", gap: "8px" }}>
                <button type="button" className="secondary-button" onClick={() => setModalOpen(false)}>Cancel</button>
                <button type="submit" className="primary-button" disabled={saving}>{saving ? "Saving..." : "Save Customer"}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
