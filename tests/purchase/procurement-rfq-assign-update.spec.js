const { test, expect } = require('../../fixtures/testFixture');
const { AuthHelper } = require('../../helpers/AuthHelper');
const { ROLES } = require('../../constants/TestConstants');

test.describe('Procurement RFQ Vendor Assignment & Update Quotation', () => {
  test('1. Open Edit RFQ for unassigned RFQ-1797573867261 and click Update Quotation', async ({
    pages,
    page,
  }) => {
    test.setTimeout(120000);
    await AuthHelper.loginAsRole(pages, ROLES.PURCHASE, /\/procurement\/dashboard/);
    await pages.purchasePage.openRFQs();

    const searchInput = page.getByPlaceholder('Search quote number, PO number, client, project, drawing...');
    await searchInput.fill('RFQ-1797573867261');
    await page.waitForLoadState('networkidle');

    const rfqRow = page.locator('table tbody tr').filter({ hasText: 'RFQ-1797573867261' }).first();
    await expect(rfqRow).toBeVisible({ timeout: 30000 });

    await rfqRow.locator('button[title="Edit RFQ"]').click();
    const updateQuotationBtn = page.getByRole('button', { name: 'Update Quotation' });
    await expect(updateQuotationBtn).toBeVisible({ timeout: 20000 });

    const apiCalls = [];
    page.on('response', (res) => {
      if (['POST', 'PUT', 'PATCH'].includes(res.request().method())) {
        apiCalls.push({ method: res.request().method(), url: res.url(), status: res.status() });
      }
    });

    await updateQuotationBtn.click();
    await page.waitForTimeout(5000);
    await page.waitForLoadState('networkidle');
    console.log('Update Quotation API calls:', apiCalls);

    const toastText = await page
      .locator('.swal2-toast, .swal2-popup, [role="alert"]')
      .first()
      .innerText({ timeout: 10000 })
      .catch(() => '');
    console.log('Toast / Alert after Update Quotation:', toastText.replace(/\s+/g, ' ').trim());
    expect(apiCalls.every((c) => c.status < 500)).toBe(true);
  });

  test('2. Open Create Purchase Order and verify Vendor assignment dropdown', async ({
    pages,
    page,
  }) => {
    test.setTimeout(90000);
    await AuthHelper.loginAsRole(pages, ROLES.PURCHASE, /\/procurement\/dashboard/);
    await pages.purchasePage.openPurchaseOrders();

    await pages.purchasePage.createOrderBtn.click();
    await expect(page).toHaveURL(/\/procurement\/purchase-orders\/manual-add/, { timeout: 15000 });

    await pages.purchasePage.poSupplierInput.click();
    const vendorOption = page
      .locator('div.fixed, ul, [role="listbox"]')
      .getByText(/ENTERPRISES|INDUSTRIES|LASER|INDIA|TECH/i)
      .first();
    await expect(vendorOption).toBeVisible({ timeout: 20000 });
    const vendorName = (await vendorOption.innerText()).trim();
    await vendorOption.click();
    await page.waitForTimeout(5000);
    console.log('Selected Vendor in Create Purchase Order:', vendorName);
    await expect(pages.purchasePage.poSupplierInput).not.toHaveValue('', { timeout: 5000 });
  });
});
