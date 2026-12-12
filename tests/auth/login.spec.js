const { test, expect } = require('@playwright/test');
const { PageFactory } = require('../../pages/PageFactory');
const { ROLES } = require('../../utils/testData');

test.describe('Auth Module', () => {
  test('should display login page and auto-login as Admin', async ({ page }) => {
    const pages = new PageFactory(page);

    await pages.loginPage.open();
    await expect(pages.loginPage.platformHeading).toBeVisible();
    await expect(pages.loginPage.signInSubmitButton).toBeVisible();

    await pages.loginPage.loginWithDemoRole(ROLES.ADMIN);
    await expect(page).toHaveURL(/\/admin\/dashboard/);
    await expect(pages.adminDashboardPage.greetingHeading).toBeVisible();
  });

  test('should logout and return to login screen', async ({ page }) => {
    const pages = new PageFactory(page);

    await pages.loginPage.open();
    await pages.loginPage.loginWithDemoRole(ROLES.ADMIN);
    await expect(page).toHaveURL(/\/admin\/dashboard/);

    await pages.adminDashboardPage.logout();
    await expect(pages.loginPage.signInSubmitButton).toBeVisible();
  });
});
