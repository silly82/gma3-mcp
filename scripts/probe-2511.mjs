#!/usr/bin/env node
// Read-only probe for grandMA3 2.5.1.x (docs/probes/rq-2511-macos-2.5.1.md): it changes nothing in the show, so it may
// run on a production show. Needs the bridge started with Lua enabled:  Plugin "gma3_mcp_bridge" "lua"
//   node scripts/probe-2511.mjs            prints one JSON report
// It records: build and Lua version; whether IsRunningPlayback / HasActivePlayback exist on a sequence; the data pool
// layout (2.5 moved Shapes from destination 16 to 4); the property names and values of the first phaser recipe line
// and the first standard recipe line found in presets and cue parts (the definitions the recipe tools would edit).
// Exit code 1 when the bridge is unreachable, Lua is off or the reply is malformed.
import net from "node:net";

const host = process.env.GMA3_BRIDGE_HOST ?? "127.0.0.1";
const port = Number(process.env.GMA3_BRIDGE_PORT ?? 9800);

function request(op, args, timeoutMs = 15000) {
  return new Promise((resolve, reject) => {
    const sock = net.connect(port, host, () => sock.write(JSON.stringify({ id: "probe", op, args }) + "\n"));
    let buf = "";
    sock.setEncoding("utf8");
    const t = setTimeout(() => { sock.destroy(); reject(new Error(`timeout on ${op}`)); }, timeoutMs);
    sock.on("data", (d) => {
      buf += d;
      for (let i = buf.indexOf("\n"); i >= 0; i = buf.indexOf("\n")) {
        const line = buf.slice(0, i); buf = buf.slice(i + 1);
        let m;
        try { m = JSON.parse(line); } catch (e) { clearTimeout(t); sock.destroy(); return reject(new Error(`malformed reply: ${line.slice(0, 200)}`)); }
        if (m.id !== "probe") continue; // pushed event lines
        clearTimeout(t); sock.end();
        return m.ok ? resolve(m.result) : reject(new Error(m.error));
      }
    });
    sock.on("error", (e) => { clearTimeout(t); reject(e); });
  });
}

// Lua, read-only: no Cmd, no Set, no Store. Bounded walks so a big show stays inside the bridge's Lua budget.
const LUA = String.raw`
local out = { lua = _VERSION, pools = {}, playback = {}, recipes = {} }
local ok, b = pcall(BuildDetails); if ok and type(b) == "table" then out.build = b.BigVersion or b.Version end
local function cls(h) local o, c = pcall(function() return h:GetClass() end); return o and c or nil end
-- A flat name -> value map: the bridge serialises at most six levels deep, so no list of tables here.
local function props(h)
  local r = {}
  local okc, n = pcall(function() return h:PropertyCount() end)
  if not okc or type(n) ~= "number" then return r end
  for i = 0, n - 1 do
    local okn, name = pcall(function() return h:PropertyName(i) end)
    if okn and name then
      local okv, v = pcall(function() return h:Get(name, Enums.Roles.Display) end)
      if not okv then okv, v = pcall(function() return h:Get(name) end) end
      r[name] = okv and tostring(v) or "<unreadable>"
    end
  end
  return r
end
local dp = DataPool()
for i = 1, 32 do
  local okc, c = pcall(function() return dp[i] end)
  if okc and c then out.pools[#out.pools + 1] = { index = i, name = c.name, class = cls(c) } end
end
local seqs = dp.Sequences
local seq
for i = 1, math.min(seqs:Count(), 50) do local s = seqs:Ptr(i); if s then seq = s; break end end
if seq then
  out.playback.sequence = seq.name
  for _, m in ipairs({ "IsRunningPlayback", "HasActivePlayback" }) do
    local okm, v = pcall(function() return seq[m](seq) end)
    out.playback[m] = okm and tostring(v) or ("missing or raised: " .. tostring(v))
  end
end
local want = { PhaserRecipe = true, StandardRecipe = true }
local found, visited = {}, 0
local function walk(h, depth)
  if visited > 4000 or depth > 7 or (found.PhaserRecipe and found.StandardRecipe) then return end
  visited = visited + 1
  local c = cls(h)
  if c and want[c] and not found[c] then
    local okA, addr = pcall(function() return h:Addr() end)
    local p = props(h)
    p._addr = okA and addr or nil
    found[c] = p
    return
  end
  -- Children() lists only filled slots; Count() of a preset pool is its 1000 fixed slots.
  local okc, kids = pcall(function() return h:Children() end)
  if okc and type(kids) == "table" then
    for i = 1, math.min(#kids, 400) do walk(kids[i], depth + 1) end
    return
  end
  local okn, n = pcall(function() return h:Count() end)
  if not okn or type(n) ~= "number" then return end
  for i = 1, math.min(n, 200) do
    local okp, ch = pcall(function() return h:Ptr(i) end)
    if okp and ch then walk(ch, depth + 1) end
  end
end
walk(dp.PresetPools, 0)
walk(dp.Sequences, 0)
out.recipes = found
out.visited = visited
return out
`;

const report = { at: new Date().toISOString(), host: `${host}:${port}` };
try {
  const ping = await request("ping", {});
  report.ping = { bridgeVersion: ping.bridgeVersion, build: ping.build, luaVersion: ping.luaVersion, showfile: ping.showfile, lua: ping.lua?.enabled };
  if (!ping.lua?.enabled) {
    report.error = 'Lua is off on the bridge: start it with  Plugin "gma3_mcp_bridge" "lua"  (this probe only reads)';
  } else {
    const r = await request("lua", { code: LUA }, 20000);
    report.probe = Array.isArray(r?.values) ? r.values[0] : r;
  }
} catch (e) {
  report.error = e instanceof Error ? e.message : String(e);
}
console.log(JSON.stringify(report, null, 2));
if (report.error) process.exitCode = 1;
