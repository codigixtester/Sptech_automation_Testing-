const { baseUrl } = require('./environment');

/**
 * Centralized execution timeouts, retry, and artifact settings.
 */
module.exports = {
  baseUrl,
  timeouts: {
    test: 120000,
    extendedTest: 240000,
    navigation: 60000,
    action: 30000,
    tableLoad: 45000,
    apiResponse: 30000,
  },
  retries: process.env.CI ? 2 : 0,
  workers: 1,
  artifacts: {
    reportsDir: 'reports/html',
    screenshotsDir: 'screenshots',
    resultsDir: 'test-results',
  },
};
