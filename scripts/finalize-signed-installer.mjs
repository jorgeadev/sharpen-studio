// After SignPath has Authenticode-signed the installer, the updater signature (.sig) and
// latest.json no longer match it: Authenticode signing changes the file's bytes. This
// re-signs the signed installer with the updater key and points latest.json at it.
//
// Usage (the updater key in TAURI_SIGNING_PRIVATE_KEY / _PASSWORD, as for `tauri build`):
//   node scripts/finalize-signed-installer.mjs --exe <signed setup.exe> --latest <latest.json>
//        --repo <owner/name> --tag <vX.Y.Z> --out <dir>
// Writes to <dir>: the installer under its GitHub asset name, its .sig, and latest.json.

import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { parseArgs } from "node:util";

const { values: args } = parseArgs({
	options: {
		exe: { type: "string" },
		latest: { type: "string" },
		repo: { type: "string" },
		tag: { type: "string" },
		out: { type: "string" },
	},
});
for (const name of ["exe", "latest", "repo", "tag", "out"]) {
	if (!args[name]) throw new Error(`--${name} is required`);
}

// GitHub stores "Sharpen Studio_0.1.1_x64-setup.exe" as "Sharpen.Studio_0.1.1_x64-setup.exe".
const assetName = basename(args.exe).replaceAll(" ", ".");
mkdirSync(args.out, { recursive: true });
const exe = join(args.out, assetName);
copyFileSync(args.exe, exe);

if (!process.env.TAURI_SIGNING_PRIVATE_KEY) throw new Error("TAURI_SIGNING_PRIVATE_KEY is not set");
execFileSync(process.execPath, [join("node_modules", "@tauri-apps", "cli", "tauri.js"), "signer", "sign", exe], { stdio: "inherit" });
const signature = readFileSync(`${exe}.sig`, "utf8").trim();

const latest = JSON.parse(readFileSync(args.latest, "utf8"));
const url = `https://github.com/${args.repo}/releases/download/${args.tag}/${encodeURIComponent(assetName)}`;
const platforms = Object.values(latest.platforms ?? {});
if (platforms.length === 0) throw new Error("latest.json lists no platforms");
for (const platform of platforms) {
	platform.signature = signature;
	platform.url = url;
}
writeFileSync(join(args.out, "latest.json"), `${JSON.stringify(latest, null, 2)}\n`);
console.log(`Re-signed ${assetName} for the updater; latest.json -> ${url}`);
