#!/usr/bin/env node
// Copies the bridge plugin (bridge, hardkeys, feedback and control components plus the XML) into the grandMA3 user
// library on macOS, Windows and Linux, so it can be imported in onPC with:
//   Import Plugin Library "gma3_mcp_bridge.xml" At Plugin <free slot>
// The library folder is GMA3_LIBRARY, else GMA3_INSTALL_DIR/gma3_library, else the platform default:
//   macOS    ~/MALightingTechnology/gma3_library
//   Windows  %ProgramData%\MALightingTechnology\gma3_library
//   Linux    ~/MALightingTechnology/gma3_library
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const here = path.resolve(import.meta.dirname, "..");
const pluginDir = path.join(here, "plugin");

// Paths are built with the target platform's rules, so the result does not depend on where this runs.
const pathFor = (platform) => (platform === "win32" ? path.win32 : path.posix);

export function defaultInstallDir(platform = process.platform, env = process.env, home = os.homedir()) {
  if (env.GMA3_INSTALL_DIR) return env.GMA3_INSTALL_DIR;
  if (platform === "win32") return path.win32.join(env.ProgramData || "C:\\ProgramData", "MALightingTechnology");
  return pathFor(platform).join(home, "MALightingTechnology");
}

export function libraryDir(platform = process.platform, env = process.env, home = os.homedir()) {
  if (env.GMA3_LIBRARY) return env.GMA3_LIBRARY;
  return pathFor(platform).join(defaultInstallDir(platform, env, home), "gma3_library");
}

/** Every file the XML names, so a new component can never be left out of the copy. */
export function pluginFiles(xml = fs.readFileSync(path.join(pluginDir, "gma3_mcp_bridge.xml"), "utf8")) {
  const files = [...xml.matchAll(/FileName="([^"]+)"/g)].map((m) => m[1]);
  if (files.length === 0) throw new Error("gma3_mcp_bridge.xml names no component files");
  return ["gma3_mcp_bridge.xml", ...files];
}

function main() {
  const lib = libraryDir();
  if (!fs.existsSync(lib)) {
    console.error(`grandMA3 library folder not found at ${lib}. Launch onPC once, or set GMA3_LIBRARY (or GMA3_INSTALL_DIR).`);
    process.exit(1);
  }
  const dest = path.join(lib, "datapools", "plugins");
  fs.mkdirSync(dest, { recursive: true });
  for (const f of pluginFiles()) fs.copyFileSync(path.join(pluginDir, f), path.join(dest, f));
  console.log(`Installed ${pluginFiles().length} files to ${dest}`);
  console.log("In grandMA3 onPC, type in the command line:");
  console.log('  Import Plugin Library "gma3_mcp_bridge.xml" At Plugin <free slot number>');
  console.log("then start it with:");
  console.log('  Plugin "gma3_mcp_bridge"');
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) main();
