import type { Todo } from "./todos";

export type Action = { label: string; apply: (items: Todo[]) => Todo[] };

export function actions(_items: Todo[]): Action[] {
  return [];
}
