/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ["@pharos-hr/shared"],
  experimental: {
    serverActions: {
      bodySizeLimit: "8mb",
    },
  },
};

module.exports = nextConfig;
