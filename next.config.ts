import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ["mongoose", "sharp"],
  experimental: {
    proxyClientMaxBodySize: "210mb",
  },
  images: {
    // Media lives in Cloudinary, which resizes and converts images at its CDN.
    loader: "custom",
    loaderFile: "./src/lib/image-loader.ts",
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
    ];
  },
  async redirects() {
    return [
      { source: '/login', destination: '/admin/login', permanent: false },
      { source: '/admin/signin', destination: '/admin/login', permanent: false },
    ];
  },
};

export default nextConfig;
