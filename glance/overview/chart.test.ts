import assert from "node:assert/strict";
import test from "node:test";
import { readChart } from "./chart.ts";

test("reads glance Mermaid by heading, preserving every initial, final, loop and literal label", () => {
  const code = ['stateDiagram-v2', 'a : status = "済"', 'b : next<br/>value', '[*] --> a', '[*] --> b',
    'a --> b : Save', 'b --> b', 'a --> [*]', 'b --> [*]'].join("\n");
  const md = ['## Other', '```text', '## Lifecycle', '```', '## Lifecycle', '', '```mermaid', code, '```'].join("\n");
  const actual = readChart(md, "Lifecycle");
  assert.deepEqual(actual.initial, ["a", "b"]);
  assert.deepEqual(actual.final, ["a", "b"]);
  assert.equal(actual.states[0].label, 'status = "済"');
  assert.equal(actual.states[1].label, 'next\nvalue');
  assert.deepEqual(actual.transitions, [{ from: "a", to: "b", label: "Save" }, { from: "b", to: "b", label: "" }]);
  assert.throws(() => readChart(md + "\n" + md, "Lifecycle"), /exactly one Mermaid block/);
  assert.throws(() => readChart(code + "\na --> missing"), /missing/);
  assert.throws(() => readChart(md, "Unknown"), /Unknown/);
  assert.throws(() => readChart(code + "\nstate X {"), /syntax/);
});
