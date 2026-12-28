import fs from "node:fs";

/**
 * Create a symlink, or report that this account may not (Windows without Developer Mode or elevation answers EPERM).
 * Directory links use a junction on Windows, which needs no privilege. Tests that depend on a file link skip instead
 * of failing when it is not available.
 */
export function trySymlink(target: string, linkPath: string, kind: "file" | "dir" = "file"): boolean {
  try {
    fs.symlinkSync(target, linkPath, kind === "dir" && process.platform === "win32" ? "junction" : kind);
    return true;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "EPERM") return false;
    throw e;
  }
}

export const NO_SYMLINKS = "this account may not create symlinks (Windows without Developer Mode)";
