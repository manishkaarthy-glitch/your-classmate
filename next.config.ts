import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  images: { unoptimized: true },
  outputFileTracingIncludes: {
    '/api/**/*': ['./data/textbook-chunks.json', './data/pyq-chunks.json'],
  },
};

export default nextConfig;
