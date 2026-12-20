"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { formatNaira, koboToNaira, nairaToKobo } from "@/lib/format";
import { useToast } from "@/components/ToastProvider";

type ProductFormProps = {
  mode: "create" | "edit";
  productId?: string;
};

export function ProductForm({ mode, productId }: ProductFormProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [loading, setLoading] = useState(mode === "edit");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [category, setCategory] = useState("Drinks");
  const [sellingPrice, setSellingPrice] = useState("");
  const [costPrice, setCostPrice] = useState("");
  const [quantity, setQuantity] = useState("0");
  const [lowStockThreshold, setLowStockThreshold] = useState("10");
  const [supplierName, setSupplierName] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [description, setDescription] = useState("");

  useEffect(() => {
    if (mode !== "edit" || !productId) return;
    fetch(`/api/products/${productId}`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error("Unable to load product"))))
      .then((data) => {
        const p = data.product;
        setName(p.name || "");
        setCode(p.code || "");
        setCategory(p.category || "Drinks");
        setSellingPrice(String(koboToNaira(p.sellingPriceKobo || 0)));
        setCostPrice(p.costPriceKobo !== undefined ? String(koboToNaira(p.costPriceKobo)) : "0");
        setQuantity(String(p.quantity ?? 0));
        setLowStockThreshold(String(p.lowStockThreshold ?? 10));
        setSupplierName(p.supplierName || "");
        setExpiryDate(p.expiryDate || "");
        setDescription(p.description || "");
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, [mode, productId]);

  const sellKobo = nairaToKobo(Number(sellingPrice) || 0);
  const costKobo = nairaToKobo(Number(costPrice) || 0);
  const marginKobo = sellKobo - costKobo;
  const marginPct = sellKobo > 0 ? Math.round((marginKobo / sellKobo) * 100) : 0;

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        code: code.trim().toUpperCase(),
        category: category.trim(),
        sellingPriceKobo: sellKobo,
        costPriceKobo: costKobo,
        ...(mode === "create" ? { quantity: Math.max(0, Math.floor(Number(quantity) || 0)) } : {}),
        lowStockThreshold: Math.max(0, Math.floor(Number(lowStockThreshold) || 0)),
        supplierName: supplierName.trim(),
        expiryDate: expiryDate || null,
        description: description.trim(),
      };

      const res = await fetch(mode === "create" ? "/api/products" : `/api/products/${productId}`, {
        method: mode === "create" ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to save product");
        return;
      }

      showToast(mode === "create" ? "Product created successfully" : "Product updated successfully", "success");
      router.push("/products");
      router.refresh();
    } catch {
      setError("Network error while saving product");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell
      title={mode === "create" ? "Add Product" : "Edit Product"}
      breadcrumb="Products & Stock / Catalogue"
    >
      <div className="dashboard-grid" style={{ gridTemplateColumns: "minmax(0, 1fr) 300px", marginTop: 0 }}>
        <div className="card panel">
          {loading ? (
            <div style={{ display: "grid", gap: "14px" }}>
              <div className="skeleton" style={{ height: "44px" }} />
              <div className="skeleton" style={{ height: "44px" }} />
              <div className="skeleton" style={{ height: "90px" }} />
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="form-grid">
              <label className="form-field">
                Product Name *
                <input className="field-input" required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Heineken 33cl" />
              </label>
              <label className="form-field">
                SKU / Product Code *
                <input className="field-input" required value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="e.g. DRK-001" />
              </label>
              <label className="form-field">
                Category *
                <select className="field-input" value={category} onChange={(e) => setCategory(e.target.value)}>
                  {["Drinks", "Spirits & Wine", "Food", "Grill", "Snacks", "Other"].map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </label>
              <label className="form-field">
                Supplier (Optional)
                <input className="field-input" value={supplierName} onChange={(e) => setSupplierName(e.target.value)} placeholder="e.g. Prime Beverages Ltd" />
              </label>
              <label className="form-field">
                Selling Price (₦) *
                <input className="field-input" type="number" min="0" step="0.01" required value={sellingPrice} onChange={(e) => setSellingPrice(e.target.value)} placeholder="1500" />
              </label>
              <label className="form-field">
                Cost Price (₦) *
                <input className="field-input" type="number" min="0" step="0.01" required value={costPrice} onChange={(e) => setCostPrice(e.target.value)} placeholder="1050" />
              </label>
              {mode === "create" && (
                <label className="form-field">
                  Opening Quantity
                  <input className="field-input" type="number" min="0" step="1" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
                </label>
              )}
              <label className="form-field">
                Low-Stock Threshold *
                <input className="field-input" type="number" min="0" step="1" required value={lowStockThreshold} onChange={(e) => setLowStockThreshold(e.target.value)} />
              </label>
              <label className="form-field">
                Expiry Date (Optional)
                <input className="field-input" type="date" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} />
              </label>
              <label className="form-field full">
                Description (Optional)
                <textarea className="field-input" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Pack size, serving notes, or storage instructions..." />
              </label>

              {error && (
                <div className="form-field full" style={{ color: "var(--danger)", background: "var(--danger-bg)", padding: "10px 12px", borderRadius: "10px" }}>
                  {error}
                </div>
              )}

              <div className="form-field full" style={{ flexDirection: "row", justifyContent: "flex-end", gap: "10px", marginTop: "6px" }}>
                <Link href="/products" className="secondary-button">Cancel</Link>
                <button type="submit" className="primary-button" disabled={saving}>
                  {saving ? "Saving..." : mode === "create" ? "Save Product" : "Update Product"}
                </button>
              </div>
            </form>
          )}
        </div>

        <aside className="card panel" style={{ height: "fit-content" }}>
          <h2 style={{ margin: "0 0 12px", fontSize: "15px" }}>POS Tile Preview</h2>
          <div className="product-card" style={{ cursor: "default", marginBottom: "14px" }}>
            <div>
              <div className="product-code">{code || "SKU-CODE"} · {category}</div>
              <div className="product-name">{name || "Product Name"}</div>
            </div>
            <div className="product-meta">
              <div className="product-price">{formatNaira(sellKobo)}</div>
              <div className="stock-count">{Number(quantity) || 0} left</div>
            </div>
          </div>
          <div style={{ display: "grid", gap: "6px", fontSize: "13px" }}>
            <div className="summary-row"><span>Unit Margin</span><strong style={{ color: marginKobo >= 0 ? "var(--success)" : "var(--danger)" }}>{formatNaira(marginKobo)}</strong></div>
            <div className="summary-row"><span>Gross Margin %</span><strong>{marginPct}%</strong></div>
          </div>
        </aside>
      </div>
    </AppShell>
  );
}
