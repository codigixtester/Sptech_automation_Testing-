const { test, expect } = require('@playwright/test');
const { PageFactory } = require('../../pages/PageFactory');
const { ROLES } = require('../../utils/testData');

test.describe('Admin Dashboard Module', () => {
  test.beforeEach(async ({ page }) => {
    const pages = new PageFactory(page);
    await pages.loginPage.open();
    await pages.loginPage.loginWithDemoRole(ROLES.ADMIN);
    await expect(page).toHaveURL(/\/admin\/dashboard/);
  });

  test('should load Admin Dashboard widgets', async ({ page }) => {
    const pages = new PageFactory(page);
    await expect(pages.adminDashboardPage.greetingHeading).toBeVisible();
    await expect(pages.adminDashboardPage.ecosystemHealthHeading).toBeVisible();
    await expect(pages.adminDashboardPage.departmentalStatusHeading).toBeVisible();
  });
});
