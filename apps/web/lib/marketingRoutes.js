/** First path segment of MadeMinds' own marketing pages ("" is the home page). They never show a signed-in user. */
const MARKETING_ROUTES = new Set([
  "", "about", "developers", "docs", "features", "how-it-works", "integrations", "pricing", "privacy", "refund-policy", "start", "terms", "themes",
]);

export function isMarketingPath(pathname) {
  return MARKETING_ROUTES.has((pathname || "/").split("/")[1] || "");
}
