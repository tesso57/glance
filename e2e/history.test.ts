import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import test from "node:test";
import { createAgentSession, DefaultResourceLoader, SessionManager } from "@earendil-works/pi-coding-agent";
import { listRevisions } from "../glance/history/store.ts";
import { createFakeModel } from "./fake-model.fixture.ts";

test("Pi archives a pre-existing model and the finished pair when its agent edits both files", async t => {
  const cwd = await mkdtemp(join(tmpdir(), "glance-history-"));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  const dir = join(cwd, ".glance");
  await mkdir(dir);
  await writeFile(join(dir, "Spec.tla"), "first model");
  await writeFile(join(dir, "Spec.cfg"), "first config");
  const agentDir = join(cwd, "agent");
  const loader = new DefaultResourceLoader({
    cwd, agentDir, additionalExtensionPaths: [resolve("glance/index.ts")],
    noSkills: true, noPromptTemplates: true, noThemes: true, noContextFiles: true,
  });
  await loader.reload();
  const fake = createFakeModel([
    { content: [{ type: "text", text: "概要です。" }] },
    { content: [{ type: "toolCall", id: "spec", name: "write", arguments: { path: ".glance/Spec.tla", content: "new model" } }] },
    { content: [{ type: "toolCall", id: "cfg", name: "write", arguments: { path: ".glance/Spec.cfg", content: "new config" } }] },
    { content: [{ type: "text", text: "更新しました。" }] },
  ]);
  const {session} = await createAgentSession({
    cwd, agentDir, resourceLoader: loader, model: fake.model, sessionManager: SessionManager.inMemory(cwd), tools: ["write"],
  });
  try {
    session.modelRuntime.hasConfiguredAuth = () => true;
    session.agent.streamFunction = fake.stream;
    await session.prompt("モデルを説明して");
    assert.deepEqual(await listRevisions(cwd), []);
    await session.prompt("モデルと設定を更新して");
    assert.equal(await readFile(join(dir, "Spec.cfg"), "utf8"), "new config");
    assert.deepEqual((await listRevisions(cwd)).map(e => e.id), ["v1", "v2"]);
    assert.equal(await readFile(join(dir, "history/v1/Spec.tla"), "utf8"), "first model");
    assert.equal(await readFile(join(dir, "history/v1/Spec.cfg"), "utf8"), "first config");
    assert.equal(await readFile(join(dir, "history/v2/Spec.tla"), "utf8"), "new model");
    assert.equal(await readFile(join(dir, "history/v2/Spec.cfg"), "utf8"), "new config");
    await session.prompt("/glance history");
    const shown = session.messages.find(m => m.role === "custom" && m.customType === "glance-history");
    assert.ok(shown && shown.role === "custom");
    assert.match(String(shown.content), /v2 .*Spec\.tla, Spec\.cfg/);
  } finally { session.dispose(); }
});
