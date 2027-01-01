/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  compress: true,
  poweredByHeader: false,
  reactStrictMode: true,
  // Crawlers and link previews get titles, descriptions and robots tags in the first HTML. Shoppers do not wait for them.
  htmlLimitedBots: /bot|crawl|spider|slurp|google|bing|yandex|baidu|duckduck|facebookexternalhit|facebookcatalog|meta-external|whatsapp|telegram|skype|pinterest|embedly|preview|lighthouse|sogou|yeti|tumblr|vkshare|ia_archiver/i,
  productionBrowserSourceMaps: false,
  httpAgentOptions: {
    keepAlive: false,
  },
  experimental: {
    optimizePackageImports: ["lucide-react", "color-namer", "react-colorful"],
    proxyTimeout: 120000,
  },
  images: {
    unoptimized: true,
  },
  // The browser script's address before December 2026. Connected websites still load it from there.
  async rewrites() {
    return [{ source: "/sdk/commerceos.js", destination: "/sdk/mademinds.js" }];
  },
  async headers() {
    const securityHeaders = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
    ];
    if (process.env.NODE_ENV === "production" && process.env.DISABLE_HSTS !== "true") {
      securityHeaders.push({
        key: "Strict-Transport-Security",
        value: "max-age=31536000; includeSubDomains",
      });
    }
    const staticHeaders = [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }];
    return [
      {
        source: "/sdk/:path*",
        headers: [
          ...securityHeaders,
          { key: "Access-Control-Allow-Origin", value: "*" },
          { key: "Cache-Control", value: "public, max-age=300" },
        ],
      },
      {
        source: "/:path*",
        headers: securityHeaders,
      },
      // Pictures, videos and theme files in /public: browsers keep them a day, then show the old copy while they check
      // for a new one.
      {
        source: "/:dir(home|flags|themes|partners|store-assets|projects)/:file+",
        headers: staticHeaders,
      },
      { source: "/theme-runtime/:theme/assets/:file+", headers: staticHeaders },
      { source: "/:file(mark|logo|logo-light|brand-mark).:ext(png|webp|svg)", headers: staticHeaders },
      // Font files have a version in their name.
      { source: "/fonts/:file+", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
      // Store themes and uploaded storefront code are embedded by the storefront home page (same origin only); a later match wins.
      {
        source: "/:dir(theme-runtime|store-code)/:path*",
        headers: [{ key: "X-Frame-Options", value: "SAMEORIGIN" }],
      },
      // Live preview inside the store editor (Online store → Design).
      {
        source: "/store/:slug/preview",
        headers: [{ key: "X-Frame-Options", value: "SAMEORIGIN" }],
      },
    ];
  },
  async redirects() {
    return [
      { source: "/stores", destination: "/themes", permanent: true },
      // Old addresses that search engines still list.
      { source: "/refund-cancellation", destination: "/refund-policy", statusCode: 301 },
      { source: "/demo", destination: "/themes", statusCode: 301 },
      {
        source: "/admin",
        destination: "/workspace",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
