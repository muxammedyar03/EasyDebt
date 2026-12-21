/** @type {import('next').NextConfig} */
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig = {
  output: "standalone", // Required for Docker and Tauri standalone deployment
  compiler: {
    removeConsole: process.env.NODE_ENV === "production",
  },
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**",
      },
    ],
  },
  experimental: {
    agentUpgrade: "security",
    optimizePackageImports: ["lucide-react", "@radix-ui/react-icons"],
  },
  async redirects() {
    return [
      // Old addresses keep working (bookmarks, QR codes, desktop app, push links).
      {
        source: "/dashboard/default/debitor/:id",
        destination: "/dashboard/debtors/:id",
        permanent: true,
      },
      {
        source: "/dashboard/default",
        destination: "/dashboard",
        permanent: true,
      },
      // Ratings are now a view of the debtors page.
      {
        source: "/dashboard/customers",
        destination: "/dashboard/debtors?view=ratings",
        permanent: true,
      },
      // Push settings now live in the profile, under the notifications tab.
      {
        source: "/dashboard/push-notifications",
        destination: "/dashboard/profile/me?tab=notifications",
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "Access-Control-Allow-Origin",
            value: "*",
          },
          {
            key: "Access-Control-Allow-Methods",
            value: "GET, POST, PUT, DELETE, OPTIONS",
          },
          {
            key: "Access-Control-Allow-Headers",
            value: "Content-Type, Authorization",
          },
          {
            key: "X-DNS-Prefetch-Control",
            value: "on",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "Referrer-Policy",
            value: "origin-when-cross-origin",
          },
        ],
      },
    ];
  },
}

export default withNextIntl(nextConfig);
