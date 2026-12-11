import { expect, type Page, test } from "@playwright/test";

// Far behind UTC, a due date read or shown in local time would fall on the day before.
test.use({ timezoneId: "Pacific/Honolulu" });

test("the app opens on its heading", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveTitle("Ta-Da tasks");
  await expect(page.getByRole("heading", { level: 1, name: "Ta-Da tasks" })).toBeVisible();
});

async function addTask(page: Page, title: string, options: { dueDate?: string; tags?: string } = {}) {
  await page.getByLabel("Title").fill(title);
  if (options.dueDate) await page.getByLabel("Due date (optional)").fill(options.dueDate);
  if (options.tags) await page.getByLabel("Tags (optional, separated by commas)").fill(options.tags);
  await page.getByRole("button", { name: "Add task" }).click();
  // The form clears only once the task is kept.
  await expect(page.getByLabel("Title")).toHaveValue("");
}

test("added tasks are kept across a reload, newest first, with their due date and tags", { tag: ["@D-1"] }, async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("No tasks yet.")).toBeVisible();
  await addTask(page, "Water the tomato seedlings");
  await addTask(page, "Renew the bike insurance", { dueDate: "2027-03-14", tags: "home, admin" });
  await addTask(page, "Buy oat milk", { tags: "errands" });

  await page.reload();

  const tasks = page.getByRole("list", { name: "Tasks" }).locator(":scope > li");
  await expect(tasks.locator(":scope > span")).toHaveText(["Buy oat milk", "Renew the bike insurance", "Water the tomato seedlings"]);
  await expect(tasks.nth(0).getByRole("list", { name: "Tags" }).getByRole("listitem")).toHaveText(["errands"]);
  await expect(tasks.nth(1).getByText("Due 14 March 2027")).toBeVisible();
  await expect(tasks.nth(1).getByRole("list", { name: "Tags" }).getByRole("listitem")).toHaveText(["home", "admin"]);
  await expect(tasks.nth(2)).toHaveText("Water the tomato seedlings");
});
