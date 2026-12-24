"use client";

import { useEffect } from "react";

export default function GlobalError({ error, reset }) {
  useEffect(() => {
    console.error("Global error caught:", error);
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          fontFamily: '"Segoe UI Variable Text", "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
          margin: 0,
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          padding: "32px 20px",
          textAlign: "center",
          background: "#fafafc",
          color: "#141413",
        }}
      >
        <div
          style={{
            maxWidth: 440,
            width: "100%",
            background: "#ffffff",
            border: "1px solid #e9e2d8",
            borderRadius: 14,
            padding: "34px 28px",
            boxShadow: "0 12px 32px rgba(20, 20, 19, 0.06)",
          }}
        >
          <h1 style={{ fontSize: "24px", fontWeight: 700, letterSpacing: "-0.02em", margin: "0 0 10px" }}>
            Something went wrong
          </h1>
          <p style={{ color: "#65635d", fontSize: "14px", lineHeight: 1.55, margin: "0 0 22px" }}>
            {error?.message || "An unexpected system error occurred."}
          </p>
          <button
            type="button"
            onClick={() => reset()}
            style={{
              background: "#c4511f",
              color: "#ffffff",
              border: "none",
              padding: "11px 22px",
              borderRadius: "8px",
              fontSize: "14px",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
