import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { compareRevision, saveModel, showHistory, trackHistory } from "./history/pi.ts";
import { compareBaseline, requestModel, reviewModel, showDiagram } from "./modeling/commands.ts";
import { requestOverview, showOverview } from "./overview/command.ts";
import { chartModel, checkModel } from "./verification/commands.ts";

export default function glance(pi: ExtensionAPI) {
  trackHistory(pi);
  pi.registerCommand("glance", {
    description: "Model software states, check and chart them, or generate an offline web overview",
    handler: async (args, ctx) => {
      const subject = args.trim();
      switch (subject) {
        case "overview init": return requestOverview(pi, ctx);
        case "overview": return showOverview(pi, ctx);
        case "save": return saveModel(ctx);
        case "history": return showHistory(pi, ctx);
        case "show": return showDiagram(pi, ctx, "model");
        case "deps": return showDiagram(pi, ctx, "dependencies");
        case "diff": return compareBaseline(pi, ctx);
        case "check": return checkModel(pi, ctx);
      }
      if (/^diff\s/.test(subject)) return compareRevision(pi, ctx, subject.slice(4).trim());
      if (subject === "review" || subject.startsWith("review ")) return reviewModel(pi, ctx, subject.slice(6).trim());
      if (subject === "chart" || subject.startsWith("chart ")) return chartModel(pi, ctx, subject.slice(5).trim());
      return requestModel(pi, ctx, subject);
    },
  });
}
