#!/usr/bin/env node
// Runs every Lua harness in test/lua (the console plugin and its modules) under the first Lua >= 5.4 found on PATH
// (lua5.5, lua55, lua, lua5.4, lua54), on macOS, Linux and Windows. Exits non-zero on the first failing harness, and
// with 2 when no interpreter is found. CI builds Lua 5.5.0, the console's Lua since grandMA3 2.5.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");

function findLua() {
  for (const bin of ["lua5.5", "lua55", "lua", "lua5.4", "lua54"]) {
    const r = spawnSync(bin, ["-v"], { encoding: "utf8" });
    if (r.error) continue;
    const m = `${r.stdout}${r.stderr}`.match(/Lua (\d+)\.(\d+)/);
    if (m && (Number(m[1]) > 5 || (Number(m[1]) === 5 && Number(m[2]) >= 4))) return { bin, version: m[0] };
  }
  return null;
}

const lua = findLua();
if (!lua) {
  console.error("No Lua 5.4+ interpreter on PATH (tried lua5.5, lua55, lua, lua5.4, lua54).");
  process.exit(2);
}
const harnesses = fs.readdirSync(path.join(root, "test", "lua")).filter((f) => f.endsWith("_test.lua")).sort();
console.log(`${lua.version} (${lua.bin}): ${harnesses.length} harnesses`);
for (const h of harnesses) {
  const r = spawnSync(lua.bin, [path.join("test", "lua", h)], { cwd: root, encoding: "utf8" });
  const tail = `${r.stdout}${r.stderr}`.trim().split(/\r?\n/).slice(-2).join(" | ");
  if (r.status !== 0) {
    console.error(`FAIL ${h}\n${r.stdout}${r.stderr}`);
    process.exit(1);
  }
  console.log(`ok   ${h}  ${tail}`);
}
