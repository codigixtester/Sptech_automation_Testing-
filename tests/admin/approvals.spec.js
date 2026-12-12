const { test, expect } = require('@playwright/test');
const { PageFactory } = require('../../pages/PageFactory');
const { ROLES } = require('../../utils/testData');

test.describe('Approvals Module', () => {
  test('should open Approvals module', async ({ page }) => {
    const pages = new PageFactory(page);
    await pages.loginPage.open();
    await pages.loginPage.loginWithDemoRole(ROLES.ADMIN);
    await pages.approvalsPage.open();
    await expect(pages.approvalsPage.sidebar).toBeVisible();
  });
});
