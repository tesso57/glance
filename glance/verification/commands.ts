import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { ExtensionAPI, ExtensionCommandContext } from "@earendil-works/pi-coding-agent";
import { summarizeConfig } from "./coverage.ts";
import { dotToMermaid, projectDot } from "./graph.ts";
import { runTlc, type TlcTrace } from "./tlc.ts";
import { traceToMermaid } from "./trace-chart.ts";

function formatTrace(trace?: TlcTrace): string {
  if (!trace) return "";
  try {
    return `\n\nTLC counterexample path (behavior in the model; check against the implementation):\n\n\`\`\`mermaid\n${traceToMermaid(trace)}\n\`\`\``;
  } catch (error) {
    return `\n\nCould not generate the counterexample diagram: ${error instanceof Error ? error.message : String(error)}`;
  }
}

export async function readGlossary(cwd: string): Promise<string> {
  const path = join(cwd, ".glance", "glossary.md");
  try {
    const content = (await readFile(path, "utf8")).trim();
    return content ? `Diagram glossary (definitions supplied by the model author; check their meaning and evidence):\n\n${content}` : "Diagram glossary: no definitions yet (glossary.md is empty).";
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return "Diagram glossary: no definitions yet (.glance/glossary.md is missing).";
    return `Could not read the diagram glossary: ${error instanceof Error ? error.message : String(error)}`;
  }
}

export async function checkModel(pi: ExtensionAPI, ctx: ExtensionCommandContext) {
  if (!ctx.isIdle()) {
    ctx.ui.notify("Wait for the agent to finish before running the model checker.", "warning");
    return;
  }
  const result = await runTlc(ctx.cwd);
  const scope = await summarizeConfig(ctx.cwd);
  pi.sendMessage({ customType: "glance-check", content: `${result.text}\n\n${scope}${formatTrace(result.trace)}`, display: true });
}

export async function chartModel(pi: ExtensionAPI, ctx: ExtensionCommandContext, args: string) {
  const match = /^(?:--by\s+([A-Za-z_][A-Za-z0-9_]*(?:,[A-Za-z_][A-Za-z0-9_]*)*))?$/.exec(args);
  if (!match) {
    ctx.ui.notify("Usage: /glance chart [--by phase,agent]", "error");
    return;
  }
  if (!ctx.isIdle()) {
    ctx.ui.notify("Wait for the agent to finish before generating a state diagram.", "warning");
    return;
  }

  const result = await runTlc(ctx.cwd, { graph: true });
  let chart = "\n\nTLC did not produce a state graph.";
  if (result.dot) {
    try {
      const grouped = match[1] ? projectDot(result.dot, match[1].split(",")) : undefined;
      const heading = result.complete ? "Graph of the completed exploration" : "Partial graph from an incomplete exploration";
      const mermaid = grouped?.mermaid ?? dotToMermaid(result.dot);
      chart = `\n\n${heading}:\n\n\`\`\`mermaid\n${mermaid}\n\`\`\`\n\n${await readGlossary(ctx.cwd)}${grouped ? `\n\n${grouped.details}` : ""}`;
    } catch (error) {
      chart = `\n\nCould not generate the diagram: ${String(error)}`;
    }
  }
  const scope = await summarizeConfig(ctx.cwd);
  pi.sendMessage({ customType: "glance-chart", content: `${result.text}\n\n${scope}${chart}${formatTrace(result.trace)}`, display: true });
}
