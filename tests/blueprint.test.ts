import { it, expect } from "vitest";
import { load } from "../runtime/config.ts";
import { execute, type Session } from "../runtime/blueprint.ts";
it("keeps the foreman's session and dispatches a separate builder", async () => {
  const sessions = new Map<string, Session>();
  const history: string[] = [];
  await execute(
    load().manifest.blueprint!,
    {
      async perform(actor, name) {
        sessions.set(name, actor);
        return name;
      },
      choose: () => 1,
      answer: async () => {
        throw Error("Gate should stay closed");
      },
    },
    undefined,
    history,
  );
  expect(sessions.get("checks")).toBe(sessions.get("handoff"));
  expect(sessions.get("build")).not.toBe(sessions.get("handoff"));
  expect(sessions.get("build")!.history).toEqual([
    "triage: triage",
    "plan: plan",
  ]);
  expect(history.at(-1)).toBe("handoff: handoff");
});
it("waits for a gate answer before choosing the first matching route", async () => {
  const history: string[] = [];
  await execute(
    load().manifest.blueprint!,
    {
      async perform(_, name) {
        return name;
      },
      choose: () => 0,
      answer: async () => "stop",
    },
    undefined,
    history,
  );
  expect(history).toEqual(["triage: triage", "plan: plan", "Owner: stop"]);
});
it("returns the child result before continuing an outer scope", async () => {
  const history: string[] = [];
  const graph = {
    worker: "foreman",
    start: { to: "editing" },
    stages: {
      editing: {
        worker: "editor",
        start: { to: "draft" },
        stages: {
          draft: { worker: "editor", prompt: "Draft", to: "proofread" },
          proofread: { worker: "reviewer", prompt: "Check", to: "end" },
        },
        to: "finish",
      },
      finish: { worker: "foreman", prompt: "Summarize", to: "end" },
    },
  };
  await execute(
    graph,
    {
      async perform(_, name) {
        return name;
      },
      choose: () => 0,
      answer: async () => "",
    },
    undefined,
    history,
  );
  expect(history).toEqual(["editing: proofread: proofread", "finish: finish"]);
});
