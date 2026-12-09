import { defineConfig, devices } from '@playwright/test';

const baseURL = 'http://127.0.0.1:4381';

export default defineConfig({
  testDir: './tests/browser',
  workers: 2,
  use: { baseURL, serviceWorkers: 'block', reducedMotion: 'reduce' },
  webServer: { command: 'node scripts/serve.mjs dist 4381', url: baseURL },
  projects: [
    { name: 'desktop-chromium', use: { browserName: 'chromium', viewport: { width: 1440, height: 900 } } },
    { name: 'phone-webkit', use: { ...devices['iPhone 13'], browserName: 'webkit' } }
  ]
});
