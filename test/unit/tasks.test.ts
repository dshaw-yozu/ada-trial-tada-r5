import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { addTask, BACKUP_KEY, loadTasks, parseTags, saveTasks, STORAGE_KEY, type Task } from "../../src/tasks";

beforeEach(() => {
  localStorage.clear();
});

describe("parseTags", () => {
  test("splits on commas and trims each tag", () => {
    expect(parseTags("garden, weekend ,shared")).toEqual(["garden", "weekend", "shared"]);
  });

  test("drops empty parts", () => {
    expect(parseTags(" , home,, admin , ")).toEqual(["home", "admin"]);
  });

  test("gives no tags for an empty input", () => {
    expect(parseTags("")).toEqual([]);
    expect(parseTags("   ")).toEqual([]);
  });

  test("keeps a single tag", () => {
    expect(parseTags("errands")).toEqual(["errands"]);
  });

  test("keeps every tag given, repeats included", () => {
    expect(parseTags("home, home")).toEqual(["home", "home"]);
  });
});

describe("addTask", () => {
  test("puts the new task first and leaves the given list unchanged", () => {
    const first = addTask([], { title: "Water the tomato seedlings" });
    const second = addTask(first, { title: "Renew the bike insurance" });

    expect(second.map((task) => task.title)).toEqual(["Renew the bike insurance", "Water the tomato seedlings"]);
    expect(first.map((task) => task.title)).toEqual(["Water the tomato seedlings"]);
  });

  test("accepts a title alone, with no due date or tags", () => {
    const [task] = addTask([], { title: "Water the tomato seedlings", dueDate: "", tags: "" });

    expect(task).toMatchObject({ title: "Water the tomato seedlings", dueDate: null, tags: [] });
  });

  test("keeps the due date and every tag given", () => {
    const [task] = addTask([], { title: "Renew the bike insurance", dueDate: "2027-03-14", tags: "home, admin" });

    expect(task).toMatchObject({ dueDate: "2027-03-14", tags: ["home", "admin"] });
  });

  test("trims the title", () => {
    const [task] = addTask([], { title: "  Buy oat milk  " });

    expect(task.title).toBe("Buy oat milk");
  });

  test("adds nothing for a blank title", () => {
    const tasks = addTask([], { title: "Buy oat milk" });

    expect(addTask(tasks, { title: "   ", tags: "errands" })).toBe(tasks);
  });

  test("gives two tasks with the same title different ids", () => {
    const tasks = addTask(addTask([], { title: "Buy oat milk" }), { title: "Buy oat milk" });

    expect(tasks).toHaveLength(2);
    expect(tasks[0].id).not.toBe(tasks[1].id);
  });
});

describe("loadTasks and saveTasks", () => {
  test("load an empty list when nothing is stored", () => {
    expect(loadTasks()).toEqual({ tasks: [], unreadable: false, canSave: true });
  });

  test("keep every task, in order, with its due date and tags", () => {
    let tasks: Task[] = [];
    tasks = addTask(tasks, { title: "Water the tomato seedlings" });
    tasks = addTask(tasks, { title: "Renew the bike insurance", dueDate: "2027-03-14", tags: "home, admin" });
    tasks = addTask(tasks, { title: "Buy oat milk", tags: "errands" });

    saveTasks(tasks);

    expect(loadTasks()).toEqual({ tasks, unreadable: false, canSave: true });
    expect(localStorage.getItem(BACKUP_KEY)).toBeNull();
  });

  test("an empty stored list is read in full", () => {
    localStorage.setItem(STORAGE_KEY, "[]");

    expect(loadTasks()).toEqual({ tasks: [], unreadable: false, canSave: true });
    expect(localStorage.getItem(BACKUP_KEY)).toBeNull();
  });

  test("stored data that is not JSON is reported and backed up", () => {
    localStorage.setItem(STORAGE_KEY, "not json {");

    expect(loadTasks()).toEqual({ tasks: [], unreadable: true, canSave: true });
    expect(JSON.parse(localStorage.getItem(BACKUP_KEY)!)).toEqual(["not json {"]);
    expect(localStorage.getItem(STORAGE_KEY)).toBe("not json {");
  });

  test("stored data that is not a list is reported and backed up", () => {
    const raw = JSON.stringify({ title: "Buy oat milk" });
    localStorage.setItem(STORAGE_KEY, raw);

    expect(loadTasks()).toEqual({ tasks: [], unreadable: true, canSave: true });
    expect(JSON.parse(localStorage.getItem(BACKUP_KEY)!)).toEqual([raw]);
  });

  test("stored entries that are not tasks are left out, reported and backed up whole", () => {
    const valid: Task = { id: "a1", title: "Buy oat milk", dueDate: null, tags: ["errands"] };
    const raw = JSON.stringify([
      valid,
      null,
      "Book the van for Saturday",
      { id: "a2", title: 7, dueDate: null, tags: [] },
      { id: "a3", title: "Plan the allotment rota", dueDate: 20270314, tags: [] },
      { id: "a4", title: "Plan the allotment rota", dueDate: null, tags: ["garden", 2] },
      { id: "a5", title: "Plan the allotment rota", dueDate: null },
    ]);
    localStorage.setItem(STORAGE_KEY, raw);

    expect(loadTasks()).toEqual({ tasks: [valid], unreadable: true, canSave: true });
    expect(JSON.parse(localStorage.getItem(BACKUP_KEY)!)).toEqual([raw]);
  });

  test("the backup survives saving a new list over the unreadable one", () => {
    localStorage.setItem(STORAGE_KEY, "not json {");
    const { tasks } = loadTasks();

    expect(saveTasks(addTask(tasks, { title: "Buy oat milk" }))).toBe(true);

    expect(JSON.parse(localStorage.getItem(BACKUP_KEY)!)).toEqual(["not json {"]);
    expect(loadTasks()).toMatchObject({ tasks: [{ title: "Buy oat milk" }], unreadable: false });
  });

  test("loading the same unreadable data again keeps one copy of it", () => {
    localStorage.setItem(STORAGE_KEY, "not json {");

    loadTasks();
    loadTasks();

    expect(JSON.parse(localStorage.getItem(BACKUP_KEY)!)).toEqual(["not json {"]);
  });

  test("a later unreadable list is backed up beside the earlier one", () => {
    localStorage.setItem(STORAGE_KEY, "not json {");
    loadTasks();
    localStorage.setItem(STORAGE_KEY, "[1, 2]");

    loadTasks();

    expect(JSON.parse(localStorage.getItem(BACKUP_KEY)!)).toEqual(["not json {", "[1, 2]"]);
  });

  test("a backup in another shape is kept, with the new copy beside it", () => {
    localStorage.setItem(BACKUP_KEY, "left by hand");
    localStorage.setItem(STORAGE_KEY, "not json {");

    loadTasks();

    expect(JSON.parse(localStorage.getItem(BACKUP_KEY)!)).toEqual(["left by hand", "not json {"]);
  });

  test("a backup that is JSON but not a list of strings is kept whole", () => {
    localStorage.setItem(BACKUP_KEY, "[3]");
    localStorage.setItem(STORAGE_KEY, "not json {");

    loadTasks();

    expect(JSON.parse(localStorage.getItem(BACKUP_KEY)!)).toEqual(["[3]", "not json {"]);
  });

  test("unreadable data that cannot be backed up may not be saved over", () => {
    const full = {
      getItem: (key: string) => (key === STORAGE_KEY ? "not json {" : null),
      setItem: () => {
        throw new Error("storage is full");
      },
    } as unknown as Storage;

    expect(loadTasks(full)).toEqual({ tasks: [], unreadable: true, canSave: false });
  });

  test("storage that cannot be read may not be saved over", () => {
    const broken = {
      getItem: () => {
        throw new Error("storage is switched off");
      },
    } as unknown as Storage;

    expect(loadTasks(broken)).toEqual({ tasks: [], unreadable: false, canSave: false });
  });

  test("save reports that the list was kept", () => {
    const tasks = addTask([], { title: "Buy oat milk" });

    expect(saveTasks(tasks)).toBe(true);
    expect(loadTasks().tasks).toEqual(tasks);
  });

  test("save reports, without throwing, that storage could not be written", () => {
    const full = {
      setItem: () => {
        throw new Error("storage is full");
      },
    } as unknown as Storage;

    expect(saveTasks(addTask([], { title: "Buy oat milk" }), full)).toBe(false);
  });
});

describe("when the browser blocks site data", () => {
  beforeEach(() => {
    vi.spyOn(globalThis, "localStorage", "get").mockImplementation(() => {
      throw new DOMException("The operation is insecure.", "SecurityError");
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  test("load gives an empty list that may not be saved over, without throwing", () => {
    expect(loadTasks()).toEqual({ tasks: [], unreadable: false, canSave: false });
  });

  test("save reports, without throwing, that the list was not kept", () => {
    expect(saveTasks(addTask([], { title: "Buy oat milk" }))).toBe(false);
  });
});
