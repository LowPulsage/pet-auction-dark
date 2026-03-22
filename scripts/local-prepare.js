#!/usr/bin/env node
/**
 * Prepares the project for local development by removing Replit-specific
 * platform binary overrides from pnpm-workspace.yaml.
 *
 * Run once before `pnpm install` on a local machine:
 *   node scripts/local-prepare.js
 */

import { readFileSync, writeFileSync, existsSync, copyFileSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, "..");
const workspaceFile = resolve(root, "pnpm-workspace.yaml");
const backupFile = resolve(root, "pnpm-workspace.replit.yaml");

if (!existsSync(workspaceFile)) {
  console.error(
    "ERROR: pnpm-workspace.yaml not found. Run this from the project root.",
  );
  process.exit(1);
}

// Back up the original (idempotent)
if (!existsSync(backupFile)) {
  copyFileSync(workspaceFile, backupFile);
  console.log("✔  Backed up pnpm-workspace.yaml → pnpm-workspace.replit.yaml");
} else {
  console.log(
    "•  Backup already exists (pnpm-workspace.replit.yaml), skipping.",
  );
}

const lines = readFileSync(workspaceFile, "utf8").split("\n");
const out = [];

// Top-level keys to skip entirely (including all their indented children)
const SKIP_KEYS = ["minimumReleaseAge:", "minimumReleaseAgeExclude:"];

let skipBlock = false;

for (const line of lines) {
  const trimmed = line.trimEnd();
  const stripped = trimmed.trimStart();

  // ── Detect start of a block to skip ──────────────────────────────────────
  if (SKIP_KEYS.some((k) => stripped.startsWith(k))) {
    skipBlock = true;
    continue; // drop this header line
  }

  // ── While inside a skipped block ─────────────────────────────────────────
  if (skipBlock) {
    // Indented or blank lines still belong to the block
    if (line.startsWith(" ") || line.startsWith("\t") || stripped === "") {
      continue; // drop
    }
    // Non-indented non-empty → we've exited the block
    skipBlock = false;
    // fall through to process this line normally
  }

  // ── Drop platform-binary exclusion lines inside overrides ────────────────
  // These look like:   esbuild>@esbuild/darwin-arm64: '-'
  // or:                '@tailwindcss/oxide>@tailwindcss/oxide-win32-x64-msvc': '-'
  // Common trait: the YAML value is the string '-'
  if (stripped.endsWith(": '-'") || stripped.endsWith(': "-"')) {
    // Make sure it's a package exclusion (contains '>') not something else
    if (stripped.includes(">")) {
      continue; // drop
    }
  }

  out.push(trimmed);
}

// Collapse runs of 3+ blank lines into 2, trim trailing whitespace per line
const result =
  out
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trimEnd() + "\n";
const original = readFileSync(workspaceFile, "utf8");

if (result === original) {
  console.log(
    "•  pnpm-workspace.yaml already looks like a local config — nothing changed.",
  );
} else {
  writeFileSync(workspaceFile, result, "utf8");
  console.log(
    "✔  pnpm-workspace.yaml updated — Replit platform overrides removed.",
  );
}

console.log("\nDone! Run:  pnpm install");
