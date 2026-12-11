import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { chromium, expect, test } from "@playwright/test";
import { addTask, browserLevel, covers, open, shoot, tagsOf, tasks, titles } from "./helpers";

const annotation = [covers, browserLevel];

test(
  "TC-3 A task added after a reload goes on top of the kept tasks, and the whole list survives a second reload",
  { tag: ["@R-12", "@AC-2"], annotation },
  async ({ page }, testInfo) => {
    await open(page);
    await addTask(page, "Water the tomato seedlings");
    await addTask(page, "Buy oat milk", { tags: "errands" });
    await page.reload();
    await expect(titles(page)).toHaveText(["Buy oat milk", "Water the tomato seedlings"]);

    await addTask(page, "Book the van for Saturday");
    await expect(titles(page)).toHaveText(["Book the van for Saturday", "Buy oat milk", "Water the tomato seedlings"]);
    await page.reload();

    await expect(titles(page)).toHaveText(["Book the van for Saturday", "Buy oat milk", "Water the tomato seedlings"]);
    await expect(tagsOf(page, 1)).toHaveText(["errands"]);
    await shoot(page, testInfo, "TC-3 expected result: three tasks after the second reload");
  },
);

test(
  "TC-4 The list is the same after the browser is closed and opened again",
  { tag: ["@R-12", "@AC-2"], annotation },
  async ({ baseURL }, testInfo) => {
    // One browser profile on disk, closed and opened again, as a person closes the browser at the end of the day.
    const profile = await mkdtemp(path.join(tmpdir(), "tada-profile-"));
    try {
      const first = await chromium.launchPersistentContext(profile, { baseURL });
      const before = first.pages()[0] ?? (await first.newPage());
      await open(before);
      await addTask(before, "Water the tomato seedlings");
      await addTask(before, "Renew the bike insurance", { dueDate: "2027-03-14", tags: "home, admin" });
      await first.close();

      const second = await chromium.launchPersistentContext(profile, { baseURL });
      try {
        const page = second.pages()[0] ?? (await second.newPage());
        await open(page);

        await expect(titles(page)).toHaveText(["Renew the bike insurance", "Water the tomato seedlings"]);
        await expect(tasks(page).nth(0).locator("time")).toHaveText("Due 14 March 2027");
        await expect(tagsOf(page, 0)).toHaveText(["home", "admin"]);
        await expect(tasks(page).nth(1)).toHaveText("Water the tomato seedlings");
        await shoot(page, testInfo, "TC-4 expected result: the list after the browser is opened again");
      } finally {
        await second.close();
      }
    } finally {
      await rm(profile, { recursive: true, force: true });
    }
  },
);

test(
  "TC-5 A task with only a title, no due date and no tags, is accepted and shown",
  { tag: ["@R-2", "@AC-3"], annotation },
  async ({ page }, testInfo) => {
    await open(page);
    await expect(page.getByText("No tasks yet.")).toBeVisible();

    await page.getByLabel("Title").fill("Water the tomato seedlings");
    await expect(page.getByLabel("Due date (optional)")).toHaveValue("");
    await expect(page.getByLabel("Tags (optional, separated by commas)")).toHaveValue("");
    await page.getByRole("button", { name: "Add task" }).click();

    await expect(titles(page)).toHaveText(["Water the tomato seedlings"]);
    await expect(tasks(page).nth(0)).toHaveText("Water the tomato seedlings");
    await expect(tasks(page).nth(0).locator("time")).toHaveCount(0);
    await expect(tasks(page).nth(0).getByRole("list", { name: "Tags" })).toHaveCount(0);
    await expect(page.getByRole("alert")).toHaveCount(0);
    await expect(page.getByRole("status")).toHaveCount(0);
    await expect(page.getByText(/due date|tag/i).and(page.locator(":not(label)"))).toHaveCount(0);
    await shoot(page, testInfo, "TC-5 expected result: the title-only task is listed");
  },
);

test(
  "TC-6 A task added with two tags, the fewest that count as more than one, shows both tags",
  { tag: ["@R-2", "@AC-4"], annotation },
  async ({ page }, testInfo) => {
    await open(page);

    await addTask(page, "Renew the bike insurance", { dueDate: "2027-03-14", tags: "home, admin" });

    await expect(titles(page)).toHaveText(["Renew the bike insurance"]);
    await expect(tagsOf(page, 0)).toHaveText(["home", "admin"]);
    await expect(tasks(page).nth(0).locator("time")).toHaveText("Due 14 March 2027");
    await shoot(page, testInfo, "TC-6 expected result: both tags are shown");
  },
);

test(
  "TC-7 A task added with four tags shows every one of them",
  { tag: ["@R-2", "@AC-4"], annotation },
  async ({ page }, testInfo) => {
    await open(page);

    await addTask(page, "Plan the allotment rota", { tags: "garden, weekend, shared, spring" });

    await expect(titles(page)).toHaveText(["Plan the allotment rota"]);
    await expect(tagsOf(page, 0)).toHaveText(["garden", "weekend", "shared", "spring"]);
    await shoot(page, testInfo, "TC-7 expected result: all four tags are shown");
  },
);

test(
  "TC-8 A task with the same title as one already in the list is added as a second task, on top",
  { tag: ["@R-2", "@AC-1"], annotation },
  async ({ page }, testInfo) => {
    await open(page);
    await addTask(page, "Buy oat milk", { tags: "errands" });
    await addTask(page, "Water the tomato seedlings");

    await addTask(page, "Buy oat milk", { tags: "errands" });

    await expect(titles(page)).toHaveText(["Buy oat milk", "Water the tomato seedlings", "Buy oat milk"]);
    await expect(tagsOf(page, 0)).toHaveText(["errands"]);
    await expect(tagsOf(page, 2)).toHaveText(["errands"]);
    await shoot(page, testInfo, "TC-8 expected result: a second Buy oat milk on top");
  },
);

test(
  "TC-9 A person with no tasks yet is told the list is empty",
  { tag: ["@R-2", "@AC-5"], annotation },
  async ({ page }, testInfo) => {
    await open(page);

    await expect(page.getByText("No tasks yet.")).toBeVisible();
    await expect(page.getByRole("list", { name: "Tasks" })).toHaveCount(0);
    await expect(page.getByRole("listitem")).toHaveCount(0);
    await shoot(page, testInfo, "TC-9 expected result: the list says there are no tasks yet");
  },
);

test(
  "TC-10 The empty-list message goes once the first task is added",
  { tag: ["@R-2", "@AC-5"], annotation },
  async ({ page }, testInfo) => {
    await open(page);
    await expect(page.getByText("No tasks yet.")).toBeVisible();

    await addTask(page, "Book the van for Saturday");

    await expect(titles(page)).toHaveText(["Book the van for Saturday"]);
    await expect(page.getByText("No tasks yet.")).toHaveCount(0);
    await shoot(page, testInfo, "TC-10 expected result: the task is shown and the empty message has gone");
  },
);
