# SPTech Playwright Enterprise Hybrid Framework Architecture

## Overview
This framework upgrades the existing SPTech Aluminium ERP Playwright + JavaScript Page Object Model (POM) project into a layered **Enterprise Hybrid Automation Framework** while preserving all existing module Page Objects, `PageFactory` mappings, and test specifications.

## Architecture Layers
1. **Configuration (`config/`)**
   - `environment.js`: Environment URL resolution (`production`, `staging`, `local`, `BASE_URL` env override).
   - `testConfig.js`: Centralized timeouts, retry policy, worker count, and artifact paths.
2. **Constants (`constants/`)**
   - `URLs.js`: Application route constants by module.
   - `TestConstants.js`: Role names, module labels, BOM statuses, and item groups.
   - `Selectors.js`: Shared UI selectors (`.swal2-*`, sidebar, table).
3. **Reusable UI Components (`components/`)**
   - `SidebarComponent`, `HeaderComponent`, `TableComponent`, `ModalComponent`, `DropdownComponent`, `PaginationComponent`.
4. **Page Objects (`pages/` & `pages/PageFactory.js`)**
   - `BasePage` → Module Page Objects (`admin/`, `sales/`, `design/`, `inventory/`, `production/`, `purchase/`, `quality/`, `accounts/`, `shipment/`) → `PageFactory`.
5. **Fixtures (`fixtures/`)**
   - `baseFixture.js`: Injects `pages` (`PageFactory`), `components`, and automatic failure screenshots.
   - `loginFixture.js`: Injects `authenticatedDesignPage`, `authenticatedSalesPage`, `authenticatedAdminPage`, and `apiHelper`.
   - `testFixture.js`: Extends `loginFixture` with JSON `testData` loaders.
6. **Utilities & Helpers (`utils/`, `helpers/`)**
   - `WaitUtils`, `TableUtils`, `DropdownUtils`, `UploadUtils`, `DatePickerUtils`, `TestDataUtils`.
   - `AuthHelper`, `APIHelper`, `FileHelper`.
7. **Test Data (`test-data/`)**
   - JSON datasets (`loginData.json`, `salesData.json`, `drawingData.json`, `itemMasterData.json`, `bomData.json`) alongside `utils/testData.js`.
8. **Test Suites (`tests/` & `api-tests/`)**
   - Module suites (`admin/`, `sales/`, `design/`, etc.) plus hybrid suites (`auth/`, `smoke/`, `functional/`, `regression/`, `negative/`, `integration/`, `e2e/`, `api-tests/`).
