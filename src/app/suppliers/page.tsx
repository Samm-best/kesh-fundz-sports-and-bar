"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { formatLagosDate, formatNaira, koboToNaira, nairaToKobo } from "@/lib/format";
import { useToast } from "@/components/ToastProvider";

type SupplierRow = {
  id: string;
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  productsSupplied: string;
  outstandingBalanceKobo: number;
  totalPurchasesKobo: number;
  lastPurchaseAt: string | null;
  notes: string;
};

export default function SuppliersPage() {
  const { showToast } = useToast();
  const [suppliers, setSuppliers] = useState<SupplierRow[]>([]);
  const [selected, setSelected] = useState<SupplierRow | null>(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SupplierRow | null>(null);
  const [name, setName] = useState("");
  const [contactPerson, setContactPerson] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [productsSupplied, setProductsSupplied] = useState("");
  const [balanceNaira, setBalanceNaira] = useState("0");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const loadSuppliers = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      const res = await fetch(`/api/suppliers?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Forbidden");
        return;
      }
      setSuppliers(data.suppliers || []);
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    const t = setTimeout(loadSuppliers, 180);
    return () => clearTimeout(t);
  }, [loadSuppliers]);

  const stats = useMemo(() => ({
    count: suppliers.length,
    totalPurchases: suppliers.reduce((s, x) => s + x.totalPurchasesKobo, 0),
    totalOwed: suppliers.reduce((s, x) => s + x.outstandingBalanceKobo, 0),
  }), [suppliers]);

  function openNew() {
    setEditing(null);
    setName("");
    setContactPerson("");
    setPhone("");
    setEmail("");
    setProductsSupplied("");
    setBalanceNaira("0");
    setNotes("");
    setModalOpen(true);
  }

  function openEdit(s: SupplierRow) {
    setEditing(s);
    setName(s.name);
    setContactPerson(s.contactPerson);
    setPhone(s.phone);
    setEmail(s.email);
    setProductsSupplied(s.productsSupplied);
    setBalanceNaira(String(koboToNaira(s.outstandingBalanceKobo)));
    setNotes(s.notes);
    setModalOpen(true);
  }

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        contactPerson: contactPerson.trim(),
        phone: phone.trim(),
        email: email.trim(),
        productsSupplied: productsSupplied.trim(),
        outstandingBalanceKobo: nairaToKobo(Number(balanceNaira) || 0),
        notes: notes.trim(),
      };
      const res = await fetch(editing ? `/api/suppliers/${editing.id}` : "/api/suppliers", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Unable to save supplier", "error");
        return;
      }
      showToast(editing ? "Supplier updated" : "Supplier added", "success");
      setModalOpen(false);
      loadSuppliers();
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell title="Suppliers" breadcrumb="Business Records / Vendors & Sourcing">
      {error ? (
        <div className="card panel" style={{ color: "var(--danger)" }}>{error}</div>
      ) : (
        <>
          <div className="kpi-grid kf-stagger" style={{ gridTemplateColumns: "repeat(3, minmax(0, 1fr))", marginBottom: "16px" }}>
            <div className="card kpi"><div className="kpi-top"><span>Active Suppliers</span><span className="kpi-icon">#</span></div><div className="kpi-value">{stats.count}</div></div>
            <div className="card kpi"><div className="kpi-top"><span>Recorded Purchases</span><span className="kpi-icon">₦</span></div><div className="kpi-value">{formatNaira(stats.totalPurchases)}</div></div>
            <div className="card kpi"><div className="kpi-top"><span>Outstanding Payables</span><span className="kpi-icon">!</span></div><div className="kpi-value">{formatNaira(stats.totalOwed)}</div></div>
          </div>

          <div className="toolbar">
            <input className="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search suppliers or products..." />
            <button type="button" className="primary-button" onClick={openNew}>+ Add Supplier</button>
          </div>

          <div className="dashboard-grid" style={{ gridTemplateColumns: selected ? "minmax(0, 1.4fr) minmax(280px, 0.8fr)" : "1fr", marginTop: 0 }}>
            <div className="card table-wrap">
              {loading ? (
                <div style={{ padding: "20px", display: "grid", gap: "10px" }}>
                  {[1, 2, 3].map((n) => <div key={n} className="skeleton" style={{ height: "42px" }} />)}
                </div>
              ) : suppliers.length === 0 ? (
                <div style={{ padding: "36px 20px", textAlign: "center", color: "var(--muted)" }}>
                  No suppliers added yet.
                </div>
              ) : (
                <table>
                  <thead>
                    <tr>
                      <th>Supplier</th>
                      <th>Contact</th>
                      <th>Products Supplied</th>
                      <th>Purchases</th>
                      <th>Owed</th>
                      <th style={{ textAlign: "right" }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody className="kf-stagger">
                    {suppliers.map((s) => (
                      <tr key={s.id} onClick={() => setSelected(s)} style={{ cursor: "pointer" }}>
                        <td><strong>{s.name}</strong></td>
                        <td>{s.phone || s.contactPerson || "—"}</td>
                        <td>{s.productsSupplied || "—"}</td>
                        <td>{formatNaira(s.totalPurchasesKobo)}</td>
                        <td>
                          <span className={`status ${s.outstandingBalanceKobo > 0 ? "low" : "active"}`}>
                            {formatNaira(s.outstandingBalanceKobo)}
                          </span>
                        </td>
                        <td style={{ textAlign: "right" }}>
                          <button type="button" className="panel-action" onClick={(e) => { e.stopPropagation(); openEdit(s); }}>Edit</button>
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
                  <div className="summary-row"><span>Contact Person</span><strong>{selected.contactPerson || "—"}</strong></div>
                  <div className="summary-row"><span>Phone</span><strong>{selected.phone || "—"}</strong></div>
                  <div className="summary-row"><span>Email</span><strong>{selected.email || "—"}</strong></div>
                  <div className="summary-row"><span>Products</span><strong>{selected.productsSupplied || "—"}</strong></div>
                  <div className="summary-row"><span>Total Purchases</span><strong>{formatNaira(selected.totalPurchasesKobo)}</strong></div>
                  <div className="summary-row"><span>Last Purchase</span><strong>{selected.lastPurchaseAt ? formatLagosDate(selected.lastPurchaseAt) : "—"}</strong></div>
                  <div className="summary-row"><span>Amount Owed</span><strong>{formatNaira(selected.outstandingBalanceKobo)}</strong></div>
                  {selected.notes && (
                    <div style={{ marginTop: "8px", padding: "10px", background: "var(--surface-alt)", borderRadius: "8px", color: "var(--muted)" }}>
                      {selected.notes}
                    </div>
                  )}
                </div>
              </aside>
            )}
          </div>
        </>
      )}

      {modalOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-panel">
            <div className="modal-head">
              <h2>{editing ? "Edit Supplier" : "Add Supplier"}</h2>
              <button type="button" className="icon-button" onClick={() => setModalOpen(false)} aria-label="Close">×</button>
            </div>
            <form onSubmit={handleSave} className="form-grid">
              <label className="form-field full">
                Supplier Name *
                <input className="field-input" required value={name} onChange={(e) => setName(e.target.value)} />
              </label>
              <label className="form-field">
                Contact Person
                <input className="field-input" value={contactPerson} onChange={(e) => setContactPerson(e.target.value)} />
              </label>
              <label className="form-field">
                Phone
                <input className="field-input" value={phone} onChange={(e) => setPhone(e.target.value)} />
              </label>
              <label className="form-field">
                Email
                <input className="field-input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              </label>
              <label className="form-field">
                Amount Owed (₦)
                <input className="field-input" type="number" min="0" step="0.01" value={balanceNaira} onChange={(e) => setBalanceNaira(e.target.value)} />
              </label>
              <label className="form-field full">
                Products Supplied
                <input className="field-input" value={productsSupplied} onChange={(e) => setProductsSupplied(e.target.value)} placeholder="e.g. Beer crates, bottled water, soft drinks" />
              </label>
              <label className="form-field full">
                Notes
                <textarea className="field-input" value={notes} onChange={(e) => setNotes(e.target.value)} />
              </label>
              <div className="form-field full" style={{ flexDirection: "row", justifyContent: "flex-end", gap: "8px" }}>
                <button type="button" className="secondary-button" onClick={() => setModalOpen(false)}>Cancel</button>
                <button type="submit" className="primary-button" disabled={saving}>{saving ? "Saving..." : "Save Supplier"}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
