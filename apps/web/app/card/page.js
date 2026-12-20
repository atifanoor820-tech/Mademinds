"use client";

import "../dashboard-css";
import { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, Check, Copy, Share2 } from "lucide-react";
import { LanyardBadgeCard } from "../../components/shell/ProfileLanyardWorkspace";

function PublicCardInner() {
  const params = useSearchParams();
  const [copied, setCopied] = useState(false);

  const name = params.get("name") || "Workspace Owner";
  const role = params.get("role") || "Store Owner";
  const storeName = params.get("store") || "Verified Store";
  const workspaceName = params.get("workspace") || "MadeMinds";
  const currency = params.get("currency") || "PKR";
  const email = params.get("email") || "";
  const memberId = params.get("id") || "MM-OWNER";

  const currentUrl = useMemo(() => {
    if (typeof window === "undefined") return "";
    return window.location.href;
  }, []);

  const handleCopy = async () => {
    if (!currentUrl) return;
    try {
      await navigator.clipboard.writeText(currentUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  const handleShare = async () => {
    if (!currentUrl) return;
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: `${storeName} — Verified MadeMinds Store`,
          text: `Verified store owner badge for ${name} (${storeName}).`,
          url: currentUrl,
        });
        return;
      } catch {}
    }
    handleCopy();
  };

  return (
    <main className="mmPublicCardPage">
      <div className="mmPublicCardTop">
        <Link href="/" className="mmPublicCardBack">
          <ArrowLeft size={15} />
          <span>MadeMinds</span>
        </Link>
        <div style={{ display: "flex", gap: 8 }}>
          <button
            type="button"
            className="shopifyBtnSecondary"
            style={{ display: "inline-flex", alignItems: "center", gap: 6, height: 34, padding: "0 12px" }}
            onClick={handleCopy}
          >
            {copied ? <Check size={14} /> : <Copy size={14} />}
            <span>{copied ? "Copied" : "Copy"}</span>
          </button>
          <button
            type="button"
            className="shopifyBtnPrimary"
            style={{ display: "inline-flex", alignItems: "center", gap: 6, height: 34, padding: "0 12px" }}
            onClick={handleShare}
          >
            <Share2 size={14} />
            <span>Share</span>
          </button>
        </div>
      </div>

      <div style={{ width: "100%", maxWidth: 460 }}>
        <LanyardBadgeCard
          name={name}
          role={role}
          email={email}
          storeName={storeName}
          workspaceName={workspaceName}
          currency={currency}
          memberId={memberId}
          shareUrl={currentUrl}
        />
      </div>

      <p className="mmLanyardTip">
        Verified MadeMinds Merchant Card for <strong>{storeName}</strong>. Tap the badge to flip between owner details and the scannable QR code.
      </p>
    </main>
  );
}

export default function PublicCardPage() {
  return (
    <Suspense fallback={<main className="mmPublicCardPage">Loading verified store card...</main>}>
      <PublicCardInner />
    </Suspense>
  );
}
