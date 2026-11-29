import type { ExtensionAPI, ExtensionCommandContext } from "@earendil-works/pi-coding-agent";
import { sendPrompt } from "../lib/pi/prompt.ts";
import { modelFiles, revisionIdPattern, type Model, type Revision } from "./model.ts";
import { listRevisions, readModel, recordModel, sameModel } from "./store.ts";

export function trackHistory(pi: ExtensionAPI) {
  let before: { cwd: string; model: Model | undefined } | undefined;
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
}

export async function saveModel(ctx: ExtensionCommandContext) {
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
  } catch (error) {
    ctx.ui.notify(`Could not save model history: ${String(error)}`, "error");
  }
}

function describeHistory(revisions: Revision[]): string {
  if (!revisions.length) return "No model history yet. Run /glance save to save the current revision.";
  const rows = revisions.map((entry, index) => {
    const changed = modelFiles.filter(name => entry.sha256[name] !== revisions[index - 1]?.sha256[name]);
    return `${entry.id}  ${entry.addedAt}  ${index ? "Changed" : "Initial"}: ${changed.join(", ")}`;
  });
  return ["Model history (save times in UTC)", ...rows.reverse()].join("\n");
}

export async function showHistory(pi: ExtensionAPI, ctx: ExtensionCommandContext) {
  try {
    pi.sendMessage({ customType: "glance-history", content: describeHistory(await listRevisions(ctx.cwd)), display: true });
  } catch (error) {
    ctx.ui.notify(`Could not read model history: ${String(error)}`, "error");
  }
}

export async function compareRevision(pi: ExtensionAPI, ctx: ExtensionCommandContext, id: string) {
  if (!revisionIdPattern.test(id)) {
    ctx.ui.notify("Usage: /glance diff v1 (list revisions with /glance history)", "error");
    return;
  }
  try {
    if (!(await listRevisions(ctx.cwd)).some(item => item.id === id)) {
      ctx.ui.notify(`Revision ${id} is missing from model history.`, "error");
      return;
    }
    sendPrompt(pi, ctx, `Compare Spec.tla and Spec.cfg in .glance/history/${id}/ with the current .glance/Spec.tla and Spec.cfg in read-only mode. Distinguish changes to model states, transitions, and properties from exploration bounds changed by configuration alone. Report missing files.`);
  } catch (error) {
    ctx.ui.notify(`Could not read model history: ${String(error)}`, "error");
  }
}
