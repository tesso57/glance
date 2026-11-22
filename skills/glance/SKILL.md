---
name: glance
description: Model software states, transitions, and properties with TLA+ and diagrams to explore design decisions.
---

# glance

Follow this procedure when creating or updating a model. For a review of an existing model, read the files and report findings without editing them.

## References

Use the read tool to open the references relevant to the subject, relative to this SKILL.md. Read each applicable reference.

- [Modeling Go code](references/go.md)
- [Modeling TypeScript code](references/typescript.md)
- [Modeling Java code](references/java.md)
- [Modeling external state](references/external-state.md) for databases, storage, external APIs, and similar dependencies
- [Web overview input](references/overview.md) for presenting components and state diagrams together

Use glance to explore software states, properties, and design decisions with the user.
Before describing implementation steps, consider the possible states before an operation, its outcomes on success and failure, and the properties that should hold afterward.

## Investigation and discussion

- Establish the purpose, user intent, and scope. For a new design, start from the user's requirements. For existing software, cite code and documentation.
- Trace actual calls and state reads and writes. Identify gaps where dynamic dispatch, external services, or concurrency prevent you from establishing behavior.
- The subject may be a repository, feature, Git change, or branch. Verify the repository and refs before comparing them. Report an unknown baseline explicitly.
- List candidate states and operations and check them against requirements. Specify whether each operation acts on one item or a collection. For a read, describe the result and the state that stays unchanged.
- For each operation, consider multiple starting states, possible successes and failures, and the properties that should hold afterward. Choose a useful level of detail for state diagrams and any control flow.
- Distinguish confirmed requirements and observed behavior from assumptions, proposals, and open decisions. Resolve important design choices with the user.
- A model may omit requirements or implementation behavior. Model checking alone cannot establish requirements coverage or agreement with code.
- For existing code, inspect entry points and related implementations first. Cite files and lines for reads, updates, and branches. For a new design, work from requirements and open decisions.

## Files

Keep the following files in the user's working directory under .glance/ and update them as the discussion progresses. Before writing, read existing files and verify their subject and contents. Ask the user before replacing another model or editing files whose ownership or safe integration is unclear.

- model.md: Describe the subject, purpose, user intent, scope, states, candidate operations, evidence, open decisions, and desired behavior. For each operation, include initial conditions, success and failure outcomes, and postconditions on success. Use Mermaid diagrams when helpful. Assess operation coverage against requirements.
- dependencies.md: Create this file when dependencies between components matter to the design or the user asks about them. Distinguish runtime calls and reads/writes from build references. Draw arrows from consumer to dependency, showing queues and shared databases at their actual boundaries. Use component names from code, cite evidence files, and link from model.md.
- glossary.md: Define diagram variables and domain terms in Markdown. Use each displayed TLA+ variable name as its heading. In the body, name the corresponding domain concepts and explain any grouping. For example, a model might use `runArtifacts` to group a measurement CSV and a diagnostic report produced by one run. Use examples only when supported by the subject. Distinguish actual names from model abstractions and display names. Cite code or specification locations and list unverified points separately. Read and respect existing material and keep definitions in sync with model and diagram changes.
- baseline.md: For an existing implementation or a requested comparison, document the baseline behavior, evidence (files or Git refs), scope, and unknowns. Ask before replacing an existing baseline. Report when none is available.
- Spec.tla and Spec.cfg: Build a TLA+ model and finite TLC configuration at the scope needed for the discussion. Name the Spec.tla module Spec. Make the model suitable for syntax and model checks with available tools. Document properties, assumptions, and finite bounds in model.md. Identify assumptions about unresolved requirements.

Edit the working files listed above. To compare earlier revisions, read `.glance/history/v<number>/`. The extension assigns revision numbers, archives files, and records save times.

In glossary.md, give each TLA+ variable a heading and definition. Put evidence and unknowns in separate paragraphs. Variables describe state and may not appear as action or arrow labels. Distinguish current values (also visible after a transition) from auxiliary variables that capture earlier values. Check the rendered diagram before claiming how a variable appears.
glance chart --by supports simple single-line values. Use finite scalars only when they preserve meaning. Keep necessary compound values and document projection limits. For an operation with a normal terminal state, model termination explicitly, for example by allowing UNCHANGED vars in Next only at that state. Keep deadlock checking meaningful elsewhere. When tools are available, run TLC to check syntax and properties, report errors, and fix what you can. Otherwise mark the model unverified.

TLC can raise evaluation errors when equality compares values of different kinds. For example, represent a pending Boolean result with consistent values such as `"pending"`, `"true"`, and `"false"`, or use separate phase and Boolean variables. Explain the abstraction.

Specify the next value of every variable on every branch of each action. When an `IF ... THEN ... ELSE ...` shares a trailing `UNCHANGED` or other condition, parenthesize the entire conditional or include the condition on each branch. An unspecified next state is a model definition error.

Separate current behavior, proposals, facts, and assumptions. When comparing a baseline, explain added, removed, changed, and undecided states and transitions. For Git comparisons, record both refs and inspect code read-only. Limit edits to the requested model and respect the user's ongoing work.

## Verification results

Report checks and proofs only when actually run. Record the model, configuration, bounds, results, counterexamples, and errors, including skipped or failed checks. Writing a TLA+ specification does not establish that TLC succeeded. TLC checks the configured finite model. Implementation correctness and formal proofs require separate evidence. Report a proof result only after performing and checking the proof.
