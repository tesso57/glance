import { createHash } from "node:crypto";
import { createReadStream, readFileSync } from "node:fs";
import { access } from "node:fs/promises";
import { homedir } from "node:os";
import { isAbsolute, join, resolve } from "node:path";
import { z } from "zod";

const TlcLock = z.strictObject({
  version: z.string().min(1),
  url: z.url({ protocol: /^https$/ }),
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
});
export type TlcJar = { path: string; source: "override" | "cache" };
export const TLC_LOCK = TlcLock.parse(JSON.parse(readFileSync(new URL("./tlc-lock.json", import.meta.url), "utf8")));

export function tlcCachePath(env: NodeJS.ProcessEnv = process.env): string {
  const base = env.XDG_CACHE_HOME?.trim() || join(homedir(), ".cache");
  if (!isAbsolute(base)) throw new Error("XDG_CACHE_HOME must be an absolute path");
  return join(base, "glance", "tlc", TLC_LOCK.version, "tla2tools.jar");
}

export async function sha256File(path: string): Promise<string> {
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(path)) hash.update(chunk);
  return hash.digest("hex");
}

export async function verifyJar(path: string, expected = TLC_LOCK.sha256): Promise<void> {
  const actual = await sha256File(path);
  if (actual !== expected) throw new Error(`TLC JAR SHA-256 mismatch: ${path} (expected ${expected}, got ${actual})`);
}

export async function resolveTlcJar(cwd: string, env: NodeJS.ProcessEnv = process.env): Promise<TlcJar> {
  const override = env.GLANCE_TLA2TOOLS_JAR?.trim();
  const path = override ? resolve(cwd, override) : tlcCachePath(env);
  try { await access(path); }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      throw new Error(override ? `The specified TLC JAR is missing: ${path}` : `The pinned TLC JAR is missing: ${path}. Run the installer.`);
    }
    throw error;
  }
  return { path, source: override ? "override" : "cache" };
}
