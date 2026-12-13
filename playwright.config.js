// @ts-check
const { defineConfig } = require('@playwright/test');
module.exports = defineConfig({
  testDir: './tests', timeout: 30000, reporter: [['list']],
  use: { baseURL: 'http://127.0.0.1:4173', browserName: 'chromium', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
    deviceScaleFactor: 3, locale: 'it-IT', acceptDownloads: true, serviceWorkers: 'block',
    launchOptions: process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {} },
  webServer: { command: 'node tools/serve.js 4173', url: 'http://127.0.0.1:4173', reuseExistingServer: true },
});
