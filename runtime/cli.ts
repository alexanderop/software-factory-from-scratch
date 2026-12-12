import { parseArgs } from "node:util";
import { readFileSync, cpSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { execFileSync } from "node:child_process";
import { load, checkHost, type Automation } from "./config.ts";
import { ask, settings } from "./agent.ts";
import { run } from "./run.ts";
import { github, match, receiver, type Event } from "./events.ts";
import { journey } from "../factory/skills/verify-app/scripts/journey.ts";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    fake: { type: "boolean" },
    rework: { type: "boolean" },
    file: { type: "string" },
    agent: { type: "string" },
    event: { type: "string" },
    export: { type: "string" },
  },
});
const factory = load();
if (positionals[0] !== "validate" || values.event) checkHost(factory);
if (values.agent === "codex")
  factory.manifest.workerDefaults.harness = { type: "codex", model: "" };
else if (values.agent && values.agent !== "claude-code")
  throw Error("Use --agent codex or the configured default");
console.log(
  factory.manifest.name,
  "· foreman:",
  factory.foreman,
  "· stages:",
  factory.stages.size,
);

function deliver(dir: string) {
  if (!values.export) return;
  if (existsSync(values.export)) throw Error("Choose an empty export path");
  cpSync(dir, values.export, { recursive: true });
}
async function baseline() {
  const dir = resolve(".runs/baseline");
  const report = await journey(process.cwd(), dir, "baseline");
  console.log(report);
  if (report.includes("FAIL")) throw Error("Baseline failed");
  deliver(dir);
}
async function start(request: string, automation?: Automation) {
  if (request.length > 8000) throw Error("Use a smaller issue");
  if (automation?.stage === "verify") {
    console.log(automation.body);
    execFileSync("pnpm", ["check"], { stdio: "inherit" });
    return baseline();
  }
  if (
    automation?.stage ||
    (automation?.worker && automation.worker !== factory.foreman)
  )
    throw Error("Unsupported automation target");
  const dir = await run(factory, {
    request,
    automation,
    fake: !!values.fake,
    rework: !!values.rework,
  });
  deliver(dir);
}
async function dispatch(event: Event) {
  const automation = match(factory, event);
  if (!automation) throw Error("No matching automation");
  if (
    event.provider === "github" &&
    !/\bclear completed\b/i.test(event.request)
  )
    throw Error(
      "Use the Clear completed example issue or adapt the published journey first",
    );
  await start(event.request, automation);
}

if (values.event)
  await dispatch(github(JSON.parse(readFileSync(values.event, "utf8"))));
else
  switch (positionals[0]) {
    case "validate":
      break;
    case "probe": {
      const { harness } = settings(factory, factory.foreman);
      console.log(
        ask(
          harness,
          factory.workers[factory.foreman].body,
          "In one sentence, what is your job?",
        ),
      );
      break;
    }
    case "baseline":
      await baseline();
      break;
    case "weekly":
      await dispatch({
        provider: "schedule",
        event: "cron_fired",
        cron: "17 5 * * 1",
        request: "Weekly QA",
      });
      break;
    case "listen":
      receiver(factory, dispatch).listen(8787, "127.0.0.1", () =>
        console.log("POST http://127.0.0.1:8787/error-tracker"),
      );
      break;
    case "setup-linux": {
      const runner = factory.runners.linux;
      if (
        process.platform !== "linux" ||
        process.arch !== "x64" ||
        runner.platform?.linux?.dockerImage !== "node:24-bookworm"
      )
        throw Error("Expected the Linux x64 workflow container");
      for (const command of runner.setupCommands ?? [])
        execFileSync("sh", ["-ec", command], { stdio: "inherit" });
      break;
    }
    default:
      await start(
        values.file
          ? readFileSync(values.file, "utf8")
          : positionals.join(" ") ||
              readFileSync("examples/clear-completed.md", "utf8"),
      );
  }
