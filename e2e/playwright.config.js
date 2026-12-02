// End-to-end tests against the real CalView image and a real Radicale, on
// two origins (CORS included). Start the stack first:
//   docker compose -f e2e/docker-compose.yml up --build -d
// then: npm run test:e2e
const { defineConfig, devices } = require('@playwright/test');

module.exports = defineConfig({
  testDir: './tests',
  // All tests share one calendar.
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  globalSetup: require.resolve('./global-setup.js'),
  use: {
    baseURL: process.env.CALVIEW_URL || 'http://localhost:8080',
    timezoneId: 'America/New_York', // viewer far from Berlin: display must not depend on it
    locale: 'de-DE',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    // Plain HTTP checks of the recommended Radicale rights; no browser.
    { name: 'radicale', testMatch: 'rights.spec.js' },
    { name: 'mobile', testIgnore: 'rights.spec.js', use: { ...devices['Pixel 7'] } },
    { name: 'desktop', testIgnore: 'rights.spec.js', use: { ...devices['Desktop Chrome'] } },
  ],
});
