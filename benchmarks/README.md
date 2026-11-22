# glance modeling benchmarks

These fixed cases evaluate how accurately an agent models states, transitions, and properties from synthetic Go, TypeScript, and Java code. They measure model quality and the evidence behind it. All inputs are synthetic.

| Size | Go | TypeScript | Java | What to evaluate |
| --- | --- | --- | --- | --- |
| Small | `small-go` | `small-ts` | `small-java` | Success, failure, and input assumptions for one operation |
| Medium | `medium-go` | `medium-ts` | `medium-java` | Partial failure involving external state, asynchronous work, and shared state |
| Large | `large-go` | `large-ts` | `large-java` | Behavior across files and dependencies, including retries after failure |

Each case contains source code in `input/`, an agent task in `request.md`, and evaluation criteria in `expected.md`. The criteria reflect the code and guide assessment. A formal proof requires separate evidence. Record the Git commit or a hash of the case contents with each result so runs can be compared.

## Run a case

From the repository root, choose a new working directory. The preparation script stops if the destination already exists.

```sh
node benchmarks/prepare.mjs medium-go /tmp/glance-bench-medium-go
cd /tmp/glance-bench-medium-go
pi -e /path/to/glance/extensions/index.ts
```

In Pi, enter `/glance Follow the instructions in REQUEST.md`. The script copies `input/` and the task as `REQUEST.md`. It leaves the evaluator's `expected.md` in the source repository. This setup does not isolate file access. Keep the agent from reading the original `benchmarks/cases/` or evaluation results while building the model.

Use a fresh working directory and Pi session for each trial. Record the model, thinking level, Pi, glance, and TLC versions, date and time, case, and trial number. If you run `/glance check` or `/glance chart` with the pinned TLC version, record the configuration and results. Reusing an existing `.glance/` or chat history, or changing the model, can affect the comparison.

## Evaluate a run

Once the model is complete, compare `expected.md` with the documents, TLA+ specification, and diagrams in `.glance/`. For each criterion, record **verified**, **missing or incorrect**, **explicitly out of scope**, or **unverified**. Cite the relevant locations in the source and generated files.

- Check states, transitions, outcomes, and side effects on success and failure.
- Distinguish facts established by the code from model assumptions and unknowns. Check for missing conditions and failure cases.
- Assess the properties claimed. Record whether TLC completed and whether it reported a violation, syntax error, or execution error.
- Check diagrams and glossary entries against the model. Identify grouped or omitted details and their justification.

Record the generated material and model-checking results separately. A successful TLC run covers the generated model under the specified configuration. Correspondence with the source and coverage of the evaluation criteria require separate review. Repeat trials under the same conditions to assess consistency.
