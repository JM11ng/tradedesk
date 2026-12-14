import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 用户主目录下有别的 package-lock.json，不锁定 root 的话 Next 会认错工作区
  turbopack: {
    root: path.resolve(__dirname),
  },
};

export default nextConfig;
