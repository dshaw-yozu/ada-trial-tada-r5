import { defineConfig, devices } from "@playwright/test";

const port = 5173;
const baseURL = process.env.BASE_URL ?? `http://localhost:${port}`;
// Ada's QA environment serves HTTPS with a certificate from a local mkcert CA, installed in the system's trust store.
// Chromium and WebKit trust that store; Playwright's Firefox uses only its own fresh profile's certificates, so it
// cannot. Only Firefox, and only against an HTTPS environment given by BASE_URL, skips the certificate check.
const firefoxIgnoresQaCertificate = process.env.BASE_URL !== undefined && new URL(baseURL).protocol === "https:";

export default defineConfig({
  testDir: "test/e2e",
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL, trace: "on-first-retry" },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "firefox", use: { ...devices["Desktop Firefox"], ignoreHTTPSErrors: firefoxIgnoresQaCertificate } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
  ],
  webServer: process.env.BASE_URL
    ? undefined
    : { command: `npm run build && npm run preview -- --port ${port} --strictPort`, url: baseURL, reuseExistingServer: !process.env.CI },
});
