const { test, expect } = require('@playwright/test');
const { PageFactory } = require('../../pages/PageFactory');
const { ROLES } = require('../../utils/testData');

test.describe('Project Analysis Module', () => {
  test('should open Project Analysis module', async ({ page }) => {
    const pages = new PageFactory(page);
    await pages.loginPage.open();
    await pages.loginPage.loginWithDemoRole(ROLES.ADMIN);
    await pages.projectAnalysisPage.open();
    await expect(pages.projectAnalysisPage.sidebar).toBeVisible();
  });
});
