/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Give local regression/build runs a separate ignored output directory.
  distDir: process.env.TUITION_NEXT_DIST_DIR || ".next",
};

export default nextConfig;
