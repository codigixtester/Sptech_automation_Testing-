const { baseUrl } = require('./environment');

/**
 * Centralized execution timeouts, retry, and artifact settings.
 */
module.exports = {
  baseUrl,
  timeouts: {
    test: 60000,
    extendedTest: 180000,
    navigation: 45000,
    action: 15000,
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
