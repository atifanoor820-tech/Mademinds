/** The server's own words for what went wrong. Errors arrive as { error: "text" }; a few older ones as { error: { message } }. */
export const errorText = (json, fallback = "") =>
  (typeof json?.error === "string" ? json.error : json?.error?.message) || (typeof json?.message === "string" ? json.message : "") || fallback;
