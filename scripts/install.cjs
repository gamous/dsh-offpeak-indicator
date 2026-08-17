#!/usr/bin/env node
/**
 * install.cjs — install dsh-offpeak-indicator into a dsh profile.
 *
 * Usage:
 *   node scripts/install.cjs [--profile web] [--home "C:\Users\me\.dsh"]
 *
 * Steps:
 *   1. copy lib/ + package.json into <home>/profiles/<profile>/node_modules/dsh-offpeak-indicator
 *   2. append the Loader insert row to <home>/profiles/<profile>/cordis.patch.yml (idempotent)
 *   3. remind: restart `dsh web --profile <profile>` and refresh the page
 */
"use strict";
const fs = require("fs");
const path = require("path");

const args = process.argv.slice(2);
const argOf = (name, fallback) => {
	const i = args.indexOf(name);
	return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const PROFILE = argOf("--profile", "web");
const HOME = argOf("--home", process.env.DSH_HOME || path.join(require("os").homedir(), ".dsh"));
const SRC = path.join(__dirname, "..");
const DST = path.join(HOME, "profiles", PROFILE, "node_modules", "dsh-offpeak-indicator");
const PATCH = path.join(HOME, "profiles", PROFILE, "cordis.patch.yml");

console.log(`installing dsh-offpeak-indicator -> ${DST}`);
fs.mkdirSync(path.join(DST, "lib"), { recursive: true });
fs.copyFileSync(path.join(SRC, "package.json"), path.join(DST, "package.json"));
fs.copyFileSync(path.join(SRC, "lib", "index.js"), path.join(DST, "lib", "index.js"));
fs.copyFileSync(path.join(SRC, "lib", "client.js"), path.join(DST, "lib", "client.js"));

let patch = fs.existsSync(PATCH) ? fs.readFileSync(PATCH, "utf8") : "";
if (!patch.includes("id: offpeak-indicator")) {
	if (!patch.endsWith("\n")) patch += "\n";
	patch += [
		"",
		"# Peak/off-peak (峰/谷) badge + official-API balance pill, shown before",
		"# the model bar, only while the session provider is deepseek-official.",
		"- insert:",
		"    - id: offpeak-indicator",
		"      name: 'dsh-offpeak-indicator'",
		""
	].join("\n");
	fs.writeFileSync(PATCH, patch);
	console.log(`patched ${PATCH}`);
} else {
	console.log("cordis.patch.yml already has the offpeak-indicator row");
}
console.log("done. Restart dsh web (or just refresh if the plugin was already loaded) to see the badge.");
