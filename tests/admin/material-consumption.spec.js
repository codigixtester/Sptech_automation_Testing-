const { test, expect } = require('@playwright/test');
const { PageFactory } = require('../../pages/PageFactory');
const { ROLES } = require('../../utils/testData');

test.describe('Material Consumption Module', () => {
  test('should open Material Consumption module', async ({ page }) => {
    const pages = new PageFactory(page);
    await pages.loginPage.open();
    await pages.loginPage.loginWithDemoRole(ROLES.ADMIN);
    await pages.materialConsumptionPage.open();
    await expect(pages.materialConsumptionPage.sidebar).toBeVisible();
  });
});
