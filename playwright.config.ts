import { defineConfig } from "@playwright/test";

const sizes = {
  hp: { width: 390, height: 844 },
  tablet: { width: 820, height: 1180 },
  desktop: { width: 1440, height: 900 },
};

export default defineConfig({
  testDir: "tests/e2e",
  webServer: { command: "pnpm build && pnpm start", url: "http://localhost:3000", reuseExistingServer: true, timeout: 240_000 },
  use: {
    baseURL: "http://localhost:3000",
    launchOptions: process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {},
  },
  projects: Object.entries(sizes).map(([name, viewport]) => ({ name, use: { viewport } })),
});
