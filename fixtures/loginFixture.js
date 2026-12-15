const { test: baseTest, expect } = require('./baseFixture');
const { AuthHelper } = require('../helpers/AuthHelper');
const { APIHelper } = require('../helpers/APIHelper');
const { ROLES } = require('../constants/TestConstants');
const { baseUrl } = require('../config/environment');

/**
 * Login fixture providing pre-authenticated role sessions and APIHelper.
 */
const test = baseTest.extend({
  authenticatedDesignPage: async ({ pages }, use) => {
    await AuthHelper.loginAsRole(pages, ROLES.DESIGN, /\/design\/dashboard/);
    await use(pages);
  },

  authenticatedSalesPage: async ({ pages }, use) => {
    await AuthHelper.loginAsRole(pages, ROLES.SALES, /\/sales\/dashboard/);
    await use(pages);
  },

  authenticatedAdminPage: async ({ pages }, use) => {
    await AuthHelper.loginAsRole(pages, ROLES.ADMIN, /\/admin\/dashboard/);
    await use(pages);
  },

  apiHelper: async ({ request }, use) => {
    await use(new APIHelper(request, baseUrl));
  },
});

module.exports = { test, expect };
