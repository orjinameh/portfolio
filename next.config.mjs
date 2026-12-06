/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // three ships ESM; transpiling keeps older bundler setups happy.
  transpilePackages: ["three"],
  // Linting is not part of the build contract (no ESLint dependency is installed).
  eslint: { ignoreDuringBuilds: true },
};

export default nextConfig;
