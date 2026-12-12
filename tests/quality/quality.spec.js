const { test, expect } = require('@playwright/test');
const { PageFactory } = require('../../pages/PageFactory');
const { ROLES } = require('../../utils/testData');

test.describe('Quality Module', () => {
  test('should login to Quality module via Quick Demo Access', async ({ page }) => {
    const pages = new PageFactory(page);
    await pages.loginPage.open();
    await pages.loginPage.loginWithDemoRole(ROLES.QUALITY);
    await expect(page).not.toHaveURL(/^https:\/\/sptech\.codigixinfotech\.com\/?$/);
    await expect(pages.qualityPage.sidebar).toBeVisible();
  });
});
