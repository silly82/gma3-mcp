# RQ-2511: re-qualification on grandMA3 onPC 2.5.1.1 (macOS and Windows)

Evidence for the 2.5.1.1 entry in [compatibility.md](../compatibility.md). Release notes: grandMA3 2.5, 2026-10-07
(2.5.1.1 is a bug-fix release over 2.5.1.0: session fixes for timecode recording, Select/SelectFixtures and Call on
executors, MIDI notes, bitmap deletion in data pools other than 1, data pool paths on executor labels).

- **Date:** 2026-12-28
- **macOS:** Darwin 27.4 (macOS 27), `grandMA3 onPC 2.5.1.1.app`, show `mcp_test_load_start` (scratch copy of a real
  rig), bridge 0.47.0 with Lua on, branch `feat/gma3-2.5.1.1`
- **Windows:** Windows 11 Pro 10.0.26300, onPC 2.5.1.1 installed in `C:\Program Files\MALightingTechnology\gma3_2.5.1`
  (onPC not running; no console interaction), Node 26.12.1, no Lua interpreter

## Read-only facts (`scripts/probe-2511.mjs`)

| Check | Result |
| --- | --- |
| `BuildDetails().BigVersion` | `2.5.1.1` (the folder stays `gma3_2.5.1`, so the help files read as 2.5.1) |
| `_VERSION` | `Lua 5.5` |
| `Sequence:IsRunningPlayback()` / `HasActivePlayback()` | both present, both answer booleans; the bridge reads `IsRunningPlayback` first since 0.47.0 |
| DataPool children 1–16 | Worlds, Filters, GeneratorTypes, **Shapes (4)**, PresetPools, Groups, Sequences, Plugins, Macros, Quickeys, MAtricks, Configurations, Pages, Layouts, Timecodes, Timers: Shapes moved from 16 to 4 as the release notes say; the tools address pools by name, not by number |

## Bridge update inside onPC

`Plugin "gma3_mcp_bridge" "stop"`, `Delete Plugin 1 /NoConfirmation`, `Import Plugin Library "gma3_mcp_bridge.xml" At
Plugin 1`, `ReloadAllPlugins`, `Plugin "gma3_mcp_bridge" "lua"` as lines of one macro (990 "mcp bridge update", Wait 1 s
each), started through the running bridge with `Go+ Macro 990`: 0.45.0 → 0.47.0 in about 10 s, the macro survives the
bridge restart because it runs on the console, not in the plugin.

## Live tests (macOS)

Fixture mapping for this rig: `GMA3_LIVE_RECIPE_FIXTURES` / `GMA3_LIVE_PHASER_PARS` 701–704 (Impression X4S),
`GMA3_LIVE_PHASER_MOVERS` 705–708, presets 4.2 / 4.7 / 1.1.

| Test | Result |
| --- | --- |
| SB-05 recipes (`test/live/recipes.live.ts`) | **pass** (lines, auto-cook, coverage, cook options, references) |
| SB-04 phasers (`test/live/phasers.live.ts`) | templates, phase distribution, preset steps and grouped wings **pass**; the refusal step fails only because the stand-in "pars" have Pan/Tilt (the test expects the pan_tilt template to be refused on fixtures without them) |
| Fixtures with both FID and CID (Studio COB FC 801–808, CID 40–47) | the tools report them as `Channel 40`…, so tests that compare by FID fail with them: a test-fixture choice, not a 2.5.1.1 change |

## Phaser recipe lines (input for the recipe tools)

`Append("PhaserRecipe")` on a preset (Preset 23.961, created and deleted) adds a line of class **PhaserRecipe** next to
StandardRecipe lines. Its properties on 2.5.1.1 (display role):

- **references:** `SELECTION`, `PRESET`, `MATRICKS`, `FILTER`, `GENERATOR`, `VALUES`, `SHAPE`;
- **settings:** `ENABLED`, `LOCK`, `TAGS`, `NAME`, `SELECTIONMODE`, `SELECTIONFROMVALUE`, the full MAtricks set
  (`X`…`ZWIDTH`, `XSHUFFLE`…, `FADEFROMX`…`PHASETOZ`, `SPEEDMASTEROVERRIDE`);
- **timing per axis:** `SPEEDX/Y/Z` (default `60.00 BPM`), `PHASEX/Y/Z`, `FADEX/Y/Z`, `DELAYX/Y/Z`, `MEASURE`;
- **playback:** `PLAYBACKNSHOT`, `PLAYBACKNSHOTVALUE`, `PLAYBACKNSHOTSTAY`, `PLAYBACKDIRECTION` (Forward),
  `PLAYBACKADAPTIVEMEASURE`, `PLAYBACKADAPTIVEWIDTH`, `PLAYBACKXYROTATION`;
- **phaser playback of the preset:** `PHASERSPEEDMASTER`, `PHASERSPEEDSCALE`, `PHASERSYNC`, `PHASERDELAYTOPHASE`
  (the 2.5 renames "Phaser Speedmaster" / "Phaser Scale");
- **status:** `FAILEDCOOKEDPART` (`Matricks` on a fresh line), `EMPTYLASTCOOKING`;
- **children:** `PhaserRecipeSteps` with one `PhaserRecipeStep` per step (two on a new line) and a
  `PhaserRecipeGroupedByFilterAttributeFake` helper.

Not yet probed: writing these properties with `set`, assigning a shape or step presets to a line, Link Steps (not a
line property; expected on the steps), and the cook result of a phaser line. These are the next steps for editing
phaser recipe lines with `gma3_edit_recipe`.

## Windows (no console interaction)

Branch at c835fef: `npm ci`, build and `npm test` pass (934 tests: 917 pass, 0 fail, 17 skipped: 12 need Lua, 5 need
symlink rights). `npm run install-plugin` installs all five files to
`C:\ProgramData\MALightingTechnology\gma3_library\datapools\plugins`, byte-identical to the checkout; the module
pins in `plugin/modules.lock.json` match (LF checkout through `.gitattributes`). The server's default help folder
resolves to `C:\ProgramData\MALightingTechnology\gma3_2.5.1\shared\language\HTML`. The first run (before the fixes)
found a misleading port-in-use message (Windows reports EACCES), CRLF plugin files and non-portable tests.
Live console tests on Windows are still open.
