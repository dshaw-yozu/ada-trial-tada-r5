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

export type StoredList = {
  tasks: Task[];
  // True when some or all of the stored list could not be read, so tasks may be missing.
  unreadable: boolean;
  // False when saving could lose stored data: it could not be read, and no copy of it could be kept.
  canSave: boolean;
};

// Raw stored lists that could not be read, kept as a JSON list of strings so a save never loses them.
export const BACKUP_KEY = "tada.tasks.unreadable";

function readBackups(stored: string | null): string[] {
  if (stored === null) return [];
  try {
    const parsed: unknown = JSON.parse(stored);
    if (Array.isArray(parsed) && parsed.every((value) => typeof value === "string")) return parsed;
  } catch {
    // A backup in another shape is kept whole, as one entry.
  }
  return [stored];
}

function backUp(raw: string, storage: Storage): boolean {
  try {
    const backups = readBackups(storage.getItem(BACKUP_KEY));
    if (!backups.includes(raw)) storage.setItem(BACKUP_KEY, JSON.stringify([...backups, raw]));
    return true;
  } catch {
    return false;
  }
}

// Stored data that cannot be read in full is backed up before anything may be saved over it.
// The browser's storage is reached inside the try: where site data is blocked, even reaching it throws.
export function loadTasks(given?: Storage): StoredList {
  let storage: Storage;
  let stored: string | null;
  try {
    storage = given ?? localStorage;
    stored = storage.getItem(STORAGE_KEY);
  } catch {
    // Storage that cannot be read may still hold a list, so nothing is saved over it.
    return { tasks: [], unreadable: false, canSave: false };
  }
  if (stored === null) return { tasks: [], unreadable: false, canSave: true };

  let parsed: unknown;
  try {
    parsed = JSON.parse(stored);
  } catch {
    parsed = null;
  }
  const tasks = Array.isArray(parsed) ? parsed.filter(isTask) : [];
  if (Array.isArray(parsed) && tasks.length === parsed.length) return { tasks, unreadable: false, canSave: true };

  return { tasks, unreadable: true, canSave: backUp(stored, storage) };
}

// Gives false when storage is full or switched off, so the caller can say the list was not kept.
export function saveTasks(tasks: Task[], storage?: Storage): boolean {
  try {
    (storage ?? localStorage).setItem(STORAGE_KEY, JSON.stringify(tasks));
    return true;
  } catch {
    return false;
  }
}
