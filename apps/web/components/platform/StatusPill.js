export default function Pill({ status }) {
  const styles = {
    active: { bg: "var(--dash-ok-bg, #edf1ea)", color: "var(--dash-ok, #5c6e54)", border: "var(--dash-border-strong, #dee5db)" },
    paid: { bg: "var(--dash-ok-bg, #edf1ea)", color: "var(--dash-ok, #5c6e54)", border: "var(--dash-border-strong, #dee5db)" },
    trialing: { bg: "var(--dash-accent-soft, #fdf3ee)", color: "var(--dash-accent-ink, #9a3d15)", border: "#e9a47f" },
    under_review: { bg: "var(--dash-accent-soft, #fbf1eb)", color: "var(--dash-accent-ink, #9a3d15)", border: "var(--dash-border, #f7e3d7)" },
    pending: { bg: "var(--dash-surface-2, #faf8f4)", color: "var(--dash-muted, #5c4b43)", border: "var(--dash-border-strong, #dccab8)" },
    suspended: { bg: "var(--dash-danger-bg, #fff1f2)", color: "var(--dash-danger, #be123c)", border: "#fecdd3" },
    rejected: { bg: "var(--dash-danger-bg, #fff1f2)", color: "var(--dash-danger, #be123c)", border: "#fecdd3" },
    past_due: { bg: "var(--dash-danger-bg, #fff1f2)", color: "var(--dash-danger, #be123c)", border: "#fecdd3" },
    cancelled: { bg: "var(--dash-surface-2, #faf8f4)", color: "var(--dash-muted, #74635a)", border: "var(--dash-border-strong, #dccab8)" },
  };
  const s = styles[String(status || "").toLowerCase()] || styles.pending;
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        padding: "2px 9px",
        borderRadius: "999px",
        fontSize: "11.5px",
        fontWeight: 650,
        background: s.bg,
        color: s.color,
        border: `1px solid ${s.border}`,
        textTransform: "capitalize",
        whiteSpace: "nowrap",
      }}
    >
      {String(status || "unknown").replaceAll("_", " ")}
    </span>
  );
}
