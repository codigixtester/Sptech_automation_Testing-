const { test, expect } = require('@playwright/test');
const { PageFactory } = require('../../pages/PageFactory');
const { ROLES, CLIENT_TEST_DATA } = require('../../utils/testData');

test.describe('Design - Part Details (BOM Creation) Page', () => {
  test('should open Part Details, search last created client project, and send completed BOM for approval', async ({ page }) => {
    const pages = new PageFactory(page);

    // 1. Login directly as Design Engineer
    await pages.loginPage.open();
    await pages.loginPage.loginWithDemoRole(ROLES.DESIGN);
    await expect(page).toHaveURL(/\/design\/dashboard/, { timeout: 15000 });

    // 2. Open Part Details (Part Creation Center)
    await pages.partDetailsPage.open();
    await expect(page).toHaveURL(/\/design\/bom-creation/);
    await expect(pages.partDetailsPage.partCreationHeading).toBeVisible();

    // 3. Search for last created client projects and verify results
    await pages.partDetailsPage.searchPartDetails(CLIENT_TEST_DATA.clientName);
    await expect(pages.partDetailsPage.bomTable).toContainText(CLIENT_TEST_DATA.clientName, { timeout: 15000 });

    // 4. Send a completed BOM project for approval if available, or verify Create BOM form
    const sendBtn = page.locator('button:has-text("Send for Approval"):not([disabled])').first();
    if (await sendBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
      await pages.partDetailsPage.sendProjectForApproval(CLIENT_TEST_DATA.clientName);
    } else {
      const createBomLink = page.getByRole('link', { name: 'Create BOM' }).first();
      if (await createBomLink.isVisible({ timeout: 2000 }).catch(() => false)) {
        await createBomLink.click();
        await expect(page).toHaveURL(/\/bom-form/, { timeout: 15000 });
        await expect(page.getByRole('heading', { name: 'Raw Materials' })).toBeVisible();
        await expect(page.getByRole('heading', { name: 'Process Routing' })).toBeVisible();
        await expect(page.getByRole('button', { name: 'Create BOM' })).toBeVisible();
      }
    }
  });
});
