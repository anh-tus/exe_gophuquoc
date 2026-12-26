import type { NextConfig } from 'next';
import path from 'node:path';

const nextConfig: NextConfig = {
  distDir: process.env.NODE_ENV === 'development' ? '.next-dev' : '.next',
  output: process.env.BUILD_STANDALONE === 'true' ? 'standalone' : undefined,
  outputFileTracingRoot: path.resolve(__dirname, '../..'),
  // Sign-in and the services only accept localhost, so a page opened by IP address would fail after the popup.
  redirects: async () => (process.env.NODE_ENV === 'development'
    ? [{ source: '/:path*', has: [{ type: 'host', value: '127\\.0\\.0\\.1' }], destination: 'http://localhost:3000/:path*', permanent: false }]
    : []),
};

export default nextConfig;
