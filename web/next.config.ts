import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Don't ship source maps to browsers: only minified output reaches the client, never readable source.
  productionBrowserSourceMaps: false,
  poweredByHeader: false,
  // YouTube thumbnails on /about and /events (components/marketing/youtube-card.tsx).
  images: { remotePatterns: [{ protocol: "https", hostname: "i.ytimg.com", pathname: "/vi/**" }] },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
