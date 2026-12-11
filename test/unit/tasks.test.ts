import { beforeEach, describe, expect, test } from "vitest";
import { addTask, loadTasks, parseTags, saveTasks, STORAGE_KEY, type Task } from "../../src/tasks";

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
    expect(loadTasks()).toEqual([]);
  });

  test("keep every task, in order, with its due date and tags", () => {
    let tasks: Task[] = [];
    tasks = addTask(tasks, { title: "Water the tomato seedlings" });
    tasks = addTask(tasks, { title: "Renew the bike insurance", dueDate: "2027-03-14", tags: "home, admin" });
    tasks = addTask(tasks, { title: "Buy oat milk", tags: "errands" });

    saveTasks(tasks);

    expect(loadTasks()).toEqual(tasks);
  });

  test("load an empty list from stored data that is not JSON", () => {
    localStorage.setItem(STORAGE_KEY, "not json {");

    expect(loadTasks()).toEqual([]);
  });

  test("load an empty list from stored data that is not a list", () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ title: "Buy oat milk" }));

    expect(loadTasks()).toEqual([]);
  });

  test("drop stored entries that are not tasks", () => {
    const valid: Task = { id: "a1", title: "Buy oat milk", dueDate: null, tags: ["errands"] };
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([
        valid,
        null,
        "Book the van for Saturday",
        { id: "a2", title: 7, dueDate: null, tags: [] },
        { id: "a3", title: "Plan the allotment rota", dueDate: 20270314, tags: [] },
        { id: "a4", title: "Plan the allotment rota", dueDate: null, tags: ["garden", 2] },
        { id: "a5", title: "Plan the allotment rota", dueDate: null },
      ]),
    );

    expect(loadTasks()).toEqual([valid]);
  });

  test("load an empty list when storage cannot be read", () => {
    const broken = {
      getItem: () => {
        throw new Error("storage is switched off");
      },
    } as unknown as Storage;

    expect(loadTasks(broken)).toEqual([]);
  });

  test("save reports that the list was kept", () => {
    const tasks = addTask([], { title: "Buy oat milk" });

    expect(saveTasks(tasks)).toBe(true);
    expect(loadTasks()).toEqual(tasks);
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
