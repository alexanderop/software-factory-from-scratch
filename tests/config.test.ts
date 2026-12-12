import { it, expect, afterEach } from "vitest";
import { join } from "node:path";
import { tmpdir } from "node:os";
import {
  cpSync,
  writeFileSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  mkdirSync,
} from "node:fs";
import { load, checkHost } from "../runtime/config.ts";
import { skills } from "../runtime/skills.ts";
import { settings } from "../runtime/agent.ts";
import { verdict } from "../runtime/run.ts";

const dirs: string[] = [];
function copy() {
  const root = mkdtempSync(join(tmpdir(), "factory-test-"));
  dirs.push(root);
  cpSync("factory", root, { recursive: true });
  return root;
}
afterEach(() => {
  for (const root of dirs.splice(0))
    rmSync(root, { force: true, recursive: true });
});
it.each([
  ["name: little-list", "name: one\nname: two"],
  ["name: little-list", "unrecognized: true\nname: little-list"],
  ["to: triage", "to: typo"],
  ["worker: qa", "worker: typo"],
  ["worker: foreman", "worker: planner"],
  ["stages/plan.md", "../package.json"],
  ["stages/plan.md", "stages/missing.md"],
  [": end", ": plan"],
])("rejects invalid manifest edit %s => %s", (from, to) => {
  const root = copy();
  const path = join(root, "factory.yaml");
  writeFileSync(path, readFileSync(path, "utf8").replaceAll(from, to));
  expect(() => load(root)).toThrow();
});
it("requires a single foreman", () => {
  const root = copy();
  writeFileSync(
    join(root, "workers/qa/worker.md"),
    "---\nworkerRole: foreman\n---\nQA",
  );
  expect(() => load(root)).toThrow(/one foreman/);
});
it("prefers the worker-specific skill only for that worker", () => {
  const root = copy();
  const override = join(root, "workers/qa/skills/verify-app");
  mkdirSync(override, { recursive: true });
  writeFileSync(join(override, "SKILL.md"), "private");
  expect(skills(root, "qa").get("verify-app")).toBe("private");
  expect(skills(root, "builder").get("verify-app")).toContain("agent-browser");
  expect(skills(root, "builder").has("review-vue")).toBe(false);
});
it("inherits type, clears reasoning and replaces secrets", () => {
  const f = load();
  f.manifest.workerDefaults.secrets = ["ONE"];
  f.manifest.workerDefaults.harness!.reasoningLevel = "high";
  f.workers.qa.harness = { model: "other", reasoningLevel: null };
  f.workers.qa.secrets = [];
  expect(settings(f, "qa")).toMatchObject({
    harness: { type: "claude-code", model: "other", reasoningLevel: null },
    secrets: [],
  });
});
it("blocks ambiguous review replies", () => {
  expect(verdict("**PASS**\nChecked.")).toBe(true);
  expect(verdict("REWORK\nFix it")).toBe(false);
  expect(() => verdict("Cannot PASS this")).toThrow();
});
it("requires a forge on every repository in a multi-forge tree", () => {
  const root = copy();
  const path = join(root, "factory.yaml");
  writeFileSync(
    path,
    readFileSync(path, "utf8").replace("[github]", "[github, gitlab]"),
  );
  expect(() => load(root)).toThrow(/codeForge/);
});
it("refuses to start if a declared boundary cannot be enforced", () => {
  const f = load();
  f.workers.builder.networkPolicy = {};
  expect(() => checkHost(f)).toThrow(/networkPolicy/);
});
