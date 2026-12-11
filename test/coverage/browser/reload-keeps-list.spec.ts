import { expect, type Page, test } from "@playwright/test";

async function addTask(page: Page, title: string, options: { dueDate?: string; tags?: string } = {}) {
  await page.getByLabel("Title").fill(title);
  if (options.dueDate) await page.getByLabel("Due date (optional)").fill(options.dueDate);
  if (options.tags) await page.getByLabel("Tags (optional, separated by commas)").fill(options.tags);
  await page.getByRole("button", { name: "Add task" }).click();
  await expect(page.getByLabel("Title")).toHaveValue("");
}

function tasks(page: Page) {
  return page.getByRole("list", { name: "Tasks" }).locator(":scope > li");
}

async function expectList(page: Page) {
  await expect(tasks(page).locator(":scope > span")).toHaveText([
    "Buy oat milk",
    "Renew the bike insurance",
    "Water the tomato seedlings",
  ]);

  const oatMilk = tasks(page).nth(0);
  await expect(oatMilk.getByRole("list", { name: "Tags" }).getByRole("listitem")).toHaveText(["errands"]);
  await expect(oatMilk.locator("time")).toHaveCount(0);

  const bikeInsurance = tasks(page).nth(1);
  await expect(bikeInsurance.locator("time")).toHaveText("Due 14 March 2027");
  await expect(bikeInsurance.locator("time")).toHaveAttribute("datetime", "2027-03-14");
  await expect(bikeInsurance.getByRole("list", { name: "Tags" }).getByRole("listitem")).toHaveText(["home", "admin"]);

  const seedlings = tasks(page).nth(2);
  await expect(seedlings).toHaveText("Water the tomato seedlings");
  await expect(seedlings.locator("time")).toHaveCount(0);
  await expect(seedlings.getByRole("list", { name: "Tags" })).toHaveCount(0);
}

test(
  "TC-2 After a reload the list shows the same tasks, in the same order, with the same due date and tags",
  {
    tag: ["@R-12", "@AC-2"],
    annotation: [
      { type: "covers", description: "src/App.tsx, src/tasks.ts" },
      { type: "level", description: "browser" },
    ],
  },
  async ({ page }, testInfo) => {
    await page.goto("/");
    await expect(page.getByText("No tasks yet.")).toBeVisible();
    await addTask(page, "Water the tomato seedlings");
    await addTask(page, "Renew the bike insurance", { dueDate: "2027-03-14", tags: "home, admin" });
    await addTask(page, "Buy oat milk", { tags: "errands" });
    await expectList(page);

    await page.reload();

    await expect(page.getByRole("heading", { level: 1, name: "Ta-Da tasks" })).toBeVisible();
    await expectList(page);
    await expect(page.getByText("No tasks yet.")).toHaveCount(0);
    await expect(page.getByRole("alert")).toHaveCount(0);
    await testInfo.attach("TC-2 expected result: the list after the reload", {
      body: await page.screenshot({ fullPage: true }),
      contentType: "image/png",
    });
  },
);
