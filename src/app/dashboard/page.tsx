"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { formatNaira } from "@/lib/format";

type DashboardData = {
  canSeeProfit: boolean;
  kpis: {
    todaySalesKobo: number;
    todayTxCount: number;
    todayNetProfitKobo: number | null;
    lowStockCount: number;
    outOfStockCount: number;
  };
  weeklyTrend: Array<{ label: string; totalKobo: number }>;
  topProducts: Array<{ name: string; qty: number; revenueKobo: number }>;
  recentTransactions: Array<{ id: string; receiptNumber: string; summary: string; totalKobo: number; status: string; paymentMethod: string }>;
  lowStockItems: Array<{ id: string; name: string; code: string; quantity: number; status: string }>;
};

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [slideIdx, setSlideIdx] = useState(0);

  useEffect(() => {
    fetch("/api/dashboard")
      .then((res) => (res.ok ? res.json() : res.json().then((d) => Promise.reject(new Error(d.error || "Unable to load dashboard")))))
      .then(setData)
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const slides = [
    {
      tag: "Live Shift Pulse",
      title: `Today: ${formatNaira(data?.kpis.todaySalesKobo || 0)} across ${data?.kpis.todayTxCount ?? 0} sales`,
      desc: "All completed sales automatically deduct stock and generate printable 80mm/58mm receipts.",
      ctaLabel: "Open POS Counter",
      ctaHref: "/pos",
    },
    {
      tag: "Stock Watch",
      title: `${data?.kpis.lowStockCount ?? 0} items at or below low-stock threshold`,
      desc: `${data?.kpis.outOfStockCount ?? 0} items are currently out of stock and automatically blocked in POS.`,
      ctaLabel: data?.canSeeProfit ? "Manage Stock" : "View Products",
      ctaHref: data?.canSeeProfit ? "/stock" : "/products",
    },
    ...(data?.canSeeProfit
      ? [
          {
            tag: "Financial Reconciliation",
            title: `Est. Today Net Profit: ${formatNaira(data.kpis.todayNetProfitKobo || 0)}`,
            desc: "Calculated in Africa/Lagos time from completed sales less snapshot COGS and operating expenses.",
            ctaLabel: "Full Analytics",
            ctaHref: "/reports",
          },
        ]
      : []),
  ];

  useEffect(() => {
    if (slides.length <= 1) return;
    const t = setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % slides.length);
    }, 6000);
    return () => clearInterval(t);
  }, [slides.length]);

  const activeSlide = slides[slideIdx % slides.length];
  const maxBar = Math.max(1, ...(data?.weeklyTrend.map((d) => d.totalKobo) || [1]));

  return (
    <AppShell title="Dashboard" breadcrumb="Overview / Africa/Lagos">
      {error ? (
        <div className="card panel" style={{ color: "var(--danger)" }}>
          <strong>Dashboard unavailable:</strong> {error}
        </div>
      ) : (
        <>
          <section className="hero-banner-slide" aria-live="polite">
            <div key={slideIdx} className="kf-page-enter" style={{ maxWidth: "640px", position: "relative", zIndex: 1 }}>
              <div style={{ fontSize: "11px", fontWeight: 800, letterSpacing: "1.2px", textTransform: "uppercase", opacity: 0.9 }}>
                {activeSlide.tag}
              </div>
              <h2 style={{ margin: "6px 0 6px", fontSize: "22px", lineHeight: 1.2 }}>{activeSlide.title}</h2>
              <p style={{ margin: 0, fontSize: "13.5px", opacity: 0.9 }}>{activeSlide.desc}</p>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "10px", position: "relative", zIndex: 1, flexWrap: "wrap" }}>
              <div className="slide-controls">
                {slides.map((s, idx) => (
                  <button
                    key={s.tag}
                    type="button"
                    className={`slide-dot ${idx === slideIdx % slides.length ? "active" : ""}`}
                    aria-label={s.tag}
                    onClick={() => setSlideIdx(idx)}
                  />
                ))}
              </div>
              <Link href={activeSlide.ctaHref} className="secondary-button" style={{ background: "#fff", color: "var(--teal-dark)", borderColor: "transparent" }}>
                {activeSlide.ctaLabel} →
              </Link>
            </div>
          </section>

          <div className="toolbar" style={{ marginBottom: "16px" }}>
            <div style={{ color: "var(--muted)", fontSize: "13px" }}>
              Live operational KPIs in Nigerian Naira (₦)
            </div>
            <div className="toolbar-actions">
              <Link href="/pos" className="primary-button">+ New Sale / POS</Link>
              {data?.canSeeProfit && (
                <>
                  <Link href="/products/new" className="secondary-button">+ Product</Link>
                  <Link href="/stock" className="secondary-button">Record Stock</Link>
                  <Link href="/reports" className="secondary-button">Reports</Link>
                </>
              )}
            </div>
          </div>

          <div className="kpi-grid kf-stagger">
            <div className="card kpi">
              <div className="kpi-top"><span>Today&apos;s Sales</span><span className="kpi-icon">₦</span></div>
              <div className="kpi-value">{loading ? "—" : formatNaira(data?.kpis.todaySalesKobo || 0)}</div>
              <div className="kpi-change muted">Completed paid sales today</div>
            </div>
            <div className="card kpi">
              <div className="kpi-top"><span>Transactions</span><span className="kpi-icon">#</span></div>
              <div className="kpi-value">{loading ? "—" : data?.kpis.todayTxCount ?? 0}</div>
              <div className="kpi-change muted">Paid receipts issued today</div>
            </div>
            {data?.canSeeProfit ? (
              <div className="card kpi">
                <div className="kpi-top"><span>Est. Net Profit</span><span className="kpi-icon">↗</span></div>
                <div className="kpi-value">{loading ? "—" : formatNaira(data.kpis.todayNetProfitKobo || 0)}</div>
                <div className="kpi-change muted">Revenue less COGS &amp; expenses</div>
              </div>
            ) : (
              <div className="card kpi">
                <div className="kpi-top"><span>POS Counter</span><span className="kpi-icon">POS</span></div>
                <div className="kpi-value">Ready</div>
                <div className="kpi-change"><Link href="/pos" style={{ color: "var(--teal-dark)", textDecoration: "none" }}>Open checkout →</Link></div>
              </div>
            )}
            <div className="card kpi">
              <div className="kpi-top"><span>Low / Out Stock</span><span className="kpi-icon">!</span></div>
              <div className="kpi-value">{loading ? "—" : data?.kpis.lowStockCount ?? 0}</div>
              <div className={`kpi-change ${(data?.kpis.outOfStockCount || 0) > 0 ? "warn" : "muted"}`}>
                {loading ? "Checking..." : `${data?.kpis.outOfStockCount || 0} out of stock`}
              </div>
            </div>
          </div>

          <div className="dashboard-grid kf-stagger">
            <section className="card panel">
              <div className="panel-head">
                <h2>7-Day Sales Overview</h2>
                <span style={{ fontSize: "12px", color: "var(--muted)", fontWeight: 700 }}>Africa/Lagos (NGN)</span>
              </div>
              {loading ? (
                <div className="skeleton" style={{ height: "240px" }} />
              ) : (
                <div className="chart" aria-label="7-day sales overview chart">
                  {data?.weeklyTrend.map((day, idx) => {
                    const pct = day.totalKobo === 0 ? 4 : Math.max(8, Math.round((day.totalKobo / maxBar) * 88));
                    return (
                      <div className="bar-col" key={`${day.label}-${idx}`}>
                        {day.totalKobo > 0 && <span className="bar-value">{formatNaira(day.totalKobo)}</span>}
                        <div className="bar" style={{ height: `${pct}%`, animationDelay: `${idx * 50}ms` }} title={`${day.label}: ${formatNaira(day.totalKobo)}`} />
                        <span className="bar-label">{day.label}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="card panel">
              <div className="panel-head">
                <h2>Top Products (7d)</h2>
                {data?.canSeeProfit && <Link className="panel-action" href="/reports">View report</Link>}
              </div>
              {loading ? (
                <div className="skeleton" style={{ height: "200px" }} />
              ) : data?.topProducts.length === 0 ? (
                <p style={{ color: "var(--muted)", fontSize: "13px" }}>No completed sales recorded in the last 7 days.</p>
              ) : (
                data?.topProducts.map((item, index) => (
                  <div className="list-row" key={item.name}>
                    <div className="list-main">
                      <span className="rank">{index + 1}</span>
                      <div>
                        <div className="row-title">{item.name}</div>
                        <div className="row-sub">{item.qty} units sold</div>
                      </div>
                    </div>
                    <div className="row-value">{formatNaira(item.revenueKobo)}</div>
                  </div>
                ))
              )}
            </section>
          </div>

          <div className="dashboard-grid kf-stagger">
            <section className="card panel">
              <div className="panel-head">
                <h2>Recent Transactions</h2>
                <Link className="panel-action" href="/sales">View all</Link>
              </div>
              {loading ? (
                <div className="skeleton" style={{ height: "160px" }} />
              ) : data?.recentTransactions.length === 0 ? (
                <p style={{ color: "var(--muted)", fontSize: "13px" }}>No transactions yet. Create your first sale in POS.</p>
              ) : (
                data?.recentTransactions.map((row) => (
                  <Link
                    href={`/sales/${row.id}`}
                    className="list-row"
                    key={row.id}
                    style={{ textDecoration: "none", color: "inherit" }}
                  >
                    <div>
                      <div className="row-title">{row.receiptNumber}</div>
                      <div className="row-sub">{row.summary}</div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <div className="row-value">{formatNaira(row.totalKobo)}</div>
                      <span className={`status ${row.status.toLowerCase()}`}>{row.status}</span>
                    </div>
                  </Link>
                ))
              )}
            </section>

            <section className="card panel">
              <div className="panel-head">
                <h2>Low Stock Alerts</h2>
                {data?.canSeeProfit && <Link className="panel-action" href="/inventory">Manage</Link>}
              </div>
              {loading ? (
                <div className="skeleton" style={{ height: "160px" }} />
              ) : data?.lowStockItems.length === 0 ? (
                <p style={{ color: "var(--muted)", fontSize: "13px" }}>All active products are well stocked.</p>
              ) : (
                data?.lowStockItems.map((row) => (
                  <div className="list-row" key={row.id}>
                    <div>
                      <div className="row-title">{row.name}</div>
                      <div className="row-sub">{row.code} · {row.quantity} units left</div>
                    </div>
                    <span className={`status ${row.status.toLowerCase()}`}>{row.status}</span>
                  </div>
                ))
              )}
            </section>
          </div>
        </>
      )}
    </AppShell>
  );
}
