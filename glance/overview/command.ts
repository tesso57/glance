import type { ExtensionAPI, ExtensionCommandContext } from "@earendil-works/pi-coding-agent";
import { sendPrompt } from "../lib/pi/prompt.ts";
import { GUIDANCE } from "../modeling/guidance.ts";
import { generateOverview } from "./render.ts";

export function requestOverview(pi: ExtensionAPI, ctx: ExtensionCommandContext) {
  sendPrompt(pi, ctx, `${GUIDANCE}\nPrepare the web overview input. Read references/overview.md in the skill and create or update overview.json from the diagrams and evidence in the subject's .glance/ directory. Use the standard generator to produce the HTML and report the output path.`);
}

export async function showOverview(pi: ExtensionAPI, ctx: ExtensionCommandContext) {
  if (!ctx.isIdle()) {
    ctx.ui.notify("Wait for the agent to finish editing before generating the web overview.", "warning");
    return;
  }
  try {
    const path = await generateOverview(ctx.cwd);
    pi.sendMessage({ customType: "glance-overview", content: `Web overview generated. Open this file in your browser.\n\n${path}`, display: true });
  } catch (error) {
    ctx.ui.notify(`Could not generate the web overview. ${(error as Error).message}`, "error");
  }
}
