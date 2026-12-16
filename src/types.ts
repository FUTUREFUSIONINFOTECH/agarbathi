export type PortalRole = 'customer' | 'distributor' | 'super_admin';
export type ViewMode = 'web' | 'mobile';
export type Language = 'ta' | 'en';

export type OrderStage =
  | 'order_placed'
  | 'manufacturing_qc'
  | 'packed'
  | 'out_for_delivery'
  | 'home_delivered';

export type OrderChannel =
  | 'manufacturer_to_customer'
  | 'manufacturer_to_distributor'
  | 'distributor_to_customer'
  | 'distributor_to_subdistributor';

export interface Product {
  id: string;
  sku: string;
  nameEn: string;
  nameTa: string;
  scentEn: string;
  scentTa: string;
  packWeight: string;
  sticksCount: number;
  burnMinutes: number;
  image: string;
  manufacturingCost: number;
  wholesalePrice: number;
  retailPrice: number;
  minWholesaleQty: number;
  stockPacks: number;
  active: boolean;
}

export type VerificationStatus = 'pending' | 'approved' | 'rejected';

export interface UserAccount {
  id: string;
  name: string;
  businessName?: string;
  gstNumber?: string;
  phone: string;
  email: string;
  city: string;
  address: string;
  role: PortalRole;
  verificationStatus: VerificationStatus;
  verifiedAt?: string;
  verifiedBy?: string;
  rejectionReason?: string;
  createdAt: string;
}

export interface OrderItem {
  productId: string;
  sku: string;
  productNameEn: string;
  productNameTa: string;
  qty: number;
  unitPrice: number;
  unitCost: number;
  lineTotal: number;
}

export interface OrderTimelineEntry {
  stage: OrderStage;
  labelEn: string;
  labelTa: string;
  timestamp: string;
  completed: boolean;
}

export interface Order {
  id: string;
  orderNumber: number;
  channel: OrderChannel;
  buyerRole: 'customer' | 'distributor' | 'sub_distributor';
  buyerId: string;
  buyerName: string;
  buyerPhone: string;
  deliveryAddress: string;
  sellerName: string;
  pricingTier: 'retail' | 'wholesale';
  items: OrderItem[];
  totalAmount: number;
  totalCost: number;
  discountAmount?: number;
  couponCode?: string;
  trackingCode?: string;
  paymentMethod: 'UPI' | 'Bank Transfer' | 'Cash on Delivery' | 'Credit 15 Days';
  paymentStatus: 'Paid' | 'Pending';
  status: OrderStage;
  timeline: OrderTimelineEntry[];
  createdAt: string;
}

export type RawMaterialCategory =
  | 'Bamboo Sticks'
  | 'Charcoal & Wood Dust'
  | 'Jigat Binder'
  | 'Fragrance Oils'
  | 'Packaging';

export interface RawMaterialPurchase {
  id: string;
  invoiceNo: string;
  materialNameEn: string;
  materialNameTa: string;
  category: RawMaterialCategory;
  supplierName: string;
  quantity: number;
  unit: 'kg' | 'L' | 'boxes';
  unitCost: number;
  totalAmount: number;
  paidAmount: number;
  paymentStatus: 'Paid' | 'Partial' | 'Pending';
  purchaseDate: string;
}

export interface ProductionBatch {
  id: string;
  batchCode: string;
  productId: string;
  productNameEn: string;
  productNameTa: string;
  packsProduced: number;
  rawMaterialUsedKg: number;
  rawMaterialCostUsed: number;
  laborOverheadCost: number;
  totalBatchCost: number;
  date: string;
  supervisor: string;
}

export interface AppStoreState {
  products: Product[];
  users: UserAccount[];
  orders: Order[];
  rawMaterialPurchases: RawMaterialPurchase[];
  productionBatches: ProductionBatch[];
  nextOrderNumber: number;
}
