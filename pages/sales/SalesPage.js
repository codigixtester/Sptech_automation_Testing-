const { BasePage } = require('../BasePage');

class SalesPage extends BasePage {
  /**
   * @param {import('@playwright/test').Page} page
   */
  constructor(page) {
    super(page);
    this.clientRequirementBtn = page.getByRole('button', { name: 'Client Requirement' });
    this.manualEntryRadio = page.getByRole('radio', { name: 'Manual Entry' });
    this.clientNameInput = page.getByRole('textbox', { name: 'Type client name...' });
    this.contactPersonSelect = page.locator('select[name="contact_person"]');
    this.customerTypeInput = page.getByRole('textbox', { name: 'Customer type' });
    this.cityInput = page.getByRole('textbox', { name: 'City' });
    this.stateInput = page.getByRole('textbox', { name: 'State' });
    this.addDrawingBtn = page.getByRole('button', { name: 'Add Drawing' });
    this.drawingRows = page.locator('table').last().locator('tbody tr');
    this.addRequirementsBtn = page.getByRole('button', { name: 'Add Requirements' });
    this.projectNameInput = page.getByRole('textbox', { name: 'Project Name' });
  }

  async openCustomerDrawings() {
    await this.navigateToModule('Customer Drawings');
  }

  async openAddClientRequirement() {
    await this.clientRequirementBtn.click();
    await this.manualEntryRadio.waitFor({ state: 'visible' });
    await this.page.waitForLoadState('networkidle');
  }

  async selectManualEntry() {
    await this.manualEntryRadio.click();
  }

  /**
   * Select client from autocomplete and fill remaining client details.
   * @param {object} details
   */
  async fillClientDetails({ clientName, customerType, city, state }) {
    await this.clientNameInput.click();
    await this.clientNameInput.fill('');
    await this.clientNameInput.pressSequentially(clientName, { delay: 50 });
    const clientOption = this.page.getByRole('button', { name: new RegExp(clientName, 'i') }).first();
    try {
      await clientOption.waitFor({ state: 'visible', timeout: 5000 });
      await clientOption.click();
    } catch {
      // Autocomplete may auto-match exact client name without keeping dropdown open
    }
    await this.contactPersonSelect.selectOption({ index: 1 });
    if (customerType) await this.customerTypeInput.fill(customerType);
    if (city) await this.cityInput.fill(city);
    if (state) await this.stateInput.fill(state);
  }

  /**
   * Fill a single drawing row by index, optionally attaching a drawing file.
   * @param {number} rowIndex
   * @param {object} drawing
   */
  async fillDrawingRow(rowIndex, { number, description, hsn, deliveryDate, rev, qty, filePath, type, notes }) {
    const row = this.drawingRows.nth(rowIndex);
    await row.getByPlaceholder('DRW-1001').fill(number);
    await row.getByPlaceholder('Aluminum Frame').fill(description);
    await row.getByPlaceholder('HSN Code').fill(hsn);
    await row.locator('input[name$=".delivery_date"]').fill(deliveryDate);
    await row.getByPlaceholder('A', { exact: true }).fill(rev);
    await row.locator('input[name$=".qty"]').fill(String(qty));
    if (filePath) {
      await row.getByRole('button', { name: 'Choose Files' }).click();
      await this.page.getByRole('heading', { name: 'Drawing Attachments & Documents' }).waitFor({ state: 'visible' });
      const fileChooserPromise = this.page.waitForEvent('filechooser');
      await this.page.getByText('Drag & drop or click to upload').click();
      const fileChooser = await fileChooserPromise;
      await fileChooser.setFiles(filePath);
      await this.page.getByRole('button', { name: 'Close' }).click();
    }
    await row.locator('select[name$=".drawing_type"]').selectOption(type);
    await row.getByPlaceholder('Notes...').fill(notes);
  }

  /**
   * Click Add Requirements, capture the saved project_name if returned, and wait for redirect.
   * @returns {Promise<string|null>}
   */
  async submitRequirements() {
    const responsePromise = this.page
      .waitForResponse(
        (res) => res.request().method() === 'POST' && res.status() >= 200 && res.status() < 400,
        { timeout: 45000 }
      )
      .catch(() => null);

    await this.addRequirementsBtn.click();
    const response = await responsePromise;
    await this.page.waitForURL(/\/sales\/customer-drawing\/?$/, { timeout: 45000 });
    await this.page.waitForLoadState('networkidle');
    await this.page.waitForTimeout(1500);

    try {
      const body = await response?.json();
      return body?.project_name || body?.data?.project_name || body?.project?.project_name || null;
    } catch {
      return null;
    }
  }

  /**
   * Find the highest PRO-2026-XXXX project name among rows matching client + 3 Drawings + Created.
   * @param {string} clientName
   * @returns {Promise<string>}
   */
  async getNewestCreatedProjectName(clientName) {
    const matchingRows = this.page
      .locator('table tbody tr')
      .filter({ hasText: clientName })
      .filter({ hasText: '3 Drawings' })
      .filter({ hasText: 'Created' });

    await matchingRows.first().waitFor({ state: 'visible', timeout: 15000 });
    const texts = await matchingRows.allInnerTexts();
    const projectNames = texts
      .map((t) => t.match(/PRO-\d{4}-\d+/)?.[0])
      .filter(Boolean)
      .sort()
      .reverse();

    return projectNames[0] || clientName;
  }

  /**
   * Click "Send to Design" on the row matching the given project name (or client + 3 Drawings + Created).
   * @param {string} identifier - Project name (e.g. 'PRO-2026-0328') or client name
   */
  async sendCreatedRowToDesign(identifier) {
    const row = this.page
      .locator('table tbody tr')
      .filter({ hasText: identifier })
      .filter({ hasText: '3 Drawings' })
      .filter({ hasText: 'Created' })
      .first();

    await row.waitFor({ state: 'visible', timeout: 15000 });
    await row.getByRole('button', { name: 'Send to Design' }).click();
    const swalConfirm = this.page.locator('.swal2-confirm');
    const hasConfirm = await swalConfirm.waitFor({ state: 'visible', timeout: 5000 }).then(() => true).catch(() => false);
    if (hasConfirm) {
      await swalConfirm.click();
    }
    await row.waitFor({ state: 'detached', timeout: 15000 }).catch(() => {});
    await this.page.waitForLoadState('networkidle');
  }
}

module.exports = { SalesPage };
