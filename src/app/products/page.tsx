"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { formatNaira } from "@/lib/format";
import { useToast } from "@/components/ToastProvider";

type ProductRow = {
  id: string;
  code: string;
  name: string;
  category: string;
  sellingPriceKobo: number;
  costPriceKobo?: number;
  quantity: number;
  lowStockThreshold: number;
  archived: boolean;
};

export default function ProductsPage() {
  const { showToast } = useToast();
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [canSeeCost, setCanSeeCost] = useState(false);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [includeArchived, setIncludeArchived] = useState(false);
  const [viewMode, setViewMode] = useState<"table" | "cards">("table");
  const [loading, setLoading] = useState(true);
  const [archiveTarget, setArchiveTarget] = useState<ProductRow | null>(null);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (category !== "All") params.set("category", category);
      if (includeArchived) params.set("includeArchived", "true");
      const res = await fetch(`/api/products?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setProducts(data.products || []);
        setCanSeeCost(Boolean(data.canSeeCost));
      }
    } finally {
      setLoading(false);
    }
  }, [search, category, includeArchived]);

  useEffect(() => {
    const t = setTimeout(loadProducts, 180);
    return () => clearTimeout(t);
  }, [loadProducts]);

  const counts = useMemo(() => {
    const active = products.filter((p) => !p.archived);
    return {
      total: active.length,
      inStock: active.filter((p) => p.quantity > p.lowStockThreshold).length,
      low: active.filter((p) => p.quantity > 0 && p.quantity <= p.lowStockThreshold).length,
      out: active.filter((p) => p.quantity === 0).length,
    };
  }, [products]);

  async function confirmArchive() {
    if (!archiveTarget) return;
    const res = await fetch(`/api/products/${archiveTarget.id}`, {
      method: archiveTarget.archived ? "PATCH" : "DELETE",
      headers: { "Content-Type": "application/json" },
      body: archiveTarget.archived ? JSON.stringify({ archived: false }) : undefined,
    });
    if (res.ok) {
      showToast(archiveTarget.archived ? "Product restored" : "Product archived", "success");
      setArchiveTarget(null);
      loadProducts();
    } else {
      const data = await res.json();
      showToast(data.error || "Action failed", "error");
    }
  }

  return (
    <AppShell title="Products" breadcrumb="Products & Stock / Catalogue">
      <div className="kpi-grid kf-stagger" style={{ marginBottom: "16px" }}>
        <div className="card kpi"><div className="kpi-top"><span>Active Items</span><span className="kpi-icon">#</span></div><div className="kpi-value">{counts.total}</div></div>
        <div className="card kpi"><div className="kpi-top"><span>In Stock</span><span className="kpi-icon">✓</span></div><div className="kpi-value">{counts.inStock}</div></div>
        <div className="card kpi"><div className="kpi-top"><span>Low Stock</span><span className="kpi-icon">!</span></div><div className="kpi-value">{counts.low}</div></div>
        <div className="card kpi"><div className="kpi-top"><span>Out of Stock</span><span className="kpi-icon">0</span></div><div className="kpi-value">{counts.out}</div></div>
      </div>

      <div className="toolbar">
        <div className="toolbar-actions">
          <input
            className="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, code or category..."
          />
          <select className="search" style={{ minWidth: "150px" }} value={category} onChange={(e) => setCategory(e.target.value)}>
            {["All", "Drinks", "Spirits & Wine", "Food", "Grill", "Snacks", "Other"].map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <div className="slide-tabs">
            <button type="button" className={`slide-tab ${viewMode === "table" ? "active" : ""}`} onClick={() => setViewMode("table")}>Table</button>
            <button type="button" className={`slide-tab ${viewMode === "cards" ? "active" : ""}`} onClick={() => setViewMode("cards")}>Cards</button>
          </div>
          {canSeeCost && (
            <label style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "13px", fontWeight: 700, cursor: "pointer" }}>
              <input type="checkbox" checked={includeArchived} onChange={(e) => setIncludeArchived(e.target.checked)} />
              Show archived
            </label>
          )}
        </div>
        {canSeeCost && (
          <Link href="/products/new" className="primary-button">+ Add Product</Link>
        )}
      </div>

      {loading ? (
        <div className="card panel" style={{ display: "grid", gap: "10px" }}>
          {[1, 2, 3, 4].map((n) => <div key={n} className="skeleton" style={{ height: "42px" }} />)}
        </div>
      ) : products.length === 0 ? (
        <div className="card panel" style={{ padding: "36px 20px", textAlign: "center", color: "var(--muted)" }}>
          No products found. {canSeeCost ? "Click \"+ Add Product\" to create your first item." : ""}
        </div>
      ) : viewMode === "cards" ? (
        <div className="module-grid kf-stagger">
          {products.map((p) => {
            const status = p.archived ? "Archived" : p.quantity === 0 ? "Out" : p.quantity <= p.lowStockThreshold ? "Low" : "In";
            return (
              <article key={p.id} className="card module-card">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px" }}>
                  <span style={{ fontSize: "11px", fontWeight: 800, color: "var(--muted)" }}>{p.code} · {p.category}</span>
                  <span className={`status ${status.toLowerCase()}`}>{status === "In" ? "In Stock" : status}</span>
                </div>
                <h2>{p.name}</h2>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginTop: "8px" }}>
                  <strong style={{ fontSize: "18px", color: "var(--teal-dark)" }}>{formatNaira(p.sellingPriceKobo)}</strong>
                  <span style={{ fontSize: "12.5px", color: "var(--muted)" }}>{p.quantity} units</span>
                </div>
                {canSeeCost && (
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "12px", paddingTop: "10px", borderTop: "1px solid var(--line-soft)" }}>
                    <span style={{ fontSize: "12px", color: "var(--muted)" }}>Cost: {formatNaira(p.costPriceKobo || 0)}</span>
                    <div>
                      <Link href={`/products/${p.id}/edit`} className="panel-action">Edit</Link>
                      <button type="button" className="panel-action" style={{ color: p.archived ? "var(--success)" : "var(--danger)" }} onClick={() => setArchiveTarget(p)}>
                        {p.archived ? "Restore" : "Archive"}
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      ) : (
        <div className="card table-wrap">
          <table>
            <thead>
              <tr>
                <th>Product</th>
                <th>Code</th>
                <th>Category</th>
                {canSeeCost && <th>Cost Price</th>}
                <th>Selling Price</th>
                <th>Stock</th>
                <th>Status</th>
                {canSeeCost && <th style={{ textAlign: "right" }}>Actions</th>}
              </tr>
            </thead>
            <tbody className="kf-stagger">
              {products.map((p) => {
                const status = p.archived ? "Archived" : p.quantity === 0 ? "Out" : p.quantity <= p.lowStockThreshold ? "Low" : "In";
                return (
                  <tr key={p.id}>
                    <td><strong>{p.name}</strong></td>
                    <td>{p.code}</td>
                    <td>{p.category}</td>
                    {canSeeCost && <td>{formatNaira(p.costPriceKobo || 0)}</td>}
                    <td><strong>{formatNaira(p.sellingPriceKobo)}</strong></td>
                    <td>{p.quantity} units</td>
                    <td><span className={`status ${status.toLowerCase()}`}>{status === "In" ? "In Stock" : status}</span></td>
                    {canSeeCost && (
                      <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                        <Link href={`/products/${p.id}/edit`} className="panel-action">Edit</Link>
                        <button
                          type="button"
                          className="panel-action"
                          style={{ color: p.archived ? "var(--success)" : "var(--danger)" }}
                          onClick={() => setArchiveTarget(p)}
                        >
                          {p.archived ? "Restore" : "Archive"}
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {archiveTarget && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-panel">
            <div className="modal-head">
              <h2>{archiveTarget.archived ? "Restore Product" : "Archive Product"}</h2>
              <button type="button" className="icon-button" onClick={() => setArchiveTarget(null)} aria-label="Close">×</button>
            </div>
            <p style={{ fontSize: "14px", color: "var(--muted)" }}>
              {archiveTarget.archived
                ? `Restore "${archiveTarget.name}" so it appears in POS again?`
                : `Archiving "${archiveTarget.name}" removes it from POS checkout while preserving all historical sales and stock records.`}
            </p>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px", marginTop: "16px" }}>
              <button type="button" className="secondary-button" onClick={() => setArchiveTarget(null)}>Cancel</button>
              <button type="button" className={archiveTarget.archived ? "primary-button" : "danger-button"} onClick={confirmArchive}>
                {archiveTarget.archived ? "Restore Product" : "Archive Product"}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
