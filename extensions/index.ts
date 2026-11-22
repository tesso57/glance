import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { ExtensionAPI, ExtensionCommandContext } from "@earendil-works/pi-coding-agent";
import { runTlc } from "./tlc.ts";
import { GUIDANCE, REVIEW_GUIDANCE } from "./guidance.ts";
import { dotToMermaid, projectDot } from "./graph.ts";
import { summarizeConfig } from "./coverage.ts";
import { traceToMermaid } from "./trace-chart.ts";
import type { TlcTrace } from "./tlc.ts";
import { describeHistory, listRevisions, readModel, recordModel, sameModel } from "./history.ts";
import { generateOverview } from "./overview/render.ts";

export function formatTrace(trace?: TlcTrace): string {
  if (!trace) return "";
  try {
    return `\n\nTLC counterexample path (behavior in the model; check against the implementation):\n\n\`\`\`mermaid\n${traceToMermaid(trace)}\n\`\`\``;
  } catch (error) {
    return `\n\nCould not generate the counterexample diagram: ${error instanceof Error ? error.message : String(error)}`;
  }
}

export function makePrompt(subject: string): string {
  return `${GUIDANCE}

Subject specified by the user:
${subject}

Model this subject, summarize the result in the conversation, and ask one design question to explore next. Edit only the design documents in .glance/. Leave application code untouched.`;
}

function sendPrompt(pi: ExtensionAPI, ctx: ExtensionCommandContext, prompt: string) {
  pi.sendUserMessage(prompt, ctx.isIdle() ? undefined : { deliverAs: "followUp" });
}

export async function readGlossary(cwd: string): Promise<string> {
  const path = join(cwd, ".glance", "glossary.md");
  try {
    const content = await readFile(path, "utf8");
    return content.trim() ? `Diagram glossary (definitions supplied by the model author; check their meaning and evidence):\n\n${content.trim()}` : "Diagram glossary: no definitions yet (glossary.md is empty).";
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return "Diagram glossary: no definitions yet (.glance/glossary.md is missing).";
    return `Could not read the diagram glossary: ${error instanceof Error ? error.message : String(error)}`;
  }
}

export default function (pi: ExtensionAPI) {
  let before: { cwd: string; model: Awaited<ReturnType<typeof readModel>> } | undefined;
  pi.on("before_agent_start", async (_event, ctx) => {
    before = undefined;
    try { before = { cwd: ctx.cwd, model: await readModel(ctx.cwd) }; }
    catch (error) { ctx.ui.notify(`Could not read the model before editing: ${String(error)}`, "warning"); }
  });
  pi.on("agent_settled", async (_event, ctx) => {
    const start = before;
    before = undefined;
    if (!start || start.cwd !== ctx.cwd) return;
    try {
      const current = await readModel(ctx.cwd);
      if (!current || sameModel(start.model, current)) return;
      if (start.model) await recordModel(ctx.cwd, start.model, true);
      const revision = await recordModel(ctx.cwd, current);
      ctx.ui.notify(`Saved model revision ${revision.id}`, "info");
    } catch (error) { ctx.ui.notify(`Could not save model history: ${String(error)}`, "error"); }
  });

  pi.registerCommand("glance", {
    description: "Model software states, check and chart them, or generate an offline web overview",
    handler: async (args, ctx) => {
      let subject = args.trim();
      if (subject === "overview init") {
        sendPrompt(pi, ctx, `${GUIDANCE}\nPrepare the web overview input. Read references/overview.md in the skill and create or update overview.json from the diagrams and evidence in the subject's .glance/ directory. Use the standard generator to produce the HTML and report the output path.`);
        return;
      }
      if (subject === "overview") {
        if (!ctx.isIdle()) {
          ctx.ui.notify("Wait for the agent to finish editing before generating the web overview.", "warning");
          return;
        }
        try {
          const path = await generateOverview(ctx.cwd);
          pi.sendMessage({ customType: "glance-overview", content: `Web overview generated. Open this file in your browser.\n\n${path}`, display: true });
        } catch (error) { ctx.ui.notify(`Could not generate the web overview. ${(error as Error).message}`, "error"); }
        return;
      }
      if (subject === "save") {
        if (!ctx.isIdle()) {
          ctx.ui.notify("Wait for model edits to finish before saving.", "warning");
          return;
        }
        try {
          const model = await readModel(ctx.cwd);
          if (!model) {
            ctx.ui.notify("Saving requires both .glance/Spec.tla and .glance/Spec.cfg.", "warning");
            return;
          }
          const revision = await recordModel(ctx.cwd, model);
          ctx.ui.notify(`Current model revision: ${revision.id} (saved ${revision.addedAt}).`, "info");
        } catch (error) { ctx.ui.notify(`Could not save model history: ${String(error)}`, "error"); }
        return;
      }
      if (subject === "history") {
        try {
          pi.sendMessage({ customType: "glance-history", content: describeHistory(await listRevisions(ctx.cwd)), display: true });
        } catch (error) { ctx.ui.notify(`Could not read model history: ${String(error)}`, "error"); }
        return;
      }
      if (subject === "show" || subject === "deps") {
        const isDeps = subject === "deps";
        const file = isDeps ? "dependencies.md" : "model.md";
        try {
          const content = await readFile(join(ctx.cwd, ".glance", file), "utf8");
          pi.sendMessage({ customType: isDeps ? "glance-dependencies" : "glance-model", content, display: true });
        } catch (error) {
          if (isDeps && (error as NodeJS.ErrnoException).code === "ENOENT") {
            ctx.ui.notify("No dependency diagram yet. Use /glance with a subject to request one.", "info");
            return;
          }
          const detail = error instanceof Error ? error.message : String(error);
          ctx.ui.notify(`${isDeps ? "Dependency diagram" : "Model"} could not be read: ${detail}`, "error");
        }
        return;
      }
      if (subject === "diff") {
        sendPrompt(pi, ctx, `Compare .glance/baseline.md and .glance/model.md in read-only mode. Explain changes to states, actions, transitions, and intended properties. Do not modify files. Report missing files and only describe differences supported by the documents.`);
        return;
      }
      if (/^diff\s/.test(subject)) {
        const id = subject.slice(4).trim();
        if (!/^v[1-9][0-9]*$/.test(id)) {
          ctx.ui.notify("Usage: /glance diff v1 (list revisions with /glance history)", "error");
          return;
        }
        try {
          if (!(await listRevisions(ctx.cwd)).some(item => item.id === id)) {
            ctx.ui.notify(`Revision ${id} is missing from model history.`, "error");
            return;
          }
          sendPrompt(pi, ctx, `Compare Spec.tla and Spec.cfg in .glance/history/${id}/ with the current .glance/Spec.tla and Spec.cfg in read-only mode. Distinguish changes to model states, transitions, and properties from exploration bounds changed by configuration alone. Report missing files.`);
        } catch (error) { ctx.ui.notify(`Could not read model history: ${String(error)}`, "error"); }
        return;
      }
      if (subject === "review" || subject.startsWith("review ")) {
        sendPrompt(pi, ctx, `${GUIDANCE}\n${REVIEW_GUIDANCE}\nAdditional user instructions: ${subject.slice(6).trim() || "None"}`);
        return;
      }
      if (subject === "chart" || subject.startsWith("chart ")) {
        const chartArgs = subject.slice(5).trim();
        const match = /^(?:--by\s+([A-Za-z_][A-Za-z0-9_]*(?:,[A-Za-z_][A-Za-z0-9_]*)*))?$/.exec(chartArgs);
        if (!match) {
          ctx.ui.notify("Usage: /glance chart [--by phase,agent]", "error");
          return;
        }
        if (!ctx.isIdle()) {
          ctx.ui.notify("Wait for the agent to finish before generating a state diagram.", "warning");
          return;
        }
        const result = await runTlc(ctx.cwd, { graph: true });
        let chart = "";
        if (result.dot) {
          try {
            const grouped = match[1] ? projectDot(result.dot, match[1].split(",")) : undefined;
            chart = `\n\n${result.complete ? "Graph of the completed exploration" : "Partial graph from an incomplete exploration"}:\n\n\`\`\`mermaid\n${grouped?.mermaid ?? dotToMermaid(result.dot)}\n\`\`\`\n\n${await readGlossary(ctx.cwd)}${grouped ? `\n\n${grouped.details}` : ""}`;
          }
          catch (error) { chart = `\n\nCould not generate the diagram: ${String(error)}`; }
        } else chart = "\n\nTLC did not produce a state graph.";
        const scope = await summarizeConfig(ctx.cwd);
        pi.sendMessage({ customType: "glance-chart", content: `${result.text}\n\n${scope}${chart}${formatTrace(result.trace)}`, display: true });
        return;
      }
      if (subject === "check") {
        if (!ctx.isIdle()) {
          ctx.ui.notify("Wait for the agent to finish before running the model checker.", "warning");
          return;
        }
        const result = await runTlc(ctx.cwd);
        const scope = await summarizeConfig(ctx.cwd);
        pi.sendMessage({ customType: "glance-check", content: `${result.text}\n\n${scope}${formatTrace(result.trace)}`, display: true });
        return;
      }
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
    },
  });
}
