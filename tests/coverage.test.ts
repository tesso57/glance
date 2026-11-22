import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { formatTlcScope, summarizeConfig } from "../extensions/coverage.ts";

test("reports the complete configuration without guessing what was checked", () => {
  const config = `SPECIFICATION Spec
CONSTANTS
  SimulateWriteFailure = TRUE
  SimulateReadFailure = TRUE
INVARIANTS TypeOK Outcome
CONSTRAINT Bound
PROPERTY Live
`;
  const result = formatTlcScope(config);
  assert.ok(result.includes(config));
  assert.match(result, /Other values and conditions may be unexplored/);
  assert.match(result, /Consult the TLC result/);
  assert.doesNotMatch(result, /all conditions were checked/);
});

test("preserves unfamiliar syntax and safely encloses embedded code fences", () => {
  const config = 'CONSTANT Foo <- Other!Op\n\\* comment ` ```\nVIEW CustomView\n';
  const result = formatTlcScope(config);
  assert.ok(result.includes(config));
  assert.ok(result.includes("````text\n"));
  assert.ok(result.endsWith("````"));
});

test("reads config, reports missing files and marks oversized snapshots", async () => {
  const dir = await mkdtemp(join(tmpdir(), "glance-scope-"));
  try {
    assert.match(await summarizeConfig(dir), /Could not read the TLC configuration/);
    await mkdir(join(dir, ".glance"));
    const path = join(dir, ".glance", "Spec.cfg");
    await writeFile(path, "INIT Init\nNEXT Next\n");
    const normal = await summarizeConfig(dir);
    assert.match(normal, /INIT Init\nNEXT Next/);
    assert.doesNotMatch(normal, /first 64 KiB/);
    await writeFile(path, "x".repeat(64 * 1024 + 1));
    const large = await summarizeConfig(dir);
    assert.match(large, /Showing only the first 64 KiB/);
    assert.ok(large.length < 64 * 1024 + 1024);
  } finally { await rm(dir, { recursive: true, force: true }); }
});
