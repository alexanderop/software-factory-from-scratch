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
