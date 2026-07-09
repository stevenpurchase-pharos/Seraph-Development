/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ["@pharos/shared"],
  experimental: {
    serverActions: {
      bodySizeLimit: "10mb",
    },
  },
};

module.exports = nextConfig;
