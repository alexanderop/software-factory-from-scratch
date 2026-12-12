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
