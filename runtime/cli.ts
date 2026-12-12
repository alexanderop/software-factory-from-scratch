import { load } from "./config.ts";
const factory = load();
console.log(
  factory.manifest.name,
  "· foreman:",
  factory.foreman,
  "· stages:",
  factory.stages.size,
);
