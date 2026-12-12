const { test, expect } = require('@playwright/test');
const { PageFactory } = require('../../pages/PageFactory');
const { ROLES } = require('../../utils/testData');

test.describe('OEE Analysis Module', () => {
  test('should open OEE Analysis module', async ({ page }) => {
    const pages = new PageFactory(page);
    await pages.loginPage.open();
    await pages.loginPage.loginWithDemoRole(ROLES.ADMIN);
    await pages.oeeAnalysisPage.open();
    await expect(pages.oeeAnalysisPage.sidebar).toBeVisible();
  });
});
