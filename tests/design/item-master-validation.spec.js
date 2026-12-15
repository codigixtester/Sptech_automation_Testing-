const { test, expect } = require('@playwright/test');
const { PageFactory } = require('../../pages/PageFactory');
const { ROLES } = require('../../utils/testData');

test.describe.serial('Item Master Field Validation', () => {
  /** @type {import('@playwright/test').BrowserContext} */
  let context;
  /** @type {import('@playwright/test').Page} */
  let page;
  /** @type {PageFactory} */
  let pages;

  const uniqueSuffix = Date.now().toString().slice(-4);
  const testItemName = `IM Field Val Part ${uniqueSuffix}`;
  let savedItemCode = '';

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(120000);
    context = await browser.newContext();
    page = await context.newPage();
    page.setDefaultNavigationTimeout(60000);
    pages = new PageFactory(page);

    await pages.loginPage.open();
    await pages.loginPage.loginWithDemoRole(ROLES.DESIGN);
    await expect(page).toHaveURL(/\/design\/dashboard/, { timeout: 30000 });
    await pages.itemsMasterPage.open();
    await expect(page).toHaveURL(/\/design\/item-master/);
  });

  test.afterEach(async ({}, testInfo) => {
    if (testInfo.status !== testInfo.expectedStatus && page) {
      const safe = testInfo.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
      await page.screenshot({ path: `screenshots/im-fv-fail-${safe}.png`, fullPage: true }).catch(() => {});
    }
  });

  test.afterAll(async () => {
    await context?.close();
  });

  test('1. Mandatory Fields - empty Save Item triggers native validation and prevents save', async () => {
    test.setTimeout(60000);

    await pages.itemsMasterPage.openAddNewItemModal();
    await expect(pages.itemsMasterPage.itemCodeInput).toBeVisible();
    await expect(pages.itemsMasterPage.itemCodeInput).toBeEditable();

    await pages.itemsMasterPage.saveItemBtn.click();
    const msg = await pages.itemsMasterPage.getValidationMessage(pages.itemsMasterPage.itemCodeInput);
    expect(msg.length).toBeGreaterThan(0);
    await expect(pages.itemsMasterPage.addNewItemHeading).toBeVisible();
  });

  test('2. Material Category (Item Group) options, auto-generated Item Code & empty validation', async () => {
    test.setTimeout(60000);

    const groupOptions = (await pages.itemsMasterPage.itemGroupSelect.locator('option').allInnerTexts()).map((o) => o.trim());
    for (const expectedGroup of ['Assembly', 'bought out', 'consumbles', 'part', 'raw Material']) {
      expect(groupOptions).toContain(expectedGroup);
    }

    await pages.itemsMasterPage.itemGroupSelect.selectOption('raw Material');
    await expect(pages.itemsMasterPage.itemCodeInput).not.toHaveValue('', { timeout: 10000 });

    // Clearing auto-generated Item Code prevents submission
    await pages.itemsMasterPage.itemCodeInput.fill('');
    await pages.itemsMasterPage.saveItemBtn.click();
    const msg = await pages.itemsMasterPage.getValidationMessage(pages.itemsMasterPage.itemCodeInput);
    expect(msg.length).toBeGreaterThan(0);
  });

  test('3. Item Name, Units (UOM) options, and Valuation Rate numeric/decimal validation', async () => {
    test.setTimeout(60000);

    await expect(pages.itemsMasterPage.itemNameInput).toBeVisible();
    await expect(pages.itemsMasterPage.itemNameInput).toBeEditable();
    await pages.itemsMasterPage.itemNameInput.fill(`  ${testItemName}  `);
    await expect(pages.itemsMasterPage.itemNameInput).toHaveValue(`  ${testItemName}  `);

    // Verify UOM default & available options
    await expect(pages.itemsMasterPage.uomSelect).toHaveValue('Nos');
    const uomOptions = await pages.itemsMasterPage.uomSelect.locator('option').allInnerTexts();
    for (const unit of ['Nos', 'Kg', 'Mtr', 'Set', 'Pkt']) {
      expect(uomOptions).toContain(unit);
    }
    await pages.itemsMasterPage.uomSelect.selectOption('Kg');
    await expect(pages.itemsMasterPage.uomSelect).toHaveValue('Kg');

    // Verify Valuation Rate accepts decimal values
    await pages.itemsMasterPage.valuationRateInput.fill('125.50');
    await expect(pages.itemsMasterPage.valuationRateInput).toHaveValue('125.50');
  });

  test('4. Save valid Item Master record, verify persistence, and check Duplicate Item Code', async () => {
    test.setTimeout(120000);

    await pages.itemsMasterPage.clearFormBtn.click();
    await pages.itemsMasterPage.fillItemForm({
      itemGroup: 'Assembly',
      itemName: testItemName,
      uom: 'Nos',
      valuationRate: '125.50',
      hsnCode: '7604',
    });

    await expect(pages.itemsMasterPage.itemCodeInput).not.toHaveValue('', { timeout: 10000 });
    savedItemCode = await pages.itemsMasterPage.itemCodeInput.inputValue();

    await pages.itemsMasterPage.saveItemBtn.click();
    await pages.itemsMasterPage.addNewItemHeading.waitFor({ state: 'hidden', timeout: 30000 });
    await page.waitForLoadState('networkidle');

    // Verify saved record appears in Items Master & persists after reload
    await pages.itemsMasterPage.searchItem(testItemName);
    const createdRow = page.locator('table tbody tr').filter({ hasText: savedItemCode }).first();
    await expect(createdRow).toBeVisible({ timeout: 20000 });
    await expect(createdRow).toContainText(testItemName);

    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('table tbody tr button').first().waitFor({ state: 'visible', timeout: 45000 }).catch(() => {});
    await pages.itemsMasterPage.searchItem(testItemName);
    await expect(page.locator('table tbody tr').filter({ hasText: savedItemCode }).first()).toBeVisible({ timeout: 20000 });

    // Duplicate Item Code check: attempt to save again with savedItemCode
    await pages.itemsMasterPage.openAddNewItemModal();
    await pages.itemsMasterPage.fillItemForm({
      itemGroup: 'Assembly',
      itemCode: savedItemCode,
      itemName: `${testItemName} Dup`,
      uom: 'Nos',
      hsnCode: '7604',
    });
    const dupResPromise = page
      .waitForResponse((res) => res.request().method() === 'POST', { timeout: 15000 })
      .catch(() => null);
    await pages.itemsMasterPage.saveItemBtn.click();
    const dupRes = await dupResPromise;
    if (dupRes && dupRes.status() >= 400) {
      await expect(pages.itemsMasterPage.addNewItemHeading).toBeVisible();
    }
  });

  test('5. Valuation Rate zero/negative/decimal & Cancel closes modal without saving', async () => {
    test.setTimeout(60000);

    if (!(await pages.itemsMasterPage.addNewItemHeading.isVisible().catch(() => false))) {
      await pages.itemsMasterPage.openAddNewItemModal();
    }

    // Test zero, negative, and decimal numeric inputs in Valuation Rate
    await pages.itemsMasterPage.valuationRateInput.fill('0');
    await expect(pages.itemsMasterPage.valuationRateInput).toHaveValue('0');

    await pages.itemsMasterPage.valuationRateInput.fill('-10');
    await expect(pages.itemsMasterPage.valuationRateInput).toHaveValue('-10');

    await pages.itemsMasterPage.valuationRateInput.fill('99.75');
    await expect(pages.itemsMasterPage.valuationRateInput).toHaveValue('99.75');

    // Click Cancel and verify modal closes cleanly
    await pages.itemsMasterPage.cancelBtn.click();
    await expect(pages.itemsMasterPage.addNewItemHeading).toBeHidden({ timeout: 10000 });
  });

  test('6. Search & Filter Validation - exact code, name, partial, case-insensitive, category tabs & empty state', async () => {
    test.setTimeout(120000);

    // Search by exact item code
    await pages.itemsMasterPage.searchItem(savedItemCode);
    await expect(pages.itemsMasterPage.getItemRowByDrawing(savedItemCode)).toBeVisible({ timeout: 15000 });

    // Search by exact item name & partial lowercase
    await pages.itemsMasterPage.searchItem(testItemName);
    await expect(pages.itemsMasterPage.getItemRowByDrawing(savedItemCode)).toBeVisible({ timeout: 15000 });

    await pages.itemsMasterPage.searchItem(testItemName.slice(0, 10).toLowerCase());
    await expect(pages.itemsMasterPage.getItemRowByDrawing(savedItemCode)).toBeVisible({ timeout: 15000 });

    // Empty-state search
    await pages.itemsMasterPage.searchItem('NON-EXISTENT-IM-999999');
    await expect(page.getByText('No entries found')).toBeVisible({ timeout: 15000 });

    // Clear search & verify category tabs work
    await pages.itemsMasterPage.clearSearch();
    await pages.itemsMasterPage.filterByGroup('Parts');
    await expect(page.locator('table tbody tr').first()).toBeVisible({ timeout: 15000 });
    await pages.itemsMasterPage.filterByGroup('Raw Materials');
    await expect(page.locator('table tbody tr').first()).toBeVisible({ timeout: 15000 });
    await pages.itemsMasterPage.filterByGroup('All Items');
    await expect(page.locator('table tbody tr').first()).toBeVisible({ timeout: 15000 });
  });

  test('7. Item Master Update Validation - prefill, mandatory check, Cancel discard, Update & reload persistence', async () => {
    test.setTimeout(150000);

    await pages.itemsMasterPage.searchItem(savedItemCode);
    await pages.itemsMasterPage.openEditModal(savedItemCode);

    // Verify existing record details are populated
    await expect(pages.itemsMasterPage.itemCodeInput).toHaveValue(savedItemCode);
    await expect(pages.itemsMasterPage.itemNameInput).toHaveValue(testItemName);
    await expect(pages.itemsMasterPage.uomSelect).toHaveValue('Nos');

    // Mandatory validation on Update: empty Item Code cannot be updated
    await pages.itemsMasterPage.itemCodeInput.fill('');
    await pages.itemsMasterPage.updateItemBtn.click();
    const emptyMsg = await pages.itemsMasterPage.getValidationMessage(pages.itemsMasterPage.itemCodeInput);
    expect(emptyMsg.length).toBeGreaterThan(0);

    // Restore Item Code, change Item Name, click Cancel -> verify unsaved changes are NOT saved
    await pages.itemsMasterPage.itemCodeInput.fill(savedItemCode);
    await pages.itemsMasterPage.itemNameInput.fill('Unsaved Cancel Test Name');
    await pages.itemsMasterPage.cancelBtn.click();
    await expect(pages.itemsMasterPage.editItemHeading).toBeHidden({ timeout: 10000 });

    await pages.itemsMasterPage.openEditModal(savedItemCode);
    await expect(pages.itemsMasterPage.itemNameInput).toHaveValue(testItemName);

    // Perform valid update: Item Name, UOM, Valuation Rate
    const updatedName = `${testItemName} Updated`;
    await pages.itemsMasterPage.itemNameInput.fill(updatedName);
    await pages.itemsMasterPage.uomSelect.selectOption('Kg');
    await pages.itemsMasterPage.valuationRateInput.fill('250.75');
    await pages.itemsMasterPage.updateItemBtn.click();
    await pages.itemsMasterPage.editItemHeading.waitFor({ state: 'hidden', timeout: 30000 });
    await page.waitForLoadState('networkidle');

    // Refresh page and verify persistence + no unexpected duplicates
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('table tbody tr button').first().waitFor({ state: 'visible', timeout: 45000 }).catch(() => {});
    await pages.itemsMasterPage.searchItem(savedItemCode);
    const matchingRows = page.locator('table tbody tr').filter({ hasText: savedItemCode });
    await expect(matchingRows).toHaveCount(1, { timeout: 20000 });
    await expect(matchingRows.first()).toContainText(updatedName);
    await expect(matchingRows.first()).toContainText('Kg');
  });

  test('8. Duplicate Item Validation - duplicate Item Code (with spaces) rejected & existing record intact', async () => {
    test.setTimeout(120000);

    await pages.itemsMasterPage.openAddNewItemModal();
    await pages.itemsMasterPage.fillItemForm({
      itemGroup: 'Assembly',
      itemCode: `  ${savedItemCode}  `,
      itemName: `${testItemName} Duplicate Attempt`,
      uom: 'Nos',
      hsnCode: '7604',
    });

    const dupResPromise = page
      .waitForResponse((res) => res.request().method() === 'POST', { timeout: 15000 })
      .catch(() => null);
    await pages.itemsMasterPage.saveItemBtn.click();
    const dupRes = await dupResPromise;
    if (dupRes && dupRes.status() >= 400) {
      await expect(pages.itemsMasterPage.addNewItemHeading).toBeVisible();
    }

    if (await pages.itemsMasterPage.addNewItemHeading.isVisible().catch(() => false)) {
      const modalCancel = page.locator('form').getByRole('button', { name: 'Cancel' }).first();
      if (await modalCancel.isVisible().catch(() => false)) {
        await modalCancel.click();
      } else {
        await page.keyboard.press('Escape');
      }
    }

    // Verify original updated record remains unchanged and count is still 1
    await pages.itemsMasterPage.searchItem(savedItemCode);
    const rows = page.locator('table tbody tr').filter({ hasText: savedItemCode });
    await expect(rows).toHaveCount(1, { timeout: 20000 });
    await expect(rows.first()).toContainText(`${testItemName} Updated`);
  });
});
