#!/usr/bin/env node
// Mirror test-vault/ to a second location and copy the built plugin into it.
//
// For setups where Obsidian cannot open the repo's test-vault directly, e.g.
// WSL with Windows Obsidian (symlinks across \\wsl.localhost fail with EISDIR
// and file watching is unreliable). Opt-in: does nothing unless
// OBSIDIAN_VAULT_MIRROR is set, in the environment or in .env.local.
//
//   OBSIDIAN_VAULT_MIRROR=/mnt/c/Users/me/ObsidianDev/test-vault
//
// Plugin files (main.js, manifest.json, styles.css) are always copied.
// Other vault files are copied only when the repo copy is newer, so edits made
// in Obsidian (drag & drop, settings) survive rebuilds. Pass --reset to
// overwrite everything with the repo's fixtures.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const envFile = path.join(root, ".env.local");
// process.loadEnvFile needs Node 20.12+; older Nodes just skip .env.local.
if (fs.existsSync(envFile)) process.loadEnvFile?.(envFile);

const target = process.env.OBSIDIAN_VAULT_MIRROR;
if (!target) process.exit(0);

const reset = process.argv.includes("--reset");
const source = path.join(root, "test-vault");
const pluginRel = path.join(".obsidian", "plugins", "tasks-kanban");
const pluginFiles = ["main.js", "manifest.json", "styles.css"];
// Per-machine UI state and stray nested vaults are not fixtures.
const skip = new Set([
	path.join(".obsidian", "workspace.json"),
	path.join(".obsidian", "workspace-mobile.json"),
	"test-vault",
]);

let copied = 0;

function syncDir(rel) {
	const srcDir = path.join(source, rel);
	fs.mkdirSync(path.join(target, rel), { recursive: true });
	for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
		const entryRel = path.join(rel, entry.name);
		if (skip.has(entryRel)) continue;
		// Plugin links in the repo vault point at the build output; copied below.
		if (rel === pluginRel && pluginFiles.includes(entry.name)) continue;
		if (entry.isDirectory()) {
			syncDir(entryRel);
		} else if (entry.isFile()) {
			copyIfNewer(path.join(source, entryRel), path.join(target, entryRel));
		}
	}
}

function copyIfNewer(src, dest) {
	if (!reset && fs.existsSync(dest)) {
		if (fs.statSync(src).mtimeMs <= fs.statSync(dest).mtimeMs) return;
	}
	fs.copyFileSync(src, dest);
	copied++;
}

syncDir("");

// Workspace layout is seeded once so a fresh mirror opens sensibly.
const workspace = path.join(".obsidian", "workspace.json");
if (!fs.existsSync(path.join(target, workspace))) {
	fs.copyFileSync(path.join(source, workspace), path.join(target, workspace));
}

const pluginDest = path.join(target, pluginRel);
fs.mkdirSync(pluginDest, { recursive: true });
for (const file of pluginFiles) {
	fs.copyFileSync(path.join(root, file), path.join(pluginDest, file));
}

console.log(
	`sync-vault: ${target} (${copied} vault file(s) updated, plugin copied)`,
);
