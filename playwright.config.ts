import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  timeout: 45000,
  use: {
    baseURL: "http://127.0.0.1:8225/dist/",
    launchOptions: { executablePath: process.env.CHROME_BIN || undefined },
  },
  webServer: {
    command: "python3 -m http.server 8225 --bind 127.0.0.1",
    url: "http://127.0.0.1:8225/dist/",
    reuseExistingServer: false,
  },
});
