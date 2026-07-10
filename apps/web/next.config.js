/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ["@pharos-hr/shared"],
  experimental: {
    serverActions: {
      bodySizeLimit: "5mb",
    },
  },
};

module.exports = nextConfig;
