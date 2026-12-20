"use client";

import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { formatLagosDate, formatNaira } from "@/lib/format";

type ReportPayload = {
  period: { start: string; end: string; timezone: string };
  definitions: { costMethod: string; netSalesRule: string; netProfitRule: string };
  summary: {
    paidCount: number;
    reversedCount: number;
    reversedTotalKobo: number;
    grossSalesKobo: number;
    discountsKobo: number;
    netSalesKobo: number;
    cogsKobo: number;
    grossProfitKobo: number;
    totalExpensesKobo: number;
    netProfitEstimateKobo: number;
  };
  paymentBreakdown: { cash: number; bank_transfer: number; pos: number };
  productPerformance: Array<{ code: string; name: string; qtySold: number; revenueKobo: number; cogsKobo: number }>;
  expenseCategories: Array<{ category: string; amountKobo: number }>;
  inventory: {
    activeSkuCount: number;
    totalUnits: number;
    lowStockCount: number;
    outOfStockCount: number;
    valuationCostKobo: number;
    valuationRetailKobo: number;
  };
  stockMovementCounts: Record<string, number>;
};

export default function ReportsPage() {
  const [from, setFrom] = useState(() => new Date(Date.now() - 29 * 86_400_000).toISOString().slice(0, 10));
  const [to, setTo] = useState(() => new Date().toISOString().slice(0, 10));
  const [section, setSection] = useState<"all" | "payments" | "products" | "inventory">("all");
  const [report, setReport] = useState<ReportPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch(`/api/reports?from=${from}&to=${to}`)
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (!active) return;
        if (!ok) {
          setError(data.error || "Forbidden");
          setReport(null);
        } else {
          setError("");
          setReport(data);
        }
      })
      .catch(() => {
        if (active) setError("Unable to load report");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [from, to]);

  const applyPreset = (daysBack: number) => {
    setLoading(true);
    const end = new Date();
    const start = new Date(Date.now() - daysBack * 86_400_000);
    setFrom(start.toISOString().slice(0, 10));
    setTo(end.toISOString().slice(0, 10));
  };

  function exportCsv() {
    if (!report) return;
    const rows = [
      ["Metric", "Value (NGN)"],
      ["Period Start", formatLagosDate(report.period.start)],
      ["Period End", formatLagosDate(report.period.end)],
      ["Paid Transactions", String(report.summary.paidCount)],
      ["Reversed Transactions", String(report.summary.reversedCount)],
      ["Gross Sales", String(report.summary.grossSalesKobo / 100)],
      ["Discounts", String(report.summary.discountsKobo / 100)],
      ["Net Sales", String(report.summary.netSalesKobo / 100)],
      ["COGS", String(report.summary.cogsKobo / 100)],
      ["Gross Profit", String(report.summary.grossProfitKobo / 100)],
      ["Operating Expenses", String(report.summary.totalExpensesKobo / 100)],
      ["Net Profit Estimate", String(report.summary.netProfitEstimateKobo / 100)],
      ["Cash Sales", String(report.paymentBreakdown.cash / 100)],
      ["Bank Transfer Sales", String(report.paymentBreakdown.bank_transfer / 100)],
      ["POS Sales", String(report.paymentBreakdown.pos / 100)],
    ];
    const csv = rows.map((r) => r.map((v) => `"${v}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `kesh-fundz-report-${from}-to-${to}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  const totalPayments = report
    ? Math.max(1, report.paymentBreakdown.cash + report.paymentBreakdown.bank_transfer + report.paymentBreakdown.pos)
    : 1;

  return (
    <AppShell title="Reports & Analytics" breadcrumb="Reports / Reconciled Operations">
      {error ? (
        <div className="card panel" style={{ color: "var(--danger)" }}>{error}</div>
      ) : (
        <>
          <div className="toolbar no-print">
            <div className="toolbar-actions">
              <div className="slide-tabs">
                <button type="button" className="slide-tab" onClick={() => applyPreset(0)}>Today</button>
                <button type="button" className="slide-tab" onClick={() => applyPreset(6)}>7 Days</button>
                <button type="button" className="slide-tab" onClick={() => applyPreset(29)}>30 Days</button>
              </div>
              <label style={{ fontSize: "12px", fontWeight: 800 }}>
                From{" "}
                <input type="date" className="search" style={{ minWidth: "150px" }} value={from} onChange={(e) => { setLoading(true); setFrom(e.target.value); }} />
              </label>
              <label style={{ fontSize: "12px", fontWeight: 800 }}>
                To{" "}
                <input type="date" className="search" style={{ minWidth: "150px" }} value={to} onChange={(e) => { setLoading(true); setTo(e.target.value); }} />
              </label>
            </div>
            <div className="toolbar-actions">
              <button type="button" className="secondary-button" onClick={exportCsv} disabled={!report}>Export CSV / Excel</button>
              <button type="button" className="primary-button" onClick={() => window.print()} disabled={!report}>Print / Save PDF</button>
            </div>
          </div>

          <div className="no-print" style={{ marginBottom: "16px" }}>
            <div className="slide-tabs">
              {[
                { id: "all" as const, label: "All Sections" },
                { id: "payments" as const, label: "Payments & Valuation" },
                { id: "products" as const, label: "Product Performance" },
                { id: "inventory" as const, label: "Expenses & Movements" },
              ].map((tab) => (
                <button key={tab.id} type="button" className={`slide-tab ${section === tab.id ? "active" : ""}`} onClick={() => setSection(tab.id)}>
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {loading || !report ? (
            <div className="kpi-grid">
              {[1, 2, 3, 4].map((n) => <div key={n} className="skeleton" style={{ height: "110px" }} />)}
            </div>
          ) : (
            <div key={section} className="kf-page-enter">
              <div className="kpi-grid kf-stagger">
                <div className="card kpi">
                  <div className="kpi-top"><span>Gross Sales</span><span className="kpi-icon">₦</span></div>
                  <div className="kpi-value">{formatNaira(report.summary.grossSalesKobo)}</div>
                  <div className="kpi-change muted">{report.summary.paidCount} paid sales before discounts</div>
                </div>
                <div className="card kpi">
                  <div className="kpi-top"><span>Net Sales</span><span className="kpi-icon">✓</span></div>
                  <div className="kpi-value">{formatNaira(report.summary.netSalesKobo)}</div>
                  <div className="kpi-change muted">After {formatNaira(report.summary.discountsKobo)} discounts</div>
                </div>
                <div className="card kpi">
                  <div className="kpi-top"><span>Gross Profit</span><span className="kpi-icon">↗</span></div>
                  <div className="kpi-value">{formatNaira(report.summary.grossProfitKobo)}</div>
                  <div className="kpi-change muted">Net Sales less COGS ({formatNaira(report.summary.cogsKobo)})</div>
                </div>
                <div className="card kpi">
                  <div className="kpi-top"><span>Net Profit (Estimate)</span><span className="kpi-icon">★</span></div>
                  <div className="kpi-value">{formatNaira(report.summary.netProfitEstimateKobo)}</div>
                  <div className="kpi-change muted">After {formatNaira(report.summary.totalExpensesKobo)} expenses</div>
                </div>
              </div>

              {(section === "all" || section === "payments") && (
                <div className="dashboard-grid kf-stagger">
                  <section className="card panel">
                    <div className="panel-head">
                      <h2>Payment Methods Breakdown</h2>
                      <span style={{ fontSize: "12px", color: "var(--muted)" }}>
                        {report.summary.reversedCount} reversed ({formatNaira(report.summary.reversedTotalKobo)}) excluded
                      </span>
                    </div>
                    <div style={{ display: "grid", gap: "12px" }}>
                      {[
                        { label: "Cash", amount: report.paymentBreakdown.cash },
                        { label: "Bank Transfer", amount: report.paymentBreakdown.bank_transfer },
                        { label: "POS Terminal", amount: report.paymentBreakdown.pos },
                      ].map((pm) => {
                        const pct = Math.round((pm.amount / totalPayments) * 100);
                        return (
                          <div key={pm.label}>
                            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "13px", fontWeight: 800, marginBottom: "5px" }}>
                              <span>{pm.label}</span>
                              <span>{formatNaira(pm.amount)} ({pct}%)</span>
                            </div>
                            <div className="progress-track">
                              <div className="progress-fill" style={{ width: `${Math.max(pm.amount > 0 ? 4 : 0, pct)}%` }} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>

                  <section className="card panel">
                    <div className="panel-head"><h2>Inventory Valuation (Estimate)</h2></div>
                    <div className="list-row"><span>Active SKUs / Units</span><strong>{report.inventory.activeSkuCount} SKUs · {report.inventory.totalUnits} units</strong></div>
                    <div className="list-row"><span>Low / Out of Stock</span><strong>{report.inventory.lowStockCount} low · {report.inventory.outOfStockCount} out</strong></div>
                    <div className="list-row"><span>Valuation at Cost</span><strong>{formatNaira(report.inventory.valuationCostKobo)}</strong></div>
                    <div className="list-row"><span>Valuation at Retail</span><strong>{formatNaira(report.inventory.valuationRetailKobo)}</strong></div>
                  </section>
                </div>
              )}

              {(section === "all" || section === "products") && (
                <section className="card panel" style={{ marginTop: "16px" }}>
                  <div className="panel-head"><h2>Product Performance</h2></div>
                  {report.productPerformance.length === 0 ? (
                    <p style={{ color: "var(--muted)", fontSize: "13px" }}>No completed product sales in this period.</p>
                  ) : (
                    <div className="table-wrap">
                      <table>
                        <thead>
                          <tr><th>Code</th><th>Product</th><th>Qty Sold</th><th>Revenue</th><th>COGS</th><th>Est. Margin</th></tr>
                        </thead>
                        <tbody>
                          {report.productPerformance.map((p) => (
                            <tr key={p.code}>
                              <td>{p.code}</td>
                              <td><strong>{p.name}</strong></td>
                              <td>{p.qtySold}</td>
                              <td>{formatNaira(p.revenueKobo)}</td>
                              <td>{formatNaira(p.cogsKobo)}</td>
                              <td><strong>{formatNaira(p.revenueKobo - p.cogsKobo)}</strong></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              )}

              {(section === "all" || section === "inventory") && (
                <div className="dashboard-grid kf-stagger">
                  <section className="card panel">
                    <div className="panel-head"><h2>Expense Categories</h2></div>
                    {report.expenseCategories.length === 0 ? (
                      <p style={{ color: "var(--muted)", fontSize: "13px" }}>No expenses recorded in this period.</p>
                    ) : (
                      report.expenseCategories.map((ec) => (
                        <div className="list-row" key={ec.category}>
                          <span>{ec.category}</span>
                          <strong>{formatNaira(ec.amountKobo)}</strong>
                        </div>
                      ))
                    )}
                  </section>
                  <section className="card panel">
                    <div className="panel-head"><h2>Stock Movements Summary</h2></div>
                    {Object.keys(report.stockMovementCounts).length === 0 ? (
                      <p style={{ color: "var(--muted)", fontSize: "13px" }}>No stock movements in this period.</p>
                    ) : (
                      Object.entries(report.stockMovementCounts).map(([type, units]) => (
                        <div className="list-row" key={type}>
                          <span style={{ textTransform: "capitalize" }}>{type}</span>
                          <strong>{units} units</strong>
                        </div>
                      ))
                    )}
                  </section>
                </div>
              )}

              <section className="card panel" style={{ marginTop: "16px", fontSize: "12px", color: "var(--muted)" }}>
                <strong>Reconciliation Rules ({report.period.timezone}):</strong> {report.definitions.netSalesRule}.{" "}
                Cost Basis: {report.definitions.costMethod}. {report.definitions.netProfitRule} (operational estimate, not audited accounting profit).
              </section>
            </div>
          )}
        </>
      )}
    </AppShell>
  );
}
