/* Playwright settings for the system test: a phone-sized Chromium window.
   By default it starts the local test server and tests this folder's code.
   Set LIVE_URL to test a deployed copy instead, e.g. the GitHub Pages site (used by the daily live-site check). */

const { defineConfig } = require("@playwright/test");

const LIVE_URL = process.env.LIVE_URL;

module.exports = defineConfig({
  testDir: "tests/system",
  timeout: 60000,
  use: {
    baseURL: LIVE_URL || "http://localhost:4173/",
    viewport: { width: 375, height: 812 },
    browserName: "chromium",
  },
  webServer: LIVE_URL
    ? undefined
    : {
        command: "node tests/system/serve.js",
        url: "http://localhost:4173",
        reuseExistingServer: true,
      },
});
