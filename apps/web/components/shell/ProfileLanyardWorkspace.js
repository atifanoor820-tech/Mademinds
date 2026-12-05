"use client";

import { useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import Lanyard from "../reactbits/Lanyard";
import {
  Building2,
  Check,
  Copy,
  Download,
  ExternalLink,
  Mail,
  QrCode,
  Share2,
  Store,
  UserCheck,
} from "lucide-react";

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function loadImg(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function renderFrontBadgeTexture({ name, role, email, storeName, workspaceName, currency, memberId }) {
  const W = 1024;
  const H = 1440;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");

  // Base Warm Porcelain
  ctx.fillStyle = "#fffdf9";
  ctx.fillRect(0, 0, W, H);

  // Subtle top warm gradient
  const grad = ctx.createLinearGradient(0, 0, 0, 420);
  grad.addColorStop(0, "#fdf3ee");
  grad.addColorStop(1, "#fffdf9");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, 420);

  // Header Brand + Verified pill
  const markImg = await loadImg("/mark.png");
  if (markImg) {
    ctx.save();
    drawRoundedRect(ctx, 72, 110, 74, 74, 18);
    ctx.clip();
    ctx.drawImage(markImg, 72, 110, 74, 74);
    ctx.restore();
  }

  ctx.fillStyle = "#1f1714";
  ctx.font = "700 44px Inter, system-ui, sans-serif";
  ctx.fillText("MadeMinds", 164, 162);

  // Verified badge
  drawRoundedRect(ctx, W - 290, 118, 218, 56, 28);
  ctx.fillStyle = "#ecfdf5";
  ctx.fill();
  ctx.strokeStyle = "#a7f3d0";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = "#047857";
  ctx.font = "700 26px Inter, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("✓ VERIFIED", W - 181, 156);

  // Avatar Circle
  const initials =
    String(name || "MM")
      .trim()
      .split(/\s+/)
      .map((p) => p[0] || "")
      .join("")
      .slice(0, 2)
      .toUpperCase() || "MM";

  const avGrad = ctx.createLinearGradient(0, 270, 0, 490);
  avGrad.addColorStop(0, "#d96b3d");
  avGrad.addColorStop(1, "#a9461f");
  drawRoundedRect(ctx, (W - 210) / 2, 270, 210, 210, 54);
  ctx.fillStyle = avGrad;
  ctx.fill();

  ctx.fillStyle = "#fffdf9";
  ctx.font = "800 84px Inter, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(initials, W / 2, 405);

  // Name, Role, Email
  ctx.fillStyle = "#1f1714";
  ctx.font = "800 58px Inter, system-ui, sans-serif";
  ctx.fillText(String(name || "Workspace Owner").slice(0, 24), W / 2, 575);

  ctx.fillStyle = "#c8582a";
  ctx.font = "700 30px Inter, system-ui, sans-serif";
  ctx.fillText(String(role || "STORE OWNER").toUpperCase(), W / 2, 632);

  if (email) {
    ctx.fillStyle = "#74635a";
    ctx.font = "500 28px Inter, system-ui, sans-serif";
    ctx.fillText(String(email).slice(0, 34), W / 2, 686);
  }

  // Metadata 2x2 Grid
  const boxes = [
    { label: "STORE", value: storeName },
    { label: "WORKSPACE", value: workspaceName },
    { label: "CURRENCY", value: currency },
    { label: "BADGE ID", value: memberId },
  ];
  const bw = 420;
  const bh = 164;
  const gx = 72;
  const gy = 770;
  const gap = 40;

  boxes.forEach((b, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const bx = gx + col * (bw + gap);
    const by = gy + row * (bh + 32);

    drawRoundedRect(ctx, bx, by, bw, bh, 26);
    ctx.fillStyle = "#faf5ec";
    ctx.fill();
    ctx.strokeStyle = "#eadfd3";
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.fillStyle = "#74635a";
    ctx.font = "700 24px Inter, system-ui, sans-serif";
    ctx.fillText(b.label, bx + 28, by + 56);

    ctx.fillStyle = "#1f1714";
    ctx.font = "700 34px Inter, system-ui, sans-serif";
    ctx.fillText(String(b.value || "—").slice(0, 18), bx + 28, by + 118);
  });

  // Bottom footer bar
  ctx.strokeStyle = "#dccab8";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(72, 1230);
  ctx.lineTo(W - 72, 1230);
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.fillStyle = "#74635a";
  ctx.font = "600 26px Inter, system-ui, sans-serif";
  ctx.fillText("Drag to swing · Click to flip for QR", 72, 1300);

  ctx.textAlign = "right";
  ctx.fillStyle = "#c8582a";
  ctx.font = "700 26px Inter, system-ui, sans-serif";
  ctx.fillText("MADEMINDS ID", W - 72, 1300);

  return canvas.toDataURL("image/png");
}

async function renderBackBadgeTexture({ name, storeName, workspaceName, memberId, shareUrl }) {
  const W = 1024;
  const H = 1440;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#faf5ec";
  ctx.fillRect(0, 0, W, H);

  // Header
  const markImg = await loadImg("/mark.png");
  if (markImg) {
    ctx.save();
    drawRoundedRect(ctx, 72, 110, 68, 68, 16);
    ctx.clip();
    ctx.drawImage(markImg, 72, 110, 68, 68);
    ctx.restore();
  }

  ctx.textAlign = "left";
  ctx.fillStyle = "#1f1714";
  ctx.font = "700 38px Inter, system-ui, sans-serif";
  ctx.fillText("Store Verification", 156, 158);

  drawRoundedRect(ctx, W - 300, 116, 228, 54, 27);
  ctx.fillStyle = "#fdf3ee";
  ctx.fill();
  ctx.strokeStyle = "#e9a47f";
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.fillStyle = "#a9461f";
  ctx.font = "700 26px monospace";
  ctx.fillText(memberId, W - 186, 152);

  // QR Container
  drawRoundedRect(ctx, 182, 270, 660, 660, 44);
  ctx.fillStyle = "#fffdf9";
  ctx.fill();
  ctx.strokeStyle = "#dccab8";
  ctx.lineWidth = 4;
  ctx.stroke();

  const qrUrl = await QRCode.toDataURL(shareUrl || "https://mademinds.app", {
    width: 580,
    margin: 1,
    color: { dark: "#1f1714", light: "#fffdf9" },
  });
  const qrImg = await loadImg(qrUrl);
  if (qrImg) {
    ctx.drawImage(qrImg, 222, 310, 580, 580);
  }

  // Store info
  ctx.textAlign = "center";
  ctx.fillStyle = "#1f1714";
  ctx.font = "800 50px Inter, system-ui, sans-serif";
  ctx.fillText(String(storeName || "Verified Store").slice(0, 24), W / 2, 1055);

  ctx.fillStyle = "#74635a";
  ctx.font = "600 32px Inter, system-ui, sans-serif";
  ctx.fillText(`Operated by ${name} · ${workspaceName}`.slice(0, 40), W / 2, 1118);

  ctx.strokeStyle = "#dccab8";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(72, 1230);
  ctx.lineTo(W - 72, 1230);
  ctx.stroke();

  ctx.fillStyle = "#c8582a";
  ctx.font = "700 28px Inter, system-ui, sans-serif";
  ctx.fillText("Scan QR code to verify store & owner", W / 2, 1300);

  return canvas.toDataURL("image/png");
}

export function LanyardBadgeCard({
  name = "Workspace Owner",
  role = "Store Owner",
  email = "",
  storeName = "Primary Store",
  workspaceName = "MadeMinds",
  currency = "PKR",
  memberId = "MM-OWNER-01",
  shareUrl = "",
}) {
  const [textures, setTextures] = useState({ front: "", back: "" });

  useEffect(() => {
    let active = true;
    Promise.all([
      renderFrontBadgeTexture({ name, role, email, storeName, workspaceName, currency, memberId }),
      renderBackBadgeTexture({ name, storeName, workspaceName, memberId, shareUrl }),
    ]).then(([front, back]) => {
      if (active) setTextures({ front, back });
    });
    return () => {
      active = false;
    };
  }, [name, role, email, storeName, workspaceName, currency, memberId, shareUrl]);

  return (
    <div style={{ width: "100%", height: "540px", position: "relative" }}>
      {textures.front && textures.back ? (
        <Lanyard
          frontImage={textures.front}
          backImage={textures.back}
          cardColor="#fffdf9"
          strapColor="#c8582a"
          finish="glossy"
          metal="silver"
          orientation="portrait"
          size={0.68}
          strapLength={0.48}
          strapWidth={0.62}
          interactive
          intro
        />
      ) : (
        <div className="mmLanyardQrPlaceholder" style={{ height: "100%", display: "grid", placeItems: "center" }}>
          Initializing 3D Lanyard Badge...
        </div>
      )}
    </div>
  );
}

export default function ProfileLanyardWorkspace({
  currentAdminUser,
  activeWorkspace,
  activeStore,
  onOpenSettings,
}) {
  const [copied, setCopied] = useState(false);
  const [qrDownloadUrl, setQrDownloadUrl] = useState("");

  const userName = currentAdminUser?.name || "Workspace Owner";
  const userEmail = currentAdminUser?.email || "";
  const roleName = currentAdminUser?.role || currentAdminUser?.roleSlug || "Store Owner";
  const storeName = activeStore?.name || activeWorkspace?.name || "Primary Store";
  const workspaceName = activeWorkspace?.name || "MadeMinds";
  const currency = activeWorkspace?.defaultCurrency || activeStore?.currency || "PKR";
  const memberId = useMemo(() => {
    const raw = String(currentAdminUser?.id || activeWorkspace?.id || "MM01").replace(/[^a-zA-Z0-9]/g, "");
    return `MM-${raw.slice(0, 6).toUpperCase()}`;
  }, [currentAdminUser?.id, activeWorkspace?.id]);

  const shareUrl = useMemo(() => {
    if (typeof window === "undefined") return "";
    const params = new URLSearchParams({
      name: userName,
      role: String(roleName),
      store: storeName,
      workspace: workspaceName,
      currency,
      id: memberId,
    });
    if (userEmail) params.set("email", userEmail);
    return `${window.location.origin}/card?${params.toString()}`;
  }, [userName, roleName, storeName, workspaceName, currency, memberId, userEmail]);

  useEffect(() => {
    if (!shareUrl) return;
    QRCode.toDataURL(shareUrl, {
      width: 512,
      margin: 2,
      color: { dark: "#1f1714", light: "#fffdf9" },
    })
      .then(setQrDownloadUrl)
      .catch(() => {});
  }, [shareUrl]);

  const handleCopy = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  const handleShare = async () => {
    if (!shareUrl) return;
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: `${storeName} — Verified MadeMinds Store Card`,
          text: `Verify ${userName} (${roleName}) & ${storeName} on MadeMinds.`,
          url: shareUrl,
        });
        return;
      } catch {}
    }
    handleCopy();
  };

  return (
    <div className="mmProfileWrap">
      <header className="mmProfileHeader">
        <div>
          <h1>Owner Profile &amp; 3D Lanyard Badge</h1>
          <p>
            Official ReactBits 3D physics lanyard — drag to swing, click to flip to the QR verification code on the back.
          </p>
        </div>
        <div className="mmProfileHeaderActions">
          <button type="button" className="shopifyBtnPrimary" onClick={handleShare}>
            <Share2 size={14} />
            <span>Share Store Card</span>
          </button>
        </div>
      </header>

      <div className="mmProfileGrid">
        {/* Left: Official ReactBits Three.js 3D Lanyard */}
        <section className="shopifyCard mmLanyardPanel" style={{ padding: "12px 16px 18px" }}>
          <LanyardBadgeCard
            name={userName}
            role={String(roleName)}
            email={userEmail}
            storeName={storeName}
            workspaceName={workspaceName}
            currency={currency}
            memberId={memberId}
            shareUrl={shareUrl}
          />
          <p className="mmLanyardTip">
            Drag and fling the 3D lanyard with your mouse, or click/tap the badge to flip between Owner Details and the QR code.
          </p>
        </section>

        {/* Right: User Details & Share Controls */}
        <section className="mmProfileSide">
          <div className="shopifyCard mmProfileDetailsCard">
            <div className="mmProfileSectionHead">
              <UserCheck size={16} />
              <h3>Account &amp; Store Details</h3>
            </div>
            <div className="mmProfileInfoList">
              <div className="mmProfileInfoRow">
                <span>Full Name</span>
                <b>{userName}</b>
              </div>
              <div className="mmProfileInfoRow">
                <span><Mail size={13} /> Email</span>
                <b>{userEmail || "—"}</b>
              </div>
              <div className="mmProfileInfoRow">
                <span>Role</span>
                <b style={{ textTransform: "capitalize" }}>{String(roleName)}</b>
              </div>
              <div className="mmProfileInfoRow">
                <span><Building2 size={13} /> Workspace</span>
                <b>{workspaceName}</b>
              </div>
              <div className="mmProfileInfoRow">
                <span><Store size={13} /> Active Store</span>
                <b>{storeName} ({currency})</b>
              </div>
              <div className="mmProfileInfoRow">
                <span>Badge ID</span>
                <code>{memberId}</code>
              </div>
            </div>
          </div>

          <div className="shopifyCard mmProfileShareCard">
            <div className="mmProfileSectionHead">
              <QrCode size={16} />
              <h3>Shareable Verification Link &amp; QR</h3>
            </div>
            <p className="mmProfileShareDesc">
              Anyone who scans the QR code on the back of your 3D lanyard or opens this link can verify your store and owner badge.
            </p>
            <div className="mmProfileShareUrlBox">
              <input type="text" readOnly value={shareUrl} className="shopifyInput" aria-label="Shareable store card URL" />
              <button type="button" className="shopifyBtnSecondary" onClick={handleCopy}>
                {copied ? <Check size={14} /> : <Copy size={14} />}
                <span>{copied ? "Copied" : "Copy"}</span>
              </button>
            </div>
            <div className="mmProfileShareBtns">
              <a href={shareUrl || "#"} target="_blank" rel="noreferrer" className="shopifyBtnSecondary">
                <ExternalLink size={14} />
                <span>Preview Public Card</span>
              </a>
              {qrDownloadUrl && (
                <a href={qrDownloadUrl} download={`${memberId}-store-qr.png`} className="shopifyBtnSecondary">
                  <Download size={14} />
                  <span>Download QR PNG</span>
                </a>
              )}
              {onOpenSettings && (
                <button type="button" className="shopifyBtnSecondary" onClick={onOpenSettings}>
                  <span>Workspace Settings</span>
                </button>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
