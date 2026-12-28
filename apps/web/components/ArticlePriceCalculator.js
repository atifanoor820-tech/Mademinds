"use client";

import { useMemo, useState } from "react";
import { Check, Copy, Plus, Printer, RotateCcw, Trash2, X } from "lucide-react";
import { getCurrencySymbol } from "../lib/formatCurrency";

const PRESET_TEMPLATES = {
  shirt_1pc: {
    id: "shirt_1pc",
    name: "Shirt (1pc)",
    fabricItems: [
      { id: "fab-1", label: "Shirt fabric (lawn / cotton)", meters: 2.5, ratePerMeter: 450 },
    ],
    trims: [
      { id: "trim-1", label: "Lace & neckline trim", amount: 250 },
      { id: "trim-2", label: "Buttons, thread & fusing", amount: 140 },
    ],
    labour: [
      { id: "lab-1", label: "Cutting & stitching", amount: 480 },
      { id: "lab-2", label: "Embroidery & finishing", amount: 310 },
    ],
    packaging: [
      { id: "pkg-1", label: "Poly pouch, woven label & tag", amount: 130 },
    ],
    commercial: [
      { id: "com-1", label: "Ad acquisition (CAC)", amount: 350 },
      { id: "com-2", label: "Courier shipping", amount: 200 },
      { id: "com-3", label: "COD return buffer (RTO)", amount: 130 },
    ],
    targetMargin: 35,
    discountPercent: 20,
  },
  coord_2pc: {
    id: "coord_2pc",
    name: "Co-ord (2pc)",
    fabricItems: [
      { id: "fab-1", label: "Top & trouser fabric", meters: 4.5, ratePerMeter: 450 },
    ],
    trims: [
      { id: "trim-1", label: "Lace, buttons & elastic", amount: 440 },
      { id: "trim-2", label: "Interlining, piping & thread", amount: 170 },
    ],
    labour: [
      { id: "lab-1", label: "2-piece cutting & stitching", amount: 750 },
      { id: "lab-2", label: "Print / dyeing & QC", amount: 300 },
    ],
    packaging: [
      { id: "pkg-1", label: "Zipper bag, labels & insert", amount: 170 },
    ],
    commercial: [
      { id: "com-1", label: "Ad acquisition (CAC)", amount: 450 },
      { id: "com-2", label: "Courier shipping", amount: 200 },
      { id: "com-3", label: "COD return buffer (RTO)", amount: 160 },
    ],
    targetMargin: 38,
    discountPercent: 20,
  },
  suit_3pc: {
    id: "suit_3pc",
    name: "3-Piece Suit",
    fabricItems: [
      { id: "fab-1", label: "Shirt fabric", meters: 2.75, ratePerMeter: 550 },
      { id: "fab-2", label: "Trouser fabric", meters: 2.25, ratePerMeter: 420 },
      { id: "fab-3", label: "Dupatta fabric", meters: 2.5, ratePerMeter: 420 },
    ],
    trims: [
      { id: "trim-1", label: "Borders & laces", amount: 550 },
      { id: "trim-2", label: "Dupatta finishing & tassels", amount: 540 },
      { id: "trim-3", label: "Piping & buckram", amount: 160 },
    ],
    labour: [
      { id: "lab-1", label: "3-piece tailoring", amount: 1100 },
      { id: "lab-2", label: "Embroidery & dyeing", amount: 1100 },
      { id: "lab-3", label: "Pressing & QC", amount: 180 },
    ],
    packaging: [
      { id: "pkg-1", label: "Box, tissue & woven tags", amount: 270 },
    ],
    commercial: [
      { id: "com-1", label: "Ad acquisition (CAC)", amount: 650 },
      { id: "com-2", label: "Courier shipping", amount: 200 },
      { id: "com-3", label: "COD return buffer (RTO)", amount: 220 },
    ],
    targetMargin: 40,
    discountPercent: 20,
  },
  bottom_1pc: {
    id: "bottom_1pc",
    name: "Trousers",
    fabricItems: [
      { id: "fab-1", label: "Trouser fabric (cambric / cotton)", meters: 2.25, ratePerMeter: 400 },
    ],
    trims: [
      { id: "trim-1", label: "Hem trim, elastic & thread", amount: 290 },
    ],
    labour: [
      { id: "lab-1", label: "Cutting, stitching & press", amount: 420 },
    ],
    packaging: [
      { id: "pkg-1", label: "Poly pouch & care tag", amount: 90 },
    ],
    commercial: [
      { id: "com-1", label: "Ad acquisition (CAC)", amount: 280 },
      { id: "com-2", label: "Courier shipping", amount: 200 },
      { id: "com-3", label: "COD return buffer (RTO)", amount: 110 },
    ],
    targetMargin: 32,
    discountPercent: 15,
  },
  luxury_pret: {
    id: "luxury_pret",
    name: "Formal / Pret",
    fabricItems: [
      { id: "fab-1", label: "Base silk / organza", meters: 3.0, ratePerMeter: 850 },
      { id: "fab-2", label: "Lining / slip", meters: 2.5, ratePerMeter: 300 },
      { id: "fab-3", label: "Trouser raw silk", meters: 2.5, ratePerMeter: 550 },
    ],
    trims: [
      { id: "trim-1", label: "Zari borders, beads & trims", amount: 1480 },
    ],
    labour: [
      { id: "lab-1", label: "Handwork & embroidery", amount: 1600 },
      { id: "lab-2", label: "Tailoring, dyeing & finishing", amount: 1770 },
    ],
    packaging: [
      { id: "pkg-1", label: "Rigid box, dust bag & tags", amount: 450 },
    ],
    commercial: [
      { id: "com-1", label: "Ad acquisition (CAC)", amount: 850 },
      { id: "com-2", label: "Insured courier shipping", amount: 250 },
      { id: "com-3", label: "COD return buffer (RTO)", amount: 350 },
    ],
    targetMargin: 45,
    discountPercent: 20,
  },
  blank: {
    id: "blank",
    name: "Blank",
    fabricItems: [{ id: "fab-1", label: "Primary material / wholesale unit", meters: 1, ratePerMeter: 0 }],
    trims: [],
    labour: [],
    packaging: [{ id: "pkg-1", label: "Packaging", amount: 0 }],
    commercial: [
      { id: "com-1", label: "Ad acquisition (CAC)", amount: 0 },
      { id: "com-2", label: "Shipping & RTO buffer", amount: 0 },
    ],
    targetMargin: 35,
    discountPercent: 0,
  },
};

/** The API answers "Uncategorized" for a product without a category; that is not a category to save. */
const realCategory = (name) => (name && name !== "Uncategorized" ? name : "");

export default function ArticlePriceCalculator({
  products = [],
  categories = [],
  onApplyToProduct,
  isOpenAsModal = false,
  onClose,
  initialProduct = null,
}) {
  const sym = getCurrencySymbol();

  const [selectedPreset, setSelectedPreset] = useState(() => (initialProduct ? "" : "shirt_1pc"));
  const [selectedProductId, setSelectedProductId] = useState(() => (initialProduct?.id ? String(initialProduct.id) : ""));
  const [articleName, setArticleName] = useState(() => initialProduct?.name || "");
  const [articleCategory, setArticleCategory] = useState(() => realCategory(initialProduct?.category));

  const [fabricItems, setFabricItems] = useState(() => {
    const bd = initialProduct?.costBreakdown || initialProduct?.cost_breakdown || {};
    const savedFabric = Number(bd.fabric || 0);
    if (savedFabric > 0) return [{ id: "fab-1", label: "Saved fabric / base cost", meters: 1, ratePerMeter: savedFabric }];
    if (Number(initialProduct?.costTotalPkr || 0) > 0 && !bd.stitching && !bd.embellishment) {
      return [{ id: "fab-1", label: "Saved unit cost", meters: 1, ratePerMeter: Number(initialProduct.costTotalPkr) }];
    }
    return PRESET_TEMPLATES.shirt_1pc.fabricItems.map((i) => ({ ...i }));
  });

  const [trims, setTrims] = useState(() => {
    const bd = initialProduct?.costBreakdown || initialProduct?.cost_breakdown || {};
    if (Number(bd.embellishment || 0) > 0) return [{ id: "trim-1", label: "Trims & accessories", amount: Number(bd.embellishment) }];
    if (initialProduct) return [];
    return PRESET_TEMPLATES.shirt_1pc.trims.map((i) => ({ ...i }));
  });

  const [labour, setLabour] = useState(() => {
    const bd = initialProduct?.costBreakdown || initialProduct?.cost_breakdown || {};
    if (Number(bd.stitching || 0) > 0) return [{ id: "lab-1", label: "Stitching & labor", amount: Number(bd.stitching) }];
    if (initialProduct) return [];
    return PRESET_TEMPLATES.shirt_1pc.labour.map((i) => ({ ...i }));
  });

  const [packaging, setPackaging] = useState(() => {
    const bd = initialProduct?.costBreakdown || initialProduct?.cost_breakdown || {};
    if (Number(bd.packaging || 0) > 0) return [{ id: "pkg-1", label: "Packaging", amount: Number(bd.packaging) }];
    if (initialProduct) return [];
    return PRESET_TEMPLATES.shirt_1pc.packaging.map((i) => ({ ...i }));
  });

  const [commercial, setCommercial] = useState(() => {
    const bd = initialProduct?.costBreakdown || initialProduct?.cost_breakdown || {};
    const savedComm = Number(bd.commercial || bd.other || 0);
    if (savedComm > 0) return [{ id: "com-1", label: "Fulfillment, ads & RTO buffer", amount: savedComm }];
    if (initialProduct) return [];
    return PRESET_TEMPLATES.shirt_1pc.commercial.map((i) => ({ ...i }));
  });

  const [pricingMode, setPricingMode] = useState(() => (initialProduct?.price > 0 ? "manual_price" : "target_margin"));
  const [targetMargin, setTargetMargin] = useState(35);
  const [targetProfit, setTargetProfit] = useState(1200);
  const [manualPrice, setManualPrice] = useState(() => Number(initialProduct?.price || 3990));
  const [charmPricing, setCharmPricing] = useState(true);
  const [discountPercent, setDiscountPercent] = useState(20);
  const [copied, setCopied] = useState(false);

  function handleSelectPreset(presetKey) {
    const preset = PRESET_TEMPLATES[presetKey];
    if (!preset) return;
    setSelectedPreset(presetKey);
    setFabricItems(preset.fabricItems.map((item) => ({ ...item })));
    setTrims(preset.trims.map((item) => ({ ...item })));
    setLabour(preset.labour.map((item) => ({ ...item })));
    setPackaging(preset.packaging.map((item) => ({ ...item })));
    setCommercial(preset.commercial.map((item) => ({ ...item })));
    setTargetMargin(preset.targetMargin ?? 35);
    setDiscountPercent(preset.discountPercent ?? 20);
    if (presetKey !== "blank") setPricingMode("target_margin");
  }

  function handleLoadProduct(productId) {
    if (!productId) {
      setSelectedProductId("");
      setArticleName("");
      handleSelectPreset("shirt_1pc");
      return;
    }
    const prod = products.find((p) => String(p.id) === String(productId));
    if (!prod) return;

    setSelectedProductId(String(prod.id));
    setSelectedPreset("");
    setArticleName(prod.name || "");
    setArticleCategory(realCategory(prod.category));

    const bd = prod.costBreakdown || prod.cost_breakdown || {};
    const hasSavedBreakdown =
      Number(bd.fabric || 0) + Number(bd.stitching || 0) + Number(bd.embellishment || 0) + Number(bd.packaging || 0) > 0;

    if (hasSavedBreakdown) {
      setFabricItems(
        Number(bd.fabric || 0) > 0
          ? [{ id: "fab-1", label: "Fabric / raw material", meters: 1, ratePerMeter: Number(bd.fabric) }]
          : [],
      );
      setTrims(
        Number(bd.embellishment || 0) > 0
          ? [{ id: "trim-1", label: "Trims & accessories", amount: Number(bd.embellishment) }]
          : [],
      );
      setLabour(
        Number(bd.stitching || 0) > 0
          ? [{ id: "lab-1", label: "Stitching & labor", amount: Number(bd.stitching) }]
          : [],
      );
      setPackaging(
        Number(bd.packaging || 0) > 0
          ? [{ id: "pkg-1", label: "Packaging", amount: Number(bd.packaging) }]
          : [],
      );
      setCommercial(
        Number(bd.commercial || bd.other || 0) > 0
          ? [{ id: "com-1", label: "Fulfillment, ads & RTO buffer", amount: Number(bd.commercial || bd.other) }]
          : [],
      );
    } else if (Number(prod.costTotalPkr || 0) > 0) {
      setFabricItems([{ id: "fab-1", label: "Saved unit cost", meters: 1, ratePerMeter: Number(prod.costTotalPkr) }]);
      setTrims([]);
      setLabour([]);
      setPackaging([]);
      setCommercial([]);
    } else {
      const cat = String(prod.category || "").toLowerCase();
      if (cat.includes("coord") || cat.includes("co-ord")) handleSelectPreset("coord_2pc");
      else if (cat.includes("3") || cat.includes("suit")) handleSelectPreset("suit_3pc");
      else if (cat.includes("bottom") || cat.includes("trouser")) handleSelectPreset("bottom_1pc");
      else if (cat.includes("formal") || cat.includes("pret")) handleSelectPreset("luxury_pret");
      else handleSelectPreset("shirt_1pc");
      setSelectedProductId(String(prod.id));
      setArticleName(prod.name || "");
      setArticleCategory(realCategory(prod.category));
    }

    if (Number(prod.price || 0) > 0) {
      setManualPrice(Number(prod.price));
      setPricingMode("manual_price");
    }
  }

  const totalFabricCost = useMemo(
    () => fabricItems.reduce((acc, item) => acc + Number(item.meters || 0) * Number(item.ratePerMeter || 0), 0),
    [fabricItems],
  );
  const totalTrimsCost = useMemo(() => trims.reduce((acc, item) => acc + Number(item.amount || 0), 0), [trims]);
  const totalLabourCost = useMemo(() => labour.reduce((acc, item) => acc + Number(item.amount || 0), 0), [labour]);
  const totalPackagingCost = useMemo(() => packaging.reduce((acc, item) => acc + Number(item.amount || 0), 0), [packaging]);
  const totalCommercialCost = useMemo(() => commercial.reduce((acc, item) => acc + Number(item.amount || 0), 0), [commercial]);

  const totalManufacturingCost = Math.round(totalFabricCost + totalTrimsCost + totalLabourCost + totalPackagingCost);
  const totalLandedCost = Math.round(totalManufacturingCost + totalCommercialCost);

  function applyCharmRounding(rawPrice) {
    if (!charmPricing) return Math.round(rawPrice);
    if (rawPrice <= 0) return 0;
    if (rawPrice <= 1000) return Math.round(rawPrice / 50) * 50;
    const baseHundreds = Math.floor(rawPrice / 1000) * 1000;
    const remainder = rawPrice - baseHundreds;
    if (remainder < 250) {
      return baseHundreds - 1000 + 990 > rawPrice - 150 ? baseHundreds - 1000 + 990 : baseHundreds + 490;
    }
    if (remainder <= 700) return baseHundreds + 490;
    return baseHundreds + 990;
  }

  const calculatedSellingPrice = useMemo(() => {
    if (pricingMode === "manual_price") return Math.max(0, Math.round(Number(manualPrice || 0)));
    if (totalLandedCost <= 0) return 0;
    let unrounded = 0;
    if (pricingMode === "target_margin") {
      const marginFrac = Math.min(0.85, Math.max(0.05, targetMargin / 100));
      unrounded = totalLandedCost / (1 - marginFrac);
    } else {
      unrounded = totalLandedCost + Number(targetProfit || 0);
    }
    return applyCharmRounding(unrounded);
  }, [pricingMode, totalLandedCost, targetMargin, targetProfit, manualPrice, charmPricing]);

  const compareAtPrice = useMemo(() => {
    if (calculatedSellingPrice <= 0 || discountPercent <= 0) return 0;
    const discFrac = Math.min(0.7, Math.max(0.05, discountPercent / 100));
    return applyCharmRounding(calculatedSellingPrice / (1 - discFrac));
  }, [calculatedSellingPrice, discountPercent, charmPricing]);

  const netProfit = calculatedSellingPrice - totalLandedCost;
  const netMarginPercent = calculatedSellingPrice > 0 ? (netProfit / calculatedSellingPrice) * 100 : 0;
  const grossMarginExCommercial =
    calculatedSellingPrice > 0 ? ((calculatedSellingPrice - totalManufacturingCost) / calculatedSellingPrice) * 100 : 0;
  const markupMultiple = totalLandedCost > 0 ? calculatedSellingPrice / totalLandedCost : 0;
  const breakEvenRoas =
    calculatedSellingPrice > 0 && calculatedSellingPrice > totalManufacturingCost
      ? calculatedSellingPrice / (calculatedSellingPrice - totalManufacturingCost)
      : 0;

  const marginTone =
    netMarginPercent < 0
      ? { label: "Loss", color: "#b91c1c", bg: "#fef2f2", border: "#fecaca" }
      : netMarginPercent < 20
        ? { label: "Tight", color: "#9a3d15", bg: "#fbf1eb", border: "#f7e3d7" }
        : netMarginPercent <= 45
          ? { label: "Healthy", color: "#5c6e54", bg: "#edf1ea", border: "#edf1ea" }
          : { label: "High", color: "var(--dash-accent-ink, #c4511f)", bg: "#fbf1eb", border: "var(--dash-border, #f4d9ca)" };

  function fmt(val) {
    return `${sym}${Math.round(Number(val || 0)).toLocaleString()}`;
  }

  function handleCopySummary() {
    const lines = [
      `Margin Breakdown${articleName ? ` — ${articleName}` : ""}`,
      ...(articleCategory ? [`Category: ${articleCategory}`] : []),
      `Production COGS: ${fmt(totalManufacturingCost)} (Fabric ${fmt(totalFabricCost)}, Trims ${fmt(totalTrimsCost)}, Labor ${fmt(totalLabourCost)}, Packaging ${fmt(totalPackagingCost)})`,
      `Fulfillment, Ads & RTO: ${fmt(totalCommercialCost)}`,
      `Total Landed Cost: ${fmt(totalLandedCost)}`,
      `Selling Price: ${fmt(calculatedSellingPrice)}${compareAtPrice > calculatedSellingPrice ? ` (Compare-at ${fmt(compareAtPrice)})` : ""}`,
      `Net Profit / Unit: ${fmt(netProfit)} (${netMarginPercent.toFixed(1)}% net margin · ${markupMultiple.toFixed(2)}x markup)`,
    ];
    navigator.clipboard?.writeText(lines.join("\n"));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function handleApply(mode = "auto") {
    if (!onApplyToProduct) return;
    const targetId = mode === "new" ? null : selectedProductId || initialProduct?.id || null;
    onApplyToProduct({
      productId: targetId,
      mode,
      name: articleName || "Untitled Product",
      category: articleCategory,
      price: calculatedSellingPrice,
      compareAtPrice: compareAtPrice > calculatedSellingPrice ? compareAtPrice : null,
      costPerItem: totalManufacturingCost,
      totalLandedCost,
      marginPercent: netMarginPercent,
      costBreakdown: {
        fabric: Math.round(totalFabricCost),
        stitching: Math.round(totalLabourCost),
        embellishment: Math.round(totalTrimsCost),
        packaging: Math.round(totalPackagingCost),
        commercial: Math.round(totalCommercialCost),
        other: Math.round(totalCommercialCost),
        landedTotal: totalLandedCost,
      },
    });
  }

  function updateFabricRow(id, patch) {
    setFabricItems((curr) => curr.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  }

  function updateAmountRow(setter, id, patch) {
    setter((curr) => curr.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  }

  function renderCostGroup({ title, subtitle, items, setter, prefix, defaultLabel, subtotal }) {
    return (
      <div className="mcGroup">
        <div className="mcGroupHead">
          <div>
            <span className="mcGroupTitle">{title}</span>
            {subtitle && <span className="mcGroupHint">{subtitle}</span>}
          </div>
          <span className="mcGroupSubtotal">{fmt(subtotal)}</span>
        </div>

        {items.length > 0 && (
          <div className="mcLineList">
            {items.map((item) => (
              <div className="mcLineRow" key={item.id}>
                <input
                  type="text"
                  className="mcLabelInput"
                  value={item.label}
                  placeholder="Cost item..."
                  onChange={(e) => updateAmountRow(setter, item.id, { label: e.target.value })}
                />
                <div className="mcMoneyField">
                  <span>{sym}</span>
                  <input
                    type="number"
                    min="0"
                    value={item.amount === 0 ? "" : item.amount}
                    placeholder="0"
                    onChange={(e) => updateAmountRow(setter, item.id, { amount: Math.max(0, Number(e.target.value) || 0) })}
                  />
                </div>
                <button
                  type="button"
                  className="mcRemoveBtn"
                  onClick={() => setter((curr) => curr.filter((r) => r.id !== item.id))}
                  aria-label="Remove line"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>
        )}

        <button
          type="button"
          className="mcAddBtn"
          onClick={() =>
            setter((curr) => [...curr, { id: `${prefix}-${Date.now()}`, label: defaultLabel, amount: 0 }])
          }
        >
          <Plus size={12} /> Add line
        </button>
      </div>
    );
  }

  return (
    <div className="mcRoot">
      {/* Header */}
      <div className="wsPageHeader" style={{ marginBottom: 0 }}>
        <div>
          <h1 style={isOpenAsModal ? { fontSize: "19px" } : undefined}>Margin Calculator</h1>
          <p>Unit cost breakdown, landed COGS, and retail margin modeling.</p>
        </div>

        <div className="wsPageActions">
          {products.length > 0 && (
            <select
              className="shopifySelect"
              style={{ width: "auto", maxWidth: "260px", height: "34px" }}
              value={selectedProductId}
              onChange={(e) => handleLoadProduct(e.target.value)}
              aria-label="Load catalog product"
            >
              <option value="">Custom / New calculation</option>
              {products.map((p) => (
                <option key={p.id} value={String(p.id)}>
                  {p.name} ({fmt(p.price || 0)})
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            className="shopifyRowBtn"
            onClick={() => handleSelectPreset(selectedPreset || "blank")}
            title="Reset values"
          >
            <RotateCcw size={13} /> Reset
          </button>

          <button type="button" className="shopifyRowBtn" onClick={handleCopySummary}>
            {copied ? <Check size={13} color="#5c6e54" /> : <Copy size={13} />}
            {copied ? "Copied" : "Copy"}
          </button>

          {!isOpenAsModal && (
            <button type="button" className="shopifyRowBtn" onClick={() => window.print()}>
              <Printer size={13} /> Print
            </button>
          )}

          {isOpenAsModal && onClose && (
            <button type="button" className="shopifyRowBtn" onClick={onClose} aria-label="Close calculator">
              <X size={15} />
            </button>
          )}
        </div>
      </div>

      {/* Minimal Template Bar */}
      <div className="mcTemplateBar">
        <span className="mcTemplateLabel">Templates</span>
        <div className="mcTemplatePills">
          {Object.entries(PRESET_TEMPLATES).map(([key, tpl]) => (
            <button
              key={key}
              type="button"
              className={`mcTemplatePill ${selectedPreset === key ? "isActive" : ""}`}
              onClick={() => handleSelectPreset(key)}
            >
              {tpl.name}
            </button>
          ))}
        </div>
      </div>

      {/* Main 2-Column Layout */}
      <div className="mcLayout">
        {/* Left: Unified Cost Sheet */}
        <section className="adminCard mcSheet">
          {/* Product Reference */}
          <div className="mcProductBar">
            <label className="mcField">
              <span>Product / Reference</span>
              <input
                type="text"
                className="shopifyInput"
                value={articleName}
                onChange={(e) => setArticleName(e.target.value)}
                placeholder="e.g. Embroidered lawn shirt"
              />
            </label>
            <label className="mcField">
              <span>Category</span>
              <select
                className="shopifySelect"
                value={articleCategory}
                onChange={(e) => setArticleCategory(e.target.value)}
              >
                <option value="">No category</option>
                {articleCategory && !categories.some((c) => c.name === articleCategory) && <option value={articleCategory}>{articleCategory}</option>}
                {categories.map((c) => (
                  <option key={c.slug} value={c.name}>{c.name}</option>
                ))}
              </select>
            </label>
          </div>

          {/* 1. Fabric / Raw Material */}
          <div className="mcGroup">
            <div className="mcGroupHead">
              <div>
                <span className="mcGroupTitle">Fabric &amp; Raw Material</span>
                <span className="mcGroupHint">Qty (m / units) × rate</span>
              </div>
              <span className="mcGroupSubtotal">{fmt(totalFabricCost)}</span>
            </div>

            {fabricItems.length > 0 && (
              <div className="mcFabricTable">
                <div className="mcFabricHeader">
                  <span>Material</span>
                  <span>Qty</span>
                  <span>Rate</span>
                  <span style={{ textAlign: "right" }}>Amount</span>
                  <span />
                </div>
                {fabricItems.map((item) => {
                  const lineTotal = Number(item.meters || 0) * Number(item.ratePerMeter || 0);
                  return (
                    <div className="mcFabricRow" key={item.id}>
                      <input
                        type="text"
                        className="mcLabelInput"
                        value={item.label}
                        placeholder="Fabric or base unit..."
                        onChange={(e) => updateFabricRow(item.id, { label: e.target.value })}
                      />
                      <div className="mcQtyField">
                        <input
                          type="number"
                          step="0.25"
                          min="0"
                          value={item.meters === 0 ? "" : item.meters}
                          placeholder="0"
                          onChange={(e) => updateFabricRow(item.id, { meters: Math.max(0, Number(e.target.value) || 0) })}
                        />
                        <span>m</span>
                      </div>
                      <div className="mcMoneyField isCompact">
                        <span>{sym}</span>
                        <input
                          type="number"
                          min="0"
                          value={item.ratePerMeter === 0 ? "" : item.ratePerMeter}
                          placeholder="0"
                          onChange={(e) =>
                            updateFabricRow(item.id, { ratePerMeter: Math.max(0, Number(e.target.value) || 0) })
                          }
                        />
                      </div>
                      <span className="mcLineAmount">{fmt(lineTotal)}</span>
                      <button
                        type="button"
                        className="mcRemoveBtn"
                        onClick={() => setFabricItems((curr) => curr.filter((r) => r.id !== item.id))}
                        aria-label="Remove fabric line"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              className="mcAddBtn"
              onClick={() =>
                setFabricItems((curr) => [
                  ...curr,
                  { id: `fab-${Date.now()}`, label: "Additional fabric", meters: 1, ratePerMeter: 0 },
                ])
              }
            >
              <Plus size={12} /> Add line
            </button>
          </div>

          {renderCostGroup({
            title: "Trims & Accessories",
            subtitle: "Laces, buttons, interlining, labels",
            items: trims,
            setter: setTrims,
            prefix: "trim",
            defaultLabel: "Trim / accessory",
            subtotal: totalTrimsCost,
          })}

          {renderCostGroup({
            title: "Stitching & Labor",
            subtitle: "Cutting, tailoring, embroidery, finishing",
            items: labour,
            setter: setLabour,
            prefix: "lab",
            defaultLabel: "Labor / process",
            subtotal: totalLabourCost,
          })}

          {renderCostGroup({
            title: "Packaging",
            subtitle: "Pouch, box, tags, inserts",
            items: packaging,
            setter: setPackaging,
            prefix: "pkg",
            defaultLabel: "Packaging item",
            subtotal: totalPackagingCost,
          })}

          {renderCostGroup({
            title: "Fulfillment, Ads & Return Buffer",
            subtitle: "CAC, courier fee, and COD RTO allowance",
            items: commercial,
            setter: setCommercial,
            prefix: "com",
            defaultLabel: "Commercial buffer",
            subtotal: totalCommercialCost,
          })}
        </section>

        {/* Right: Sticky Pricing & Unit Economics */}
        <aside className="mcAside">
          <section className="adminCard mcSummaryCard">
            <div className="mcSummaryTop">
              <span className="mcSummaryTitle">Pricing &amp; Unit Economics</span>
              <span
                className="mcTonePill"
                style={{
                  color: marginTone.color,
                  background: marginTone.bg,
                  borderColor: marginTone.border,
                }}
              >
                {marginTone.label}
              </span>
            </div>

            {/* Pricing Mode Segmented Control */}
            <div className="mcSegmented" role="tablist" aria-label="Pricing mode">
              {[
                { id: "target_margin", label: "Margin %" },
                { id: "target_profit", label: "Fixed Profit" },
                { id: "manual_price", label: "Custom Price" },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  role="tab"
                  aria-selected={pricingMode === m.id}
                  className={pricingMode === m.id ? "isActive" : ""}
                  onClick={() => setPricingMode(m.id)}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {/* Mode Control */}
            {pricingMode === "target_margin" && (
              <div className="mcControlBlock">
                <div className="mcControlHeader">
                  <span>Target net margin</span>
                  <b>{targetMargin}%</b>
                </div>
                <input
                  type="range"
                  min="10"
                  max="65"
                  step="1"
                  value={targetMargin}
                  onChange={(e) => setTargetMargin(Number(e.target.value))}
                  className="mcRange"
                />
                <div className="mcQuickPills">
                  {[25, 30, 35, 40, 45, 50].map((v) => (
                    <button
                      key={v}
                      type="button"
                      className={targetMargin === v ? "isActive" : ""}
                      onClick={() => setTargetMargin(v)}
                    >
                      {v}%
                    </button>
                  ))}
                </div>
              </div>
            )}

            {pricingMode === "target_profit" && (
              <div className="mcControlBlock">
                <label className="mcField">
                  <span>Target net profit per unit ({sym})</span>
                  <input
                    type="number"
                    min="0"
                    step="50"
                    className="shopifyInput"
                    value={targetProfit}
                    onChange={(e) => setTargetProfit(Math.max(0, Number(e.target.value) || 0))}
                  />
                </label>
              </div>
            )}

            {pricingMode === "manual_price" && (
              <div className="mcControlBlock">
                <label className="mcField">
                  <span>Selling price ({sym})</span>
                  <input
                    type="number"
                    min="0"
                    step="50"
                    className="shopifyInput"
                    value={manualPrice}
                    onChange={(e) => setManualPrice(Math.max(0, Number(e.target.value) || 0))}
                  />
                </label>
              </div>
            )}

            {/* Compact Options */}
            <div className="mcOptionsRow">
              <label className="mcCheckbox">
                <input
                  type="checkbox"
                  checked={charmPricing}
                  onChange={(e) => setCharmPricing(e.target.checked)}
                />
                <span>Round to .490 / .990</span>
              </label>

              <div className="mcDiscountSelect">
                <span>Compare-at</span>
                <select
                  value={discountPercent}
                  onChange={(e) => setDiscountPercent(Number(e.target.value))}
                >
                  <option value={0}>Off</option>
                  <option value={10}>10% off</option>
                  <option value={15}>15% off</option>
                  <option value={20}>20% off</option>
                  <option value={25}>25% off</option>
                  <option value={30}>30% off</option>
                </select>
              </div>
            </div>

            {/* Recommended Price Readout */}
            <div className="mcPriceBox">
              <div>
                <span className="mcPriceCaption">
                  {pricingMode === "manual_price" ? "Selling Price" : "Recommended Price"}
                </span>
                <strong className="mcPriceValue">{fmt(calculatedSellingPrice)}</strong>
              </div>
              {compareAtPrice > calculatedSellingPrice && (
                <div className="mcCompareReadout">
                  <span>Compare-at</span>
                  <del>{fmt(compareAtPrice)}</del>
                </div>
              )}
            </div>

            {/* Clean Financial Ledger */}
            <div className="mcLedger">
              <div className="mcLedgerRow">
                <span>Production COGS</span>
                <span>{fmt(totalManufacturingCost)}</span>
              </div>
              <div className="mcLedgerRow">
                <span>Fulfillment, Ads &amp; RTO</span>
                <span>{fmt(totalCommercialCost)}</span>
              </div>
              <div className="mcLedgerRow isStrong">
                <span>Total Landed Cost</span>
                <span>{fmt(totalLandedCost)}</span>
              </div>
              <div className="mcDivider" />
              <div className="mcLedgerRow isStrong">
                <span>Net Profit / Unit</span>
                <span style={{ color: netProfit >= 0 ? "var(--dash-ok, #5c6e54)" : "var(--dash-danger, #b91c1c)" }}>
                  {netProfit >= 0 ? `+${fmt(netProfit)}` : `-${fmt(Math.abs(netProfit))}`}
                </span>
              </div>
              <div className="mcLedgerRow">
                <span>Net Margin</span>
                <b>{netMarginPercent.toFixed(1)}%</b>
              </div>
              <div className="mcLedgerRow">
                <span>Gross Margin (ex-ads)</span>
                <span>{grossMarginExCommercial.toFixed(1)}%</span>
              </div>
              <div className="mcLedgerRow">
                <span>Landed Markup</span>
                <span>{markupMultiple > 0 ? `${markupMultiple.toFixed(2)}×` : "—"}</span>
              </div>
              <div className="mcLedgerRow">
                <span>Break-even ROAS</span>
                <span>{breakEvenRoas > 0 ? `${breakEvenRoas.toFixed(2)}×` : "—"}</span>
              </div>
            </div>

            {/* Actions */}
            {onApplyToProduct && (
              <div className="mcActions">
                <button
                  type="button"
                  className="shopifyBtnPrimary"
                  style={{ width: "100%", height: "38px", justifyContent: "center" }}
                  onClick={() => handleApply("auto")}
                >
                  {selectedProductId || initialProduct?.id ? "Save Cost & Price to Product" : "Apply Pricing to Product"}
                </button>
                {selectedProductId && !isOpenAsModal && (
                  <button
                    type="button"
                    className="shopifyBtnSecondary"
                    style={{ width: "100%", height: "34px", justifyContent: "center" }}
                    onClick={() => handleApply("new")}
                  >
                    <Plus size={14} /> Create as New Product
                  </button>
                )}
              </div>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
