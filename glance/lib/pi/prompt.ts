import type { ExtensionAPI, ExtensionCommandContext } from "@earendil-works/pi-coding-agent";

export function sendPrompt(pi: ExtensionAPI, ctx: ExtensionCommandContext, prompt: string) {
  pi.sendUserMessage(prompt, ctx.isIdle() ? undefined : { deliverAs: "followUp" });
}
