import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

const port = 5173;
const baseURL = process.env.BASE_URL ?? `http://localhost:${port}`;

// Ada's QA environment serves HTTPS with a certificate from a local mkcert CA, installed in the system's trust store.
// Chromium and WebKit trust that store; Playwright's Firefox uses only its own fresh profile's certificates. So where
// that CA is on this machine, Firefox installs it too, through the Firefox policy file Playwright's Firefox reads from
// PLAYWRIGHT_FIREFOX_POLICIES_JSON. Firefox then trusts the same CA the other browsers do; no certificate check is skipped.
const qaCertificateAuthority = process.env.QA_CA_CERTIFICATE ?? "/usr/local/share/ca-certificates/ada-local-mkcert-root.crt";

function firefoxPolicies(): string | undefined {
  if (!existsSync(qaCertificateAuthority)) return undefined;
  const file = path.resolve("playwright/.cache/firefox-policies.json");
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify({ policies: { Certificates: { Install: [path.resolve(qaCertificateAuthority)] } } }));
  return file;
}

const firefoxPoliciesFile = firefoxPolicies();

export default defineConfig({
  testDir: "test/e2e",
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL, trace: "on-first-retry" },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    {
      name: "firefox",
      use: {
        ...devices["Desktop Firefox"],
        launchOptions: firefoxPoliciesFile ? { env: { ...process.env, PLAYWRIGHT_FIREFOX_POLICIES_JSON: firefoxPoliciesFile } } : {},
      },
    },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
  ],
  webServer: process.env.BASE_URL
    ? undefined
    : { command: `npm run build && npm run preview -- --port ${port} --strictPort`, url: baseURL, reuseExistingServer: !process.env.CI },
});
