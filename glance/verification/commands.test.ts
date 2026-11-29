import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { readGlossary } from "./commands.ts";

test("glossary shows the explanation and clearly identifies missing or empty descriptions", async () => {
  const dir = await mkdtemp(join(tmpdir(), "glance-glossary-"));
  try {
    assert.match(await readGlossary(dir), /no definitions yet/);
    await mkdir(join(dir, ".glance"));
    await writeFile(join(dir, ".glance", "glossary.md"), " \n");
    assert.match(await readGlossary(dir), /is empty/);
    await writeFile(join(dir, ".glance", "glossary.md"), "### runArtifacts\n測定値の CSV と診断レポートを図中でひとまとめにしたもの。\n");
    assert.match(await readGlossary(dir), /測定値の CSV と診断レポートを図中でひとまとめにしたもの/);
  } finally { await rm(dir, { recursive: true, force: true }); }
});
