const { BasePage } = require('../BasePage');

/**
 * AssemblyBOMPage manages the Design -> Part Details -> Assembly BOM creation,
 * component mapping, quantity/operation validation, editing, and persistence flows.
 */
class AssemblyBOMPage extends BasePage {
  /**
   * @param {import('@playwright/test').Page} page
   */
  constructor(page) {
    super(page);

    // Part Creation Center (BOM List)
    this.partCreationHeading = page.getByRole('heading', { name: 'Part Creation Center' });
    this.searchInput = page.getByPlaceholder('Search by client, drawing, or code...');
    this.bomTable = page.locator('table');

    // Assembly BOM Form Headings
    this.productInfoHeading = page.getByRole('heading', { name: 'Product Information' });
    this.componentSectionHeading = page.getByRole('heading', { name: 'Component/Part' });
    this.rawMaterialsHeading = page.getByRole('heading', { name: 'Raw Materials' });
    this.processRoutingHeading = page.getByRole('heading', { name: 'Process Routing' });
    this.scrapRecoveriesHeading = page.getByRole('heading', { name: 'Scrap & Recoveries' });
    this.bomCostingHeading = page.getByRole('heading', { name: 'BOM Costing' });
    this.bomSummaryHeading = page.getByRole('heading', { name: 'Bill of Material (BOM)' });

    // Product Information Fields
    this.productInfoSection = page
      .locator('div:has(h4:text-is("Product Information")):has(input[placeholder="Select Product"])')
      .last();
    this.productInput = page.getByPlaceholder('Select Product');
    this.itemCodeInput = page.getByPlaceholder('Select Item Code');
    this.itemGroupSelect = this.productInfoSection.locator('div:has(> :text-is("Item Group")) select').first();
    this.productUomSelect = this.productInfoSection.locator('div:has(> :text-is("UOM")) select').first();
    this.revisionInput = page.getByPlaceholder('e.g. 1.0');
    this.notesTextarea = page.getByPlaceholder('Enter any additional technical details or manufacturing notes...');

    // Component/Part Section
    this.componentSection = page
      .locator('div:has(h4:text-is("Component/Part")):has(input[placeholder="Select assembly or part..."])')
      .last();
    this.componentQuickAddBtn = page
      .locator('div:has(h4:text-is("Component/Part")):has(button:text-is("Quick Add"))')
      .last()
      .getByRole('button', { name: 'Quick Add' })
      .first();
    this.componentSearchInput = page.getByPlaceholder('Select assembly or part...');
    this.componentQtyInput = this.componentSection.locator('div:has(> :text-is("Qty")) input').first();
    this.componentUomSelect = this.componentSection.locator('div:has(> :text-is("UOM")) select').first();
    this.componentUnitRateInput = this.componentSection.locator('div:has(> :text-is("Unit Rate (₹)")) input').first();
    this.componentLossInput = this.componentSection.locator('div:has(> :text-is("Process Loss %")) input').first();
    this.componentNotesInput = page.getByPlaceholder('Special handling or revision notes...');
    this.addComponentBtn = this.componentSection.getByRole('button', { name: 'Add', exact: true });

    // Process Routing Section
    this.operationSection = page
      .locator('div:has(h4:text-is("Process Routing")):has(input[placeholder="Select process..."])')
      .last();
    this.processSearchInput = page.getByPlaceholder('Select process...');
    this.workstationSelect = this.operationSection.locator('div:has(> :text-is("Workstation / Resource")) select').first();
    this.cycleTimeInput = this.operationSection.locator('div:has(> :text-is("Cycle Time (min)")) input').first();
    this.setupTimeInput = this.operationSection.locator('div:has(> :text-is("Setup Time (min)")) input').first();
    this.hourlyRateInput = this.operationSection.locator('div:has(> :text-is("Hourly Rate (₹)")) input').first();
    this.processTypeSelect = this.operationSection.locator('div:has(> :text-is("Process Type")) select').first();
    this.outputWarehouseSelect = this.operationSection.locator('div:has(> :text-is("Output Warehouse (WIP)")) select').first();
    this.addOperationBtn = page.getByRole('button', { name: 'Add Operation', exact: true });

    // Raw Materials Section
    this.materialSection = page
      .locator('div:has(h4:text-is("Raw Materials")):has(input[placeholder="Select material..."])')
      .last();
    this.materialSearchInput = page.getByPlaceholder('Select material...');
    this.materialQtyInput = this.materialSection.locator('div:has(> :text-is("Quantity")) input').first();
    this.materialItemGroupSelect = this.materialSection.locator('div:has(> :text-is("Item Group")) select').first();
    this.materialTypeSelect = this.materialSection.locator('div:has(> :text-is("Select Material Type")) select').first();
    this.materialShapeSelect = this.materialSection.locator('div:has(> :text-is("Select Shape Type")) select').first();
    this.materialLengthInput = this.materialSection.locator('div:has(> :text-is("Length (mm) *")) input').first();
    this.materialWidthInput = this.materialSection.locator('div:has(> :text-is("Width (mm) *")) input').first();
    this.materialThicknessInput = this.materialSection.locator('div:has(> :text-is("Thickness (mm) *")) input').first();
    this.materialRateInput = this.materialSection.locator('div:has(> :text-is("Rate (₹)")) input').first();
    this.materialWarehouseSelect = this.materialSection.locator('div:has(> :text-is("Warehouse")) select').first();
    this.addMaterialBtn = page.getByRole('button', { name: 'Add Material', exact: true });

    // Form Actions
    this.createBomBtn = page.getByRole('button', { name: 'Create BOM', exact: true });
    this.updateBomBtn = page.getByRole('button', { name: 'Update BOM', exact: true });
    this.saveAsDraftBtn = page.getByRole('button', { name: 'Save as Draft', exact: true });
    this.cancelBtn = page.getByRole('button', { name: 'Cancel', exact: true });
    this.backBtn = page.getByRole('button', { name: /Back/i });

    // Toast / Modal Notifications
    this.toastPopup = page.locator('.swal2-toast, [role="alert"], .Toastify__toast');
  }

  /**
   * Open Design -> Part Details (Part Creation Center).
   */
  async open() {
    await this.navigateToModule('Part Details');
    await this.partCreationHeading.waitFor({ state: 'visible', timeout: 30000 });
    await this.page.locator('table tbody tr button').first().waitFor({ state: 'visible', timeout: 45000 });
  }

  /**
   * Search in Part Creation Center and wait for results to settle.
   * @param {string} query
   */
  async searchDrawingOrProject(query) {
    await this.searchInput.fill(query);
    await this.page.waitForLoadState('networkidle');
    await this.page
      .locator('table tbody tr')
      .filter({ hasText: query })
      .first()
      .waitFor({ state: 'visible', timeout: 15000 })
      .catch(() => { });
  }

  /**
   * Open the Create BOM form for a given Assembly drawing number.
   * @param {string} asmDrawingNo
   */
  async openCreateAssemblyBomForm(asmDrawingNo) {
    await this.searchDrawingOrProject(asmDrawingNo);
    const createLink = this.page.locator(`a[href*="${asmDrawingNo}"]`).first();
    await createLink.waitFor({ state: 'visible', timeout: 20000 });
    await createLink.click();
    await this.page.waitForURL(/\/bom-form/, { timeout: 20000 });
    await this.page.waitForLoadState('networkidle');
    await this.componentSectionHeading.waitFor({ state: 'visible', timeout: 20000 });
  }

  /**
   * Ensure the Component/Part input is visible (expanding Quick Add if collapsed).
   */
  async ensureComponentInputVisible() {
    if (!(await this.componentSearchInput.isVisible({ timeout: 1500 }).catch(() => false))) {
      await this.componentQuickAddBtn.click();
      await this.componentSearchInput.waitFor({ state: 'visible', timeout: 5000 });
    }
  }

  /**
   * Select a Part BOM component from the searchable dropdown without clicking Add.
   * @param {string} componentQuery
   * @returns {Promise<import('@playwright/test').Locator>}
   */
  async searchAndSelectComponent(componentQuery) {
    await this.ensureComponentInputVisible();
    await this.componentSearchInput.click();
    await this.componentSearchInput.fill(componentQuery);

    const option = this.page.getByText(new RegExp(componentQuery)).first();
    await option.waitFor({ state: 'visible', timeout: 15000 });
    await option.click();
    return option;
  }

  /**
   * Add a Part BOM component to the Assembly BOM with optional quantity, unit rate, loss %, and notes.
   * @param {object} comp
   * @param {string} comp.drawingNo
   * @param {number|string} [comp.qty]
   * @param {number|string} [comp.unitRate]
   * @param {number|string} [comp.processLoss]
   * @param {string} [comp.notes]
   */
  async addPartComponent({ drawingNo, qty, unitRate, processLoss, notes }) {
    await this.searchAndSelectComponent(drawingNo);

    if (qty !== undefined) {
      await this.componentQtyInput.fill(String(qty));
    }
    if (unitRate !== undefined) {
      await this.componentUnitRateInput.fill(String(unitRate));
    }
    if (processLoss !== undefined) {
      await this.componentLossInput.fill(String(processLoss));
    }
    if (notes !== undefined) {
      await this.componentNotesInput.fill(notes);
    }

    await this.addComponentBtn.click();
  }

  /**
   * Add a manufacturing operation to Process Routing.
   * @param {object} op
   */
  async addOperation({
    operationName,
    workstation,
    cycleTime = 15,
    setupTime = 10,
    hourlyRate = 500,
    processType = 'In-House',
    warehouse = 'Work In Progress',
  }) {
    await this.processSearchInput.click();
    await this.processSearchInput.fill(operationName);

    const opOption = this.page.locator(`span:text-is("${operationName}")`).first();
    await opOption.waitFor({ state: 'visible', timeout: 10000 });
    await opOption.click();

    await this.workstationSelect.selectOption(workstation);
    await this.cycleTimeInput.fill(String(cycleTime));
    await this.setupTimeInput.fill(String(setupTime));
    await this.hourlyRateInput.fill(String(hourlyRate));
    if (processType) {
      await this.processTypeSelect.selectOption(processType).catch(() => { });
    }
    await this.outputWarehouseSelect.selectOption(warehouse);
    await this.addOperationBtn.click();
  }

  /**
   * Add a Raw Material with optional dimensions and rate to the BOM form.
   * @param {object} mat
   */
  async addRawMaterial({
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
    await this.materialSearchInput.click();
    await this.materialSearchInput.fill(materialCode);
    const matOption = this.page.getByText(materialText).first();
    await matOption.waitFor({ state: 'visible', timeout: 15000 });
    await matOption.click();

    await this.materialQtyInput.fill(String(quantity));
    await this.materialItemGroupSelect.selectOption(itemGroup);

    if (await this.materialTypeSelect.isVisible({ timeout: 1500 }).catch(() => false)) {
      await this.materialTypeSelect.selectOption(materialType);
    }
    if (await this.materialShapeSelect.isVisible({ timeout: 1500 }).catch(() => false)) {
      await this.materialShapeSelect.selectOption(shapeType);
      await this.materialLengthInput.fill(String(length));
      await this.materialWidthInput.fill(String(width));
      await this.materialThicknessInput.fill(String(thickness));
    }

    await this.materialRateInput.fill(String(rate));
    await this.materialWarehouseSelect.selectOption(warehouse);
    await this.addMaterialBtn.click();
  }

  /**
   * Save a new Assembly BOM and return the generated BOM identifier if returned by the API.
   * @param {string} fallbackId
   * @returns {Promise<{ response: import('@playwright/test').Response | null, bomId: string }>}
   */
  async submitCreateBom(fallbackId = '') {
    const bomResPromise = this.page
      .waitForResponse(
        (res) => res.request().method() === 'POST' && res.url().toLowerCase().includes('bom') && res.status() >= 200 && res.status() < 400,
        { timeout: 30000 }
      )
      .catch(() => null);

    await this.createBomBtn.click();
    const response = await bomResPromise;
    const bodyText = await response?.text().catch(() => '');
    const bomId =
      bodyText?.match(/BOM-\d{4}-\d+/)?.[0] ||
      bodyText?.match(/ASSEMBLY-[A-Z0-9-]+/)?.[0] ||
      fallbackId;
    return { response, bomId };
  }

  /**
   * Save changes on an existing Assembly BOM in Edit mode.
   * @returns {Promise<import('@playwright/test').Response | null>}
   */
  async submitUpdateBom() {
    const updateResPromise = this.page
      .waitForResponse(
        (res) =>
          (res.request().method() === 'PUT' || res.request().method() === 'PATCH' || res.request().method() === 'POST') &&
          res.url().toLowerCase().includes('bom') &&
          res.status() >= 200 &&
          res.status() < 400,
        { timeout: 30000 }
      )
      .catch(() => null);

    await this.updateBomBtn.click();
    return await updateResPromise;
  }

  /**
   * Open the Edit BOM page for an Assembly drawing from Part Creation Center.
   * @param {string} asmDrawingNo
   */
  async openEditAssemblyBom(asmDrawingNo) {
    await this.searchDrawingOrProject(asmDrawingNo);
    const editLink = this.page.locator('table tbody tr a[href^="/bom-form/"]:not([href*="view=true"])').first();
    await editLink.waitFor({ state: 'visible', timeout: 20000 });
    await editLink.click();
    await this.page.waitForURL(/\/bom-form\/\d+/, { timeout: 20000 });
    await this.page.waitForLoadState('networkidle');
    await this.componentSectionHeading.waitFor({ state: 'visible', timeout: 20000 });
  }
}

module.exports = { AssemblyBOMPage };
