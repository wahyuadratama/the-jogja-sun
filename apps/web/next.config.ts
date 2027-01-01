import type { NextConfig } from "next";

const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
let apiRemotePattern: { protocol: "http" | "https"; hostname: string; port?: string } | undefined;
try {
  const url = new URL(apiUrl);
  apiRemotePattern = {
    protocol: url.protocol === "https:" ? "https" : "http",
    hostname: url.hostname,
    port: url.port || undefined,
  };
} catch {
  apiRemotePattern = undefined;
}

const nextConfig: NextConfig = {
  async redirects() {
    return [
      {
        source: "/login",
        destination: "/admin/login",
        permanent: false,
      },
    ];
  },
  images: {
    dangerouslyAllowSVG: true,
    contentDispositionType: "attachment",
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
    remotePatterns: apiRemotePattern ? [apiRemotePattern] : [],
  },
};

export default nextConfig;
