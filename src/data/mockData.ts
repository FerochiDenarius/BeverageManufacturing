import type {
  Branch, Customer, DeliveryOrder, Expense, Invoice, InventoryMovement, Payment, Product,
  MaterialConsumption, PackagingUnit, ProductionBatch, ProductionLine, Purchase, QualityCheck, RawMaterial, Settings,
  StaffMember, Supplier,
} from '../domain/models';

export const branches: Branch[] = [
  { id: 'BR-001', name: 'Oyarifa Plant', location: 'Oyarifa, Accra', code: 'OY-001', status: 'Active' },
  { id: 'BR-002', name: 'Dodowa Depot', location: 'Dodowa, Greater Accra', code: 'DD-002', status: 'Active' },
];

export const productionLines: ProductionLine[] = [
  { id: 'PL-001', name: 'Water Line', productType: 'Sachet / Bottled Water', status: 'Active' },
  { id: 'PL-002', name: 'Soft Drink Line', productType: 'Cola, Orange, Lemon', status: 'Active' },
  { id: 'PL-003', name: 'Juice Line', productType: 'Mango, Pineapple, Mixed', status: 'Active' },
];

export const packagingUnits: PackagingUnit[] = [
  { id: 'PK-001', type: 'Sachet', unit: '500 ml', description: 'Purified water sachet' },
  { id: 'PK-002', type: 'Bottle', unit: '500 ml', description: 'Bottled water / drinks' },
  { id: 'PK-003', type: 'Bottle', unit: '1.5 L', description: 'Large bottled water' },
  { id: 'PK-004', type: 'Crate', unit: '24 Bottles', description: 'Standard crate (24 × 500 ml)' },
];

export const products: Product[] = [
  { id: 'PR-001', sku: 'DW-001', name: 'Bottled Water', category: 'Water', size: '1 L', unit: 'Bottle', price: 2.5, stock: 12400, status: 'In Stock' },
  { id: 'PR-002', sku: 'DW-002', name: 'Sachet Water', category: 'Water', size: '500 ml', unit: 'Bag', price: 4, stock: 36800, status: 'In Stock' },
  { id: 'PR-003', sku: 'DR-001', name: 'Orange Drink', category: 'Drink', size: '500 ml', unit: 'Bottle', price: 3.5, stock: 2100, status: 'Low Stock' },
  { id: 'PR-004', sku: 'DR-002', name: 'Mango Drink', category: 'Drink', size: '500 ml', unit: 'Bottle', price: 3.5, stock: 7600, status: 'In Stock' },
  { id: 'PR-005', sku: 'DR-003', name: 'Pineapple Drink', category: 'Drink', size: '500 ml', unit: 'Bottle', price: 3.5, stock: 0, status: 'Out of Stock' },
  { id: 'PR-006', sku: 'DW-003', name: 'Bottled Water', category: 'Water', size: '500 ml', unit: 'Bottle', price: 1.5, stock: 9600, status: 'In Stock' },
];

export const rawMaterials: RawMaterial[] = [
  { id: 'RM-001', code: 'RM-001', name: 'Sugar', category: 'Ingredient', unit: 'kg', stock: 3500, reorderLevel: 1000, supplier: 'Golden Cane Ltd', status: 'In Stock' },
  { id: 'RM-002', code: 'RM-002', name: 'Bottle Caps', category: 'Packaging', unit: 'pcs', stock: 7800, reorderLevel: 5000, supplier: 'PackRight Ghana', status: 'In Stock' },
  { id: 'RM-003', code: 'RM-003', name: 'PET Preforms (500ml)', category: 'Packaging', unit: 'pcs', stock: 850, reorderLevel: 1200, supplier: 'PackRight Ghana', status: 'Low Stock' },
  { id: 'RM-004', code: 'RM-004', name: 'Water Treatment Filters', category: 'Process', unit: 'pcs', stock: 12, reorderLevel: 8, supplier: 'AquaPure Systems', status: 'In Stock' },
  { id: 'RM-005', code: 'RM-005', name: 'Orange Concentrate', category: 'Ingredient', unit: 'L', stock: 280, reorderLevel: 300, supplier: 'FreshSource Foods', status: 'Low Stock' },
  { id: 'RM-006', code: 'RM-006', name: 'Bottle Labels', category: 'Packaging', unit: 'rolls', stock: 95, reorderLevel: 40, supplier: 'LabelWorks', status: 'In Stock' },
];

export const materialConsumptions: MaterialConsumption[] = [
  { id: 'MC-0012', date: '2026-12-10', batchNumber: 'BCH-00042', product: 'Orange Drink · 500 ml', material: 'Orange Concentrate', quantity: 45, unit: 'L' },
  { id: 'MC-0011', date: '2026-12-10', batchNumber: 'BCH-00042', product: 'Orange Drink · 500 ml', material: 'Bottle Caps', quantity: 1800, unit: 'pcs' },
  { id: 'MC-0010', date: '2026-12-10', batchNumber: 'BCH-00041', product: 'Bottled Water · 1 L', material: 'Bottle Caps', quantity: 5000, unit: 'pcs' },
];

export const productionBatches: ProductionBatch[] = [
  { id: 'PB-00041', batchNumber: 'BCH-00041', product: 'Bottled Water · 1 L', plannedQuantity: 5000, producedQuantity: 5000, startDate: '2026-12-10', shift: 'Morning', status: 'Completed' },
  { id: 'PB-00042', batchNumber: 'BCH-00042', product: 'Orange Drink · 500 ml', plannedQuantity: 2500, producedQuantity: 1800, startDate: '2026-12-10', shift: 'Afternoon', status: 'In Production' },
  { id: 'PB-00043', batchNumber: 'BCH-00043', product: 'Sachet Water · 500 ml', plannedQuantity: 10000, producedQuantity: 0, startDate: '2026-12-11', shift: 'Morning', status: 'On Hold' },
];

export const qualityChecks: QualityCheck[] = [
  { id: 'QC-0048', batchNumber: 'BCH-00041', product: 'Bottled Water · 1 L', testType: 'pH and clarity', testedBy: 'Ama Mensah', testDate: '2026-12-10', status: 'Passed' },
  { id: 'QC-0047', batchNumber: 'BCH-00040', product: 'Orange Drink · 500 ml', testType: 'Brix and taste', testedBy: 'Kwame Boateng', testDate: '2026-12-10', status: 'Passed' },
  { id: 'QC-0046', batchNumber: 'BCH-00039', product: 'Sachet Water · 500 ml', testType: 'Seal inspection', testedBy: 'Ama Mensah', testDate: '2026-12-09', status: 'Pending' },
  { id: 'QC-0045', batchNumber: 'BCH-00038', product: 'Mango Drink · 500 ml', testType: 'Microbial test', testedBy: 'Efua Owusu', testDate: '2026-12-09', status: 'Passed' },
];

export const customers: Customer[] = [
  { id: 'CU-001', name: 'Oyarifa Mart', phone: '+233 24 111 2233', email: 'accounts@oyarifamart.com', location: 'Oyarifa, Accra', balance: 0, status: 'Active' },
  { id: 'CU-002', name: 'Fresh Choice Stores', phone: '+233 55 555 1020', email: 'orders@freshchoice.gh', location: 'Adenta, Accra', balance: 640, status: 'Active' },
  { id: 'CU-003', name: 'North Ridge Hotel', phone: '+233 20 445 7800', email: 'finance@northridge.gh', location: 'Accra', balance: 1250, status: 'Active' },
];

export const suppliers: Supplier[] = [
  { id: 'SU-001', name: 'PackRight Ghana', contact: '+233 30 222 4100', email: 'sales@packright.gh', materials: 'Bottles, caps and packaging', balance: 0, status: 'Active' },
  { id: 'SU-002', name: 'Golden Cane Ltd', contact: '+233 24 665 2030', email: 'orders@goldencane.gh', materials: 'Sugar and ingredients', balance: 2850, status: 'Active' },
  { id: 'SU-003', name: 'AquaPure Systems', contact: '+233 50 300 0144', email: 'support@aquapure.gh', materials: 'Water treatment supplies', balance: 0, status: 'Active' },
];

export const invoices: Invoice[] = [
  { id: 'INV-0048', invoiceNumber: 'INV-0048', customer: 'Oyarifa Mart', date: '2026-12-10', dueDate: '2026-12-10', items: [{ productId: 'PR-001', productName: 'Bottled Water · 1 L', quantity: 20, unitPrice: 2.5 }], total: 50, paid: 50, status: 'Paid' },
  { id: 'INV-0047', invoiceNumber: 'INV-0047', customer: 'Fresh Choice Stores', date: '2026-12-10', dueDate: '2026-12-17', items: [{ productId: 'PR-003', productName: 'Orange Drink · 500 ml', quantity: 80, unitPrice: 3.5 }], total: 280, paid: 100, status: 'Part Paid' },
  { id: 'INV-0046', invoiceNumber: 'INV-0046', customer: 'North Ridge Hotel', date: '2026-12-09', dueDate: '2026-12-16', items: [{ productId: 'PR-002', productName: 'Sachet Water · 500 ml', quantity: 100, unitPrice: 4 }], total: 400, paid: 0, status: 'Unpaid' },
];

export const payments: Payment[] = [
  { id: 'PAY-0044', receiptNumber: 'RCP-0044', invoiceNumber: 'INV-0048', customer: 'Oyarifa Mart', date: '2026-12-10', method: 'Cash', amount: 50 },
  { id: 'PAY-0043', receiptNumber: 'RCP-0043', invoiceNumber: 'INV-0047', customer: 'Fresh Choice Stores', date: '2026-12-10', method: 'Mobile Money', amount: 100 },
  { id: 'PAY-0042', receiptNumber: 'RCP-0042', invoiceNumber: 'INV-0045', customer: 'North Ridge Hotel', date: '2026-12-09', method: 'Bank Transfer', amount: 250 },
];

export const deliveryOrders: DeliveryOrder[] = [
  { id: 'DO-0036', orderNumber: 'DO-0036', customer: 'Fresh Choice Stores', destination: 'Adenta, Accra', orderDate: '2026-12-10', dueDate: '2026-12-10', itemCount: 3, status: 'Preparing' },
  { id: 'DO-0035', orderNumber: 'DO-0035', customer: 'Oyarifa Mart', destination: 'Oyarifa, Accra', orderDate: '2026-12-10', dueDate: '2026-12-10', itemCount: 2, status: 'Dispatched' },
  { id: 'DO-0034', orderNumber: 'DO-0034', customer: 'North Ridge Hotel', destination: 'Accra Central', orderDate: '2026-12-09', dueDate: '2026-12-10', itemCount: 2, status: 'Delivered' },
  { id: 'DO-0033', orderNumber: 'DO-0033', customer: 'Fresh Choice Stores', destination: 'Adenta, Accra', orderDate: '2026-12-09', dueDate: '2026-12-09', itemCount: 4, status: 'Pending' },
];

export const expenses: Expense[] = [
  { id: 'EX-0018', reference: 'EXP-0018', description: 'Plant electricity', category: 'Utilities', date: '2026-12-10', amount: 820, paidBy: 'Cash', status: 'Paid' },
  { id: 'EX-0017', reference: 'EXP-0017', description: 'Delivery fuel', category: 'Transport', date: '2026-12-09', amount: 450, paidBy: 'Mobile Money', status: 'Paid' },
  { id: 'EX-0016', reference: 'EXP-0016', description: 'Filter replacement', category: 'Maintenance', date: '2026-12-08', amount: 1200, paidBy: 'Bank Transfer', status: 'Pending' },
];

export const purchases: Purchase[] = [
  { id: 'PO-0021', reference: 'PO-0021', supplier: 'PackRight Ghana', material: 'Bottle Caps', date: '2026-12-10', quantity: 10000, total: 900, status: 'Received' },
  { id: 'PO-0020', reference: 'PO-0020', supplier: 'Golden Cane Ltd', material: 'Sugar', date: '2026-12-09', quantity: 500, total: 2800, status: 'Pending' },
];

export const staff: StaffMember[] = [
  { id: 'ST-001', name: 'Bright Kofi Ofosu Menya', staffNumber: 'EMP-001', role: 'Owner', branch: 'All Branches', phone: '+233 55 169 9010', status: 'Active' },
  { id: 'ST-002', name: 'Ama Mensah', staffNumber: 'EMP-002', role: 'Quality Control Officer', branch: 'Oyarifa Plant', phone: '+233 24 222 3111', status: 'Active' },
  { id: 'ST-003', name: 'Kwame Boateng', staffNumber: 'EMP-003', role: 'Production Manager', branch: 'Oyarifa Plant', phone: '+233 20 311 2099', status: 'Active' },
];

export const inventoryMovements: InventoryMovement[] = [
  { id: 'MV-0098', date: '2026-12-10', item: 'Bottled Water · 1 L', type: 'Production', quantity: 5000, reference: 'BCH-00041', branch: 'Oyarifa Plant' },
  { id: 'MV-0097', date: '2026-12-10', item: 'Bottled Water · 1 L', type: 'Sale', quantity: -20, reference: 'INV-0048', branch: 'Oyarifa Plant' },
  { id: 'MV-0096', date: '2026-12-09', item: 'Orange Drink · 500 ml', type: 'Adjustment', quantity: -12, reference: 'ADJ-0012', branch: 'Oyarifa Plant' },
  { id: 'MV-0095', date: '2026-12-09', item: 'Bottle Caps', type: 'Purchase', quantity: 10000, reference: 'PO-0021', branch: 'Oyarifa Plant' },
];

export const settings: Settings = {
  businessName: 'Denarius Drinks & Water', currency: 'GHS', timezone: 'Africa/Accra', theme: 'light', brandColor: '#1458c8', lowStockAlerts: true, qualityAlerts: true,
};
