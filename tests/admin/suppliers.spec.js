const { test, expect } = require('@playwright/test');
const { PageFactory } = require('../../pages/PageFactory');
const { ROLES } = require('../../utils/testData');

test.describe('Suppliers Module', () => {
  test('should open Suppliers module', async ({ page }) => {
    const pages = new PageFactory(page);
    await pages.loginPage.open();
    await pages.loginPage.loginWithDemoRole(ROLES.ADMIN);
    await pages.suppliersPage.open();
    await expect(pages.suppliersPage.sidebar).toBeVisible();
  });
});
