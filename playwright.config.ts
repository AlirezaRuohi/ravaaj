import { defineConfig, devices } from "@playwright/test";

const webServerEnv = Object.fromEntries(
  Object.entries(process.env).filter(
    (entry): entry is [string, string] => typeof entry[1] === "string",
  ),
);

export default defineConfig({
  testDir: "./tests",
  fullyParallel: true,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: "http://127.0.0.1:3005",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    ...devices["Desktop Chrome"],
  },
  webServer: {
    // Host صریح، تست را در کانتینرهای CI که networkInterfaces محدود است پایدار می‌کند.
    command: "yarn dev --hostname 127.0.0.1",
    url: "http://127.0.0.1:3005",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: {
      ...webServerEnv,
      // فقط UI ورود با ایمیل را برای fixtureهای E2E گیت‌هاب فعال می‌کند.
      // هیچ provider یا credential جعلی برای ارسال ایمیل تعریف نمی‌شود.
      AUTH_E2E_EMAIL_LOGIN_ENABLED: "true",
      PRODUCT_ANALYTICS_E2E_FIXTURE_ENABLED: "true",
      DASHBOARD_MOBILE_E2E_FIXTURE_ENABLED: "true",
    },
  },
});
