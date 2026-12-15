/**
 * Application route patterns and relative paths for SPTech Aluminium ERP.
 */
module.exports = {
  ROOT: '/',
  ADMIN: {
    DASHBOARD: '/admin/dashboard',
    PROJECT_ANALYSIS: '/admin/project-analysis',
    MATERIAL_CONSUMPTION: '/admin/material-consumption',
    MACHINE_ANALYSIS: '/admin/machine-analysis',
    OEE_ANALYSIS: '/admin/oee-analysis',
    APPROVALS: '/admin/approvals',
    ACTIVE_CLIENTS: '/admin/active-clients',
    SUPPLIERS: '/admin/suppliers',
    COMPANY_MASTER: '/admin/company-master',
    ADMIN_MASTER: '/admin/admin-master',
  },
  SALES: {
    DASHBOARD: '/sales/dashboard',
    CUSTOMER_DRAWINGS: '/sales/customer-drawing',
  },
  DESIGN: {
    DASHBOARD: '/design/dashboard',
    DRAWING_MASTER: '/design/drawing-master',
    ITEMS_MASTER: '/design/item-master',
    BOM_CREATION: '/design/bom-creation',
    BOM_FORM: '/bom-form',
  },
};
