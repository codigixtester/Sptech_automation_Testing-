const { test, expect } = require('../../fixtures/testFixture');
const { AuthHelper } = require('../../helpers/AuthHelper');
const { ROLES } = require('../../constants/TestConstants');

test.describe('Procurement Approval Workflow & Role Permissions', () => {
  test('1. Admin Approvals - verify Purchase Orders tab with Pending, Approved & Rejected filters', async ({
    pages,
    page,
  }) => {
    test.setTimeout(90000);
    await AuthHelper.loginAsRole(pages, ROLES.ADMIN, /\/admin\/dashboard/);

    await pages.approvalsPage.open();
    await expect(page).toHaveURL(/\/admin\/quotation-approvals/, { timeout: 20000 });
    await expect(page.getByRole('heading', { name: 'Approvals' })).toBeVisible();

    const poTab = page.getByRole('button', { name: /Purchase Orders/i });
    await expect(poTab).toBeVisible();
    await poTab.click();
    await page.waitForLoadState('networkidle');

    // Verify Pending, Approved, and Rejected status filter buttons
    const pendingTab = page.getByRole('button', { name: /Pending/i }).first();
    const approvedTab = page.getByRole('button', { name: /Approved/i }).first();
    const rejectedTab = page.getByRole('button', { name: /Rejected/i }).first();

    await expect(pendingTab).toBeVisible();
    await expect(approvedTab).toBeVisible();
    await expect(rejectedTab).toBeVisible();

    await approvedTab.click();
    await page.waitForLoadState('networkidle');
    await rejectedTab.click();
    await page.waitForLoadState('networkidle');
    await pendingTab.click();
    await page.waitForLoadState('networkidle');
  });

  test('2. Role Permission Check - Purchase role sidebar does not expose Admin Approvals', async ({
    pages,
    components,
  }) => {
    test.setTimeout(60000);
    await AuthHelper.loginAsRole(pages, ROLES.PURCHASE, /\/procurement\/dashboard/);
    const labels = await components.sidebar.getModuleLabels();
    expect(labels).not.toContain('Approvals');
  });
});
