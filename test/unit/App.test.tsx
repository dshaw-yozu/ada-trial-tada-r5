import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { App } from "../../src/App";
import { BACKUP_KEY, STORAGE_KEY } from "../../src/tasks";

beforeEach(() => {
  localStorage.clear();
});

function addTask(title: string, options: { dueDate?: string; tags?: string } = {}) {
  fireEvent.change(screen.getByLabelText("Title"), { target: { value: title } });
  if (options.dueDate) fireEvent.change(screen.getByLabelText("Due date (optional)"), { target: { value: options.dueDate } });
  if (options.tags) fireEvent.change(screen.getByLabelText("Tags (optional, separated by commas)"), { target: { value: options.tags } });
  fireEvent.click(screen.getByRole("button", { name: "Add task" }));
}

function taskItems() {
  return within(screen.getByRole("list", { name: "Tasks" }))
    .getAllByRole("listitem")
    .filter((item) => item.parentElement?.getAttribute("aria-label") === "Tasks");
}

function taskTitles() {
  return taskItems().map((item) => item.querySelector("span")?.textContent);
}

test("the app shows its name as the page's heading", () => {
  render(<App />);

  expect(screen.getByRole("heading", { level: 1, name: "Ta-Da tasks" })).toBeDefined();
});

test("an empty list says there are no tasks yet", () => {
  render(<App />);

  expect(screen.getByText("No tasks yet.")).toBeDefined();
  expect(screen.queryByRole("list", { name: "Tasks" })).toBeNull();
});

test("the empty message goes once the first task is added", () => {
  render(<App />);

  addTask("Book the van for Saturday");

  expect(screen.queryByText("No tasks yet.")).toBeNull();
  expect(taskTitles()).toEqual(["Book the van for Saturday"]);
});

test("a newly added task appears at the top of the list", () => {
  render(<App />);

  addTask("Water the tomato seedlings");
  addTask("Renew the bike insurance");

  expect(taskTitles()).toEqual(["Renew the bike insurance", "Water the tomato seedlings"]);
});

test("a task with only a title is accepted and shows no due date or tags", () => {
  render(<App />);

  addTask("Water the tomato seedlings");

  const [item] = taskItems();
  expect(item.textContent).toBe("Water the tomato seedlings");
  expect(within(item).queryByRole("list", { name: "Tags" })).toBeNull();
});

test("a task added with several tags shows every tag and its due date", () => {
  render(<App />);

  addTask("Plan the allotment rota", { dueDate: "2027-03-14", tags: "garden, weekend, shared, spring" });

  const [item] = taskItems();
  const tags = within(within(item).getByRole("list", { name: "Tags" })).getAllByRole("listitem");
  expect(tags.map((tag) => tag.textContent)).toEqual(["garden", "weekend", "shared", "spring"]);
  expect(within(item).getByText("Due 14 March 2027")).toBeDefined();
});

test("a repeated title is added as a second task on top", () => {
  render(<App />);

  addTask("Buy oat milk");
  addTask("Water the tomato seedlings");
  addTask("Buy oat milk");

  expect(taskTitles()).toEqual(["Buy oat milk", "Water the tomato seedlings", "Buy oat milk"]);
});

test("a blank title adds nothing and keeps what was typed in the other fields", () => {
  render(<App />);

  addTask("   ", { tags: "errands" });

  expect(screen.getByText("No tasks yet.")).toBeDefined();
  expect((screen.getByLabelText("Tags (optional, separated by commas)") as HTMLInputElement).value).toBe("errands");
});

test("the form is cleared after a task is added", () => {
  render(<App />);

  addTask("Renew the bike insurance", { dueDate: "2027-03-14", tags: "home, admin" });

  expect((screen.getByLabelText("Title") as HTMLInputElement).value).toBe("");
  expect((screen.getByLabelText("Due date (optional)") as HTMLInputElement).value).toBe("");
  expect((screen.getByLabelText("Tags (optional, separated by commas)") as HTMLInputElement).value).toBe("");
});

test("the list is the same when the app is opened again", () => {
  const { unmount } = render(<App />);
  addTask("Water the tomato seedlings");
  addTask("Renew the bike insurance", { dueDate: "2027-03-14", tags: "home, admin" });
  addTask("Buy oat milk", { tags: "errands" });
  const before = taskItems().map((item) => item.textContent);
  unmount();

  render(<App />);

  expect(taskTitles()).toEqual(["Buy oat milk", "Renew the bike insurance", "Water the tomato seedlings"]);
  expect(taskItems().map((item) => item.textContent)).toEqual(before);
});

test("a stored due date that is not a date is shown as stored", () => {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify([{ id: "a1", title: "Plan the allotment rota", dueDate: "next spring", tags: [] }]),
  );

  render(<App />);

  expect(screen.getByText("Due next spring")).toBeDefined();
});

describe("when the browser cannot store the list", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  function failWrites() {
    return vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("storage is full");
    });
  }

  test("the task is not shown as added, the person is told, and the form keeps what they typed", () => {
    render(<App />);
    failWrites();

    addTask("Renew the bike insurance", { dueDate: "2027-03-14", tags: "home, admin" });

    expect(screen.getByRole("alert").textContent).toContain("Your task was not saved");
    expect(screen.getByText("No tasks yet.")).toBeDefined();
    expect((screen.getByLabelText("Title") as HTMLInputElement).value).toBe("Renew the bike insurance");
    expect((screen.getByLabelText("Due date (optional)") as HTMLInputElement).value).toBe("2027-03-14");
    expect((screen.getByLabelText("Tags (optional, separated by commas)") as HTMLInputElement).value).toBe("home, admin");
  });

  test("tasks kept before the failure stay listed and stored", () => {
    const { unmount } = render(<App />);
    addTask("Water the tomato seedlings");
    failWrites();

    addTask("Buy oat milk", { tags: "errands" });

    expect(taskTitles()).toEqual(["Water the tomato seedlings"]);
    vi.restoreAllMocks();
    unmount();
    render(<App />);
    expect(taskTitles()).toEqual(["Water the tomato seedlings"]);
  });

  test("trying again once storage works adds the task, keeps it and clears the message", () => {
    const { unmount } = render(<App />);
    const setItem = failWrites();
    addTask("Book the van for Saturday");
    setItem.mockRestore();

    fireEvent.click(screen.getByRole("button", { name: "Add task" }));

    expect(screen.queryByRole("alert")).toBeNull();
    expect(taskTitles()).toEqual(["Book the van for Saturday"]);
    unmount();
    render(<App />);
    expect(taskTitles()).toEqual(["Book the van for Saturday"]);
  });
});

describe("when the stored list cannot be read in full", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  test("a list that is not JSON is reported, and adding a task keeps a copy of it", () => {
    localStorage.setItem(STORAGE_KEY, "not json {");

    render(<App />);
    expect(screen.getByRole("status").textContent).toContain("Your saved list could not be read in full");
    addTask("Buy oat milk");

    expect(taskTitles()).toEqual(["Buy oat milk"]);
    expect(JSON.parse(localStorage.getItem(BACKUP_KEY)!)).toEqual(["not json {"]);
  });

  test("tasks that can be read are shown, and the whole stored list is kept after an add", () => {
    const raw = JSON.stringify([
      { id: "a1", title: "Water the tomato seedlings", dueDate: null, tags: [] },
      { id: "a2", title: 7, dueDate: null, tags: [] },
    ]);
    localStorage.setItem(STORAGE_KEY, raw);
    const { unmount } = render(<App />);
    expect(screen.getByRole("status")).toBeDefined();

    addTask("Buy oat milk");

    expect(taskTitles()).toEqual(["Buy oat milk", "Water the tomato seedlings"]);
    expect(JSON.parse(localStorage.getItem(BACKUP_KEY)!)).toEqual([raw]);
    unmount();
    render(<App />);
    expect(screen.queryByRole("status")).toBeNull();
    expect(taskTitles()).toEqual(["Buy oat milk", "Water the tomato seedlings"]);
  });

  test("a list that cannot be backed up is not saved over, and the task is not shown as added", () => {
    localStorage.setItem(STORAGE_KEY, "not json {");
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("storage is full");
    });
    render(<App />);
    vi.restoreAllMocks();

    addTask("Buy oat milk");

    expect(screen.getByRole("alert").textContent).toContain("Your task was not saved");
    expect(screen.getByText("No tasks yet.")).toBeDefined();
    expect(localStorage.getItem(STORAGE_KEY)).toBe("not json {");
  });

  test("a list that is read in full gives no notice", () => {
    render(<App />);

    expect(screen.queryByRole("status")).toBeNull();
  });
});
