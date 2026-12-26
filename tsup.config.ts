import { copyFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig } from "tsup";
import { readRuntimeMotionCss } from "./src/styles/runtime-css.mjs";

const EXTERNALS = [
  "react",
  "react-dom",
  "react/jsx-runtime",
  "framer-motion",
  "next",
  "next/image",
  "next/link",
  "next/navigation",
];

const RUNTIME_CSS_DEFINE = {
  MOTION_ENGINE_RUNTIME_CSS: JSON.stringify(readRuntimeMotionCss()),
};

export default defineConfig([
  {
    entry: {
      index: "src/index.ts",
    },
    format: ["esm", "cjs"],
    dts: true,
    clean: true,
    sourcemap: true,
    treeshake: false,
    minify: false,
    splitting: false,
    external: EXTERNALS,
    define: RUNTIME_CSS_DEFINE,
    target: "es2020",
    banner: {
      js: '"use client";',
    },
    async onSuccess() {
      const distDir = resolve("dist");
      mkdirSync(distDir, { recursive: true });
      copyFileSync(
        resolve("src/styles/motionengine.css"),
        resolve(distDir, "motionengine.css"),
      );
    },
  },
  {
    entry: {
      "core/index": "src/core/index.ts",
    },
    format: ["esm", "cjs"],
    dts: true,
    clean: false,
    sourcemap: true,
    treeshake: false,
    minify: false,
    splitting: false,
    external: EXTERNALS,
    target: "es2020",
    banner: {
      js: '"use client";',
    },
  },
  {
    entry: {
      "next/index": "src/next/index.ts",
    },
    format: ["esm", "cjs"],
    dts: true,
    clean: false,
    sourcemap: true,
    treeshake: false,
    minify: false,
    splitting: false,
    external: EXTERNALS,
    define: RUNTIME_CSS_DEFINE,
    target: "es2020",
    banner: {
      js: '"use client";',
    },
  },
  {
    entry: {
      cli: "src/cli/init.ts",
    },
    format: ["esm"],
    dts: false,
    clean: false,
    sourcemap: false,
    treeshake: false,
    minify: false,
    splitting: false,
    platform: "node",
    target: "node18",
    banner: {
      js: "#!/usr/bin/env node",
    },
  },
]);
