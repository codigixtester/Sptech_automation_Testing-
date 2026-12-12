const { test, expect } = require('@playwright/test');
const { PageFactory } = require('../../pages/PageFactory');
const { ROLES } = require('../../utils/testData');

test.describe('Active Clients Module', () => {
  test('should open Active Clients module', async ({ page }) => {
    const pages = new PageFactory(page);
    await pages.loginPage.open();
    await pages.loginPage.loginWithDemoRole(ROLES.ADMIN);
    await pages.activeClientsPage.open();
    await expect(pages.activeClientsPage.sidebar).toBeVisible();
  });
});
