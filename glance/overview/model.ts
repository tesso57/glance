import { z } from "zod";

const object = z.strictObject;
const text = z.string().min(1);
const id = z.string().regex(/^[A-Za-z][A-Za-z0-9_-]*$/);
const optionalText = text.optional();
const uniqueStrings = (item: z.ZodString) => z.array(item)
  .refine(items => new Set(items).size === items.length, "Expected unique items")
  .meta({ uniqueItems: true });
const integer = (minimum: number) => z.number().min(minimum)
  .refine(Number.isInteger, "Expected an integer")
  .meta({ type: "integer" });
const ids = uniqueStrings(id).optional();
const source = object({ file: text, line: integer(1), label: optionalText });
const sources = z.array(source).optional();
const definition = object({ label: text, description: text });

const overview = object({
  schemaVersion: z.literal(1),
  title: text,
  description: optionalText,
  revision: optionalText,
  sourceCommit: z.string().regex(/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/).optional(),
  components: z.array(object({
    id, label: text, group: optionalText, description: optionalText,
  })).optional(),
  dependencies: z.array(object({
    from: id, to: id,
    kind: z.union([z.literal("runtime"), z.literal("event"), z.literal("build")]),
    label: text, context: optionalText, sources,
  })).optional(),
  terms: z.array(definition).optional(),
  workflows: z.array(object({
    id, label: text, description: optionalText, components: ids,
    exploredStates: integer(0).optional(),
    charts: z.array(object({
      title: text, file: text, heading: optionalText, description: optionalText, owners: ids,
    })).optional(),
    terms: uniqueStrings(text).optional(),
    traces: z.array(object({
      label: text, description: optionalText, steps: z.array(text).min(1),
      values: z.array(text).optional(),
    })).optional(),
    evidence: z.array(object({ label: text, description: optionalText, sources })).optional(),
  })).optional(),
  verification: object({
    summary: text, scope: optionalText,
    metrics: z.array(object({ label: text, value: text })).optional(),
    properties: z.array(definition).optional(),
    tables: z.array(object({
      title: text, columns: z.array(text).min(1), rows: z.array(z.array(z.string())),
    })).optional(),
  }).optional(),
});

export type Overview = z.infer<typeof overview>;
export type Component = NonNullable<Overview["components"]>[number];
export type Dependency = NonNullable<Overview["dependencies"]>[number];
export type Workflow = NonNullable<Overview["workflows"]>[number];
export type ChartSource = NonNullable<Workflow["charts"]>[number];
export type Source = NonNullable<Dependency["sources"]>[number];

export function overviewJsonSchema() {
  const schema = z.toJSONSchema(overview, { target: "draft-07", io: "input" });
  delete schema.$schema;
  return schema;
}

function unique(keys: string[], field: string): Set<string> {
  const result = new Set<string>();
  for (const key of keys) {
    if (result.has(key)) throw new Error(`Duplicate value in ${field}: ${key}`);
    result.add(key);
  }
  return result;
}

function requireKeys(keys: string[], allowed: Set<string>, field: string) {
  for (const key of keys) {
    if (!allowed.has(key)) throw new Error(`Unknown reference in ${field}: ${key}`);
  }
}

export function parseOverview(json: string): Overview {
  const result = overview.safeParse(JSON.parse(json));
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new Error(`overview.json /${issue.path.join("/")} · ${issue.message}`);
  }
  const data = result.data;
  const components = unique((data.components ?? []).map(c => c.id), "components.id");
  const workflows = data.workflows ?? [];
  unique(workflows.map(w => w.id), "workflows.id");
  const terms = unique((data.terms ?? []).map(t => t.label), "terms.label");
  if (!components.size && !workflows.some(w => w.charts?.length)) {
    throw new Error("Specify components or workflows[].charts to display.");
  }
  for (const dep of data.dependencies ?? []) requireKeys([dep.from, dep.to], components, "dependencies");
  for (const flow of workflows) {
    requireKeys(flow.components ?? [], components, flow.id);
    requireKeys(flow.terms ?? [], terms, flow.id);
    for (const chart of flow.charts ?? []) requireKeys(chart.owners ?? [], components, chart.title);
  }
  for (const table of data.verification?.tables ?? []) {
    if (table.rows.some(row => row.length !== table.columns.length)) {
      throw new Error(`A row in “${table.title}” does not match the number of columns.`);
    }
  }
  return data;
}
