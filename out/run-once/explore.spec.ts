import { type BrowserType, expect, firefox, type Page, test, webkit } from "@playwright/test";
import { addTask, browserLevel, covers, fillTask, open, shoot, tagsOf, tasks, titles } from "./helpers";

function added(why: string, given: string, when: string, then: string) {
  return [
    covers,
    browserLevel,
    { type: "added", description: why },
    { type: "given", description: given },
    { type: "when", description: when },
    { type: "then", description: then },
  ];
}

const notSaved = "Your task was not saved. The browser could not store it, so it was not added. Try again.";

test(
  "TC-11 A blank title adds nothing and shows no error",
  {
    tag: ["@AC-1", "@R-2"],
    annotation: added(
      "No criterion says what a blank title does; the design left it to the tester to explore, with the plan's reading that it adds nothing.",
      "A person has an empty list.",
      "They type only spaces as the title, with the tag errands, and add it.",
      "No task is added, the list still says No tasks yet, and what they typed in the tags field is kept.",
    ),
  },
  async ({ page }, testInfo) => {
    await open(page);

    await fillTask(page, "   ", { tags: "errands" });

    await expect(page.getByText("No tasks yet.")).toBeVisible();
    await expect(page.getByRole("list", { name: "Tasks" })).toHaveCount(0);
    await expect(page.getByLabel("Tags (optional, separated by commas)")).toHaveValue("errands");
    await page.reload();
    await expect(page.getByText("No tasks yet.")).toBeVisible();
    await shoot(page, testInfo, "TC-11 a blank title adds nothing");
  },
);

test(
  "TC-12 A task added in one tab is kept when a second tab adds a task after it",
  {
    tag: ["@AC-2", "@R-12"],
    annotation: added(
      "Code review comment C-2 found a second tab could save over the first tab's task; a person with two tabs open would notice the loss.",
      "A person has the app open in two tabs, both with an empty list.",
      "They add Book the van for Saturday in the first tab, then Buy oat milk in the second, then reload the first tab.",
      "Both tabs list Buy oat milk above Book the van for Saturday; neither task is lost.",
    ),
  },
  async ({ context }, testInfo) => {
    const tabA = await context.newPage();
    const tabB = await context.newPage();
    await open(tabA);
    await open(tabB);

    await addTask(tabA, "Book the van for Saturday");
    await addTask(tabB, "Buy oat milk", { tags: "errands" });

    await expect(titles(tabB)).toHaveText(["Buy oat milk", "Book the van for Saturday"]);
    await tabA.reload();
    await expect(titles(tabA)).toHaveText(["Buy oat milk", "Book the van for Saturday"]);
    await shoot(tabA, testInfo, "TC-12 the first tab after a reload keeps both tasks");
  },
);

test(
  "TC-13 A saved list that cannot be read is reported, and adding a task keeps a copy of it",
  {
    tag: ["@AC-2", "@R-12"],
    annotation: added(
      "The Build gate asked for unreadable saved data never to be saved over silently; this is the only check of it in a real browser.",
      "The browser holds a saved list the app cannot read.",
      "The person opens the app and adds Buy oat milk.",
      "The page says the saved list could not be read in full, the task is added, and the unreadable data is still kept in the browser.",
    ),
  },
  async ({ page }, testInfo) => {
    await open(page);
    // The only way to reach this state is to put unreadable data where the app keeps its list.
    await page.evaluate(() => localStorage.setItem("tada.tasks", "not json {"));
    await page.reload();

    await expect(page.getByRole("status")).toHaveText(
      "Your saved list could not be read in full, so some tasks may not be shown. What was saved has been kept in this browser, not deleted.",
    );
    await addTask(page, "Buy oat milk");

    await expect(titles(page)).toHaveText(["Buy oat milk"]);
    const backup = await page.evaluate(() => localStorage.getItem("tada.tasks.unreadable"));
    expect(JSON.parse(backup!)).toEqual(["not json {"]);
    await shoot(page, testInfo, "TC-13 the unreadable notice and the added task");
    await page.reload();
    await expect(titles(page)).toHaveText(["Buy oat milk"]);
  },
);

test(
  "TC-14 Where the browser blocks site data, the app still opens and says a task was not saved",
  {
    tag: ["@AC-5", "@AC-2", "@R-2", "@R-12"],
    annotation: added(
      "Code review comment C-1 found the app rendered nothing when the browser blocks site data; a person with that setting would see a blank page.",
      "A person's Firefox is set to block all cookies and site data.",
      "They open the app and add Buy oat milk.",
      "The form and No tasks yet are shown, and adding the task says it was not saved and keeps what they typed.",
    ),
  },
  async ({ baseURL }, testInfo) => {
    // The real Firefox setting behind Privacy, Cookies and Site Data, Block all cookies. Firefox does not
    // trust the QA environment's certificate, so this check accepts it; the app is the same.
    const browser = await firefox.launch({ firefoxUserPrefs: { "network.cookie.cookieBehavior": 2 } });
    try {
      const context = await browser.newContext({ baseURL, ignoreHTTPSErrors: true });
      const page = await context.newPage();
      await open(page);
      const blocked = await page.evaluate(() => {
        try {
          void window.localStorage;
          return false;
        } catch {
          return true;
        }
      });
      expect(blocked, "the browser must block site data for this check to mean anything").toBe(true);

      await expect(page.getByRole("form", { name: "Add a task" })).toBeVisible();
      await expect(page.getByText("No tasks yet.")).toBeVisible();
      await fillTask(page, "Buy oat milk", { tags: "errands" });

      await expect(page.getByRole("alert")).toHaveText(notSaved);
      await expect(page.getByText("No tasks yet.")).toBeVisible();
      await expect(page.getByLabel("Title")).toHaveValue("Buy oat milk");
      await shoot(page, testInfo, "TC-14 blocked site data: the not-saved alert");
    } finally {
      await browser.close();
    }
  },
);

test(
  "TC-15 Tags typed with extra spaces and a trailing comma are each shown once, trimmed",
  {
    tag: ["@AC-4", "@R-2"],
    annotation: added(
      "AC-4 says every tag given is shown; people type commas and spaces loosely, and a dropped or blank tag would break it.",
      "A person has an empty list.",
      "They add Plan the allotment rota with the tags typed as: space garden space comma weekend comma two spaces shared space comma.",
      "The task shows the tags garden, weekend and shared, with no blank tag and none missing.",
    ),
  },
  async ({ page }, testInfo) => {
    await open(page);

    await addTask(page, "Plan the allotment rota", { tags: " garden ,weekend,  shared ," });

    await expect(tagsOf(page, 0)).toHaveText(["garden", "weekend", "shared"]);
    await page.reload();
    await expect(tagsOf(page, 0)).toHaveText(["garden", "weekend", "shared"]);
    await shoot(page, testInfo, "TC-15 tags trimmed, none blank");
  },
);

test(
  "TC-16 A title that looks like markup is shown as typed, before and after a reload",
  {
    tag: ["@AC-1", "@AC-2", "@R-2", "@R-12"],
    annotation: added(
      "Task text is kept in the browser and shown again on load; text that the page ran as markup would be a security hole.",
      "A person has an empty list.",
      "They add a task titled with an image tag that has an onerror script, then reload.",
      "The title is shown as the exact text typed, no image element is made and no script runs.",
    ),
  },
  async ({ page }, testInfo) => {
    const title = '<img src=x onerror="window.qaRan=1"> Book the van';
    await open(page);

    await addTask(page, title);
    await page.reload();

    await expect(titles(page)).toHaveText([title]);
    await expect(page.locator("main img")).toHaveCount(0);
    expect(await page.evaluate(() => (window as unknown as { qaRan?: number }).qaRan)).toBeUndefined();
    await shoot(page, testInfo, "TC-16 the markup title shown as text");
  },
);

test(
  "TC-17 A due date shows the same day for a person far behind or far ahead of UTC",
  {
    tag: ["@AC-2", "@R-12"],
    annotation: added(
      "A due date kept as a day can shift by one when shown in a time zone far from UTC; R-12 asks the list to come back with the same due dates.",
      "One person whose computer is set to Pacific/Honolulu, UTC-10, and another set to Pacific/Kiritimati, UTC+14.",
      "Each adds Renew the bike insurance due 14 March 2027 and reloads.",
      "Each sees Due 14 March 2027, before and after the reload.",
    ),
  },
  async ({ browser, baseURL }, testInfo) => {
    for (const timezoneId of ["Pacific/Honolulu", "Pacific/Kiritimati"]) {
      const context = await browser.newContext({ baseURL, timezoneId });
      try {
        const page = await context.newPage();
        await open(page);
        await addTask(page, "Renew the bike insurance", { dueDate: "2027-03-14" });
        await expect(tasks(page).nth(0).locator("time")).toHaveText("Due 14 March 2027");

        await page.reload();

        await expect(tasks(page).nth(0).locator("time")).toHaveText("Due 14 March 2027");
        await shoot(page, testInfo, `TC-17 due date in ${timezoneId}`);
      } finally {
        await context.close();
      }
    }
  },
);

test(
  "TC-18 When the browser's storage is full, the person is told the task was not saved, and it is added once there is room",
  {
    tag: ["@AC-2", "@R-12"],
    annotation: added(
      "The Build gate asked that a task the browser cannot store is never shown as kept; a full storage quota is the real way that happens.",
      "A person has Water the tomato seedlings in the list, and the browser's storage for the app is full.",
      "They add Buy oat milk, then room is made and they press Add task again.",
      "The first try says the task was not saved and keeps it in the form; the second adds it on top, and both survive a reload.",
    ),
  },
  async ({ page }, testInfo) => {
    await open(page);
    await addTask(page, "Water the tomato seedlings");
    // Fill the origin's real quota under keys the app never reads.
    const filled = await page.evaluate(() => {
      let chunk = "x".repeat(1024 * 1024);
      let n = 0;
      while (chunk.length > 0) {
        try {
          localStorage.setItem(`qa.filler.${n}`, chunk);
          n += 1;
        } catch {
          chunk = chunk.slice(0, Math.floor(chunk.length / 2));
        }
      }
      return n;
    });
    expect(filled).toBeGreaterThan(0);

    await fillTask(page, "Buy oat milk", { tags: "errands" });

    await expect(page.getByRole("alert")).toHaveText(notSaved);
    await expect(titles(page)).toHaveText(["Water the tomato seedlings"]);
    await expect(page.getByLabel("Title")).toHaveValue("Buy oat milk");
    await expect(page.getByLabel("Tags (optional, separated by commas)")).toHaveValue("errands");
    await shoot(page, testInfo, "TC-18 storage full: the not-saved alert");

    await page.evaluate(() => {
      for (const key of Object.keys(localStorage)) if (key.startsWith("qa.filler.")) localStorage.removeItem(key);
    });
    await page.getByRole("button", { name: "Add task" }).click();

    await expect(page.getByRole("alert")).toHaveCount(0);
    await expect(titles(page)).toHaveText(["Buy oat milk", "Water the tomato seedlings"]);
    await page.reload();
    await expect(titles(page)).toHaveText(["Buy oat milk", "Water the tomato seedlings"]);
    await expect(tagsOf(page, 0)).toHaveText(["errands"]);
  },
);

async function reloadKeepsList(browserType: BrowserType, baseURL: string | undefined, ignoreHTTPSErrors: boolean) {
  const browser = await browserType.launch();
  try {
    const page: Page = await browser.newPage({ baseURL, ignoreHTTPSErrors });
    await open(page);
    await expect(page.getByText("No tasks yet.")).toBeVisible();
    await addTask(page, "Water the tomato seedlings");
    await addTask(page, "Renew the bike insurance", { dueDate: "2027-03-14", tags: "home, admin" });
    await addTask(page, "Buy oat milk", { tags: "errands" });

    await page.reload();

    await expect(titles(page)).toHaveText(["Buy oat milk", "Renew the bike insurance", "Water the tomato seedlings"]);
    await expect(tagsOf(page, 0)).toHaveText(["errands"]);
    await expect(tasks(page).nth(1).locator("time")).toHaveText("Due 14 March 2027");
    await expect(tagsOf(page, 1)).toHaveText(["home", "admin"]);
    await expect(tasks(page).nth(2)).toHaveText("Water the tomato seedlings");
    return await page.screenshot({ fullPage: true });
  } finally {
    await browser.close();
  }
}

test(
  "TC-19 In Safari's engine, WebKit, tasks are added on top and kept across a reload",
  {
    tag: ["@AC-1", "@AC-2", "@AC-4", "@R-2", "@R-12"],
    annotation: added(
      "The project's own browser tests run in Chromium, Firefox and WebKit, and the designed tests ran only in Chromium; the date field and storage differ by engine.",
      "A person using Safari's engine with an empty list.",
      "They add Water the tomato seedlings, Renew the bike insurance due 14 March 2027 tagged home and admin, and Buy oat milk tagged errands, then reload.",
      "The list reads Buy oat milk, Renew the bike insurance, Water the tomato seedlings, each with its due date and tags.",
    ),
  },
  async ({ baseURL }, testInfo) => {
    const body = await reloadKeepsList(webkit, baseURL, false);
    await testInfo.attach("TC-19 WebKit list after the reload", { body, contentType: "image/png" });
  },
);

test(
  "TC-20 In Firefox, with the QA environment's certificate accepted, tasks are added on top and kept across a reload",
  {
    tag: ["@AC-1", "@AC-2", "@AC-4", "@R-2", "@R-12"],
    annotation: added(
      "As TC-19, for Firefox. The QA certificate comes from a local mkcert CA that Firefox does not trust, so the curated Firefox run fails at TLS before the app loads; this check accepts that certificate only, to show the app itself works in Firefox. It does not stand in for the curated test.",
      "A person using Firefox with an empty list.",
      "They add Water the tomato seedlings, Renew the bike insurance due 14 March 2027 tagged home and admin, and Buy oat milk tagged errands, then reload.",
      "The list reads Buy oat milk, Renew the bike insurance, Water the tomato seedlings, each with its due date and tags.",
    ),
  },
  async ({ baseURL }, testInfo) => {
    const body = await reloadKeepsList(firefox, baseURL, true);
    await testInfo.attach("TC-20 Firefox list after the reload", { body, contentType: "image/png" });
  },
);
