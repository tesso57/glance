# glance

Explore software design with a Pi agent by modeling operations, the states before and after them, and the properties you want to hold.

## From a model to a state diagram

```mermaid
flowchart TD
    source["Code or requirements"] -->|/glance subject| agent["Pi agent models states and transitions"]
    agent --> model["TLA+ model (Spec.tla) and configuration (Spec.cfg)"]
    model -->|/glance chart| tlc["TLC explores reachable states and checks configured properties"]
    tlc --> result["Check result"]
    tlc -->|Explored states and transitions in DOT format| chart["glance generates a Mermaid state diagram"]
    agent --> inputs["Components, dependencies, and workflow ownership in overview.json"]
    inputs -->|/glance overview| web["Offline web overview"]
    chart -->|Saved state diagrams| web
```

After inspecting the diagram, you might tell Pi “Allow completion from this state as well.” Run `/glance chart` on the updated model to see how the transitions changed.

## Usage

Open the target project in Pi and enter a request such as the following.

```text
/glance Design a personal to-do list
/glance Analyze this Go API and explore adding a completion operation
/glance Analyze changes since main in this TypeScript project
```

The agent identifies objectives, desired states, candidate operations, and properties before and after each operation. It can propose Mermaid diagrams and a TLA+ model. The bundled references cover Go, TypeScript, and Java. The Pi agent reads the code directly. Specify the subject, baseline Git ref, and open questions, and review the evidence it returns.

The common modeling procedure is in `skills/glance/SKILL.md`, with references for Go, TypeScript, Java, and external state such as databases or services. `/glance` provides the skill path explicitly, so loading only the extension with `-e` also works. Installing the package makes the skill discoverable by Pi.

```text
/glance show    Display the saved model
/glance deps    Display the saved component dependency diagram (.glance/dependencies.md)
/glance diff    Ask the agent to compare the saved baseline and proposal
/glance review  Ask the agent to review the model against the code
/glance check   Check the saved TLA+ model with TLC
/glance chart   Check the model and chart explored states in Mermaid
/glance chart --by phase    Group states by the value of phase
/glance overview init       Ask the agent to prepare the input and generate the overview
/glance overview            Regenerate the overview from saved input
```

glance uses `.glance/model.md` for the design and `.glance/baseline.md` for the comparison baseline when investigating existing code or Git refs. `.glance/Spec.tla` and `.glance/Spec.cfg` contain the TLA+ specification and TLC configuration. Review the agent's files and evidence. The instructions require confirmation before replacing an existing baseline. Follow your project's policy for committing these files.

Store definitions of diagram terms in `.glance/glossary.md`. `/glance chart` displays them after the diagram, or reports when the file is missing. Explain each term, what any grouped items represent, the evidence, and any uncertainty. The model author supplies the definitions. TLC does not validate them.

## Model history

When Pi creates or updates a model, glance saves the pair `Spec.tla` and `Spec.cfg` under `.glance/history/v1/`, `v2/`, and so on. A configuration-only change, such as changing `SimulateFailure = TRUE` to `FALSE`, creates a new revision even if the specification is unchanged.

```text
/glance save      Save the current model and configuration after a manual edit
/glance history   List revisions, UTC save times, and files changed since the preceding revision
/glance diff v1   Ask Pi to compare v1 with the current model and configuration
```

glance checks the two files at the beginning and end of Pi's work. When idle, `/glance <subject>` also saves an existing model before starting. Identical contents reuse the preceding revision. Each revision's `metadata.json` records the save time, each file's SHA-256, and the working repository's Git HEAD if available. This commit does not capture uncommitted changes or a different ref named as the analysis subject. Rechecking models that depend on external TLA+ modules requires those modules too.

## Run TLC

Install Java 11 or later and run the following command once in the glance directory. It downloads the official [TLA+ tools v1.7.4](https://github.com/tlaplus/tlaplus/releases/tag/v1.7.4), verifies the pinned SHA-256, and stores the JAR in the user cache. Running a check does not download it automatically.

```sh
npm run setup:tlc
```

To use an existing JAR, set `GLANCE_TLA2TOOLS_JAR=/path/to/tla2tools.jar`. Pin details are in `glance/lib/tlc/tlc-lock.json`. The installer checks the hash at setup. The runner reports the path used and does not recheck the hash or detect the version of an override JAR.

`/glance check` runs TLC for up to 60 seconds with `.glance/Spec.tla` and `.glance/Spec.cfg` and displays the result. `/glance chart` runs the same check and converts TLC's DOT output to Mermaid. If exploration stops on an error or violation, any resulting diagram is marked incomplete. Large state spaces can produce crowded diagrams. Constraints and symmetry affect the scope explored.

Both commands display `Spec.cfg` with the result so you can inspect constants and bounds. If the file changed after TLC read it, the displayed contents may differ. When TLC reports a parseable counterexample, glance draws its state path separately from the exploration graph. For unfamiliar or truncated output, it displays TLC's text and draws only the trace it can establish.

A successful run covers the configured model. Establishing implementation conformance or a formal proof requires separate work. Model and TLA+ quality depend on the agent. glance does not automate TLAPS proofs.

Use `--by` with comma-separated TLA+ variables, for example `--by phase,agent`. States with equal selected values share a group, and the report lists the underlying states and transitions. An arrow represents a transition from at least one member. Consecutive arrows may not form a realizable path in the original model. The projection omits property-violation markers. Omit `--by` to see the original diagram. The current implementation accepts simple, single-line values and reports an error for unsupported values.

To try a small model, create an empty working directory, copy `examples/todo/Spec.tla`, `Spec.cfg`, and `glossary.md` into its `.glance/` directory, and run `/glance chart`. It models `todo → inprogress → done` and a type invariant.

## View dependencies and state transitions together

Run `/glance overview init` in Pi to have the agent record components, workflows, and their state diagrams in `.glance/overview.json`. Open the generated `.glance/overview.html` in a browser.

Scroll or pinch to zoom the overview and drag to pan. Select a component to expand its connections and state diagrams in place. Several components can stay open. Select one again to collapse it. Select a blue note to open its state diagram. **View dependencies and states together** shows all workflows on one diagram.

The overview uses saved Mermaid diagrams. After changing a diagram or its associations, run `/glance overview` to regenerate it. Generation requires Graphviz `dot`. The HTML embeds diagrams, descriptions, and cited source excerpts for offline viewing. The verification section displays results recorded in the input. To check the current TLA+ model, use `/glance check`.

To try the to-do example from this repository, run the following and open the resulting HTML.

```sh
demo_dir=$(mktemp -d)
mkdir "$demo_dir/.glance"
cp examples/todo/* "$demo_dir/.glance/"
npm run overview -- "$demo_dir"
```

For the minimum input and field descriptions, see [Web overview input](skills/glance/references/overview.md). The [to-do input](examples/todo/overview.json) shows two components and one state diagram.

## Installation and development

For a local installation, run `npm ci` in this repository before installing the package.

```sh
pi install /path/to/glance
```

To load the extension temporarily, run `pi -e /path/to/glance/glance/index.ts`.

For development, run `npm ci` and `npm run check`. CI tests Node.js 22.19.0, 24.x, and 26.13.0. The Pi entry point, feature modules, and unit tests are under `glance/`. Integration tests are in `integration/` and tests that exercise Pi, TLC, or the generated HTML end to end are in `e2e/`.

Set `GLANCE_TLA2TOOLS_JAR` to enable the end-to-end test with real TLC.
The overview browser test requires Graphviz `dot` and Chromium. Set `GLANCE_CHROMIUM` to the browser executable, or put `chromium` or `google-chrome` on PATH.

See the [benchmarks](benchmarks/README.md) for synthetic cases that evaluate modeling quality.

See [LICENSE](LICENSE) for the MIT License.
