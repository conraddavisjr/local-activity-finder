import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // node-ical (and its rrule/luxon deps) is a Node library that breaks when
  // bundled by Turbopack; keep it external so it's required at runtime.
  serverExternalPackages: ["node-ical"],
};

export default nextConfig;
