
const { LoginPage } = require('./LoginPage');
const { AdminDashboardPage } = require('./admin/AdminDashboardPage');
const { ProjectAnalysisPage } = require('./admin/ProjectAnalysisPage');
const { MaterialConsumptionPage } = require('./admin/MaterialConsumptionPage');
const { MachineAnalysisPage } = require('./admin/MachineAnalysisPage');
const { OeeAnalysisPage } = require('./admin/OeeAnalysisPage');
const { ApprovalsPage } = require('./admin/ApprovalsPage');
const { ActiveClientsPage } = require('./admin/ActiveClientsPage');
const { SuppliersPage } = require('./admin/SuppliersPage');
const { CompanyMasterPage } = require('./admin/CompanyMasterPage');
const { AdminMasterPage } = require('./admin/AdminMasterPage');
const { SalesPage } = require('./sales/SalesPage');
const { CustomerDrawingsPage } = require('./sales/CustomerDrawingsPage');
const { SalesQuotationsPage } = require('./sales/SalesQuotationsPage');
const { CustomerPOPage } = require('./sales/CustomerPOPage');
const { SalesOrderPage } = require('./sales/SalesOrderPage');
const { DesignPage } = require('./design/DesignPage');
const { DrawingMasterPage } = require('./design/DrawingMasterPage');
const { ItemsMasterPage } = require('./design/ItemsMasterPage');
const { PartDetailsPage } = require('./design/PartDetailsPage');
const { AssemblyBOMPage } = require('./design/AssemblyBOMPage');
const { PurchasePage } = require('./purchase/PurchasePage');
const { ProductionPage } = require('./production/ProductionPage');
const { QualityPage } = require('./quality/QualityPage');
const { ShipmentPage } = require('./shipment/ShipmentPage');
const { AccountsPage } = require('./accounts/AccountsPage');
const { InventoryPage } = require('./inventory/InventoryPage');

/**
 * PageFactory centralizes access to all module & sub-page Page Objects.
 */
class PageFactory {
  /**
   * @param {import('@playwright/test').Page} page
   */
  constructor(page) {
    this.page = page;
    this.loginPage = new LoginPage(page);

    // Admin modules
    this.adminDashboardPage = new AdminDashboardPage(page);
    this.projectAnalysisPage = new ProjectAnalysisPage(page);
    this.materialConsumptionPage = new MaterialConsumptionPage(page);
    this.machineAnalysisPage = new MachineAnalysisPage(page);
    this.oeeAnalysisPage = new OeeAnalysisPage(page);
    this.approvalsPage = new ApprovalsPage(page);
    this.activeClientsPage = new ActiveClientsPage(page);
    this.suppliersPage = new SuppliersPage(page);
    this.companyMasterPage = new CompanyMasterPage(page);
    this.adminMasterPage = new AdminMasterPage(page);

    // Sales module pages
    this.salesPage = new SalesPage(page);
    this.customerDrawingsPage = new CustomerDrawingsPage(page);
    this.salesQuotationsPage = new SalesQuotationsPage(page);
    this.customerPOPage = new CustomerPOPage(page);
    this.salesOrderPage = new SalesOrderPage(page);

    // Design module pages
    this.designPage = new DesignPage(page);
    this.drawingMasterPage = new DrawingMasterPage(page);
    this.itemsMasterPage = new ItemsMasterPage(page);
    this.partDetailsPage = new PartDetailsPage(page);
    this.assemblyBOMPage = new AssemblyBOMPage(page);

    // Other department role modules
    this.purchasePage = new PurchasePage(page);
    this.productionPage = new ProductionPage(page);
    this.qualityPage = new QualityPage(page);
    this.shipmentPage = new ShipmentPage(page);
    this.accountsPage = new AccountsPage(page);
    this.inventoryPage = new InventoryPage(page);
  }
}

module.exports = { PageFactory };
