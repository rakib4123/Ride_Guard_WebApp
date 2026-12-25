/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ['@rideguard/shared'],
  // Names each deploy's offline copy (public/sw.js), so an old one is replaced.
  env: { NEXT_PUBLIC_BUILD_ID: process.env.VERCEL_GIT_COMMIT_SHA ?? String(Date.now()) },
};
export default nextConfig;
