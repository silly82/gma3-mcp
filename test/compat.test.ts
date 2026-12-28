import { test } from "node:test";
import assert from "node:assert/strict";
import { compatibility, KNOWN_BUILDS } from "../src/compat.js";

test("compat: the 2.5.1.0 baseline is qualified and 2.5.1.1 is the target", () => {
  assert.equal(compatibility("2.5.1.0", "Lua 5.5", "2.5.1").state, "qualified");
  const r = compatibility("2.5.1.1", "Lua 5.5", "2.5.1");
  assert.equal(r.state, "target");
  assert.deepEqual(r.warnings, []);
  assert.ok(KNOWN_BUILDS["2.5.1.1"]);
});

test("compat: a later 2.5 build is untested, another release line unknown, no version unknown", () => {
  assert.equal(compatibility("2.5.2.0").state, "untested");
  assert.equal(compatibility("2.6.0.0").state, "unknown");
  assert.equal(compatibility(undefined).state, "unknown");
  assert.equal(compatibility("garbage").version, null);
});

test("compat: warns about a Lua other than 5.5 on 2.5 and about help files from another version", () => {
  const r = compatibility("2.5.1.1", "Lua 5.4", "2.3.0");
  assert.equal(r.warnings.length, 2);
  assert.match(r.warnings[0], /Lua 5\.5/);
  assert.match(r.warnings[1], /help files are from 2\.3\.0/);
  assert.deepEqual(compatibility("2.3.0.2", "Lua 5.4", "2.3.0").warnings, []);
});
