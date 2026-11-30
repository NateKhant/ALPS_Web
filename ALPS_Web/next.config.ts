import type { NextConfig } from "next";

const config: NextConfig = {
  // The database driver ships native code; keep it out of the bundle.
  serverExternalPackages: ["@libsql/client"],
  poweredByHeader: false,
};

export default config;
