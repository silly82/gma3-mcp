/**
 * Which grandMA3 software builds this server was checked against (docs/compatibility.md). gma3_status compares the
 * console's BuildDetails().BigVersion with this list, so a client sees at once whether it runs on a recorded build.
 *
 *   qualified  live probe records exist for this build (docs/probes)
 *   target     the build this revision is written for; its live re-qualification is recorded in docs/compatibility.md
 *   untested   same major.minor as a known build, but no record: expect the same behaviour, verify before a show
 *   unknown    another release line (or no version read): structured tools may hit changed console behaviour
 */

export type CompatState = "qualified" | "target" | "untested" | "unknown";

export const KNOWN_BUILDS: Record<string, { state: "qualified" | "target"; note: string }> = {
  "2.5.1.0": { state: "qualified", note: "macOS probe baseline (KB-01..KB-28, SB-*, SU-*); Windows KB-01 only" },
  "2.5.1.1": { state: "target", note: "bug-fix release over 2.5.1.0; live re-qualification recorded in docs/compatibility.md" },
};

/** The console's Lua since grandMA3 2.5 (release notes 2.5: Lua core updated to 5.5.0). */
export const EXPECTED_LUA = "Lua 5.5";

export interface CompatReport {
  state: CompatState;
  version: string | null;
  note: string;
  warnings: string[];
}

function parts(v: string): number[] {
  return v.split(".").map((p) => Number.parseInt(p, 10)).filter((n) => Number.isFinite(n));
}

/**
 * Compare a console build (and optionally its Lua version and the help files' version) with the known builds.
 * Pure: no I/O, so gma3_status and the tests share it.
 */
export function compatibility(version: unknown, luaVersion?: unknown, helpVersion?: string | null): CompatReport {
  const warnings: string[] = [];
  const v = typeof version === "string" && /^\d+(\.\d+)+$/.test(version.trim()) ? version.trim() : null;
  let state: CompatState = "unknown";
  let note = "the console did not report its software version";
  if (v) {
    const known = KNOWN_BUILDS[v];
    if (known) {
      state = known.state;
      note = known.note;
    } else {
      const [maj, min] = parts(v);
      const line = Object.keys(KNOWN_BUILDS).some((k) => {
        const [a, b] = parts(k);
        return a === maj && b === min;
      });
      state = line ? "untested" : "unknown";
      note = line
        ? `${v} is in a known release line (${maj}.${min}) but has no probe record; verify on a disposable show before relying on it`
        : `${v} is outside the release lines this server was checked against (${Object.keys(KNOWN_BUILDS).join(", ")})`;
    }
  }
  if (typeof luaVersion === "string" && v && parts(v)[0] === 2 && parts(v)[1] >= 5 && !luaVersion.startsWith(EXPECTED_LUA)) {
    warnings.push(`the console reports ${luaVersion}; grandMA3 2.5 ships ${EXPECTED_LUA}`);
  }
  if (v && helpVersion) {
    const hv = parts(helpVersion);
    const cv = parts(v);
    if (hv[0] !== cv[0] || hv[1] !== cv[1] || (hv.length > 2 && hv[2] !== cv[2])) {
      warnings.push(`the help files are from ${helpVersion}, the console runs ${v}: gma3_help may describe another version (point GMA3_HELP_DIR at the help of the running version)`);
    }
  }
  return { state, version: v, note, warnings };
}
