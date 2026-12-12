const { test, expect } = require('@playwright/test');
const { PageFactory } = require('../../pages/PageFactory');
const { ROLES } = require('../../utils/testData');

test.describe('Company Master Module', () => {
  test('should open Company Master module', async ({ page }) => {
    const pages = new PageFactory(page);
    await pages.loginPage.open();
    await pages.loginPage.loginWithDemoRole(ROLES.ADMIN);
    await pages.companyMasterPage.open();
    await expect(pages.companyMasterPage.sidebar).toBeVisible();
  });
});
