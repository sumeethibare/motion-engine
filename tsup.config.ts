import { defineConfig } from "tsup";

const shareCorePlugin = {
  name: "share-core-index",
  setup(build: {
    initialOptions: { format?: string };
    onResolve: (
      options: { filter: RegExp },
      callback: () => { path: string; external: boolean },
    ) => void;
  }) {
    const target =
      build.initialOptions.format === "cjs" ? "../index.cjs" : "../index.js";
    build.onResolve({ filter: /^\.\.\/core\/animate$/ }, () => ({
      path: target,
      external: true,
    }));
  },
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
    treeshake: true,
    minify: false,
    splitting: false,
    target: "es2020",
  },
  {
    entry: {
      "react/use-motion": "src/react/use-motion.ts",
    },
    format: ["esm", "cjs"],
    dts: true,
    clean: false,
    sourcemap: true,
    treeshake: false,
    minify: false,
    splitting: false,
    external: ["react"],
    esbuildPlugins: [shareCorePlugin],
    target: "es2020",
    banner: {
      js: '"use client";',
    },
  },
]);
