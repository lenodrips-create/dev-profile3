import type { NextConfig } from "next";

// Built as plain static files so the site can be served by GitHub Pages.
// A project site lives under /<repo>, so the Pages workflow passes that path
// in NEXT_PUBLIC_BASE_PATH (empty for local dev or a custom domain).
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  basePath,
  images: { unoptimized: true },
};

export default nextConfig;
