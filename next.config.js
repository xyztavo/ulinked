/** @type {import('next').NextConfig} */
const nextConfig = {
  // The game is a single generated page served from public/isaac (see
  // scripts/isaac/sync.mjs); /isaac is the address people are given.
  async rewrites() {
    return [{ source: '/isaac', destination: '/isaac/index.html' }];
  },
};

module.exports = nextConfig;
