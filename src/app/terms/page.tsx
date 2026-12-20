import Image from "next/image";
import Link from "next/link";
import { ThemeControls } from "@/components/ThemeControls";
import { SammyNexBadge } from "@/components/SammyNexBadge";

const SECTIONS = [
  {
    title: "1. Authorized Internal Operations Only",
    body: "The Kesh Fundz Sports and Bar Operations Platform is a private internal system built for authorized venue staff, managers, and owners. Public registration is disabled. Every account is provisioned by the Super Admin and remains the property of Kesh Fundz Sports and Bar.",
  },
  {
    title: "2. Account Security & Role Accountability",
    body: "Staff members must keep login credentials confidential and sign out at the end of each shift or when leaving a shared POS terminal unattended. Role permissions (Super Admin, Manager, Cashier) are enforced by the server and may not be bypassed or shared.",
  },
  {
    title: "3. Point-of-Sale, Pricing & Reversal Policy",
    body: "All completed sales generate an immutable receipt snapshot in Nigerian Naira (NGN) with server-validated prices and stock deductions. Completed sales are never silently deleted; authorized reversals require an elevated role, a mandatory written reason, and automatic stock restoration.",
  },
  {
    title: "4. Inventory & Stock Movement Integrity",
    body: "Stock additions, audit adjustments, damaged items, and expired write-offs are recorded in an append-only stock movement ledger with the responsible staff member and timestamp. Negative stock overrides are disabled unless explicitly authorized by the Owner.",
  },
  {
    title: "5. Confidentiality, Privacy & Audit Logging",
    body: "Cost prices, profit estimates, supplier balances, customer contact details, and staff activity logs are confidential business records. Sensitive actions—including logins, product changes, expense deletions, reversals, and settings updates—are recorded in the system audit trail.",
  },
  {
    title: "6. Platform Engineering & Intellectual Property",
    body: "This application is engineered and powered by SammyNex Technology ('Bringing Ideas into Reality'). All operational data belongs to Kesh Fundz Sports and Bar, while software engineering, UI systems, and platform architecture remain governed by the service agreement with SammyNex Technology.",
  },
];

export default function TermsPage() {
  return (
    <main style={{ minHeight: "100vh", background: "var(--canvas)", padding: "24px 16px 48px" }}>
      <div style={{ maxWidth: "880px", margin: "0 auto" }} className="kf-page-enter">
        <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", marginBottom: "20px", flexWrap: "wrap" }}>
          <Link href="/dashboard" style={{ display: "flex", alignItems: "center", gap: "10px", textDecoration: "none", color: "inherit" }}>
            <Image src="/kesh-fundz-logo-v2.png" alt="Kesh Fundz Sports and Bar logo" width={42} height={42} style={{ borderRadius: "10px" }} />
            <div>
              <strong style={{ display: "block", fontSize: "15px" }}>KESH FUNDZ SPORTS &amp; BAR</strong>
              <span style={{ fontSize: "12px", color: "var(--muted)" }}>Terms &amp; Conditions of Use</span>
            </div>
          </Link>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <ThemeControls compact />
            <Link href="/login" className="secondary-button">Sign In</Link>
            <Link href="/dashboard" className="primary-button">Dashboard</Link>
          </div>
        </header>

        <section className="hero-banner-slide" style={{ marginBottom: "18px" }}>
          <div>
            <div style={{ fontSize: "11px", fontWeight: 800, letterSpacing: "1.2px", textTransform: "uppercase", opacity: 0.9 }}>
              Effective December 2026 · Version 1.0
            </div>
            <h1 style={{ margin: "6px 0 6px", fontSize: "26px" }}>Terms &amp; Conditions</h1>
            <p style={{ margin: 0, fontSize: "14px", opacity: 0.9, maxWidth: "600px" }}>
              Operational rules, data integrity standards, and security responsibilities for KESH FUNDZ Sports &amp; Bar staff.
            </p>
          </div>
        </section>

        <div style={{ display: "grid", gap: "14px" }} className="kf-stagger">
          {SECTIONS.map((sec) => (
            <article key={sec.title} className="card panel">
              <h2 style={{ margin: "0 0 8px", fontSize: "16px", color: "var(--teal-dark)" }}>{sec.title}</h2>
              <p style={{ margin: 0, fontSize: "14px", lineHeight: 1.7, color: "var(--muted)" }}>{sec.body}</p>
            </article>
          ))}
        </div>

        <div style={{ marginTop: "20px" }}>
          <SammyNexBadge showTermsLink={false} />
        </div>
      </div>
    </main>
  );
}
