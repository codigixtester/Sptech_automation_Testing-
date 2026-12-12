const { test, expect } = require('@playwright/test');
const { PageFactory } = require('../../pages/PageFactory');
const { ROLES } = require('../../utils/testData');

test.describe('Machine Analysis Module', () => {
  test('should open Machine Analysis module', async ({ page }) => {
    const pages = new PageFactory(page);
    await pages.loginPage.open();
    await pages.loginPage.loginWithDemoRole(ROLES.ADMIN);
    await pages.machineAnalysisPage.open();
    await expect(pages.machineAnalysisPage.sidebar).toBeVisible();
  });
});
