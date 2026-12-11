import { expect, test } from "@playwright/test";
import { JSDOM } from "jsdom";

// A component test: it renders the app in a fresh jsdom page, as the unit tests do, with no real browser.
// The DOM globals are set before React and Testing Library load, as both check for a DOM when they load.
async function renderApp() {
  const dom = new JSDOM("<!doctype html><html><body></body></html>", { url: "http://localhost/" });
  const globals: Record<string, unknown> = {
    window: dom.window,
    document: dom.window.document,
    navigator: dom.window.navigator,
    localStorage: dom.window.localStorage,
    HTMLElement: dom.window.HTMLElement,
    Node: dom.window.Node,
    Event: dom.window.Event,
    IS_REACT_ACT_ENVIRONMENT: true,
  };
  for (const [name, value] of Object.entries(globals)) {
    Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  }

  const { render, fireEvent, within } = await import("@testing-library/react");
  const { createElement } = await import("react");
  const { App } = await import("../../../src/App");
  const view = render(createElement(App));
  const page = within(view.container);

  return {
    dom,
    view,
    add(title: string) {
      fireEvent.change(page.getByLabelText("Title"), { target: { value: title } });
      fireEvent.click(page.getByRole("button", { name: "Add task" }));
    },
    titles() {
      const list = page.getByRole("list", { name: "Tasks" });
      return [...list.children].map((item) => item.querySelector("span")?.textContent);
    },
  };
}

test(
  "TC-1 A newly added task appears at the top, above the task added before it",
  {
    tag: ["@R-2", "@AC-1"],
    annotation: [
      { type: "covers", description: "src/App.tsx, src/tasks.ts" },
      { type: "level", description: "unit" },
    ],
  },
  async () => {
    const app = await renderApp();
    try {
      app.add("Water the tomato seedlings");
      expect(app.titles()).toEqual(["Water the tomato seedlings"]);

      app.add("Renew the bike insurance");

      expect(app.titles()).toEqual(["Renew the bike insurance", "Water the tomato seedlings"]);
    } finally {
      app.view.unmount();
      app.dom.window.close();
    }
  },
);
