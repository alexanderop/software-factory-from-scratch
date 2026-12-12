import type { Edge, Gate, Scope, Stage } from "./config.ts";

export type Session = { worker: string; history: string[] };
export type Driver = {
  perform: (session: Session, name: string, stage: Stage) => Promise<string>;
  choose: (session: Session, choices: string[]) => number;
  answer: (gate: Gate) => Promise<string>;
};
export async function execute(
  scope: Scope,
  driver: Driver,
  entry?: string,
  history: string[] = [],
) {
  let remaining = 32;
  async function walk(
    graph: Scope,
    session: Session,
    first?: string,
  ): Promise<string> {
    function next(edge: Edge) {
      if (typeof edge === "string") return edge;
      const index = driver.choose(
        session,
        edge.map((rule) => rule.when),
      );
      if (!Number.isInteger(index) || !edge[index])
        throw Error("No matching transition");
      return edge[index].stage;
    }
    let name = first ?? next(graph.start.to);
    while (name !== "end") {
      if (remaining-- <= 0) throw Error("Stage limit reached");
      if (!Object.hasOwn(graph.stages, name))
        throw Error("Unknown entry " + name);
      const stage = graph.stages[name];
      const actor =
        stage.worker === session.worker
          ? session
          : { worker: stage.worker, history: [...session.history] };
      const result =
        "prompt" in stage
          ? await driver.perform(actor, name, stage)
          : await walk(stage, actor);
      session.history.push(name + ": " + result);
      for (const gate of Object.values(stage.gates ?? {})) {
        if (
          gate.when &&
          driver.choose(session, [gate.when, "Otherwise, skip this gate."]) !==
            0
        )
          continue;
        const reply = await driver.answer(gate);
        session.history.push("Owner: " + reply);
      }
      name = next(stage.to);
    }
    return session.history.at(-1) ?? "";
  }
  return walk(scope, { worker: scope.worker, history }, entry);
}
