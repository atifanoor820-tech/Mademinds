"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight, BadgePercent, Boxes, CalendarClock, Command, FileText, Handshake, Heart, Languages, Mail, Package, Search, Settings, ShoppingBag, ShoppingCart, Users, X } from "lucide-react";
import { apiFetch } from "../../lib/apiClient";
import { formatTenantMoney } from "../../lib/formatCurrency";

const QUICK_ROUTES = [
  { section: "Dashboard", label: "Dashboard Overview", keywords: "home overview sales metrics", icon: FileText },
  { section: "Analytics", label: "11-Report Analytics & Multi-Currency P&L", keywords: "analytics reports pnl roas cohort funnel tax fx", icon: FileText },
  { section: "Orders", label: "Orders", keywords: "orders fulfillment cod invoices", icon: ShoppingBag },
  { section: "COD Queue", label: "COD Confirmation & Risk Queue", keywords: "cod confirmation risk verify whatsapp duplicate", icon: ShoppingBag },
  { section: "Returns & RMA", label: "Returns, Exchanges & Refunds (RMA)", keywords: "returns rma refund exchange restock qc", icon: Package },
  { section: "Products", label: "Products Catalog", keywords: "products sku variants bundles", icon: Package },
  { section: "Categories", label: "Categories & Collections", keywords: "categories collections", icon: Boxes },
  { section: "Inventory", label: "Inventory & Warehouses", keywords: "inventory stock warehouses transfers purchase orders", icon: Boxes },
  { section: "Customers", label: "Customers CRM", keywords: "customers buyers crm 360 segments risk merge", icon: Users },
  { section: "Abandoned Carts", label: "Abandoned Carts", keywords: "abandoned cart recovery reminder checkout", icon: ShoppingCart },
  { section: "Email Campaigns", label: "Email Campaigns", keywords: "email campaign newsletter subscribers marketing broadcast", icon: Mail },
  { section: "Wishlists & Stock Alerts", label: "Wishlists & Stock Alerts", keywords: "wishlist favourites back in stock alert notify restock", icon: Heart },
  { section: "Discounts", label: "Discounts, Bundles & A/B Tests", keywords: "discounts coupons bundles upsell cart offer ab test experiment", icon: BadgePercent },
  { section: "Wholesale", label: "Wholesale & Customer Groups", keywords: "wholesale b2b price list customer groups reseller", icon: Handshake },
  { section: "Markets & Languages", label: "Markets, Currencies & Languages", keywords: "currency geo pricing market country language translation arabic urdu rtl", icon: Languages },
  { section: "Scheduled Reports", label: "Scheduled Reports", keywords: "export csv schedule report email weekly", icon: CalendarClock },
  { section: "Finances", label: "Finances & Cashbook", keywords: "finances ledger pnl cash accounts", icon: FileText },
  { section: "Shipping Hub", label: "Unified Shipping Hub", keywords: "shipping hub awb ndr routing labels tracking", icon: Package },
  { section: "Couriers", label: "Shipping & Couriers", keywords: "couriers shipping tracking", icon: FileText },
  { section: "Apps & Plugins", label: "Apps & Plugins", keywords: "plugins webhooks automation", icon: FileText },
  { section: "Events", label: "Pixel & Events", keywords: "events meta pixel capi", icon: FileText },
  { section: "Settings", label: "Settings, Team & Audit Logs", keywords: "settings workspace store team roles audit health", icon: Settings },
];

export default function CommandPalette({
  isOpen,
  onClose,
  onNavigate,
  onOpenOrder,
  manufacturingEnabled = false,
  canNavigateSection,
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState({ orders: [], products: [], customers: [] });
  const [searching, setSearching] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    setQuery("");
    setResults({ orders: [], products: [], customers: [] });
    setTimeout(() => inputRef.current?.focus(), 20);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const trimmed = query.trim();
    if (!trimmed) {
      setResults({ orders: [], products: [], customers: [] });
      setSearching(false);
      return undefined;
    }

    let cancelled = false;
    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const res = await apiFetch(`/api/v1/search?q=${encodeURIComponent(trimmed)}`, { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled && data?.success) {
          setResults({
            orders: data.orders || [],
            products: data.products || [],
            customers: data.customers || [],
          });
        }
      } catch {
        // Ignore transient search failures
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, isOpen]);

  if (!isOpen) return null;

  const qLower = query.trim().toLowerCase();
  const routeList = [
    ...QUICK_ROUTES,
    ...(manufacturingEnabled
      ? [{ section: "Price Calculator", label: "Margin & Cost Calculator", keywords: "calculator margin cost", icon: FileText }]
      : []),
  ].filter(
    (r) =>
      (!canNavigateSection || canNavigateSection(r.section)) &&
      (!qLower || `${r.label} ${r.keywords}`.toLowerCase().includes(qLower))
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Global Command Palette"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 10500,
        background: "rgba(24, 24, 22, 0.44)",
        backdropFilter: "blur(4px)",
        WebkitBackdropFilter: "blur(4px)",
        display: "flex",
        alignItems: "flex-start",
        justifyContent: "center",
        paddingTop: "10vh",
      }}
    >
      <div
        style={{
          width: "min(640px, 94vw)",
          background: "var(--dash-surface, #0b1210)",
          color: "var(--dash-ink, #f2f4f3)",
          borderRadius: "20px",
          boxShadow: "var(--dash-shadow, 0 28px 72px -24px rgba(0, 0, 0, 0.72))",
          border: "1px solid var(--dash-border-strong, rgba(255,255,255,0.14))",
          overflow: "hidden",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "10px", padding: "14px 16px", borderBottom: "1px solid var(--dash-border, rgba(255,255,255,0.09))" }}>
          <Search size={18} color="var(--dash-muted, #8f9994)" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") onClose();
            }}
            placeholder="Search orders, SKUs, barcodes, customers, or jump to a module..."
            style={{
              flex: 1,
              border: "none",
              outline: "none",
              fontSize: "14.5px",
              color: "var(--dash-ink, #f2f4f3)",
              background: "transparent",
            }}
          />
          <kbd style={{ fontSize: "11px", padding: "2px 8px", borderRadius: "999px", background: "var(--dash-surface-2, #101916)", color: "var(--dash-muted, #8f9994)", border: "1px solid var(--dash-border, rgba(255,255,255,0.1))" }}>
            ESC
          </kbd>
          <button type="button" onClick={onClose} aria-label="Close search" style={{ background: "none", border: "none", cursor: "pointer", color: "var(--dash-muted, #8f9994)" }}>
            <X size={16} />
          </button>
        </div>

        <div style={{ maxHeight: "62vh", overflowY: "auto", padding: "10px" }}>
          {searching && (
            <div style={{ padding: "8px 12px", fontSize: "12.5px", color: "var(--dash-muted, #77746d)" }}>Searching workspace...</div>
          )}

          {results.orders.length > 0 && (
            <div style={{ marginBottom: "12px" }}>
              <div style={{ fontSize: "11px", fontWeight: 700, color: "var(--dash-muted, #77746d)", padding: "4px 10px", textTransform: "uppercase" }}>
                Orders
              </div>
              {results.orders.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => {
                    onClose();
                    if (onOpenOrder) onOpenOrder(o);
                    else onNavigate("Orders");
                  }}
                  style={{
                    width: "100%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "9px 12px",
                    borderRadius: "8px",
                    border: "none",
                    background: "transparent",
                    cursor: "pointer",
                    textAlign: "left",
                  }}
                  className="cmdPaletteRow"
                >
                  <div>
                    <b style={{ fontSize: "13px", color: "var(--dash-ink, #141413)" }}>#{o.orderNumber}</b>{" "}
                    <span style={{ fontSize: "12.5px", color: "var(--dash-muted, #52504b)" }}>— {o.customer}</span>
                  </div>
                  <span style={{ fontSize: "12px", color: "var(--dash-ok, #5c6e54)", fontWeight: 600 }}>
                    {formatTenantMoney((o.totalMinor || 0) / 100, o.currencyCode)} · {o.status}
                  </span>
                </button>
              ))}
            </div>
          )}

          {results.products.length > 0 && (
            <div style={{ marginBottom: "12px" }}>
              <div style={{ fontSize: "11px", fontWeight: 700, color: "var(--dash-muted, #77746d)", padding: "4px 10px", textTransform: "uppercase" }}>
                Products
              </div>
              {results.products.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    onClose();
                    onNavigate("Products", { search: p.title });
                  }}
                  style={{
                    width: "100%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "9px 12px",
                    borderRadius: "8px",
                    border: "none",
                    background: "transparent",
                    cursor: "pointer",
                    textAlign: "left",
                  }}
                  className="cmdPaletteRow"
                >
                  <div>
                    <b style={{ fontSize: "13px", color: "var(--dash-ink, #141413)" }}>{p.title}</b>{" "}
                    {p.brand && <span style={{ fontSize: "12px", color: "var(--dash-muted, #77746d)" }}>({p.brand})</span>}
                  </div>
                  <span style={{ fontSize: "12px", color: "var(--dash-muted, #52504b)" }}>
                    {p.sku || "No SKU"} · {p.status}
                  </span>
                </button>
              ))}
            </div>
          )}

          {results.customers.length > 0 && (
            <div style={{ marginBottom: "12px" }}>
              <div style={{ fontSize: "11px", fontWeight: 700, color: "var(--dash-muted, #77746d)", padding: "4px 10px", textTransform: "uppercase" }}>
                Customers
              </div>
              {results.customers.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    onClose();
                    onNavigate("Customers");
                  }}
                  style={{
                    width: "100%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "9px 12px",
                    borderRadius: "8px",
                    border: "none",
                    background: "transparent",
                    cursor: "pointer",
                    textAlign: "left",
                  }}
                  className="cmdPaletteRow"
                >
                  <div>
                    <b style={{ fontSize: "13px", color: "var(--dash-ink, #141413)" }}>{c.fullName}</b>{" "}
                    <span style={{ fontSize: "12px", color: "var(--dash-muted, #77746d)" }}>{c.email || c.phone || ""}</span>
                  </div>
                  <span style={{ fontSize: "12px", color: "var(--dash-muted, #52504b)" }}>{c.city || "—"}</span>
                </button>
              ))}
            </div>
          )}

          <div>
            <div style={{ fontSize: "11px", fontWeight: 700, color: "var(--dash-muted, #77746d)", padding: "4px 10px", textTransform: "uppercase", display: "flex", alignItems: "center", gap: "5px" }}>
              <Command size={11} /> Navigation
            </div>
            {routeList.map((r) => {
              const Icon = r.icon;
              return (
                <button
                  key={r.section}
                  type="button"
                  onClick={() => {
                    onClose();
                    onNavigate(r.section);
                  }}
                  style={{
                    width: "100%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "9px 12px",
                    borderRadius: "8px",
                    border: "none",
                    background: "transparent",
                    cursor: "pointer",
                    textAlign: "left",
                  }}
                  className="cmdPaletteRow"
                >
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "9px", fontSize: "13px", fontWeight: 600, color: "var(--dash-ink, #141413)" }}>
                    <Icon size={15} color="#5c6e54" /> {r.label}
                  </span>
                  <ArrowRight size={14} color="#a8a298" />
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
