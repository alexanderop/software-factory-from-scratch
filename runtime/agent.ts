import { spawnSync } from "node:child_process";
import { readFileSync, rmSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Factory, Harness, Automation } from "./config.ts";

export function settings(
  factory: Factory,
  id: string,
  automation?: Automation,
) {
  const layers = [
    factory.manifest.workerDefaults,
    factory.workers[id],
    automation,
  ];
  let harness: Harness = { type: "claude-code", model: "" };
  let secrets: string[] = [],
    runner: string | undefined;
  for (const layer of layers) {
    if (!layer) continue;
    if (layer.model != null)
      harness = { type: "claude-code", model: layer.model };
    const h = layer.harness;
    if (h)
      harness = {
        type: h.type ?? harness.type,
        model: h.model ?? harness.model,
        reasoningLevel:
          h.reasoningLevel === undefined
            ? harness.reasoningLevel
            : h.reasoningLevel,
      };
    secrets = layer.secrets ?? secrets;
    runner = layer.runner ?? runner;
  }
  return { harness, secrets, runner };
}

export function ask(h: Harness, system: string, prompt: string) {
  const cwd = mkdtempSync(join(tmpdir(), "factory-question-"));
  try {
    const claude = h.type === "claude-code";
    if (!claude && h.type !== "codex")
      throw Error("Unsupported harness " + h.type);
    const file = join(cwd, "reply");
    const model = h.model ? ["--model", h.model] : [];
    const args = claude
      ? [
          "-p",
          "--setting-sources",
          "",
          "--tools",
          "",
          "--strict-mcp-config",
          "--no-session-persistence",
          "--system-prompt",
          system,
          ...model,
          ...(h.reasoningLevel ? ["--effort", h.reasoningLevel] : []),
        ]
      : [
          "exec",
          "--ephemeral",
          "--ignore-user-config",
          "--skip-git-repo-check",
          "--sandbox",
          "read-only",
          ...model,
          ...(h.reasoningLevel
            ? [
                "-c",
                "model_reasoning_effort=" + JSON.stringify(h.reasoningLevel),
              ]
            : []),
          "-o",
          file,
          "-",
        ];
    const env: NodeJS.ProcessEnv = {};
    for (const key of [
      "PATH",
      "HOME",
      "USER",
      "LOGNAME",
      "SHELL",
      "TMPDIR",
      "LANG",
      "CODEX_HOME",
      ...(claude
        ? ["ANTHROPIC_API_KEY", "CLAUDE_CODE_OAUTH_TOKEN"]
        : ["CODEX_API_KEY", "OPENAI_API_KEY"]),
    ]) {
      if (process.env[key]) env[key] = process.env[key];
    }
    const result = spawnSync(claude ? "claude" : "codex", args, {
      env,
      cwd,
      input: claude ? prompt : system + "\n" + prompt,
      encoding: "utf8",
      timeout: 120000,
      maxBuffer: 2_000_000,
    });
    if (result.error) throw result.error;
    if (result.status !== 0)
      throw Error(
        h.type +
          " failed (exit " +
          result.status +
          "). Check CLI login and model with pnpm factory probe.",
      );
    return (claude ? result.stdout : readFileSync(file, "utf8")).trim();
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}
