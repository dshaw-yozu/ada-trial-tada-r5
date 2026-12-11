import { expect, test } from "@playwright/test";
import { addTask, open, tagsOf, tasks, titles } from "../helpers";

test.use({ video: "on", launchOptions: { slowMo: 250 } });

test(
  "walkthrough D-1",
  {
    tag: ["@AC-1", "@AC-2", "@AC-3", "@AC-4", "@AC-5", "@R-2", "@R-12"],
    annotation: [
      { type: "covers", description: "src/App.tsx, src/tasks.ts" },
      { type: "level", description: "browser" },
    ],
  },
  async ({ page }, testInfo) => {
    const began = Date.now();
    let start = 0;
    const begin = () => {
      start = Date.now() - began;
    };
    const mark = async (criterion: string, testCase: string) => {
      await testInfo.attach(criterion, { body: await page.screenshot({ fullPage: true }), contentType: "image/png" });
      testInfo.annotations.push({ type: "mark", description: `${criterion} ${testCase} ${start}-${Date.now() - began}` });
    };

    // R-2: add tasks. AC-5 first, while the list is still empty.
    begin();
    await open(page);
    await expect(page.getByText("No tasks yet.")).toBeVisible();
    await expect(page.getByRole("list", { name: "Tasks" })).toHaveCount(0);
    await mark("AC-5", "TC-9");

    begin();
    await addTask(page, "Water the tomato seedlings");
    await expect(titles(page)).toHaveText(["Water the tomato seedlings"]);
    await expect(tasks(page).nth(0)).toHaveText("Water the tomato seedlings");
    await expect(page.getByRole("alert")).toHaveCount(0);
    await mark("AC-3", "TC-5");

    begin();
    await addTask(page, "Renew the bike insurance", { dueDate: "2027-03-14", tags: "home, admin" });
    await expect(tagsOf(page, 0)).toHaveText(["home", "admin"]);
    await expect(tasks(page).nth(0).locator("time")).toHaveText("Due 14 March 2027");
    await mark("AC-4", "TC-6");

    begin();
    await addTask(page, "Buy oat milk", { tags: "errands" });
    await expect(titles(page)).toHaveText(["Buy oat milk", "Renew the bike insurance", "Water the tomato seedlings"]);
    await mark("AC-1", "TC-1");

    // R-12: keep the list. The reload shows the same three tasks, in order, with their due date and tags.
    begin();
    await page.reload();
    await expect(titles(page)).toHaveText(["Buy oat milk", "Renew the bike insurance", "Water the tomato seedlings"]);
    await expect(tagsOf(page, 0)).toHaveText(["errands"]);
    await expect(tasks(page).nth(1).locator("time")).toHaveText("Due 14 March 2027");
    await expect(tagsOf(page, 1)).toHaveText(["home", "admin"]);
    await expect(tasks(page).nth(2)).toHaveText("Water the tomato seedlings");
    await mark("AC-2", "TC-2");
  },
);
