const { test, expect } = require('@playwright/test');
const { PageFactory } = require('../../pages/PageFactory');
const { ROLES } = require('../../utils/testData');

test.describe('Inventory Module', () => {
  test('should login to Inventory module via Quick Demo Access', async ({ page }) => {
    const pages = new PageFactory(page);
    await pages.loginPage.open();
    await pages.loginPage.loginWithDemoRole(ROLES.INVENTORY);
    await expect(page).not.toHaveURL(/^https:\/\/sptech\.codigixinfotech\.com\/?$/);
    await expect(pages.inventoryPage.sidebar).toBeVisible();
  });
});
