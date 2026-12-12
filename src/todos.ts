export type Todo = { title: string; done: boolean };
export function add(items: Todo[], title: string) {
  if (title.trim()) items.push({ title: title.trim(), done: false });
}
