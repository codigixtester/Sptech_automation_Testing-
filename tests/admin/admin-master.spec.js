const { test, expect } = require('@playwright/test');
const { PageFactory } = require('../../pages/PageFactory');
const { ROLES } = require('../../utils/testData');

test.describe('Admin Master Module', () => {
  test('should open Admin Master module', async ({ page }) => {
    const pages = new PageFactory(page);
    await pages.loginPage.open();
    await pages.loginPage.loginWithDemoRole(ROLES.ADMIN);
    await pages.adminMasterPage.open();
    await expect(pages.adminMasterPage.sidebar).toBeVisible();
  });
});
