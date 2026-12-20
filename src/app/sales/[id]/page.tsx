"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { formatLagosDateTime, formatNaira } from "@/lib/format";
import { useToast } from "@/components/ToastProvider";

type SaleDetail = {
  id: string;
  receiptNumber: string;
  cashierName: string;
  customerName: string;
  lines: Array<{
    productId: string;
    code: string;
    name: string;
    unitPriceKobo: number;
    quantity: number;
    lineTotalKobo: number;
  }>;
  subtotalKobo: number;
  discountKobo: number;
  totalKobo: number;
  paymentMethod: "cash" | "bank_transfer" | "pos";
  status: "paid" | "reversed";
  createdAt: string;
  reversedAt: string | null;
  reversedByName: string | null;
  reversalReason: string | null;
};

type BusinessInfo = {
  businessName: string;
  address: string;
  phone: string;
  receiptWidth: "80mm" | "58mm" | "a4";
  receiptFooter: string;
  timezone: string;
};

const paymentLabel: Record<string, string> = {
  cash: "Cash",
  bank_transfer: "Bank Transfer",
  pos: "POS",
};

export default function SaleDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const { showToast } = useToast();

  const [sale, setSale] = useState<SaleDetail | null>(null);
  const [business, setBusiness] = useState<BusinessInfo | null>(null);
  const [canReverse, setCanReverse] = useState(false);
  const [paperSize, setPaperSize] = useState<"80mm" | "58mm">("80mm");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [reverseOpen, setReverseOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [reversing, setReversing] = useState(false);

  const loadSale = useCallback(async () => {
    try {
      const res = await fetch(`/api/sales/${id}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to load receipt");
        return;
      }
      setSale(data.sale);
      setBusiness(data.business);
      setCanReverse(Boolean(data.canReverse));
    } catch {
      setError("Network error while loading receipt");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (!id) return;
    let active = true;
    fetch(`/api/sales/${id}`)
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (!active) return;
        if (!ok) {
          setError(data.error || "Unable to load receipt");
        } else {
          setSale(data.sale);
          setBusiness(data.business);
          setCanReverse(Boolean(data.canReverse));
          if (data.business?.receiptWidth === "58mm") setPaperSize("58mm");
        }
      })
      .catch(() => {
        if (active) setError("Network error while loading receipt");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  async function handleReverse(event: React.FormEvent) {
    event.preventDefault();
    if (!sale || reversing) return;
    setReversing(true);
    try {
      const res = await fetch(`/api/sales/${sale.id}/reverse`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Unable to reverse sale", "error");
        return;
      }
      showToast("Sale reversed and stock restored", "success");
      setReverseOpen(false);
      setReason("");
      await loadSale();
    } catch {
      showToast("Network error while reversing sale", "error");
    } finally {
      setReversing(false);
    }
  }

  return (
    <AppShell title="Sale Details & Receipt" breadcrumb="Sales / Receipt Snapshot">
      {loading ? (
        <div className="skeleton" style={{ height: "340px" }} />
      ) : error || !sale ? (
        <div className="card panel" style={{ color: "var(--danger)" }}>
          {error || "Sale not found"}
        </div>
      ) : (
        <div className="dashboard-grid" style={{ gridTemplateColumns: "minmax(0, 1fr) 400px", marginTop: 0 }}>
          <section className="card panel no-print">
            <div className="panel-head">
              <div>
                <h2 style={{ marginBottom: "4px" }}>Receipt {sale.receiptNumber}</h2>
                <div style={{ fontSize: "12px", color: "var(--muted)" }}>
                  {formatLagosDateTime(sale.createdAt, business?.timezone)}
                </div>
              </div>
              <span className={`status ${sale.status}`}>{sale.status === "paid" ? "Paid" : "Reversed"}</span>
            </div>

            {sale.status === "reversed" && (
              <div style={{ background: "var(--danger-bg)", border: "1px solid var(--danger)", borderRadius: "10px", padding: "12px 14px", marginBottom: "16px", fontSize: "13px", color: "var(--danger)" }}>
                <strong>Sale Reversed</strong> on {sale.reversedAt ? formatLagosDateTime(sale.reversedAt) : "—"} by {sale.reversedByName || "Admin"}.
                <br />Reason: {sale.reversalReason}
              </div>
            )}

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>Unit Price</th>
                    <th>Qty</th>
                    <th style={{ textAlign: "right" }}>Line Total</th>
                  </tr>
                </thead>
                <tbody>
                  {sale.lines.map((line) => (
                    <tr key={`${line.productId}-${line.code}`}>
                      <td>
                        <strong>{line.name}</strong>
                        <div style={{ fontSize: "11px", color: "var(--muted)" }}>{line.code}</div>
                      </td>
                      <td>{formatNaira(line.unitPriceKobo)}</td>
                      <td>{line.quantity}</td>
                      <td style={{ textAlign: "right" }}><strong>{formatNaira(line.lineTotalKobo)}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div style={{ borderTop: "1px solid var(--line)", paddingTop: "14px", marginTop: "14px", display: "grid", gap: "6px" }}>
              <div className="summary-row"><span>Cashier</span><strong>{sale.cashierName}</strong></div>
              <div className="summary-row"><span>Customer</span><strong>{sale.customerName}</strong></div>
              <div className="summary-row"><span>Payment Method</span><strong>{paymentLabel[sale.paymentMethod]}</strong></div>
              <div className="summary-row"><span>Subtotal</span><strong>{formatNaira(sale.subtotalKobo)}</strong></div>
              <div className="summary-row"><span>Discount</span><strong>−{formatNaira(sale.discountKobo)}</strong></div>
              <div className="summary-row total"><span>Grand Total</span><span>{formatNaira(sale.totalKobo)}</span></div>
            </div>

            <div style={{ display: "flex", gap: "10px", marginTop: "18px", flexWrap: "wrap", alignItems: "center" }}>
              <Link href="/sales" className="secondary-button">← Sales</Link>
              <Link href="/pos" className="secondary-button">+ New Sale</Link>
              <button type="button" className="primary-button" onClick={() => window.print()}>Print Receipt</button>
              {canReverse && sale.status === "paid" && (
                <button type="button" className="danger-button" onClick={() => setReverseOpen(true)}>
                  Reverse Sale
                </button>
              )}
            </div>
          </section>

          <div>
            <div className="no-print" style={{ display: "flex", justifyContent: "center", marginBottom: "10px" }}>
              <div className="slide-tabs">
                <button type="button" className={`slide-tab ${paperSize === "80mm" ? "active" : ""}`} onClick={() => setPaperSize("80mm")}>80mm Preview</button>
                <button type="button" className={`slide-tab ${paperSize === "58mm" ? "active" : ""}`} onClick={() => setPaperSize("58mm")}>58mm Preview</button>
              </div>
            </div>

            <aside
              className="receipt-paper"
              aria-label="Printable receipt preview"
              style={{ maxWidth: paperSize === "58mm" ? "270px" : "390px" }}
            >
              <div style={{ textAlign: "center", borderBottom: "1px dashed var(--line)", paddingBottom: "12px", marginBottom: "12px" }}>
                <Image src="/kesh-fundz-logo-v2.png" alt="Kesh Fundz Sports and Bar logo" width={46} height={46} style={{ margin: "0 auto 6px" }} />
                <div style={{ fontWeight: 900, fontSize: "15px" }}>{business?.businessName || "Kesh Fundz Sports and Bar"}</div>
                <div style={{ fontSize: "11px", color: "var(--muted)" }}>{business?.address}</div>
                <div style={{ fontSize: "11px", color: "var(--muted)" }}>{business?.phone}</div>
              </div>

              <div style={{ fontSize: "12px", display: "grid", gap: "4px", borderBottom: "1px dashed var(--line)", paddingBottom: "10px", marginBottom: "10px" }}>
                <div style={{ display: "flex", justifyContent: "space-between" }}><span>Receipt:</span><strong>{sale.receiptNumber}</strong></div>
                <div style={{ display: "flex", justifyContent: "space-between" }}><span>Date:</span><span>{formatLagosDateTime(sale.createdAt)}</span></div>
                <div style={{ display: "flex", justifyContent: "space-between" }}><span>Cashier:</span><span>{sale.cashierName}</span></div>
                <div style={{ display: "flex", justifyContent: "space-between" }}><span>Customer:</span><span>{sale.customerName}</span></div>
                <div style={{ display: "flex", justifyContent: "space-between" }}><span>Status:</span><strong>{sale.status.toUpperCase()}</strong></div>
              </div>

              <div style={{ fontSize: "12px", display: "grid", gap: "6px", borderBottom: "1px dashed var(--line)", paddingBottom: "10px", marginBottom: "10px" }}>
                {sale.lines.map((line) => (
                  <div key={`${line.productId}-r`} style={{ display: "flex", justifyContent: "space-between", gap: "8px" }}>
                    <div>
                      <div style={{ fontWeight: 700 }}>{line.name}</div>
                      <div style={{ fontSize: "11px", color: "var(--muted)" }}>{line.quantity} × {formatNaira(line.unitPriceKobo)}</div>
                    </div>
                    <strong>{formatNaira(line.lineTotalKobo)}</strong>
                  </div>
                ))}
              </div>

              <div style={{ fontSize: "12px", display: "grid", gap: "4px" }}>
                <div style={{ display: "flex", justifyContent: "space-between" }}><span>Subtotal</span><span>{formatNaira(sale.subtotalKobo)}</span></div>
                <div style={{ display: "flex", justifyContent: "space-between" }}><span>Discount</span><span>−{formatNaira(sale.discountKobo)}</span></div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "15px", fontWeight: 900, marginTop: "4px" }}>
                  <span>TOTAL ({paymentLabel[sale.paymentMethod]})</span>
                  <span>{formatNaira(sale.totalKobo)}</span>
                </div>
              </div>

              <p style={{ textAlign: "center", fontSize: "11px", color: "var(--muted)", marginTop: "14px", borderTop: "1px dashed var(--line)", paddingTop: "10px" }}>
                {business?.receiptFooter || "Thank you for visiting Kesh Fundz Sports and Bar!"}
              </p>
              <p style={{ textAlign: "center", fontSize: "10px", color: "var(--muted)", margin: "4px 0 0" }}>
                Powered by SammyNex Technology
              </p>
            </aside>
          </div>
        </div>
      )}

      {reverseOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="reverse-title">
          <div className="modal-panel">
            <div className="modal-head">
              <h2 id="reverse-title">Confirm Sale Reversal</h2>
              <button type="button" className="icon-button" onClick={() => setReverseOpen(false)} aria-label="Close">×</button>
            </div>
            <p style={{ fontSize: "13px", color: "var(--muted)", marginTop: 0 }}>
              Reversing <strong>{sale?.receiptNumber}</strong> keeps the original receipt in audit history, marks it <strong>Reversed</strong>, and restores all deducted stock quantities.
            </p>
            <form onSubmit={handleReverse} style={{ display: "grid", gap: "14px" }}>
              <label className="form-field">
                Reason for Reversal *
                <textarea
                  className="field-input"
                  required
                  minLength={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="e.g. Wrong item entered by cashier / customer cancelled order"
                />
              </label>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
                <button type="button" className="secondary-button" onClick={() => setReverseOpen(false)}>Cancel</button>
                <button type="submit" className="danger-button" disabled={reversing}>
                  {reversing ? "Reversing..." : "Confirm Reversal"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
