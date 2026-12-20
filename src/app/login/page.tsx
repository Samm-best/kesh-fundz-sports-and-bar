"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { EyeIcon } from "@/components/Icons";
import { ThemeControls } from "@/components/ThemeControls";
import { SammyNexBadge } from "@/components/SammyNexBadge";
import { WhatsAppChat } from "@/components/WhatsAppChat";
import { useToast } from "@/components/ToastProvider";

const HERO_SLIDES = [
  {
    kicker: "KESH FUNDZ Sports & Bar",
    title: "Where sports, good vibes, and great moments come together.",
    body: "Relax, shop, enjoy chilled drinks, and catch exciting live sports with friendly service at No. 4 Ngbo Court Junction.",
    cards: [
      { label: "Live Sports", desc: "Catch the action with friends." },
      { label: "Chilled Drinks", desc: "Refresh, relax, and enjoy." },
      { label: "Good Company", desc: "Friendly service, memorable moments." },
    ],
  },
  {
    kicker: "Inventory & Audit Integrity",
    title: "Every bottle, plate, and adjustment accounted for.",
    body: "Append-only stock movements track purchases, sales, breakages, and authorized reversals with staff actor attribution.",
    cards: [
      { label: "Low-Stock Alerts", desc: "Spot items running low before rush hour." },
      { label: "Safe Reversals", desc: "Restore stock with mandatory reason logs." },
      { label: "Zero Silent Edits", desc: "Immutable sale-time price snapshots." },
    ],
  },
  {
    kicker: "Role-Protected Analytics",
    title: "Clear daily cash, profit, and team control in one place.",
    body: "Strict server-side permissions separate Cashier POS workflows from Manager operations and Owner financial oversight.",
    cards: [
      { label: "3 Staff Tiers", desc: "Super Admin, Manager, and Cashier RBAC." },
      { label: "Lagos Business Day", desc: "Accurate Africa/Lagos reporting periods." },
      { label: "CSV & PDF Export", desc: "Reconcile Cash, Transfer, and POS totals." },
    ],
  },
];

export default function LoginPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const [slideIdx, setSlideIdx] = useState(0);
  const [slidePaused, setSlidePaused] = useState(false);
  const [show, setShow] = useState(false);
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [termsModalOpen, setTermsModalOpen] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const [needsSetup, setNeedsSetup] = useState(false);
  const [setupOpen, setSetupOpen] = useState(false);
  const [setupKey, setSetupKey] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [ownerPassword, setOwnerPassword] = useState("");
  const [setupLoading, setSetupLoading] = useState(false);
  const [setupError, setSetupError] = useState("");

  useEffect(() => {
    fetch("/api/setup/status")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.needsSetup) setNeedsSetup(true);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (slidePaused) return;
    const timer = setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 5500);
    return () => clearInterval(timer);
  }, [slidePaused]);

  const activeSlide = HERO_SLIDES[slideIdx];

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!acceptedTerms) {
      setError("Please accept the Terms & Conditions to sign in.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || "Unable to sign in");
        return;
      }
      showToast(`Welcome back, ${data.user.name}`, "success");
      router.push(data.user.role === "cashier" ? "/pos" : "/dashboard");
      router.refresh();
    } catch {
      setError("Unable to reach the authentication service");
    } finally {
      setLoading(false);
    }
  }

  async function handleSetup(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSetupError("");
    setSetupLoading(true);
    try {
      const res = await fetch("/api/setup/seed-owner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          setupKey,
          name: ownerName,
          email: ownerEmail,
          password: ownerPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSetupError(data.error || "Unable to initialize owner account");
        return;
      }
      showToast("Owner account created. You can now sign in.", "success");
      setNeedsSetup(false);
      setSetupOpen(false);
      setIdentifier(ownerEmail);
    } catch {
      setSetupError("Setup service unavailable");
    } finally {
      setSetupLoading(false);
    }
  }

  return (
    <main className="login-shell">
      <section className="login-hero">
        <div className="login-photo-bg" aria-hidden="true">
          <Image src="/login-bar-hero.jpg" alt="" fill sizes="55vw" />
          <div className="login-photo-scrim" />
        </div>
        <div className="login-orb one" aria-hidden="true" />
        <div className="login-orb two" aria-hidden="true" />

        <div className="login-brand-pill">
          <Image src="/kesh-fundz-logo-v2.png" alt="Kesh Fundz Sports and Bar logo" width={50} height={50} />
          <div>
            <strong style={{ display: "block", fontSize: "15px", letterSpacing: "0.4px" }}>KESH FUNDZ</strong>
            <small style={{ fontSize: "11px", letterSpacing: "1.4px", opacity: 0.92 }}>SPORTS &amp; BAR</small>
          </div>
        </div>

        <div className="login-slide-stage">
          <div key={slideIdx} className="login-slide-card">
            <div className="login-kicker">{activeSlide.kicker}</div>
            <h1 aria-label={activeSlide.title}>
              <span key={slideIdx} className="login-title-text">{activeSlide.title}</span>
            </h1>
            <p>{activeSlide.body}</p>
            <div className="login-highlights">
              {activeSlide.cards.map((card) => (
                <div className="login-highlight-card" key={card.label}>
                  <strong>{card.label}</strong>
                  <span>{card.desc}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="slide-controls" aria-label="Feature slides">
            <button
              type="button"
              className="slide-arrow"
              aria-label="Previous slide"
              onClick={() => setSlideIdx((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length)}
            >
              ‹
            </button>
            {HERO_SLIDES.map((s, idx) => (
              <button
                key={s.kicker}
                type="button"
                className={`slide-dot ${idx === slideIdx ? "active" : ""}`}
                aria-label={`Slide ${idx + 1}: ${s.kicker}`}
                onClick={() => setSlideIdx(idx)}
              />
            ))}
            <button
              type="button"
              className="slide-arrow"
              aria-label="Next slide"
              onClick={() => setSlideIdx((prev) => (prev + 1) % HERO_SLIDES.length)}
            >
              ›
            </button>
            <button
              type="button"
              className="slide-toggle"
              aria-pressed={slidePaused}
              onClick={() => setSlidePaused((paused) => !paused)}
            >
              {slidePaused ? "Play slides" : "Pause slides"}
            </button>
          </div>
        </div>

        <div className="login-hero-footer">
          <span>© 2026 Kesh Fundz Sports and Bar · No. 4 Ngbo Court Junction</span>
          <span>
            <a href="tel:08159327393">08159327393</a> · <a href="tel:09013861822">09013861822</a> ·{" "}
            <a href="mailto:Onwekosisochi25@gmail.com">Onwekosisochi25@gmail.com</a>
          </span>
        </div>
      </section>

      <section className="login-panel">
        <div className="login-topbar">
          <ThemeControls />
        </div>

        <div className="login-card">
          <div className="login-mobile-photo">
            <Image src="/login-bar-hero.jpg" alt="KESH FUNDZ Sports & Bar lounge" fill sizes="100vw" />
          </div>

          <div className="login-mobile-brand">
            <Image src="/kesh-fundz-logo-v2.png" alt="Kesh Fundz Sports and Bar logo" width={42} height={42} />
            <div>
              <strong style={{ display: "block", fontSize: "14px" }}>KESH FUNDZ</strong>
              <small style={{ color: "var(--teal-dark)", fontWeight: 800, fontSize: "10px", letterSpacing: "1.2px" }}>
                SPORTS &amp; BAR
              </small>
            </div>
          </div>

          <h2 style={{ fontSize: "26px", margin: "0 0 6px", letterSpacing: "-0.4px" }}>Staff Sign In</h2>
          <p style={{ color: "var(--muted)", margin: "0 0 22px", fontSize: "14px" }}>
            Access POS, inventory, and venue operations.
          </p>

          <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: "15px" }}>
            <label className="form-field" htmlFor="email">
              Email or username
              <input
                id="email"
                className="field-input"
                value={identifier}
                onChange={(event) => setIdentifier(event.target.value)}
                autoComplete="username"
                required
                placeholder="your staff email or username"
              />
            </label>

            <label className="form-field" htmlFor="password">
              Password
              <div className="login-password-wrap">
                <input
                  id="password"
                  className="field-input"
                  style={{ paddingRight: "78px" }}
                  type={show ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete="current-password"
                  required
                  placeholder="Enter your password"
                />
                <button
                  type="button"
                  className="login-password-toggle"
                  onClick={() => setShow((prev) => !prev)}
                  aria-label={show ? "Hide password" : "Show password"}
                >
                  <EyeIcon open={show} width={16} height={16} />
                  <span>{show ? "Hide" : "Show"}</span>
                </button>
              </div>
            </label>

            <div style={{ display: "flex", alignItems: "flex-start", gap: "8px", fontSize: "12.5px", color: "var(--muted)" }}>
              <input
                id="accept-terms"
                type="checkbox"
                required
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
                style={{ marginTop: "3px", accentColor: "var(--teal-dark)" }}
              />
              <label htmlFor="accept-terms" style={{ lineHeight: 1.45 }}>
                I agree to the{" "}
                <button
                  type="button"
                  className="panel-action"
                  style={{ padding: 0, fontSize: "12.5px" }}
                  onClick={() => setTermsModalOpen(true)}
                >
                  Terms &amp; Conditions
                </button>{" "}
                (<Link href="/terms" style={{ color: "var(--teal-dark)", fontWeight: 700 }}>full page</Link>).
              </label>
            </div>

            {error && (
              <div role="alert" style={{ background: "var(--danger-bg)", border: "1px solid var(--danger)", color: "var(--danger)", padding: "10px 12px", borderRadius: "10px", fontSize: "13px", fontWeight: 700 }}>
                {error}
              </div>
            )}

            <button className="primary-button" style={{ width: "100%", height: "48px", marginTop: "2px" }} type="submit" disabled={loading}>
              {loading ? "Signing in..." : "Sign in to workspace"}
            </button>
          </form>

          <div style={{ marginTop: "18px", paddingTop: "14px", borderTop: "1px solid var(--line)", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
            <span style={{ fontSize: "12px", color: "var(--muted)" }}>Provisioned by Super Admin only.</span>
            {needsSetup && (
              <button type="button" className="panel-action" onClick={() => setSetupOpen(true)}>
                First-time owner setup
              </button>
            )}
          </div>
        </div>

        <div style={{ width: "min(440px, 100%)" }}>
          <SammyNexBadge />
        </div>
        <WhatsAppChat />
      </section>

      {termsModalOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="terms-modal-title">
          <div className="modal-panel">
            <div className="modal-head">
              <h2 id="terms-modal-title">Terms &amp; Conditions Summary</h2>
              <button type="button" className="icon-button" onClick={() => setTermsModalOpen(false)} aria-label="Close">×</button>
            </div>
            <div style={{ display: "grid", gap: "10px", fontSize: "13px", lineHeight: 1.6, color: "var(--muted)" }}>
              <p style={{ margin: 0 }}>
                <strong style={{ color: "var(--charcoal)" }}>1. Internal Venue Use:</strong> This platform is exclusively for authorized KESH FUNDZ Sports &amp; Bar staff. Sharing credentials is prohibited.
              </p>
              <p style={{ margin: 0 }}>
                <strong style={{ color: "var(--charcoal)" }}>2. Transaction &amp; Stock Integrity:</strong> All POS sales, discounts, reversals, and stock adjustments are logged with your identity and timestamp.
              </p>
              <p style={{ margin: 0 }}>
                <strong style={{ color: "var(--charcoal)" }}>3. Confidentiality:</strong> Cost prices, supplier balances, staff logs, and profit reports are confidential business records.
              </p>
              <p style={{ margin: 0 }}>
                <strong style={{ color: "var(--charcoal)" }}>4. Platform Technology:</strong> Engineered and powered by <strong>SammyNex Technology</strong> — <em>Bringing Ideas into Reality</em>.
              </p>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", marginTop: "18px", flexWrap: "wrap" }}>
              <Link href="/terms" className="secondary-button">Open Full Terms Page</Link>
              <button
                type="button"
                className="primary-button"
                onClick={() => {
                  setAcceptedTerms(true);
                  setTermsModalOpen(false);
                }}
              >
                Accept &amp; Continue
              </button>
            </div>
          </div>
        </div>
      )}

      {setupOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="setup-title">
          <div className="modal-panel">
            <div className="modal-head">
              <h2 id="setup-title">Initialize Owner Account</h2>
              <button type="button" className="icon-button" onClick={() => setSetupOpen(false)} aria-label="Close setup">×</button>
            </div>
            <p style={{ margin: "0 0 16px", fontSize: "13px", color: "var(--muted)" }}>
              Requires the one-time server <code>SETUP_KEY</code>. This can only run once when no staff accounts exist.
            </p>
            <form onSubmit={handleSetup} className="form-grid">
              <label className="form-field full">
                One-time Setup Key
                <input className="field-input" type="password" required minLength={32} value={setupKey} onChange={(e) => setSetupKey(e.target.value)} placeholder="32+ character SETUP_KEY" />
              </label>
              <label className="form-field">
                Owner Full Name
                <input className="field-input" required minLength={2} value={ownerName} onChange={(e) => setOwnerName(e.target.value)} placeholder="Shop owner name" />
              </label>
              <label className="form-field">
                Owner Email
                <input className="field-input" type="email" required value={ownerEmail} onChange={(e) => setOwnerEmail(e.target.value)} placeholder="business email address" />
              </label>
              <label className="form-field full">
                Password (min 12 characters)
                <input className="field-input" type="password" required minLength={12} value={ownerPassword} onChange={(e) => setOwnerPassword(e.target.value)} placeholder="Strong passphrase" />
              </label>
              {setupError && (
                <div className="form-field full" style={{ color: "var(--danger)", fontSize: "13px" }}>{setupError}</div>
              )}
              <div className="form-field full" style={{ flexDirection: "row", justifyContent: "flex-end", gap: "8px", marginTop: "6px" }}>
                <button type="button" className="secondary-button" onClick={() => setSetupOpen(false)}>Cancel</button>
                <button type="submit" className="primary-button" disabled={setupLoading}>{setupLoading ? "Creating..." : "Create Owner"}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
