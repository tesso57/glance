import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { posix } from "node:path";

const manifest = JSON.parse(readFileSync("package.json", "utf8"));
const packed = JSON.parse(execFileSync("npm", ["pack", "--dry-run", "--json"], { encoding: "utf8" }));
const files = new Set(packed[0].files.map(({ path }) => path));
const testFile = /\.(?:test|fixture)\./;

function sourceFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name === ".npmignore" || testFile.test(entry.name)) return [];
    const path = posix.join(dir, entry.name);
    return entry.isDirectory() ? sourceFiles(path) : [path];
  });
}
const required = new Set([
  "package.json", "README.md", "LICENSE", "scripts/install-tlc.mjs", "scripts/overview.mjs",
  ...manifest.pi.extensions.map((path) => path.replace(/^\.\//, "")),
  ...["glance", "skills", "examples", "benchmarks"].flatMap(sourceFiles),
]);
const missing = [...required].filter((path) => !files.has(path));
if (missing.length) {
  throw new Error(`Missing from npm package: ${missing.join(", ")}`);
}
const unexpected = [...files].filter(path => !required.has(path));
if (unexpected.length) {
  throw new Error(`Unexpected files in npm package: ${unexpected.join(", ")}`);
}
console.log(`Package includes ${required.size} required files.`);
