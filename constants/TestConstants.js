const { ROLES, ADMIN_MODULES } = require('../utils/testData');

/**
 * Shared test constants re-exporting existing ROLES/ADMIN_MODULES
 * and adding common ERP labels and statuses.
 */
module.exports = {
  ROLES,
  ADMIN_MODULES,
  DESIGN_MODULES: {
    DASHBOARD: 'Dashboard',
    DRAWING_MASTER: 'Drawing Master',
    ITEMS_MASTER: 'Items Master',
    PART_DETAILS: 'Part Details',
    ROUTING_OPERATIONS: 'Routing / Operations',
    PROCESS_SHEET: 'Process Sheet',
  },
  SALES_MODULES: {
    DASHBOARD: 'Dashboard',
    CUSTOMER_DRAWINGS: 'Customer Drawings',
    QUOTATIONS: 'Sales Quotations',
    CUSTOMER_PO: 'Customer PO',
    SALES_ORDER: 'Sales Order',
  },
  BOM_STATUS: {
    PENDING: 'Pending',
    IN_PROGRESS: 'In Progress',
    COMPLETED: 'Completed',
    FINALIZED: 'Finalized',
    APPROVED: 'APPROVED',
  },
  ITEM_GROUPS: {
    PART: 'Part',
    ASSEMBLY: 'Assembly',
  },
};
