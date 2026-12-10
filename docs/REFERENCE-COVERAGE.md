# Reference image coverage

Inventory source: `../drinks&Ui/` (15 image files, 14 distinct screens).

| Reference image | Interface represented | Frontend implementation |
| --- | --- | --- |
| `photo_2026-12-06_13-13-48 (2).jpg` | Create Production Batch | Production → Create Batch, including controlled planned material usage |
| `photo_2026-12-06_13-13-48 (3).jpg` | Cashier Receive Payment | Cashier → record payment against invoice |
| `photo_2026-12-06_13-13-48 (4).jpg` | Sales Create Invoice | Sales → create invoice |
| `photo_2026-12-06_13-13-48.jpg` | Distribution Delivery Orders | Distribution → create and update delivery order status |
| `photo_2026-12-06_13-13-49 (2).jpg` | Quality Control | Quality → review and add a sample check |
| `photo_2026-12-06_13-13-49 (3).jpg` | Production batches | Production → batch list and status filters |
| `photo_2026-12-06_13-13-49.jpg` | Inventory | Inventory → overview, movement history, stock adjustment |
| `photo_2026-12-06_13-13-50 (2).jpg` | Products | Products → list, filters, add product |
| `photo_2026-12-06_13-13-50 (3).jpg` | Dashboard | Dashboard → operational summary |
| `photo_2026-12-06_13-13-50 (4).jpg` | Finish Setup | Setup → Finish Setup preview |
| `photo_2026-12-06_13-13-50.jpg` | Raw Materials | Raw Materials → materials, suppliers, consumption, reorder views |
| `photo_2026-12-06_13-13-51 (2).jpg` | Device Activation | Setup → Device Activation preview (activation remains disabled) |
| `photo_2026-12-06_13-13-51 (3).jpg` | Owner Account Setup | Setup → owner details preview; password is not stored |
| `photo_2026-12-06_13-13-51 (4).jpg` | Factory & Branch Setup | Setup → factory and branch locations |
| `photo_2026-12-06_13-13-51.jpg` | Device Activation variant | Covered by the same Device Activation interface above |

The accepted Business Profile & Branding page is preserved at `#/setup/profile`. There is no separate profile image in this 15-file reference set.

## Additional requested workspace interfaces

These were included because the assignment explicitly lists them, even where no dedicated image exists: Purchasing, Customers, Suppliers, Expenses, Financial Management, Staff Management, Reports and Settings. Role selections are preview-only in setup. No authentication, permission enforcement, device activation, or permanent save behavior is implied.

## Navigation flow

The setup path is Business Profile → Factory & Branches → Owner Account → Roles & Permissions → Device Activation preview → Finish Setup → Dashboard. The workspace sidebar links to every operational module. Browser hash routes support direct links and refreshes.
