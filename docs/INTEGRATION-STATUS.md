# Original frontend integration

This branch starts at Beverage Manufacturing commit `5dbf147`. The 17 operational routes use the original `DashboardPage`, `CatalogPages`, `SalesPages`, and `AdminPages` components. The separate `demo/beverage-original` branches remain the sample-data reference.

Business Suite owns workspace selection, local database configuration and recovery, device activation, subscription verification, and the Electron security boundary. The Beverage setup pages call the existing Suite bridge for organization, owner, branch, role, staff, device, and subscription operations. Owner and Staff Login establish an in-memory authenticated session. Sign Out closes that session. The branch selector lists only branches returned by the authorized, entitled session.

The authenticated app never instantiates `MockIndustryService`. Its service adapter calls the existing Suite catalog methods for products, raw materials, inventory movements, and stock adjustments. Other data reads currently return empty collections or unavailable summaries. Their writes throw an unavailable error and never create sample business records or synchronize demo records. Dashboard sample alerts and totals are hidden in the authenticated view.

## Next backend wiring pass

Connect production batches, quality checks, invoices, payments, deliveries, customers, suppliers, expenses, purchases, staff directory, financial summaries, dashboard metrics, and reports to authorized branch-scoped service methods. Replace their preview copy and disable each unsupported submit control while retaining the original forms and dialogs. The original Staff Management modal currently shows the original demo fields; staff account creation remains in the verified owner setup flow until the original modal is connected to the real account API.

The offline demo is available separately with its preloaded sample records. Its Electron profile has no Suite preload or business database connection.

## Local test

From `~/Desktop/YenkasaBusinessSuiteOriginalFrontend`:

```sh
npm run dev:desktop
```

This branch's launcher builds `~/Desktop/BeverageManufacturingOriginalIntegration` and opens it inside Electron. Use the top-bar **Sign Out** button to return to Owner Login or Staff Login. The login tabs also switch account type. For the isolated sample reference:

```sh
cd ~/Desktop/YenkasaBusinessSuiteBeverageDemo
npm run demo:beverage
```
