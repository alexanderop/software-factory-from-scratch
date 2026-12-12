import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { writeFileSync, mkdirSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { setTimeout as pause } from "node:timers/promises";
import { preview } from "vite";

export async function journey(
  tree: string,
  out: string,
  mode: "smoke" | "qa" | "baseline",
) {
  mkdirSync(out, { recursive: true });
  const session = "list-" + randomUUID().slice(0, 8);
  const server = await preview({
    root: tree,
    configFile: false,
    preview: { host: "127.0.0.1", port: 0 },
  });
  const address = server.httpServer.address();
  async function ab(...args: string[]) {
    const { stdout } = await promisify(execFile)(
      "agent-browser",
      ["--session", session, ...args],
      { cwd: tree, timeout: 30000 },
    );
    return stdout.trim();
  }
  const results: string[] = [];
  const check = (name: string, pass: boolean) =>
    results.push((pass ? "PASS " : "FAIL ") + name);
  let recording = false;
  try {
    if (!address || typeof address === "string") throw Error("No preview port");
    await ab("open", "http://127.0.0.1:" + address.port);
    if (mode === "qa") {
      await ab("record", "start", join(out, "proof.webm"));
      recording = true;
    }
    const click = (role: string, name: string) =>
      ab("find", "role", role, "click", "--name", name, "--exact");
    const text = () => ab("get", "text", "body");
    const label = "Clear completed";
    const milk = "Buy milk",
      plant = "Water basil",
      invoice = "Send invoice";
    if (mode !== "baseline")
      check("Hidden on empty list", !(await text()).includes(label));
    for (const item of [milk, plant, invoice]) {
      await ab("find", "role", "textbox", "fill", item, "--name", "New todo");
      await click("button", "Add");
      if (recording) await pause(450);
    }
    if (mode !== "baseline")
      check("Hidden while all active", !(await text()).includes(label));
    await click("checkbox", milk);
    if (recording) await pause(450);
    await click("checkbox", invoice);
    const before = await text();
    check(
      "Can add and complete items",
      before.includes("1 left") && before.includes(plant),
    );
    await ab("screenshot", join(out, "before.png"));
    if (mode !== "baseline") {
      check("Visible with completed todos", before.includes(label));
      if (mode === "qa" && before.includes(label)) {
        await pause(1100);
        await click("button", label);
        const onlyPlant = (s: string) =>
          s.includes(plant) &&
          !s.includes(milk) &&
          !s.includes(invoice) &&
          s.includes("1 left");
        const after = await text();
        check("Only Water basil remains", onlyPlant(after));
        check("Button disappears after clearing", !after.includes(label));
        await ab("screenshot", join(out, "after.png"));
        await pause(1050);
        await ab("reload");
        const reload = await text();
        check(
          "Result persists on reload",
          onlyPlant(reload) && !reload.includes(label),
        );
        await ab("screenshot", join(out, "reload.png"));
        await pause(950);
      }
    }
    writeFileSync(
      join(out, "report.md"),
      results.map((r) => "- " + r).join("\n") + "\n",
    );
    return results.join("\n");
  } finally {
    try {
      if (recording) await ab("record", "stop");
    } finally {
      await ab("close").catch(() => {});
      await server.close();
    }
  }
}
