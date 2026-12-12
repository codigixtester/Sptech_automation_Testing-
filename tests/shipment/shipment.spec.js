const { test, expect } = require('@playwright/test');
const { PageFactory } = require('../../pages/PageFactory');
const { ROLES } = require('../../utils/testData');

test.describe('Shipment Module', () => {
  test('should login to Shipment module via Quick Demo Access', async ({ page }) => {
    const pages = new PageFactory(page);
    await pages.loginPage.open();
    await pages.loginPage.loginWithDemoRole(ROLES.SHIPMENT);
    await expect(page).not.toHaveURL(/^https:\/\/sptech\.codigixinfotech\.com\/?$/);
    await expect(pages.shipmentPage.sidebar).toBeVisible();
  });
});
