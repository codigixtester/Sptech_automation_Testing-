/**
 * APIHelper wraps Playwright's APIRequestContext for backend health checks and API tests.
 */
class APIHelper {
  /**
   * @param {import('@playwright/test').APIRequestContext} request
   * @param {string} baseUrl
   */
  constructor(request, baseUrl) {
    this.request = request;
    this.baseUrl = baseUrl.replace(/\/$/, '');
  }

  /**
   * Perform a GET request against the configured base URL.
   * @param {string} endpoint
   * @param {object} [options]
   */
  async get(endpoint, options = {}) {
    return await this.request.get(`${this.baseUrl}${endpoint}`, options);
  }

  /**
   * Perform a POST request against the configured base URL.
   * @param {string} endpoint
   * @param {object} [data]
   */
  async post(endpoint, data = {}) {
    return await this.request.post(`${this.baseUrl}${endpoint}`, { data });
  }
}

module.exports = { APIHelper };
