/** @type {import('next').NextConfig} */
const nextConfig = {
  // React-Leaflet v4 can throw "Map container is already initialized" when
  // StrictMode double-invokes effects in dev; disabling it keeps maps stable.
  reactStrictMode: false,
  transpilePackages: ['@rideguard/shared'],
  // Names each deploy's offline copy (public/sw.js), so an old one is replaced.
  env: { NEXT_PUBLIC_BUILD_ID: process.env.VERCEL_GIT_COMMIT_SHA ?? String(Date.now()) },
};
export default nextConfig;
