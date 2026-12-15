/**
 * WaitUtils centralizes Playwright auto-waiting patterns without fixed sleeps.
 */
class WaitUtils {
  /**
   * Wait for networkidle and optional element visibility.
   * @param {import('@playwright/test').Page} page
   * @param {import('@playwright/test').Locator} [locator]
   * @param {number} [timeout=30000]
   */
  static async waitForReady(page, locator = null, timeout = 30000) {
    await page.waitForLoadState('networkidle');
    if (locator) {
      await locator.waitFor({ state: 'visible', timeout });
    }
  }

  /**
   * Wait for an API response matching a URL substring and HTTP method.
   * @param {import('@playwright/test').Page} page
   * @param {string} urlPart
   * @param {string} [method='POST']
   * @param {number} [timeout=30000]
   */
  static async waitForApiResponse(page, urlPart, method = 'POST', timeout = 30000) {
    return await page
      .waitForResponse(
        (res) =>
          res.request().method() === method &&
          res.url().toLowerCase().includes(urlPart.toLowerCase()) &&
          res.status() >= 200 &&
          res.status() < 400,
        { timeout }
      )
      .catch(() => null);
  }
}

module.exports = { WaitUtils };
