import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { constants } from "node:fs";
import { lstat, mkdir, mkdtemp, open, readFile, readdir, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";
import { modelFiles, Revision, revisionIdPattern, type Model } from "./model.ts";

const git = promisify(execFile);

function errno(error: unknown): string | undefined {
  return (error as NodeJS.ErrnoException)?.code;
}

async function directoryExists(path: string): Promise<boolean> {
  try {
    if (!(await lstat(path)).isDirectory()) throw new Error(`Cannot use this path as a history directory: ${path}`);
    return true;
  } catch (error) {
    if (errno(error) === "ENOENT") return false;
    throw error;
  }
}

export async function readModel(cwd: string): Promise<Model | undefined> {
  const dir = join(cwd, ".glance");
  if (!await directoryExists(dir)) return;
  const stats = () => Promise.all(modelFiles.map(name => lstat(join(dir, name), { bigint: true })));
  try {
    const before = await stats();
    if (!before.every(file => file.isFile())) throw new Error("History requires Spec.tla and Spec.cfg to be regular files.");
    const [spec, config] = await Promise.all(modelFiles.map(async name => {
      const file = await open(join(dir, name), constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
      try { return await file.readFile(); } finally { await file.close(); }
    }));
    const after = await stats();
    if (after.some((file, i) => file.dev !== before[i].dev || file.ino !== before[i].ino || file.ctimeNs !== before[i].ctimeNs)) {
      throw new Error("The model changed while it was being read. Run /glance save after editing.");
    }
    const hash = (data: Buffer) => createHash("sha256").update(data).digest("hex");
    return { spec, config, sha256: { "Spec.tla": hash(spec), "Spec.cfg": hash(config) } };
  } catch (error) {
    if (errno(error) === "ENOENT") return;
    throw error;
  }
}

export function sameModel(a: Model | undefined, b: Model | undefined): boolean {
  return modelFiles.every(name => a?.sha256[name] === b?.sha256[name]);
}

const readBatchSize = 8;

async function revisionIds(dir: string): Promise<string[]> {
  if (!await directoryExists(dir)) return [];
  const ids: string[] = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (!revisionIdPattern.test(entry.name)) continue;
    if (!entry.isDirectory() || !Number.isSafeInteger(Number(entry.name.slice(1)))) {
      throw new Error(`Could not read history revision: ${entry.name}`);
    }
    ids.push(entry.name);
  }
  return ids.sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
}

async function readRevision(dir: string, id: string): Promise<Revision> {
  const path = join(dir, id, "metadata.json");
  const revision = Revision.safeParse(JSON.parse(await readFile(path, "utf8")));
  if (!revision.success || revision.data.id !== id) {
    throw new Error(`Could not read history metadata: ${path}`);
  }
  return revision.data;
}

export async function listRevisions(cwd: string): Promise<Revision[]> {
  const dir = join(cwd, ".glance", "history");
  const ids = await revisionIds(dir);
  const revisions: Revision[] = [];
  for (let offset = 0; offset < ids.length; offset += readBatchSize) {
    const batch = ids.slice(offset, offset + readBatchSize);
    const results = await Promise.allSettled(batch.map(id => readRevision(dir, id)));
    for (const result of results) {
      if (result.status === "rejected") throw result.reason;
      revisions.push(result.value);
    }
  }
  return revisions;
}

async function workspaceHead(cwd: string): Promise<string | null> {
  try {
    const { stdout } = await git("git", ["rev-parse", "--verify", "HEAD"], { cwd, timeout: 2000 });
    return stdout.trim();
  } catch { return null; }
}

export async function recordModel(cwd: string, model: Model, reuseEarlier = false): Promise<Revision> {
  const parent = join(cwd, ".glance");
  if (!await directoryExists(parent)) throw new Error("Could not find .glance.");
  const dir = join(parent, "history");
  await mkdir(dir, { recursive: true });
  for (;;) {
    const ids = await revisionIds(dir);
    const last = ids.at(-1);
    for (const id of reuseEarlier ? ids.toReversed() : last ? [last] : []) {
      const saved = await readRevision(dir, id);
      if (modelFiles.every(name => saved.sha256[name] === model.sha256[name])) return saved;
    }
    const id = `v${last ? Number(last.slice(1)) + 1 : 1}`;
    const meta: Revision = { id, addedAt: new Date().toISOString(), sha256: model.sha256, workspaceHead: await workspaceHead(cwd) };
    const temp = await mkdtemp(join(dir, ".pending-"));
    try {
      await writeFile(join(temp, "Spec.tla"), model.spec);
      await writeFile(join(temp, "Spec.cfg"), model.config);
      await writeFile(join(temp, "metadata.json"), JSON.stringify(meta, null, 2) + "\n");
      try { await rename(temp, join(dir, id)); }
      catch (error) {
        if (errno(error) === "EEXIST" || errno(error) === "ENOTEMPTY") continue;
        throw error;
      }
      return meta;
    } finally { await rm(temp, { recursive: true, force: true }); }
  }
}
