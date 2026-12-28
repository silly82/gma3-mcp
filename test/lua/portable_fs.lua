-- Temp folders, listings and cleanup for the Lua harnesses on macOS, Linux and Windows (cmd.exe has no mkdir -p, ls,
-- rm -rf or /dev/null). Paths use forward slashes everywhere; they are converted for cmd.exe only.
local M = {}
M.windows = package.config:sub(1, 1) == "\\"

local function native(p) return M.windows and (p:gsub("/", "\\")) or p end

-- A new, empty, absolute temp folder.
function M.tmpdir(tag)
  if M.windows then
    local base = (os.getenv("TEMP") or os.getenv("TMP") or "C:/Windows/Temp"):gsub("\\", "/")
    local dir = string.format("%s/%s-%d-%d", base, tag or "lua", os.time(), math.random(1, 1e9))
    os.execute('mkdir "' .. native(dir) .. '" >NUL 2>&1')
    return dir
  end
  local dir = os.tmpname(); os.remove(dir)
  os.execute('mkdir -p "' .. dir .. '"')
  return dir
end

-- Create folders (with parents); existing ones are fine.
function M.mkdirs(...)
  for _, d in ipairs({ ... }) do
    if M.windows then os.execute('if not exist "' .. native(d) .. '" mkdir "' .. native(d) .. '" >NUL 2>&1')
    else os.execute('mkdir -p "' .. d .. '"') end
  end
end

-- File names in a folder, sorted; `all` includes hidden ones. A missing folder lists nothing.
function M.list(path, all)
  local cmd
  if M.windows then cmd = 'dir /b ' .. (all and "/a " or "") .. '"' .. native(path) .. '" 2>NUL'
  else cmd = 'ls -1' .. (all and "A" or "") .. ' "' .. path .. '" 2>/dev/null' end
  local p = io.popen(cmd)
  local out = {}
  for name in p:lines() do if name ~= "" then out[#out + 1] = name end end
  p:close()
  table.sort(out)
  return out
end

function M.rmtree(path)
  if M.windows then os.execute('rmdir /s /q "' .. native(path) .. '" >NUL 2>&1')
  else os.execute('rm -rf "' .. path .. '"') end
end

return M
