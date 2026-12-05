export interface CampaignAdMeta {
  utmCampaign?: string;
  adSetName?: string;
  impressions?: number;
  linkClicks?: number;
  landingPageViews?: number;
  metaPurchases?: number;
  notesText?: string;
}

const META_JSON_PREFIX = "__COS_META_V1__:";

export function encodeCampaignAdMeta(meta: CampaignAdMeta): string {
  const clean: CampaignAdMeta = {
    ...(meta.utmCampaign ? { utmCampaign: String(meta.utmCampaign).trim().slice(0, 120) } : {}),
    ...(meta.adSetName ? { adSetName: String(meta.adSetName).trim().slice(0, 120) } : {}),
    ...(Number(meta.impressions || 0) > 0 ? { impressions: Math.round(Number(meta.impressions)) } : {}),
    ...(Number(meta.linkClicks || 0) > 0 ? { linkClicks: Math.round(Number(meta.linkClicks)) } : {}),
    ...(Number(meta.landingPageViews || 0) > 0 ? { landingPageViews: Math.round(Number(meta.landingPageViews)) } : {}),
    ...(Number(meta.metaPurchases || 0) > 0 ? { metaPurchases: Math.round(Number(meta.metaPurchases)) } : {}),
    ...(meta.notesText ? { notesText: String(meta.notesText).trim().slice(0, 400) } : {}),
  };
  return `${META_JSON_PREFIX}${JSON.stringify(clean)}`;
}

export function decodeCampaignAdMeta(rawNote?: string | null): CampaignAdMeta {
  const raw = String(rawNote || "").trim();
  if (!raw) return {};
  if (raw.startsWith(META_JSON_PREFIX)) {
    try {
      const parsed = JSON.parse(raw.slice(META_JSON_PREFIX.length));
      if (parsed && typeof parsed === "object") {
        return parsed as CampaignAdMeta;
      }
    } catch {
      return { notesText: raw };
    }
  }
  return { notesText: raw };
}

export interface CampaignDecisionVerdict {
  code: "scale" | "profitable" | "fix_rto" | "fix_creative" | "fix_lp" | "pause_bleed" | "learning";
  label: string;
  tone: "green" | "blue" | "amber" | "red" | "slate";
  advice: string;
}

export function evaluateMetaCampaignVerdict(params: {
  spend: number;
  impressions: number;
  ctrPct: number;
  lpLoadRatePct: number | null;
  placedRoas: number;
  deliveredRoas: number;
  breakEvenRoas: number;
  rtoRatePct: number;
  ordersCount: number;
}): CampaignDecisionVerdict {
  const {
    spend,
    impressions,
    ctrPct,
    lpLoadRatePct,
    placedRoas,
    deliveredRoas,
    breakEvenRoas,
    rtoRatePct,
    ordersCount,
  } = params;

  if (spend <= 0) {
    return {
      code: "learning",
      label: "Organic / No Spend",
      tone: "slate",
      advice: "Log ad spend for this campaign to unlock ROAS, CPA, and profit diagnostics.",
    };
  }

  // 1. Placed ROAS is strong, but RTO/cancellations killed Delivered ROAS
  if (placedRoas >= breakEvenRoas * 1.15 && rtoRatePct >= 30 && deliveredRoas < breakEvenRoas) {
    return {
      code: "fix_rto",
      label: "Fix COD / RTO Leak",
      tone: "amber",
      advice: `Ads generate strong demand (${placedRoas}x placed ROAS), but ${rtoRatePct}% RTO/cancellation is eroding profit. Tighten COD verification or courier city routing.`,
    };
  }

  // 2. Weak Creative Hook / CTR
  if (impressions >= 1000 && ctrPct > 0 && ctrPct < 0.9 && deliveredRoas < breakEvenRoas) {
    return {
      code: "fix_creative",
      label: "Refresh Creative (Low CTR)",
      tone: "amber",
      advice: `Link CTR is ${ctrPct}% (< 1.0%). Test stronger 3-second video hooks, clearer price/offer overlays, or UGC angles.`,
    };
  }

  // 3. Slow Landing Page Drop-off
  if (lpLoadRatePct !== null && lpLoadRatePct < 68 && impressions >= 800) {
    return {
      code: "fix_lp",
      label: "Slow Landing Page Drop-off",
      tone: "amber",
      advice: `Only ${lpLoadRatePct}% of ad clicks loaded the page (target >= 80%). Compress hero images or use Express COD Buy Modal.`,
    };
  }

  // 4. Ready to Scale Winner
  if (deliveredRoas >= breakEvenRoas * 1.3 && ordersCount >= 2 && rtoRatePct < 30) {
    return {
      code: "scale",
      label: "Scale Winner (+20% Budget)",
      tone: "green",
      advice: `Delivered ROAS (${deliveredRoas}x) comfortably beats break-even (${breakEvenRoas}x). Safe to scale budget 15–20% or duplicate winning creative.`,
    };
  }

  // 5. Profitable / Healthy
  if (deliveredRoas >= breakEvenRoas) {
    return {
      code: "profitable",
      label: "Profitable — Maintain",
      tone: "blue",
      advice: `Above break-even (${deliveredRoas}x vs ${breakEvenRoas}x target). Monitor frequency and CPA stability.`,
    };
  }

  // 6. Insufficient spend / early learning
  if (ordersCount <= 1 && impressions > 0 && impressions < 1200) {
    return {
      code: "learning",
      label: "In Learning Phase",
      tone: "slate",
      advice: "Too early to judge — allow 1,500+ impressions or 2x target CPA before cutting.",
    };
  }

  // 7. Losing money below break-even
  return {
    code: "pause_bleed",
    label: "Below Break-Even — Cut / Rework",
    tone: "red",
    advice: `Delivered ROAS (${deliveredRoas}x) is below your break-even (${breakEvenRoas}x). Pause underperforming ad sets or improve AOV with bundles.`,
  };
}

export function round2(n: number): number {
  return Math.round((Number(n) || 0) * 100) / 100;
}

export function round1(n: number): number {
  return Math.round((Number(n) || 0) * 10) / 10;
}
