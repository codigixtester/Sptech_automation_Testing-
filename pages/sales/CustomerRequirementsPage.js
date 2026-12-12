const { BasePage } = require('../BasePage');

/**
 * CustomerRequirementsPage manages the Sales -> Customer Drawings & Requirements module,
 * including listing, creating, searching, viewing, editing, updating, and status actions.
 */
class CustomerRequirementsPage extends BasePage {
  /**
   * @param {import('@playwright/test').Page} page
   */
  constructor(page) {
    super(page);

    // Listing page locators
    this.pageHeading = page.getByRole('heading', { name: 'Customer Drawings & Requirements' });
    this.approvedDrawingsBtn = page.getByRole('button', { name: 'Approved Drawings' });
    this.clientRequirementBtn = page.getByRole('button', { name: 'Client Requirement' });
    this.searchInput = page.getByPlaceholder('Search...');
    this.requirementsTable = page.locator('table');
    this.tableRows = page.locator('table tbody tr');

    // Add / Edit modal locators
    this.manualEntryRadio = page.getByRole('radio', { name: 'Manual Entry' });
    this.updateHeading = page.getByRole('heading', { name: 'Update Client Requirement' });
    this.projectNameInput = page.getByRole('textbox', { name: 'Project Name' });
    this.clientNameInput = page.getByRole('textbox', { name: 'Type client name...' });
    this.contactPersonSelect = page.locator('select[name="contact_person"]');
    this.phoneNumberInput = page.locator('input[name="phone_number"]');
    this.emailAddressInput = page.locator('input[name="email_address"]');
    this.customerTypeInput = page.getByRole('textbox', { name: 'Customer type' });
    this.cityInput = page.getByRole('textbox', { name: 'City' });
    this.stateInput = page.getByRole('textbox', { name: 'State' });

    // Drawing rows & form action buttons
    this.addDrawingBtn = page.getByRole('button', { name: 'Add Drawing' });
    this.drawingRows = page.locator('table').last().locator('tbody tr');
    this.addRequirementsBtn = page.getByRole('button', { name: 'Add Requirements' });
    this.updateRequirementBtn = page.getByRole('button', { name: 'Update Requirement' });
    this.cancelBtn = page.getByRole('button', { name: 'Cancel' });
  }

  /**
   * Navigate to Customer Drawings & Requirements and wait for rows to load.
   */
  async open() {
    await this.navigateToModule('Customer Drawings');
    await this.pageHeading.waitFor({ state: 'visible', timeout: 30000 });
    await this.page.locator('table tbody tr button').first().waitFor({ state: 'visible', timeout: 45000 }).catch(() => {});
  }

  /**
   * Open the Add Client Requirement modal and select Manual Entry.
   */
  async openAddRequirementForm() {
    await this.clientRequirementBtn.click();
    await this.manualEntryRadio.waitFor({ state: 'visible', timeout: 15000 });
    await this.page.waitForLoadState('networkidle');
    await this.manualEntryRadio.click();
  }

  /**
   * Select a customer from the client autocomplete and choose a contact person.
   * @param {string} clientName
   * @param {number} [contactIndex=1]
   */
  async selectCustomer(clientName, contactIndex = 1) {
    await this.clientNameInput.click();
    await this.clientNameInput.fill('');
    await this.clientNameInput.pressSequentially(clientName, { delay: 50 });
    const clientOption = this.page.getByRole('button', { name: new RegExp(clientName, 'i') }).first();
    try {
      await clientOption.waitFor({ state: 'visible', timeout: 5000 });
      await clientOption.click();
    } catch {
      // Autocomplete may auto-match without keeping the dropdown open
    }
    await this.contactPersonSelect.selectOption({ index: contactIndex });
  }

  /**
   * Fill client/requirement header fields.
   * @param {object} details
   */
  async fillClientDetails({ clientName, customerType, city, state, phoneNumber, emailAddress }) {
    if (clientName) await this.selectCustomer(clientName);
    if (customerType) await this.customerTypeInput.fill(customerType);
    if (city) await this.cityInput.fill(city);
    if (state) await this.stateInput.fill(state);
    if (phoneNumber) await this.phoneNumberInput.fill(phoneNumber);
    if (emailAddress) await this.emailAddressInput.fill(emailAddress);
  }

  /**
   * Fill a single drawing row by index, optionally attaching a drawing file.
   * @param {number} rowIndex
   * @param {object} drawing
   */
  async fillDrawingRow(rowIndex, { number, description, hsn, deliveryDate, rev, qty, filePath, type, notes }) {
    const row = this.drawingRows.nth(rowIndex);
    if (number !== undefined) await row.getByPlaceholder('DRW-1001').fill(number);
    if (description !== undefined) await row.getByPlaceholder('Aluminum Frame').fill(description);
    if (hsn !== undefined) await row.getByPlaceholder('HSN Code').fill(hsn);
    if (deliveryDate !== undefined) await row.locator('input[name$=".delivery_date"]').fill(deliveryDate);
    if (rev !== undefined) await row.getByPlaceholder('A', { exact: true }).fill(rev);
    if (qty !== undefined) await row.locator('input[name$=".qty"]').fill(String(qty));
    if (filePath) {
      await row.getByRole('button', { name: 'Choose Files' }).click();
      await this.page.getByRole('heading', { name: 'Drawing Attachments & Documents' }).waitFor({ state: 'visible' });
      const fileChooserPromise = this.page.waitForEvent('filechooser');
      await this.page.getByText('Drag & drop or click to upload').click();
      const fileChooser = await fileChooserPromise;
      await fileChooser.setFiles(filePath);
      await this.page.getByRole('button', { name: 'Close' }).click();
    }
    if (type !== undefined) await row.locator('select[name$=".drawing_type"]').selectOption(type);
    if (notes !== undefined) await row.getByPlaceholder('Notes...').fill(notes);
  }

  /**
   * Check whether the Add Requirements submit button is currently disabled
   * due to missing mandatory fields.
   * @returns {Promise<boolean>}
   */
  async isSaveDisabled() {
    return await this.addRequirementsBtn.isDisabled();
  }

  /**
   * Save a new Customer Requirement and wait for redirect back to the listing page.
   * @returns {Promise<string|null>}
   */
  async saveRequirement() {
    const responsePromise = this.page
      .waitForResponse(
        async (res) => {
          if (res.request().method() !== 'POST' || res.status() < 200 || res.status() >= 400) {
            return false;
          }
          const txt = await res.text().catch(() => '');
          return /PRO-\d{4}-\d+/.test(txt);
        },
        { timeout: 45000 }
      )
      .catch(() => null);

    await this.addRequirementsBtn.click();
    const response = await responsePromise;
    await this.page.waitForURL(/\/sales\/customer-drawing\/?$/, { timeout: 45000 });
    await this.page.waitForLoadState('networkidle');
    await this.page.locator('table tbody tr button').first().waitFor({ state: 'visible', timeout: 45000 }).catch(() => {});

    try {
      const text = await response?.text();
      return text?.match(/PRO-\d{4}-\d+/)?.[0] || null;
    } catch {
      return null;
    }
  }

  /**
   * Search requirements in the repository table.
   * @param {string} query
   */
  async searchRequirement(query) {
    await this.searchInput.fill(query);
    await this.page.waitForTimeout(1500);
    await this.page.waitForLoadState('networkidle');
  }

  /**
   * Locate a requirement row by project name, client name, or other text.
   * @param {string|RegExp} identifier
   */
  getRequirementRow(identifier) {
    return this.tableRows.filter({ hasText: identifier }).first();
  }

  /**
   * Open the View Details modal for a requirement row.
   * @param {string|RegExp} identifier
   */
  async openViewDetails(identifier) {
    const row = this.getRequirementRow(identifier);
    await row.waitFor({ state: 'visible', timeout: 30000 });
    await row.locator('button[title="View Details"]').click();
    await this.page.waitForLoadState('networkidle');
  }

  /**
   * Open the Edit Client & Drawings modal for a requirement row.
   * @param {string|RegExp} identifier
   */
  async openEditRequirement(identifier) {
    const row = this.getRequirementRow(identifier);
    await row.waitFor({ state: 'visible', timeout: 30000 });
    await row.locator('button[title="Edit Client & Drawings"]').click();
    await this.updateHeading.waitFor({ state: 'visible', timeout: 15000 });
    await this.page.waitForLoadState('networkidle');
  }

  /**
   * Update requirement fields inside the open Edit modal and save changes.
   * @param {object} updates
   * @param {object} [updates.clientDetails]
   * @param {Array<{rowIndex: number, data: object}>} [updates.drawings]
   */
  async updateAndSaveRequirement({ clientDetails, drawings } = {}) {
    if (clientDetails) {
      if (clientDetails.customerType !== undefined) await this.customerTypeInput.fill(clientDetails.customerType);
      if (clientDetails.city !== undefined) await this.cityInput.fill(clientDetails.city);
      if (clientDetails.state !== undefined) await this.stateInput.fill(clientDetails.state);
      if (clientDetails.phoneNumber !== undefined) await this.phoneNumberInput.fill(clientDetails.phoneNumber);
      if (clientDetails.emailAddress !== undefined) await this.emailAddressInput.fill(clientDetails.emailAddress);
    }

    if (Array.isArray(drawings)) {
      for (const item of drawings) {
        await this.fillDrawingRow(item.rowIndex, item.data);
      }
    }

    const updateResponsePromise = this.page
      .waitForResponse(
        (res) => ['PUT', 'PATCH', 'POST'].includes(res.request().method()) && res.status() >= 200 && res.status() < 400,
        { timeout: 30000 }
      )
      .catch(() => null);

    await this.updateRequirementBtn.click();
    await updateResponsePromise;
    await this.page.waitForURL(/\/sales\/customer-drawing\/?$/, { timeout: 45000 });
    await this.page.waitForLoadState('networkidle');
  }

  /**
   * Get the displayed status text for a requirement row.
   * @param {string|RegExp} identifier
   * @returns {Promise<string>}
   */
  async getRequirementStatus(identifier) {
    const row = this.getRequirementRow(identifier);
    await row.waitFor({ state: 'visible', timeout: 30000 });
    return await row.locator('td').nth(4).innerText();
  }

  /**
   * Trigger "Send to Design" on a requirement row with "Created" status.
   * @param {string|RegExp} identifier
   */
  async sendToDesign(identifier) {
    const row = this.getRequirementRow(identifier);
    await row.waitFor({ state: 'visible', timeout: 30000 });
    await row.getByRole('button', { name: 'Send to Design' }).click();
    const swalConfirm = this.page.locator('.swal2-confirm');
    const hasConfirm = await swalConfirm.waitFor({ state: 'visible', timeout: 5000 }).then(() => true).catch(() => false);
    if (hasConfirm) {
      await swalConfirm.click();
    }
    await this.page.waitForLoadState('networkidle');
  }
}

module.exports = { CustomerRequirementsPage };
