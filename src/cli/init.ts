import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { fileURLToPath } from "node:url";

interface ProjectPackageJson {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
}

type PalettePreset = "sage" | "ocean" | "amber" | "mono";
type AiTarget = "AGENTS.md" | "CLAUDE.md" | ".cursor/rules/motion-engine.mdc" | "none";

const PALETTES: readonly PalettePreset[] = ["sage", "ocean", "amber", "mono"];
const AI_TARGETS: readonly AiTarget[] = [
  "AGENTS.md",
  "CLAUDE.md",
  ".cursor/rules/motion-engine.mdc",
  "none",
];

interface InitOptions {
  isNext: boolean;
  configureTailwind: boolean;
  bundler: "postcss" | "vite" | "none";
  cssPath: string | null;
  theme: PalettePreset;
  copyImplant: boolean;
  aiTarget: AiTarget;
  installPlugin: boolean;
}

const CSS_CANDIDATES = [
  "src/app/globals.css",
  "app/globals.css",
  "src/index.css",
  "src/globals.css",
  "styles/globals.css",
];

const AGENT_PROMPT = `## motion-engine UI Guidelines
Read \`implant.md\` (or \`node_modules/motion-engine/implant.md\`) before modifying UI components, styles, or layouts. Use \`motion-engine/motionengine.css\` semantic tokens (\`paper\`, \`card\`, \`ink\`, \`ink-soft\`, \`muted\`, \`line\`, \`accent\`, \`clay\`), \`motion-engine\` for framework-agnostic primitives, and \`motion-engine/next\` for Next.js App Router components.`;

const CURSOR_RULE_HEADER = `---
description: motion-engine UI & Framer Motion guidelines
globs: **/*.{tsx,jsx,css}
alwaysApply: true
---

`;

function detectPackageJson(cwd: string): ProjectPackageJson {
  const pkgPath = join(cwd, "package.json");
  if (!existsSync(pkgPath)) return {};
  try {
    return JSON.parse(readFileSync(pkgPath, "utf8")) as ProjectPackageJson;
  } catch {
    return {};
  }
}

function getDepVersion(pkg: ProjectPackageJson, name: string): string | null {
  return pkg.dependencies?.[name] ?? pkg.devDependencies?.[name] ?? null;
}

function hasDep(pkg: ProjectPackageJson, name: string): boolean {
  return getDepVersion(pkg, name) !== null;
}

function findCssFile(cwd: string): string | null {
  for (const rel of CSS_CANDIDATES) {
    if (existsSync(join(cwd, rel))) return rel;
  }
  return null;
}

function findPackageRoot(): string {
  const currentDir = dirname(fileURLToPath(import.meta.url));
  return resolve(currentDir, "..");
}

function detectPackageManager(cwd: string): "npm" | "pnpm" | "yarn" | "bun" {
  if (existsSync(join(cwd, "pnpm-lock.yaml"))) return "pnpm";
  if (existsSync(join(cwd, "yarn.lock"))) return "yarn";
  if (existsSync(join(cwd, "bun.lockb")) || existsSync(join(cwd, "bun.lock"))) return "bun";
  return "npm";
}

function parseFlagValue(argv: string[], flag: string): string | null {
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg) continue;
    if (arg === flag && argv[i + 1]) return argv[i + 1] ?? null;
    if (arg.startsWith(`${flag}=`)) return arg.slice(flag.length + 1) || null;
  }
  return null;
}

function parseArgs(argv: string[]): {
  yes: boolean;
  help: boolean;
  command: string;
  theme: PalettePreset | null;
  aiTarget: AiTarget | null;
} {
  const flags = new Set(argv);
  let skipNext = false;
  let command = "init";
  for (const arg of argv) {
    if (skipNext) {
      skipNext = false;
      continue;
    }
    if (arg === "--theme" || arg === "--ai") {
      skipNext = true;
      continue;
    }
    if (!arg.startsWith("-")) {
      command = arg;
      break;
    }
  }

  const rawTheme = parseFlagValue(argv, "--theme");
  const theme =
    rawTheme && (PALETTES as readonly string[]).includes(rawTheme)
      ? (rawTheme as PalettePreset)
      : null;

  const rawAi = parseFlagValue(argv, "--ai");
  const aiTarget: AiTarget | null =
    rawAi === "agents" || rawAi === "AGENTS.md"
      ? "AGENTS.md"
      : rawAi === "claude" || rawAi === "CLAUDE.md"
        ? "CLAUDE.md"
        : rawAi === "cursor" || rawAi === ".cursor/rules/motion-engine.mdc"
          ? ".cursor/rules/motion-engine.mdc"
          : rawAi === "none"
            ? "none"
            : null;

  return {
    yes: flags.has("--yes") || flags.has("-y"),
    help: flags.has("--help") || flags.has("-h"),
    command,
    theme,
    aiTarget,
  };
}

function printHelp(): void {
  console.log(`
motion-engine CLI

Usage:
  npx motion-engine init [options]
  npx motion-engine doctor

Commands:
  init               Run the setup wizard (default)
  doctor             Check Tailwind v4, CSS imports, dependencies, and MotionProvider setup

Options:
  -y, --yes          Accept detected defaults without interactive prompts
  --theme <preset>   Palette preset: sage | ocean | amber | mono (default: sage)
  --ai <target>      AI rule file: agents | claude | cursor | none (default: agents)
  -h, --help         Show this help message
`);
}

async function askYesNo(
  rl: ReturnType<typeof createInterface>,
  question: string,
  defaultYes: boolean,
): Promise<boolean> {
  const suffix = defaultYes ? "(Y/n)" : "(y/N)";
  const raw = (await rl.question(`${question} ${suffix} `)).trim().toLowerCase();
  if (!raw) return defaultYes;
  return raw === "y" || raw === "yes";
}

async function gatherOptions(
  cwd: string,
  yes: boolean,
  themeFlag: PalettePreset | null,
  aiFlag: AiTarget | null,
): Promise<InitOptions> {
  const pkg = detectPackageJson(cwd);
  const detectedNext = hasDep(pkg, "next");
  const detectedVite = hasDep(pkg, "vite");
  const detectedCss = findCssFile(cwd);
  const defaultBundler: "postcss" | "vite" | "none" = detectedNext
    ? "postcss"
    : detectedVite
      ? "vite"
      : "postcss";

  if (yes || !process.stdin.isTTY) {
    return {
      isNext: detectedNext,
      configureTailwind: true,
      bundler: defaultBundler,
      cssPath: detectedCss,
      theme: themeFlag ?? "sage",
      copyImplant: true,
      aiTarget: aiFlag ?? "AGENTS.md",
      installPlugin: true,
    };
  }

  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    console.log("\n✨ motion-engine setup wizard\n");

    const isNext = await askYesNo(rl, "1. Is your project using Next.js App Router?", detectedNext);
    const configureTailwind = await askYesNo(rl, "2. Configure Tailwind CSS v4?", true);

    let bundler: "postcss" | "vite" | "none" = "none";
    let installPlugin = false;
    if (configureTailwind) {
      if (isNext) {
        bundler = "postcss";
        installPlugin =
          !hasDep(pkg, "@tailwindcss/postcss") &&
          (await askYesNo(
            rl,
            "   Install @tailwindcss/postcss (required for Next.js + Tailwind v4)?",
            true,
          ));
      } else {
        const useVite = await askYesNo(
          rl,
          "   Are you using Vite (install @tailwindcss/vite instead of @tailwindcss/postcss)?",
          detectedVite,
        );
        bundler = useVite ? "vite" : "postcss";
        const pluginName = useVite ? "@tailwindcss/vite" : "@tailwindcss/postcss";
        installPlugin =
          !hasDep(pkg, pluginName) && (await askYesNo(rl, `   Install ${pluginName}?`, true));
      }
    }

    const cssAnswer = (
      await rl.question(`3. Global CSS file path to update [${detectedCss ?? "skip"}]: `)
    ).trim();
    const cssPath = cssAnswer.toLowerCase() === "skip" ? null : cssAnswer || detectedCss || null;

    let theme: PalettePreset = themeFlag ?? "sage";
    if (!themeFlag) {
      const rawTheme = (
        await rl.question("4. Choose palette preset (sage, ocean, amber, mono) [sage]: ")
      )
        .trim()
        .toLowerCase();
      if ((PALETTES as readonly string[]).includes(rawTheme)) {
        theme = rawTheme as PalettePreset;
      }
    }

    const copyImplant = await askYesNo(
      rl,
      "5. Copy implant.md (AI chatbot UI overhaul guide) into your project root?",
      true,
    );

    let aiTarget: AiTarget = aiFlag ?? "AGENTS.md";
    if (!aiFlag) {
      const rawAi = (
        await rl.question(
          "6. Add AI instructions to (1) AGENTS.md, (2) CLAUDE.md, (3) .cursor/rules/motion-engine.mdc, or (4) none [1]: ",
        )
      )
        .trim()
        .toLowerCase();
      aiTarget =
        rawAi === "2" || rawAi === "claude" || rawAi === "claude.md"
          ? "CLAUDE.md"
          : rawAi === "3" || rawAi === "cursor"
            ? ".cursor/rules/motion-engine.mdc"
            : rawAi === "4" || rawAi === "none"
              ? "none"
              : "AGENTS.md";
    }

    return {
      isNext,
      configureTailwind,
      bundler,
      cssPath,
      theme,
      copyImplant,
      aiTarget,
      installPlugin,
    };
  } finally {
    rl.close();
  }
}

function updateGlobalCss(cwd: string, relPath: string): void {
  const fullPath = join(cwd, relPath);
  if (!existsSync(fullPath)) {
    console.log(`  ! Skipped CSS update (file not found: ${relPath})`);
    return;
  }
  const existing = readFileSync(fullPath, "utf8");
  const linesToAdd: string[] = [];
  if (!existing.includes('@import "tailwindcss"') && !existing.includes("@import 'tailwindcss'")) {
    linesToAdd.push('@import "tailwindcss";');
  }
  if (!existing.includes("motion-engine/motionengine.css")) {
    linesToAdd.push('@import "motion-engine/motionengine.css";');
  }
  if (linesToAdd.length === 0) {
    console.log(`  ✓ ${relPath} already imports motion-engine/motionengine.css`);
    return;
  }
  const updated = `${linesToAdd.join("\n")}\n\n${existing}`;
  writeFileSync(fullPath, updated, "utf8");
  console.log(`  ✓ Updated ${relPath} with ${linesToAdd.join(" & ")}`);
}

function ensurePostcssConfig(cwd: string): void {
  const candidates = ["postcss.config.mjs", "postcss.config.js", "postcss.config.cjs"];
  const existing = candidates.find((c) => existsSync(join(cwd, c)));
  if (existing) {
    console.log(`  • Found existing ${existing} (verify "@tailwindcss/postcss" is enabled)`);
    return;
  }
  const content = `const config = {\n  plugins: {\n    "@tailwindcss/postcss": {},\n  },\n};\n\nexport default config;\n`;
  writeFileSync(join(cwd, "postcss.config.mjs"), content, "utf8");
  console.log("  ✓ Created postcss.config.mjs for Tailwind CSS v4");
}

function installDevPackage(cwd: string, pkgName: string): void {
  const pm = detectPackageManager(cwd);
  const args =
    pm === "yarn"
      ? ["add", "-D", pkgName]
      : pm === "bun"
        ? ["add", "-d", pkgName]
        : pm === "pnpm"
          ? ["add", "-D", pkgName]
          : ["install", "-D", pkgName];
  console.log(`  → Running ${pm} ${args.join(" ")}...`);
  const res = spawnSync(pm, args, { cwd, stdio: "inherit", shell: process.platform === "win32" });
  if (res.status === 0) {
    console.log(`  ✓ Installed ${pkgName}`);
  } else {
    console.log(`  ! Failed to install ${pkgName} automatically. Run: ${pm} ${args.join(" ")}`);
  }
}

function writeAiRule(cwd: string, target: AiTarget): void {
  if (target === "none" || !(AI_TARGETS as readonly string[]).includes(target)) return;
  const fullPath = join(cwd, target);
  mkdirSync(dirname(fullPath), { recursive: true });
  const existing = existsSync(fullPath) ? readFileSync(fullPath, "utf8") : "";
  if (existing.includes("motion-engine/motionengine.css")) {
    console.log(`  ✓ ${target} already includes motion-engine instructions`);
    return;
  }
  const block =
    target.endsWith(".mdc") && !existing
      ? `${CURSOR_RULE_HEADER}${AGENT_PROMPT}\n`
      : existing
        ? `${existing.trimEnd()}\n\n${AGENT_PROMPT}\n`
        : `${AGENT_PROMPT}\n`;
  writeFileSync(fullPath, block, "utf8");
  console.log(`  ✓ Updated ${target} with motion-engine AI instructions`);
}

function walkSourceFiles(dir: string, out: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir)) {
    if (entry === "node_modules" || entry === ".next" || entry === "dist" || entry === ".git") {
      continue;
    }
    const full = join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      walkSourceFiles(full, out);
    } else if (/\.(tsx|jsx|ts|js)$/.test(entry)) {
      out.push(full);
    }
  }
  return out;
}

function runDoctor(cwd: string): void {
  console.log("\n🩺 motion-engine doctor\n");
  const pkg = detectPackageJson(cwd);
  let issues = 0;

  const ok = (msg: string) => console.log(`  ✓ ${msg}`);
  const warn = (msg: string) => {
    issues += 1;
    console.log(`  ! ${msg}`);
  };

  // 1. Core packages
  const reactVer = getDepVersion(pkg, "react");
  if (reactVer) {
    ok(`react detected (${reactVer})`);
  } else {
    warn("react not found in package.json (requires react >=18.0.0)");
  }

  const twVer = getDepVersion(pkg, "tailwindcss");
  if (twVer) {
    if (twVer.includes("3.")) {
      warn(`tailwindcss ${twVer} detected — motion-engine requires Tailwind CSS v4`);
    } else {
      ok(`tailwindcss detected (${twVer})`);
    }
  } else {
    warn("tailwindcss not listed in package.json (installed transitively or missing)");
  }

  const fmVer = getDepVersion(pkg, "framer-motion");
  if (fmVer) {
    ok(`framer-motion detected (${fmVer})`);
  } else {
    console.log("  • framer-motion not directly listed in package.json (provided by motion-engine)");
  }

  // 2. Framework & Tailwind bundler plugin
  const isNext = hasDep(pkg, "next");
  const isVite = hasDep(pkg, "vite");
  if (isNext) {
    ok(`next detected (${getDepVersion(pkg, "next")})`);
    const postcssFile = ["postcss.config.mjs", "postcss.config.js", "postcss.config.cjs"].find(
      (f) => existsSync(join(cwd, f)),
    );
    if (postcssFile) {
      const text = readFileSync(join(cwd, postcssFile), "utf8");
      if (text.includes("@tailwindcss/postcss")) {
        ok(`${postcssFile} configures @tailwindcss/postcss`);
      } else {
        warn(`${postcssFile} exists but does not reference @tailwindcss/postcss`);
      }
    } else {
      warn("No postcss.config.mjs found for Next.js + Tailwind CSS v4");
    }
  } else if (isVite) {
    ok(`vite detected (${getDepVersion(pkg, "vite")})`);
    const viteFile = ["vite.config.ts", "vite.config.js", "vite.config.mts"].find((f) =>
      existsSync(join(cwd, f)),
    );
    if (viteFile) {
      const text = readFileSync(join(cwd, viteFile), "utf8");
      if (text.includes("@tailwindcss/vite")) {
        ok(`${viteFile} configures @tailwindcss/vite`);
      } else {
        warn(`${viteFile} does not reference @tailwindcss/vite`);
      }
    }
  }

  // 3. Global CSS import check
  const cssFile = findCssFile(cwd);
  if (cssFile) {
    const css = readFileSync(join(cwd, cssFile), "utf8");
    if (css.includes("motion-engine/motionengine.css")) {
      ok(`${cssFile} imports motion-engine/motionengine.css`);
    } else {
      warn(`${cssFile} is missing @import "motion-engine/motionengine.css";`);
    }
    if (css.includes('@import "tailwindcss"') || css.includes("@import 'tailwindcss'")) {
      ok(`${cssFile} imports tailwindcss`);
    } else {
      warn(`${cssFile} is missing @import "tailwindcss";`);
    }
  } else {
    warn("Could not find a global CSS file (checked app/globals.css, src/app/globals.css, src/index.css)");
  }

  // 4. Duplicate MotionProvider check
  const files = [...walkSourceFiles(join(cwd, "src")), ...walkSourceFiles(join(cwd, "app"))];
  const providerMatches = Array.from(new Set(files)).filter((file) => {
    const content = readFileSync(file, "utf8");
    return /<(React)?MotionProvider\b/.test(content);
  });
  if (providerMatches.length === 1) {
    ok("Single MotionProvider / ReactMotionProvider mounted");
  } else if (providerMatches.length > 1) {
    warn(
      `Found MotionProvider in ${providerMatches.length} files — mount it only once in your root layout`,
    );
  } else {
    console.log("  • No <MotionProvider /> or <ReactMotionProvider /> usage found yet");
  }

  console.log(
    issues === 0
      ? "\nAll checks passed! Your project is ready for motion-engine.\n"
      : `\nFound ${issues} issue${issues === 1 ? "" : "s"} to review. Run \`npx motion-engine init\` or check implant.md.\n`,
  );
  if (issues > 0) {
    process.exitCode = 1;
  }
}

async function main(): Promise<void> {
  const { yes, help, command, theme, aiTarget } = parseArgs(process.argv.slice(2));
  if (help) {
    printHelp();
    return;
  }
  const cwd = process.cwd();
  if (command === "doctor") {
    runDoctor(cwd);
    return;
  }
  if (command !== "init") {
    console.error(`Unknown command: ${command}`);
    printHelp();
    process.exitCode = 1;
    return;
  }

  const options = await gatherOptions(cwd, yes, theme, aiTarget);
  console.log("\nConfiguring motion-engine...\n");

  if (options.configureTailwind && options.installPlugin && options.bundler !== "none") {
    const pluginName =
      options.bundler === "vite" ? "@tailwindcss/vite" : "@tailwindcss/postcss";
    installDevPackage(cwd, pluginName);
  }

  if (options.configureTailwind && options.bundler === "postcss") {
    ensurePostcssConfig(cwd);
  }

  if (options.cssPath) {
    updateGlobalCss(cwd, options.cssPath);
  }

  if (options.copyImplant) {
    const source = join(findPackageRoot(), "implant.md");
    const target = join(cwd, "implant.md");
    if (existsSync(source)) {
      copyFileSync(source, target);
      console.log("  ✓ Copied implant.md to project root");
    } else {
      console.log("  ! Could not locate implant.md in motion-engine package");
    }
  }

  writeAiRule(cwd, options.aiTarget);

  console.log("\nDone! Next steps:");
  const paletteAttr = options.theme === "sage" ? "" : ` data-palette="${options.theme}"`;
  const paletteProp = options.theme === "sage" ? "" : ` palette="${options.theme}"`;
  if (options.isNext) {
    console.log(
      `  • Wrap your root layout with <MotionProvider${paletteProp} injectStyles={false}> and <NavDrawer> from "motion-engine/next".`,
    );
    if (paletteAttr) {
      console.log(`  • Add${paletteAttr} on your <html> element for SSR palette rendering.`);
    }
  } else {
    console.log(
      `  • Wrap your app with <ReactMotionProvider${paletteProp} injectStyles={false}> from "motion-engine".`,
    );
    if (options.bundler === "vite") {
      console.log('  • Add tailwindcss() from "@tailwindcss/vite" to your vite.config.ts plugins.');
    }
  }
  console.log("  • Run `npx motion-engine doctor` anytime to verify your setup.");
  console.log(
    '  • Prompt your AI assistant: "Read implant.md and overhaul this project\'s UI using motion-engine."\n',
  );
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
