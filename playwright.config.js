import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests",
  testMatch: /.*\.spec\.js/,
  timeout: 180000,
  expect: { timeout: 20000 },
  use: {
    baseURL: "http://127.0.0.1:8742",
    viewport: { width: 430, height: 932 },
    deviceScaleFactor: 1,
    hasTouch: true,
    launchOptions: {
      args: [
        "--disable-background-timer-throttling",
        "--disable-renderer-backgrounding",
        "--disable-backgrounding-occluded-windows",
        "--disable-gpu-vsync",
        "--no-sandbox",
        "--disable-dev-shm-usage",
      ],
    },
  },
  webServer: {
    command: "python3 -m http.server 8742 --bind 127.0.0.1",
    port: 8742,
    reuseExistingServer: true,
  },
});
