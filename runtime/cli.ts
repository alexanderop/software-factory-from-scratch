import { load } from "./config.ts";
const factory = load();
console.log(
  factory.manifest.name,
  "· foreman:",
  factory.foreman,
  "· stages:",
  factory.stages.size,
);
import { ask, settings } from "./agent.ts";
if (process.argv[2] === "probe") {
  const { harness } = settings(factory, factory.foreman);
  console.log(
    ask(
      harness,
      factory.workers[factory.foreman].body,
      "In one sentence, what is your job?",
    ),
  );
}
import { journey } from "../factory/skills/verify-app/scripts/journey.ts";
import { resolve } from "node:path";
if (process.argv[2] === "baseline")
  console.log(
    await journey(process.cwd(), resolve(".runs/baseline"), "baseline"),
  );
import { parseArgs } from "node:util";
import { readFileSync } from "node:fs";
import { run } from "./run.ts";
const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    fake: { type: "boolean" },
    rework: { type: "boolean" },
    file: { type: "string" },
    agent: { type: "string" },
  },
});
if (!["validate", "probe", "baseline"].includes(positionals[0])) {
  if (values.agent === "codex")
    factory.manifest.workerDefaults.harness = { type: "codex", model: "" };
  else if (values.agent)
    throw Error("Use --agent codex or the configured default");
  const request = values.file
    ? readFileSync(values.file, "utf8")
    : positionals.join(" ") ||
      readFileSync("examples/clear-completed.md", "utf8");
  await run(factory, { request, fake: !!values.fake, rework: !!values.rework });
}
