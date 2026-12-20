"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import type { SessionUser } from "@/lib/auth";
import { hasPermission, roleLabel, type Permission } from "@/lib/rbac";
import {
  DashboardIcon,
  ExpensesIcon,
  InventoryIcon,
  LogoutIcon,
  PeopleIcon,
  PosIcon,
  ProductsIcon,
  ReportsIcon,
  SalesIcon,
  SettingsIcon,
  StaffIcon,
  StockIcon,
  TruckIcon,
} from "@/components/Icons";
import { ThemeControls } from "@/components/ThemeControls";
import { SammyNexBadge } from "@/components/SammyNexBadge";
import { WhatsAppChat } from "@/components/WhatsAppChat";
import { useToast } from "@/components/ToastProvider";

type NavItem = {
  label: string;
  href: string;
  icon: ReactNode;
  permission?: Permission;
};

type NavGroup = {
  group: string;
  items: NavItem[];
};

const NAV_GROUPS: NavGroup[] = [
  {
    group: "Overview",
    items: [{ label: "Dashboard", href: "/dashboard", icon: <DashboardIcon />, permission: "dashboard:view" }],
  },
  {
    group: "Sales",
    items: [
      { label: "New Sale / POS", href: "/pos", icon: <PosIcon />, permission: "pos:create_sale" },
      { label: "Sales History", href: "/sales", icon: <SalesIcon />, permission: "sales:view_own" },
    ],
  },
  {
    group: "Products & Stock",
    items: [
      { label: "Products", href: "/products", icon: <ProductsIcon />, permission: "products:view" },
      { label: "Inventory", href: "/inventory", icon: <InventoryIcon />, permission: "inventory:view" },
      { label: "Stock Management", href: "/stock", icon: <StockIcon />, permission: "stock:manage" },
    ],
  },
  {
    group: "Business Records",
    items: [
      { label: "Expenses", href: "/expenses", icon: <ExpensesIcon />, permission: "expenses:view" },
      { label: "Customers", href: "/customers", icon: <PeopleIcon />, permission: "customers:view" },
      { label: "Suppliers", href: "/suppliers", icon: <TruckIcon />, permission: "suppliers:view" },
    ],
  },
  {
    group: "Reports",
    items: [{ label: "Reports & Analytics", href: "/reports", icon: <ReportsIcon />, permission: "reports:view" }],
  },
  {
    group: "Administration",
    items: [
      { label: "Staff", href: "/staff", icon: <StaffIcon />, permission: "staff:view" },
      { label: "Settings", href: "/settings", icon: <SettingsIcon />, permission: "settings:view" },
    ],
  },
];

export function AppShell({
  title,
  breadcrumb,
  children,
}: {
  title: string;
  breadcrumb?: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { showToast } = useToast();
  const [open, setOpen] = useState(false);
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    if (!open) return;
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [open]);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/session")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.user) setUser(data.user);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const visibleGroups = useMemo(() => {
    if (!user) return NAV_GROUPS.slice(0, 2);
    return NAV_GROUPS.map((section) => ({
      ...section,
      items: section.items.filter((item) => {
        if (!item.permission) return true;
        if (item.href === "/sales") {
          return hasPermission(user, "sales:view_all") || hasPermission(user, "sales:view_own");
        }
        return hasPermission(user, item.permission);
      }),
    })).filter((section) => section.items.length > 0);
  }, [user]);

  const initials = useMemo(() => {
    if (!user?.name) return "KF";
    return user.name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || "")
      .join("");
  }, [user]);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      showToast("Signed out safely", "info");
      router.push("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <div className="app-shell">
      <div className={`sidebar-backdrop ${open ? "open" : ""}`} onClick={() => setOpen(false)} aria-hidden="true" />
      <aside id="primary-sidebar" className={`sidebar ${open ? "open" : ""}`} aria-label="Primary navigation">
        <Link className="brand" href={user?.role === "cashier" ? "/pos" : "/dashboard"} style={{ textDecoration: "none" }}>
          <Image src="/kesh-fundz-logo-v2.png" alt="Kesh Fundz Sports and Bar logo" width={46} height={46} />
          <div className="brand-name">
            KESH FUNDZ <span>SPORTS &amp; BAR</span>
          </div>
        </Link>

        <nav className="sidebar-nav" aria-label="Workspace sections">
          {visibleGroups.map((section) => (
            <div className="nav-section" key={section.group}>
              <div className="nav-group">{section.group}</div>
              {section.items.map((item) => {
                const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className={`nav-link ${active ? "active" : ""}`}
                    aria-current={active ? "page" : undefined}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          <Link href="/profile" onClick={() => setOpen(false)} className="user-card" title="My Profile">
            <div className="avatar">{initials}</div>
            <div style={{ minWidth: 0 }}>
              <div className="user-name" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {user?.name || "Loading..."}
              </div>
              <div className="user-role">{user ? roleLabel(user.role) : "Staff"}</div>
            </div>
          </Link>
          <button
            type="button"
            className="secondary-button"
            style={{ width: "100%", minHeight: "40px", fontSize: "13px" }}
            onClick={handleLogout}
            disabled={loggingOut}
          >
            <LogoutIcon width={16} height={16} />
            <span>{loggingOut ? "Signing out..." : "Sign out"}</span>
          </button>
          <SammyNexBadge subtle showTermsLink={false} />
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <button
              className="icon-button mobile-menu"
              type="button"
              aria-label={open ? "Close navigation" : "Open navigation"}
              aria-controls="primary-sidebar"
              aria-expanded={open}
              onClick={() => setOpen((prev) => !prev)}
            >
              ☰
            </button>
            <div className="topbar-title-wrap">
              {breadcrumb && <span className="topbar-breadcrumb">{breadcrumb}</span>}
              <h1>{title}</h1>
            </div>
          </div>

          <div className="top-actions">
            <ThemeControls />
            <Link className="icon-button" href="/pos" aria-label="Quick POS">
              <PosIcon width={18} height={18} />
              <span className="hidden sm:inline">POS</span>
            </Link>
            <Link className="icon-button" href="/profile" aria-label="My Profile">
              <StaffIcon width={18} height={18} />
              <span className="hidden lg:inline">{user ? roleLabel(user.role) : "Profile"}</span>
            </Link>
          </div>
        </header>

        <div className="content kf-page-enter">{children}</div>

        <footer className="app-footer no-print">
          <SammyNexBadge />
        </footer>
      </main>

      <nav className="bottom-nav" aria-label="Quick mobile navigation">
        <Link className={pathname === "/dashboard" ? "active" : ""} href="/dashboard">
          <DashboardIcon />
          <span>Home</span>
        </Link>
        <Link className={pathname === "/pos" ? "active" : ""} href="/pos">
          <PosIcon />
          <span>Sell</span>
        </Link>
        <Link className={pathname.startsWith("/sales") ? "active" : ""} href="/sales">
          <SalesIcon />
          <span>Sales</span>
        </Link>
        <Link className={pathname.startsWith("/products") ? "active" : ""} href="/products">
          <ProductsIcon />
          <span>Products</span>
        </Link>
      </nav>
      <WhatsAppChat />
    </div>
  );
}
