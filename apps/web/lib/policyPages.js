/** The store pages that hold its rules, in the order shoppers see them. The API uses the same handles in the sitemap and at checkout. */
export const POLICY_HANDLES = ["refund-policy", "shipping-policy", "privacy-policy", "terms-of-service"];

/** Published rule pages of a store, for the small links at checkout. */
export const policyPages = (pages) => POLICY_HANDLES.map((h) => (pages || []).find((p) => p.handle === h)).filter(Boolean);
