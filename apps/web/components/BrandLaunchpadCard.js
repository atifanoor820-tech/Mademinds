"use client";

import "../app/launchpad.css";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Award,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  ExternalLink,
  LayoutTemplate,
  MessageSquare,
  Package,
  Palette,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  Truck,
} from "lucide-react";
import { apiFetch } from "../lib/apiClient";

const STEP_META = {
  first_product: {
    tag: "Catalog",
    icon: Package,
    impact: "Unlocks live product pages, SKU variants, and inventory tracking across warehouses.",
    cta: "Add First Product",
  },
  design_store: {
    tag: "Storefront",
    icon: LayoutTemplate,
    impact: "This is what customers see first. You can change it at any time.",
    cta: "Design My Store",
  },
  brand_identity: {
    tag: "Branding",
    icon: Palette,
    impact: "Applies your brand colors, logo, and custom domain across storefront, tracking & emails.",
    cta: "Customize Branding",
  },
  connect_courier: {
    tag: "Logistics",
    icon: Truck,
    impact: "Enables 1-click AWB booking and automated tracking sweeps with PostEx, TCS, Leopards or Trax.",
    cta: "Connect Courier",
  },
  messaging_automation: {
    tag: "Automation",
    icon: MessageSquare,
    impact: "Sends automatic WhatsApp / SMS COD confirmations to cut RTO fake orders before dispatch.",
    cta: "Setup Automation",
  },
  loyalty_returns: {
    tag: "Retention",
    icon: Award,
    impact: "Turns returns into store credit and rewards repeat buyers with loyalty points.",
    cta: "Configure Retention",
  },
  first_order: {
    tag: "Go Live",
    icon: ShoppingBag,
    impact: "Verifies end-to-end stock reservation, COD Risk Shield, and finance ledger posting.",
    cta: "Open Orders Desk",
  },
};

export default function BrandLaunchpadCard({ setActive }) {
  const [data, setData] = useState(null);
  const [selectedId, setSelectedId] = useState("");
  const [collapsed, setCollapsed] = useState(true);
  const [dismissed, setDismissed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const openedOnce = useRef(false);
  const spotlightRef = useRef(null);

  const loadProgress = useCallback(async () => {
    try {
      const res = await apiFetch("/api/v1/workspaces/onboarding", { cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json();
      setData(json);
      if (json.isComplete) {
        setCollapsed(true);
      }
      const steps = Array.isArray(json.steps) ? json.steps : [];
      // Open by itself until the first order; after that the merchant knows the way.
      if (!openedOnce.current) {
        openedOnce.current = true;
        setCollapsed(Boolean(json.isComplete || steps.find((s) => s.id === "first_order")?.completed));
      }
      const firstIncomplete = steps.find((s) => !s.completed) || steps[0];
      setSelectedId((prev) => {
        if (prev && steps.some((s) => s.id === prev)) return prev;
        return firstIncomplete?.id || "";
      });
    } catch {
      // Non-blocking overview helper
    }
  }, []);

  useEffect(() => {
    loadProgress();
  }, [loadProgress]);

  async function handleRefresh() {
    if (refreshing) return;
    setRefreshing(true);
    await loadProgress();
    setRefreshing(false);
  }

  function handleSpotlightMove(e) {
    const el = spotlightRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty("--spot-x", `${e.clientX - rect.left}px`);
    el.style.setProperty("--spot-y", `${e.clientY - rect.top}px`);
  }

  const steps = useMemo(() => (Array.isArray(data?.steps) ? data.steps : []), [data?.steps]);
  const nextPendingId = useMemo(() => steps.find((s) => !s.completed)?.id || "", [steps]);
  const activeStep = useMemo(
    () => steps.find((s) => s.id === selectedId) || steps[0] || null,
    [steps, selectedId],
  );
  const activeIndex = useMemo(
    () => Math.max(0, steps.findIndex((s) => s.id === activeStep?.id)),
    [steps, activeStep?.id],
  );

  if (!data || dismissed) return null;

  // SVG Ring math (r = 19, circumference = 2 * pi * 19 ≈ 119.38)
  const radius = 19;
  const circumference = 2 * Math.PI * radius;
  const pct = Math.min(100, Math.max(0, Number(data.percentComplete || 0)));
  const dashOffset = circumference - (pct / 100) * circumference;

  const meta = STEP_META[activeStep?.id] || {
    tag: "Setup",
    icon: Sparkles,
    impact: "Complete this milestone to unlock full automated retail operations.",
    cta: `Open ${activeStep?.targetSection || "Workspace"}`,
  };
  const ActiveIcon = meta.icon;

  return (
    <section className="cosLaunchCard" aria-label="Brand Launchpad Onboarding">
      {/* Executive Header with Animated SVG Progress Ring */}
      <div className={`cosLaunchHead ${collapsed ? "isCollapsed" : ""}`}>
        <div className="cosLaunchHeadLeft">
          <div className="cosLaunchRingWrap" aria-label={`${pct}% complete`}>
            <svg width="46" height="46" className="cosLaunchRingSvg">
              <circle cx="23" cy="23" r={radius} className="cosLaunchRingTrack" />
              <circle
                cx="23"
                cy="23"
                r={radius}
                className="cosLaunchRingFill"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
              />
            </svg>
            <span className="cosLaunchRingPct">{pct}%</span>
          </div>

          <div>
            <div className="cosLaunchTitleRow">
              <h3 className="cosLaunchTitle">Brand Launchpad</h3>
              <span className="cosLaunchPill">
                <Sparkles size={11} />
                {data.completedCount}/{data.totalCount} Ready
              </span>
            </div>
            <div className="cosLaunchSub">
              {data.isComplete
                ? `All ${data.totalCount} operational milestones complete — your store is ready for scale.`
                : "Interactive setup guide to take your brand from zero to automated dispatch."}
            </div>
          </div>
        </div>

        <div className="cosLaunchHeadActions">
          <button
            type="button"
            className="cosLaunchGhostBtn"
            onClick={handleRefresh}
            title="Re-check workspace progress"
          >
            <RefreshCw size={12} style={{ animation: refreshing ? "spin 0.8s linear infinite" : "none" }} />
            <span>Sync</span>
          </button>
          <button
            type="button"
            className="cosLaunchGhostBtn"
            onClick={() => setCollapsed((v) => !v)}
          >
            {collapsed ? (
              <>
                Expand <ChevronDown size={13} />
              </>
            ) : (
              <>
                Collapse <ChevronUp size={13} />
              </>
            )}
          </button>
          {data.isComplete && (
            <button
              type="button"
              className="cosLaunchGhostBtn"
              onClick={() => setDismissed(true)}
            >
              Hide
            </button>
          )}
        </div>
      </div>

      {/* Interactive Split-Pane Stepper + React-Bits SpotlightCard */}
      {!collapsed && activeStep && (
        <div className="cosLaunchBody">
          {/* Left Column: Staggered AnimatedList Stepper */}
          <div className="cosLaunchList" role="tablist" aria-label="Onboarding steps">
            {steps.map((step, idx) => {
              const isSelected = step.id === activeStep.id;
              const isNext = step.id === nextPendingId;
              const sMeta = STEP_META[step.id] || { tag: "Step" };
              return (
                <button
                  key={step.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  className={`cosLaunchStepBtn ${isSelected ? "isSelected" : ""} ${step.completed ? "isDone" : ""}`}
                  style={{ animationDelay: `${idx * 45}ms` }}
                  onClick={() => setSelectedId(step.id)}
                >
                  <div className="cosLaunchStepLeft">
                    <span
                      className={`cosLaunchStepDot ${
                        step.completed ? "isDone" : isNext ? "isNext" : "isTodo"
                      }`}
                    >
                      {step.completed ? <Check size={12} strokeWidth={3} /> : idx + 1}
                    </span>
                    <div className="cosLaunchStepText">
                      <div className="cosLaunchStepTitle">{step.title}</div>
                      <div className="cosLaunchStepTag">{sMeta.tag}</div>
                    </div>
                  </div>
                  <ChevronRight
                    size={14}
                    color={isSelected ? "#008060" : "#94a3b8"}
                    style={{
                      flexShrink: 0,
                      transform: isSelected ? "translateX(2px)" : "none",
                      transition: "transform 0.15s ease",
                    }}
                  />
                </button>
              );
            })}
          </div>

          {/* Right Column: Mouse-Tracking SpotlightCard Focus Stage */}
          <div
            ref={spotlightRef}
            className="cosLaunchSpotlight"
            onMouseMove={handleSpotlightMove}
          >
            <div key={activeStep.id} className="cosLaunchStageInner">
              <div className="cosLaunchStageTop">
                <span className="cosLaunchStageEyebrow">
                  <ActiveIcon size={13} />
                  <span>
                    Step {String(activeIndex + 1).padStart(2, "0")} · {meta.tag}
                  </span>
                </span>
                <span className={`cosLaunchStatusTag ${activeStep.completed ? "isDone" : "isPending"}`}>
                  {activeStep.completed ? "Completed" : "Action Required"}
                </span>
              </div>

              <h4 className="cosLaunchStageTitle">{activeStep.title}</h4>
              <p className="cosLaunchStageDesc">{activeStep.description}</p>

              <div className="cosLaunchImpactBox">
                <Sparkles size={14} color="#008060" style={{ flexShrink: 0 }} />
                <span>{meta.impact}</span>
              </div>

              <div className="cosLaunchStageActions">
                <button
                  type="button"
                  className="cosLaunchShinyBtn"
                  onClick={() => setActive && setActive(activeStep.targetSection)}
                >
                  <span>{activeStep.completed ? `Review ${activeStep.targetSection}` : meta.cta}</span>
                  <ArrowRight size={14} />
                </button>

                {activeStep.externalPath && (
                  <a
                    href={activeStep.externalPath}
                    target="_blank"
                    rel="noreferrer"
                    className="cosLaunchGhostBtn"
                    style={{ textDecoration: "none", height: "38px", padding: "0 13px" }}
                  >
                    <ExternalLink size={13} />
                    <span>Open Storefront</span>
                  </a>
                )}

                {steps.length > 1 && (
                  <button
                    type="button"
                    className="cosLaunchGhostBtn"
                    style={{ height: "38px", padding: "0 13px" }}
                    onClick={() => {
                      const nextIdx = (activeIndex + 1) % steps.length;
                      setSelectedId(steps[nextIdx].id);
                    }}
                  >
                    Next Step →
                  </button>
                )}
              </div>
            </div>

            <div className="cosLaunchStageFooter">
              <div className="cosLaunchFooterMeta">
                <span>Launch Readiness</span>
                <span>
                  {data.completedCount} of {data.totalCount} milestones verified
                </span>
              </div>
              <div className="cosLaunchBarTrack">
                <div className="cosLaunchBarFill" style={{ width: `${pct}%` }} />
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
