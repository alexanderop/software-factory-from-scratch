import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { read } from "./config.ts";

export function skills(root: string, worker: string) {
  const available = new Map<string, string>();
  for (const folder of ["skills", "workers/" + worker + "/skills"]) {
    const dir = join(root, folder);
    if (!existsSync(dir)) continue;
    for (const name of readdirSync(dir)) {
      available.set(name, read(root, join(folder, name, "SKILL.md")));
    }
  }
  return available;
}
