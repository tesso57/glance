import { fileURLToPath } from "node:url";

export const SKILL_PATH = fileURLToPath(new URL("../../skills/glance/SKILL.md", import.meta.url));
export const GUIDANCE = `Before investigating the subject or building a model, use the read tool to read the glance instructions at ${SKILL_PATH} and follow the references relevant to the subject.`;

export const REVIEW_GUIDANCE = `
Review the existing glance model. This is a read-only review. Report findings without creating, editing, or deleting files or changing the application.

Establish the subject and implementation scope first. Use the requested subject and Git ref. Flag missing instructions or evidence. Read the available .glance/Spec.tla, Spec.cfg, model.md, baseline.md, and glossary.md in the working directory and report any missing files. If dependencies.md is relevant, verify its arrows against call sites or dependency declarations. Leave gaps in the model explicit.

Identify variables, initial states, transitions, configured properties, assumptions, and scope. Compare them with the relevant requirements and implementation. For Go or TypeScript, trace entry points, reads and writes, branches, error handling, and callees. Cite the files and lines inspected. Distinguish current code, the comparison baseline, and desired behavior. Assess omitted details in light of the model's purpose.

Include the following in the report.
- Identify the subject, model and code inspected, comparison scope, and checks performed.
- Cite evidence for matches, discrepancies, and behavior that may be missing from the model.
- List unknown states, transitions, properties, assumptions, and unexamined areas. Include relevant limits from dynamic calls, concurrency, external dependencies, and configuration.
- Label proposed fixes and ask about decisions that require clarification of the specification.

When TLC output or a counterexample is available, identify the model, configuration, properties, and exploration bounds. Compare the trace with the code. A model trace alone cannot establish an implementation defect. Identify checks and reproductions that were skipped or incomplete. A successful TLC run covers the configured model only. It does not establish implementation correspondence, complete requirements coverage, or a formal proof. Report unavailable results as unverified.
`;
