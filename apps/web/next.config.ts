import type { NextConfig } from 'next';
const config: NextConfig = {
  transpilePackages: ['@games/ui', '@games/api-client'],
  logging: { incomingRequests: false },
};
config.redirects = async () => [
  { source: '/games/bay06', destination: '/bay06', permanent: false },
];
// A one-off local preview doesn't need a persistent Webpack cache.
if (process.env.GAMES_PREVIEW_NO_CACHE === '1' && !process.env.VERCEL) {
  config.webpack = (settings) => {
    settings.cache = false;
    return settings;
  };
}
export default config;
