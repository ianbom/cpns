import type { NextConfig } from "next";
import { existsSync, readFileSync } from "node:fs";

const manifestPath = "./data/generated/manifest.json";
const snapshot: unknown = existsSync(manifestPath)
  ? JSON.parse(readFileSync(manifestPath, "utf8")).snapshot : null;
const runtimeData = typeof snapshot === "string" && /^[a-f0-9]{24}$/.test(snapshot)
  ? [manifestPath, `./data/generated/snapshots/${snapshot}/**/*`] : [manifestPath];

const config: NextConfig = {
  agentRules: false,
  devIndicators: false,
  outputFileTracingIncludes: {
    "/*": runtimeData,
    "/dokumen/worker": ["./node_modules/pdfjs-dist/build/pdf.worker.min.mjs"],
  },
};

export default config;
