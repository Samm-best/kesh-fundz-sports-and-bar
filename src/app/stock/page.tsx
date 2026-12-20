"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { formatLagosDateTime } from "@/lib/format";
import { useToast } from "@/components/ToastProvider";

type ProductOpt = { id: string; code: string; name: string; quantity: number };
type SupplierOpt = { id: string; name: string };
type MovementRow = {
  id: string;
  productCode: string;
  productName: string;
  signedQuantity: number;
  quantityAfter: number | null;
  type: string;
  reason: string;
  actorName: string;
  createdAt: string;
};

const TYPES = ["all", "purchase", "sale", "adjustment", "damaged", "expired", "reversal"] as const;

export default function StockPage() {
  const { showToast } = useToast();
  const [movements, setMovements] = useState<MovementRow[]>([]);
  const [products, setProducts] = useState<ProductOpt[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierOpt[]>([]);
  const [typeFilter, setTypeFilter] = useState<(typeof TYPES)[number]>("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [productId, setProductId] = useState("");
  const [type, setType] = useState<"purchase" | "adjustment" | "damaged" | "expired">("purchase");
  const [quantity, setQuantity] = useState("10");
  const [supplierId, setSupplierId] = useState("");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [movRes, prodRes, supRes] = await Promise.all([
        fetch("/api/stock"),
        fetch("/api/products"),
        fetch("/api/suppliers"),
      ]);
      if (!movRes.ok) {
        const d = await movRes.json();
        setError(d.error || "Forbidden");
        return;
      }
      const movData = await movRes.json();
      const prodData = prodRes.ok ? await prodRes.json() : { products: [] };
      const supData = supRes.ok ? await supRes.json() : { suppliers: [] };

      setMovements(movData.movements || []);
      setProducts(prodData.products || []);
      setSuppliers(supData.suppliers || []);
      setProductId((prev) => prev || prodData.products?.[0]?.id || "");
    } catch {
      setError("Unable to load stock movements");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([fetch("/api/stock"), fetch("/api/products"), fetch("/api/suppliers")])
      .then(async ([movRes, prodRes, supRes]) => {
        if (!active) return;
        if (!movRes.ok) {
          const d = await movRes.json();
          setError(d.error || "Forbidden");
          return;
        }
        const movData = await movRes.json();
        const prodData = prodRes.ok ? await prodRes.json() : { products: [] };
        const supData = supRes.ok ? await supRes.json() : { suppliers: [] };

        setMovements(movData.movements || []);
        setProducts(prodData.products || []);
        setSuppliers(supData.suppliers || []);
        setProductId((prev) => prev || prodData.products?.[0]?.id || "");
      })
      .catch(() => {
        if (active) setError("Unable to load stock movements");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const visible = useMemo(() => {
    return movements.filter((m) => {
      if (typeFilter !== "all" && m.type !== typeFilter) return false;
      if (search && !`${m.productName} ${m.productCode} ${m.reason} ${m.actorName}`.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
  }, [movements, typeFilter, search]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/stock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId,
          type,
          quantity: Number(quantity),
          reason: reason.trim(),
          supplierId: type === "purchase" && supplierId ? supplierId : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Unable to record movement", "error");
        return;
      }
      showToast(`Stock updated (${data.newQuantity} units on hand)`, "success");
      setModalOpen(false);
      setReason("");
      loadData();
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell title="Stock Management" breadcrumb="Products & Stock / Auditable Ledger">
      {error ? (
        <div className="card panel" style={{ color: "var(--danger)" }}>{error}</div>
      ) : (
        <>
          <div className="toolbar">
            <div className="toolbar-actions">
              <input className="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search product, reason, staff..." />
              <div className="slide-tabs">
                {TYPES.map((t) => (
                  <button
                    key={t}
                    type="button"
                    className={`slide-tab ${typeFilter === t ? "active" : ""}`}
                    style={{ textTransform: "capitalize" }}
                    onClick={() => setTypeFilter(t)}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
            <button type="button" className="primary-button" onClick={() => setModalOpen(true)}>
              + Record Movement
            </button>
          </div>

          <div className="card table-wrap">
            {loading ? (
              <div style={{ padding: "20px", display: "grid", gap: "10px" }}>
                {[1, 2, 3, 4].map((n) => <div key={n} className="skeleton" style={{ height: "42px" }} />)}
              </div>
            ) : visible.length === 0 ? (
              <div style={{ padding: "36px 20px", textAlign: "center", color: "var(--muted)" }}>
                No stock movements match this filter.
              </div>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>Date / Time</th>
                    <th>Product</th>
                    <th>Type</th>
                    <th>Change</th>
                    <th>Balance After</th>
                    <th>Reason</th>
                    <th>Actor</th>
                  </tr>
                </thead>
                <tbody className="kf-stagger">
                  {visible.map((m) => (
                    <tr key={m.id}>
                      <td>{formatLagosDateTime(m.createdAt)}</td>
                      <td>
                        <strong>{m.productName}</strong>
                        <div style={{ fontSize: "11px", color: "var(--muted)" }}>{m.productCode}</div>
                      </td>
                      <td style={{ textTransform: "capitalize" }}>{m.type}</td>
                      <td>
                        <span className={`status ${m.signedQuantity > 0 ? "in" : "out"}`}>
                          {m.signedQuantity > 0 ? `+${m.signedQuantity}` : m.signedQuantity}
                        </span>
                      </td>
                      <td>{m.quantityAfter !== null ? `${m.quantityAfter} units` : "—"}</td>
                      <td>{m.reason}</td>
                      <td>{m.actorName}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}

      {modalOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="stock-modal-title">
          <div className="modal-panel">
            <div className="modal-head">
              <h2 id="stock-modal-title">Record Stock Movement</h2>
              <button type="button" className="icon-button" onClick={() => setModalOpen(false)} aria-label="Close">×</button>
            </div>
            <form onSubmit={handleSubmit} className="form-grid">
              <label className="form-field full">
                Product *
                <select className="field-input" required value={productId} onChange={(e) => setProductId(e.target.value)}>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>{p.name} ({p.code} · {p.quantity} on hand)</option>
                  ))}
                </select>
              </label>
              <label className="form-field">
                Movement Type *
                <select className="field-input" value={type} onChange={(e) => setType(e.target.value as typeof type)}>
                  <option value="purchase">Purchase / Restock (+)</option>
                  <option value="adjustment">Audit Adjustment (+ / −)</option>
                  <option value="damaged">Damaged / Breakage (−)</option>
                  <option value="expired">Expired Stock (−)</option>
                </select>
              </label>
              <label className="form-field">
                Quantity {type === "adjustment" ? "(signed, e.g. -2 or 5)" : "*"}
                <input className="field-input" type="number" required value={quantity} onChange={(e) => setQuantity(e.target.value)} />
              </label>
              {type === "purchase" && (
                <label className="form-field full">
                  Supplier (Optional)
                  <select className="field-input" value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
                    <option value="">— Select supplier —</option>
                    {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </label>
              )}
              <label className="form-field full">
                Reason / Reference *
                <textarea className="field-input" required minLength={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Delivery invoice #204 or bottle breakage during shift" />
              </label>
              <div className="form-field full" style={{ flexDirection: "row", justifyContent: "flex-end", gap: "8px" }}>
                <button type="button" className="secondary-button" onClick={() => setModalOpen(false)}>Cancel</button>
                <button type="submit" className="primary-button" disabled={saving}>
                  {saving ? "Recording..." : "Save Movement"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
