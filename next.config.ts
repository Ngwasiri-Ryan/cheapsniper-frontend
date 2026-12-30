import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  output: process.env.BUILD_STANDALONE === 'true' ? 'standalone' : undefined,
  poweredByHeader: false,
  // In development the API is reached through this server, so cookies stay same-origin.
  // In the deployed system the proxy does this.
  async rewrites() {
    if (process.env.NODE_ENV !== 'development') return [];
    const api = process.env.API_ORIGIN ?? 'http://localhost:8000';
    return [{ source: '/api/v1/:path*', destination: `${api}/api/v1/:path*` }];
  }
};

export default nextConfig;
