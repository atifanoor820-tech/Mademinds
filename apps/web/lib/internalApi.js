/**
 * Base URL of the internal API service (server-side only).
 *
 * - On Vercel, the `api` service binding injects API_INTERNAL_URL into this (web) service at runtime.
 *   Bindings resolve inside functions only, so read this inside a route handler — never in middleware
 *   or at build time.
 * - In docker-compose it is set to http://api:4000; locally it falls back to the API dev port.
 */
export function internalApiUrl() {
  return (process.env.API_INTERNAL_URL || "http://127.0.0.1:4000").replace(/\/+$/, "");
}
