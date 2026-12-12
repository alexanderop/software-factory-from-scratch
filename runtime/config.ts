import { readFileSync, readdirSync, lstatSync, existsSync } from "node:fs";
import { resolve, sep, join, relative } from "node:path";
import { parse } from "yaml";
import { Ajv2020 } from "ajv/dist/2020.js";

export type Harness = {
  type: string;
  model: string;
  reasoningLevel?: string | null;
};
type Settings = {
  harness?: Partial<Harness>;
  model?: string | null;
  runner?: string | null;
  secrets?: string[];
  mcpServers?: Record<string, unknown>;
  networkPolicy?: unknown;
  requiredRepos?: { owner: string; name: string; codeForge?: string }[];
};
export type Worker = Settings & {
  workerRole?: string;
  spawnableBy?: string[];
  body: string;
};
type Trigger = {
  provider: string;
  event: string;
  filter?: Record<string, unknown>;
  schedule?: { cron: string; name?: string };
};
export type Automation = Settings & {
  triggers: Trigger[];
  worker?: string;
  stage?: string;
  enabled?: boolean;
  body: string;
};
type Webhook = {
  authMode?: string;
  secretName: string;
  enabled?: boolean;
  deliveryIdHeader?: string;
};
type Runner = {
  platform?: { os?: string; linux?: { dockerImage: string } };
  setupCommands?: string[];
};
export type Edge = string | { stage: string; when: string }[];
export type Scope = {
  worker: string;
  start: { to: Edge };
  stages: Record<string, Stage>;
};
export type Gate = { when?: string; prompt: string; outputs: string };
export type Stage = {
  worker: string;
  to: Edge;
  inputs?: string;
  outputs?: string;
  gates?: Record<string, Gate>;
} & ({ prompt: string | { file: string } } | Scope);
type Manifest = {
  name: string;
  workerDefaults: Settings;
  blueprint?: Scope;
  secrets?: string[];
  repositories: { owner: string; name: string; codeForge?: string }[];
  codeForges?: string[];
  networkPolicy?: unknown;
};

const ajv = new Ajv2020({ strict: false });
for (const name of [
  "common",
  "worker",
  "factory",
  "automation",
  "runner",
  "webhook",
]) {
  const file = name + ".schema.json";
  ajv.addSchema(
    JSON.parse(
      readFileSync(new URL("../vendor/warp/" + file, import.meta.url), "utf8"),
    ),
    file,
  );
}

function checked<T>(kind: string, yaml: string, file: string): T {
  const value: unknown = parse(yaml, { uniqueKeys: true, maxAliasCount: 50 });
  if (!ajv.validate(kind + ".schema.json", value))
    throw Error(file + ": " + ajv.errorsText());
  return value as T;
}

export function read(root: string, file: string) {
  if (file.startsWith("/")) throw Error("Expected a relative path");
  const path = resolve(root, file);
  if (
    !path.startsWith(resolve(root) + sep) ||
    relative(root, path)
      .split(sep)
      .some((_, i, parts) =>
        lstatSync(join(root, ...parts.slice(0, i + 1))).isSymbolicLink(),
      )
  )
    throw Error("Unsafe path " + file);
  return readFileSync(path, "utf8").replace(/\r\n?/g, "\n");
}

function resources<T>(
  root: string,
  folder: string,
  kind: string,
  markdown = false,
) {
  const dir = join(root, folder);
  const result: Record<string, T> = Object.create(null);
  if (!existsSync(dir)) return result;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".")) continue;
    if (entry.isSymbolicLink() || (!markdown && !entry.name.endsWith(".yaml")))
      throw Error("Invalid resource " + entry.name);
    const key = markdown ? entry.name : entry.name.slice(0, -5);
    const file = join(folder, entry.name, markdown ? kind + ".md" : "");
    const text = read(root, file);
    if (!markdown) {
      result[key] = checked<T>(kind, text, file);
      continue;
    }
    const match = /^---\n([\s\S]*?)^---(?:\n|$)([\s\S]*)/m.exec(text);
    if (!match || match.index !== 0) throw Error("Missing frontmatter " + file);
    result[key] = {
      ...checked<T>(kind, match[1].trim() || "{}", file),
      body: match[2],
    };
  }
  return result;
}

export function load(root = "factory") {
  root = resolve(root);
  const manifest = checked<Manifest>(
    "factory",
    read(root, "factory.yaml"),
    "factory.yaml",
  );
  const forges = manifest.codeForges ?? [];
  if (forges.length > 1 && manifest.repositories.some((r) => !r.codeForge))
    throw Error("Multiple forges require codeForge on each repository");
  for (const repo of manifest.repositories)
    if (!repo.codeForge && forges.length === 1) repo.codeForge = forges[0];
  const workers = resources<Worker>(root, "workers", "worker", true);
  const automations = resources<Automation>(
    root,
    "automations",
    "automation",
    true,
  );
  const runners = resources<Runner>(root, "runners", "runner");
  const hooks = resources<Webhook>(root, "webhooks", "webhook");
  for (const hook of Object.values(hooks)) {
    if (
      hook.deliveryIdHeader &&
      /^(authorization|proxy-authorization|cookie|set-cookie|x-api-key)$/i.test(
        hook.deliveryIdHeader,
      )
    )
      throw Error("Invalid delivery ID header");
  }
  const leaders = Object.keys(workers).filter(
    (key) => workers[key].workerRole === "foreman",
  );
  if (leaders.length !== 1) throw Error("Expected exactly one foreman");
  const foreman = leaders[0];
  const { blueprint } = manifest;
  if (blueprint && blueprint.worker !== foreman)
    throw Error("Root worker must be foreman");
  const stages = new Map<string, Stage>();
  function visit(scope: Scope, parents: string[]) {
    const targets = (edge: Edge) =>
      typeof edge === "string" ? [edge] : edge.map((e) => e.stage);
    const starts = targets(scope.start.to);
    if (starts.includes("end")) throw Error("Invalid start");
    for (const [name, stage] of Object.entries(scope.stages)) {
      if (stages.has(name) || !workers[stage.worker])
        throw Error("Duplicate stage or unknown worker: " + name);
      stages.set(name, stage);
      if ("prompt" in stage) {
        if (typeof stage.prompt !== "string") read(root, stage.prompt.file);
      } else {
        if (parents.includes(stage.worker))
          throw Error("Recursive scope " + name);
        visit(stage, [...parents, stage.worker]);
      }
      for (const to of targets(stage.to))
        if (to !== "end" && !Object.hasOwn(scope.stages, to))
          throw Error("Missing target " + to);
    }
    const seen = new Set(starts);
    for (const key of seen) {
      if (key === "end") continue;
      if (!Object.hasOwn(scope.stages, key))
        throw Error("Missing stage " + key);
      for (const to of targets(scope.stages[key].to)) seen.add(to);
    }
    if (!seen.has("end")) throw Error("Unreachable end");
  }
  if (blueprint) visit(blueprint, [foreman]);
  for (const w of Object.values(workers)) {
    if (
      w.spawnableBy &&
      (blueprint || w.spawnableBy.some((id) => !workers[id]))
    )
      throw Error("Invalid spawnableBy");
  }
  for (const def of [
    manifest.workerDefaults,
    ...Object.values(workers),
    ...Object.values(automations),
  ]) {
    if (def.runner && !runners[def.runner])
      throw Error("Unknown runner " + def.runner);
    for (const repo of def.requiredRepos ?? []) {
      const matches = manifest.repositories.filter(
        (r) => r.owner === repo.owner && r.name === repo.name,
      );
      if (!repo.codeForge && new Set(matches.map((r) => r.codeForge)).size > 1)
        throw Error("Ambiguous required repository");
      if (
        !matches.some((r) => !repo.codeForge || repo.codeForge === r.codeForge)
      )
        throw Error("Unknown repository");
    }
  }
  for (const a of Object.values(automations)) {
    if ((a.stage && !stages.has(a.stage)) || (a.worker && !workers[a.worker]))
      throw Error("Unknown automation target");
    if (a.triggers.filter((t) => t.schedule && !t.schedule.name).length > 1)
      throw Error("Multiple unnamed schedules");
  }
  return {
    root,
    manifest,
    workers,
    foreman,
    stages,
    automations,
    runners,
    hooks,
  };
}
export type Factory = ReturnType<typeof load>;

// A valid Warp definition can require infrastructure this example cannot provide.
export function checkHost(factory: Factory) {
  const { manifest, workers, automations } = factory;
  if (manifest.repositories.length !== 1)
    throw Error("This host needs exactly one local repository");
  for (const layer of [
    manifest,
    manifest.workerDefaults,
    ...Object.values(workers),
    ...Object.values(automations),
  ]) {
    if (layer.networkPolicy != null)
      throw Error("This host cannot enforce networkPolicy");
    if ("mcpServers" in layer && layer.mcpServers != null)
      throw Error("No MCP server integration on this host");
    if ("cloudProviders" in layer && layer.cloudProviders != null)
      throw Error("No cloud identities on this host");
    if ("runner" in layer && layer.runner)
      throw Error(
        "This host provisions the whole job. Per-worker runners are unsupported",
      );
    if (layer !== manifest && layer.secrets?.length)
      throw Error("This host does not inject arbitrary worker secrets");
  }
}
