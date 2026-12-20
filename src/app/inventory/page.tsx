"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { formatNaira } from "@/lib/format";
import { useToast } from "@/components/ToastProvider";

type ProductItem = {
  id: string;
  code: string;
  name: string;
  category: string;
  costPriceKobo?: number;
  sellingPriceKobo: number;
  quantity: number;
  lowStockThreshold: number;
};

export default function InventoryPage() {
  const { showToast } = useToast();
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [canSeeCost, setCanSeeCost] = useState(false);
  const [filter, setFilter] = useState<"all" | "low" | "out">("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [adjustTarget, setAdjustTarget] = useState<ProductItem | null>(null);
  const [movType, setMovType] = useState<"purchase" | "adjustment" | "damaged" | "expired">("purchase");
  const [movQty, setMovQty] = useState("10");
  const [movReason, setMovReason] = useState("");
  const [savingMov, setSavingMov] = useState(false);

  const loadInventory = useCallback(async () => {
    try {
      const res = await fetch("/api/products");
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Forbidden");
        return;
      }
      setProducts(data.products || []);
      setCanSeeCost(Boolean(data.canSeeCost));
    } catch {
      setError("Unable to load inventory");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/products")
      .then((res) => res.json().then((d) => ({ ok: res.ok, d })))
      .then(({ ok, d }) => {
        if (!active) return;
        if (!ok) setError(d.error || "Forbidden");
        else {
          setProducts(d.products || []);
          setCanSeeCost(Boolean(d.canSeeCost));
        }
      })
      .catch(() => { if (active) setError("Unable to load inventory"); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const summary = useMemo(() => {
    const totalUnits = products.reduce((a, p) => a + p.quantity, 0);
    const low = products.filter((p) => p.quantity > 0 && p.quantity <= p.lowStockThreshold).length;
    const out = products.filter((p) => p.quantity === 0).length;
    const costValueKobo = products.reduce((a, p) => a + (p.costPriceKobo || 0) * p.quantity, 0);
    return { items: products.length, totalUnits, low, out, costValueKobo };
  }, [products]);

  const visible = useMemo(() => {
    return products.filter((p) => {
      if (filter === "low" && !(p.quantity > 0 && p.quantity <= p.lowStockThreshold)) return false;
      if (filter === "out" && p.quantity !== 0) return false;
      if (search && !`${p.name} ${p.code} ${p.category}`.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
  }, [products, filter, search]);

  async function handleQuickAdjust(e: React.FormEvent) {
    e.preventDefault();
    if (!adjustTarget) return;
    setSavingMov(true);
    try {
      const res = await fetch("/api/stock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: adjustTarget.id,
          type: movType,
          quantity: Number(movQty),
          reason: movReason.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Unable to update stock", "error");
        return;
      }
      showToast(`${adjustTarget.name} updated to ${data.newQuantity} units`, "success");
      setAdjustTarget(null);
      setMovReason("");
      loadInventory();
    } finally {
      setSavingMov(false);
    }
  }

  return (
    <AppShell title="Inventory" breadcrumb="Products & Stock / Valuation & Status">
      {error ? (
        <div className="card panel" style={{ color: "var(--danger)" }}>{error}</div>
      ) : (
        <>
          <div className="kpi-grid kf-stagger" style={{ marginBottom: "16px" }}>
            <div className="card kpi">
              <div className="kpi-top"><span>Active SKUs</span><span className="kpi-icon">#</span></div>
              <div className="kpi-value">{summary.items}</div>
              <div className="kpi-change muted">{summary.totalUnits} total units</div>
            </div>
            <div className="card kpi">
              <div className="kpi-top"><span>Low Stock</span><span className="kpi-icon">!</span></div>
              <div className="kpi-value">{summary.low}</div>
              <div className="kpi-change warn">At or below threshold</div>
            </div>
            <div className="card kpi">
              <div className="kpi-top"><span>Out of Stock</span><span className="kpi-icon">0</span></div>
              <div className="kpi-value">{summary.out}</div>
              <div className="kpi-change warn">Disabled in POS</div>
            </div>
            <div className="card kpi">
              <div className="kpi-top"><span>Est. Stock Value (Cost)</span><span className="kpi-icon">₦</span></div>
              <div className="kpi-value">{canSeeCost ? formatNaira(summary.costValueKobo) : "Restricted"}</div>
              <div className="kpi-change muted">On-hand qty × cost price</div>
            </div>
          </div>

          <div className="toolbar">
            <div className="toolbar-actions">
              <input className="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Filter inventory..." />
              <div className="slide-tabs">
                {[
                  { id: "all" as const, label: "All Levels" },
                  { id: "low" as const, label: `Low (${summary.low})` },
                  { id: "out" as const, label: `Out (${summary.out})` },
                ].map((tab) => (
                  <button key={tab.id} type="button" className={`slide-tab ${filter === tab.id ? "active" : ""}`} onClick={() => setFilter(tab.id)}>
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
            {canSeeCost && (
              <Link href="/stock" className="primary-button">Movement Ledger →</Link>
            )}
          </div>

          <div className="card table-wrap">
            {loading ? (
              <div style={{ padding: "20px", display: "grid", gap: "10px" }}>
                {[1, 2, 3, 4].map((n) => <div key={n} className="skeleton" style={{ height: "42px" }} />)}
              </div>
            ) : visible.length === 0 ? (
              <div style={{ padding: "36px 20px", textAlign: "center", color: "var(--muted)" }}>
                No inventory items match this filter.
              </div>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Category</th>
                    <th>On Hand</th>
                    <th>Threshold</th>
                    {canSeeCost && <th>Cost Valuation</th>}
                    <th>Status</th>
                    {canSeeCost && <th style={{ textAlign: "right" }}>Quick Action</th>}
                  </tr>
                </thead>
                <tbody className="kf-stagger">
                  {visible.map((p) => {
                    const status = p.quantity === 0 ? "Out" : p.quantity <= p.lowStockThreshold ? "Low" : "In";
                    return (
                      <tr key={p.id}>
                        <td>
                          <strong>{p.name}</strong>
                          <div style={{ fontSize: "11px", color: "var(--muted)" }}>{p.code}</div>
                        </td>
                        <td>{p.category}</td>
                        <td><strong>{p.quantity} units</strong></td>
                        <td>{p.lowStockThreshold}</td>
                        {canSeeCost && <td>{formatNaira((p.costPriceKobo || 0) * p.quantity)}</td>}
                        <td><span className={`status ${status.toLowerCase()}`}>{status === "In" ? "In Stock" : status}</span></td>
                        {canSeeCost && (
                          <td style={{ textAlign: "right" }}>
                            <button
                              type="button"
                              className="panel-action"
                              onClick={() => {
                                setAdjustTarget(p);
                                setMovType("purchase");
                                setMovQty("10");
                                setMovReason("");
                              }}
                            >
                              Restock / Adjust
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}

      {adjustTarget && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-panel">
            <div className="modal-head">
              <h2>Adjust Stock: {adjustTarget.name}</h2>
              <button type="button" className="icon-button" onClick={() => setAdjustTarget(null)} aria-label="Close">×</button>
            </div>
            <p style={{ marginTop: 0, fontSize: "13px", color: "var(--muted)" }}>
              Current balance: <strong>{adjustTarget.quantity} units</strong> ({adjustTarget.code})
            </p>
            <form onSubmit={handleQuickAdjust} className="form-grid">
              <label className="form-field">
                Movement Type *
                <select className="field-input" value={movType} onChange={(e) => setMovType(e.target.value as typeof movType)}>
                  <option value="purchase">Purchase / Restock (+)</option>
                  <option value="adjustment">Audit Adjustment (+ / −)</option>
                  <option value="damaged">Damaged / Breakage (−)</option>
                  <option value="expired">Expired Stock (−)</option>
                </select>
              </label>
              <label className="form-field">
                Quantity *
                <input className="field-input" type="number" required value={movQty} onChange={(e) => setMovQty(e.target.value)} />
              </label>
              <label className="form-field full">
                Reason *
                <textarea className="field-input" required minLength={3} value={movReason} onChange={(e) => setMovReason(e.target.value)} placeholder="e.g. Supplier delivery or physical count adjustment" />
              </label>
              <div className="form-field full" style={{ flexDirection: "row", justifyContent: "flex-end", gap: "8px" }}>
                <button type="button" className="secondary-button" onClick={() => setAdjustTarget(null)}>Cancel</button>
                <button type="submit" className="primary-button" disabled={savingMov}>{savingMov ? "Saving..." : "Apply Movement"}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
