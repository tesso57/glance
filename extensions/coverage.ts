import { open } from "node:fs/promises";
import { join } from "node:path";

const MAX_CONFIG_BYTES = 64 * 1024;

export function formatTlcScope(config: string, truncated = false): string {
  let longestRun = 0;
  for (const match of config.matchAll(/`+/g)) longestRun = Math.max(longestRun, match[0].length);
  const fence = "`".repeat(Math.max(3, longestRun + 1));
  const body = config || "(empty configuration file)";
  return [
    "TLC configuration (contents of Spec.cfg):",
    "The model and configuration determine the properties, constants, and exploration bounds. Consult the TLC result to see whether the check ran and finished. Other values and conditions may be unexplored.",
    "This configuration was read for display. If the file changed during the run, TLC may have read a different version.",
    "",
    `${fence}text`,
    body,
    fence,
    ...(truncated ? ["[Showing only the first 64 KiB of the configuration. Check the file for the remainder.]"] : []),
  ].join("\n");
}

export async function summarizeConfig(cwd: string): Promise<string> {
  const path = join(cwd, ".glance", "Spec.cfg");
  try {
    const file = await open(path, "r");
    try {
      const buffer = Buffer.alloc(MAX_CONFIG_BYTES + 1);
      let total = 0;
      while (total < buffer.length) {
        const { bytesRead } = await file.read(buffer, total, buffer.length - total, null);
        if (!bytesRead) break;
        total += bytesRead;
      }
      return formatTlcScope(buffer.subarray(0, Math.min(total, MAX_CONFIG_BYTES)).toString("utf8"), total > MAX_CONFIG_BYTES);
    } finally {
      await file.close();
    }
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    return `Could not read the TLC configuration: ${path}\n${detail}\nThe scope of the check is unknown.`;
  }
}
