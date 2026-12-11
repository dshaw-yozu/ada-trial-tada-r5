import { expect, type Page, type TestInfo } from "@playwright/test";

export const covers = { type: "covers", description: "src/App.tsx, src/tasks.ts" };
export const browserLevel = { type: "level", description: "browser" };

export async function open(page: Page) {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Ta-Da tasks" })).toBeVisible();
}

export async function fillTask(page: Page, title: string, options: { dueDate?: string; tags?: string } = {}) {
  await page.getByLabel("Title").fill(title);
  if (options.dueDate) await page.getByLabel("Due date (optional)").fill(options.dueDate);
  if (options.tags) await page.getByLabel("Tags (optional, separated by commas)").fill(options.tags);
  await page.getByRole("button", { name: "Add task" }).click();
}

// Adds a task through the form and waits until the app has taken it: the form clears only once it is kept.
export async function addTask(page: Page, title: string, options: { dueDate?: string; tags?: string } = {}) {
  await fillTask(page, title, options);
  await expect(page.getByLabel("Title")).toHaveValue("");
}

export function tasks(page: Page) {
  return page.getByRole("list", { name: "Tasks" }).locator(":scope > li");
}

export function titles(page: Page) {
  return tasks(page).locator(":scope > span");
}

export function tagsOf(page: Page, index: number) {
  return tasks(page).nth(index).getByRole("list", { name: "Tags" }).getByRole("listitem");
}

export async function shoot(page: Page, testInfo: TestInfo, name: string) {
  await testInfo.attach(name, { body: await page.screenshot({ fullPage: true }), contentType: "image/png" });
}
