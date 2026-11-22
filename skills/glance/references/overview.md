# Web overview input

Use `.glance/overview.json` in the target project to describe which components participate in each workflow and state diagram. The package generates the HTML, JavaScript, and SVG.

## Display a single state diagram

Use the following input for a diagram stored at `.glance/status.mmd`.

```json
{
  "schemaVersion": 1,
  "title": "To-do list",
  "workflows": [
    {
      "id": "progress",
      "label": "Task progress",
      "charts": [{ "title": "Start and complete", "file": "status.mmd" }]
    }
  ]
}
```

Paths in `file` are relative to `.glance/`. For Markdown, specify a unique heading, for example `{"title":"Start and complete","file":"charts.md","heading":"Task progress"}`. The generator reads one `mermaid` block in that section. It supports the flat `stateDiagram-v2` syntax emitted by `/glance chart`, including state declarations, initial and final transitions, and labeled or unlabeled arrows. If a fresh check is needed, run TLC with the same specification and configuration and save the resulting diagram. For an interrupted exploration, document the conditions and incomplete status in the diagram's `description`.

## Connect components and workflows

| Field | Meaning |
| --- | --- |
| `components[]` | Supply an `id` and display `label`. Optional fields are `group` and `description`. |
| `dependencies[]` | Supply `from`, `to`, `kind`, and a relationship `label`. Use `runtime` for calls or data, `event` in delivery direction, and `build` from consumer to dependency. Optional fields are `context` and `sources`. |
| `workflows[].components` | IDs of participating components. The overview links components and workflows in both directions. |
| `workflows[].charts[].owners` | IDs of components responsible for the diagram's state. The combined diagram connects them in blue and includes them among the workflow's components. Specify only known owners. |
| `terms[]` | Define each term with `label` and `description`. List its name in a workflow's `terms` to display it below the diagrams. |
| `workflows[].evidence[]` | A `label` with optional `description` and `sources`. For example, `{"label":"Completion condition","sources":[{"file":"src/todo.ts","line":7,"label":"complete"}]}`. Use project-relative paths and one-based line numbers. |
| `workflows[].traces[]` | A contiguous path actually reached, for example in TLC output. Name it with `label` and list operations in `steps`. Optionally include `description` and an array of final-state `values`. |
| `verification` | A saved check record. The required `summary` names the subject and result. Optional fields are `scope`, `metrics` (`label` and string `value`), `properties` (`label` and `description`), and `tables` (`title`, `columns`, and `rows` of matching width). Use the workflow's `exploredStates` for a known per-workflow state count. |

A dependency diagram can use `components` alone. Component and workflow IDs start with a letter followed by letters, digits, `-`, or `_`. Use domain terminology for labels and descriptions. Identify proposed designs in `description`. Omit terms or verification records when unavailable.

`revision` is a free-form model revision string. To reproduce source excerpts, set `sourceCommit` to the full SHA of the implementation commit you checked. The generator reads the cited line and its context from that commit, or from the working tree if omitted. The HTML embeds excerpts as they appeared at generation time.

## Generate and verify

Read existing design documents and diagrams, verify cited paths, headings, and lines, and update any existing input to reflect changes. Use recorded state counts and traces. Cite code for claims about implementation behavior.

In Pi, regenerate with `/glance overview`. For an initial generation request, resolve the bundled [generator script](../../../scripts/overview.mjs) to an absolute path and run `node <script-path> <target-project-root>`. It requires Node.js and Graphviz `dot`. On success it prints the absolute HTML path. Fix any input validation errors and regenerate.

The [to-do example](../../../examples/todo/overview.json) includes ownership, terms, check results, and evidence. Pass `--schema` to the generator to print the JSON Schema used for validation.
