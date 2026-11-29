import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { ExtensionAPI, ExtensionCommandContext } from "@earendil-works/pi-coding-agent";
import { readModel, recordModel } from "../history/store.ts";
import { sendPrompt } from "../lib/pi/prompt.ts";
import { GUIDANCE, REVIEW_GUIDANCE } from "./guidance.ts";

function makePrompt(subject: string): string {
  return `${GUIDANCE}

Subject specified by the user:
${subject}

Model this subject, summarize the result in the conversation, and ask one design question to explore next. Edit only the design documents in .glance/. Leave application code untouched.`;
}

export function compareBaseline(pi: ExtensionAPI, ctx: ExtensionCommandContext) {
  sendPrompt(pi, ctx, "Compare .glance/baseline.md and .glance/model.md in read-only mode. Explain changes to states, actions, transitions, and intended properties. Do not modify files. Report missing files and only describe differences supported by the documents.");
}

export function reviewModel(pi: ExtensionAPI, ctx: ExtensionCommandContext, instructions: string) {
  sendPrompt(pi, ctx, `${GUIDANCE}\n${REVIEW_GUIDANCE}\nAdditional user instructions: ${instructions || "None"}`);
}

export async function showDiagram(pi: ExtensionAPI, ctx: ExtensionCommandContext, kind: "model" | "dependencies") {
  try {
    const content = await readFile(join(ctx.cwd, ".glance", `${kind}.md`), "utf8");
    pi.sendMessage({ customType: `glance-${kind}`, content, display: true });
  } catch (error) {
    const isDependencies = kind === "dependencies";
    if (isDependencies && (error as NodeJS.ErrnoException).code === "ENOENT") {
      ctx.ui.notify("No dependency diagram yet. Use /glance with a subject to request one.", "info");
      return;
    }
    const detail = error instanceof Error ? error.message : String(error);
    ctx.ui.notify(`${isDependencies ? "Dependency diagram" : "Model"} could not be read: ${detail}`, "error");
  }
}

export async function requestModel(pi: ExtensionAPI, ctx: ExtensionCommandContext, subject: string) {
  if (!subject && ctx.hasUI) {
    subject = (await ctx.ui.input("glance: What would you like to model?", "Example: Design a new to-do list"))?.trim() ?? "";
  }
  if (!subject) {
    ctx.ui.notify("Specify a subject. Example: /glance Design a to-do list", "info");
    return;
  }
  if (ctx.isIdle()) {
    try {
      const current = await readModel(ctx.cwd);
      if (current) await recordModel(ctx.cwd, current);
    } catch (error) {
      ctx.ui.notify(`Could not save the model before editing: ${String(error)}`, "error");
      return;
    }
  }
  sendPrompt(pi, ctx, makePrompt(subject));
}
