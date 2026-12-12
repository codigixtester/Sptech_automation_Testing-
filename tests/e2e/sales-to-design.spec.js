const { test, expect } = require('@playwright/test');
const { PageFactory } = require('../../pages/PageFactory');
const { ROLES, CLIENT_TEST_DATA, DUMMY_PDF_PATH, createE2EDrawingsData } = require('../../utils/testData');

test.describe('End-to-End ERP Flow: Sales to Design', () => {
  test('should create requirement in Sales, send to Design, approve drawings, and create Part + Assembly BOMs', async ({ page }) => {
    test.setTimeout(300000);
    const pages = new PageFactory(page);
    const drawings = createE2EDrawingsData();
    const asmNumber = drawings.assembly.number;
    const part1Number = drawings.part1.number;
    const part2Number = drawings.part2.number;

    // 1. Login to Sales module
    await pages.loginPage.open();
    await pages.loginPage.loginWithDemoRole(ROLES.SALES);
    await expect(page).toHaveURL(/\/sales\/dashboard/);

    // 2. Open Customer Drawings -> Client Requirement -> Manual Entry
    await pages.customerDrawingsPage.open();
    await expect(page).toHaveURL(/\/sales\/customer-drawing/);

    await pages.customerDrawingsPage.openAddClientRequirement();
    await pages.customerDrawingsPage.selectManualEntry();

    // 3. Fill client details
    await pages.customerDrawingsPage.fillClientDetails(CLIENT_TEST_DATA);

    // 4. Add 1 Assembly + 2 Part Drawings with dummy PDF
    await pages.customerDrawingsPage.addDrawingBtn.click();
    await pages.customerDrawingsPage.addDrawingBtn.click();

    await pages.customerDrawingsPage.fillDrawingRow(0, drawings.part1);
    await pages.customerDrawingsPage.fillDrawingRow(1, drawings.part2);
    await pages.customerDrawingsPage.fillDrawingRow(2, drawings.assembly);

    // 5. Submit requirement and locate the newly created project row
    await expect(pages.customerDrawingsPage.addRequirementsBtn).toBeEnabled();
    const savedProjectName = await pages.customerDrawingsPage.submitRequirements();
    if (savedProjectName) {
      await pages.customerDrawingsPage.search(savedProjectName);
    }
    const rowIdentifier =
      savedProjectName || (await pages.customerDrawingsPage.getNewestCreatedProjectName(CLIENT_TEST_DATA.clientName));

    const createdRow = page
      .locator('table tbody tr')
      .filter({ hasText: rowIdentifier })
      .filter({ hasText: '3 Drawings' })
      .filter({ hasText: 'Created' })
      .first();
    await expect(createdRow).toBeVisible({ timeout: 15000 });

    // 6. Send project to Design and logout
    await pages.customerDrawingsPage.sendCreatedRowToDesign(rowIdentifier);
    await pages.customerDrawingsPage.logout();

    // 7. Login to Design module, open Drawing Master, and approve all 3 drawings
    await pages.loginPage.loginWithDemoRole(ROLES.DESIGN);
    await expect(page).toHaveURL(/\/design\/dashboard/, { timeout: 30000 });

    await pages.drawingMasterPage.open();
    await expect(page).toHaveURL(/\/design\/drawing-master/);
    await expect(pages.drawingMasterPage.drawingTable).toBeVisible();

    for (const drawingNo of [asmNumber, part1Number, part2Number]) {
      await pages.drawingMasterPage.approveDrawing(drawingNo);
    }

    // 8. Open Part Details, create Part 1 BOM, Part 2 BOM, then Assembly BOM linking both parts
    await pages.partDetailsPage.open();
    await expect(page).toHaveURL(/\/design\/bom-creation/);

    await pages.partDetailsPage.createPartBom(part1Number, {
      material: {
        materialCode: '00000012011',
        materialText: '00000012011- SCREW ISO4029 M05X010-45H',
        quantity: 2,
        length: 100,
        width: 50,
        thickness: 10,
        rate: 150,
      },
      operations: [
        { operationName: 'CNC Turning', workstation: 'WS-0009 - CNC Turning 1', cycleTime: 15, setupTime: 10, hourlyRate: 500 },
        { operationName: 'VMC', workstation: 'WS-0010 - VMC MILLING 1', cycleTime: 20, setupTime: 15, hourlyRate: 600 },
      ],
    });

    await pages.partDetailsPage.createPartBom(part2Number, {
      material: {
        materialCode: '00000013039',
        materialText: '00000013039-NUT ISO4035-M05-05-',
        quantity: 4,
        length: 120,
        width: 60,
        thickness: 12,
        rate: 120,
      },
      operations: [
        { operationName: 'Drilling', workstation: 'WS-0021 - M1TR Drilling 1', cycleTime: 10, setupTime: 5, hourlyRate: 400 },
        { operationName: 'Tapping', workstation: 'WS-0023 - Tapping', cycleTime: 12, setupTime: 8, hourlyRate: 450 },
      ],
    });

    await pages.partDetailsPage.createAssemblyBom(asmNumber, {
      components: [part1Number, part2Number],
      material: {
        materialCode: '00000109422',
        materialText: '00000109422-SCREW ISO4017-M08*035-A2-70',
        quantity: 4,
        length: 150,
        width: 80,
        thickness: 15,
        rate: 100,
      },
      operations: [
        { operationName: 'Assembly Fitment', workstation: 'WS-0025 - Assembly Fitment', cycleTime: 30, setupTime: 10, hourlyRate: 500 },
        { operationName: 'QC Inspection', workstation: 'WS-0024 - QC Inspection', cycleTime: 10, setupTime: 5, hourlyRate: 350 },
      ],
    });

    await expect(page).toHaveURL(/\/design\/bom-creation/);

    // 9. Send the completed Assembly BOM for approval (to Sales Quotations) and logout
    await pages.partDetailsPage.sendProjectForApproval(asmNumber);
    await pages.partDetailsPage.logout();

    // 10. Login to Sales module, open Sales Quotations, expand (+), create & approve Quotation
    await pages.loginPage.loginWithDemoRole(ROLES.SALES);
    await expect(page).toHaveURL(/\/sales\/dashboard/, { timeout: 15000 });

    await pages.salesQuotationsPage.open();
    await expect(page).toHaveURL(/\/sales\/client-quotations/);
    await pages.salesQuotationsPage.createAndApproveQuotation(asmNumber);

    // 11. Open Customer PO, create New Purchase Order with client, PO#, assembly search & PDF
    const poNumber = `PO-E2E-${Date.now().toString().slice(-4)}`;
    await pages.customerPOPage.open();
    await expect(page).toHaveURL(/\/sales\/customer-po/);
    await pages.customerPOPage.createCustomerPO({
      clientName: CLIENT_TEST_DATA.clientName,
      poNumber,
      drawingNo: asmNumber,
      pdfPath: DUMMY_PDF_PATH,
    });
    await expect(page.locator('table')).toContainText(poNumber, { timeout: 30000 });

    // 12. Open Sales Order, select the latest PO, verify & save Sales Order
    await pages.salesOrderPage.open();
    await expect(page).toHaveURL(/\/sales\/sales-order/);
    await pages.salesOrderPage.createSalesOrderFromPO(poNumber);
    await expect(pages.salesOrderPage.ordersTable).toContainText(asmNumber, { timeout: 15000 });
  });
});
