import type { NextConfig } from "next";
import { existsSync, readFileSync, readdirSync } from "node:fs";

const manifestPath = "./data/generated/manifest.json";
const snapshot: unknown = existsSync(manifestPath)
  ? JSON.parse(readFileSync(manifestPath, "utf8")).snapshot : null;
const runtimeData = typeof snapshot === "string" && /^[a-f0-9]{24}$/.test(snapshot)
  ? [manifestPath, `./data/generated/snapshots/${snapshot}/**/*`] : [manifestPath];
const archivePaths = existsSync(manifestPath) ? [
  ...readdirSync("./data/generated", { withFileTypes: true })
    .filter(entry => entry.isFile() && entry.name.endsWith(".json") && entry.name !== "manifest.json")
    .map(entry => `./data/generated/${entry.name}`),
  ...readdirSync("./data/generated/snapshots", { withFileTypes: true })
    .filter(entry => entry.isDirectory() && entry.name !== snapshot)
    .map(entry => `./data/generated/snapshots/${entry.name}/**/*`),
] : [];

const config: NextConfig = {
  agentRules: false,
  devIndicators: false,
  outputFileTracingIncludes: {
    "/*": runtimeData,
    "/dokumen/worker": ["./node_modules/pdfjs-dist/build/pdf.worker.min.mjs"],
  },
  outputFileTracingExcludes: { "/*": archivePaths },
};

export default config;
