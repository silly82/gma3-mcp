import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error plain ESM script without types
import { defaultInstallDir, libraryDir, pluginFiles } from "../scripts/install-plugin.mjs";

test("install-plugin: copies every component the XML names (control included) and the XML itself", () => {
  const files: string[] = pluginFiles();
  assert.ok(files.includes("gma3_mcp_bridge.xml"));
  for (const f of ["gma3_mcp_bridge.lua", "gma3_mcp_hardkeys.lua", "gma3_mcp_feedback.lua", "gma3_mcp_control.lua"]) assert.ok(files.includes(f), f);
});

test("install-plugin: platform default folders and overrides", () => {
  assert.equal(defaultInstallDir("win32", { ProgramData: "D:\\PD" }, "C:\\Users\\x"), "D:\\PD\\MALightingTechnology");
  assert.equal(libraryDir("win32", { ProgramData: "C:\\ProgramData" }, "C:\\Users\\x"), "C:\\ProgramData\\MALightingTechnology\\gma3_library");
  assert.equal(libraryDir("darwin", {}, "/Users/x"), "/Users/x/MALightingTechnology/gma3_library");
  assert.equal(libraryDir("darwin", { GMA3_INSTALL_DIR: "/opt/ma" }, "/Users/x"), "/opt/ma/gma3_library");
  assert.equal(libraryDir("win32", { GMA3_LIBRARY: "E:\\lib" }, "C:\\Users\\x"), "E:\\lib");
});
