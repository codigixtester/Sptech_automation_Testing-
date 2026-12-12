# SPTech Aluminium ERP – Complete Playwright Automation Report

**Project:** `C:\Sptech_Playwright_Automation`  
**Target URL:** `https://sptech.codigixinfotech.com`  
**Framework:** Playwright + JavaScript + Page Object Model (`BasePage` → Module POMs → `PageFactory`)

---

## 1. End-to-End Business Flow (Completed & Verified)

| Flow | Spec File | Verified Result |
|---|---|---|
| Sales Requirement → Customer Drawings → Send to Design → Drawing Master Approval → Part 1 & Part 2 BOM → Assembly BOM → Send to Sales → Sales Quotation (Create & Approve) → Customer PO (Create with PDF) → Sales Order (Create & Verify) | `tests/e2e/sales-to-design.spec.js` | **1 passed (3.8m)** |

**Page Objects Used:**
- `pages/BasePage.js`
- `pages/LoginPage.js`
- `pages/PageFactory.js`
- `pages/sales/CustomerDrawingsPage.js`
- `pages/design/DrawingMasterPage.js`
- `pages/design/PartDetailsPage.js`
- `pages/sales/SalesQuotationsPage.js`
- `pages/sales/CustomerPOPage.js`
- `pages/sales/SalesOrderPage.js`

---

## 2. Sales & Design Test Suites (Completed & Verified)

| Suite | Spec File | Covered Scenarios | Verified Result |
|---|---|---|---|
| **Sales Module** (single browser login) | `tests/sales/sales.spec.js` | Manual Entry (1 Assembly + 2 Parts), Customer Selection & Mandatory Validation & Persistence, Sales Login / Dashboard / Menus / Navigation / Refresh / Logout | **3 passed (3.0m)** |
| **Sales Smoke Suite** (single browser login) | `tests/sales/sales-smoke.spec.js` | Login, Sales Navigation, Mandatory Validation, Creation, Edit/Update, Status Persistence | **6 passed (1.5m)** |
| **Customer Requirements POM** | `tests/sales/customer-requirements.spec.js` | Full lifecycle using `pages/sales/CustomerRequirementsPage.js` | **1 passed (1.9m)** |
| **Customer Drawing Validation** (single browser login) | `tests/sales/customer-drawing-validation.spec.js` | Mandatory fields + `dummy-drawing.pdf` upload & filename check, `Send to Design` handoff, `View Details` modal, Drawing Number mandatory toggle & Revision input | **3 passed (1.3m)** |
| **Customer Requirement Deletion** | `tests/sales/customer-requirement-delete.spec.js` | Safe deletion of `Created` `Gabriel India Ltd - Chakan` rows via `pages/sales/CustomerRequirementDeletePage.js` + reload persistence | **1 passed (13.6s)** |
| **Design Drawing Master** (single browser launch) | `tests/design/design-drawing-master.spec.js` | Mandatory Fields, Negative/Spaces/Placeholders/Dropdowns, Cancel/Discard, Edit/Update Name & Revision + Persistence, Create + Send to Design + Drawing Master Persistence, Listing/Search/Pagination/Empty-State | **6 passed (3.1m)** |
| **Design Drawing Review & Approval** (single browser login) | `tests/design/design-drawing-validation.spec.js` | `Pending` visibility & `Preview Drawing`, `Approve Drawing`, `Reject Drawing` modal confirmation | **3 passed (1.5m)** |

**Supporting Reference:**
- `run-commands.txt` — Complete Playwright CLI run commands for all spec files in the project.

---

## 3. Observed Application Behaviors & UI Constraints
- **Drawing Master (`/design/drawing-master`)**: Has no standalone `+ Add Drawing` or inline `Edit` button; drawings enter Drawing Master via **Sales → Customer Drawings → Send to Design**, and edits are performed via **Edit Client & Drawings** (`Update Client Requirement`).
- **Customer Requirement Deletion**: Backend blocks deletion of `Bom Submitted`, `Quotation Sent`, and `Design In Review` records (`"bom allready sent now cant update requirement"`); only `Created` records can be deleted.
- **Revision Field**: Optional in the UI (`Add Requirements` stays enabled if Revision is cleared, while Drawing Number is mandatory).
- **Unavailable UI Features**: Individual Design Engineer assignment dropdown, `Request Revision` button, and Drawing Version History panel do not exist in the current application UI.
- **Live Server Latency**: `https://sptech.codigixinfotech.com/` occasionally hits 45s `page.goto` load timeouts or slow table skeleton loads; waiting for `table tbody tr button` stabilizes row assertions.

---

## 4. Pending / Future Automation Scope
1. **Sales Sub-modules**: Deep CRUD/validation specs for **Customer Master**, **Sales Invoice**, **Part Tracking**, and **Sales Report** (plus standalone negative/validation specs for **Sales Quotations**, **Customer PO**, and **Sales Order**).
2. **Design Sub-modules**: Standalone validation specs for **Items Master** and negative/edge-case tests for **Part Details / BOM**.
3. **Other Department Modules**: Full functional & E2E automation for **Purchase**, **Production**, **Quality**, **Shipment**, **Accounts**, and **Inventory** (currently only initial specs exist).
4. **Full Suite Regression**: Execute the complete multi-module suite (`npx playwright test --project=chromium --reporter=list,html`) in one run and review `playwright-report/index.html`.
