import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { DefaultResourceLoader, loadSkillsFromDir } from "@earendil-works/pi-coding-agent";

test("Pi discovers the packaged glance skill", () => {
  const result = loadSkillsFromDir({ dir: resolve("skills"), source: "glance" });
  assert.deepEqual(result.diagnostics, []);
  assert.equal(result.skills.find(skill => skill.name === "glance")?.filePath, resolve("skills/glance/SKILL.md"));
});

test("Pi and both CLIs load from the installed glance package", async t => {
  const dir = await mkdtemp(join(tmpdir(), "glance-package-test-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const root = fileURLToPath(new URL("../", import.meta.url));
  const npmCli = process.env.npm_execpath;
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.toLowerCase().startsWith("npm_config_")));
  Object.assign(env, {
    npm_config_cache: join(dir, "cache"),
    npm_config_userconfig: join(dir, "user.npmrc"),
    npm_config_globalconfig: join(dir, "global.npmrc"),
  });
  const npm = (args: string[], cwd: string) => npmCli
    ? execFileSync(process.execPath, [npmCli, ...args], { cwd, env, encoding: "utf8" })
    : execFileSync(process.platform === "win32" ? "npm.cmd" : "npm", args, { cwd, env, encoding: "utf8", shell: process.platform === "win32" });

  const archives = JSON.parse(npm([
    "pack", "--ignore-scripts", "--json", "--pack-destination", dir, ".",
    resolve(root, "node_modules/jiti"), resolve(root, "node_modules/zod"),
  ], root)) as { name: string; filename: string }[];
  const glance = archives.find(archive => archive.name === "pi-glance");
  const jiti = archives.find(archive => archive.name === "jiti");
  const zod = archives.find(archive => archive.name === "zod");
  assert.ok(glance && jiti && zod);

  const project = join(dir, "project");
  await mkdir(project);
  await writeFile(join(project, "package.json"), JSON.stringify({
    name: "glance-package-fixture",
    private: true,
    dependencies: { "pi-glance": pathToFileURL(join(dir, glance.filename)).href },
    overrides: {
      jiti: pathToFileURL(join(dir, jiti.filename)).href,
      zod: pathToFileURL(join(dir, zod.filename)).href,
    },
  }));
  npm(["install", "--offline", "--ignore-scripts", "--no-audit", "--no-fund", "--legacy-peer-deps"], project);

  const packageDir = join(project, "node_modules/pi-glance");
  const manifest = JSON.parse(await readFile(join(packageDir, "package.json"), "utf8")) as { pi: { extensions: string[] } };
  const loader = new DefaultResourceLoader({
    cwd: project,
    agentDir: join(dir, "agent"),
    additionalExtensionPaths: manifest.pi.extensions.map(entry => resolve(packageDir, entry)),
    noSkills: true,
    noPromptTemplates: true,
    noThemes: true,
    noContextFiles: true,
  });
  await loader.reload();
  const result = loader.getExtensions();
  assert.deepEqual(result.errors, []);
  assert.ok(result.extensions.some(extension => extension.commands.has("glance")), "Pi did not register /glance");

  const schema = JSON.parse(execFileSync(process.execPath, [join(packageDir, "scripts/overview.mjs"), "--schema"], {
    cwd: project, encoding: "utf8",
  }));
  assert.equal(schema.properties.schemaVersion.const, 1);

  const setup = spawnSync(process.execPath, [join(packageDir, "scripts/install-tlc.mjs")], {
    cwd: project, encoding: "utf8", env: { ...env, XDG_CACHE_HOME: "relative-cache" },
  });
  assert.equal(setup.status, 1);
  assert.match(setup.stderr, /XDG_CACHE_HOME must be an absolute path/);
});
