import { expect, it } from "vitest";
import { add, type Todo } from "../src/todos";
it("adds trimmed titles and ignores whitespace", () => {
  const list: Todo[] = [];
  add(list, " Buy coffee ");
  add(list, "  ");
  expect(list).toEqual([{ title: "Buy coffee", done: false }]);
});
