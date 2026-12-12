import { createServer } from "node:http";
import { timingSafeEqual } from "node:crypto";
import type { Factory } from "./config.ts";

export type Event = {
  provider: string;
  event: string;
  label?: string;
  cron?: string;
  source?: string;
  request: string;
};
export function match(factory: Factory, event: Event) {
  const found = Object.values(factory.automations).filter(
    (a) =>
      a.enabled !== false &&
      a.triggers.some(
        (t) =>
          t.provider === event.provider &&
          t.event === event.event &&
          (!t.schedule || t.schedule.cron === event.cron) &&
          Object.entries(t.filter ?? {}).every(([key, filter]) => {
            if (key === "source") return event.source === filter;
            if (
              key === "labels" &&
              typeof filter === "object" &&
              filter &&
              "in" in filter &&
              Array.isArray(filter.in)
            )
              return filter.in.includes(event.label);
            return false;
          }),
      ),
  );
  if (found.length > 1)
    throw Error("Choose one matching automation for this example");
  return found[0];
}

export function github(payload: unknown): Event {
  if (!payload || typeof payload !== "object")
    throw Error("Missing GitHub event");
  if ("schedule" in payload && typeof payload.schedule === "string")
    return {
      provider: "schedule",
      event: "cron_fired",
      cron: payload.schedule,
      request: "Weekly smoke test",
    };
  if (
    !("action" in payload) ||
    payload.action !== "labeled" ||
    !("label" in payload) ||
    !("issue" in payload)
  )
    throw Error("Expected an issue label event");
  const { issue, label } = payload;
  if (
    !label ||
    typeof label !== "object" ||
    !("name" in label) ||
    typeof label.name !== "string" ||
    !issue ||
    typeof issue !== "object" ||
    !("title" in issue) ||
    typeof issue.title !== "string"
  )
    throw Error("Malformed issue");
  const body =
    "body" in issue && typeof issue.body === "string" ? issue.body : "";
  return {
    provider: "github",
    event: "issue_labeled",
    label: label.name,
    request: issue.title + "\n" + body,
  };
}

export function receiver(
  factory: Factory,
  trigger: (event: Event) => Promise<void>,
) {
  const hook = factory.hooks["error-tracker"];
  const key = process.env[hook.secretName];
  if (!key || hook.enabled === false || hook.authMode !== "token")
    throw Error("Enable token auth and set " + hook.secretName);
  const expected = Buffer.from("Bearer " + key);
  let busy = false;
  return createServer(async (req, res) => {
    const reply = (status: number, text: string) => {
      res.writeHead(status);
      res.end(text + "\n");
    };
    if (req.method !== "POST" || req.url !== "/error-tracker")
      return reply(404, "Unknown endpoint");
    const auth = Buffer.from(req.headers.authorization ?? "");
    if (auth.length !== expected.length || !timingSafeEqual(auth, expected))
      return reply(401, "Unauthorized");
    if (busy) return reply(409, "Already checking");
    busy = true;
    try {
      let request = "";
      for await (const chunk of req) {
        request += chunk;
        if (request.length > 4096) return reply(413, "Too large");
      }
      await trigger({
        provider: "webhook",
        event: "received",
        source: "error-tracker",
        request,
      });
      reply(200, "Check passed");
    } catch {
      reply(500, "Check failed");
    } finally {
      busy = false;
    }
  });
}
