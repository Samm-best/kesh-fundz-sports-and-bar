"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { formatNaira, nairaToKobo } from "@/lib/format";
import { useToast } from "@/components/ToastProvider";

type PosProduct = {
  id: string;
  code: string;
  name: string;
  category: string;
  sellingPriceKobo: number;
  quantity: number;
  lowStockThreshold: number;
};

type PosCustomer = {
  id: string;
  name: string;
  phone: string;
};

type PaymentMethod = "cash" | "bank_transfer" | "pos";

export default function POSPage() {
  const router = useRouter();
  const { showToast } = useToast();

  const [products, setProducts] = useState<PosProduct[]>([]);
  const [customers, setCustomers] = useState<PosCustomer[]>([]);
  const [userRole, setUserRole] = useState<string>("cashier");
  const [loading, setLoading] = useState(true);

  const [category, setCategory] = useState("All");
  const [stockFilter, setStockFilter] = useState<"all" | "in" | "low">("all");
  const [search, setSearch] = useState("");
  const [payment, setPayment] = useState<PaymentMethod>("cash");
  const [customerId, setCustomerId] = useState("");
  const [discountNaira, setDiscountNaira] = useState("0");
  const [cashTenderedNaira, setCashTenderedNaira] = useState("");
  const [cart, setCart] = useState<Record<string, number>>({});
  const [submitting, setSubmitting] = useState(false);

  const [quickCustOpen, setQuickCustOpen] = useState(false);
  const [newCustName, setNewCustName] = useState("");
  const [newCustPhone, setNewCustPhone] = useState("");
  const [savingCust, setSavingCust] = useState(false);

  const [idempotencyKey, setIdempotencyKey] = useState(() =>
    typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
  );

  useEffect(() => {
    Promise.all([
      fetch("/api/products").then((r) => (r.ok ? r.json() : { products: [] })),
      fetch("/api/customers").then((r) => (r.ok ? r.json() : { customers: [] })),
      fetch("/api/auth/session").then((r) => (r.ok ? r.json() : { user: null })),
    ])
      .then(([prodData, custData, sessData]) => {
        setProducts(prodData.products || []);
        setCustomers(custData.customers || []);
        if (sessData?.user?.role) setUserRole(sessData.user.role);
      })
      .catch(() => showToast("Unable to load POS catalog", "error"))
      .finally(() => setLoading(false));
  }, [showToast]);

  const categories = useMemo(() => ["All", ...Array.from(new Set(products.map((p) => p.category)))], [products]);

  const visible = useMemo(
    () =>
      products.filter((p) => {
        if (category !== "All" && p.category !== category) return false;
        if (stockFilter === "in" && p.quantity <= 0) return false;
        if (stockFilter === "low" && !(p.quantity > 0 && p.quantity <= p.lowStockThreshold)) return false;
        if (search && !`${p.name} ${p.code}`.toLowerCase().includes(search.toLowerCase())) return false;
        return true;
      }),
    [products, category, stockFilter, search],
  );

  const cartItems = useMemo(() => products.filter((p) => (cart[p.id] || 0) > 0), [products, cart]);
  const totalUnitCount = useMemo(() => cartItems.reduce((sum, p) => sum + (cart[p.id] || 0), 0), [cartItems, cart]);
  const subtotalKobo = useMemo(
    () => cartItems.reduce((sum, p) => sum + p.sellingPriceKobo * (cart[p.id] || 0), 0),
    [cartItems, cart],
  );

  const canApplyDiscount = userRole === "super_admin" || userRole === "manager";
  const discountKobo = canApplyDiscount ? Math.min(subtotalKobo, Math.max(0, nairaToKobo(Number(discountNaira) || 0))) : 0;
  const totalKobo = Math.max(0, subtotalKobo - discountKobo);
  const tenderedKobo = nairaToKobo(Number(cashTenderedNaira) || 0);
  const changeDueKobo = tenderedKobo - totalKobo;

  const add = (p: PosProduct) => {
    if (p.quantity <= 0) return;
    setCart((old) => ({ ...old, [p.id]: Math.min((old[p.id] || 0) + 1, p.quantity) }));
  };

  const changeQty = (p: PosProduct, delta: number) => {
    setCart((old) => {
      const next = (old[p.id] || 0) + delta;
      const copy = { ...old };
      if (next <= 0) delete copy[p.id];
      else copy[p.id] = Math.min(next, p.quantity);
      return copy;
    });
  };

  function handleSearchKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key !== "Enter" || !search.trim()) return;
    e.preventDefault();
    const q = search.trim().toLowerCase();
    const exactCode = products.find((p) => p.code.toLowerCase() === q && p.quantity > 0);
    const target = exactCode || (visible.length === 1 && visible[0].quantity > 0 ? visible[0] : null);
    if (target) {
      add(target);
      showToast(`Added ${target.name}`, "info");
      setSearch("");
    }
  }

  async function handleQuickCustomer(e: React.FormEvent) {
    e.preventDefault();
    setSavingCust(true);
    try {
      const res = await fetch("/api/customers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newCustName.trim(), phone: newCustPhone.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Unable to add customer", "error");
        return;
      }
      setCustomers((prev) => [...prev, data.customer]);
      setCustomerId(data.customer.id);
      setQuickCustOpen(false);
      setNewCustName("");
      setNewCustPhone("");
      showToast(`Customer ${data.customer.name} selected`, "success");
    } finally {
      setSavingCust(false);
    }
  }

  async function handleMarkAsPaid() {
    if (cartItems.length === 0 || submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotencyKey,
          paymentMethod: payment,
          discountKobo,
          customerId: customerId || null,
          lines: cartItems.map((p) => ({ productId: p.id, quantity: cart[p.id] })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Unable to complete sale", "error");
        return;
      }

      showToast(`Sale ${data.receiptNumber} recorded`, "success");
      setCart({});
      setDiscountNaira("0");
      setCashTenderedNaira("");
      setIdempotencyKey(
        typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
      );
      router.push(`/sales/${data.saleId}`);
    } catch {
      showToast("Network error while recording sale", "error");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AppShell title="New Sale / POS" breadcrumb="Sales / Counter Checkout">
      <div className="pos-layout">
        <section className="pos-products">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "10px", marginBottom: "10px", flexWrap: "wrap" }}>
            <div className="category-row" style={{ marginBottom: 0 }}>
              {categories.map((c) => (
                <button
                  type="button"
                  key={c}
                  className={`category-chip ${category === c ? "active" : ""}`}
                  onClick={() => setCategory(c)}
                >
                  {c}
                </button>
              ))}
            </div>
            <div className="slide-tabs">
              {[
                { id: "all" as const, label: "All" },
                { id: "in" as const, label: "Available" },
                { id: "low" as const, label: "Low Stock" },
              ].map((f) => (
                <button key={f.id} type="button" className={`slide-tab ${stockFilter === f.id ? "active" : ""}`} onClick={() => setStockFilter(f.id)}>
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <input
            className="search"
            style={{ width: "100%", marginBottom: "14px" }}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={handleSearchKeyDown}
            placeholder="Search product name or SKU code (press Enter on exact SKU to add)..."
            aria-label="Search products"
          />

          {loading ? (
            <div className="product-grid">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div key={n} className="skeleton" style={{ height: "144px" }} />
              ))}
            </div>
          ) : visible.length === 0 ? (
            <div className="card panel" style={{ textAlign: "center", padding: "36px 20px", color: "var(--muted)" }}>
              No active products match your filter. Add products in the Products module to start selling.
            </div>
          ) : (
            <div className="product-grid kf-stagger">
              {visible.map((p) => {
                const isOut = p.quantity <= 0;
                const isLow = !isOut && p.quantity <= p.lowStockThreshold;
                const inCart = cart[p.id] || 0;
                return (
                  <button
                    type="button"
                    key={p.id}
                    className={`product-card ${isOut ? "out" : ""}`}
                    onClick={() => add(p)}
                    disabled={isOut}
                    style={inCart > 0 ? { borderColor: "var(--teal)", boxShadow: "0 0 0 2px var(--accent-ring)" } : undefined}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "6px" }}>
                      <div>
                        <div className="product-code">{p.code} · {p.category}</div>
                        <div className="product-name">{p.name}</div>
                      </div>
                      {inCart > 0 && (
                        <span className="status in" style={{ padding: "3px 8px" }}>×{inCart}</span>
                      )}
                    </div>
                    <div className="product-meta">
                      <div className="product-price">{formatNaira(p.sellingPriceKobo)}</div>
                      <div className={`stock-count ${isOut ? "out" : isLow ? "low" : ""}`}>
                        {isOut ? "Out of stock" : `${p.quantity} left`}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <aside className="card cart">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
            <h2 style={{ margin: 0 }}>
              Current Order {totalUnitCount > 0 && <span style={{ color: "var(--teal-dark)", fontSize: "13px" }}>({totalUnitCount})</span>}
            </h2>
            {cartItems.length > 0 && (
              <button type="button" className="panel-action" onClick={() => setCart({})}>Clear</button>
            )}
          </div>

          <div className="form-field" style={{ marginBottom: "12px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span>Customer (Optional)</span>
              <button type="button" className="panel-action" style={{ padding: "2px 6px" }} onClick={() => setQuickCustOpen(true)}>
                + Quick Add
              </button>
            </div>
            <select className="field-input" value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
              <option value="">Walk-in Customer</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}{c.phone ? ` (${c.phone})` : ""}
                </option>
              ))}
            </select>
          </div>

          {cartItems.length === 0 ? (
            <div className="cart-empty">Select products to build this sale</div>
          ) : (
            <div className="cart-items">
              {cartItems.map((p) => (
                <div className="cart-row" key={p.id}>
                  <div>
                    <div className="cart-name">{p.name}</div>
                    <div className="cart-line-price">
                      {formatNaira(p.sellingPriceKobo)} × {cart[p.id]} = {formatNaira(p.sellingPriceKobo * cart[p.id])}
                    </div>
                  </div>
                  <div className="qty-control">
                    <button type="button" aria-label={`Remove one ${p.name}`} onClick={() => changeQty(p, -1)}>−</button>
                    <strong>{cart[p.id]}</strong>
                    <button type="button" aria-label={`Add one ${p.name}`} onClick={() => changeQty(p, 1)}>+</button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="cart-summary">
            <div className="summary-row">
              <span>Subtotal</span>
              <strong>{formatNaira(subtotalKobo)}</strong>
            </div>
            {canApplyDiscount ? (
              <div className="summary-row">
                <span>Discount (₦)</span>
                <input
                  type="number"
                  min="0"
                  step="1"
                  className="field-input"
                  style={{ width: "110px", minHeight: "34px", textAlign: "right", padding: "0 8px" }}
                  value={discountNaira}
                  onChange={(e) => setDiscountNaira(e.target.value)}
                  aria-label="Discount in Naira"
                />
              </div>
            ) : (
              <div className="summary-row">
                <span>Discount</span>
                <strong>₦0</strong>
              </div>
            )}
            <div className="summary-row total">
              <span>Total</span>
              <span>{formatNaira(totalKobo)}</span>
            </div>

            <div className="payment-grid" role="radiogroup" aria-label="Payment method">
              {[
                { key: "cash" as const, label: "Cash" },
                { key: "bank_transfer" as const, label: "Transfer" },
                { key: "pos" as const, label: "POS" },
              ].map((m) => (
                <button
                  type="button"
                  key={m.key}
                  className={`payment-option ${payment === m.key ? "active" : ""}`}
                  onClick={() => setPayment(m.key)}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {payment === "cash" && cartItems.length > 0 && (
              <div style={{ background: "var(--surface-alt)", border: "1px solid var(--line)", borderRadius: "10px", padding: "10px 12px", marginBottom: "12px", display: "grid", gap: "6px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "12px", fontWeight: 700 }}>
                  <span>Cash Tendered (₦)</span>
                  <input
                    type="number"
                    min="0"
                    className="field-input"
                    style={{ width: "110px", minHeight: "32px", textAlign: "right", padding: "0 8px" }}
                    value={cashTenderedNaira}
                    onChange={(e) => setCashTenderedNaira(e.target.value)}
                    placeholder="0"
                  />
                </div>
                {cashTenderedNaira !== "" && (
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12.5px", fontWeight: 800, color: changeDueKobo >= 0 ? "var(--success)" : "var(--danger)" }}>
                    <span>{changeDueKobo >= 0 ? "Change Due" : "Balance Short"}</span>
                    <span>{formatNaira(Math.abs(changeDueKobo))}</span>
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              className="mark-paid"
              disabled={cartItems.length === 0 || submitting}
              onClick={handleMarkAsPaid}
            >
              {submitting ? "Processing sale..." : `Mark as Paid · ${formatNaira(totalKobo)}`}
            </button>
          </div>
        </aside>
      </div>

      {quickCustOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-panel">
            <div className="modal-head">
              <h2>Quick Add Customer</h2>
              <button type="button" className="icon-button" onClick={() => setQuickCustOpen(false)} aria-label="Close">×</button>
            </div>
            <form onSubmit={handleQuickCustomer} className="form-grid">
              <label className="form-field full">
                Customer Name *
                <input className="field-input" required value={newCustName} onChange={(e) => setNewCustName(e.target.value)} />
              </label>
              <label className="form-field full">
                Phone Number
                <input className="field-input" value={newCustPhone} onChange={(e) => setNewCustPhone(e.target.value)} placeholder="0803 000 0000" />
              </label>
              <div className="form-field full" style={{ flexDirection: "row", justifyContent: "flex-end", gap: "8px" }}>
                <button type="button" className="secondary-button" onClick={() => setQuickCustOpen(false)}>Cancel</button>
                <button type="submit" className="primary-button" disabled={savingCust}>{savingCust ? "Adding..." : "Save & Select"}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
