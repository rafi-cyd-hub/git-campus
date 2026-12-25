import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },
  serverExternalPackages: ["argon2", "pg-boss", "exceljs", "nodemailer"],
};

export default nextConfig;
