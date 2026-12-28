// scripts/probe-2511.mjs: its Lua walk must reach recipe lines in high preset slots and return their properties as a
// flat name -> value map (the bridge serialises at most six levels deep, so a list of {name, value} tables came back
// empty); the script must exit 1 on a malformed bridge reply.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";

const script = path.join("scripts", "probe-2511.mjs");

function findLua(): string | null {
  for (const bin of ["lua5.5", "lua55", "lua", "lua5.4", "lua54"]) {
    const r = spawnSync(bin, ["-v"], { encoding: "utf8" });
    if (r.error) continue;
    const m = `${r.stdout}${r.stderr}`.match(/Lua (\d+)\.(\d+)/);
    if (m && (Number(m[1]) > 5 || (Number(m[1]) === 5 && Number(m[2]) >= 4))) return bin;
  }
  return null;
}
const lua = findLua();

function probeChunk(): string {
  const src = readFileSync(script, "utf8");
  const m = src.match(/const LUA = String\.raw`([\s\S]*?)`;/);
  assert.ok(m, "LUA chunk not found in probe-2511.mjs");
  return m[1];
}

// A fake object model: preset pool 23 has 1000 fixed slots (Count() == 1000), only slot 961 is filled, and that
// preset holds one PhaserRecipe line.
const harness = String.raw`
local function node(class, name, props, slots, count)
  local o = { name = name, _class = class, _props = props or {}, _slots = slots or {}, _count = count }
  function o:GetClass() return self._class end
  function o:Addr() return "addr:" .. self.name end
  function o:Count() return self._count or #self._slots end
  function o:Ptr(i) return self._slots[i] end
  function o:Children()
    local r = {}
    for i = 1, self:Count() do if self._slots[i] then r[#r + 1] = self._slots[i] end end
    return r
  end
  local names = {}
  for k in pairs(o._props) do names[#names + 1] = k end
  table.sort(names)
  function o:PropertyCount() return #names end
  function o:PropertyName(i) return names[i + 1] end
  function o:Get(n) return self._props[n] end
  return o
end
local recipe = node("PhaserRecipe", "line1", { SPEEDX = "60.00 BPM", SHAPE = "", ENABLED = "Yes" })
local preset = node("Preset", "961", {}, { recipe })
local slots = {}; slots[961] = preset
local pool23 = node("Presets", "23", {}, slots, 1000)
local ppSlots = {}; ppSlots[23] = pool23
local presetPools = node("PresetPools", "PresetPools", {}, ppSlots, 25)
local sequences = node("Sequences", "Sequences", {}, {})
local dp = { PresetPools = presetPools, Sequences = sequences }
dp[5] = presetPools; dp[7] = sequences
function DataPool() return dp end
function BuildDetails() return { BigVersion = "2.5.1.1" } end
Enums = { Roles = { Display = 1 } }
local f = assert(io.open(arg[1], "r")); local chunk = f:read("a"); f:close()
local out = assert(load(chunk))()
local r = out.recipes.PhaserRecipe
if not r then print("MISSING") return end
for _, k in ipairs({ "_addr", "SPEEDX", "SHAPE", "ENABLED" }) do print(k .. "=" .. type(r[k]) .. ":" .. tostring(r[k])) end
`;

test("probe-2511 Lua walk finds a recipe in preset slot 961 and returns a flat property map", { skip: lua ? false : "no Lua 5.4+ interpreter" }, () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "probe2511-"));
  try {
    writeFileSync(path.join(dir, "chunk.lua"), probeChunk());
    writeFileSync(path.join(dir, "harness.lua"), harness);
    const r = spawnSync(lua!, [path.join(dir, "harness.lua"), path.join(dir, "chunk.lua")], { encoding: "utf8" });
    assert.equal(r.status, 0, r.stderr);
    const lines = r.stdout.trim().split(/\r?\n/);
    assert.deepEqual(lines, [
      "_addr=string:addr:line1",
      "SPEEDX=string:60.00 BPM",
      "SHAPE=string:",
      "ENABLED=string:Yes",
    ]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("probe-2511 exits 1 and names the reply when the bridge sends malformed JSON", async () => {
  const server = net.createServer((s) => {
    s.on("error", () => {});
    s.on("data", () => s.write("this is not json\n"));
  });
  await new Promise<void>((res) => server.listen(0, "127.0.0.1", res));
  const port = (server.address() as net.AddressInfo).port;
  try {
    const child = spawn(process.execPath, [script], { env: { ...process.env, GMA3_BRIDGE_HOST: "127.0.0.1", GMA3_BRIDGE_PORT: String(port) } });
    let out = "";
    child.stdout.setEncoding("utf8").on("data", (d) => (out += d));
    const code = await new Promise<number | null>((res) => child.on("close", res));
    assert.equal(code, 1);
    assert.match(JSON.parse(out).error, /malformed reply: this is not json/);
  } finally {
    server.close();
  }
});
