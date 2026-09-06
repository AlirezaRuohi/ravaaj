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
      // E2E درخواست ارسال ایمیل را mock می‌کند؛ این مقادیر فقط قابلیت UI را
      // در سرور تست فعال می‌کنند و هیچ credential واقعی نیستند.
      EMAIL_LOGIN_ENABLED: "true",
      RESEND_API_KEY: "playwright-e2e-placeholder",
      EMAIL_OTP_FROM: "e2e@rawag.invalid",
    },
  },
});