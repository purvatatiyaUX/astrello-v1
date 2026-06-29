/** @type {import('next').NextConfig} */
const nextConfig = {
  // The ported design scripts mutate the DOM once on mount and guard themselves
  // with dataset flags; strict-mode double-invocation is unnecessary here.
  reactStrictMode: false,
};

export default nextConfig;
