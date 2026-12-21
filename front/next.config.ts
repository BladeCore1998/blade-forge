import type { NextConfig } from 'next'

const config: NextConfig = {
  output: process.env.STANDALONE === '1' ? 'standalone' : undefined,
  devIndicators: false,
  poweredByHeader: false,
  async rewrites() {
    const origin = process.env.API_ORIGIN || 'http://127.0.0.1:8000'
    return [{ source: '/api/v1/:path*', destination: origin + '/api/v1/:path*' }]
  },
}

export default config
