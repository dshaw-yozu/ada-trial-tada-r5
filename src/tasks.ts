export type Task = {
  id: string;
  title: string;
  dueDate: string | null;
  tags: string[];
};

export type NewTask = {
  title: string;
  dueDate?: string;
  tags?: string;
};

export const STORAGE_KEY = "tada.tasks";

let lastId = 0;

function nextId(): string {
  lastId += 1;
  return `${Date.now().toString(36)}-${lastId.toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function parseTags(input: string): string[] {
  return input
    .split(",")
    .map((tag) => tag.trim())
    .filter((tag) => tag !== "");
}

// The newest task goes first. A blank title adds nothing.
export function addTask(tasks: Task[], input: NewTask): Task[] {
  const title = input.title.trim();
  if (title === "") return tasks;

  const task: Task = {
    id: nextId(),
    title,
    dueDate: input.dueDate ? input.dueDate : null,
    tags: parseTags(input.tags ?? ""),
  };
  return [task, ...tasks];
}

function isTask(value: unknown): value is Task {
  if (typeof value !== "object" || value === null) return false;
  const task = value as Record<string, unknown>;
  return (
    typeof task.id === "string" &&
    typeof task.title === "string" &&
    (task.dueDate === null || typeof task.dueDate === "string") &&
    Array.isArray(task.tags) &&
    task.tags.every((tag) => typeof tag === "string")
  );
}

// Stored data that cannot be read is treated as an empty list.
export function loadTasks(storage: Storage = localStorage): Task[] {
  try {
    const stored = storage.getItem(STORAGE_KEY);
    if (stored === null) return [];
    const parsed: unknown = JSON.parse(stored);
    return Array.isArray(parsed) ? parsed.filter(isTask) : [];
  } catch {
    return [];
  }
}

// Gives false when storage is full or switched off, so the caller can say the list was not kept.
export function saveTasks(tasks: Task[], storage: Storage = localStorage): boolean {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    return true;
  } catch {
    return false;
  }
}
