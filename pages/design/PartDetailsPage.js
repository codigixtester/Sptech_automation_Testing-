const { BasePage } = require('../BasePage');

/**
 * PartDetailsPage manages the Design -> Part Details (BOM Creation) module.
 */
class PartDetailsPage extends BasePage {
  /**
   * @param {import('@playwright/test').Page} page
   */
  constructor(page) {
    super(page);
    this.partCreationHeading = page.getByRole('heading', { name: 'Part Creation Center' });
    this.partDetailsSearchInput = page.getByPlaceholder('Search by client, drawing, or code...');
    this.bomTable = page.locator('table');
  }

  async open() {
    await this.navigateToModule('Part Details');
    await this.partCreationHeading.waitFor({ state: 'visible' });
    await this.page.locator('table tbody tr td').first().waitFor({ state: 'visible', timeout: 30000 });
  }

  /**
   * Search in Part Details and wait for results.
   * @param {string} query
   */
  async searchPartDetails(query) {
    await this.partDetailsSearchInput.fill(query);
    await this.page.waitForTimeout(3000);
    await this.page.waitForLoadState('networkidle');
  }

  /**
   * Add a Raw Material with Material Type, Shape Type, and Length/Width/Thickness dimensions.
   * @param {object} mat
   */
  async addMaterialToBom({
    materialCode,
    materialText,
    quantity = 2,
    itemGroup = 'raw Material',
    materialType = 'Aluminium HE30 [Density = 2.8300 g/cm³]',
    shapeType = 'plate',
    length = 100,
    width = 50,
    thickness = 10,
    rate = 150,
    warehouse = 'Main Warehouse',
  }) {
    const matSection = this.page.locator('div:has(h4:text-is("Raw Materials")):has(button:text-is("Add Material"))').last();
    const matInput = this.page.getByPlaceholder('Select material...');
    await matInput.click();
    await matInput.fill(materialCode);
    await this.page.waitForTimeout(800);
    await this.page.getByText(materialText).first().click();

    await matSection.locator('div:has(> :text-is("Quantity")) input').first().fill(String(quantity));
    await matSection.locator('div:has(> :text-is("Item Group")) select').first().selectOption(itemGroup);

    const matTypeSelect = matSection.locator('div:has(> :text-is("Select Material Type")) select').first();
    if (await matTypeSelect.isVisible({ timeout: 1500 }).catch(() => false)) {
      await matTypeSelect.selectOption(materialType);
    }

    const shapeSelect = matSection.locator('div:has(> :text-is("Select Shape Type")) select').first();
    if (await shapeSelect.isVisible({ timeout: 1500 }).catch(() => false)) {
      await shapeSelect.selectOption(shapeType);
      await matSection.locator('div:has(> :text-is("Length (mm) *")) input').first().fill(String(length));
      await matSection.locator('div:has(> :text-is("Width (mm) *")) input').first().fill(String(width));
      await matSection.locator('div:has(> :text-is("Thickness (mm) *")) input').first().fill(String(thickness));
    }

    await matSection.locator('div:has(> :text-is("Rate (₹)")) input').first().fill(String(rate));
    await matSection.locator('div:has(> :text-is("Warehouse")) select').first().selectOption(warehouse);
    await this.page.getByRole('button', { name: 'Add Material' }).click();
  }

  /**
   * Add a manufacturing operation to Process Routing.
   * @param {object} op
   */
  async addOperationToBom({
    operationName,
    workstation,
    cycleTime = 15,
    setupTime = 10,
    hourlyRate = 500,
    warehouse = 'Work In Progress',
  }) {
    const opSection = this.page.locator('div:has(h4:text-is("Process Routing")):has(button:text-is("Add Operation"))').last();
    const opInput = this.page.getByPlaceholder('Select process...');
    await opInput.click();
    await opInput.fill(operationName);
    await this.page.waitForTimeout(400);
    await this.page.locator(`span:text-is("${operationName}")`).first().click();

    await opSection.locator('div:has(> :text-is("Workstation / Resource")) select').first().selectOption(workstation);
    await opSection.locator('div:has(> :text-is("Cycle Time (min)")) input').first().fill(String(cycleTime));
    await opSection.locator('div:has(> :text-is("Setup Time (min)")) input').first().fill(String(setupTime));
    await opSection.locator('div:has(> :text-is("Hourly Rate (₹)")) input').first().fill(String(hourlyRate));
    await opSection.locator('div:has(> :text-is("Output Warehouse (WIP)")) select').first().selectOption(warehouse);
    await this.page.getByRole('button', { name: 'Add Operation' }).click();
  }

  /**
   * Add an existing Part BOM as a component on an Assembly BOM form.
   * @param {string} componentDrawingNo
   */
  async addComponentToBom(componentDrawingNo) {
    const compInput = this.page.getByPlaceholder('Select assembly or part...');
    if (!(await compInput.isVisible({ timeout: 1500 }).catch(() => false))) {
      await this.page.getByRole('button', { name: 'Quick Add' }).first().click();
    }
    await compInput.click();
    await compInput.fill(componentDrawingNo);
    await this.page.waitForTimeout(2000);

    const compOption = this.page.getByText(new RegExp(componentDrawingNo)).first();
    await compOption.waitFor({ state: 'visible', timeout: 10000 });
    await compOption.click();
    await this.page.getByRole('button', { name: 'Add', exact: true }).click();
  }

  /**
   * Create a Part BOM with raw material (including dimensions) and 2-3 operations.
   * @param {string} drawingNo
   * @param {object} config
   */
  async createPartBom(drawingNo, { material, operations }) {
    await this.searchPartDetails(drawingNo);
    const createBomLink = this.page.locator(`a[href*="${drawingNo}"]`).first();
    await createBomLink.waitFor({ state: 'visible', timeout: 15000 });
    await createBomLink.click();

    await this.page.waitForURL(/\/bom-form/, { timeout: 20000 });
    await this.addMaterialToBom(material);
    for (const op of operations) {
      await this.addOperationToBom(op);
    }

    await this.page.getByRole('button', { name: 'Create BOM' }).click();
    await this.page.waitForURL(/\/design\/bom-creation/, { timeout: 20000 });
  }

  /**
   * Create an Assembly BOM linking completed Part BOMs, raw material, and operations.
   * @param {string} asmDrawingNo
   * @param {object} config
   */
  async createAssemblyBom(asmDrawingNo, { components, material, operations }) {
    await this.searchPartDetails(asmDrawingNo);
    const createBomLink = this.page.locator(`a[href*="${asmDrawingNo}"]`).first();
    await createBomLink.waitFor({ state: 'visible', timeout: 15000 });
    await createBomLink.click();

    await this.page.waitForURL(/\/bom-form/, { timeout: 20000 });
    for (const compDrawingNo of components) {
      await this.addComponentToBom(compDrawingNo);
    }
    await this.addMaterialToBom(material);
    for (const op of operations) {
      await this.addOperationToBom(op);
    }

    await this.page.getByRole('button', { name: 'Create BOM' }).click();
    await this.page.waitForURL(/\/design\/bom-creation/, { timeout: 20000 });
  }

  /**
   * Search for a project/drawing in Part Details and click "Send for Approval" if enabled.
   * @param {string} query
   */
  async sendProjectForApproval(query) {
    await this.searchPartDetails(query);
    const sendBtn = this.page.locator('button:has-text("Send for Approval"):not([disabled])').first();
    await sendBtn.waitFor({ state: 'visible', timeout: 15000 });
    await sendBtn.click();
    const yesSendBtn = this.page.getByRole('button', { name: 'Yes, Send' });
    await yesSendBtn.waitFor({ state: 'visible', timeout: 10000 });
    await yesSendBtn.click();
    await this.page.waitForLoadState('networkidle');
    await this.page.waitForTimeout(1000);
  }
}

module.exports = { PartDetailsPage };
