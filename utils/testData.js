const path = require('path');

const ROLES = {
  ADMIN: 'Admin Full Access',
  SALES: 'Sales Sales Module',
  DESIGN: 'Design Orders & Files',
  PURCHASE: 'Purchase PO & Vendors',
  PRODUCTION: 'Production Inventory & GRN',
  QUALITY: 'Quality QC & Inspection',
  SHIPMENT: 'Shipment Dispatch',
  ACCOUNTS: 'Accounts Billing',
  INVENTORY: 'Inventory Stock',
};

const ADMIN_MODULES = {
  DASHBOARD: 'Dashboard',
  PROJECT_ANALYSIS: 'Project Analysis',
  MATERIAL_CONSUMPTION: 'Material Consumption',
  MACHINE_ANALYSIS: 'Machine Analysis',
  OEE_ANALYSIS: 'OEE Analysis',
  APPROVALS: 'Approvals',
  ACTIVE_CLIENTS: 'Active Clients',
  SUPPLIERS: 'Suppliers',
  COMPANY_MASTER: 'Company Master',
  ADMIN_MASTER: 'Admin Master',
};

const DUMMY_PDF_PATH = path.resolve(__dirname, 'dummy-drawing.pdf');

const CLIENT_TEST_DATA = {
  clientName: 'SIDEL INDIA PVT. LTD.',
  customerType: 'Regular',
  city: 'Pune',
  state: 'Maharashtra',
};

const SALES_DRAWINGS_DATA = {
  part1: {
    number: 'DRW-PART-001',
    description: 'Dummy Part Profile 1',
    hsn: '7604',
    deliveryDate: '2026-12-31',
    rev: 'A',
    qty: 2,
    filePath: DUMMY_PDF_PATH,
    type: 'Part',
    notes: 'Dummy drawing 1 note',
  },
  part2: {
    number: 'DRW-PART-002',
    description: 'Dummy Part Profile 2',
    hsn: '7604',
    deliveryDate: '2026-12-31',
    rev: 'A',
    qty: 3,
    filePath: DUMMY_PDF_PATH,
    type: 'Part',
    notes: 'Dummy drawing 2 note',
  },
  assembly: {
    number: 'DRW-ASM-001',
    description: 'Dummy Assembly Frame',
    hsn: '7610',
    deliveryDate: '2026-12-31',
    rev: 'A',
    qty: 1,
    filePath: DUMMY_PDF_PATH,
    type: 'Assembly',
    notes: 'Dummy assembly note',
  },
};

/**
 * Generate unique drawing payloads for E2E runs so Items Master never rejects duplicates.
 */
function createE2EDrawingsData() {
  const uniqueSuffix = Date.now().toString().slice(-4);
  return {
    part1: {
      number: `DRW-P1-E2E-${uniqueSuffix}`,
      description: 'E2E Part Profile 1',
      hsn: '7604',
      deliveryDate: '2026-12-31',
      rev: 'A',
      qty: 2,
      filePath: DUMMY_PDF_PATH,
      type: 'Part',
      notes: 'E2E drawing 1',
    },
    part2: {
      number: `DRW-P2-E2E-${uniqueSuffix}`,
      description: 'E2E Part Profile 2',
      hsn: '7604',
      deliveryDate: '2026-12-31',
      rev: 'A',
      qty: 3,
      filePath: DUMMY_PDF_PATH,
      type: 'Part',
      notes: 'E2E drawing 2',
    },
    assembly: {
      number: `DRW-ASM-E2E-${uniqueSuffix}`,
      description: 'E2E Assembly Frame',
      hsn: '7610',
      deliveryDate: '2026-12-31',
      rev: 'A',
      qty: 1,
      filePath: DUMMY_PDF_PATH,
      type: 'Assembly',
      notes: 'E2E assembly',
    },
  };
}

/**
 * Previously created Part BOM records in SPTech ERP used for Assembly BOM mapping tests.
 */
const EXISTING_PART_BOMS = {
  part1: {
    drawingNo: 'DRW-P1-E2E-5198',
    itemCode: 'PART-E2EPARTPROFILE1-0025',
    description: 'E2E Part Profile 1',
  },
  part2: {
    drawingNo: 'DRW-P2-E2E-5198',
    itemCode: 'PART-E2EPARTPROFILE2-0025',
    description: 'E2E Part Profile 2',
  },
};

/**
 * Generate separate test data for a new Assembly BOM scenario without touching existing Part BOM records.
 */
function createAssemblyBomTestData() {
  const uniqueSuffix = Date.now().toString().slice(-4);
  return {
    assemblyDrawing: {
      number: `DRW-ABOM-${uniqueSuffix}`,
      description: `Assembly BOM Validation Frame ${uniqueSuffix}`,
      hsn: '7610',
      deliveryDate: '2026-12-31',
      rev: 'A',
      qty: 1,
      filePath: DUMMY_PDF_PATH,
      type: 'Assembly',
      notes: 'Assembly BOM automation validation',
    },
    components: [
      {
        drawingNo: EXISTING_PART_BOMS.part1.drawingNo,
        itemCode: EXISTING_PART_BOMS.part1.itemCode,
        qty: 2,
        unitRate: 600,
        processLoss: 2,
        notes: 'Primary profile component',
      },
      {
        drawingNo: EXISTING_PART_BOMS.part2.drawingNo,
        itemCode: EXISTING_PART_BOMS.part2.itemCode,
        qty: 3,
        unitRate: 367,
        processLoss: 1,
        notes: 'Secondary profile component',
      },
    ],
    operations: [
      {
        operationName: 'Assembly Fitment',
        workstation: 'WS-0025 - Assembly Fitment',
        cycleTime: 30,
        setupTime: 10,
        hourlyRate: 500,
      },
      {
        operationName: 'QC Inspection',
        workstation: 'WS-0024 - QC Inspection',
        cycleTime: 15,
        setupTime: 5,
        hourlyRate: 350,
      },
    ],
  };
}

module.exports = {
  ROLES,
  ADMIN_MODULES,
  DUMMY_PDF_PATH,
  CLIENT_TEST_DATA,
  SALES_DRAWINGS_DATA,
  createE2EDrawingsData,
  EXISTING_PART_BOMS,
  createAssemblyBomTestData,
};
