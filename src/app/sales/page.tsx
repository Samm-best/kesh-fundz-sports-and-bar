"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { formatLagosDateTime, formatNaira } from "@/lib/format";

type SaleRow = {
  id: string;
  receiptNumber: string;
  cashierName: string;
  customerName: string;
  totalKobo: number;
  paymentMethod: "cash" | "bank_transfer" | "pos";
  status: "paid" | "reversed";
  itemCount: number;
  createdAt: string;
};

const paymentLabel: Record<string, string> = {
  cash: "Cash",
  bank_transfer: "Bank Transfer",
  pos: "POS",
};

export default function SalesPage() {
  const [sales, setSales] = useState<SaleRow[]>([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const loadSales = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: "20" });
      if (search.trim()) params.set("search", search.trim());
      if (status) params.set("status", status);
      if (paymentMethod) params.set("paymentMethod", paymentMethod);
      const res = await fetch(`/api/sales?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setSales(data.sales || []);
        setTotalPages(data.pagination?.totalPages || 1);
        setTotalCount(data.pagination?.total || 0);
      }
    } finally {
      setLoading(false);
    }
  }, [page, search, status, paymentMethod]);

  useEffect(() => {
    const timer = setTimeout(loadSales, 180);
    return () => clearTimeout(timer);
  }, [loadSales]);

  const pageVolumeKobo = useMemo(
    () => sales.filter((s) => s.status === "paid").reduce((sum, s) => sum + s.totalKobo, 0),
    [sales],
  );

  function exportCsv() {
    const headers = ["Receipt", "Date (Africa/Lagos)", "Cashier", "Customer", "Items", "Payment", "Status", "Total (NGN)"];
    const rows = sales.map((s) => [
      s.receiptNumber,
      formatLagosDateTime(s.createdAt),
      s.cashierName,
      s.customerName,
      String(s.itemCount),
      paymentLabel[s.paymentMethod] || s.paymentMethod,
      s.status,
      String(s.totalKobo / 100),
    ]);
    const csv = [headers, ...rows].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `kesh-fundz-sales-page-${page}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <AppShell title="Sales History" breadcrumb="Sales / Receipts & Ledger">
      <div className="toolbar">
        <div className="toolbar-actions">
          <div className="slide-tabs">
            {[
              { id: "", label: "All Sales" },
              { id: "paid", label: "Paid" },
              { id: "reversed", label: "Reversed" },
            ].map((tab) => (
              <button
                key={tab.label}
                type="button"
                className={`slide-tab ${status === tab.id ? "active" : ""}`}
                onClick={() => { setPage(1); setStatus(tab.id); }}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <input
            className="search"
            value={search}
            onChange={(e) => { setPage(1); setSearch(e.target.value); }}
            placeholder="Search receipt, customer, cashier..."
          />
          <select className="search" style={{ minWidth: "150px" }} value={paymentMethod} onChange={(e) => { setPage(1); setPaymentMethod(e.target.value); }}>
            <option value="">All Payments</option>
            <option value="cash">Cash</option>
            <option value="bank_transfer">Bank Transfer</option>
            <option value="pos">POS</option>
          </select>
        </div>
        <div className="toolbar-actions">
          <div className="card" style={{ padding: "10px 14px", fontSize: "13px", fontWeight: 800 }}>
            {totalCount} records · Page Paid: <span style={{ color: "var(--teal-dark)" }}>{formatNaira(pageVolumeKobo)}</span>
          </div>
          <button type="button" className="secondary-button" onClick={exportCsv} disabled={sales.length === 0}>
            Export CSV
          </button>
          <Link href="/pos" className="primary-button">+ New Sale</Link>
        </div>
      </div>

      <div className="card table-wrap">
        {loading ? (
          <div style={{ padding: "20px", display: "grid", gap: "10px" }}>
            {[1, 2, 3, 4].map((n) => <div key={n} className="skeleton" style={{ height: "42px" }} />)}
          </div>
        ) : sales.length === 0 ? (
          <div style={{ padding: "36px 20px", textAlign: "center", color: "var(--muted)" }}>
            No matching sales found.
          </div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Receipt</th>
                <th>Date / Time</th>
                <th>Cashier</th>
                <th>Customer</th>
                <th>Payment</th>
                <th>Total</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody className="kf-stagger">
              {sales.map((s) => (
                <tr key={s.id}>
                  <td><strong>{s.receiptNumber}</strong></td>
                  <td>{formatLagosDateTime(s.createdAt)}</td>
                  <td>{s.cashierName}</td>
                  <td>{s.customerName}</td>
                  <td>{paymentLabel[s.paymentMethod] || s.paymentMethod}</td>
                  <td><strong>{formatNaira(s.totalKobo)}</strong></td>
                  <td><span className={`status ${s.status}`}>{s.status === "paid" ? "Paid" : "Reversed"}</span></td>
                  <td style={{ textAlign: "right" }}>
                    <Link className="panel-action" href={`/sales/${s.id}`}>Receipt →</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "14px", fontSize: "13px", color: "var(--muted)" }}>
        <span>Page {page} of {totalPages}</span>
        <div style={{ display: "flex", gap: "8px" }}>
          <button type="button" className="secondary-button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</button>
          <button type="button" className="secondary-button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Next</button>
        </div>
      </div>
    </AppShell>
  );
}
