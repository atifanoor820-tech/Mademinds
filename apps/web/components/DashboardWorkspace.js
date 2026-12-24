"use client";

import React, { useState, useEffect, useMemo } from "react";
import { apiFetch } from "../lib/apiClient";
import { formatTenantMoney, getCurrencySymbol } from "../lib/formatCurrency";
import BrandLaunchpadCard from "./BrandLaunchpadCard";
import SpotlightCard from "./reactbits/SpotlightCard";
import CountUp from "./reactbits/CountUp";
import AnimatedList from "./reactbits/AnimatedList";
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  ArrowDownRight,
  BarChart3,
  Boxes,
  Calendar,
  CheckCircle2,
  ChevronRight,
  CircleDollarSign,
  Clock,
  ExternalLink,
  Eye,
  Landmark,
  LayoutDashboard,
  LineChart,
  MapPin,
  Package,
  Plus,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  TrendingUp,
  Truck,
  Users,
  WalletCards,
  X,
} from "lucide-react";

// --- Helper Functions ---
function normalizeStatus(value = "") {
  return String(value || "Unbooked")
    .toLowerCase()
    .replaceAll("_", " ")
    .replaceAll("-", " ")
    .replace(/\s+/g, " ")
    .trim();
}

function getOrderCategory(status = "") {
  const s = normalizeStatus(status);
  if (!s || s.includes("unbook") || s.includes("unassigned") || s.includes("pending") || s.includes("draft")) {
    return "Unbooked";
  }
  if (s.includes("cancel") || s.includes("void") || s.includes("fail")) return "Cancelled";
  if (s.includes("return") || s.includes("out for return")) return "Returned";
  if (s.includes("deliver") || s.includes("complete")) return "Delivered";
  if (s.includes("out for delivery") || s.includes("attempt")) return "Out For Delivery";
  if (s.includes("transit") || s.includes("warehouse") || s.includes("transfer") || s.includes("book")) {
    return "Booked / In Courier";
  }
  return "Booked / In Courier";
}

function isDelivered(order) {
  const cat = getOrderCategory(order.postexStatus || order.status);
  return cat === "Delivered";
}

function formatPKR(val = 0) {
  return formatTenantMoney(val);
}

function parseOrderDate(order) {
  const d = new Date(order.createdAt || order.rawCreatedAt || order.created_at || order.date);
  return Number.isNaN(d.getTime()) ? null : d;
}

function normalizeItems(order) {
  const items = Array.isArray(order?.items) && order.items.length
    ? order.items
    : (Array.isArray(order?.order_items) && order.order_items.length ? order.order_items : []);
  return items.map((it) => ({
    name: it.name || it.title || "Product item",
    quantity: Number(it.quantity || it.qty || 1),
    price: Number(it.price || it.unit_price || 0),
    image: it.image || it.imageUrl || it.thumbnail || null,
    sku: it.sku || it.articleNumber || "",
  }));
}

function MoneyCountUp({ value = 0 }) {
  const raw = Number(value || 0);
  const safe = Number.isFinite(raw) ? raw : 0;
  const abs = Math.abs(safe);
  const hasFraction = Math.abs(abs - Math.trunc(abs)) >= 0.005;
  const sym = getCurrencySymbol();
  const prefix = `${safe < 0 ? "-" : ""}${sym}`;
  return (
    <CountUp
      to={abs}
      prefix={prefix}
      separator=","
      decimals={hasFraction ? 2 : 0}
      duration={0.95}
      trigger="mount"
    />
  );
}

function SalesAreaChart({ data = [] }) {
  const [hoverIdx, setHoverIdx] = useState(null);
  const width = 560;
  const height = 210;
  const padX = 16;
  const padTop = 18;
  const padBot = 28;
  const innerW = width - padX * 2;
  const innerH = height - padTop - padBot;

  const maxVal = Math.max(...data.map((d) => Number(d.sales || 0)), 1);
  const pts = useMemo(() => {
    if (!data.length) return [];
    return data.map((d, i) => {
      const x = data.length === 1 ? padX + innerW / 2 : padX + (i / (data.length - 1)) * innerW;
      const y = padTop + (1 - Number(d.sales || 0) / maxVal) * innerH;
      return { x, y, label: d.label, sales: Number(d.sales || 0) };
    });
  }, [data, innerW, innerH, maxVal]);

  const { linePath, areaPath } = useMemo(() => {
    if (!pts.length) return { linePath: "", areaPath: "" };
    if (pts.length === 1) {
      const p = pts[0];
      return {
        linePath: `M${padX},${p.y.toFixed(1)} L${width - padX},${p.y.toFixed(1)}`,
        areaPath: `M${padX},${p.y.toFixed(1)} L${width - padX},${p.y.toFixed(1)} L${width - padX},${padTop + innerH} L${padX},${padTop + innerH} Z`,
      };
    }
    let line = `M${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const cx = (p0.x + p1.x) / 2;
      line += ` C${cx.toFixed(1)},${p0.y.toFixed(1)} ${cx.toFixed(1)},${p1.y.toFixed(1)} ${p1.x.toFixed(1)},${p1.y.toFixed(1)}`;
    }
    const last = pts[pts.length - 1];
    const baseY = (padTop + innerH).toFixed(1);
    const area = `${line} L${last.x.toFixed(1)},${baseY} L${pts[0].x.toFixed(1)},${baseY} Z`;
    return { linePath: line, areaPath: area };
  }, [pts, innerH]);

  const activePt = hoverIdx !== null && pts[hoverIdx] ? pts[hoverIdx] : null;
  const labelStep = Math.max(1, Math.ceil(pts.length / 7));

  return (
    <div className="mmAreaChartWrap">
      {activePt && (
        <div
          className="mmAreaChartTooltip"
          style={{ left: `${(activePt.x / width) * 100}%` }}
        >
          <span>{activePt.label}</span>
          <strong>{formatPKR(activePt.sales)}</strong>
        </div>
      )}
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="mmAreaChartSvg"
        onMouseLeave={() => setHoverIdx(null)}
      >
        <defs>
          <linearGradient id="mmSalesGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--dash-accent, #c4511f)" stopOpacity="0.28" />
            <stop offset="100%" stopColor="var(--dash-accent, #c4511f)" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const y = padTop + t * innerH;
          return (
            <line
              key={t}
              x1={padX}
              x2={width - padX}
              y1={y}
              y2={y}
              stroke="var(--dash-border, rgba(255,255,255,0.09))"
              strokeDasharray={t === 1 ? undefined : "4 4"}
              strokeWidth="1"
            />
          );
        })}

        {areaPath && <path d={areaPath} fill="url(#mmSalesGrad)" />}
        {linePath && (
          <path
            d={linePath}
            fill="none"
            stroke="var(--dash-accent, #c4511f)"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {activePt && (
          <g>
            <line
              x1={activePt.x}
              x2={activePt.x}
              y1={padTop}
              y2={padTop + innerH}
              stroke="var(--dash-accent, #c4511f)"
              strokeOpacity="0.4"
              strokeDasharray="3 3"
              strokeWidth="1.2"
            />
            <circle cx={activePt.x} cy={activePt.y} r="6.5" fill="var(--dash-accent-soft, #20271c)" />
            <circle cx={activePt.x} cy={activePt.y} r="4" fill="var(--dash-accent, #c4511f)" stroke="var(--dash-surface, #262624)" strokeWidth="2" />
          </g>
        )}

        {pts.map((pt, idx) => (
          <g key={idx}>
            {idx % labelStep === 0 && (
              <text
                x={pt.x}
                y={height - 6}
                textAnchor="middle"
                fontSize="10.5"
                fontWeight="600"
                fill="var(--dash-muted, #8f9994)"
              >
                {pt.label}
              </text>
            )}
            <rect
              x={pt.x - Math.max(12, innerW / Math.max(pts.length * 2, 1))}
              y={0}
              width={Math.max(24, innerW / Math.max(pts.length, 1))}
              height={height}
              fill="transparent"
              style={{ cursor: "crosshair" }}
              onMouseEnter={() => setHoverIdx(idx)}
            />
          </g>
        ))}
      </svg>
    </div>
  );
}

function FulfilmentDonut({ counts = {}, total = 0, palette = {} }) {
  const size = 112;
  const stroke = 13;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const safeTotal = Math.max(total, 1);
  const delivered = counts.Delivered || 0;
  const deliveredPct = total > 0 ? Math.round((delivered / total) * 100) : 0;

  let offset = 0;
  const segments = Object.entries(counts)
    .filter(([, c]) => c > 0)
    .map(([stage, count]) => {
      const len = (count / safeTotal) * circumference;
      const seg = { stage, count, len, offset, color: palette[stage] || "#c4511f" };
      offset += len;
      return seg;
    });

  return (
    <div className="mmDonutWrap">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="mmDonutSvg">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#f4ede3"
          strokeWidth={stroke}
        />
        {segments.map((seg) => (
          <circle
            key={seg.stage}
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={seg.color}
            strokeWidth={stroke}
            strokeDasharray={`${Math.max(seg.len - 2, 0)} ${circumference}`}
            strokeDashoffset={-seg.offset}
            strokeLinecap="round"
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        ))}
      </svg>
      <div className="mmDonutCenter">
        <strong>{deliveredPct}%</strong>
        <span>Delivered</span>
      </div>
    </div>
  );
}

// --- Main DashboardWorkspace Component ---
export default function DashboardWorkspace({
  orders = [],
  products = [],
  metrics = {},
  connected = true,
  loading = false,
  ordersError = "",
  currentAdminUser = null,
  onRefresh,
  onAddProduct,
  onOpenOrder,
  setActive,
}) {
  const [period, setPeriod] = useState("7"); // "today" | "7" | "30" | "90" | "all"
  const [chartMode, setChartMode] = useState("area"); // "area" | "bars"
  const [now, setNow] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [analyticsData, setAnalyticsData] = useState(null);
  const [financeSnapshot, setFinanceSnapshot] = useState({
    transactions: [],
    supplierBills: [],
    postex: { summary: {} },
  });
  const [financeStatus, setFinanceStatus] = useState("loading");
  const [pixelSummary, setPixelSummary] = useState(null);

  const canViewFinance = useMemo(() => {
    if (!currentAdminUser) return true;
    const role = String(currentAdminUser.role || currentAdminUser.roleSlug || "").toLowerCase();
    if (role === "owner" || role === "super_admin") return true;
    const perms = Array.isArray(currentAdminUser.permissions) ? currentAdminUser.permissions : [];
    return perms.includes("finance:read") || perms.includes("finance");
  }, [currentAdminUser]);

  useEffect(() => {
    setNow(new Date());
  }, []);

  // Authoritative server-side analytics across ALL store-scoped orders (no 20-order client truncation!)
  const fetchAnalytics = async (targetPeriod = period) => {
    try {
      const res = await apiFetch(`/api/v1/analytics/overview?period=${encodeURIComponent(targetPeriod)}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.success) {
          setAnalyticsData(data);
          if (data.pixelSummary) setPixelSummary(data.pixelSummary);
        }
      }
    } catch {}
  };

  // Fetch finance summary for Available Cash, Courier Receivable, and Overdue Supplier Bills
  const fetchFinance = async () => {
    if (!canViewFinance) {
      setFinanceStatus("ready");
      return;
    }
    try {
      const reportRes = await apiFetch("/api/v1/finance/overview?period=all", { cache: "no-store" });
      if (reportRes.ok) {
        const reportData = await reportRes.json();
        if (reportData?.report) {
          setFinanceSnapshot({
            authoritativeReport: reportData.report,
            transactions: reportData.report.transactions || [],
            supplierBills: reportData.report.suppliers?.bills || [],
            postex: reportData.report.postex || { summary: {} },
          });
          setFinanceStatus("ready");
          return;
        }
      }
      setFinanceStatus("error");
    } catch {
      setFinanceStatus("error");
    }
  };

  useEffect(() => {
    fetchAnalytics(period);
  }, [period]);

  useEffect(() => {
    fetchFinance();
  }, [canViewFinance]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await Promise.all([fetchAnalytics(period), fetchFinance(), onRefresh?.()]);
      setNow(new Date());
    } finally {
      setRefreshing(false);
    }
  };

  // Scoped Orders based on Period
  const {
    scopedOrders,
    priorScopedOrders,
    deliveredOrders,
    priorDeliveredOrders,
    periodSales,
    priorPeriodSales,
    salesChange,
    averageOrderValue,
  } = useMemo(() => {
    if (!orders || !orders.length) {
      return {
        scopedOrders: [],
        priorScopedOrders: [],
        deliveredOrders: [],
        priorDeliveredOrders: [],
        periodSales: 0,
        priorPeriodSales: 0,
        salesChange: null,
        averageOrderValue: 0,
      };
    }

    const currentDate = now || new Date();

    if (period === "all") {
      const delivered = orders.filter(isDelivered);
      const sales = delivered.reduce((sum, o) => sum + Number(o.baseTotal ?? o.total ?? 0), 0);
      return {
        scopedOrders: orders,
        priorScopedOrders: [],
        deliveredOrders: delivered,
        priorDeliveredOrders: [],
        periodSales: sales,
        priorPeriodSales: 0,
        salesChange: null,
        averageOrderValue: delivered.length ? Math.round(sales / delivered.length) : 0,
      };
    }

    const days = period === "today" ? 1 : Number(period) || 7;
    const startOfCurrent = new Date(currentDate);
    if (period === "today") {
      startOfCurrent.setHours(0, 0, 0, 0);
    } else {
      startOfCurrent.setDate(startOfCurrent.getDate() - days);
    }

    const startOfPrior = new Date(startOfCurrent);
    startOfPrior.setDate(startOfPrior.getDate() - days);

    const scoped = orders.filter((o) => {
      const od = parseOrderDate(o);
      return od && od >= startOfCurrent;
    });

    const prior = orders.filter((o) => {
      const od = parseOrderDate(o);
      return od && od >= startOfPrior && od < startOfCurrent;
    });

    const delivered = scoped.filter(isDelivered);
    const priorDelivered = prior.filter(isDelivered);

    const sales = delivered.reduce((sum, o) => sum + Number(o.baseTotal ?? o.total ?? 0), 0);
    const priorSales = priorDelivered.reduce((sum, o) => sum + Number(o.baseTotal ?? o.total ?? 0), 0);

    const change = priorSales > 0 ? Math.round(((sales - priorSales) / priorSales) * 100) : null;
    const aov = delivered.length ? Math.round(sales / delivered.length) : 0;

    return {
      scopedOrders: scoped,
      priorScopedOrders: prior,
      deliveredOrders: delivered,
      priorDeliveredOrders: priorDelivered,
      periodSales: sales,
      priorPeriodSales: priorSales,
      salesChange: change,
      averageOrderValue: aov,
    };
  }, [orders, period, now]);

  // Fulfilment status distribution
  const fulfilmentCounts = useMemo(() => {
    const counts = {
      Unbooked: 0,
      "Booked / In Courier": 0,
      "Out For Delivery": 0,
      Delivered: 0,
      Returned: 0,
      Cancelled: 0,
    };
    orders.forEach((o) => {
      const cat = getOrderCategory(o.postexStatus || o.status);
      if (counts[cat] !== undefined) counts[cat] += 1;
      else counts["Booked / In Courier"] += 1;
    });
    return counts;
  }, [orders]);

  // Financial calculations
  const { availableCash, postexReceivable, netProfit } = useMemo(() => {
    if (financeSnapshot.authoritativeReport) {
      const rep = financeSnapshot.authoritativeReport;
      return {
        availableCash: Number(rep.cash?.availableCashPkr || 0),
        postexReceivable: Number(rep.postex?.receivablePkr || 0),
        netProfit: Number(rep.pnl?.netProfitPkr || 0),
      };
    }

    const allDelivered = orders.filter(isDelivered);
    const totalDeliveredRevenue = allDelivered.reduce((s, o) => s + Number(o.baseTotal ?? o.total ?? 0), 0);
    const activeTx = (financeSnapshot.transactions || []).filter((t) => t.voided !== true);

    const bankReceipts = activeTx
      .filter((t) => t.type === "postex_bank_receipt")
      .reduce((s, t) => s + Number(t.amount || 0), 0);
    const ownerInvest = activeTx
      .filter((t) => t.type === "owner_investment")
      .reduce((s, t) => s + Number(t.amount || 0), 0);
    const otherInc = activeTx
      .filter((t) => t.type === "other_income")
      .reduce((s, t) => s + Number(t.amount || 0), 0);
    const ownerWith = activeTx
      .filter((t) => t.type === "owner_withdrawal")
      .reduce((s, t) => s + Number(t.amount || 0), 0);
    const supplierPay = activeTx
      .filter((t) => t.type === "supplier_payment")
      .reduce((s, t) => s + Number(t.amount || 0), 0);
    const bizExpense = activeTx
      .filter((t) => t.type === "business_expense")
      .reduce((s, t) => s + Number(t.amount || 0), 0);

    const postexSummary = financeSnapshot.postex?.summary || {};
    const expectedPostexNet = Number(postexSummary.totalExpectedNetPkr || totalDeliveredRevenue);
    const receivable = Math.max(0, expectedPostexNet - bankReceipts);

    const cash =
      bankReceipts +
      ownerInvest +
      otherInc -
      bizExpense -
      supplierPay -
      ownerWith -
      Number(financeSnapshot.packagingExpense || 0) -
      Number(financeSnapshot.deliveryExpense || 0);

    // Approximate net profit
    const productCostMap = new Map((products || []).map((p) => [String(p.id), Number(p.costTotalPkr || 0)]));
    const allDeliveredItems = allDelivered.flatMap(normalizeItems);
    const totalCogs = allDeliveredItems.reduce(
      (s, it) => s + it.quantity * (productCostMap.get(String(it.sku || it.name)) || 0),
      0
    );

    const courierDeductions = Number(postexSummary.deliveredPostexDeductionsPkr || 0);
    const profit = totalDeliveredRevenue - totalCogs - courierDeductions - bizExpense;

    return {
      availableCash: cash,
      postexReceivable: receivable,
      netProfit: profit,
    };
  }, [orders, products, financeSnapshot]);

  // Daily sales breakdown for chart
  const salesByDay = useMemo(() => {
    const daysCount = period === "today" ? 1 : period === "all" ? 14 : Number(period) || 7;
    const days = [];
    const baseDate = now ? new Date(now) : new Date();

    for (let i = daysCount - 1; i >= 0; i--) {
      const d = new Date(baseDate);
      d.setDate(d.getDate() - i);
      const label =
        daysCount <= 7
          ? d.toLocaleDateString("en-PK", { weekday: "short" })
          : d.toLocaleDateString("en-PK", { day: "numeric", month: "short" });

      const daySales = deliveredOrders
        .filter((o) => {
          const od = parseOrderDate(o);
          return od && od.toDateString() === d.toDateString();
        })
        .reduce((sum, o) => sum + Number(o.baseTotal ?? o.total ?? 0), 0);

      days.push({ label, date: d, sales: daySales });
    }
    return days;
  }, [deliveredOrders, period, now]);

  // Prefer authoritative server-side analytics (full DB) over paginated orders fallback
  const effectivePeriodSales = analyticsData?.kpis ? Number(analyticsData.kpis.deliveredSales || 0) : periodSales;
  const effectiveSalesChange = analyticsData?.kpis ? analyticsData.kpis.salesChangePct : salesChange;
  const effectiveTotalOrders = analyticsData?.kpis ? Number(analyticsData.kpis.totalOrders || 0) : orders.length;
  const effectiveDeliveredCount = analyticsData?.kpis ? Number(analyticsData.kpis.deliveredOrders || 0) : fulfilmentCounts.Delivered;
  const effectiveAov = analyticsData?.kpis ? Number(analyticsData.kpis.averageOrderValue || 0) : averageOrderValue;

  // Authoritative fulfilment counts from server statusCounts when available
  const effectiveFulfilmentCounts = useMemo(() => {
    const sc = analyticsData?.statusCounts;
    if (!sc) return fulfilmentCounts;
    return {
      Unbooked: (sc.draft || 0) + (sc.pending || 0) + (sc.awaiting_confirmation || 0) + (sc.confirmed || 0) + (sc.processing || 0),
      "Booked / In Courier": (sc.ready_to_ship || 0) + (sc.shipped || 0),
      "Out For Delivery": (sc.out_for_delivery || 0) + (sc.delivery_failed || 0),
      Delivered: sc.delivered || 0,
      Returned: (sc.return_requested || 0) + (sc.return_in_transit || 0) + (sc.returned || 0),
      Cancelled: sc.cancelled || 0,
    };
  }, [analyticsData, fulfilmentCounts]);

  // Operational to-do alerts
  const unbookedCount = effectiveFulfilmentCounts["Unbooked"] || 0;
  const lowStockCount = analyticsData?.kpis
    ? Number(analyticsData.kpis.lowStockCount || 0) + Number(analyticsData.kpis.outOfStockCount || 0)
    : (products || []).filter((p) => Number(p.stock || 0) <= Number(p.lowStockThreshold || 5)).length;
  const returnsCount = effectiveFulfilmentCounts["Returned"] || 0;
  const todayStr = (now || new Date()).toISOString().slice(0, 10);
  const overdueBillsCount = financeSnapshot.authoritativeReport
    ? Number(financeSnapshot.authoritativeReport.suppliers?.overdue?.length || 0)
    : (financeSnapshot.supplierBills || []).filter(
        (b) =>
          b.status !== "paid" &&
          b.status !== "voided" &&
          (b.due_date || b.dueDate) &&
          (b.due_date || b.dueDate) < todayStr &&
          Number(b.remaining_pkr ?? (Number(b.total || 0) - Number(b.paid || 0))) > 0
      ).length;

  // Daily sales breakdown for chart (uses full server data when available)
  const effectiveSalesByDay = useMemo(() => {
    if (Array.isArray(analyticsData?.salesByDay) && analyticsData.salesByDay.length) {
      return analyticsData.salesByDay.map((d) => {
        const dt = new Date(`${d.date}T12:00:00Z`);
        return {
          label: Number.isNaN(dt.getTime())
            ? d.date
            : dt.toLocaleDateString(undefined, { day: "numeric", month: "short" }),
          date: dt,
          sales: Number(d.deliveredSales || 0),
        };
      });
    }
    return salesByDay;
  }, [analyticsData, salesByDay]);

  // Top products in scoped period (uses full server data when available)
  const topProducts = useMemo(() => {
    if (Array.isArray(analyticsData?.topProducts) && analyticsData.topProducts.length) {
      const prodImageMap = new Map((products || []).map((p) => [String(p.id), p.image || p.images?.[0] || null]));
      return analyticsData.topProducts.slice(0, 5).map((p) => ({
        name: p.title,
        sku: p.sku || "",
        qty: Number(p.units || 0),
        revenue: Number(p.revenue || 0),
        image: p.productId ? prodImageMap.get(String(p.productId)) || null : null,
      }));
    }
    const itemMap = new Map();
    const sourceOrders = periodSales > 0 ? deliveredOrders : orders.filter(isDelivered);
    sourceOrders.flatMap(normalizeItems).forEach((item) => {
      const key = item.name.trim();
      const current = itemMap.get(key) || { name: key, sku: item.sku, qty: 0, revenue: 0, image: item.image };
      current.qty += item.quantity;
      current.revenue += item.quantity * item.price;
      itemMap.set(key, current);
    });
    return Array.from(itemMap.values()).sort((a, b) => b.revenue - a.revenue).slice(0, 4);
  }, [analyticsData, products, deliveredOrders, orders, periodSales]);

  // Top regional markets (cities)
  const topCities = useMemo(() => {
    if (Array.isArray(analyticsData?.topCities) && analyticsData.topCities.length) {
      return analyticsData.topCities.slice(0, 5).map((c) => ({
        city: c.city,
        count: Number(c.orders || 0),
        revenue: Number(c.revenue || 0),
      }));
    }
    const cityMap = new Map();
    orders.forEach((o) => {
      const rawCity = o.city || o.shippingAddress?.city || o.raw?.shipping_city || "Other";
      const city = rawCity.trim();
      if (!city || city === "—") return;
      const current = cityMap.get(city) || { city, count: 0, revenue: 0 };
      current.count += 1;
      if (isDelivered(o)) current.revenue += Number(o.baseTotal ?? o.total ?? 0);
      cityMap.set(city, current);
    });
    return Array.from(cityMap.values()).sort((a, b) => b.count - a.count).slice(0, 4);
  }, [analyticsData, orders]);

  const recentOrders = useMemo(() => {
    return (orders || []).slice(0, 5);
  }, [orders]);

  const greetingTime = useMemo(() => {
    const hours = (now || new Date()).getHours();
    if (hours < 12) return "Good morning";
    if (hours < 17) return "Good afternoon";
    return "Good evening";
  }, [now]);

  const formattedDate = useMemo(() => {
    const ref = now || new Date();
    return ref.toLocaleDateString(undefined, {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  }, [now]);

  if (loading) {
    return (
      <div className="dashboardWorkspace" aria-busy="true" aria-label="Loading store operations dashboard">
        <div className="dashboardWorkspaceHeader">
          <div style={{ display: "grid", gap: "8px" }}>
            <div className="adminSkeleton" style={{ height: 28, width: 240 }} />
            <div className="adminSkeleton" style={{ height: 14, width: 290 }} />
          </div>
          <div style={{ display: "flex", gap: "8px" }}>
            <div className="adminSkeleton" style={{ height: 34, width: 180, borderRadius: 10 }} />
            <div className="adminSkeleton" style={{ height: 34, width: 118, borderRadius: 10 }} />
          </div>
        </div>
        <div className="dashboardWorkspaceKpis">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div key={idx} className="dashboardWorkspaceKpiCard" style={{ padding: "18px", display: "grid", gap: "12px" }}>
              <div className="adminSkeleton" style={{ height: 13, width: "55%" }} />
              <div className="adminSkeleton" style={{ height: 28, width: "68%" }} />
              <div className="adminSkeleton" style={{ height: 12, width: "75%" }} />
            </div>
          ))}
        </div>
        <div className="adminSkeleton" style={{ height: 96, borderRadius: 14 }} />
        <div className="dashboardWorkspaceTwoCol">
          <div className="adminSkeleton" style={{ height: 280, borderRadius: 14 }} />
          <div className="adminSkeleton" style={{ height: 280, borderRadius: 14 }} />
        </div>
      </div>
    );
  }

  return (
    <div className="dashboardWorkspace">
      {/* 1. Header Command Strip */}
      <header className="dashboardWorkspaceHeader">
        <div className="dashboardWorkspaceHeaderLeft">
          <h1>{greetingTime}, {String(currentAdminUser?.name || "Team").split(" ")[0]}</h1>
          <p>
            {formattedDate} · <span className="dashboardWorkspaceSubtext">Live store performance &amp; operations</span>
          </p>
        </div>

        <div className="dashboardWorkspaceHeaderRight">
          {/* Period Selector Tabs */}
          <div className="dashboardWorkspacePeriodTabs" role="tablist">
            {[
              ["today", "Today"],
              ["7", "7 Days"],
              ["30", "30 Days"],
              ["90", "90 Days"],
              ["all", "All Time"],
            ].map(([val, label]) => (
              <button
                key={val}
                type="button"
                className={`dashboardWorkspacePeriodTab ${period === val ? "isActive" : ""}`}
                onClick={() => setPeriod(val)}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Action Buttons */}
          <div className="dashboardWorkspaceActions">
            <button
              type="button"
              className="dashboardWorkspaceRefreshBtn"
              onClick={handleRefresh}
              disabled={refreshing}
              title="Refresh live data"
            >
              <RefreshCw className={refreshing ? "spinIcon" : ""} size={14} />
              <span>{refreshing ? "Refreshing" : "Refresh"}</span>
            </button>

            <button
              type="button"
              className="dashboardWorkspacePrimaryBtn"
              onClick={onAddProduct}
            >
              <Plus size={15} />
              <span>Add Product</span>
            </button>
          </div>
        </div>
      </header>

      {/* Brand Launchpad Onboarding Checklist */}
      <BrandLaunchpadCard setActive={setActive} />

      {/* 2. Core ReactBits Spotlight + CountUp KPI Grid */}
      <section className="dashboardWorkspaceKpis" aria-label="Key performance indicators">
        {/* Delivered Sales */}
        <SpotlightCard
          theme="light"
          spotlightColor="#c4511f"
          intensity={0.18}
          borderGlow={0.75}
          spotlightSize={220}
          className="dashboardWorkspaceKpiCard salesKpi mmSpotKpi"
        >
          <div className="dashboardWorkspaceKpiHead">
            <span className="dashboardWorkspaceKpiTitle">Delivered Sales</span>
            <div className="dashboardWorkspaceKpiIcon sales">
              <CircleDollarSign size={16} />
            </div>
          </div>
          <div className="dashboardWorkspaceKpiValue">
            <MoneyCountUp value={effectivePeriodSales} />
          </div>
          <div className="dashboardWorkspaceKpiFoot">
            {effectiveSalesChange !== null ? (
              <span className={`dashboardWorkspaceTrendBadge ${effectiveSalesChange >= 0 ? "trendUp" : "trendDown"}`}>
                {effectiveSalesChange >= 0 ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
                {effectiveSalesChange >= 0 ? `+${effectiveSalesChange}%` : `${effectiveSalesChange}%`}
              </span>
            ) : (
              <span className="dashboardWorkspaceTrendBadge neutral">
                {period === "all" ? "All time delivered" : `Last ${period === "today" ? "1 day" : `${period} days`}`}
              </span>
            )}
            <span className="dashboardWorkspaceKpiHint">Customer revenue fulfilled</span>
          </div>
        </SpotlightCard>

        {/* Store Orders */}
        <SpotlightCard
          theme="light"
          spotlightColor="#c4511f"
          intensity={0.18}
          borderGlow={0.75}
          spotlightSize={220}
          className="dashboardWorkspaceKpiCard ordersKpi mmSpotKpi"
        >
          <div className="dashboardWorkspaceKpiHead">
            <span className="dashboardWorkspaceKpiTitle">Store Orders</span>
            <div className="dashboardWorkspaceKpiIcon orders">
              <ShoppingBag size={16} />
            </div>
          </div>
          <div className="dashboardWorkspaceKpiValue">
            <CountUp to={Number(effectiveTotalOrders || 0)} separator="," duration={0.85} trigger="mount" />{" "}
            <small style={{ fontSize: "14px", fontWeight: 500, color: "var(--dash-muted, #74635a)" }}>orders</small>
          </div>
          <div className="dashboardWorkspaceKpiFoot">
            <span className="dashboardWorkspaceTrendBadge neutral">
              {effectiveDeliveredCount} Delivered
            </span>
            <span className="dashboardWorkspaceKpiHint">{unbookedCount} awaiting dispatch</span>
          </div>
        </SpotlightCard>

        {/* Average Order Value (AOV) — exact server value, zero fake fallback */}
        <SpotlightCard
          theme="light"
          spotlightColor="#c4511f"
          intensity={0.18}
          borderGlow={0.75}
          spotlightSize={220}
          className="dashboardWorkspaceKpiCard aovKpi mmSpotKpi"
        >
          <div className="dashboardWorkspaceKpiHead">
            <span className="dashboardWorkspaceKpiTitle">Average Order Value</span>
            <div className="dashboardWorkspaceKpiIcon aov">
              <TrendingUp size={16} />
            </div>
          </div>
          <div className="dashboardWorkspaceKpiValue">
            <MoneyCountUp value={effectiveAov} />
          </div>
          <div className="dashboardWorkspaceKpiFoot">
            <span className="dashboardWorkspaceTrendBadge neutral">
              <Sparkles size={11} /> {effectiveAov > 0 ? "Active Basket" : "No sales yet"}
            </span>
            <span className="dashboardWorkspaceKpiHint">Per fulfilled purchase</span>
          </div>
        </SpotlightCard>

        {/* Available Cash (Finance permission gated) */}
        {canViewFinance && (
          <SpotlightCard
            theme="light"
            spotlightColor="#c4511f"
            intensity={0.18}
            borderGlow={0.75}
            spotlightSize={220}
            className="dashboardWorkspaceKpiCard cashKpi mmSpotKpi"
          >
            <div className="dashboardWorkspaceKpiHead">
              <span className="dashboardWorkspaceKpiTitle">Available Cash</span>
              <div className="dashboardWorkspaceKpiIcon cash">
                <WalletCards size={16} />
              </div>
            </div>
            <div className="dashboardWorkspaceKpiValue">
              <MoneyCountUp value={availableCash} />
            </div>
            <div className="dashboardWorkspaceKpiFoot">
              <button
                type="button"
                className="dashboardWorkspaceKpiLink"
                onClick={() => setActive?.("Finances", { focus: "cash" })}
              >
                Cashbook <ChevronRight size={12} />
              </button>
              <span className="dashboardWorkspaceKpiHint">Liquid balance</span>
            </div>
          </SpotlightCard>
        )}

        {/* COD Receivable (Finance permission gated) */}
        {canViewFinance && (
          <SpotlightCard
            theme="light"
            spotlightColor="#c4511f"
            intensity={0.18}
            borderGlow={0.75}
            spotlightSize={220}
            className="dashboardWorkspaceKpiCard receivableKpi mmSpotKpi"
          >
            <div className="dashboardWorkspaceKpiHead">
              <span className="dashboardWorkspaceKpiTitle">COD Receivable</span>
              <div className="dashboardWorkspaceKpiIcon receivable">
                <Landmark size={16} />
              </div>
            </div>
            <div className="dashboardWorkspaceKpiValue">
              <MoneyCountUp value={postexReceivable} />
            </div>
            <div className="dashboardWorkspaceKpiFoot">
              <button
                type="button"
                className="dashboardWorkspaceKpiLink"
                onClick={() => setActive?.("Finances", { focus: "postex" })}
              >
                Reconcile <ChevronRight size={12} />
              </button>
              <span className="dashboardWorkspaceKpiHint">Pending courier payout</span>
            </div>
          </SpotlightCard>
        )}
      </section>

      {/* 3. Action Center: Shopify "Things to Do Next" */}
      {(() => {
        const pendingAlerts = unbookedCount + lowStockCount + returnsCount + overdueBillsCount;
        const hasCatalog = (products || []).length > 0;
        const hasOrders = effectiveTotalOrders > 0;
        const statusText = pendingAlerts > 0
          ? `${pendingAlerts} Items Require Attention`
          : !hasCatalog
            ? "Catalog Setup Needed"
            : !hasOrders
              ? "Ready for First Order"
              : "All Operations Caught Up";

        return (
          <section className="dashboardWorkspaceActionCenter" aria-label="Operations to-do tasks">
            <div className="dashboardWorkspaceActionCenterHead">
              <div className="dashboardWorkspaceActionCenterTitle">
                <Boxes size={16} />
                <span>Store Operations Action Center</span>
              </div>
              <span className="dashboardWorkspaceActionCenterStatus">
                {statusText}
              </span>
            </div>

            <div className="dashboardWorkspaceActionGrid">
              {!hasCatalog && (
                <div className="dashboardWorkspaceActionCard warning">
                  <div className="dashboardWorkspaceActionCardLeft">
                    <span className="dashboardWorkspaceActionIcon warning">
                      <Package size={15} />
                    </span>
                    <div>
                      <strong>Add Your First Live Product</strong>
                      <p>Your catalog currently has 0 products. Add a product with photos, price, and stock to go live.</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="dashboardWorkspaceActionBtn warning"
                    onClick={onAddProduct}
                  >
                    Add Product <ChevronRight size={13} />
                  </button>
                </div>
              )}

              {hasCatalog && !hasOrders && pendingAlerts === 0 && (
                <div className="dashboardWorkspaceActionCard neutral">
                  <div className="dashboardWorkspaceActionCardLeft">
                    <span className="dashboardWorkspaceActionIcon neutral">
                      <ShoppingBag size={15} />
                    </span>
                    <div>
                      <strong>No Orders Recorded Yet</strong>
                      <p>Your catalog is active. Preview your storefront or create a draft order to record your first sale.</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="dashboardWorkspaceActionBtn neutral"
                    onClick={() => setActive?.("Online Store")}
                  >
                    Open Online Store <ChevronRight size={13} />
                  </button>
                </div>
              )}
          {/* Unbooked Orders */}
          {unbookedCount > 0 ? (
            <div className="dashboardWorkspaceActionCard warning">
              <div className="dashboardWorkspaceActionCardLeft">
                <span className="dashboardWorkspaceActionIcon warning">
                  <Package size={15} />
                </span>
                <div>
                  <strong>{unbookedCount} Orders Ready for Dispatch</strong>
                  <p>Customer orders waiting for carrier consignment booking and shipping label generation.</p>
                </div>
              </div>
              <button
                type="button"
                className="dashboardWorkspaceActionBtn warning"
                onClick={() => setActive?.("Orders", { category: "Unbooked" })}
              >
                Book Consignments <ChevronRight size={13} />
              </button>
            </div>
          ) : null}

          {/* Low Stock Alerts */}
          {lowStockCount > 0 ? (
            <div className="dashboardWorkspaceActionCard alert">
              <div className="dashboardWorkspaceActionCardLeft">
                <span className="dashboardWorkspaceActionIcon alert">
                  <AlertTriangle size={15} />
                </span>
                <div>
                  <strong>{lowStockCount} Products Low or Out of Stock</strong>
                  <p>Stock count has fallen below the safety threshold. Reorder or update inventory.</p>
                </div>
              </div>
              <button
                type="button"
                className="dashboardWorkspaceActionBtn alert"
                onClick={() => setActive?.("Inventory", { focus: "low-stock" })}
              >
                Review Inventory <ChevronRight size={13} />
              </button>
            </div>
          ) : null}

          {/* Returned Orders */}
          {returnsCount > 0 ? (
            <div className="dashboardWorkspaceActionCard neutral">
              <div className="dashboardWorkspaceActionCardLeft">
                <span className="dashboardWorkspaceActionIcon neutral">
                  <Truck size={15} />
                </span>
                <div>
                  <strong>{returnsCount} Return Parcel Pending Inspection</strong>
                  <p>Returned shipment requires physical parcel verification before restoring stock.</p>
                </div>
              </div>
              <button
                type="button"
                className="dashboardWorkspaceActionBtn neutral"
                onClick={() => setActive?.("Inventory", { focus: "returns-inspection" })}
              >
                Inspect Return <ChevronRight size={13} />
              </button>
            </div>
          ) : null}

          {/* Overdue Supplier Bills */}
          {canViewFinance && overdueBillsCount > 0 ? (
            <div className="dashboardWorkspaceActionCard alert">
              <div className="dashboardWorkspaceActionCardLeft">
                <span className="dashboardWorkspaceActionIcon alert">
                  <AlertCircle size={15} />
                </span>
                <div>
                  <strong>{overdueBillsCount} Overdue Supplier Payables</strong>
                  <p>Vendor invoices have passed their agreed credit payment due dates.</p>
                </div>
              </div>
              <button
                type="button"
                className="dashboardWorkspaceActionBtn alert"
                onClick={() => setActive?.("Finances", { focus: "suppliers" })}
              >
                Review Payables <ChevronRight size={13} />
              </button>
            </div>
          ) : null}

          {/* Celebratory Clean Slate only when store has live products & orders and zero pending items */}
          {(products || []).length > 0 && effectiveTotalOrders > 0 && unbookedCount + lowStockCount + returnsCount + overdueBillsCount === 0 && (
            <div className="dashboardWorkspaceActionCard success">
              <div className="dashboardWorkspaceActionCardLeft">
                <span className="dashboardWorkspaceActionIcon success">
                  <CheckCircle2 size={16} />
                </span>
                <div>
                  <strong>Store Operations All Clear</strong>
                  <p>All orders are booked, inventory is healthy, and finances are fully reconciled.</p>
                </div>
              </div>
              <button
                type="button"
                className="dashboardWorkspaceActionBtn success"
                onClick={() => setActive?.("Orders")}
              >
                Explore Orders <ChevronRight size={13} />
              </button>
            </div>
          )}
        </div>
      </section>
        );
      })()}

      {/* 4. Interactive Primary Insights Row (Sales Velocity & Fulfilment Pipeline) */}
      <section className="dashboardWorkspaceTwoCol">
        {/* Sales & Revenue Velocity Chart */}
        <SpotlightCard
          theme="light"
          spotlightColor="#c4511f"
          intensity={0.14}
          borderGlow={0.65}
          spotlightSize={280}
          className="dashboardWorkspaceCard mmSpotPanel"
        >
          <div className="dashboardWorkspaceCardHead">
            <div>
              <h3>Revenue &amp; Sales Velocity</h3>
              <p>Daily delivered revenue breakdown across selected period.</p>
            </div>
            <div className="dashboardWorkspaceChartSummary">
              <div className="mmChartModeToggle" role="tablist" aria-label="Chart mode">
                <button
                  type="button"
                  className={chartMode === "area" ? "isActive" : ""}
                  onClick={() => setChartMode("area")}
                  title="Trend line view"
                >
                  <LineChart size={13} />
                  <span>Trend</span>
                </button>
                <button
                  type="button"
                  className={chartMode === "bars" ? "isActive" : ""}
                  onClick={() => setChartMode("bars")}
                  title="Bar view"
                >
                  <BarChart3 size={13} />
                  <span>Bars</span>
                </button>
              </div>
              <div className="dashboardWorkspaceChartStat">
                <span>Period Total</span>
                <strong><MoneyCountUp value={effectivePeriodSales} /></strong>
              </div>
              <div className="dashboardWorkspaceChartStat">
                <span>Daily Average</span>
                <strong>
                  <MoneyCountUp
                    value={effectiveSalesByDay.length ? Math.round(effectivePeriodSales / effectiveSalesByDay.length) : 0}
                  />
                </strong>
              </div>
            </div>
          </div>

          {chartMode === "area" ? (
            <SalesAreaChart data={effectiveSalesByDay} />
          ) : (
            <div className="dashboardWorkspaceBarChart">
              {(() => {
                const maxSale = Math.max(...effectiveSalesByDay.map((d) => d.sales), 1);
                return effectiveSalesByDay.map((day, idx) => {
                  const hasSales = Number(day.sales || 0) > 0;
                  const heightPct = hasSales ? Math.max(5, Math.round((day.sales / maxSale) * 100)) : 2;
                  return (
                    <div key={idx} className="dashboardWorkspaceBarCol">
                      <div className="dashboardWorkspaceBarTooltip">
                        <span>{day.label}</span>
                        <strong>{formatPKR(day.sales)}</strong>
                      </div>
                      <div
                        className={`dashboardWorkspaceBarFill${hasSales ? "" : " isZero"}`}
                        style={{ height: `${heightPct}%` }}
                      />
                      <span className="dashboardWorkspaceBarLabel">{day.label}</span>
                    </div>
                  );
                });
              })()}
            </div>
          )}
        </SpotlightCard>

        {/* Fulfilment Status Pipeline */}
        <SpotlightCard
          theme="light"
          spotlightColor="#c4511f"
          intensity={0.14}
          borderGlow={0.65}
          spotlightSize={280}
          className="dashboardWorkspaceCard mmSpotPanel"
        >
          <div className="dashboardWorkspaceCardHead">
            <div>
              <h3>Order Fulfilment Pipeline</h3>
              <p>Live distribution across order fulfilment and courier stages.</p>
            </div>
            <span className="dashboardWorkspaceTotalBadge">
              {effectiveTotalOrders} Total Orders
            </span>
          </div>

          {(() => {
            const total = Math.max(effectiveTotalOrders, 1);
            const palette = {
              Unbooked: "#e9a47f",
              "Booked / In Courier": "#5c5a55",
              "Out For Delivery": "#a9b8a2",
              Delivered: "#c4511f",
              Returned: "#dc2626",
              Cancelled: "#a3a3a3",
            };

            return (
              <>
                <div className="mmFulfilmentSummary">
                  <FulfilmentDonut counts={effectiveFulfilmentCounts} total={effectiveTotalOrders} palette={palette} />
                  <div className="mmFulfilmentRight">
                    <div className="dashboardWorkspacePipelineTrack">
                      {Object.entries(effectiveFulfilmentCounts).map(([stage, count]) => {
                        if (count === 0) return null;
                        const widthPct = (count / total) * 100;
                        return (
                          <div
                            key={stage}
                            className="dashboardWorkspacePipelineSegment"
                            style={{
                              width: `${widthPct}%`,
                              background: palette[stage] || "#c4511f",
                            }}
                            title={`${stage}: ${count} (${Math.round(widthPct)}%)`}
                          />
                        );
                      })}
                    </div>

                    <div className="dashboardWorkspacePipelineList">
                      {Object.entries(effectiveFulfilmentCounts).map(([stage, count]) => {
                        const pct = Math.round((count / total) * 100);
                        return (
                          <button
                            key={stage}
                            type="button"
                            className="dashboardWorkspacePipelineRow"
                            onClick={() => setActive?.("Orders", { category: stage === "Booked / In Courier" ? "In Courier" : stage })}
                          >
                            <div className="dashboardWorkspacePipelineRowLeft">
                              <span
                                className="dashboardWorkspacePipelineDot"
                                style={{ background: palette[stage] }}
                              />
                              <span className="dashboardWorkspacePipelineName">{stage}</span>
                            </div>
                            <div className="dashboardWorkspacePipelineRowRight">
                              <span className="dashboardWorkspacePipelineCount">{count}</span>
                              <span className="dashboardWorkspacePipelinePct">{pct}%</span>
                              <ChevronRight size={13} color="#a8a298" />
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </>
            );
          })()}
        </SpotlightCard>
      </section>

      {/* 5. Secondary Intelligence (Top Products & Regional Demand) */}
      <section className="dashboardWorkspaceTwoCol">
        {/* Top Selling Products with ReactBits AnimatedList */}
        <SpotlightCard
          theme="light"
          spotlightColor="#c4511f"
          intensity={0.14}
          borderGlow={0.65}
          spotlightSize={280}
          className="dashboardWorkspaceCard mmSpotPanel"
        >
          <div className="dashboardWorkspaceCardHead">
            <div>
              <h3>Top Selling Products</h3>
              <p>Highest revenue contributors in selected period.</p>
            </div>
            <button
              type="button"
              className="dashboardWorkspaceHeaderAction"
              onClick={() => setActive?.("Products")}
            >
              All Products <ChevronRight size={13} />
            </button>
          </div>

          {topProducts.length ? (
            <AnimatedList
              items={topProducts}
              theme="light"
              accentColor="#c4511f"
              frame={false}
              width="100%"
              maxHeight={340}
              showGradients={false}
              gap={8}
              radius={12}
              onItemSelect={() => setActive?.("Products")}
              renderItem={(p, idx) => (
                <div className="dashboardWorkspaceRankedItem mmAnimProdRow">
                  <div className={`dashboardWorkspaceRankBadge ${idx === 0 ? "isGold" : ""}`}>#{idx + 1}</div>
                  <div className="dashboardWorkspaceRankThumb">
                    {p.image ? (
                      <img src={p.image} alt={p.name} />
                    ) : (
                      <Package size={16} color="#928d85" />
                    )}
                  </div>
                  <div className="dashboardWorkspaceRankContent">
                    <div className="dashboardWorkspaceRankTopLine">
                      <strong>{p.name}</strong>
                      <span className="dashboardWorkspaceRankRevenue">{formatPKR(p.revenue)}</span>
                    </div>
                    <div className="dashboardWorkspaceRankBottomLine">
                      <span>{p.sku || "Regular Edition"}</span>
                      <span className="dashboardWorkspaceRankUnits">{p.qty} sold</span>
                    </div>
                  </div>
                </div>
              )}
            />
          ) : (
            <div className="dashboardWorkspaceEmptyList" style={{ display: "grid", justifyItems: "center", gap: "10px", padding: "28px 16px" }}>
              <Package size={24} color="#a8a298" />
              <p style={{ margin: 0 }}>No product sales recorded in this period yet.</p>
              <button type="button" className="shopifyRowBtn" onClick={onAddProduct}>
                <Plus size={13} /> {(products || []).length ? "Manage Products" : "Add First Product"}
              </button>
            </div>
          )}
        </SpotlightCard>

        {/* Regional Demand (Cities) */}
        <SpotlightCard
          theme="light"
          spotlightColor="#c4511f"
          intensity={0.14}
          borderGlow={0.65}
          spotlightSize={280}
          className="dashboardWorkspaceCard mmSpotPanel"
        >
          <div className="dashboardWorkspaceCardHead">
            <div>
              <h3>Regional Demand &amp; Top Cities</h3>
              <p>Top customer destination cities by order volume.</p>
            </div>
            <span className="dashboardWorkspaceTotalBadge">Geographic Reach</span>
          </div>

          <div className="dashboardWorkspaceRankedList">
            {topCities.length ? (
              topCities.map((c, idx) => {
                const total = Math.max(orders.length, 1);
                const sharePct = Math.round((c.count / total) * 100);
                return (
                  <div key={idx} className="dashboardWorkspaceCityRow">
                    <div className="dashboardWorkspaceCityInfo">
                      <div className="dashboardWorkspaceCityName">
                        <MapPin size={14} color="#c4511f" />
                        <strong>{c.city}</strong>
                      </div>
                      <div className="dashboardWorkspaceCityValues">
                        <span>{c.count} orders ({sharePct}%)</span>
                        <strong>{formatPKR(c.revenue)}</strong>
                      </div>
                    </div>
                    <div className="dashboardWorkspaceCityTrack">
                      <div
                        className="dashboardWorkspaceCityFill"
                        style={{ width: `${sharePct}%` }}
                      />
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="dashboardWorkspaceEmptyList" style={{ display: "grid", justifyItems: "center", gap: "10px", padding: "28px 16px" }}>
                <MapPin size={24} color="#a8a298" />
                <p style={{ margin: 0 }}>No customer address data available yet.</p>
                <button type="button" className="shopifyRowBtn" onClick={() => setActive?.("Draft Orders")}>
                  <Plus size={13} /> Create Draft Order
                </button>
              </div>
            )}
          </div>
        </SpotlightCard>
      </section>

      {/* 6. Recent Orders Live Feed */}
      <section className="dashboardWorkspaceRecentOrders">
        <div className="dashboardWorkspaceCardHead">
          <div>
            <h3>Recent Store Orders</h3>
            <p>Latest customer purchases from storefront and direct channels.</p>
          </div>
          <button
            type="button"
            className="dashboardWorkspaceHeaderAction"
            onClick={() => setActive?.("Orders")}
          >
            View All {orders.length} Orders <ChevronRight size={13} />
          </button>
        </div>

        <div className="dashboardWorkspaceTableWrap">
          <table className="dashboardWorkspaceTable">
            <thead>
              <tr>
                <th>Order Number</th>
                <th>Date &amp; Time</th>
                <th>Customer &amp; City</th>
                <th>Items Ordered</th>
                <th>Total Value</th>
                <th>Fulfilment Status</th>
                <th style={{ textAlign: "right" }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {recentOrders.length ? (
                recentOrders.map((o) => {
                  const items = normalizeItems(o);
                  const itemCount = items.reduce((s, it) => s + it.quantity, 0);
                  const cat = getOrderCategory(o.postexStatus || o.status);
                  const dateObj = parseOrderDate(o);
                  const dateFormatted = dateObj
                    ? dateObj.toLocaleDateString(undefined, {
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })
                    : "—";

                  return (
                    <tr
                      key={o.id || o.rawId}
                      className="dashboardWorkspaceTableRow"
                      onClick={() => onOpenOrder?.(o)}
                    >
                      <td>
                        <span className="dashboardWorkspaceOrderId">
                          <ShoppingBag size={12} />
                          {o.id || `#${o.order_number}`}
                        </span>
                      </td>
                      <td>
                        <span className="dashboardWorkspaceOrderDate">{dateFormatted}</span>
                      </td>
                      <td>
                        <div className="dashboardWorkspaceCustomerCell">
                          <strong>{o.customer || "Guest Customer"}</strong>
                          <small>{o.city || "—"}</small>
                        </div>
                      </td>
                      <td>
                        <span className="dashboardWorkspaceItemsBadge">
                          {itemCount} item{itemCount === 1 ? "" : "s"}
                        </span>
                      </td>
                      <td>
                        <strong className="dashboardWorkspaceTotalValue">
                          {formatTenantMoney(o.total, o.currencyCode || undefined)}
                        </strong>
                      </td>
                      <td>
                        <span className={`dashboardWorkspaceStatusPill status-${cat.toLowerCase().replace(/[^a-z0-9]/g, "")}`}>
                          {cat}
                        </span>
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <span className="dashboardWorkspaceInspectAction">
                          Open <ChevronRight size={13} />
                        </span>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={7} style={{ padding: "28px" }}>
                    <div style={{ display: "grid", justifyItems: "center", gap: "8px", textAlign: "center" }}>
                      <ShoppingBag size={24} color="#a8a298" />
                      <strong style={{ fontSize: "14px", color: "var(--dash-ink)" }}>No customer orders yet</strong>
                      <span style={{ fontSize: "12.5px", color: "var(--dash-muted, #77746d)" }}>Create a custom draft order or open your storefront to start taking orders.</span>
                      <button type="button" className="shopifyRowBtn primary" onClick={() => setActive?.("Draft Orders")}>
                        <Plus size={13} /> Create Draft Order
                      </button>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* 7. Honest Meta CAPI & Events Telemetry Strip */}
      <section className="dashboardWorkspaceTelemetryStrip">
        <div className="dashboardWorkspaceTelemetryLeft">
          <div className="dashboardWorkspaceTelemetryIcon">
            <Activity size={18} />
          </div>
          <div>
            <strong>
              {pixelSummary?.configured
                ? "Meta Conversions API (CAPI) & Pixel Tracking Connected"
                : "Conversion Telemetry & Server-Side Events"}
            </strong>
            <p>
              {pixelSummary?.configured
                ? `${pixelSummary.totalEvents || 0} events logged in period${
                    pixelSummary.capiDeliveryRate !== null && pixelSummary.capiDeliveryRate !== undefined
                      ? ` · ${pixelSummary.capiDeliveryRate}% server delivery rate`
                      : ""
                  }`
                : "Meta Pixel / CAPI credentials are not configured yet. Configure in Settings to enable server-side event tracking."}
            </p>
          </div>
        </div>
        <button
          type="button"
          className="dashboardWorkspaceTelemetryBtn"
          onClick={() => setActive?.("Events")}
        >
          <span>Open Events Workspace</span>
          <ChevronRight size={14} />
        </button>
      </section>
    </div>
  );
}
