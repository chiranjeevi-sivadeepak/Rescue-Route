/** @type {import('next').NextConfig} */
const API_ORIGIN =
  process.env.API_PROXY_URL ||
  (process.env.NODE_ENV === 'production'
    ? 'https://rescue-route-2y2p.onrender.com'
    : 'http://localhost:4001');

const nextConfig = {
  reactStrictMode: true,
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: `${API_ORIGIN}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
