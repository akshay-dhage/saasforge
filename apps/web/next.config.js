/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['@nexus/db'],
  images: {
    domains: ['avatars.githubusercontent.com', 'lh3.googleusercontent.com'],
  },
  experimental: {
    serverComponentsExternalPackages: ['@prisma/client'],
  },
};

module.exports = nextConfig;
