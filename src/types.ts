export type PortalRole = 'customer' | 'distributor' | 'sub_distributor' | 'super_admin';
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
  | 'distributor_to_subdistributor'
  | 'subdistributor_to_customer'
  | 'distributor_to_customer';

export interface SavedAddress {
  id: string;
  label: string;
  recipientName: string;
  phone: string;
  addressLine: string;
  city: string;
  pincode: string;
  isDefault: boolean;
}

export interface CategoryItem {
  id: string;
  slug: string;
  nameEn: string;
  nameTa: string;
  descriptionEn: string;
  descriptionTa: string;
  image: string;
  active: boolean;
}

export interface OfferCoupon {
  id: string;
  code: string;
  titleEn: string;
  titleTa: string;
  audience: 'customer' | 'distributor' | 'all';
  discountType: 'percent' | 'flat';
  discountValue: number;
  minOrderAmount: number;
  active: boolean;
  expiresAt?: string;
}

export interface Product {
  id: string;
  sku: string;
  categoryId?: string;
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
  businessType?: string;
  gstNumber?: string;
  tradeLicenseNo?: string;
  panNumber?: string;
  businessDocName?: string;
  businessDocUrl?: string;
  distributorDiscountPct?: number;
  parentDistributorId?: string;
  parentDistributorName?: string;
  phone: string;
  email: string;
  city: string;
  address: string;
  addresses?: SavedAddress[];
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
  courierPartner?: string;
  estimatedDelivery?: string;
  paymentMethod: 'UPI' | 'Bank Transfer' | 'Cash on Delivery' | 'Credit 15 Days';
  paymentStatus: 'Paid' | 'Pending';
  paymentRef?: string;
  paymentVerifiedAt?: string;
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
  categories: CategoryItem[];
  offers: OfferCoupon[];
  products: Product[];
  users: UserAccount[];
  orders: Order[];
  rawMaterialPurchases: RawMaterialPurchase[];
  productionBatches: ProductionBatch[];
  nextOrderNumber: number;
}
