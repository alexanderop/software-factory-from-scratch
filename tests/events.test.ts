import { it, expect } from "vitest";
import { once } from "node:events";
import { load } from "../runtime/config.ts";
import { github, match, receiver, type Event } from "../runtime/events.ts";

it("filters labeled issues by the applied label", () => {
  const f = load();
  const event = github({
    action: "labeled",
    label: { name: "factory:go" },
    issue: { title: "Example" },
  });
  expect(match(f, event)).toBe(f.automations["issue-labeled"]);
  expect(match(f, { ...event, label: "bug" })).toBeUndefined();
});
it("authenticates a webhook before dispatch", async () => {
  const f = load();
  process.env.ERROR_TRACKER_TOKEN = "test-only";
  const events: Event[] = [];
  const server = receiver(f, async (e) => {
    events.push(e);
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    const addr = server.address();
    if (!addr || typeof addr === "string") throw Error("Missing address");
    const send = (token: string) =>
      fetch("http://127.0.0.1:" + addr.port + "/error-tracker", {
        method: "POST",
        headers: { authorization: "Bearer " + token },
        body: "fixture",
      });
    expect((await send("wrong")).status).toBe(401);
    expect(events).toHaveLength(0);
    expect((await send("test-only")).status).toBe(200);
    expect(match(f, events[0]).stage).toBe("verify");
  } finally {
    server.close();
    delete process.env.ERROR_TRACKER_TOKEN;
  }
});
