/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Hasil build berupa file statis di out/, disajikan Cloudflare Workers (lihat wrangler.toml)
  output: 'export',
};

export default nextConfig;
