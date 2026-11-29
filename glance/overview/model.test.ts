import assert from "node:assert/strict";
import test from "node:test";
import { parseOverview } from "./model.ts";

test("version, unique IDs and graph references are validated", () => {
  const components = [{ id: "store", label: "Store" }];
  const input = { schemaVersion: 1, title: "Example", components };
  const check = (changes: object) => parseOverview(JSON.stringify({ ...input, ...changes }));
  assert.throws(() => check({ schemaVersion: 2 }), /schemaVersion/);
  assert.throws(() => check({ componentz: [] }), /overview.json/);
  assert.throws(() => check({ components: [...components, ...components] }), /store/);
  assert.throws(() => check({ dependencies: [{ from: "store", to: "missing", kind: "runtime", label: "read" }] }), /missing/);
  assert.throws(() => check({ workflows: [{ id: "f", label: "F", charts: [{ title: "Chart", file: "f.mmd", owners: ["unknown"] }] }] }), /unknown/);
  assert.throws(() => check({
    workflows: [{ id: "f", label: "F", charts: [{ title: "Chart", file: "f.mmd", owners: ["store", "store"] }] }],
  }), /workflows\/0\/charts\/0\/owners/);
  assert.throws(() => check({
    workflows: [{ id: "f", label: "F", exploredStates: 1.5 }],
  }), /workflows\/0\/exploredStates/);
  assert.doesNotThrow(() => check({}));
});
