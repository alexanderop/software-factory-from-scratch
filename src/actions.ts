import type { Todo } from "./todos";

export type Action = { label: string; apply: (items: Todo[]) => Todo[] };

export function actions(items: Todo[]): Action[] {
  if (!items.some((item) => item.done)) return [];
  return [{
    label: "Clear completed",
    apply: (current) => current.filter((item) => !item.done),
  }];
}
