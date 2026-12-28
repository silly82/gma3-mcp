# macOS setup

[README](../../README.md) · [Windows setup](windows.md)

This guide runs onPC and the MCP server on the same Mac. For two computers, also follow
[remote access](../remote-access.md).

## 1. Get and build the server

Install grandMA3 onPC, Git and Node.js with npm. Node.js 24 is used by this project's CI and Docker
image; the package requires Node.js 24 or newer. Launch onPC once to create its resource folders.
Run these commands in Terminal:

```bash
git clone https://github.com/bdstark/gma3-mcp.git
cd gma3-mcp
npm ci
npm run build
```

Keep using this repository directory for the remaining Terminal commands.

## 2. Copy the bridge files

```bash
npm run install-plugin
```

The installer copies the XML and every Lua component it names (bridge, hardkeys, feedback and control)
into `~/MALightingTechnology/gma3_library/datapools/plugins/`. For a custom location set `GMA3_LIBRARY`
(the library folder) or `GMA3_INSTALL_DIR` (its parent) first. Copying by hand works too, but take all
four `plugin/gma3_mcp_*.lua` files and `plugin/gma3_mcp_bridge.xml`: the import fails when a component
named in the XML is missing.

### onPC 2.5 on macOS

Since 2.5 the installer puts one app per version into `/Applications` (for example
`grandMA3 onPC 2.5.1.1.app` and `grandMA3 Terminal 2.5.1.1.app`) instead of the launcher. Start the
version you want directly; several versions can stay installed side by side and share
`~/MALightingTechnology/gma3_library`, so the plugin is installed once for all of them. ⌘N opens another
onPC instance (up to five per Mac); each one needs its own bridge port (`Plugin "gma3_mcp_bridge" "9801"`, and `GMA3_BRIDGE_PORT=9801` for the server that talks to it).

When macOS asks, allow **Local Network** (and USB drives, microphone) for onPC. The bridge itself
only listens on 127.0.0.1, but Art-Net/sACN output, the OSC fallback and sessions need it. On macOS 27
use onPC 2.5.1.0 or later: earlier builds had no network access there.

## 3. Import and start the bridge in onPC

In the **onPC command line**, log in with Admin or Setup rights. Choose a free Plugin pool slot;
this example uses slot 1. Replace `1` if it is occupied.

```text
Import Plugin Library "gma3_mcp_bridge.xml" At Plugin 1
Plugin "gma3_mcp_bridge"
```

Look for `MCP Bridge: listening on 127.0.0.1:9800` in command history or System Monitor.
The target slot is required. Save the show to retain the imported plugin, then start the plugin again
each time you load the show. Arbitrary Lua stays disabled; normal tools work without enabling it.

## 4. Configure your MCP client

Choose [ChatGPT desktop](#chatgpt-desktop), [ChatGPT web](chatgpt-web.md), or
[Claude Code / Claude Desktop](#claude-code-and-claude-desktop).

### ChatGPT desktop

Use the local desktop app on this Mac. From the repository directory, get the executable and
server paths:

```bash
command -v node
node -p 'require("node:path").resolve("dist/index.js")'
```

In ChatGPT, open **Settings → MCP servers → Add server** and select **STDIO**. Enter:

| Field | Value |
| --- | --- |
| Name | `gma3` |
| Command | The absolute Node.js executable path printed above |
| Arguments | The absolute `dist/index.js` path printed above, as one argument |
| Environment (optional) | `GMA3_BRIDGE_PORT=9801` if you started the bridge on port 9801 |

Save, select **Restart**, and use `/mcp` in the composer to check the connection.
See [OpenAI's desktop MCP instructions](https://learn.chatgpt.com/docs/extend/mcp).

For file-based configuration, merge this entry into `~/.codex/config.toml`, replacing both example
paths. If a `gma3` entry already exists, edit it rather than adding a duplicate:

```toml
[mcp_servers.gma3]
command = "/absolute/path/to/node"
args = ["/Users/yourname/gma3-mcp/dist/index.js"]
```

The desktop app shares this configuration with Codex clients on the same host. The repository's
`.mcp.json` generator is for Claude; skip it for this setup. Update the absolute paths if you move
the checkout or Node.js installation. Continue to [check the connection](#5-check-the-connection).
For a browser-based ChatGPT session, follow the separate [ChatGPT web guide](chatgpt-web.md).

### Claude Code and Claude Desktop

For **Claude Code**, generate the repository's `.mcp.json`:

```bash
sh scripts/mcp-config.sh
```

**This replaces the entire `.mcp.json` file.** If you already have other MCP servers configured,
print the configuration instead and merge only the `gma3` entry into the existing `mcpServers` object:

```bash
sh scripts/mcp-config.sh --print
```

For **Claude Desktop**, merge the printed configuration into `claude_desktop_config.json`.
Other MCP clients need a stdio server with command `node` and the absolute path to `dist/index.js`
as its argument. The generated configuration supplies that path. If your client cannot find `node`,
use the absolute executable path reported by `command -v node`.

Reload or restart your MCP client after saving its configuration. Regenerate the path if you move
this checkout. For a custom bridge port, add `--bridge-port 9801` when generating the configuration.

## 5. Check the connection

With onPC and the plugin running:

```bash
node scripts/bridge-cli.mjs ping
```

Then ask your MCP client to call `gma3_status` and list sequences. These are read-only checks.
`gma3_status` also reports `compatibility`: `qualified` or `target` for builds this server was checked
against (2.5.1.0, 2.5.1.1), `untested` or `unknown` otherwise, with warnings when the console's Lua or the
help files do not match the running version.
For updates or connection problems, see the [bridge guide](bridge.md).
