import { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BadgePercent,
  BarChart3,
  Bell,
  Boxes,
  Building2,
  CheckCircle2,
  ChevronRight,
  CreditCard,
  Download,
  FileText,
  Home,
  LogIn,
  MapPin,
  Minus,
  PackageCheck,
  Pencil,
  Plus,
  Printer,
  Receipt,
  RotateCcw,
  Search,
  ShoppingBag,
  Store,
  Tag,
  Truck,
  Upload,
  User,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import type {
  CategoryItem,
  Language,
  OfferCoupon,
  Order,
  OrderChannel,
  OrderStage,
  Product,
  UserAccount,
  ViewMode,
} from '../types.ts';
import type { AppTheme } from '../themes.ts';
import { COPY } from '../i18n.ts';
import { APP_LOGO_URL, APP_NAME_EN } from '../data/seedData.ts';
import { resolveMediaUrl } from '../assets/media.ts';
import { ProductVisual } from './ProductVisual.tsx';
import { BrandLogo } from './BrandLogo.tsx';

interface DistributorPortalProps {
  products: Product[];
  categories: CategoryItem[];
  offers: OfferCoupon[];
  users: UserAccount[];
  orders: Order[];
  lang: Language;
  viewMode: ViewMode;
  theme: AppTheme;
  onPlaceOrder: (payload: {
    channel: OrderChannel;
    buyerRole: 'customer' | 'distributor' | 'sub_distributor';
    buyerId: string;
    buyerName: string;
    buyerPhone: string;
    deliveryAddress: string;
    sellerName: string;
    pricingTier: 'retail' | 'wholesale';
    items: { productId: string; qty: number }[];
    paymentMethod: 'UPI' | 'Bank Transfer' | 'Cash on Delivery' | 'Credit 15 Days';
    paymentRef?: string;
    couponCode?: string;
    discountAmount?: number;
  }) => Promise<Order | null>;
  onRegisterUser: (payload: {
    name: string;
    businessName?: string;
    businessType?: string;
    gstNumber?: string;
    tradeLicenseNo?: string;
    panNumber?: string;
    businessDocName?: string;
    businessDocUrl?: string;
    phone: string;
    email: string;
    city: string;
    address: string;
    password?: string;
    role: 'distributor' | 'sub_distributor';
    parentDistributorId?: string;
    parentDistributorName?: string;
    source?: 'self' | 'super_admin' | 'distributor';
  }) => Promise<{ user?: UserAccount; error?: string }>;
  onLoginUser: (payload: {
    identifier?: string;
    password?: string;
    role: 'distributor';
    demoQuickLogin?: boolean;
    userId?: string;
  }) => Promise<{ user?: UserAccount; token?: string; error?: string; message?: string }>;
  onUpdateUser: (
    id: string,
    payload: Partial<
      Pick<
        UserAccount,
        | 'name'
        | 'businessName'
        | 'businessType'
        | 'gstNumber'
        | 'tradeLicenseNo'
        | 'panNumber'
        | 'businessDocName'
        | 'businessDocUrl'
        | 'phone'
        | 'email'
        | 'city'
        | 'address'
      >
    >
  ) => Promise<UserAccount | null>;
  onVerifyUser: (
    id: string,
    action: 'approve' | 'reject',
    rejectionReason?: string,
    distributorDiscountPct?: number
  ) => Promise<void>;
  onMarkOrderPaid: (orderNumber: number, paymentRef?: string) => Promise<void>;
  onUpdateOrderStage: (
    orderNumber: number,
    status: OrderStage,
    courierPartner?: string,
    estimatedDelivery?: string
  ) => Promise<void>;
}

type DistPage =
  | 'dashboard'
  | 'shop'
  | 'orders'
  | 'payments'
  | 'sales_desk'
  | 'sub_distributors'
  | 'inventory'
  | 'reports'
  | 'profile';
type DistMobileTab = DistPage | 'cart';

function inferCategorySlug(product: Product): string {
  const txt = `${product.nameEn} ${product.scentEn}`.toLowerCase();
  if (txt.includes('sandal') || txt.includes('nag champa')) return 'woody';
  if (txt.includes('sambrani') || txt.includes('loban')) return 'resin';
  if (txt.includes('rose') || txt.includes('kewda') || txt.includes('herbal') || txt.includes('vettiver')) {
    return 'herbal';
  }
  return 'floral';
}

function matchesProductCategory(product: Product, selectedCatId: string, categories: CategoryItem[]): boolean {
  if (selectedCatId === 'all') return true;
  if (product.categoryId) return product.categoryId === selectedCatId;
  const cat = categories.find((c) => c.id === selectedCatId);
  if (!cat) return false;
  return inferCategorySlug(product) === cat.slug;
}

const STAGE_META: Record<OrderStage, { ta: string; en: string; pct: number }> = {
  order_placed: { ta: 'ஆர்டர் உறுதி', en: 'Order Confirmed', pct: 20 },
  manufacturing_qc: { ta: 'தயாரிப்பு & QC', en: 'Manufacturing & QC', pct: 40 },
  packed: { ta: 'பேக்கிங் முடிந்தது', en: 'Packed & Sealed', pct: 65 },
  out_for_delivery: { ta: 'லாரியில் அனுப்பப்பட்டது', en: 'Out for Delivery', pct: 85 },
  home_delivered: { ta: 'டிஸ்ட்ரிபியூட்டர் ஆபிஸ் டெலிவரி', en: 'Delivered to Distributor Office', pct: 100 },
};

function computeDistCouponDiscount(
  code: string,
  amountAfterTier: number,
  distOffers: OfferCoupon[]
): { valid: boolean; amount: number; label: string; reason?: string } {
  const normalized = code.trim().toUpperCase();
  if (!normalized) return { valid: false, amount: 0, label: '' };
  const offer = distOffers.find((o) => o.code.toUpperCase() === normalized);
  if (!offer) return { valid: false, amount: 0, label: '', reason: 'Invalid distributor coupon code' };
  if (amountAfterTier < offer.minOrderAmount) {
    return {
      valid: false,
      amount: 0,
      label: '',
      reason: `Min order ₹${offer.minOrderAmount.toLocaleString('en-IN')} required for ${offer.code}`,
    };
  }
  const amount =
    offer.discountType === 'percent'
      ? Math.round((amountAfterTier * offer.discountValue) / 100)
      : Math.min(amountAfterTier, offer.discountValue);
  const label =
    offer.discountType === 'percent'
      ? `${offer.discountValue}% (${offer.code})`
      : `₹${offer.discountValue} (${offer.code})`;
  return { valid: true, amount, label };
}

function downloadWholesaleInvoiceHtml(ord: Order, sellerGstin: string) {
  const subtotal = ord.items.reduce((s, i) => s + i.lineTotal, 0);
  const discount = ord.discountAmount || 0;
  const logoSrc = new URL(resolveMediaUrl(APP_LOGO_URL), window.location.href).href;
  const rowsHtml = ord.items
    .map(
      (i, idx) => `
      <tr>
        <td style="padding:8px;border-bottom:1px solid #e4e4e7;">${idx + 1}</td>
        <td style="padding:8px;border-bottom:1px solid #e4e4e7;"><strong>${i.productNameEn}</strong><br/><span style="color:#71717a;font-size:11px;">SKU: ${i.sku}</span></td>
        <td style="padding:8px;border-bottom:1px solid #e4e4e7;text-align:right;">${i.qty}</td>
        <td style="padding:8px;border-bottom:1px solid #e4e4e7;text-align:right;">₹${i.unitPrice.toLocaleString('en-IN')}</td>
        <td style="padding:8px;border-bottom:1px solid #e4e4e7;text-align:right;font-weight:600;">₹${i.lineTotal.toLocaleString('en-IN')}</td>
      </tr>`
    )
    .join('');

  const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>Wholesale Invoice #${ord.orderNumber} - ${APP_NAME_EN}</title>
</head>
<body style="font-family:system-ui,-apple-system,sans-serif;color:#18181b;padding:32px;max-width:820px;margin:0 auto;">
  <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #92400e;padding-bottom:16px;margin-bottom:20px;">
    <div style="display:flex;align-items:center;gap:12px;">
      <img src="${logoSrc}" alt="${APP_NAME_EN}" style="width:52px;height:52px;border-radius:999px;object-fit:cover;border:1px solid #d97706;" />
      <div>
        <h1 style="margin:0;font-size:20px;color:#78350f;">${APP_NAME_EN}</h1>
        <p style="margin:2px 0 0;font-size:12px;color:#52525b;">Wholesale Tax Invoice · Seller GSTIN: 33AABCP8821K1Z9</p>
      </div>
    </div>
    <div style="text-align:right;font-size:12px;">
      <div style="font-size:16px;font-weight:700;">INVOICE #${ord.orderNumber}</div>
      <div>Tracking: ${ord.trackingCode || `PP-TRK-${ord.orderNumber}`}</div>
      <div>Date: ${new Date(ord.createdAt).toLocaleDateString('en-IN')}</div>
    </div>
  </div>
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;background:#fafaf9;padding:14px;border:1px solid #e4e4e7;border-radius:8px;margin-bottom:20px;font-size:12px;">
    <div>
      <div style="color:#71717a;font-weight:600;margin-bottom:4px;">Billed To (Distributor / Buyer)</div>
      <div style="font-weight:700;font-size:13px;">${ord.buyerName}</div>
      <div>${ord.buyerPhone}</div>
      <div>${ord.deliveryAddress}</div>
      ${sellerGstin ? `<div>GSTIN: ${sellerGstin}</div>` : ''}
    </div>
    <div style="text-align:right;">
      <div style="color:#71717a;font-weight:600;margin-bottom:4px;">Dispatch & Payment</div>
      <div>Seller: ${ord.sellerName}</div>
      <div>Payment: ${ord.paymentMethod} (${ord.paymentStatus})</div>
      ${ord.paymentRef ? `<div>Ref/UTR: ${ord.paymentRef}</div>` : ''}
      <div>Courier: ${ord.courierPartner || 'Pooja Freight Logistics'}</div>
    </div>
  </div>
  <table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:20px;">
    <thead>
      <tr style="background:#f4f4f5;text-align:left;">
        <th style="padding:8px;">#</th>
        <th style="padding:8px;">Item & SKU</th>
        <th style="padding:8px;text-align:right;">Qty</th>
        <th style="padding:8px;text-align:right;">Unit Rate</th>
        <th style="padding:8px;text-align:right;">Line Total</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
  <div style="margin-left:auto;max-width:300px;font-size:13px;">
    <div style="display:flex;justify-content:space-between;padding:4px 0;"><span>Gross Subtotal</span><span>₹${subtotal.toLocaleString('en-IN')}</span></div>
    ${discount > 0 ? `<div style="display:flex;justify-content:space-between;padding:4px 0;color:#047857;"><span>Distributor Discount (${ord.couponCode || 'Partner'})</span><span>-₹${discount.toLocaleString('en-IN')}</span></div>` : ''}
    <div style="display:flex;justify-content:space-between;padding:8px 0;border-top:2px solid #18181b;font-weight:700;font-size:16px;"><span>Net Payable</span><span>₹${ord.totalAmount.toLocaleString('en-IN')}</span></div>
  </div>
  <p style="margin-top:32px;font-size:11px;color:#71717a;text-align:center;">Authorized Computer-Generated Wholesale Invoice · ${APP_NAME_EN}</p>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Pooja_Wholesale_Invoice_${ord.orderNumber}.html`;
  a.click();
  URL.revokeObjectURL(url);
}

export function DistributorPortal({
  products,
  categories,
  offers,
  users,
  orders,
  lang,
  viewMode,
  theme,
  onPlaceOrder,
  onRegisterUser,
  onLoginUser,
  onUpdateUser,
  onVerifyUser,
  onMarkOrderPaid,
  onUpdateOrderStage,
}: DistributorPortalProps) {
  const t = COPY[lang];
  const distributors = users.filter((u) => u.role === 'distributor');
  const approvedDistributors = distributors.filter((d) => d.verificationStatus === 'approved');
  const pendingDistributors = distributors.filter((d) => d.verificationStatus === 'pending');

  const [activeDistId, setActiveDistId] = useState<string>(approvedDistributors[0]?.id || 'dist-1');
  const [, setSessionToken] = useState<string | null>(null);
  const activeDist =
    approvedDistributors.find((d) => d.id === activeDistId) || approvedDistributors[0];

  const mySubDistributors = useMemo(
    () =>
      users.filter(
        (u) =>
          u.role === 'sub_distributor' &&
          (!u.parentDistributorId || u.parentDistributorId === activeDist?.id)
      ),
    [users, activeDist?.id]
  );
  const approvedSubDists = useMemo(
    () => mySubDistributors.filter((u) => u.verificationStatus === 'approved'),
    [mySubDistributors]
  );
  const pendingSubDists = useMemo(
    () => mySubDistributors.filter((u) => u.verificationStatus === 'pending'),
    [mySubDistributors]
  );
  const rejectedSubDists = useMemo(
    () => mySubDistributors.filter((u) => u.verificationStatus === 'rejected'),
    [mySubDistributors]
  );

  const [distPage, setDistPage] = useState<DistPage>('dashboard');
  const [mobileTab, setMobileTab] = useState<DistMobileTab>('dashboard');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCatId, setSelectedCatId] = useState<string>('all');
  const [cartOpen, setCartOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [readNotifIds, setReadNotifIds] = useState<Record<string, boolean>>({});

  const [wholesaleCart, setWholesaleCart] = useState<Record<string, number>>({
    'prod-1': 50,
    'prod-2': 50,
  });

  // Bulk Discounts & Coupon State
  const [distCouponInput, setDistCouponInput] = useState('');
  const [appliedDistCoupon, setAppliedDistCoupon] = useState('');
  const [distCouponError, setDistCouponError] = useState<string | null>(null);

  // Payment & Tracking State
  const [paymentMethod, setPaymentMethod] = useState<'Bank Transfer' | 'UPI' | 'Credit 15 Days'>('Bank Transfer');
  const [bulkPaymentRef, setBulkPaymentRef] = useState('');
  const [gstNumber, setGstNumber] = useState(activeDist?.gstNumber || '33AABCS1429B1Z5');
  const [bankAccount, setBankAccount] = useState('HDFC Bank · A/C •••• 9182');
  const [upiId, setUpiId] = useState('srimurugan@icici');
  const [paymentFilter, setPaymentFilter] = useState<'all' | 'factory' | 'outbound' | 'pending'>('all');
  const [paymentRefDrafts, setPaymentRefDrafts] = useState<Record<string, string>>({});

  // Order Tracking & Invoice Modal
  const [orderBookTab, setOrderBookTab] = useState<'factory_purchases' | 'subdist_orders'>('factory_purchases');
  const [orderTrackInput, setOrderTrackInput] = useState('');
  const [trackedOrderNumber, setTrackedOrderNumber] = useState<number | null>(null);
  const [invoiceModalOrder, setInvoiceModalOrder] = useState<Order | null>(null);

  // Sales Desk State (Strictly Distributor -> Sub-Distributor / Shop Wholesale Billing)
  const [saleBuyerId, setSaleBuyerId] = useState<string>(approvedSubDists[0]?.id || '');
  const [salePaymentMode, setSalePaymentMode] = useState<
    'UPI' | 'Cash on Delivery' | 'Bank Transfer' | 'Credit 15 Days'
  >('Credit 15 Days');
  const [saleDiscountPct, setSaleDiscountPct] = useState<number>(0);
  const [saleBuyerName, setSaleBuyerName] = useState(
    approvedSubDists[0]?.businessName || approvedSubDists[0]?.name || 'Theni Pandian Pooja Wholesale'
  );
  const [saleBuyerPhone, setSaleBuyerPhone] = useState(
    approvedSubDists[0]?.phone || '+91 96290 55418'
  );
  const [saleBuyerAddress, setSaleBuyerAddress] = useState(
    approvedSubDists[0]?.address || '104 Periyakulam Rd, Theni 625531'
  );
  const [saleItems, setSaleItems] = useState<Record<string, number>>({ 'prod-1': 15 });
  const [lastCreatedInvoice, setLastCreatedInvoice] = useState<Order | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Sub-Distributor / Shop Management State
  const [addSubDistOpen, setAddSubDistOpen] = useState(false);
  const [subDistMsg, setSubDistMsg] = useState<string | null>(null);
  const [subDistRejectDrafts, setSubDistRejectDrafts] = useState<Record<string, string>>({});
  const [newSubDistForm, setNewSubDistForm] = useState({
    businessName: '',
    businessType: 'Retail Pooja Store',
    name: '',
    phone: '',
    email: '',
    city: '',
    address: '',
    gstNumber: '',
    tradeLicenseNo: '',
    password: '',
  });

  // Profile Editing State
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileDraft, setProfileDraft] = useState({
    businessName: '',
    businessType: '',
    gstNumber: '',
    tradeLicenseNo: '',
    panNumber: '',
    businessDocName: '',
    businessDocUrl: '',
    name: '',
    phone: '',
    city: '',
    address: '',
  });
  const [profileSavedMsg, setProfileSavedMsg] = useState(false);

  // Auth Modal (Apply + Upload Business Details + Distributor Login)
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [signInInput, setSignInInput] = useState('');
  const [signInPassword, setSignInPassword] = useState('');
  const [authStatusMsg, setAuthStatusMsg] = useState<{
    type: 'error' | 'pending' | 'success';
    text: string;
  } | null>(null);
  const [signUpForm, setSignUpForm] = useState({
    name: '',
    businessName: '',
    businessType: 'Wholesale & Agency',
    gstNumber: '',
    tradeLicenseNo: '',
    panNumber: '',
    businessDocName: '',
    businessDocUrl: '',
    phone: '',
    email: '',
    city: '',
    address: '',
    password: '',
  });

  const activeProducts = products.filter((p) => p.active);
  const activeCategories = categories.filter((c) => c.active);
  const distributorOffers = useMemo(
    () => offers.filter((o) => o.active && (o.audience === 'distributor' || o.audience === 'all')),
    [offers]
  );

  const filteredProducts = useMemo(() => {
    return activeProducts.filter((p) => {
      const matchesCat = matchesProductCategory(p, selectedCatId, activeCategories);
      const q = searchQuery.trim().toLowerCase();
      const matchesQ =
        !q ||
        p.nameEn.toLowerCase().includes(q) ||
        p.nameTa.toLowerCase().includes(q) ||
        p.scentEn.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q);
      return matchesCat && matchesQ;
    });
  }, [activeProducts, activeCategories, selectedCatId, searchQuery]);

  // Distributor Revenue, Stock, Payments & Credit Analytics (Strictly Factory -> Distributor -> Sub-Distributor/Shop)
  const distAnalytics = useMemo(() => {
    const distName = activeDist?.businessName || activeDist?.name || '';

    const factoryPurchases = orders.filter(
      (o) => o.channel === 'manufacturer_to_distributor' && o.buyerId === activeDistId
    );
    const totalStockPurchased = factoryPurchases.reduce((s, o) => s + o.totalAmount, 0);
    const factoryPendingOrders = factoryPurchases.filter((o) => o.paymentStatus === 'Pending');
    const factoryPendingAmount = factoryPendingOrders.reduce((s, o) => s + o.totalAmount, 0);
    const totalDiscountsSaved = factoryPurchases.reduce((s, o) => s + (o.discountAmount || 0), 0);

    const mySubDistSales = orders.filter(
      (o) =>
        o.channel === 'distributor_to_subdistributor' &&
        (o.sellerName === distName || mySubDistributors.some((sd) => sd.id === o.buyerId))
    );
    const allOutboundSales = [...mySubDistSales];
    const pendingCreditOrders = allOutboundSales.filter((o) => o.paymentStatus === 'Pending');
    const pendingCreditAmount = pendingCreditOrders.reduce((s, o) => s + o.totalAmount, 0);

    const subDistRevenue = mySubDistSales.reduce((s, o) => s + o.totalAmount, 0);
    const subDistProfit = mySubDistSales.reduce((s, o) => s + (o.totalAmount - o.totalCost), 0);

    const totalRevenueBrought = subDistRevenue + totalStockPurchased;
    const allPaymentOrders = [...factoryPurchases, ...allOutboundSales].sort(
      (a, b) => b.orderNumber - a.orderNumber
    );

    const skuInventory = activeProducts.map((prod) => {
      const bought = factoryPurchases.reduce(
        (sum, o) => sum + o.items.filter((i) => i.productId === prod.id).reduce((s, i) => s + i.qty, 0),
        0
      );
      const sold = allOutboundSales.reduce(
        (sum, o) => sum + o.items.filter((i) => i.productId === prod.id).reduce((s, i) => s + i.qty, 0),
        0
      );
      const onHand = Math.max(0, 60 + bought - sold);
      return { prod, bought, sold, onHand };
    });

    const allDistributorStats = distributors.map((d) => {
      const bName = d.businessName || d.name;
      const distShopIds = users
        .filter((u) => u.role === 'sub_distributor' && u.parentDistributorId === d.id)
        .map((u) => u.id);
      const factoryBuys = orders
        .filter((o) => o.channel === 'manufacturer_to_distributor' && o.buyerId === d.id)
        .reduce((s, o) => s + o.totalAmount, 0);
      const wholesaleOut = orders
        .filter(
          (o) =>
            o.channel === 'distributor_to_subdistributor' &&
            (o.sellerName === bName || distShopIds.includes(o.buyerId))
        )
        .reduce((s, o) => s + o.totalAmount, 0);
      return {
        id: d.id,
        name: bName,
        city: d.city,
        discountPct: d.distributorDiscountPct || 5,
        shopCount: distShopIds.length,
        factoryBuys,
        wholesaleOut,
        totalBrought: factoryBuys + wholesaleOut,
      };
    });

    const factoryPaidAmount = factoryPurchases
      .filter((o) => o.paymentStatus === 'Paid')
      .reduce((s, o) => s + o.totalAmount, 0);
    const subDistCollectedAmount = mySubDistSales
      .filter((o) => o.paymentStatus === 'Paid')
      .reduce((s, o) => s + o.totalAmount, 0);

    const monthMap: Record<
      string,
      {
        monthKey: string;
        factoryPurchased: number;
        factoryOrders: number;
        subDistSupplied: number;
        subDistOrders: number;
        netMargin: number;
      }
    > = {};
    const ensureMonth = (iso: string) => {
      const monthKey = (iso || '').slice(0, 7) || '2026-12';
      if (!monthMap[monthKey]) {
        monthMap[monthKey] = {
          monthKey,
          factoryPurchased: 0,
          factoryOrders: 0,
          subDistSupplied: 0,
          subDistOrders: 0,
          netMargin: 0,
        };
      }
      return monthMap[monthKey];
    };
    factoryPurchases.forEach((o) => {
      const m = ensureMonth(o.createdAt);
      m.factoryPurchased += o.totalAmount;
      m.factoryOrders += 1;
    });
    mySubDistSales.forEach((o) => {
      const m = ensureMonth(o.createdAt);
      m.subDistSupplied += o.totalAmount;
      m.subDistOrders += 1;
      m.netMargin += Math.max(0, o.totalAmount - o.totalCost);
    });
    const monthlyLedger = Object.values(monthMap).sort((a, b) => b.monthKey.localeCompare(a.monthKey));

    const subDistCreditSummary = mySubDistributors.map((sd) => {
      const sdName = sd.businessName || sd.name;
      const sdOrders = mySubDistSales.filter((o) => o.buyerId === sd.id || o.buyerName === sdName);
      const billed = sdOrders.reduce((s, o) => s + o.totalAmount, 0);
      const paid = sdOrders.filter((o) => o.paymentStatus === 'Paid').reduce((s, o) => s + o.totalAmount, 0);
      const due = billed - paid;
      return {
        id: sd.id,
        businessName: sdName,
        city: sd.city,
        status: sd.verificationStatus,
        ordersCount: sdOrders.length,
        billed,
        paid,
        due,
      };
    });

    return {
      factoryPurchases,
      totalStockPurchased,
      factoryPaidAmount,
      factoryPendingOrders,
      factoryPendingAmount,
      totalDiscountsSaved,
      mySubDistSales,
      allOutboundSales,
      allPaymentOrders,
      pendingCreditOrders,
      pendingCreditAmount,
      subDistRevenue,
      subDistCollectedAmount,
      subDistProfit,
      totalRevenueBrought,
      skuInventory,
      allDistributorStats,
      monthlyLedger,
      subDistCreditSummary,
    };
  }, [orders, activeDist, activeDistId, distributors, activeProducts, mySubDistributors, users]);

  // Wholesale Cart Calculations + MOQ Validation + Special Distributor Discounts
  const wholesaleEntries = Object.entries(wholesaleCart)
    .map(([pid, qty]) => {
      const prod = activeProducts.find((p) => p.id === pid);
      if (!prod || qty <= 0) return null;
      return {
        prod,
        qty,
        total: prod.wholesalePrice * qty,
        belowMoq: qty < prod.minWholesaleQty,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const wholesaleSubtotal = wholesaleEntries.reduce((s, e) => s + e.total, 0);
  const wholesalePacksCount = wholesaleEntries.reduce((s, e) => s + e.qty, 0);
  const hasMoqViolation = wholesaleEntries.some((e) => e.belowMoq);

  const partnerDiscountPct = activeDist?.distributorDiscountPct ?? 5;
  const partnerDiscountAmount = Math.round((wholesaleSubtotal * partnerDiscountPct) / 100);
  const volumeBonusPct = wholesaleSubtotal >= 25000 ? 3 : wholesaleSubtotal >= 12000 ? 2 : 0;
  const volumeBonusAmount = Math.round((wholesaleSubtotal * volumeBonusPct) / 100);
  const afterTierSubtotal = Math.max(0, wholesaleSubtotal - partnerDiscountAmount - volumeBonusAmount);

  const distCouponInfo = computeDistCouponDiscount(appliedDistCoupon, afterTierSubtotal, distributorOffers);
  const totalDistDiscount = partnerDiscountAmount + volumeBonusAmount + distCouponInfo.amount;
  const wholesaleNetTotal = Math.max(0, wholesaleSubtotal - totalDistDiscount);

  // Outbound Sales Desk is always Wholesale Price to Sub-Distributors / Retail Shops
  const saleEntries = Object.entries(saleItems)
    .map(([pid, qty]) => {
      const prod = activeProducts.find((p) => p.id === pid);
      if (!prod || qty <= 0) return null;
      const rate = prod.wholesalePrice;
      const factoryBasis = Math.round(prod.wholesalePrice * (1 - partnerDiscountPct / 100));
      return { prod, qty, rate, total: rate * qty, cost: factoryBasis * qty };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);
  const saleSubtotal = saleEntries.reduce((s, e) => s + e.total, 0);
  const saleDiscountAmt = Math.round((saleSubtotal * saleDiscountPct) / 100);
  const saleTotal = Math.max(0, saleSubtotal - saleDiscountAmt);
  const saleEstCost = saleEntries.reduce((s, e) => s + e.cost, 0);
  const saleEstProfit = Math.max(0, saleTotal - saleEstCost);

  const filteredFactoryOrders = useMemo(() => {
    const q = orderTrackInput.trim().replace('#', '').toLowerCase();
    if (!q) return distAnalytics.factoryPurchases;
    return distAnalytics.factoryPurchases.filter(
      (o) =>
        String(o.orderNumber).includes(q) ||
        (o.trackingCode || '').toLowerCase().includes(q)
    );
  }, [distAnalytics.factoryPurchases, orderTrackInput]);

  const filteredSubDistOrders = useMemo(() => {
    const q = orderTrackInput.trim().replace('#', '').toLowerCase();
    if (!q) return distAnalytics.mySubDistSales;
    return distAnalytics.mySubDistSales.filter(
      (o) =>
        String(o.orderNumber).includes(q) ||
        o.buyerName.toLowerCase().includes(q) ||
        (o.trackingCode || '').toLowerCase().includes(q)
    );
  }, [distAnalytics.mySubDistSales, orderTrackInput]);

  const trackedFactoryOrder = useMemo(() => {
    if (trackedOrderNumber !== null) {
      return (
        distAnalytics.factoryPurchases.find((o) => o.orderNumber === trackedOrderNumber) ||
        distAnalytics.mySubDistSales.find((o) => o.orderNumber === trackedOrderNumber) ||
        orders.find((o) => o.orderNumber === trackedOrderNumber) ||
        null
      );
    }
    return orderBookTab === 'subdist_orders'
      ? distAnalytics.mySubDistSales[0] || null
      : distAnalytics.factoryPurchases[0] || null;
  }, [trackedOrderNumber, orderBookTab, distAnalytics.factoryPurchases, distAnalytics.mySubDistSales, orders]);

  const filteredPaymentOrders = useMemo(() => {
    return distAnalytics.allPaymentOrders.filter((o) => {
      if (paymentFilter === 'factory') return o.channel === 'manufacturer_to_distributor';
      if (paymentFilter === 'outbound') return o.channel !== 'manufacturer_to_distributor';
      if (paymentFilter === 'pending') return o.paymentStatus === 'Pending';
      return true;
    });
  }, [distAnalytics.allPaymentOrders, paymentFilter]);

  const totalDepotStockPacks = useMemo(
    () => distAnalytics.skuInventory.reduce((s, x) => s + x.onHand, 0),
    [distAnalytics.skuInventory]
  );

  const distNotifications = useMemo(() => {
    const list: {
      id: string;
      title: string;
      subtitle: string;
      targetView: DistPage;
    }[] = [];

    distAnalytics.mySubDistSales
      .filter((o) => o.status !== 'home_delivered')
      .slice(0, 3)
      .forEach((ord) => {
        list.push({
          id: `dist-subord-${ord.id}-${ord.status}`,
          title:
            lang === 'ta'
              ? `சப்-டிஸ்ட்ரிபியூட்டர் ஆர்டர் #${ord.orderNumber} · ${ord.buyerName}`
              : `Sub-Dist Order #${ord.orderNumber} from ${ord.buyerName}`,
          subtitle: `₹${ord.totalAmount.toLocaleString('en-IN')} · ${
            lang === 'ta' ? STAGE_META[ord.status].ta : STAGE_META[ord.status].en
          }`,
          targetView: 'orders',
        });
      });

    distAnalytics.factoryPurchases.slice(0, 3).forEach((ord) => {
      const st = STAGE_META[ord.status];
      list.push({
        id: `dist-ord-${ord.id}-${ord.status}`,
        title: `Factory Dispatch #${ord.orderNumber} · ${lang === 'ta' ? st.ta : st.en}`,
        subtitle: `${ord.courierPartner || 'Pooja Freight'} · ₹${ord.totalAmount.toLocaleString('en-IN')}`,
        targetView: 'orders',
      });
    });

    if (distAnalytics.factoryPendingAmount > 0) {
      list.push({
        id: `dist-due-${distAnalytics.factoryPendingAmount}`,
        title:
          lang === 'ta'
            ? `நிலுவை கிரெடிட் பில்: ₹${distAnalytics.factoryPendingAmount.toLocaleString('en-IN')}`
            : `Pending Factory Payable: ₹${distAnalytics.factoryPendingAmount.toLocaleString('en-IN')}`,
        subtitle: `${distAnalytics.factoryPendingOrders.length} invoice(s) awaiting settlement`,
        targetView: 'payments',
      });
    }

    if (pendingSubDists.length > 0) {
      list.push({
        id: `dist-sub-pending-${pendingSubDists.length}`,
        title:
          lang === 'ta'
            ? `${pendingSubDists.length} சப்-டிஸ்ட்ரிபியூட்டர் / கடை ஒப்புதல் நிலுவையில்`
            : `${pendingSubDists.length} Sub-Distributor / Shop Application(s) Pending`,
        subtitle: pendingSubDists.map((s) => s.businessName || s.name).join(', '),
        targetView: 'sub_distributors',
      });
    }

    if (pendingDistributors.length > 0) {
      list.push({
        id: `dist-pending-${pendingDistributors.length}`,
        title: `${pendingDistributors.length} Partner Application(s) Pending Admin Approval`,
        subtitle: pendingDistributors.map((d) => d.businessName || d.name).join(', '),
        targetView: 'profile',
      });
    }

    distributorOffers.slice(0, 2).forEach((off) => {
      list.push({
        id: `dist-off-${off.id}`,
        title: `Wholesale Coupon ${off.code} (${
          off.discountType === 'percent' ? `${off.discountValue}% OFF` : `₹${off.discountValue} OFF`
        })`,
        subtitle: lang === 'ta' ? off.titleTa : off.titleEn,
        targetView: 'shop',
      });
    });

    return list;
  }, [distAnalytics, pendingSubDists, pendingDistributors, distributorOffers, lang]);

  const unreadNotifCount = distNotifications.filter((n) => !readNotifIds[n.id]).length;

  const handleApplyDistCoupon = (codeOverride?: string) => {
    const code = (codeOverride ?? distCouponInput).trim().toUpperCase();
    setDistCouponInput(code);
    const res = computeDistCouponDiscount(code, afterTierSubtotal, distributorOffers);
    if (res.valid) {
      setAppliedDistCoupon(code);
      setDistCouponError(null);
    } else {
      setDistCouponError(res.reason || 'Invalid coupon code');
    }
  };

  const handlePlaceWholesaleOrder = async () => {
    if (!activeDist || wholesaleEntries.length === 0 || hasMoqViolation) return;
    setSubmitting(true);
    const discountLabelParts = [`PARTNER-${partnerDiscountPct}%`];
    if (volumeBonusPct > 0) discountLabelParts.push(`VOL-${volumeBonusPct}%`);
    if (distCouponInfo.valid) discountLabelParts.push(appliedDistCoupon);

    const created = await onPlaceOrder({
      channel: 'manufacturer_to_distributor',
      buyerRole: 'distributor',
      buyerId: activeDist.id,
      buyerName: `${activeDist.businessName || activeDist.name} (${activeDist.city})`,
      buyerPhone: activeDist.phone,
      deliveryAddress: activeDist.address,
      sellerName: APP_NAME_EN,
      pricingTier: 'wholesale',
      items: wholesaleEntries.map((e) => ({ productId: e.prod.id, qty: e.qty })),
      paymentMethod,
      paymentRef: bulkPaymentRef.trim() || undefined,
      couponCode: totalDistDiscount > 0 ? discountLabelParts.join('+') : undefined,
      discountAmount: totalDistDiscount > 0 ? totalDistDiscount : undefined,
    });
    setSubmitting(false);
    if (created) {
      setWholesaleCart({});
      setAppliedDistCoupon('');
      setDistCouponInput('');
      setBulkPaymentRef('');
      setCartOpen(false);
      setTrackedOrderNumber(created.orderNumber);
      if (viewMode === 'mobile') {
        setMobileTab('orders');
      } else {
        setDistPage('orders');
      }
    }
  };

  const handleReorderFactoryOrder = (ord: Order) => {
    setWholesaleCart((prev) => {
      const next = { ...prev };
      for (const item of ord.items) {
        const prod = activeProducts.find((p) => p.id === item.productId);
        const minQty = prod?.minWholesaleQty || item.qty;
        next[item.productId] = Math.max(minQty, (next[item.productId] || 0) + item.qty);
      }
      return next;
    });
    if (viewMode === 'mobile') {
      setMobileTab('cart');
    } else {
      setCartOpen(true);
    }
  };

  const selectSubDistForSale = (shop: UserAccount) => {
    setSaleBuyerId(shop.id);
    setSaleBuyerName(shop.businessName || shop.name);
    setSaleBuyerPhone(shop.phone);
    setSaleBuyerAddress(shop.address);
  };

  const handleRecordDistributorSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDist || saleEntries.length === 0 || !saleBuyerName.trim()) return;
    setSubmitting(true);
    const created = await onPlaceOrder({
      channel: 'distributor_to_subdistributor',
      buyerRole: 'sub_distributor',
      buyerId: saleBuyerId || `subdist-${Date.now()}`,
      buyerName: saleBuyerName,
      buyerPhone: saleBuyerPhone,
      deliveryAddress: saleBuyerAddress,
      sellerName: activeDist.businessName || activeDist.name,
      pricingTier: 'wholesale',
      items: saleEntries.map((item) => ({ productId: item.prod.id, qty: item.qty })),
      paymentMethod: salePaymentMode,
      couponCode: saleDiscountPct > 0 ? `TRADE-${saleDiscountPct}%` : undefined,
      discountAmount: saleDiscountAmt > 0 ? saleDiscountAmt : undefined,
    });
    setSubmitting(false);
    if (created) {
      setSaleItems({});
      setSaleDiscountPct(0);
      setLastCreatedInvoice(created);
    }
  };

  const handleAddSubDistributor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDist || !newSubDistForm.businessName.trim() || !newSubDistForm.phone.trim()) return;
    const res = await onRegisterUser({
      name: newSubDistForm.name.trim() || newSubDistForm.businessName.trim(),
      businessName: newSubDistForm.businessName.trim(),
      businessType: newSubDistForm.businessType,
      gstNumber: newSubDistForm.gstNumber.trim(),
      tradeLicenseNo: newSubDistForm.tradeLicenseNo.trim(),
      phone: newSubDistForm.phone.trim(),
      email: newSubDistForm.email.trim(),
      city: newSubDistForm.city.trim() || activeDist.city,
      address: newSubDistForm.address.trim() || activeDist.city,
      password: newSubDistForm.password.trim() || 'shop123',
      role: 'sub_distributor',
      parentDistributorId: activeDist.id,
      parentDistributorName: activeDist.businessName || activeDist.name,
      source: 'distributor',
    });
    if (res.error) {
      setSubDistMsg(res.error);
      return;
    }
    if (res.user) {
      setNewSubDistForm({
        businessName: '',
        businessType: 'Retail Pooja Store',
        name: '',
        phone: '',
        email: '',
        city: '',
        address: '',
        gstNumber: '',
        tradeLicenseNo: '',
        password: '',
      });
      setAddSubDistOpen(false);
      setSubDistMsg(
        lang === 'ta'
          ? `${res.user.businessName || res.user.name} சேர்க்கப்பட்டு ஒப்புதல் அளிக்கப்பட்டது.`
          : `${res.user.businessName || res.user.name} added & approved under your agency.`
      );
      setTimeout(() => setSubDistMsg(null), 3500);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDist) return;
    await onUpdateUser(activeDist.id, profileDraft);
    setEditingProfile(false);
    setProfileSavedMsg(true);
    setTimeout(() => setProfileSavedMsg(false), 2500);
  };

  const handleProfileDocUpload = (file?: File | null) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setProfileDraft((p) => ({
          ...p,
          businessDocName: file.name,
          businessDocUrl: reader.result as string,
        }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSignUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!signUpForm.businessName.trim() || !signUpForm.phone.trim() || signUpForm.password.trim().length < 4) {
      setAuthStatusMsg({
        type: 'error',
        text:
          lang === 'ta'
            ? 'ஏஜென்சி பெயர், மொபைல் எண் மற்றும் குறைந்தது 4 எழுத்து கடவுச்சொல் அவசியம்.'
            : 'Agency name, phone, and a password (min 4 chars) are required.',
      });
      return;
    }
    const res = await onRegisterUser({
      ...signUpForm,
      name: signUpForm.name || signUpForm.businessName,
      role: 'distributor',
      source: 'self',
    });
    if (res.error) {
      setAuthStatusMsg({ type: 'error', text: res.error });
      return;
    }
    if (res.user) {
      setSignUpForm({
        name: '',
        businessName: '',
        businessType: 'Wholesale & Agency',
        gstNumber: '',
        tradeLicenseNo: '',
        panNumber: '',
        businessDocName: '',
        businessDocUrl: '',
        phone: '',
        email: '',
        city: '',
        address: '',
        password: '',
      });
      setAuthMode('signin');
      setSignInInput(res.user.phone);
      setAuthStatusMsg({
        type: 'pending',
        text:
          lang === 'ta'
            ? `${res.user.businessName || res.user.name} பதிவு சூப்பர் அட்மினுக்கு அனுப்பப்பட்டது. சூப்பர் அட்மின் ப்ரொபைலை சரிபார்த்து ஏற்றபின் உள்நுழையலாம்.`
            : `Registration for ${res.user.businessName || res.user.name} sent to Super Admin for verification. Sign in once Super Admin accepts your profile.`,
      });
    }
  };

  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthStatusMsg(null);
    const res = await onLoginUser({
      identifier: signInInput,
      password: signInPassword,
      role: 'distributor',
    });
    if (res.user && res.token) {
      setActiveDistId(res.user.id);
      setSessionToken(res.token);
      setSignInPassword('');
      setAuthStatusMsg(null);
      setAuthModalOpen(false);
    } else if (res.error === 'pending_verification') {
      setAuthStatusMsg({
        type: 'pending',
        text:
          lang === 'ta'
            ? 'உங்கள் டிஸ்ட்ரிபியூட்டர் ப்ரொபைல் சூப்பர் அட்மின் சரிபார்ப்பில் உள்ளது. சூப்பர் அட்மின் பேனலில் சரிபார்த்து ஏற்றபின் உள்நுழையவும்.'
            : 'Your distributor profile is awaiting Super Admin verification. Please verify & accept it in Super Admin before signing in.',
      });
    } else {
      setAuthStatusMsg({
        type: 'error',
        text: res.message || (lang === 'ta' ? 'உள்நுழைவு தோல்வி.' : 'Invalid login details.'),
      });
    }
  };

  const handleQuickDemoSignIn = async (id: string) => {
    const res = await onLoginUser({ demoQuickLogin: true, userId: id, role: 'distributor' });
    if (res.user && res.token) {
      setActiveDistId(res.user.id);
      setSessionToken(res.token);
      setAuthStatusMsg(null);
      setAuthModalOpen(false);
    }
  };

  const handleExportDistCsv = () => {
    const rows = [
      ...distAnalytics.factoryPurchases.map((o) => [
        (o.createdAt || '').slice(0, 7),
        `#${o.orderNumber}`,
        'Bought from Manufacturer',
        o.sellerName,
        o.totalAmount,
        o.discountAmount || 0,
        0,
        o.paymentStatus,
        o.status,
      ]),
      ...distAnalytics.mySubDistSales.map((o) => [
        (o.createdAt || '').slice(0, 7),
        `#${o.orderNumber}`,
        'Supplied to Sub-Distributor',
        o.buyerName,
        o.totalAmount,
        o.discountAmount || 0,
        o.totalAmount - o.totalCost,
        o.paymentStatus,
        o.status,
      ]),
    ];
    const headers = ['Month', 'Order #', 'Channel', 'Party', 'Amount (INR)', 'Discount (INR)', 'Margin (INR)', 'Payment', 'Stage'];
    const csv = [headers.join(','), ...rows.map((r) => r.map((c) => `"${c}"`).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pooja_distributor_report_${activeDistId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const openProfileEdit = () => {
    if (!activeDist) return;
    setProfileDraft({
      businessName: activeDist.businessName || '',
      businessType: activeDist.businessType || 'Wholesale & Agency',
      gstNumber: activeDist.gstNumber || '',
      tradeLicenseNo: activeDist.tradeLicenseNo || '',
      panNumber: activeDist.panNumber || '',
      businessDocName: activeDist.businessDocName || '',
      businessDocUrl: activeDist.businessDocUrl || '',
      name: activeDist.name,
      phone: activeDist.phone,
      city: activeDist.city,
      address: activeDist.address,
    });
    setEditingProfile((v) => !v);
  };

  const isMobile = viewMode === 'mobile';
  const currentView: DistMobileTab = isMobile ? mobileTab : distPage;
  const setCurrentView = (view: DistPage) => {
    if (isMobile) {
      setMobileTab(view);
    } else {
      setDistPage(view);
    }
  };

  const navItems: {
    id: DistPage;
    label: string;
    subtitle: string;
    icon: typeof Home;
    badge?: string;
  }[] = [
    {
      id: 'dashboard',
      label: lang === 'ta' ? 'டாஷ்போர்டு' : 'Dashboard',
      subtitle: lang === 'ta' ? 'வணிக சுருக்கம் & குறுக்குவழிகள்' : 'Partner overview, KPIs & live dispatch',
      icon: Home,
    },
    {
      id: 'shop',
      label: t.distWholesaleTab,
      subtitle: lang === 'ta' ? 'MOQ ஹோல்சேல் ஆர்டர் & கூப்பன்' : 'MOQ wholesale catalog, tier discounts & bulk order',
      icon: Store,
      badge: wholesalePacksCount > 0 ? String(wholesalePacksCount) : undefined,
    },
    {
      id: 'orders',
      label: t.distOrdersTab,
      subtitle: lang === 'ta' ? 'தொழிற்சாலை சரக்கு நிலை & இன்வாய்ஸ்' : 'Factory to Distributor Office delivery & invoices',
      icon: Truck,
      badge: distAnalytics.factoryPurchases.length > 0 ? String(distAnalytics.factoryPurchases.length) : undefined,
    },
    {
      id: 'payments',
      label: t.distPaymentsTab,
      subtitle: lang === 'ta' ? 'கிரெடிட் பில் & GST வரலாறு' : 'Settlements, UTR entry & pending dues',
      icon: Receipt,
      badge:
        distAnalytics.factoryPendingOrders.length + distAnalytics.pendingCreditOrders.length > 0
          ? String(distAnalytics.factoryPendingOrders.length + distAnalytics.pendingCreditOrders.length)
          : undefined,
    },
    {
      id: 'sales_desk',
      label: t.distSalesDeskTab,
      subtitle:
        lang === 'ta'
          ? 'சப்-டிஸ்ட்ரிபியூட்டர் / கடை ஹோல்சேல் பில்லிங்'
          : 'B2B wholesale billing to Sub-Distributors & Shops only',
      icon: FileText,
    },
    {
      id: 'sub_distributors',
      label: t.distSubDistributorsTab,
      subtitle:
        lang === 'ta'
          ? 'சப்-டிஸ்ட்ரிபியூட்டர் & கடை ஒப்புதல் / சேர்க்கை'
          : 'Review, approve & onboard Sub-Distributors & Retail Shops',
      icon: Users,
      badge: pendingSubDists.length > 0 ? String(pendingSubDists.length) : undefined,
    },
    {
      id: 'inventory',
      label: t.distInventoryTab,
      subtitle: lang === 'ta' ? 'டிப்போ கையிருப்பு & கடன் வசூல்' : 'Depot SKU stock on hand & shop credit ledger',
      icon: Boxes,
    },
    {
      id: 'reports',
      label: t.distReportsTab,
      subtitle: lang === 'ta' ? 'விற்பனை லாபம் & CSV ஏற்றுமதி' : 'Wholesale P&L, network leaderboard & CSV export',
      icon: BarChart3,
    },
    {
      id: 'profile',
      label: t.profile,
      subtitle: lang === 'ta' ? 'ஏஜென்சி KYC, GSTIN & வங்கி விவரம்' : 'Agency verification, GSTIN & settlement accounts',
      icon: User,
    },
  ];

  const activeNavMeta = navItems.find((n) => n.id === distPage) || navItems[0];

  // Shared Wholesale Invoice Modal + Auth Modal
  const sharedModals = (
    <>
      {invoiceModalOrder && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-zinc-200 rounded-2xl max-w-xl w-full p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3 border-b border-zinc-200 pb-4">
              <BrandLogo
                size="lg"
                subText={`Wholesale Tax Invoice · #${invoiceModalOrder.orderNumber}`}
              />
              <button
                type="button"
                onClick={() => setInvoiceModalOrder(null)}
                className="p-1.5 text-zinc-500 hover:text-zinc-900 cursor-pointer no-print"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-[#F8F7F4] p-3.5 rounded-xl border border-zinc-200">
              <div className="space-y-0.5">
                <p className="text-zinc-500 font-semibold">Billed To</p>
                <p className="font-bold text-zinc-900">{invoiceModalOrder.buyerName}</p>
                <p className="text-zinc-600">{invoiceModalOrder.buyerPhone}</p>
                <p className="text-zinc-600">{invoiceModalOrder.deliveryAddress}</p>
                {activeDist?.gstNumber && (
                  <p className="font-mono text-[11px] text-zinc-700">GSTIN: {activeDist.gstNumber}</p>
                )}
              </div>
              <div className="sm:text-right space-y-0.5">
                <p className="text-zinc-500 font-semibold">Dispatch & Payment</p>
                <p className="font-mono font-semibold text-zinc-900">
                  {invoiceModalOrder.trackingCode || `PP-TRK-${invoiceModalOrder.orderNumber}`}
                </p>
                <p className="text-zinc-600">{invoiceModalOrder.courierPartner || 'Pooja Freight Logistics'}</p>
                <p className="text-zinc-700 font-medium">
                  {invoiceModalOrder.paymentMethod} · {invoiceModalOrder.paymentStatus}
                </p>
                {invoiceModalOrder.paymentRef && (
                  <p className="font-mono text-[11px] text-emerald-700">Ref: {invoiceModalOrder.paymentRef}</p>
                )}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-zinc-200 text-zinc-500">
                    <th className="py-2 font-medium">Product</th>
                    <th className="py-2 font-medium text-right">Qty</th>
                    <th className="py-2 font-medium text-right">Rate</th>
                    <th className="py-2 font-medium text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {invoiceModalOrder.items.map((item) => (
                    <tr key={item.productId}>
                      <td className="py-2">
                        <span className="font-medium text-zinc-900 block">
                          {lang === 'ta' ? item.productNameTa : item.productNameEn}
                        </span>
                        <span className="text-[10px] font-mono text-zinc-400">{item.sku}</span>
                      </td>
                      <td className="py-2 text-right font-mono tabular-nums">{item.qty}</td>
                      <td className="py-2 text-right font-mono tabular-nums">₹{item.unitPrice}</td>
                      <td className="py-2 text-right font-mono font-semibold tabular-nums">
                        ₹{item.lineTotal.toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="border-t border-zinc-200 pt-3 space-y-1 text-xs">
              {invoiceModalOrder.discountAmount && invoiceModalOrder.discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700 font-medium">
                  <span>Distributor Discount ({invoiceModalOrder.couponCode || 'Partner'})</span>
                  <span className="font-mono tabular-nums">
                    -₹{invoiceModalOrder.discountAmount.toLocaleString('en-IN')}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-sm font-bold text-zinc-900 pt-1">
                <span>Net Wholesale Invoice Total</span>
                <span className={`font-mono tabular-nums ${theme.primaryText}`}>
                  ₹{invoiceModalOrder.totalAmount.toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-zinc-200 no-print">
              <button
                type="button"
                onClick={() => downloadWholesaleInvoiceHtml(invoiceModalOrder, activeDist?.gstNumber || '')}
                className={`px-4 py-2 text-xs font-semibold text-white rounded-lg flex items-center gap-1.5 cursor-pointer ${theme.primaryBg}`}
              >
                <Download className="w-3.5 h-3.5" />
                {lang === 'ta' ? 'இன்வாய்ஸ் பதிவிறக்கம்' : 'Download Invoice'}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2 text-xs font-semibold border border-zinc-300 rounded-lg flex items-center gap-1.5 cursor-pointer hover:bg-zinc-50"
              >
                <Printer className="w-3.5 h-3.5" />
                {lang === 'ta' ? 'பிரிண்ட்' : 'Print'}
              </button>
              <button
                type="button"
                onClick={() => setInvoiceModalOrder(null)}
                className="px-4 py-2 text-xs font-medium border border-zinc-300 rounded-lg cursor-pointer"
              >
                {lang === 'ta' ? 'மூடு' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}

      {authModalOpen && (
        <DistributorAuthModal
          lang={lang}
          theme={theme}
          authMode={authMode}
          setAuthMode={(m) => {
            setAuthMode(m);
            setAuthStatusMsg(null);
          }}
          signInInput={signInInput}
          setSignInInput={setSignInInput}
          signInPassword={signInPassword}
          setSignInPassword={setSignInPassword}
          signUpForm={signUpForm}
          setSignUpForm={setSignUpForm}
          approvedDistributors={approvedDistributors}
          pendingDistributors={pendingDistributors}
          authStatusMsg={authStatusMsg}
          onQuickSelect={handleQuickDemoSignIn}
          onSignIn={handleSignInSubmit}
          onSignUp={handleSignUpSubmit}
          onClose={() => setAuthModalOpen(false)}
        />
      )}
    </>
  );

  // ============================================================================
  // NATIVE MOBILE B2B APP RENDERER (Genuine Touch-First Mobile UX, Zero Desktop Tables)
  // ============================================================================
  const renderMobileBody = () => {
    const mobileSubHeader = (title: string) => (
      <div className="flex items-center justify-between gap-2 pb-1">
        <button
          type="button"
          onClick={() => setMobileTab('dashboard')}
          className="inline-flex items-center gap-1.5 min-h-[36px] px-2 -ml-2 rounded-lg text-xs font-semibold text-zinc-700 active:bg-zinc-200/70 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{lang === 'ta' ? 'முகப்பு' : 'Dashboard'}</span>
        </button>
        <h2 className="text-sm font-bold font-display text-zinc-900 truncate">{title}</h2>
      </div>
    );

    if (mobileTab === 'dashboard') {
      const latestShipment = distAnalytics.factoryPurchases[0] || null;
      const totalDues = distAnalytics.factoryPendingAmount + distAnalytics.pendingCreditAmount;
      const moduleItems: {
        id: DistPage;
        title: string;
        meta: string;
        icon: typeof Store;
      }[] = [
        {
          id: 'shop',
          title: lang === 'ta' ? 'ஹோல்சேல் ஆர்டர்' : 'Wholesale Catalog',
          meta: `${activeProducts.length} SKUs`,
          icon: Store,
        },
        {
          id: 'orders',
          title: lang === 'ta' ? 'சரக்கு டிராக்' : 'Track Orders',
          meta: `${distAnalytics.factoryPurchases.length} dispatches`,
          icon: Truck,
        },
        {
          id: 'sales_desk',
          title: lang === 'ta' ? 'விற்பனை பில்லிங்' : 'B2B Sales Desk',
          meta: `${distAnalytics.allOutboundSales.length} bills`,
          icon: FileText,
        },
        {
          id: 'sub_distributors',
          title: t.distSubDistributorsTab,
          meta: `${approvedSubDists.length} shops · ${pendingSubDists.length} pend`,
          icon: Users,
        },
        {
          id: 'payments',
          title: lang === 'ta' ? 'பேமெண்ட் & GST' : 'Payments & GST',
          meta: totalDues > 0 ? `₹${totalDues.toLocaleString('en-IN')} due` : 'All settled',
          icon: Receipt,
        },
        {
          id: 'inventory',
          title: lang === 'ta' ? 'டிப்போ கையிருப்பு' : 'Depot Stock',
          meta: `${totalDepotStockPacks.toLocaleString('en-IN')} packs`,
          icon: Boxes,
        },
        {
          id: 'reports',
          title: lang === 'ta' ? 'விற்பனை ரிப்போர்ட்' : 'Reports & CSV',
          meta: lang === 'ta' ? 'லாப விவரம்' : 'P&L & Margin',
          icon: BarChart3,
        },
      ];

      return (
        <div className="space-y-4">
          {/* Clean Partner Status Header Card (Single Elevation, Zero Heavy Chrome) */}
          <div className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-3">
            <div className="flex items-start justify-between gap-2.5">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-zinc-500 truncate">
                  {activeDist?.businessType || 'Authorized Partner'} · {activeDist?.city}
                </p>
                <h2 className="text-base font-bold font-display text-zinc-900 truncate mt-0.5">
                  {activeDist?.businessName || activeDist?.name}
                </h2>
                <p className="text-[11px] font-mono text-zinc-500 mt-0.5">
                  GSTIN: {activeDist?.gstNumber || gstNumber} · {partnerDiscountPct}% Tier Off
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="min-h-[36px] px-2.5 text-[11px] font-semibold border border-zinc-200 rounded-xl text-zinc-700 hover:bg-zinc-50 shrink-0 cursor-pointer"
              >
                {lang === 'ta' ? 'மாற்று' : 'Switch'}
              </button>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setMobileTab('shop')}
                className={`flex-1 min-h-[42px] px-3 text-xs font-semibold text-white rounded-xl flex items-center justify-center gap-1.5 cursor-pointer ${theme.primaryBg}`}
              >
                <ShoppingBag className="w-4 h-4" />
                <span>{lang === 'ta' ? 'பல்க் ஆர்டர் செய்க' : 'Order Stock'}</span>
              </button>
              <button
                type="button"
                onClick={() => setMobileTab('sales_desk')}
                className="min-h-[42px] px-3.5 text-xs font-semibold border border-zinc-200 bg-[#F8F7F4] text-zinc-800 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <FileText className="w-4 h-4" />
                <span>{lang === 'ta' ? 'பில்' : 'New Bill'}</span>
              </button>
            </div>
          </div>

          {/* 2x2 Tabular KPI Summary */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setMobileTab('reports')}
              className="bg-white border border-zinc-200 rounded-2xl p-3.5 text-left active:bg-zinc-50 cursor-pointer"
            >
              <span className="text-[11px] text-zinc-500 block">{t.distRevenueBrought}</span>
              <span className={`text-base font-bold font-mono tabular-nums mt-1 block ${theme.primaryText}`}>
                ₹{distAnalytics.totalRevenueBrought.toLocaleString('en-IN')}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setMobileTab('orders')}
              className="bg-white border border-zinc-200 rounded-2xl p-3.5 text-left active:bg-zinc-50 cursor-pointer"
            >
              <span className="text-[11px] text-zinc-500 block">
                {lang === 'ta' ? 'தொழிற்சாலை ஆர்டர்' : 'Factory Orders'}
              </span>
              <span className="text-base font-bold font-mono tabular-nums text-zinc-900 mt-1 block">
                {distAnalytics.factoryPurchases.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setMobileTab('payments')}
              className="bg-white border border-zinc-200 rounded-2xl p-3.5 text-left active:bg-zinc-50 cursor-pointer"
            >
              <span className="text-[11px] text-zinc-500 block">
                {lang === 'ta' ? 'நிலுவை தொகை' : 'Pending Dues'}
              </span>
              <span className="text-base font-bold font-mono tabular-nums text-amber-700 mt-1 block">
                ₹{totalDues.toLocaleString('en-IN')}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setMobileTab('inventory')}
              className="bg-white border border-zinc-200 rounded-2xl p-3.5 text-left active:bg-zinc-50 cursor-pointer"
            >
              <span className="text-[11px] text-zinc-500 block">
                {lang === 'ta' ? 'டிப்போ ஸ்டாக்' : 'Depot Ready'}
              </span>
              <span className="text-base font-bold font-mono tabular-nums text-emerald-700 mt-1 block">
                {totalDepotStockPacks.toLocaleString('en-IN')}
              </span>
            </button>
          </div>

          {/* Native B2B Quick Tools Grid */}
          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-500 px-0.5">
              {lang === 'ta' ? 'பார்ட்னர் சேவைகள்' : 'Quick Actions'}
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              {moduleItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setMobileTab(item.id)}
                    className="bg-white border border-zinc-200 rounded-2xl p-3 text-left flex items-center gap-2.5 active:bg-zinc-50 min-h-[60px] cursor-pointer"
                  >
                    <span
                      className={`w-9 h-9 rounded-xl ${theme.softBg} ${theme.primaryText} flex items-center justify-center shrink-0`}
                    >
                      <Icon className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-zinc-900 leading-tight truncate">{item.title}</p>
                      <p className="text-[10px] font-mono text-zinc-500 mt-0.5 truncate">{item.meta}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Latest Factory Dispatch Card */}
          {latestShipment && (
            <div className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] text-zinc-500">
                    {lang === 'ta' ? 'சமீபத்திய சரக்கு நிலை' : 'Latest Factory Dispatch'}
                  </p>
                  <p className={`text-xs font-bold font-mono truncate ${theme.primaryText}`}>
                    Order #{latestShipment.orderNumber} ·{' '}
                    {latestShipment.trackingCode || `PP-TRK-${latestShipment.orderNumber}`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setTrackedOrderNumber(latestShipment.orderNumber);
                    setMobileTab('orders');
                  }}
                  className="min-h-[34px] px-3 text-[11px] font-semibold border border-zinc-200 rounded-xl hover:bg-zinc-50 cursor-pointer shrink-0"
                >
                  {lang === 'ta' ? 'டிராக்' : 'Track'}
                </button>
              </div>
              <div className="h-2 w-full bg-zinc-100 rounded-full overflow-hidden">
                <div
                  className={`h-full ${theme.primaryBg}`}
                  style={{ width: `${STAGE_META[latestShipment.status].pct}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-zinc-600">
                <span>
                  {lang === 'ta' ? STAGE_META[latestShipment.status].ta : STAGE_META[latestShipment.status].en}
                </span>
                <span className="font-mono tabular-nums font-bold text-zinc-900">
                  ₹{latestShipment.totalAmount.toLocaleString('en-IN')}
                </span>
              </div>
            </div>
          )}

          {/* Active Wholesale Coupons */}
          {distributorOffers.length > 0 && (
            <div className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-zinc-900 font-display">
                  {lang === 'ta' ? 'டிஸ்ட்ரிபியூட்டர் கூப்பன்கள்' : 'Wholesale Coupons'}
                </h4>
                <span className="text-[11px] font-mono text-emerald-700 font-semibold">
                  +{partnerDiscountPct}% Partner
                </span>
              </div>
              <div className="space-y-2">
                {distributorOffers.slice(0, 3).map((off) => (
                  <div
                    key={off.id}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#F8F7F4] border border-zinc-200/80 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-mono font-bold text-zinc-900">{off.code}</p>
                      <p className="text-[11px] text-zinc-500 truncate">
                        {lang === 'ta' ? off.titleTa : off.titleEn}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        handleApplyDistCoupon(off.code);
                        setMobileTab('shop');
                      }}
                      className={`min-h-[34px] px-2.5 text-[11px] font-semibold text-white rounded-lg shrink-0 cursor-pointer ${theme.primaryBg}`}
                    >
                      {off.discountType === 'percent' ? `${off.discountValue}% OFF` : `₹${off.discountValue}`}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      );
    }

    if (mobileTab === 'shop') {
      return (
        <div className="space-y-3.5 pb-14">
          {mobileSubHeader(t.distWholesaleTab)}

          {/* Compact Partner Tier Strip */}
          <div className="bg-white border border-zinc-200 rounded-2xl p-3 flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <span className={`w-8 h-8 rounded-xl ${theme.softBg} ${theme.primaryText} flex items-center justify-center shrink-0`}>
                <BadgePercent className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <p className="font-semibold text-zinc-900 truncate">
                  {partnerDiscountPct}% Partner Tier {volumeBonusPct > 0 ? `+ ${volumeBonusPct}% Slab` : ''}
                </p>
                <p className="text-[10px] font-mono text-zinc-500 truncate">
                  {distributorOffers[0] ? `Code: ${distributorOffers[0].code}` : 'MOQ wholesale pricing'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMobileTab('cart')}
              className="text-[11px] font-mono font-bold text-zinc-800 shrink-0 underline cursor-pointer"
            >
              {wholesalePacksCount} packs
            </button>
          </div>

          {/* Search Input */}
          <div className="relative">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={lang === 'ta' ? 'ஹோல்சேல் SKU / பெயர் தேடுக...' : 'Search SKU or scent...'}
              className="w-full h-11 pl-9 pr-3 text-xs bg-white border border-zinc-200 rounded-xl"
            />
          </div>

          {/* Horizontal Scrollable Category Filter Bar */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedCatId('all')}
              className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                selectedCatId === 'all'
                  ? `${theme.primaryBg} text-white border-transparent`
                  : 'bg-white border-zinc-200 text-zinc-700'
              }`}
            >
              {lang === 'ta' ? 'அனைத்தும்' : 'All'} ({activeProducts.length})
            </button>
            {activeCategories.map((cat) => {
              const active = selectedCatId === cat.id;
              const count = activeProducts.filter((p) => matchesProductCategory(p, cat.id, activeCategories)).length;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCatId(cat.id)}
                  className={`min-h-[38px] px-2.5 pr-3 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 flex items-center gap-2 cursor-pointer border transition-colors ${
                    active
                      ? `${theme.primaryBg} text-white border-transparent`
                      : 'bg-white border-zinc-200 text-zinc-700'
                  }`}
                >
                  <span className="w-6 h-6 rounded-lg overflow-hidden shrink-0 bg-[#EFECE6]">
                    <ProductVisual image={cat.image} alt={cat.nameEn} className="w-full h-full" />
                  </span>
                  <span>
                    {lang === 'ta' ? cat.nameTa : cat.nameEn} ({count})
                  </span>
                </button>
              );
            })}
          </div>

          {/* Clean Mobile Wholesale SKU Cards */}
          <div className="space-y-3">
            {filteredProducts.map((prod) => {
              const qty = wholesaleCart[prod.id] || 0;
              const margin = prod.retailPrice - prod.wholesalePrice;
              const marginPct = Math.round((margin / prod.retailPrice) * 100);
              const belowMoq = qty > 0 && qty < prod.minWholesaleQty;
              return (
                <div
                  key={prod.id}
                  className="bg-white border border-zinc-200 rounded-2xl p-3 space-y-2.5"
                >
                  <div className="flex gap-3">
                    <div className="w-20 h-20 rounded-xl overflow-hidden shrink-0 bg-[#EFECE6]">
                      <ProductVisual image={prod.image} alt={prod.nameEn} className="w-full h-full" />
                    </div>
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center justify-between gap-1 text-[10px] font-mono text-zinc-500">
                        <span>{prod.sku}</span>
                        <span className="font-semibold text-amber-800">MOQ {prod.minWholesaleQty}</span>
                      </div>
                      <h3 className="text-sm font-semibold text-zinc-900 leading-snug line-clamp-2">
                        {lang === 'ta' ? prod.nameTa : prod.nameEn}
                      </h3>
                      <p className="text-[11px] text-zinc-500">
                        {prod.packWeight} · Stock: {prod.stockPacks}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 py-2 border-y border-zinc-100 text-xs">
                    <div>
                      <span className="text-zinc-500 block text-[10px]">{t.wholesalePriceLabel}</span>
                      <span className={`font-mono tabular-nums font-bold ${theme.primaryText}`}>
                        ₹{prod.wholesalePrice}
                      </span>
                    </div>
                    <div>
                      <span className="text-zinc-500 block text-[10px]">{t.retailPriceLabel}</span>
                      <span className="font-mono tabular-nums text-zinc-700">₹{prod.retailPrice}</span>
                    </div>
                    <div>
                      <span className="text-zinc-500 block text-[10px]">Margin</span>
                      <span className="font-mono tabular-nums text-emerald-700 font-semibold">
                        +₹{margin} ({marginPct}%)
                      </span>
                    </div>
                  </div>

                  {belowMoq && (
                    <div className="flex items-center justify-between text-[11px] text-rose-700 bg-rose-50 px-2.5 py-1.5 rounded-xl">
                      <span>Min Order Qty is {prod.minWholesaleQty}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setWholesaleCart((p) => ({ ...p, [prod.id]: prod.minWholesaleQty }))
                        }
                        className="font-semibold underline cursor-pointer"
                      >
                        Set {prod.minWholesaleQty}
                      </button>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setWholesaleCart((p) => ({
                            ...p,
                            [prod.id]: Math.max(0, (p[prod.id] || 0) - prod.minWholesaleQty),
                          }))
                        }
                        className="min-h-[38px] px-2.5 text-xs font-mono border border-zinc-300 rounded-xl cursor-pointer active:bg-zinc-100"
                      >
                        -{prod.minWholesaleQty}
                      </button>
                      <input
                        type="number"
                        min={0}
                        value={qty}
                        onChange={(e) =>
                          setWholesaleCart((p) => ({
                            ...p,
                            [prod.id]: Math.max(0, Number(e.target.value)),
                          }))
                        }
                        className="w-14 h-[38px] px-1 text-center text-xs font-mono font-bold border border-zinc-300 rounded-xl"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setWholesaleCart((p) => ({
                            ...p,
                            [prod.id]: (p[prod.id] || 0) + prod.minWholesaleQty,
                          }))
                        }
                        className={`min-h-[38px] px-2.5 text-xs font-mono text-white rounded-xl cursor-pointer ${theme.primaryBg}`}
                      >
                        +{prod.minWholesaleQty}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setWholesaleCart((p) => ({ ...p, [prod.id]: (p[prod.id] || 0) + 100 }))
                        }
                        className="min-h-[38px] px-2 text-[11px] font-mono border border-zinc-300 rounded-xl hover:bg-zinc-50 cursor-pointer"
                      >
                        +100
                      </button>
                    </div>
                    <span className="text-xs font-mono font-bold tabular-nums text-zinc-900">
                      ₹{(qty * prod.wholesalePrice).toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    if (mobileTab === 'orders') {
      const mobileOrderList =
        orderBookTab === 'subdist_orders' ? filteredSubDistOrders : filteredFactoryOrders;
      return (
        <div className="space-y-3.5">
          {mobileSubHeader(t.distOrdersTab)}

          <div className="grid grid-cols-2 gap-1.5 p-1 bg-zinc-100 rounded-xl">
            <button
              type="button"
              onClick={() => setOrderBookTab('factory_purchases')}
              className={`min-h-[38px] px-2 text-[11px] font-semibold rounded-lg cursor-pointer ${
                orderBookTab === 'factory_purchases' ? 'bg-white text-zinc-900 shadow-xs' : 'text-zinc-600'
              }`}
            >
              {lang === 'ta' ? 'ஃபேக்டரி கொள்முதல்' : 'From Mfg'} ({distAnalytics.factoryPurchases.length})
            </button>
            <button
              type="button"
              onClick={() => setOrderBookTab('subdist_orders')}
              className={`min-h-[38px] px-2 text-[11px] font-semibold rounded-lg cursor-pointer ${
                orderBookTab === 'subdist_orders' ? 'bg-white text-zinc-900 shadow-xs' : 'text-zinc-600'
              }`}
            >
              {lang === 'ta' ? 'சப்-டிஸ்ட் ஆர்டர்கள்' : 'Sub-Dist Orders'} ({distAnalytics.mySubDistSales.length})
            </button>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={orderTrackInput}
                onChange={(e) => setOrderTrackInput(e.target.value)}
                placeholder={lang === 'ta' ? 'ஆர்டர் # / கடை பெயர்...' : 'Order # or buyer...'}
                className="w-full h-11 pl-9 pr-3 text-xs font-mono bg-white border border-zinc-200 rounded-xl"
              />
            </div>
            <button
              type="button"
              onClick={() => setMobileTab(orderBookTab === 'subdist_orders' ? 'sales_desk' : 'shop')}
              className={`h-11 px-3.5 text-xs font-semibold text-white rounded-xl cursor-pointer shrink-0 ${theme.primaryBg}`}
            >
              + {orderBookTab === 'subdist_orders' ? (lang === 'ta' ? 'பில்' : 'Bill') : lang === 'ta' ? 'ஆர்டர்' : 'Order'}
            </button>
          </div>

          {trackedFactoryOrder && (
            <div className={`p-3.5 rounded-2xl border ${theme.softBorder} ${theme.softBg} space-y-3`}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className={`text-xs font-mono font-bold ${theme.primaryText}`}>
                    Order #{trackedFactoryOrder.orderNumber} ·{' '}
                    {trackedFactoryOrder.channel === 'distributor_to_subdistributor'
                      ? `To ${trackedFactoryOrder.buyerName}`
                      : `From ${trackedFactoryOrder.sellerName}`}
                  </span>
                  <p className="text-[11px] text-zinc-600 mt-0.5">
                    {trackedFactoryOrder.courierPartner || 'Pooja Freight Logistics'}
                    {trackedFactoryOrder.estimatedDelivery ? ` · ETA: ${trackedFactoryOrder.estimatedDelivery}` : ''}
                  </p>
                </div>
                <span className="text-xs font-mono font-bold tabular-nums text-zinc-900">
                  ₹{trackedFactoryOrder.totalAmount.toLocaleString('en-IN')}
                </span>
              </div>

              <div className="h-2 w-full bg-white rounded-full overflow-hidden border border-zinc-200">
                <div
                  className={`h-full ${theme.primaryBg} transition-all`}
                  style={{ width: `${STAGE_META[trackedFactoryOrder.status].pct}%` }}
                />
              </div>

              <div className="space-y-1.5">
                {trackedFactoryOrder.timeline.map((step) => (
                  <div
                    key={step.stage}
                    className={`p-2 rounded-xl border text-[11px] flex items-center justify-between ${
                      step.completed ? 'bg-white border-emerald-300 text-zinc-900' : 'bg-white/60 border-zinc-200 text-zinc-400'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 font-medium">
                      <CheckCircle2
                        className={`w-3.5 h-3.5 shrink-0 ${step.completed ? 'text-emerald-600' : 'text-zinc-300'}`}
                      />
                      {lang === 'ta' ? step.labelTa : step.labelEn}
                    </span>
                    <span className="font-mono text-[10px]">{step.timestamp}</span>
                  </div>
                ))}
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => downloadWholesaleInvoiceHtml(trackedFactoryOrder, activeDist?.gstNumber || '')}
                  className="flex-1 min-h-[38px] text-xs font-semibold bg-white border border-zinc-300 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  {lang === 'ta' ? 'இன்வாய்ஸ்' : 'Invoice'}
                </button>
                {trackedFactoryOrder.status !== 'home_delivered' && (
                  <button
                    type="button"
                    onClick={() => onUpdateOrderStage(trackedFactoryOrder.orderNumber, 'home_delivered')}
                    className="flex-1 min-h-[38px] text-xs font-semibold bg-emerald-700 text-white rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <PackageCheck className="w-3.5 h-3.5" />
                    {trackedFactoryOrder.channel === 'distributor_to_subdistributor'
                      ? lang === 'ta'
                        ? 'சப்ளை முடிந்தது'
                        : 'Mark Delivered'
                      : lang === 'ta'
                        ? 'பெறப்பட்டது'
                        : 'Mark Received'}
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="space-y-2.5">
            {mobileOrderList.length === 0 ? (
              <div className="bg-white border border-zinc-200 rounded-2xl p-6 text-center text-xs text-zinc-500">
                No orders in this category yet.
              </div>
            ) : (
              mobileOrderList.map((ord) => {
                const stage = STAGE_META[ord.status];
                const isSubOrder = ord.channel === 'distributor_to_subdistributor';
                return (
                  <div key={ord.id} className="bg-white border border-zinc-200 rounded-2xl p-3.5 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className={`text-xs font-mono font-bold ${theme.primaryText}`}>
                          Order #{ord.orderNumber} · {isSubOrder ? ord.buyerName : ord.sellerName}
                        </span>
                        <p className="text-[11px] text-zinc-500 mt-0.5 line-clamp-2">
                          {ord.items
                            .map((i) => `${lang === 'ta' ? i.productNameTa : i.productNameEn} × ${i.qty}`)
                            .join(' · ')}
                        </p>
                      </div>
                      <span className="text-sm font-mono font-bold tabular-nums text-zinc-900 shrink-0">
                        ₹{ord.totalAmount.toLocaleString('en-IN')}
                      </span>
                    </div>

                    <div className="flex justify-between text-[11px] text-zinc-600">
                      <span>
                        {lang === 'ta' ? stage.ta : stage.en} · {ord.paymentStatus}
                      </span>
                      <span className="font-mono">{stage.pct}%</span>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5 pt-1 border-t border-zinc-100">
                      <button
                        type="button"
                        onClick={() => setTrackedOrderNumber(ord.orderNumber)}
                        className="min-h-[36px] text-[11px] font-semibold border border-zinc-200 rounded-xl cursor-pointer"
                      >
                        {t.trackOrder}
                      </button>
                      <button
                        type="button"
                        onClick={() => setInvoiceModalOrder(ord)}
                        className="min-h-[36px] text-[11px] font-semibold border border-zinc-200 rounded-xl flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Receipt className="w-3 h-3" />
                        {lang === 'ta' ? 'பில்' : 'Invoice'}
                      </button>
                      {isSubOrder ? (
                        ord.status !== 'home_delivered' ? (
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateOrderStage(
                                ord.orderNumber,
                                ord.status === 'order_placed'
                                  ? 'packed'
                                  : ord.status === 'packed' || ord.status === 'manufacturing_qc'
                                    ? 'out_for_delivery'
                                    : 'home_delivered'
                              )
                            }
                            className={`min-h-[36px] text-[11px] font-semibold text-white rounded-xl cursor-pointer ${theme.primaryBg}`}
                          >
                            {lang === 'ta' ? 'அனுப்பு' : 'Dispatch'}
                          </button>
                        ) : ord.paymentStatus === 'Pending' ? (
                          <button
                            type="button"
                            onClick={() => onMarkOrderPaid(ord.orderNumber, `COL-${ord.orderNumber}`)}
                            className="min-h-[36px] text-[11px] font-semibold bg-emerald-700 text-white rounded-xl cursor-pointer"
                          >
                            Collect
                          </button>
                        ) : (
                          <span className="min-h-[36px] text-[11px] font-semibold text-emerald-700 flex items-center justify-center">
                            Settled
                          </span>
                        )
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleReorderFactoryOrder(ord)}
                          className="min-h-[36px] text-[11px] font-semibold border border-zinc-200 rounded-xl flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          {t.reorder}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      );
    }

    if (mobileTab === 'payments') {
      return (
        <div className="space-y-3.5">
          {mobileSubHeader(t.distPaymentsTab)}

          <div className="grid grid-cols-2 gap-2.5">
            <div className="bg-white border border-zinc-200 rounded-2xl p-3">
              <p className="text-[11px] text-zinc-500">{lang === 'ta' ? 'ஃபேக்டரிக்கு செலுத்தியது' : 'Paid to Mfg'}</p>
              <p className="text-base font-bold font-mono tabular-nums text-zinc-900 mt-0.5">
                ₹{distAnalytics.factoryPaidAmount.toLocaleString('en-IN')}
              </p>
              <p className="text-[10px] font-mono text-amber-700">
                Due: ₹{distAnalytics.factoryPendingAmount.toLocaleString('en-IN')}
              </p>
            </div>
            <div className="bg-white border border-emerald-200 rounded-2xl p-3">
              <p className="text-[11px] text-emerald-800">{lang === 'ta' ? 'சப்-டிஸ்ட் வசூல்' : 'Sub-Dist Collected'}</p>
              <p className="text-base font-bold font-mono tabular-nums text-emerald-700 mt-0.5">
                ₹{distAnalytics.subDistCollectedAmount.toLocaleString('en-IN')}
              </p>
              <p className="text-[10px] font-mono text-amber-700">
                Due: ₹{distAnalytics.pendingCreditAmount.toLocaleString('en-IN')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'factory', label: 'Mfg Invoices' },
                { id: 'outbound', label: 'Sub-Dist Bills' },
                { id: 'pending', label: 'Pending' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setPaymentFilter(f.id)}
                className={`min-h-[36px] px-3 text-xs font-semibold rounded-xl border whitespace-nowrap shrink-0 cursor-pointer ${
                  paymentFilter === f.id
                    ? `${theme.primaryBg} text-white border-transparent`
                    : 'bg-white border-zinc-200 text-zinc-700'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="space-y-2.5">
            {filteredPaymentOrders.map((ord) => {
              const isFactory = ord.channel === 'manufacturer_to_distributor';
              return (
                <div key={ord.id} className="bg-white border border-zinc-200 rounded-2xl p-3.5 space-y-2.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className={`font-mono font-bold ${theme.primaryText}`}>#{ord.orderNumber}</span>
                        <span
                          className={`text-[10px] font-semibold ${
                            ord.paymentStatus === 'Paid' ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {ord.paymentStatus}
                        </span>
                      </div>
                      <p className="font-semibold text-zinc-900 truncate mt-0.5">
                        {isFactory ? 'Factory Purchase' : `Sale to ${ord.buyerName}`}
                      </p>
                      <p className="text-[11px] font-mono text-zinc-500">
                        {ord.paymentMethod}
                        {ord.paymentRef ? ` · ${ord.paymentRef}` : ''} ·{' '}
                        {new Date(ord.createdAt).toLocaleDateString('en-IN')}
                      </p>
                    </div>
                    <span className="text-sm font-mono font-bold tabular-nums text-zinc-900 shrink-0">
                      ₹{ord.totalAmount.toLocaleString('en-IN')}
                    </span>
                  </div>

                  {ord.paymentStatus === 'Pending' && (
                    <div className="flex items-center gap-2 pt-1">
                      <input
                        type="text"
                        placeholder="UTR / Ref"
                        value={paymentRefDrafts[ord.id] || ''}
                        onChange={(e) => setPaymentRefDrafts((p) => ({ ...p, [ord.id]: e.target.value }))}
                        className="flex-1 min-h-[38px] px-2.5 text-xs font-mono border border-zinc-300 rounded-xl"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          onMarkOrderPaid(
                            ord.orderNumber,
                            paymentRefDrafts[ord.id]?.trim() || `UTR-${ord.orderNumber}`
                          )
                        }
                        className="min-h-[38px] px-3 text-xs font-semibold bg-emerald-700 text-white rounded-xl cursor-pointer shrink-0"
                      >
                        {isFactory ? 'Pay Due' : 'Collect'}
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => downloadWholesaleInvoiceHtml(ord, activeDist?.gstNumber || '')}
                    className="w-full min-h-[36px] text-xs font-semibold border border-zinc-200 rounded-xl flex items-center justify-center gap-1.5 hover:bg-zinc-50 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download Invoice
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    if (mobileTab === 'sales_desk') {
      return (
        <div className="space-y-3.5">
          {mobileSubHeader(t.distSalesDeskTab)}

          <div className={`p-3 rounded-2xl border ${theme.softBorder} ${theme.softBg} text-xs space-y-1`}>
            <p className="font-bold text-zinc-900">
              {t.sellToSubDistributor} · {lang === 'ta' ? 'ஹோல்சேல் பில்லிங்' : 'Wholesale Billing Only'}
            </p>
            <p className="text-[11px] text-zinc-600">
              {lang === 'ta'
                ? 'டிஸ்ட்ரிபியூட்டர்கள் சப்-டிஸ்ட்ரிபியூட்டர்கள் & கடைகளுக்கு மட்டுமே ஹோல்சேல் விலையில் விற்பனை செய்ய முடியும்.'
                : 'Distributors supply wholesale exclusively to approved Sub-Distributors, Supermarkets & Retail Shops.'}
            </p>
          </div>

          {lastCreatedInvoice && (
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-300 space-y-2 text-xs">
              <div className="flex items-center gap-2 text-emerald-900 font-semibold">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>
                  Invoice #{lastCreatedInvoice.orderNumber} · ₹
                  {lastCreatedInvoice.totalAmount.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => downloadWholesaleInvoiceHtml(lastCreatedInvoice, activeDist?.gstNumber || '')}
                  className="flex-1 min-h-[36px] text-xs font-semibold bg-white border border-emerald-300 rounded-xl flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Invoice
                </button>
                <button
                  type="button"
                  onClick={() => setInvoiceModalOrder(lastCreatedInvoice)}
                  className="flex-1 min-h-[36px] text-xs font-semibold bg-white border border-emerald-300 rounded-xl flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print
                </button>
              </div>
            </div>
          )}

          <form onSubmit={handleRecordDistributorSale} className="space-y-3.5">
            <div className="space-y-2">
              {activeProducts.map((prod) => {
                const rate = prod.wholesalePrice;
                const qty = saleItems[prod.id] || 0;
                return (
                  <div
                    key={prod.id}
                    className="bg-white border border-zinc-200 rounded-2xl p-3 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-zinc-900 truncate">
                        {lang === 'ta' ? prod.nameTa : prod.nameEn}
                      </p>
                      <p className="text-[11px] font-mono text-zinc-500">Wholesale: ₹{rate}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setSaleItems((p) => ({ ...p, [prod.id]: Math.max(0, (p[prod.id] || 0) - 5) }))
                        }
                        className="w-8 h-8 rounded-lg border border-zinc-300 flex items-center justify-center cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <input
                        type="number"
                        min={0}
                        value={qty}
                        onChange={(e) =>
                          setSaleItems((p) => ({ ...p, [prod.id]: Math.max(0, Number(e.target.value)) }))
                        }
                        className="w-12 h-8 text-center text-xs font-mono font-bold border border-zinc-300 rounded-lg"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setSaleItems((p) => ({ ...p, [prod.id]: (p[prod.id] || 0) + 5 }))
                        }
                        className={`w-8 h-8 rounded-lg text-white flex items-center justify-center cursor-pointer ${theme.primaryBg}`}
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-zinc-900">
                  {lang === 'ta' ? 'சப்-டிஸ்ட்ரிபியூட்டர் / கடை தேர்வு' : 'Select Approved Sub-Distributor / Shop'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setAddSubDistOpen(true);
                    setMobileTab('sub_distributors');
                  }}
                  className={`text-[11px] font-semibold cursor-pointer ${theme.primaryText}`}
                >
                  + {lang === 'ta' ? 'புதிய கடை' : 'Add Shop'}
                </button>
              </div>
              <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                {approvedSubDists.map((shop) => {
                  const selected = saleBuyerId === shop.id;
                  return (
                    <button
                      key={shop.id}
                      type="button"
                      onClick={() => selectSubDistForSale(shop)}
                      className={`min-h-[34px] px-2.5 text-[11px] rounded-lg whitespace-nowrap shrink-0 border cursor-pointer ${
                        selected
                          ? `${theme.primaryBg} text-white border-transparent font-semibold`
                          : 'bg-[#F8F7F4] border-zinc-200 text-zinc-800'
                      }`}
                    >
                      {(shop.businessName || shop.name).split(' ').slice(0, 3).join(' ')}
                    </button>
                  );
                })}
              </div>
              <input
                required
                type="text"
                value={saleBuyerName}
                onChange={(e) => {
                  setSaleBuyerId('');
                  setSaleBuyerName(e.target.value);
                }}
                placeholder={lang === 'ta' ? 'கடை / சப்-டிஸ்ட்ரிபியூட்டர் பெயர்' : 'Shop / Sub-Distributor Name'}
                className="w-full h-10 px-3 text-xs border border-zinc-300 rounded-xl"
              />
              <input
                required
                type="tel"
                value={saleBuyerPhone}
                onChange={(e) => setSaleBuyerPhone(e.target.value)}
                placeholder="Phone"
                className="w-full h-10 px-3 text-xs border border-zinc-300 rounded-xl"
              />
              <input
                required
                type="text"
                value={saleBuyerAddress}
                onChange={(e) => setSaleBuyerAddress(e.target.value)}
                placeholder="Shop / Office Delivery Address"
                className="w-full h-10 px-3 text-xs border border-zinc-300 rounded-xl"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={salePaymentMode}
                  onChange={(e) =>
                    setSalePaymentMode(
                      e.target.value as 'UPI' | 'Cash on Delivery' | 'Bank Transfer' | 'Credit 15 Days'
                    )
                  }
                  className="h-10 px-2.5 text-xs border border-zinc-300 rounded-xl bg-white"
                >
                  <option value="Credit 15 Days">Credit 15 Days</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="UPI">UPI</option>
                  <option value="Cash on Delivery">Cash</option>
                </select>
                <select
                  value={saleDiscountPct}
                  onChange={(e) => setSaleDiscountPct(Number(e.target.value))}
                  className="h-10 px-2.5 text-xs border border-zinc-300 rounded-xl bg-white"
                >
                  <option value={0}>0% Disc</option>
                  <option value={5}>5% Trade Off</option>
                  <option value={10}>10% Bulk Off</option>
                </select>
              </div>

              <div className="pt-2 border-t border-zinc-100 space-y-1 text-xs">
                <div className="flex justify-between text-zinc-600">
                  <span>Estimated Trade Margin</span>
                  <span className="font-mono font-semibold text-emerald-700">
                    +₹{saleEstProfit.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between items-center pt-1">
                  <span className="font-semibold text-zinc-800">Wholesale Invoice Total</span>
                  <span className={`text-lg font-bold font-mono tabular-nums ${theme.primaryText}`}>
                    ₹{saleTotal.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || saleTotal === 0}
                className={`w-full h-11 text-white text-xs font-semibold rounded-xl cursor-pointer disabled:opacity-50 ${theme.primaryBg}`}
              >
                {submitting ? '...' : lang === 'ta' ? 'ஹோல்சேல் பில் உருவாக்கு' : 'Confirm Sub-Distributor Invoice'}
              </button>
            </div>
          </form>
        </div>
      );
    }

    if (mobileTab === 'sub_distributors') {
      return (
        <div className="space-y-3.5">
          {mobileSubHeader(t.distSubDistributorsTab)}

          <div className="flex items-center justify-between gap-2 bg-white border border-zinc-200 rounded-2xl p-3.5 text-xs">
            <div>
              <p className="font-bold text-zinc-900">
                {approvedSubDists.length} {lang === 'ta' ? 'அங்கீகரிக்கப்பட்ட கடைகள்' : 'Approved Shops'}
              </p>
              <p className="text-[11px] text-zinc-500">
                {pendingSubDists.length} {lang === 'ta' ? 'ஒப்புதல் நிலுவையில்' : 'pending approval'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAddSubDistOpen((v) => !v)}
              className={`min-h-[38px] px-3 text-xs font-semibold text-white rounded-xl cursor-pointer ${theme.primaryBg}`}
            >
              {addSubDistOpen ? (lang === 'ta' ? 'மூடு' : 'Close') : `+ ${lang === 'ta' ? 'சேர்க்க' : 'Add Shop'}`}
            </button>
          </div>

          {subDistMsg && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 font-medium">
              {subDistMsg}
            </div>
          )}

          {addSubDistOpen && (
            <form onSubmit={handleAddSubDistributor} className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-2.5 text-xs">
              <h3 className="font-bold text-zinc-900">
                {lang === 'ta' ? 'புதிய சப்-டிஸ்ட்ரிபியூட்டர் / கடை சேர்க்க' : 'Onboard Sub-Distributor / Retail Shop'}
              </h3>
              <input
                required
                value={newSubDistForm.businessName}
                onChange={(e) => setNewSubDistForm((p) => ({ ...p, businessName: e.target.value }))}
                placeholder="Shop / Supermarket Name *"
                className="w-full h-10 px-3 border border-zinc-300 rounded-xl"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={newSubDistForm.businessType}
                  onChange={(e) => setNewSubDistForm((p) => ({ ...p, businessType: e.target.value }))}
                  className="h-10 px-2.5 border border-zinc-300 rounded-xl bg-white"
                >
                  <option value="Retail Pooja Store">Retail Pooja Store</option>
                  <option value="Supermarket">Supermarket</option>
                  <option value="Sub-Distributor Wholesale">Sub-Distributor Wholesale</option>
                  <option value="General Provision Store">General Provision Store</option>
                </select>
                <input
                  value={newSubDistForm.name}
                  onChange={(e) => setNewSubDistForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Owner Name"
                  className="h-10 px-3 border border-zinc-300 rounded-xl"
                />
                <input
                  required
                  type="tel"
                  value={newSubDistForm.phone}
                  onChange={(e) => setNewSubDistForm((p) => ({ ...p, phone: e.target.value }))}
                  placeholder="Phone *"
                  className="h-10 px-3 border border-zinc-300 rounded-xl"
                />
                <input
                  value={newSubDistForm.city}
                  onChange={(e) => setNewSubDistForm((p) => ({ ...p, city: e.target.value }))}
                  placeholder="City"
                  className="h-10 px-3 border border-zinc-300 rounded-xl"
                />
              </div>
              <input
                value={newSubDistForm.address}
                onChange={(e) => setNewSubDistForm((p) => ({ ...p, address: e.target.value }))}
                placeholder="Shop / Office Address"
                className="w-full h-10 px-3 border border-zinc-300 rounded-xl"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={newSubDistForm.gstNumber}
                  onChange={(e) => setNewSubDistForm((p) => ({ ...p, gstNumber: e.target.value }))}
                  placeholder="GSTIN (Optional)"
                  className="h-10 px-3 border border-zinc-300 rounded-xl font-mono"
                />
                <input
                  value={newSubDistForm.tradeLicenseNo}
                  onChange={(e) => setNewSubDistForm((p) => ({ ...p, tradeLicenseNo: e.target.value }))}
                  placeholder="Shop License No."
                  className="h-10 px-3 border border-zinc-300 rounded-xl font-mono"
                />
              </div>
              <button
                type="submit"
                className={`w-full h-10 text-white font-semibold rounded-xl cursor-pointer ${theme.primaryBg}`}
              >
                {lang === 'ta' ? 'கடையை சேர்த்து அங்கீகரி' : 'Save & Approve Sub-Distributor'}
              </button>
            </form>
          )}

          {pendingSubDists.length > 0 && (
            <div className="space-y-2.5">
              <h3 className="text-xs font-bold text-indigo-900 uppercase tracking-wide px-0.5">
                {lang === 'ta' ? 'ஒப்புதல் காத்திருப்போர்' : 'Pending Approval Requests'} ({pendingSubDists.length})
              </h3>
              {pendingSubDists.map((u) => (
                <div key={u.id} className="bg-indigo-50/70 border border-indigo-200 rounded-2xl p-3.5 space-y-2 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-zinc-900">{u.businessName || u.name}</p>
                      <p className="text-[11px] text-indigo-900">
                        {u.businessType || 'Retail Shop'} · {u.city}
                      </p>
                    </div>
                    <span className="text-[11px] font-semibold text-indigo-800">{t.pendingApproval}</span>
                  </div>
                  <p className="text-[11px] text-zinc-700">
                    {u.name} · {u.phone} {u.email ? `· ${u.email}` : ''}
                  </p>
                  <p className="text-[11px] text-zinc-600">{u.address}</p>
                  <p className="text-[11px] font-mono text-zinc-600">
                    GSTIN: {u.gstNumber || 'Unregistered'} · Lic: {u.tradeLicenseNo || 'N/A'}
                  </p>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onVerifyUser(u.id, 'approve')}
                      className="flex-1 min-h-[38px] bg-emerald-700 text-white font-semibold rounded-xl cursor-pointer"
                    >
                      {lang === 'ta' ? 'சரிபார்த்து ஏற்றுக்கொள்' : 'Approve Shop'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onVerifyUser(u.id, 'reject', subDistRejectDrafts[u.id] || 'Incomplete shop verification')
                      }
                      className="min-h-[38px] px-3 bg-white border border-rose-300 text-rose-700 font-semibold rounded-xl cursor-pointer"
                    >
                      {lang === 'ta' ? 'நிராகரி' : 'Reject'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-2.5">
            <h3 className="text-xs font-bold text-zinc-700 uppercase tracking-wide px-0.5">
              {lang === 'ta' ? 'அங்கீகரிக்கப்பட்ட சப்-டிஸ்ட்ரிபியூட்டர்கள் & கடைகள்' : 'Approved Network Shops'}
            </h3>
            {approvedSubDists.map((u) => {
              const shopOrders = distAnalytics.mySubDistSales.filter(
                (o) => o.buyerId === u.id || o.buyerName === (u.businessName || u.name)
              );
              const spent = shopOrders.reduce((s, o) => s + o.totalAmount, 0);
              const due = shopOrders.filter((o) => o.paymentStatus === 'Pending').reduce((s, o) => s + o.totalAmount, 0);
              return (
                <div key={u.id} className="bg-white border border-zinc-200 rounded-2xl p-3.5 space-y-2 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-bold text-zinc-900 truncate">{u.businessName || u.name}</p>
                      <p className="text-[11px] text-zinc-500">
                        {u.businessType || 'Retail Shop'} · {u.city}
                      </p>
                    </div>
                    <span className="text-[11px] font-semibold text-emerald-700 shrink-0">Approved</span>
                  </div>
                  <p className="text-[11px] text-zinc-600">
                    {u.name} · {u.phone}
                  </p>
                  <p className="text-[11px] text-zinc-500">{u.address}</p>
                  <div className="flex items-center justify-between pt-2 border-t border-zinc-100 font-mono text-[11px]">
                    <span>
                      Orders: {shopOrders.length} · ₹{spent.toLocaleString('en-IN')}
                    </span>
                    {due > 0 && <span className="text-amber-700 font-bold">Due ₹{due.toLocaleString('en-IN')}</span>}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      selectSubDistForSale(u);
                      setMobileTab('sales_desk');
                    }}
                    className={`w-full min-h-[38px] text-white font-semibold rounded-xl cursor-pointer ${theme.primaryBg}`}
                  >
                    {lang === 'ta' ? 'ஹோல்சேல் பில் போடு' : 'Bill Wholesale Order'}
                  </button>
                </div>
              );
            })}
            {rejectedSubDists.length > 0 && (
              <p className="text-[11px] text-zinc-500 px-1">
                {rejectedSubDists.length} rejected application(s) archived.
              </p>
            )}
          </div>
        </div>
      );
    }

    if (mobileTab === 'inventory') {
      return (
        <div className="space-y-3.5">
          {mobileSubHeader(t.distInventoryTab)}

          <div className="space-y-2.5">
            {distAnalytics.skuInventory.map(({ prod, bought, sold, onHand }) => (
              <div key={prod.id} className="bg-white border border-zinc-200 rounded-2xl p-3.5 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-zinc-900 truncate">
                      {lang === 'ta' ? prod.nameTa : prod.nameEn}
                    </p>
                    <p className="text-[11px] font-mono text-zinc-500">
                      {prod.sku} · MOQ {prod.minWholesaleQty}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setWholesaleCart((prev) => ({
                        ...prev,
                        [prod.id]: Math.max(prod.minWholesaleQty, (prev[prod.id] || 0) + prod.minWholesaleQty),
                      }));
                      setMobileTab('cart');
                    }}
                    className={`min-h-[34px] px-2.5 text-[11px] font-semibold text-white rounded-xl cursor-pointer shrink-0 ${theme.primaryBg}`}
                  >
                    +{prod.minWholesaleQty} Restock
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-zinc-100 text-xs">
                  <div>
                    <span className="text-[10px] text-zinc-500 block">Bought</span>
                    <span className="font-mono font-semibold tabular-nums">{bought}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-zinc-500 block">Sold</span>
                    <span className="font-mono font-semibold tabular-nums">{sold}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-zinc-500 block">On Hand</span>
                    <span
                      className={`font-mono font-bold tabular-nums ${
                        onHand < 50 ? 'text-rose-700' : 'text-emerald-700'
                      }`}
                    >
                      {onHand} packs
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-zinc-900 font-display">
                {lang === 'ta' ? 'கடன் வசூல் கணக்கு' : 'Pending Buyer Credit'}
              </h3>
              <span className="text-xs font-mono font-bold text-amber-700">
                ₹{distAnalytics.pendingCreditAmount.toLocaleString('en-IN')}
              </span>
            </div>

            {distAnalytics.pendingCreditOrders.length === 0 ? (
              <p className="text-xs text-emerald-700 font-medium">
                {lang === 'ta' ? 'அனைத்து கடன் பில்களும் வசூலிக்கப்பட்டன!' : 'All buyer invoices are settled!'}
              </p>
            ) : (
              <div className="space-y-2">
                {distAnalytics.pendingCreditOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className="border border-zinc-200 rounded-xl p-3 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-zinc-900 truncate">{ord.buyerName}</p>
                      <p className="font-mono text-[11px] text-zinc-500">
                        #{ord.orderNumber} · {ord.paymentMethod}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono font-bold tabular-nums">
                        ₹{ord.totalAmount.toLocaleString('en-IN')}
                      </span>
                      <button
                        type="button"
                        onClick={() => onMarkOrderPaid(ord.orderNumber, `COL-${ord.orderNumber}`)}
                        className="min-h-[34px] px-2.5 text-[11px] font-semibold bg-emerald-700 text-white rounded-xl cursor-pointer"
                      >
                        {lang === 'ta' ? 'பெற்றது' : 'Mark Paid'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      );
    }

    if (mobileTab === 'reports') {
      const totalMargin = distAnalytics.subDistProfit;
      const maxChannel = Math.max(distAnalytics.totalStockPurchased, distAnalytics.subDistRevenue, 1);

      return (
        <div className="space-y-3.5">
          {mobileSubHeader(t.distReportsTab)}

          <div className="flex items-center gap-2 no-print">
            <button
              type="button"
              onClick={handleExportDistCsv}
              className={`flex-1 min-h-[40px] flex items-center justify-center gap-1.5 text-xs font-semibold text-white rounded-xl cursor-pointer ${theme.primaryBg}`}
            >
              <Download className="w-3.5 h-3.5" />
              {t.exportCsv}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="flex-1 min-h-[40px] flex items-center justify-center gap-1.5 text-xs font-semibold bg-white border border-zinc-300 rounded-xl cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              {t.printReport}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="bg-white border border-zinc-200 rounded-2xl p-3.5">
              <p className="text-[11px] text-zinc-500">{lang === 'ta' ? 'மொத்த வியாபாரம்' : 'Total Revenue'}</p>
              <p className={`text-base font-bold font-mono tabular-nums mt-1 ${theme.primaryText}`}>
                ₹{distAnalytics.totalRevenueBrought.toLocaleString('en-IN')}
              </p>
            </div>
            <div className="bg-white border border-zinc-200 rounded-2xl p-3.5">
              <p className="text-[11px] text-zinc-500">{lang === 'ta' ? 'ஃபேக்டரி கொள்முதல்' : 'Factory Buys'}</p>
              <p className="text-base font-bold font-mono tabular-nums text-zinc-900 mt-1">
                ₹{distAnalytics.totalStockPurchased.toLocaleString('en-IN')}
              </p>
            </div>
            <div className="bg-white border border-zinc-200 rounded-2xl p-3.5">
              <p className="text-[11px] text-zinc-500">{lang === 'ta' ? 'நிகர லாபம்' : 'Net Margin'}</p>
              <p className="text-base font-bold font-mono tabular-nums text-emerald-700 mt-1">
                ₹{totalMargin.toLocaleString('en-IN')}
              </p>
            </div>
            <div className="bg-white border border-zinc-200 rounded-2xl p-3.5">
              <p className="text-[11px] text-zinc-500">{lang === 'ta' ? 'தள்ளுபடி சேமிப்பு' : 'Discounts Saved'}</p>
              <p className="text-base font-bold font-mono tabular-nums text-zinc-900 mt-1">
                ₹{distAnalytics.totalDiscountsSaved.toLocaleString('en-IN')}
              </p>
            </div>
          </div>

          <div className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-2.5">
            <h3 className="text-xs font-bold text-zinc-700 uppercase tracking-wide">
              {lang === 'ta' ? 'விற்பனை & கொள்முதல் பிரிவு' : 'Channel Breakdown'}
            </h3>
            {[
              {
                label: lang === 'ta' ? 'ஃபேக்டரி கொள்முதல்' : 'Factory Wholesale Purchases',
                val: distAnalytics.totalStockPurchased,
                bar: 'bg-amber-600',
              },
              {
                label: lang === 'ta' ? 'சப்-டிஸ்ட்ரிபியூட்டர் / கடை விற்பனை' : 'Sub-Distributor & Shop Sales',
                val: distAnalytics.subDistRevenue,
                bar: 'bg-indigo-600',
              },
            ].map((row) => (
              <div key={row.label} className="space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-zinc-700 font-medium">{row.label}</span>
                  <span className="font-mono font-bold tabular-nums">₹{row.val.toLocaleString('en-IN')}</span>
                </div>
                <div className="h-2 w-full bg-zinc-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full ${row.bar} rounded-full`}
                    style={{ width: `${Math.round((row.val / maxChannel) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-bold text-zinc-700 uppercase tracking-wide px-0.5">
              {lang === 'ta' ? 'பார்ட்னர் தரவரிசை' : 'Partner Leaderboard'}
            </h3>
            {distAnalytics.allDistributorStats.map((d) => (
              <div
                key={d.id}
                className={`rounded-2xl border p-3.5 space-y-2 text-xs ${
                  d.id === activeDistId ? `${theme.softBg} ${theme.softBorder}` : 'bg-white border-zinc-200'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-bold text-zinc-900 truncate">{d.name}</p>
                    <p className="text-[11px] text-zinc-500">
                      {d.city} · {d.discountPct}% tier · {d.shopCount} shops
                    </p>
                  </div>
                  <span className={`font-mono font-bold tabular-nums shrink-0 ${theme.primaryText}`}>
                    ₹{d.totalBrought.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1.5 border-t border-zinc-200/60 text-[11px] font-mono">
                  <div>
                    <span className="text-zinc-500 block text-[10px]">Factory Buys</span>
                    <span>₹{d.factoryBuys.toLocaleString('en-IN')}</span>
                  </div>
                  <div>
                    <span className="text-zinc-500 block text-[10px]">Sub-Dist & Shop Sales</span>
                    <span>₹{d.wholesaleOut.toLocaleString('en-IN')}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (mobileTab === 'profile') {
      return (
        <div className="space-y-3.5">
          {mobileSubHeader(t.profile)}

          <div className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-3.5">
            <div className="flex items-center gap-3">
              <div
                className={`w-11 h-11 rounded-full ${theme.primaryBg} text-white flex items-center justify-center font-bold shrink-0`}
              >
                {(activeDist?.businessName || 'D').charAt(0)}
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-sm font-bold text-zinc-900 truncate">{activeDist?.businessName}</h2>
                <p className="text-[11px] text-zinc-500 truncate">
                  {activeDist?.name} · {partnerDiscountPct}% Partner Discount
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={openProfileEdit}
                className="min-h-[38px] text-xs font-semibold border border-zinc-300 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                {editingProfile ? (lang === 'ta' ? 'ரத்து' : 'Cancel') : lang === 'ta' ? 'திருத்து' : 'Edit'}
              </button>
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className={`min-h-[38px] text-xs font-semibold text-white rounded-xl flex items-center justify-center gap-1.5 cursor-pointer ${theme.primaryBg}`}
              >
                <LogIn className="w-3.5 h-3.5" />
                {lang === 'ta' ? 'மாற்று / விண்ணப்பி' : 'Switch / Apply'}
              </button>
            </div>

            {profileSavedMsg && (
              <p className="text-xs text-emerald-700 font-medium">
                {lang === 'ta' ? 'ஏஜென்சி விவரங்கள் சேமிக்கப்பட்டன.' : 'Partner profile & business details saved.'}
              </p>
            )}

            {editingProfile ? (
              <form onSubmit={handleSaveProfile} className="space-y-2.5 text-xs pt-2 border-t border-zinc-100">
                <input
                  required
                  value={profileDraft.businessName}
                  onChange={(e) => setProfileDraft((p) => ({ ...p, businessName: e.target.value }))}
                  placeholder="Business / Agency Name"
                  className="w-full h-10 px-3 border border-zinc-300 rounded-xl"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={profileDraft.businessType}
                    onChange={(e) => setProfileDraft((p) => ({ ...p, businessType: e.target.value }))}
                    placeholder="Business Type"
                    className="w-full h-10 px-3 border border-zinc-300 rounded-xl"
                  />
                  <input
                    value={profileDraft.gstNumber}
                    onChange={(e) => setProfileDraft((p) => ({ ...p, gstNumber: e.target.value }))}
                    placeholder="GSTIN"
                    className="w-full h-10 px-3 border border-zinc-300 rounded-xl font-mono"
                  />
                  <input
                    value={profileDraft.tradeLicenseNo}
                    onChange={(e) => setProfileDraft((p) => ({ ...p, tradeLicenseNo: e.target.value }))}
                    placeholder="Trade License No."
                    className="w-full h-10 px-3 border border-zinc-300 rounded-xl font-mono"
                  />
                  <input
                    value={profileDraft.panNumber}
                    onChange={(e) => setProfileDraft((p) => ({ ...p, panNumber: e.target.value }))}
                    placeholder="PAN Number"
                    className="w-full h-10 px-3 border border-zinc-300 rounded-xl font-mono"
                  />
                  <input
                    required
                    value={profileDraft.phone}
                    onChange={(e) => setProfileDraft((p) => ({ ...p, phone: e.target.value }))}
                    placeholder="Phone"
                    className="w-full h-10 px-3 border border-zinc-300 rounded-xl"
                  />
                  <input
                    required
                    value={profileDraft.city}
                    onChange={(e) => setProfileDraft((p) => ({ ...p, city: e.target.value }))}
                    placeholder="City"
                    className="w-full h-10 px-3 border border-zinc-300 rounded-xl"
                  />
                </div>
                <textarea
                  rows={2}
                  required
                  value={profileDraft.address}
                  onChange={(e) => setProfileDraft((p) => ({ ...p, address: e.target.value }))}
                  placeholder="Address"
                  className="w-full p-3 border border-zinc-300 rounded-xl"
                />
                <label className="flex items-center justify-between gap-2 p-2.5 border border-dashed border-zinc-300 rounded-xl cursor-pointer bg-zinc-50">
                  <span className="flex items-center gap-1.5 text-zinc-700 truncate">
                    <Upload className="w-3.5 h-3.5 shrink-0" />
                    {profileDraft.businessDocName || 'Upload GST / Trade License'}
                  </span>
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    className="hidden"
                    onChange={(e) => handleProfileDocUpload(e.target.files?.[0])}
                  />
                </label>
                <button
                  type="submit"
                  className={`w-full h-10 text-xs font-semibold text-white rounded-xl cursor-pointer ${theme.primaryBg}`}
                >
                  {lang === 'ta' ? 'சேமி' : 'Save Business Details'}
                </button>
              </form>
            ) : (
              <div className="space-y-2 text-xs text-zinc-700 pt-2 border-t border-zinc-100">
                <div className="flex items-center gap-2">
                  <User className="w-4 h-4 text-zinc-400 shrink-0" />
                  <span>
                    {activeDist?.phone} · {activeDist?.city}
                  </span>
                </div>
                <div className="flex items-start gap-2">
                  <MapPin className="w-4 h-4 text-zinc-400 shrink-0 mt-0.5" />
                  <span>{activeDist?.address}</span>
                </div>
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-zinc-100 font-mono text-[11px]">
                  <div>
                    <span className="text-zinc-400 block">GSTIN</span>
                    <span className="font-semibold">{activeDist?.gstNumber || 'Not set'}</span>
                  </div>
                  <div>
                    <span className="text-zinc-400 block">Trade License</span>
                    <span className="font-semibold">{activeDist?.tradeLicenseNo || 'Verified'}</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-3">
            <h3 className="text-xs font-bold text-zinc-900 font-display">{t.paymentDetails}</h3>
            <div className="space-y-2 text-xs">
              <label className="block space-y-1">
                <span className="text-[11px] text-zinc-500 flex items-center gap-1.5">
                  <CreditCard className={`w-3.5 h-3.5 ${theme.primaryText}`} />
                  GSTIN
                </span>
                <input
                  type="text"
                  value={gstNumber}
                  onChange={(e) => setGstNumber(e.target.value)}
                  className="w-full h-10 px-3 border border-zinc-200 rounded-xl font-mono"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] text-zinc-500 flex items-center gap-1.5">
                  <Building2 className={`w-3.5 h-3.5 ${theme.primaryText}`} />
                  Bank Account
                </span>
                <input
                  type="text"
                  value={bankAccount}
                  onChange={(e) => setBankAccount(e.target.value)}
                  className="w-full h-10 px-3 border border-zinc-200 rounded-xl font-mono"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] text-zinc-500 flex items-center gap-1.5">
                  <Wallet className={`w-3.5 h-3.5 ${theme.primaryText}`} />
                  Business UPI
                </span>
                <input
                  type="text"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  className="w-full h-10 px-3 border border-zinc-200 rounded-xl font-mono"
                />
              </label>
            </div>
          </div>
        </div>
      );
    }

    // Mobile Cart View
    return (
      <div className="space-y-3.5">
        {mobileSubHeader(lang === 'ta' ? 'ஹோல்சேல் கூடை' : 'Wholesale Bulk Cart')}
        {wholesaleEntries.length === 0 ? (
          <div className="bg-white border border-zinc-200 rounded-2xl p-6 text-center space-y-3 text-xs text-zinc-500">
            <p>{lang === 'ta' ? 'MOQ அளவில் பொருட்களை சேர்க்கவும்.' : 'Add bulk cartons to cart from Wholesale Catalog.'}</p>
            <button
              type="button"
              onClick={() => setMobileTab('shop')}
              className={`min-h-[40px] px-4 text-xs font-semibold text-white rounded-xl cursor-pointer ${theme.primaryBg}`}
            >
              {lang === 'ta' ? 'பொருட்கள் பார்க்க' : 'Browse Wholesale Catalog'}
            </button>
          </div>
        ) : (
          <div className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-3">
            {wholesaleEntries.map(({ prod, qty, total, belowMoq }) => (
              <div key={prod.id} className="border-b border-zinc-100 pb-2.5 space-y-1 text-xs">
                <div className="flex justify-between gap-2">
                  <span className="font-semibold truncate">
                    {lang === 'ta' ? prod.nameTa : prod.nameEn} ({qty})
                  </span>
                  <span className="font-mono font-semibold tabular-nums">
                    ₹{total.toLocaleString('en-IN')}
                  </span>
                </div>
                {belowMoq && (
                  <div className="flex items-center justify-between text-[11px] text-rose-700">
                    <span>Below MOQ ({prod.minWholesaleQty})</span>
                    <button
                      type="button"
                      onClick={() => setWholesaleCart((p) => ({ ...p, [prod.id]: prod.minWholesaleQty }))}
                      className="underline font-semibold cursor-pointer"
                    >
                      Set {prod.minWholesaleQty}
                    </button>
                  </div>
                )}
              </div>
            ))}

            <div className="space-y-1.5 pt-1">
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={distCouponInput}
                  onChange={(e) => setDistCouponInput(e.target.value)}
                  placeholder={distributorOffers[0] ? `Code: ${distributorOffers[0].code}` : 'Promo Code'}
                  className="flex-1 h-10 px-3 text-xs font-mono border border-zinc-300 rounded-xl uppercase"
                />
                <button
                  type="button"
                  onClick={() => handleApplyDistCoupon()}
                  className="h-10 px-3.5 text-xs font-semibold bg-zinc-900 text-white rounded-xl cursor-pointer"
                >
                  Apply
                </button>
              </div>
              {distributorOffers.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {distributorOffers.map((off) => (
                    <button
                      key={off.id}
                      type="button"
                      onClick={() => handleApplyDistCoupon(off.code)}
                      className="px-2 py-1 text-[10px] font-mono font-semibold bg-amber-50 border border-amber-200 text-amber-900 rounded-lg cursor-pointer"
                    >
                      {off.code}
                    </button>
                  ))}
                </div>
              )}
              {distCouponError && <p className="text-[11px] text-rose-600">{distCouponError}</p>}
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-zinc-800">{t.paymentDetails}</p>
              <div className="grid grid-cols-3 gap-1.5">
                {(['Bank Transfer', 'UPI', 'Credit 15 Days'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setPaymentMethod(m)}
                    className={`min-h-[38px] text-[11px] font-semibold rounded-xl border cursor-pointer ${
                      paymentMethod === m
                        ? `${theme.primaryBg} text-white border-transparent`
                        : 'bg-zinc-50 text-zinc-700 border-zinc-200'
                    }`}
                  >
                    {m === 'Credit 15 Days' ? '15d Credit' : m}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={bulkPaymentRef}
                onChange={(e) => setBulkPaymentRef(e.target.value)}
                placeholder="UTR / Payment Ref (optional)"
                className="w-full h-10 px-3 text-xs font-mono border border-zinc-300 rounded-xl"
              />
            </div>

            <div className="space-y-1 text-xs pt-2 border-t border-zinc-100">
              <div className="flex justify-between text-zinc-600">
                <span>Subtotal</span>
                <span className="font-mono">₹{wholesaleSubtotal.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between text-emerald-700">
                <span>Partner Discount ({partnerDiscountPct}%)</span>
                <span className="font-mono">-₹{partnerDiscountAmount.toLocaleString('en-IN')}</span>
              </div>
              {volumeBonusAmount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Volume Slab ({volumeBonusPct}%)</span>
                  <span className="font-mono">-₹{volumeBonusAmount.toLocaleString('en-IN')}</span>
                </div>
              )}
              {distCouponInfo.valid && (
                <div className="flex justify-between text-emerald-700">
                  <span>Coupon ({distCouponInfo.label})</span>
                  <span className="font-mono">-₹{distCouponInfo.amount.toLocaleString('en-IN')}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-bold pt-1 border-t border-zinc-100">
                <span>Net Payable</span>
                <span className="font-mono tabular-nums">₹{wholesaleNetTotal.toLocaleString('en-IN')}</span>
              </div>
            </div>

            {hasMoqViolation && (
              <p className="text-[11px] text-rose-700 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                Every SKU must meet its Minimum Order Quantity (MOQ).
              </p>
            )}

            <button
              type="button"
              disabled={submitting || hasMoqViolation}
              onClick={handlePlaceWholesaleOrder}
              className={`w-full h-11 text-white text-xs font-semibold rounded-xl cursor-pointer disabled:opacity-50 ${theme.primaryBg}`}
            >
              {submitting ? '...' : t.checkout}
            </button>
          </div>
        )}
      </div>
    );
  };

  // ============================================================================
  // CLEAN NATIVE B2B MOBILE APP SHELL
  // ============================================================================
  if (isMobile) {
    return (
      <div className="py-6 px-4 flex justify-center items-start">
        <div className="w-full max-w-[395px] h-[780px] bg-[#F8F7F4] border-[9px] border-zinc-900 rounded-[44px] shadow-2xl overflow-hidden flex flex-col relative">
          {/* Compact 52px Mobile App Bar: Clean Brand + Notification Bell + Cart (Zero Business Name Overflow) */}
          <div className="bg-white/95 backdrop-blur-md border-b border-zinc-200/80 text-zinc-900 shrink-0">
            <div className="px-6 pt-2.5 pb-1 flex items-center justify-between text-[11px] font-mono text-zinc-500">
              <span>9:41</span>
              <span className="w-16 h-3.5 bg-zinc-900 rounded-full" />
              <span>B2B · 5G</span>
            </div>
            <div className="h-[52px] px-3.5 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setMobileTab('dashboard')}
                className="min-w-0 text-left cursor-pointer"
              >
                <BrandLogo
                  size="sm"
                  textClassName="text-xs text-zinc-900"
                  subText={lang === 'ta' ? 'பி2பி பார்ட்னர் ஆப்' : 'B2B Partner App'}
                  subTextClassName="text-zinc-500"
                />
              </button>
              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setNotificationsOpen((v) => !v)}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center relative rounded-xl hover:bg-zinc-100 text-zinc-700 cursor-pointer"
                  aria-label="Notifications"
                >
                  <Bell className="w-5 h-5" />
                  {unreadNotifCount > 0 && (
                    <span
                      className={`absolute top-1.5 right-1.5 ${theme.primaryBg} text-white text-[9px] font-mono font-bold tabular-nums min-w-[16px] h-4 px-1 rounded-full flex items-center justify-center`}
                    >
                      {unreadNotifCount}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setMobileTab('cart')}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center relative rounded-xl hover:bg-zinc-100 text-zinc-700 cursor-pointer"
                  aria-label="Bulk Cart"
                >
                  <ShoppingBag className="w-5 h-5" />
                  {wholesalePacksCount > 0 && (
                    <span className="absolute top-1.5 right-1.5 bg-zinc-900 text-white text-[9px] font-mono font-bold tabular-nums min-w-[16px] h-4 px-1 rounded-full flex items-center justify-center">
                      {wholesalePacksCount}
                    </span>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Mobile B2B Notification Drawer */}
          {notificationsOpen && (
            <div className="absolute inset-x-0 top-[82px] bottom-16 z-40 bg-black/40 backdrop-blur-xs flex flex-col">
              <div className="bg-white border-b border-zinc-200 rounded-b-3xl shadow-xl p-4 space-y-3 max-h-[80%] overflow-y-auto">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-zinc-900 font-display">
                      {lang === 'ta' ? 'அறிவிப்புகள்' : 'Partner Alerts'}
                    </h3>
                    <p className="text-[11px] text-zinc-500">{unreadNotifCount} unread updates</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {unreadNotifCount > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          const all: Record<string, boolean> = {};
                          distNotifications.forEach((n) => {
                            all[n.id] = true;
                          });
                          setReadNotifIds(all);
                        }}
                        className={`text-[11px] font-semibold cursor-pointer ${theme.primaryText}`}
                      >
                        {lang === 'ta' ? 'அனைத்தும் படித்தது' : 'Mark read'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setNotificationsOpen(false)}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <div className="divide-y divide-zinc-100">
                  {distNotifications.map((n) => {
                    const read = !!readNotifIds[n.id];
                    return (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          setReadNotifIds((p) => ({ ...p, [n.id]: true }));
                          setNotificationsOpen(false);
                          setMobileTab(n.targetView);
                        }}
                        className={`w-full py-3 px-2 text-left flex items-start justify-between gap-2 hover:bg-zinc-50 rounded-xl cursor-pointer ${
                          read ? 'opacity-70' : ''
                        }`}
                      >
                        <div className="min-w-0 space-y-0.5">
                          <p className="text-xs font-semibold text-zinc-900 truncate">{n.title}</p>
                          <p className="text-[11px] text-zinc-500 truncate">{n.subtitle}</p>
                        </div>
                        {!read && (
                          <span className={`text-[10px] font-semibold shrink-0 ${theme.primaryText}`}>New</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="flex-1" onClick={() => setNotificationsOpen(false)} />
            </div>
          )}

          {/* Main Scrollable Viewport */}
          <div className="flex-1 overflow-y-auto p-3.5">{renderMobileBody()}</div>

          {/* Sticky Bottom Bulk Cart Summary Bar when browsing Catalog */}
          {wholesalePacksCount > 0 && mobileTab === 'shop' && (
            <div className="absolute inset-x-3 bottom-[72px] z-30">
              <button
                type="button"
                onClick={() => setMobileTab('cart')}
                className={`w-full h-11 px-4 rounded-2xl shadow-lg text-white flex items-center justify-between text-xs font-semibold cursor-pointer ${theme.primaryBg}`}
              >
                <span className="flex items-center gap-2">
                  <ShoppingBag className="w-4 h-4" />
                  <span className="font-mono tabular-nums">
                    {wholesalePacksCount} packs · ₹{wholesaleNetTotal.toLocaleString('en-IN')}
                  </span>
                </span>
                <span className="flex items-center gap-1">
                  {lang === 'ta' ? 'கூடை பார்க்க' : 'Checkout'}
                  <ChevronRight className="w-4 h-4" />
                </span>
              </button>
            </div>
          )}

          {/* 5-Tab Clean Native B2B Bottom Navigation */}
          <div className="h-16 bg-white/95 backdrop-blur-md border-t border-zinc-200/80 grid grid-cols-5 shrink-0">
            {[
              { id: 'dashboard' as const, icon: Home, label: lang === 'ta' ? 'முகப்பு' : 'Home' },
              { id: 'shop' as const, icon: Store, label: lang === 'ta' ? 'ஹோல்சேல்' : 'Catalog' },
              { id: 'orders' as const, icon: Truck, label: lang === 'ta' ? 'ஆர்டர்கள்' : 'Orders' },
              { id: 'sales_desk' as const, icon: FileText, label: lang === 'ta' ? 'விற்பனை' : 'Sales' },
              { id: 'profile' as const, icon: User, label: t.profile },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = mobileTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMobileTab(tab.id)}
                  className={`relative flex flex-col items-center justify-center min-h-[44px] cursor-pointer transition-colors ${
                    active ? `${theme.primaryText} font-semibold` : 'text-zinc-500 hover:text-zinc-800'
                  }`}
                >
                  {active && (
                    <span className={`absolute top-0 w-7 h-0.5 rounded-full ${theme.primaryBg}`} />
                  )}
                  <Icon className="w-5 h-5" />
                  <span className="text-[10px] mt-0.5 truncate max-w-[64px]">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {sharedModals}
      </div>
    );
  }

  // ============================================================================
  // DESKTOP B2B SAAS / ERP DASHBOARD VIEW (Left Sidebar + Clean Workspace Top Bar)
  // ============================================================================
  const renderDesktopSection = () => {
    if (distPage === 'dashboard') {
      const latestShipment = distAnalytics.factoryPurchases[0] || null;
      const quickTiles: {
        id: DistPage;
        title: string;
        sub: string;
        icon: typeof Store;
      }[] = [
        {
          id: 'shop',
          title: lang === 'ta' ? 'ஹோல்சேல் ஆர்டர்' : 'Wholesale Catalog',
          sub: `${activeProducts.length} SKUs · MOQ`,
          icon: Store,
        },
        {
          id: 'orders',
          title: lang === 'ta' ? 'ஆர்டர் & சப்-டிஸ்ட் டிஸ்பேட்ச்' : 'Mfg & Sub-Dist Orders',
          sub: `${distAnalytics.factoryPurchases.length} mfg · ${distAnalytics.mySubDistSales.length} sub-dist`,
          icon: Truck,
        },
        {
          id: 'payments',
          title: lang === 'ta' ? 'பேமெண்ட் & GST பில்' : 'Payments & Invoices',
          sub: `${distAnalytics.allPaymentOrders.length} separated bills`,
          icon: Receipt,
        },
        {
          id: 'sales_desk',
          title: lang === 'ta' ? 'சப்-டிஸ்ட் பில்லிங்' : 'Sub-Dist Billing Desk',
          sub: `${distAnalytics.allOutboundSales.length} wholesale bills`,
          icon: FileText,
        },
        {
          id: 'sub_distributors',
          title: t.distSubDistributorsTab,
          sub: `${approvedSubDists.length} shops · ${pendingSubDists.length} pending`,
          icon: Users,
        },
        {
          id: 'inventory',
          title: lang === 'ta' ? 'டிப்போ ஸ்டாக் & கடன்' : 'Depot Stock & Credits',
          sub: `${totalDepotStockPacks.toLocaleString('en-IN')} packs`,
          icon: Boxes,
        },
        {
          id: 'reports',
          title: lang === 'ta' ? 'மாதாந்திர ரிப்போர்ட்' : 'Monthly & Channel Reports',
          sub: lang === 'ta' ? 'லாபம் & CSV' : 'Month-wise & CSV',
          icon: BarChart3,
        },
      ];

      return (
        <div className="space-y-6">
          {/* Partner Hero Summary */}
          <div className={`rounded-2xl p-6 text-white bg-gradient-to-br ${theme.gradientHero} flex flex-wrap items-center justify-between gap-4`}>
            <div className="flex items-center gap-4 min-w-0">
              <BrandLogo size="lg" showText={false} />
              <div className="min-w-0">
                <p className="text-xs font-medium opacity-90 truncate">
                  {activeDist?.businessType || 'Authorized Distribution Partner'} · {activeDist?.city}
                </p>
                <h2 className="text-2xl font-bold font-display truncate">
                  {activeDist?.businessName || activeDist?.name}
                </h2>
                <p className="text-xs font-mono opacity-85 mt-0.5 truncate">
                  GSTIN: {activeDist?.gstNumber || gstNumber} · {partnerDiscountPct}% Partner Tier Discount
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setDistPage('sales_desk')}
                className="px-4 py-2 text-xs font-semibold bg-white/15 hover:bg-white/25 rounded-xl cursor-pointer transition-colors"
              >
                {lang === 'ta' ? 'சப்-டிஸ்ட் பில் போடு' : 'Bill Sub-Distributor'}
              </button>
              <button
                type="button"
                onClick={() => setDistPage('shop')}
                className="px-4 py-2 text-xs font-semibold bg-white text-zinc-900 rounded-xl cursor-pointer hover:bg-zinc-100 transition-colors"
              >
                {lang === 'ta' ? 'பல்க் ஆர்டர் செய்க' : 'Order from Mfg'}
              </button>
            </div>
          </div>

          {/* 4-Column Separated Tabular KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <button
              type="button"
              onClick={() => {
                setOrderBookTab('factory_purchases');
                setDistPage('orders');
              }}
              className="bg-white border border-zinc-200 rounded-2xl p-4 text-left hover:border-zinc-300 transition-colors cursor-pointer"
            >
              <span className="text-xs text-zinc-500 block">
                {lang === 'ta' ? 'மேனுபேக்சரர் கொள்முதல்' : 'Bought from Manufacturer'}
              </span>
              <span className="text-xl font-bold font-mono tabular-nums text-zinc-900 mt-1.5 block">
                ₹{distAnalytics.totalStockPurchased.toLocaleString('en-IN')}
              </span>
              <span className="text-[11px] font-mono text-zinc-500">
                {distAnalytics.factoryPurchases.length} orders · Due ₹{distAnalytics.factoryPendingAmount.toLocaleString('en-IN')}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setOrderBookTab('subdist_orders');
                setDistPage('orders');
              }}
              className="bg-white border border-zinc-200 rounded-2xl p-4 text-left hover:border-zinc-300 transition-colors cursor-pointer"
            >
              <span className="text-xs text-zinc-500 block">
                {lang === 'ta' ? 'சப்-டிஸ்ட் விற்பனை' : 'Supplied to Sub-Distributors'}
              </span>
              <span className={`text-xl font-bold font-mono tabular-nums mt-1.5 block ${theme.primaryText}`}>
                ₹{distAnalytics.subDistRevenue.toLocaleString('en-IN')}
              </span>
              <span className="text-[11px] font-mono text-zinc-500">
                {distAnalytics.mySubDistSales.length} orders · Due ₹{distAnalytics.pendingCreditAmount.toLocaleString('en-IN')}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setDistPage('reports')}
              className="bg-white border border-zinc-200 rounded-2xl p-4 text-left hover:border-zinc-300 transition-colors cursor-pointer"
            >
              <span className="text-xs text-zinc-500 block">
                {lang === 'ta' ? 'விநியோக நிகர லாபம்' : 'Wholesale Margin Earned'}
              </span>
              <span className="text-xl font-bold font-mono tabular-nums text-emerald-700 mt-1.5 block">
                ₹{distAnalytics.subDistProfit.toLocaleString('en-IN')}
              </span>
              <span className="text-[11px] font-mono text-zinc-500">
                Saved ₹{distAnalytics.totalDiscountsSaved.toLocaleString('en-IN')}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setDistPage('inventory')}
              className="bg-white border border-zinc-200 rounded-2xl p-4 text-left hover:border-zinc-300 transition-colors cursor-pointer"
            >
              <span className="text-xs text-zinc-500 block">
                {lang === 'ta' ? 'கையிருப்பு பேக்குகள்' : 'Depot Stock Ready'}
              </span>
              <span className="text-xl font-bold font-mono tabular-nums text-emerald-700 mt-1.5 block">
                {totalDepotStockPacks.toLocaleString('en-IN')}
              </span>
              <span className="text-[11px] font-mono text-zinc-500">
                {approvedSubDists.length} active shops
              </span>
            </button>
          </div>

          {/* Quick Modules */}
          <div className="space-y-3">
            <h3 className="text-sm font-bold font-display text-zinc-900">
              {lang === 'ta' ? 'டிஸ்ட்ரிபியூட்டர் செயல்பாடுகள்' : 'Partner Workspace Modules'}
            </h3>
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-3.5">
              {quickTiles.map((tile) => {
                const Icon = tile.icon;
                return (
                  <button
                    key={tile.id}
                    type="button"
                    onClick={() => setDistPage(tile.id)}
                    className="bg-white border border-zinc-200 rounded-2xl p-4 text-left hover:border-zinc-300 hover:shadow-xs transition-all flex items-start gap-3 cursor-pointer"
                  >
                    <span
                      className={`w-10 h-10 rounded-xl ${theme.softBg} ${theme.primaryText} flex items-center justify-center shrink-0`}
                    >
                      <Icon className="w-5 h-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-zinc-900 leading-snug">{tile.title}</p>
                      <p className="text-xs font-mono text-zinc-500 mt-0.5 truncate">{tile.sub}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Latest Shipment + Active Wholesale Offers */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {latestShipment && (
              <div className="lg:col-span-7 bg-white border border-zinc-200 rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs text-zinc-500">
                      {lang === 'ta' ? 'சமீபத்திய சரக்கு நிலை' : 'Latest Factory Dispatch'}
                    </p>
                    <p className={`text-sm font-bold font-mono ${theme.primaryText}`}>
                      Order #{latestShipment.orderNumber} ·{' '}
                      {latestShipment.trackingCode || `PP-TRK-${latestShipment.orderNumber}`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setTrackedOrderNumber(latestShipment.orderNumber);
                      setDistPage('orders');
                    }}
                    className="px-3 py-1.5 text-xs font-semibold border border-zinc-300 rounded-xl hover:bg-zinc-50 cursor-pointer"
                  >
                    {lang === 'ta' ? 'டிராக்' : 'Track'}
                  </button>
                </div>
                <div className="h-2 w-full bg-zinc-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full ${theme.primaryBg}`}
                    style={{ width: `${STAGE_META[latestShipment.status].pct}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-xs text-zinc-600">
                  <span>
                    {lang === 'ta' ? STAGE_META[latestShipment.status].ta : STAGE_META[latestShipment.status].en}
                  </span>
                  <span className="font-mono tabular-nums font-semibold">
                    ₹{latestShipment.totalAmount.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>
            )}

            <div
              className={`${
                latestShipment ? 'lg:col-span-5' : 'lg:col-span-12'
              } bg-white border border-zinc-200 rounded-2xl p-5 space-y-3`}
            >
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-zinc-900 font-display">
                  {lang === 'ta' ? 'டிஸ்ட்ரிபியூட்டர் சலுகைகள்' : 'Active Wholesale Coupons'}
                </h4>
                <span className="text-xs font-mono text-emerald-700 font-semibold">
                  +{partnerDiscountPct}% Partner
                </span>
              </div>
              {distributorOffers.length === 0 ? (
                <p className="text-xs text-zinc-500">
                  {lang === 'ta' ? 'சிறப்பு பார்ட்னர் தள்ளுபடி செயலில் உள்ளது.' : 'Partner tier & volume slab discounts active.'}
                </p>
              ) : (
                <div className="space-y-2">
                  {distributorOffers.slice(0, 3).map((off) => (
                    <div
                      key={off.id}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#F8F7F4] border border-zinc-200 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-mono font-bold text-zinc-900">{off.code}</p>
                        <p className="text-[11px] text-zinc-500 truncate">
                          {lang === 'ta' ? off.titleTa : off.titleEn}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          handleApplyDistCoupon(off.code);
                          setDistPage('shop');
                        }}
                        className={`px-2.5 py-1 text-[11px] font-semibold text-white rounded-lg shrink-0 cursor-pointer ${theme.primaryBg}`}
                      >
                        {off.discountType === 'percent' ? `${off.discountValue}% OFF` : `₹${off.discountValue}`}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      );
    }

    if (distPage === 'shop') {
      return (
        <div className="space-y-5">
          {/* Tier Discount Summary Bar */}
          <div className={`rounded-2xl p-5 text-white bg-gradient-to-br ${theme.gradientHero} flex flex-wrap items-center justify-between gap-4`}>
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold bg-white/15 px-3 py-1 rounded-lg">
                <BadgePercent className="w-3.5 h-3.5" />
                {partnerDiscountPct}% {lang === 'ta' ? 'பார்ட்னர் சிறப்பு தள்ளுபடி' : 'Partner Tier Discount Active'}
                {volumeBonusPct > 0 ? ` + ${volumeBonusPct}% Volume Slab` : ''}
              </span>
              <p className="text-xs opacity-90 mt-2 font-mono">
                {activeDist?.businessName} · {distAnalytics.pendingCreditOrders.length} buyer credit dues
              </p>
            </div>
            {distributorOffers.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="opacity-85">{lang === 'ta' ? 'சலுகை கூப்பன்கள்:' : 'Coupons:'}</span>
                {distributorOffers.map((off) => (
                  <button
                    key={off.id}
                    type="button"
                    onClick={() => handleApplyDistCoupon(off.code)}
                    className="font-mono font-bold bg-black/25 hover:bg-black/35 px-2.5 py-1 rounded-lg cursor-pointer"
                  >
                    {off.code} ({off.discountType === 'percent' ? `${off.discountValue}%` : `₹${off.discountValue}`})
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Search + Category Pills */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex-1 min-w-[240px]">
                <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={lang === 'ta' ? 'ஹோல்சேல் பொருட்கள் / SKU தேடுக...' : 'Search wholesale SKU or scent...'}
                  className="w-full h-10 pl-9 pr-3 text-xs bg-white border border-zinc-200 rounded-xl"
                />
              </div>
              <button
                type="button"
                onClick={() => setCartOpen(true)}
                className={`h-10 px-4 text-xs font-semibold text-white rounded-xl flex items-center gap-2 cursor-pointer ${theme.primaryBg}`}
              >
                <ShoppingBag className="w-4 h-4" />
                <span>
                  {lang === 'ta' ? 'கூடை' : 'Bulk Cart'} ({wholesalePacksCount} · ₹
                  {wholesaleNetTotal.toLocaleString('en-IN')})
                </span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              <button
                type="button"
                onClick={() => setSelectedCatId('all')}
                className={`p-2.5 rounded-xl border text-left cursor-pointer transition-colors ${
                  selectedCatId === 'all'
                    ? `${theme.primaryBg} text-white border-transparent`
                    : 'bg-white border-zinc-200 text-zinc-800 hover:border-zinc-300'
                }`}
              >
                <p className="text-xs font-semibold">{lang === 'ta' ? 'அனைத்தும்' : 'All SKUs'}</p>
                <p className={`text-[11px] font-mono ${selectedCatId === 'all' ? 'text-white/80' : 'text-zinc-500'}`}>
                  {activeProducts.length} items
                </p>
              </button>
              {activeCategories.map((cat) => {
                const active = selectedCatId === cat.id;
                const count = activeProducts.filter((p) => matchesProductCategory(p, cat.id, activeCategories)).length;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCatId(cat.id)}
                    className={`p-2.5 rounded-xl border text-left flex items-center gap-2.5 cursor-pointer transition-colors ${
                      active
                        ? `${theme.primaryBg} text-white border-transparent`
                        : 'bg-white border-zinc-200 text-zinc-800 hover:border-zinc-300'
                    }`}
                  >
                    <div className="w-8 h-8 rounded-lg overflow-hidden shrink-0 bg-[#EFECE6]">
                      <ProductVisual image={cat.image} alt={cat.nameEn} className="w-full h-full" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold truncate">{lang === 'ta' ? cat.nameTa : cat.nameEn}</p>
                      <p className={`text-[11px] font-mono ${active ? 'text-white/80' : 'text-zinc-500'}`}>
                        {count} SKUs
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3-Column Wholesale Product Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredProducts.map((prod) => {
              const qty = wholesaleCart[prod.id] || 0;
              const margin = prod.retailPrice - prod.wholesalePrice;
              const marginPct = Math.round((margin / prod.retailPrice) * 100);
              const belowMoq = qty > 0 && qty < prod.minWholesaleQty;
              return (
                <div
                  key={prod.id}
                  className="bg-white border border-zinc-200 rounded-2xl overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <div className="aspect-[4/3] bg-[#EFECE6]">
                      <ProductVisual image={prod.image} alt={prod.nameEn} className="w-full h-full" />
                    </div>
                    <div className="p-4 pb-2 space-y-1">
                      <div className="flex items-center justify-between gap-1 text-[11px] font-mono text-zinc-500">
                        <span>{prod.sku}</span>
                        <span className="font-semibold text-amber-800">MOQ: {prod.minWholesaleQty}</span>
                      </div>
                      <h3 className="text-sm font-semibold text-zinc-900 leading-snug">
                        {lang === 'ta' ? prod.nameTa : prod.nameEn}
                      </h3>
                      <p className="text-[11px] text-zinc-500">
                        {prod.packWeight} · Stock: {prod.stockPacks}
                      </p>
                    </div>
                  </div>

                  <div className="px-4 pb-4 space-y-3">
                    <div className="grid grid-cols-3 gap-2 py-2 border-y border-zinc-100 text-xs">
                      <div>
                        <span className="text-zinc-500 block text-[11px]">{t.wholesalePriceLabel}</span>
                        <span className={`font-mono tabular-nums font-bold ${theme.primaryText}`}>
                          ₹{prod.wholesalePrice}
                        </span>
                      </div>
                      <div>
                        <span className="text-zinc-500 block text-[11px]">{t.retailPriceLabel}</span>
                        <span className="font-mono tabular-nums text-zinc-700">₹{prod.retailPrice}</span>
                      </div>
                      <div>
                        <span className="text-zinc-500 block text-[11px]">Margin</span>
                        <span className="font-mono tabular-nums text-emerald-700 font-semibold">
                          +₹{margin} ({marginPct}%)
                        </span>
                      </div>
                    </div>

                    {belowMoq && (
                      <div className="flex items-center justify-between text-[11px] text-rose-700 bg-rose-50 px-2.5 py-1 rounded-lg">
                        <span>Min Order Qty is {prod.minWholesaleQty}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setWholesaleCart((p) => ({ ...p, [prod.id]: prod.minWholesaleQty }))
                          }
                          className="font-semibold underline cursor-pointer"
                        >
                          Set {prod.minWholesaleQty}
                        </button>
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            setWholesaleCart((p) => ({
                              ...p,
                              [prod.id]: Math.max(0, (p[prod.id] || 0) - prod.minWholesaleQty),
                            }))
                          }
                          className="px-2 py-1.5 text-[11px] font-mono border border-zinc-300 rounded-lg cursor-pointer hover:bg-zinc-50"
                        >
                          -{prod.minWholesaleQty}
                        </button>
                        <input
                          type="number"
                          min={0}
                          value={qty}
                          onChange={(e) =>
                            setWholesaleCart((p) => ({
                              ...p,
                              [prod.id]: Math.max(0, Number(e.target.value)),
                            }))
                          }
                          className="w-14 px-1.5 py-1 text-center text-xs font-mono font-bold border border-zinc-300 rounded-lg"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setWholesaleCart((p) => ({
                              ...p,
                              [prod.id]: (p[prod.id] || 0) + prod.minWholesaleQty,
                            }))
                          }
                          className={`px-2 py-1.5 text-[11px] font-mono text-white rounded-lg cursor-pointer ${theme.primaryBg}`}
                        >
                          +{prod.minWholesaleQty}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setWholesaleCart((p) => ({ ...p, [prod.id]: (p[prod.id] || 0) + 100 }))
                          }
                          className="px-2 py-1.5 text-[11px] font-mono border border-zinc-300 rounded-lg hover:bg-zinc-50 cursor-pointer"
                        >
                          +100
                        </button>
                      </div>
                      <span className="text-xs font-mono font-bold tabular-nums text-zinc-900">
                        ₹{(qty * prod.wholesalePrice).toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    if (distPage === 'orders') {
      const desktopOrderList =
        orderBookTab === 'subdist_orders' ? filteredSubDistOrders : filteredFactoryOrders;

      return (
        <div className="bg-white border border-zinc-200 rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 pb-4">
            <div>
              <h2 className="text-lg font-semibold text-zinc-900 font-display flex items-center gap-2">
                <Truck className={`w-5 h-5 ${theme.primaryText}`} />
                {t.distOrdersTab}
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                {lang === 'ta'
                  ? 'மேனுபேக்சரரிடமிருந்து வாங்கிய ஆர்டர்கள் & சப்-டிஸ்ட்ரிபியூட்டர்களுக்கு அனுப்பும் ஆர்டர்கள் தனித்தனியாக.'
                  : 'Strictly separated: Track purchases from Manufacturer separately from incoming Sub-Distributor dispatch orders.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={orderTrackInput}
                  onChange={(e) => setOrderTrackInput(e.target.value)}
                  placeholder={lang === 'ta' ? 'ஆர்டர் # / கடை...' : 'Order # or buyer...'}
                  className="pl-8 pr-3 py-1.5 text-xs font-mono border border-zinc-300 rounded-xl w-44"
                />
              </div>
              <button
                type="button"
                onClick={() => setDistPage(orderBookTab === 'subdist_orders' ? 'sales_desk' : 'shop')}
                className={`px-3.5 py-2 text-xs font-semibold text-white rounded-xl cursor-pointer ${theme.primaryBg}`}
              >
                +{' '}
                {orderBookTab === 'subdist_orders'
                  ? lang === 'ta'
                    ? 'புதிய சப்-டிஸ்ட் பில்'
                    : 'New Sub-Dist Bill'
                  : lang === 'ta'
                    ? 'புதிய ஆர்டர்'
                    : 'New Bulk Order'}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 p-1.5 bg-zinc-100 rounded-xl w-fit">
            <button
              type="button"
              onClick={() => setOrderBookTab('factory_purchases')}
              className={`px-4 py-2 text-xs font-semibold rounded-lg cursor-pointer ${
                orderBookTab === 'factory_purchases' ? 'bg-white text-zinc-900 shadow-xs' : 'text-zinc-600'
              }`}
            >
              {lang === 'ta' ? 'மேனுபேக்சரரிடமிருந்து வாங்கியவை' : 'Bought from Manufacturer'} (
              {distAnalytics.factoryPurchases.length})
            </button>
            <button
              type="button"
              onClick={() => setOrderBookTab('subdist_orders')}
              className={`px-4 py-2 text-xs font-semibold rounded-lg cursor-pointer ${
                orderBookTab === 'subdist_orders' ? 'bg-white text-zinc-900 shadow-xs' : 'text-zinc-600'
              }`}
            >
              {lang === 'ta' ? 'சப்-டிஸ்ட்ரிபியூட்டர்கள் ஆர்டர்கள்' : 'Orders from Sub-Distributors'} (
              {distAnalytics.mySubDistSales.length})
            </button>
          </div>

          {trackedFactoryOrder && (
            <div className={`p-4 rounded-xl border ${theme.softBorder} ${theme.softBg} space-y-3`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className={`text-xs font-mono font-bold ${theme.primaryText}`}>
                    Order #{trackedFactoryOrder.orderNumber} ·{' '}
                    {trackedFactoryOrder.channel === 'distributor_to_subdistributor'
                      ? `To ${trackedFactoryOrder.buyerName}`
                      : `From ${trackedFactoryOrder.sellerName}`}{' '}
                    · {trackedFactoryOrder.trackingCode || `PP-TRK-${trackedFactoryOrder.orderNumber}`}
                  </span>
                  <p className="text-xs text-zinc-600 mt-0.5">
                    {trackedFactoryOrder.courierPartner || 'Pooja Freight Logistics'}
                    {trackedFactoryOrder.estimatedDelivery
                      ? ` · ETA: ${trackedFactoryOrder.estimatedDelivery}`
                      : ''}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => downloadWholesaleInvoiceHtml(trackedFactoryOrder, activeDist?.gstNumber || '')}
                    className="px-2.5 py-1.5 text-xs font-semibold bg-white border border-zinc-300 rounded-lg flex items-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    {lang === 'ta' ? 'இன்வாய்ஸ்' : 'Download Invoice'}
                  </button>
                  {trackedFactoryOrder.status !== 'home_delivered' && (
                    <button
                      type="button"
                      onClick={() => onUpdateOrderStage(trackedFactoryOrder.orderNumber, 'home_delivered')}
                      className="px-2.5 py-1.5 text-xs font-semibold bg-emerald-700 text-white rounded-lg flex items-center gap-1 cursor-pointer"
                    >
                      <PackageCheck className="w-3.5 h-3.5" />
                      {trackedFactoryOrder.channel === 'distributor_to_subdistributor'
                        ? lang === 'ta'
                          ? 'கடையில் டெலிவரி ஆனது'
                          : 'Mark Shop Delivered'
                        : lang === 'ta'
                          ? 'ஸ்டாக் பெறப்பட்டது'
                          : 'Mark Received'}
                    </button>
                  )}
                </div>
              </div>

              <div className="h-2 w-full bg-white rounded-full overflow-hidden border border-zinc-200">
                <div
                  className={`h-full ${theme.primaryBg} transition-all`}
                  style={{ width: `${STAGE_META[trackedFactoryOrder.status].pct}%` }}
                />
              </div>

              <div className="grid grid-cols-5 gap-2">
                {trackedFactoryOrder.timeline.map((step) => (
                  <div
                    key={step.stage}
                    className={`p-2 rounded-lg border text-[11px] flex flex-col gap-1 ${
                      step.completed ? 'bg-white border-emerald-300 text-zinc-900' : 'bg-white/60 border-zinc-200 text-zinc-400'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 font-medium">
                      <CheckCircle2
                        className={`w-3.5 h-3.5 shrink-0 ${step.completed ? 'text-emerald-600' : 'text-zinc-300'}`}
                      />
                      {lang === 'ta' ? step.labelTa : step.labelEn}
                    </span>
                    <span className="font-mono text-[10px]">{step.timestamp}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {desktopOrderList.length === 0 ? (
            <p className="text-sm text-zinc-500 py-8 text-center">No matching orders found in this ledger.</p>
          ) : (
            <div className="space-y-3">
              {desktopOrderList.map((ord) => {
                const stage = STAGE_META[ord.status];
                const isSubOrder = ord.channel === 'distributor_to_subdistributor';
                return (
                  <div key={ord.id} className="border border-zinc-200 rounded-xl p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <span className={`text-sm font-mono font-bold ${theme.primaryText}`}>
                          Order #{ord.orderNumber} · {isSubOrder ? ord.buyerName : ord.sellerName} ·{' '}
                          {ord.trackingCode || `PP-TRK-${ord.orderNumber}`}
                        </span>
                        <p className="text-xs text-zinc-500 mt-0.5">
                          {ord.items
                            .map((i) => `${lang === 'ta' ? i.productNameTa : i.productNameEn} × ${i.qty}`)
                            .join(' · ')}
                        </p>
                        {ord.discountAmount && ord.discountAmount > 0 && (
                          <p className="text-[11px] text-emerald-700 font-medium mt-0.5">
                            Discount ₹{ord.discountAmount.toLocaleString('en-IN')} ({ord.couponCode || 'Trade'})
                          </p>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-mono font-bold tabular-nums text-zinc-900">
                          ₹{ord.totalAmount.toLocaleString('en-IN')}
                        </span>
                        <button
                          type="button"
                          onClick={() => setTrackedOrderNumber(ord.orderNumber)}
                          className="px-2.5 py-1.5 text-xs font-medium border border-zinc-300 rounded-lg hover:bg-zinc-50 cursor-pointer"
                        >
                          {t.trackOrder}
                        </button>
                        <button
                          type="button"
                          onClick={() => setInvoiceModalOrder(ord)}
                          className="px-2.5 py-1.5 text-xs font-medium border border-zinc-300 rounded-lg hover:bg-zinc-50 flex items-center gap-1 cursor-pointer"
                        >
                          <Receipt className="w-3 h-3" />
                          {lang === 'ta' ? 'இன்வாய்ஸ்' : 'Invoice'}
                        </button>
                        {isSubOrder ? (
                          <>
                            {ord.status !== 'home_delivered' && (
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateOrderStage(
                                    ord.orderNumber,
                                    ord.status === 'order_placed'
                                      ? 'packed'
                                      : ord.status === 'packed' || ord.status === 'manufacturing_qc'
                                        ? 'out_for_delivery'
                                        : 'home_delivered'
                                  )
                                }
                                className={`px-2.5 py-1.5 text-xs font-semibold text-white rounded-lg cursor-pointer ${theme.primaryBg}`}
                              >
                                {ord.status === 'order_placed'
                                  ? lang === 'ta'
                                    ? 'பேக் செய்'
                                    : 'Pack Stock'
                                  : ord.status === 'packed' || ord.status === 'manufacturing_qc'
                                    ? lang === 'ta'
                                      ? 'டெலிவரிக்கு அனுப்பு'
                                      : 'Dispatch Van'
                                    : lang === 'ta'
                                      ? 'டெலிவரி முடி'
                                      : 'Mark Delivered'}
                              </button>
                            )}
                            {ord.paymentStatus === 'Pending' && (
                              <button
                                type="button"
                                onClick={() => onMarkOrderPaid(ord.orderNumber, `COL-${ord.orderNumber}`)}
                                className="px-2.5 py-1.5 text-xs font-semibold bg-emerald-700 text-white rounded-lg cursor-pointer"
                              >
                                {lang === 'ta' ? 'பணம் வசூல்' : 'Mark Paid'}
                              </button>
                            )}
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleReorderFactoryOrder(ord)}
                            className="px-2.5 py-1.5 text-xs font-medium border border-zinc-300 rounded-lg hover:bg-zinc-50 flex items-center gap-1 cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" />
                            {t.reorder}
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex justify-between text-[11px] font-medium pt-2 border-t border-zinc-100">
                      <span className="text-zinc-700">
                        {lang === 'ta' ? stage.ta : stage.en} · {ord.paymentMethod} ({ord.paymentStatus})
                      </span>
                      <span className="font-mono text-zinc-500">{stage.pct}%</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      );
    }

    if (distPage === 'payments') {
      return (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-zinc-200 rounded-2xl p-4">
              <p className="text-xs text-zinc-500">
                {lang === 'ta' ? 'மேனுபேக்சரருக்கு செலுத்தியது' : 'Paid to Manufacturer'}
              </p>
              <p className="text-xl font-bold font-mono tabular-nums text-zinc-900 mt-1">
                ₹{distAnalytics.factoryPaidAmount.toLocaleString('en-IN')}
              </p>
            </div>
            <div className="bg-white border border-amber-200 rounded-2xl p-4">
              <p className="text-xs text-amber-800">
                {lang === 'ta' ? 'மேனுபேக்சரருக்கு நிலுவை' : 'Payable to Manufacturer'}
              </p>
              <p className="text-xl font-bold font-mono tabular-nums text-amber-700 mt-1">
                ₹{distAnalytics.factoryPendingAmount.toLocaleString('en-IN')}
              </p>
            </div>
            <div className="bg-white border border-emerald-200 rounded-2xl p-4">
              <p className="text-xs text-emerald-800">
                {lang === 'ta' ? 'சப்-டிஸ்ட்டிடம் வசூல்' : 'Collected from Sub-Dists'}
              </p>
              <p className="text-xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
                ₹{distAnalytics.subDistCollectedAmount.toLocaleString('en-IN')}
              </p>
            </div>
            <div className="bg-white border border-indigo-200 rounded-2xl p-4">
              <p className="text-xs text-indigo-800">
                {lang === 'ta' ? 'சப்-டிஸ்ட் கடன் நிலுவை' : 'Receivable from Sub-Dists'}
              </p>
              <p className={`text-xl font-bold font-mono tabular-nums mt-1 ${theme.primaryText}`}>
                ₹{distAnalytics.pendingCreditAmount.toLocaleString('en-IN')}
              </p>
            </div>
          </div>

          <div className="bg-white border border-zinc-200 rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-zinc-900 font-display">{t.distPaymentsTab}</h2>
                <p className="text-xs text-zinc-500 mt-0.5">
                  {lang === 'ta'
                    ? 'மேனுபேக்சரர் பர்சேஸ் இன்வாய்ஸ்கள் & சப்-டிஸ்ட்ரிபியூட்டர் சேல்ஸ் இன்வாய்ஸ்கள் தனித்தனியாக.'
                    : 'Separated Manufacturer Purchase Invoices (Payables) and Sub-Distributor Sales Invoices (Receivables).'}
                </p>
              </div>
              <div className="flex flex-wrap gap-1 p-1 bg-zinc-100 rounded-xl">
                {(
                  [
                    { id: 'all', label: `All (${distAnalytics.allPaymentOrders.length})` },
                    { id: 'factory', label: `Manufacturer Purchases (${distAnalytics.factoryPurchases.length})` },
                    { id: 'outbound', label: `Sub-Distributor Invoices (${distAnalytics.mySubDistSales.length})` },
                    {
                      id: 'pending',
                      label: `Pending (${distAnalytics.factoryPendingOrders.length + distAnalytics.pendingCreditOrders.length})`,
                    },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setPaymentFilter(f.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer ${
                      paymentFilter === f.id ? 'bg-white text-zinc-900 shadow-xs' : 'text-zinc-600'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              {filteredPaymentOrders.map((ord) => {
                const isFactory = ord.channel === 'manufacturer_to_distributor';
                return (
                  <div
                    key={ord.id}
                    className="border border-zinc-200 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`font-mono font-bold ${theme.primaryText}`}>#{ord.orderNumber}</span>
                        <span className="font-semibold text-zinc-900">
                          {isFactory
                            ? `Purchase from ${ord.sellerName}`
                            : `Sub-Dist Sale to ${ord.buyerName}`}
                        </span>
                        <span
                          className={`text-[11px] font-semibold ${
                            ord.paymentStatus === 'Paid' ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          · {ord.paymentStatus}
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-500 font-mono">
                        {isFactory ? 'Manufacturer Payable' : 'Sub-Distributor Receivable'} · {ord.paymentMethod}
                        {ord.paymentRef ? ` · Ref: ${ord.paymentRef}` : ''} ·{' '}
                        {new Date(ord.createdAt).toLocaleDateString('en-IN')}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-mono font-bold tabular-nums text-zinc-900">
                        ₹{ord.totalAmount.toLocaleString('en-IN')}
                      </span>
                      {ord.paymentStatus === 'Pending' && (
                        <div className="flex items-center gap-1">
                          <input
                            type="text"
                            placeholder="UTR / Ref"
                            value={paymentRefDrafts[ord.id] || ''}
                            onChange={(e) =>
                              setPaymentRefDrafts((p) => ({ ...p, [ord.id]: e.target.value }))
                            }
                            className="w-24 px-2 py-1 text-[11px] font-mono border border-zinc-300 rounded-lg"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              onMarkOrderPaid(
                                ord.orderNumber,
                                paymentRefDrafts[ord.id]?.trim() || `UTR-${ord.orderNumber}`
                              )
                            }
                            className="px-2.5 py-1 text-[11px] font-semibold bg-emerald-700 text-white rounded-lg cursor-pointer"
                          >
                            {isFactory ? 'Pay Mfg' : 'Collect Due'}
                          </button>
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => downloadWholesaleInvoiceHtml(ord, activeDist?.gstNumber || '')}
                        className="px-2.5 py-1 text-[11px] font-semibold border border-zinc-300 rounded-lg hover:bg-zinc-50 flex items-center gap-1 cursor-pointer"
                      >
                        <Download className="w-3 h-3" />
                        {isFactory ? 'Mfg Invoice' : 'Sub-Dist Invoice'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      );
    }

    if (distPage === 'sales_desk') {
      return (
        <div className="bg-white border border-zinc-200 rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200 pb-4">
            <div>
              <h2 className="text-lg font-semibold text-zinc-900 font-display">{t.distSalesDeskTab}</h2>
              <p className="text-xs text-zinc-500 mt-1">
                {lang === 'ta'
                  ? 'டிஸ்ட்ரிபியூட்டர்கள் அங்கீகரிக்கப்பட்ட சப்-டிஸ்ட்ரிபியூட்டர்கள் & கடைகளுக்கு மட்டுமே ஹோல்சேல் விலையில் பில் போட முடியும்.'
                  : 'Issue wholesale bills exclusively to Sub-Distributors, Supermarkets & Retail Shops (no direct retail consumer billing).'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setAddSubDistOpen(true);
                setDistPage('sub_distributors');
              }}
              className={`px-3.5 py-2 text-xs font-semibold border border-zinc-300 rounded-xl hover:bg-zinc-50 cursor-pointer flex items-center gap-1.5`}
            >
              <Users className="w-3.5 h-3.5" />
              {lang === 'ta' ? 'கடைகள் நிர்வகி / சேர்க்க' : 'Manage Sub-Distributors'}
            </button>
          </div>

          {lastCreatedInvoice && (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-300 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-emerald-900 font-medium">
                <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                <span>
                  Wholesale Invoice #{lastCreatedInvoice.orderNumber} recorded for {lastCreatedInvoice.buyerName} · ₹
                  {lastCreatedInvoice.totalAmount.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="flex items-center gap-2 no-print">
                <button
                  type="button"
                  onClick={() => downloadWholesaleInvoiceHtml(lastCreatedInvoice, activeDist?.gstNumber || '')}
                  className="px-3 py-1.5 text-xs font-semibold bg-white border border-emerald-300 rounded-lg flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download Invoice
                </button>
                <button
                  type="button"
                  onClick={() => setInvoiceModalOrder(lastCreatedInvoice)}
                  className="px-3 py-1.5 text-xs font-semibold bg-white border border-emerald-300 rounded-lg flex items-center gap-1 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print
                </button>
              </div>
            </div>
          )}

          <form onSubmit={handleRecordDistributorSale} className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 space-y-2.5">
              {activeProducts.map((prod) => {
                const rate = prod.wholesalePrice;
                const qty = saleItems[prod.id] || 0;
                return (
                  <div
                    key={prod.id}
                    className="flex items-center justify-between gap-3 p-3 border border-zinc-200 rounded-xl"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-zinc-900 truncate">
                        {lang === 'ta' ? prod.nameTa : prod.nameEn}
                      </p>
                      <p className="text-xs text-zinc-500 font-mono tabular-nums">
                        Wholesale Rate: ₹{rate} · MRP ₹{prod.retailPrice}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <input
                        type="number"
                        min={0}
                        value={qty}
                        onChange={(e) =>
                          setSaleItems((p) => ({ ...p, [prod.id]: Math.max(0, Number(e.target.value)) }))
                        }
                        className="w-16 px-2 py-1.5 text-xs font-mono tabular-nums border border-zinc-300 rounded-lg text-right"
                      />
                      <span className="w-20 text-right text-xs font-mono tabular-nums font-semibold">
                        ₹{(qty * rate).toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className={`lg:col-span-5 ${theme.softBg} border ${theme.softBorder} rounded-2xl p-4 space-y-3`}>
              <h4 className="text-sm font-semibold text-zinc-900">
                {lang === 'ta' ? 'சப்-டிஸ்ட்ரிபியூட்டர் / கடை விவரம்' : 'Sub-Distributor / Shop Details'}
              </h4>
              <div className="flex flex-wrap gap-1.5">
                {approvedSubDists.map((shop) => {
                  const selected = saleBuyerId === shop.id;
                  return (
                    <button
                      key={shop.id}
                      type="button"
                      onClick={() => selectSubDistForSale(shop)}
                      className={`px-2.5 py-1 text-[11px] rounded-lg border cursor-pointer ${
                        selected
                          ? `${theme.primaryBg} text-white border-transparent font-semibold`
                          : 'bg-white border-zinc-200 hover:border-zinc-400 text-zinc-800'
                      }`}
                    >
                      {(shop.businessName || shop.name).split(' ').slice(0, 3).join(' ')}
                    </button>
                  );
                })}
              </div>
              <input
                required
                type="text"
                value={saleBuyerName}
                onChange={(e) => {
                  setSaleBuyerId('');
                  setSaleBuyerName(e.target.value);
                }}
                placeholder="Shop / Sub-Distributor Name"
                className="w-full px-3 py-2 text-xs border border-zinc-300 rounded-lg bg-white"
              />
              <input
                required
                type="tel"
                value={saleBuyerPhone}
                onChange={(e) => setSaleBuyerPhone(e.target.value)}
                placeholder="Phone"
                className="w-full px-3 py-2 text-xs border border-zinc-300 rounded-lg bg-white"
              />
              <input
                required
                type="text"
                value={saleBuyerAddress}
                onChange={(e) => setSaleBuyerAddress(e.target.value)}
                placeholder="Shop / Office Delivery Address"
                className="w-full px-3 py-2 text-xs border border-zinc-300 rounded-lg bg-white"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={salePaymentMode}
                  onChange={(e) =>
                    setSalePaymentMode(
                      e.target.value as 'UPI' | 'Cash on Delivery' | 'Bank Transfer' | 'Credit 15 Days'
                    )
                  }
                  className="w-full px-2.5 py-2 text-xs border border-zinc-300 rounded-lg bg-white"
                >
                  <option value="Credit 15 Days">Credit 15 Days</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="UPI">UPI</option>
                  <option value="Cash on Delivery">Cash</option>
                </select>
                <select
                  value={saleDiscountPct}
                  onChange={(e) => setSaleDiscountPct(Number(e.target.value))}
                  className="w-full px-2.5 py-2 text-xs border border-zinc-300 rounded-lg bg-white"
                >
                  <option value={0}>0% Disc</option>
                  <option value={5}>5% Trade Off</option>
                  <option value={10}>10% Bulk Off</option>
                </select>
              </div>
              <div className="pt-2 border-t border-zinc-200 space-y-1 text-xs">
                <div className="flex justify-between text-zinc-600">
                  <span>Estimated Wholesale Margin</span>
                  <span className="font-mono font-semibold text-emerald-700">
                    +₹{saleEstProfit.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-sm font-medium text-zinc-700">Invoice Total</span>
                  <span className={`text-xl font-bold font-mono tabular-nums ${theme.primaryText}`}>
                    ₹{saleTotal.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>
              <button
                type="submit"
                disabled={submitting || saleTotal === 0}
                className={`w-full py-2.5 text-white text-sm font-semibold rounded-xl cursor-pointer disabled:opacity-50 ${theme.primaryBg} ${theme.primaryHover}`}
              >
                {submitting ? '...' : lang === 'ta' ? 'ஹோல்சேல் பில் உருவாக்கு' : 'Confirm Sub-Distributor Invoice'}
              </button>
            </div>
          </form>
        </div>
      );
    }

    if (distPage === 'sub_distributors') {
      return (
        <div className="space-y-4">
          <div className="bg-white border border-zinc-200 rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 pb-4">
              <div>
                <h2 className="text-lg font-semibold text-zinc-900 font-display flex items-center gap-2">
                  <Users className={`w-5 h-5 ${theme.primaryText}`} />
                  {t.distSubDistributorsTab}
                </h2>
                <p className="text-xs text-zinc-500 mt-0.5">
                  {lang === 'ta'
                    ? 'உங்கள் கீழ் பதிவு செய்த சப்-டிஸ்ட்ரிபியூட்டர்கள் & கடைகளின் விவரங்களை சரிபார்த்து ஒப்புதல் அளிக்கவும் அல்லது புதிய கடை சேர்க்கவும்.'
                    : 'Verify & approve Sub-Distributor / Supermarket applications under your agency, onboard new retail shops, and bill wholesale stock.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAddSubDistOpen((v) => !v)}
                className={`px-4 py-2 text-xs font-semibold text-white rounded-xl cursor-pointer ${theme.primaryBg}`}
              >
                {addSubDistOpen
                  ? lang === 'ta'
                    ? 'படிவத்தை மூடு'
                    : 'Close Form'
                  : `+ ${lang === 'ta' ? 'புதிய சப்-டிஸ்ட்ரிபியூட்டர் / கடை சேர்க்க' : 'Add Sub-Distributor / Shop'}`}
              </button>
            </div>

            {subDistMsg && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 font-medium">
                {subDistMsg}
              </div>
            )}

            {addSubDistOpen && (
              <form
                onSubmit={handleAddSubDistributor}
                className="p-4 rounded-xl bg-[#F8F7F4] border border-zinc-200 space-y-3 text-xs"
              >
                <h3 className="text-sm font-bold text-zinc-900">
                  {lang === 'ta' ? 'புதிய கடை / சப்-டிஸ்ட்ரிபியூட்டர் சேர்க்க' : 'Add New Sub-Distributor / Retail Shop'}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    required
                    value={newSubDistForm.businessName}
                    onChange={(e) => setNewSubDistForm((p) => ({ ...p, businessName: e.target.value }))}
                    placeholder="Shop / Business Name *"
                    className="px-3 py-2 border border-zinc-300 rounded-lg bg-white"
                  />
                  <select
                    value={newSubDistForm.businessType}
                    onChange={(e) => setNewSubDistForm((p) => ({ ...p, businessType: e.target.value }))}
                    className="px-3 py-2 border border-zinc-300 rounded-lg bg-white"
                  >
                    <option value="Retail Pooja Store">Retail Pooja Store</option>
                    <option value="Supermarket">Supermarket</option>
                    <option value="Sub-Distributor Wholesale">Sub-Distributor Wholesale</option>
                    <option value="General Provision Store">General Provision Store</option>
                  </select>
                  <input
                    value={newSubDistForm.name}
                    onChange={(e) => setNewSubDistForm((p) => ({ ...p, name: e.target.value }))}
                    placeholder="Owner / Contact Person"
                    className="px-3 py-2 border border-zinc-300 rounded-lg bg-white"
                  />
                  <input
                    required
                    type="tel"
                    value={newSubDistForm.phone}
                    onChange={(e) => setNewSubDistForm((p) => ({ ...p, phone: e.target.value }))}
                    placeholder="Phone Number *"
                    className="px-3 py-2 border border-zinc-300 rounded-lg bg-white"
                  />
                  <input
                    type="email"
                    value={newSubDistForm.email}
                    onChange={(e) => setNewSubDistForm((p) => ({ ...p, email: e.target.value }))}
                    placeholder="Email (optional)"
                    className="px-3 py-2 border border-zinc-300 rounded-lg bg-white"
                  />
                  <input
                    value={newSubDistForm.city}
                    onChange={(e) => setNewSubDistForm((p) => ({ ...p, city: e.target.value }))}
                    placeholder="City / Town"
                    className="px-3 py-2 border border-zinc-300 rounded-lg bg-white"
                  />
                  <input
                    value={newSubDistForm.gstNumber}
                    onChange={(e) => setNewSubDistForm((p) => ({ ...p, gstNumber: e.target.value }))}
                    placeholder="GSTIN (optional)"
                    className="px-3 py-2 border border-zinc-300 rounded-lg bg-white font-mono"
                  />
                  <input
                    value={newSubDistForm.tradeLicenseNo}
                    onChange={(e) => setNewSubDistForm((p) => ({ ...p, tradeLicenseNo: e.target.value }))}
                    placeholder="Shop License No."
                    className="px-3 py-2 border border-zinc-300 rounded-lg bg-white font-mono"
                  />
                  <input
                    type="password"
                    value={newSubDistForm.password}
                    onChange={(e) => setNewSubDistForm((p) => ({ ...p, password: e.target.value }))}
                    placeholder="Portal Password (default: shop123)"
                    className="px-3 py-2 border border-zinc-300 rounded-lg bg-white"
                  />
                </div>
                <input
                  value={newSubDistForm.address}
                  onChange={(e) => setNewSubDistForm((p) => ({ ...p, address: e.target.value }))}
                  placeholder="Full Shop / Office Delivery Address"
                  className="w-full px-3 py-2 border border-zinc-300 rounded-lg bg-white"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    className={`px-4 py-2 text-xs font-semibold text-white rounded-lg cursor-pointer ${theme.primaryBg}`}
                  >
                    {lang === 'ta' ? 'கடையை சேர்த்து அங்கீகரி' : 'Save & Approve Sub-Distributor'}
                  </button>
                </div>
              </form>
            )}

            {pendingSubDists.length > 0 && (
              <div className="space-y-3">
                <h3 className="text-xs font-bold text-indigo-900 uppercase tracking-wide">
                  {lang === 'ta' ? 'ஒப்புதல் காத்திருக்கும் விண்ணப்பங்கள்' : 'Pending Sub-Distributor / Shop Approvals'} (
                  {pendingSubDists.length})
                </h3>
                {pendingSubDists.map((u) => (
                  <div
                    key={u.id}
                    className="p-4 rounded-xl bg-indigo-50/70 border border-indigo-200 flex flex-wrap items-start justify-between gap-4 text-xs"
                  >
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-zinc-900">{u.businessName || u.name}</span>
                        <span className="px-2 py-0.5 rounded-md bg-white border border-indigo-200 text-indigo-800 text-[11px] font-medium">
                          {u.businessType || 'Retail Shop'}
                        </span>
                      </div>
                      <p className="text-zinc-700">
                        {u.name} · {u.phone} {u.email ? `· ${u.email}` : ''} · {u.city}
                      </p>
                      <p className="text-zinc-600">{u.address}</p>
                      <p className="font-mono text-[11px] text-zinc-600">
                        GSTIN: {u.gstNumber || 'Unregistered'} · License: {u.tradeLicenseNo || 'Pending'}
                      </p>
                    </div>
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
                      <input
                        type="text"
                        placeholder="Rejection note (optional)"
                        value={subDistRejectDrafts[u.id] || ''}
                        onChange={(e) =>
                          setSubDistRejectDrafts((p) => ({ ...p, [u.id]: e.target.value }))
                        }
                        className="px-2.5 py-1.5 text-xs border border-zinc-300 rounded-lg bg-white w-44"
                      />
                      <button
                        type="button"
                        onClick={() => onVerifyUser(u.id, 'approve')}
                        className="px-3.5 py-1.5 text-xs font-semibold bg-emerald-700 text-white rounded-lg cursor-pointer hover:bg-emerald-800"
                      >
                        {lang === 'ta' ? 'ஏற்றுக்கொள்' : 'Approve'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onVerifyUser(u.id, 'reject', subDistRejectDrafts[u.id] || 'Incomplete shop documents')
                        }
                        className="px-3 py-1.5 text-xs font-semibold bg-white border border-rose-300 text-rose-700 rounded-lg cursor-pointer hover:bg-rose-50"
                      >
                        {lang === 'ta' ? 'நிராகரி' : 'Reject'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-2.5">
              <h3 className="text-xs font-bold text-zinc-700 uppercase tracking-wide">
                {lang === 'ta' ? 'அங்கீகரிக்கப்பட்ட சப்-டிஸ்ட்ரிபியூட்டர்கள் & கடைகள்' : 'Approved Sub-Distributors & Shops'} (
                {approvedSubDists.length})
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {approvedSubDists.map((u) => {
                  const shopOrders = distAnalytics.mySubDistSales.filter(
                    (o) => o.buyerId === u.id || o.buyerName === (u.businessName || u.name)
                  );
                  const spent = shopOrders.reduce((s, o) => s + o.totalAmount, 0);
                  const due = shopOrders
                    .filter((o) => o.paymentStatus === 'Pending')
                    .reduce((s, o) => s + o.totalAmount, 0);

                  return (
                    <div
                      key={u.id}
                      className="border border-zinc-200 rounded-xl p-4 flex flex-col justify-between gap-3 text-xs bg-white"
                    >
                      <div className="space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-zinc-900 truncate">
                              {u.businessName || u.name}
                            </p>
                            <p className="text-[11px] text-zinc-500">
                              {u.businessType || 'Retail Shop'} · {u.city}
                            </p>
                          </div>
                          <span className="text-[11px] font-semibold text-emerald-700 shrink-0">Approved</span>
                        </div>
                        <p className="text-zinc-700">
                          {u.name} · {u.phone}
                        </p>
                        <p className="text-zinc-500">{u.address}</p>
                        <p className="font-mono text-[11px] text-zinc-500">
                          GSTIN: {u.gstNumber || 'Unregistered'} · Lic: {u.tradeLicenseNo || 'Verified'}
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-zinc-100">
                        <div className="font-mono text-[11px]">
                          <span className="text-zinc-700 font-semibold">
                            {shopOrders.length} orders · ₹{spent.toLocaleString('en-IN')}
                          </span>
                          {due > 0 && (
                            <span className="block text-amber-700 font-semibold">
                              Due: ₹{due.toLocaleString('en-IN')}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            selectSubDistForSale(u);
                            setDistPage('sales_desk');
                          }}
                          className={`px-3 py-1.5 text-xs font-semibold text-white rounded-lg cursor-pointer ${theme.primaryBg}`}
                        >
                          {lang === 'ta' ? 'பில் போடு' : 'Bill Wholesale'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
              {rejectedSubDists.length > 0 && (
                <p className="text-[11px] text-zinc-500">
                  {rejectedSubDists.length} rejected shop application(s) archived.
                </p>
              )}
            </div>
          </div>
        </div>
      );
    }

    if (distPage === 'inventory') {
      return (
        <div className="space-y-4">
          <div className="bg-white border border-zinc-200 rounded-2xl p-6 space-y-4">
            <div>
              <h2 className="text-lg font-semibold text-zinc-900 font-display">
                {lang === 'ta' ? 'டிஸ்ட்ரிபியூட்டர் குடோன் கையிருப்பு' : 'My Warehouse Stock Inventory'}
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                {lang === 'ta'
                  ? 'மேனுபேக்சரர் கொள்முதல் - சப்-டிஸ்ட்ரிபியூட்டர் விற்பனை = கிடைக்கும் குடோன் கையிருப்பு.'
                  : 'Live stock on hand calculated from Manufacturer Purchases minus Sub-Distributor Dispatches.'}
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-zinc-200 text-zinc-500">
                    <th className="py-2 font-medium">Product</th>
                    <th className="py-2 font-medium text-right">Bought (Mfg)</th>
                    <th className="py-2 font-medium text-right">Supplied (Sub-Dist)</th>
                    <th className="py-2 font-medium text-right">Depot Stock</th>
                    <th className="py-2 font-medium text-right">Restock</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {distAnalytics.skuInventory.map(({ prod, bought, sold, onHand }) => (
                    <tr key={prod.id}>
                      <td className="py-2.5 pr-2 font-medium text-zinc-900">
                        {lang === 'ta' ? prod.nameTa : prod.nameEn}
                        <span className="block text-[10px] text-zinc-400 font-mono">
                          {prod.sku} · MOQ {prod.minWholesaleQty}
                        </span>
                      </td>
                      <td className="py-2.5 text-right font-mono tabular-nums">{bought}</td>
                      <td className="py-2.5 text-right font-mono tabular-nums">{sold}</td>
                      <td
                        className={`py-2.5 text-right font-mono tabular-nums font-bold ${
                          onHand < 50 ? 'text-rose-700' : 'text-emerald-700'
                        }`}
                      >
                        {onHand}
                      </td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setWholesaleCart((prev) => ({
                              ...prev,
                              [prod.id]: Math.max(prod.minWholesaleQty, (prev[prod.id] || 0) + prod.minWholesaleQty),
                            }));
                            setCartOpen(true);
                          }}
                          className={`px-2.5 py-1 text-[11px] font-semibold text-white rounded-lg cursor-pointer ${theme.primaryBg}`}
                        >
                          +{prod.minWholesaleQty}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white border border-zinc-200 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-zinc-900 font-display">
                {lang === 'ta' ? 'சப்-டிஸ்ட்ரிபியூட்டர் கடன் & கணக்கு விவரம்' : 'Sub-Distributor Stock & Credit Ledger'}
              </h3>
              <span className="text-sm font-mono font-bold text-amber-700">
                Total Credit Due: ₹{distAnalytics.pendingCreditAmount.toLocaleString('en-IN')}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-zinc-200 text-zinc-500">
                    <th className="py-2 font-medium">Sub-Distributor / Shop</th>
                    <th className="py-2 font-medium text-right">Orders</th>
                    <th className="py-2 font-medium text-right">Total Supplied ₹</th>
                    <th className="py-2 font-medium text-right">Paid ₹</th>
                    <th className="py-2 font-medium text-right">Credit Due ₹</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {distAnalytics.subDistCreditSummary.map((row) => (
                    <tr key={row.id}>
                      <td className="py-2 pr-2 font-medium text-zinc-900">
                        {row.businessName}{' '}
                        <span className="text-[11px] text-zinc-500 font-normal">· {row.city}</span>
                      </td>
                      <td className="py-2 text-right font-mono tabular-nums">{row.ordersCount}</td>
                      <td className="py-2 text-right font-mono tabular-nums">
                        ₹{row.billed.toLocaleString('en-IN')}
                      </td>
                      <td className="py-2 text-right font-mono tabular-nums text-emerald-700">
                        ₹{row.paid.toLocaleString('en-IN')}
                      </td>
                      <td
                        className={`py-2 text-right font-mono tabular-nums font-bold ${
                          row.due > 0 ? 'text-amber-700' : 'text-zinc-500'
                        }`}
                      >
                        ₹{row.due.toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {distAnalytics.pendingCreditOrders.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-zinc-100">
                {distAnalytics.pendingCreditOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className="border border-zinc-200 rounded-xl p-3 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-zinc-900 truncate">{ord.buyerName}</p>
                      <p className="font-mono text-[11px] text-zinc-500">
                        #{ord.orderNumber} · {ord.paymentMethod}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono font-bold tabular-nums">
                        ₹{ord.totalAmount.toLocaleString('en-IN')}
                      </span>
                      <button
                        type="button"
                        onClick={() => onMarkOrderPaid(ord.orderNumber, `COL-${ord.orderNumber}`)}
                        className="px-2.5 py-1 text-[11px] font-semibold bg-emerald-700 text-white rounded-lg cursor-pointer"
                      >
                        {lang === 'ta' ? 'பணம் பெற்றது' : 'Collect'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      );
    }

    if (distPage === 'reports') {
      const totalMargin = distAnalytics.subDistProfit;
      const maxChannel = Math.max(distAnalytics.totalStockPurchased, distAnalytics.subDistRevenue, 1);

      return (
        <div className="bg-white border border-zinc-200 rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 pb-4">
            <div>
              <h2 className="text-lg font-semibold text-zinc-900 font-display">
                {activeDist?.businessName} — {t.distReportsTab}
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                {lang === 'ta'
                  ? 'மேனுபேக்சரர் கொள்முதல் vs சப்-டிஸ்ட்ரிபியூட்டர் விற்பனை — மாதாந்திர & தனித்தனி ரிப்போர்ட்.'
                  : 'Separated monthly & channel breakdown of Manufacturer Wholesale Purchases vs Sub-Distributor Sales.'}
              </p>
            </div>
            <div className="flex items-center gap-2 no-print">
              <button
                type="button"
                onClick={handleExportDistCsv}
                className={`flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white rounded-xl cursor-pointer ${theme.primaryBg}`}
              >
                <Download className="w-3.5 h-3.5" />
                {t.exportCsv}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-zinc-300 rounded-xl cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                {t.printReport}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-[#F8F7F4] border border-zinc-200 rounded-xl p-4">
              <p className="text-[11px] text-zinc-500">
                {lang === 'ta' ? 'மேனுபேக்சரரிடம் வாங்கியது' : 'Bought from Manufacturer'}
              </p>
              <p className="text-xl font-bold font-mono tabular-nums text-zinc-900 mt-1">
                ₹{distAnalytics.totalStockPurchased.toLocaleString('en-IN')}
              </p>
              <p className="text-[10px] text-zinc-500 font-mono">
                {distAnalytics.factoryPurchases.length} orders · Due ₹{distAnalytics.factoryPendingAmount.toLocaleString('en-IN')}
              </p>
            </div>
            <div className={`rounded-xl p-4 text-white bg-gradient-to-br ${theme.gradientHero}`}>
              <p className="text-[11px] opacity-90">
                {lang === 'ta' ? 'சப்-டிஸ்ட்டுக்கு விற்றது' : 'Supplied to Sub-Distributors'}
              </p>
              <p className="text-xl font-bold font-mono tabular-nums mt-1">
                ₹{distAnalytics.subDistRevenue.toLocaleString('en-IN')}
              </p>
              <p className="text-[10px] opacity-85 font-mono">
                {distAnalytics.mySubDistSales.length} orders · Due ₹{distAnalytics.pendingCreditAmount.toLocaleString('en-IN')}
              </p>
            </div>
            <div className="bg-[#F8F7F4] border border-zinc-200 rounded-xl p-4">
              <p className="text-[11px] text-zinc-500">{lang === 'ta' ? 'நிகர லாபம்' : 'Wholesale Net Margin'}</p>
              <p className="text-xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
                ₹{totalMargin.toLocaleString('en-IN')}
              </p>
              <p className="text-[10px] text-zinc-500 font-mono">
                {approvedSubDists.length} approved shops
              </p>
            </div>
            <div className="bg-[#F8F7F4] border border-zinc-200 rounded-xl p-4">
              <p className="text-[11px] text-zinc-500">{lang === 'ta' ? 'தள்ளுபடி சேமிப்பு' : 'Discounts Saved'}</p>
              <p className={`text-xl font-bold font-mono tabular-nums mt-1 ${theme.primaryText}`}>
                ₹{distAnalytics.totalDiscountsSaved.toLocaleString('en-IN')}
              </p>
              <p className="text-[10px] text-zinc-500 font-mono">Partner {partnerDiscountPct}%</p>
            </div>
          </div>

          <div className="space-y-2.5 pt-2">
            <h3 className="text-xs font-semibold text-zinc-700 uppercase tracking-wide">
              {lang === 'ta' ? 'கொள்முதல் vs சப்-டிஸ்ட்ரிபியூட்டர் விற்பனை' : 'Separated Channel Volume'}
            </h3>
            {[
              {
                label: lang === 'ta' ? 'மேனுபேக்சரர் ஹோல்சேல் கொள்முதல்' : 'Manufacturer Wholesale Purchases',
                val: distAnalytics.totalStockPurchased,
                bar: 'bg-amber-600',
              },
              {
                label: lang === 'ta' ? 'சப்-டிஸ்ட்ரிபியூட்டர் / கடை விற்பனை' : 'Sub-Distributor & Shop Wholesale Sales',
                val: distAnalytics.subDistRevenue,
                bar: 'bg-indigo-600',
              },
            ].map((row) => (
              <div key={row.label} className="space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-zinc-700 font-medium">{row.label}</span>
                  <span className="font-mono font-bold tabular-nums">₹{row.val.toLocaleString('en-IN')}</span>
                </div>
                <div className="h-2 w-full bg-zinc-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full ${row.bar} rounded-full`}
                    style={{ width: `${Math.round((row.val / maxChannel) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-2 pt-2">
            <h3 className="text-xs font-semibold text-zinc-700 uppercase tracking-wide">
              {lang === 'ta' ? 'மாதாந்திர கணக்கு (Month-Wise Ledger)' : 'Month-Wise Purchases vs Sub-Distributor Sales'}
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-zinc-200 text-zinc-500">
                    <th className="py-2 font-medium">Month</th>
                    <th className="py-2 font-medium text-right">Mfg Orders</th>
                    <th className="py-2 font-medium text-right">Bought (Mfg) ₹</th>
                    <th className="py-2 font-medium text-right">Sub-Dist Orders</th>
                    <th className="py-2 font-medium text-right">Supplied (Sub-Dist) ₹</th>
                    <th className="py-2 font-medium text-right">Margin ₹</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {distAnalytics.monthlyLedger.map((m) => (
                    <tr key={m.monthKey}>
                      <td className="py-2 font-mono font-semibold text-zinc-900">{m.monthKey}</td>
                      <td className="py-2 text-right font-mono tabular-nums">{m.factoryOrders}</td>
                      <td className="py-2 text-right font-mono tabular-nums">
                        ₹{m.factoryPurchased.toLocaleString('en-IN')}
                      </td>
                      <td className="py-2 text-right font-mono tabular-nums">{m.subDistOrders}</td>
                      <td className={`py-2 text-right font-mono tabular-nums font-semibold ${theme.primaryText}`}>
                        ₹{m.subDistSupplied.toLocaleString('en-IN')}
                      </td>
                      <td className="py-2 text-right font-mono tabular-nums font-bold text-emerald-700">
                        ₹{m.netMargin.toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="overflow-x-auto pt-2">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-zinc-200 text-zinc-500">
                  <th className="py-2 font-medium">Distributor</th>
                  <th className="py-2 font-medium text-right">Shops</th>
                  <th className="py-2 font-medium text-right">Mfg Purchases ₹</th>
                  <th className="py-2 font-medium text-right">Sub-Dist Sales ₹</th>
                  <th className="py-2 font-medium text-right">Combined ₹</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {distAnalytics.allDistributorStats.map((d) => (
                  <tr key={d.id} className={d.id === activeDistId ? `${theme.softBg} font-semibold` : ''}>
                    <td className="py-2.5 pr-2">
                      {d.name}{' '}
                      <span className="text-zinc-500 font-normal">
                        · {d.city} ({d.discountPct}% off)
                      </span>
                    </td>
                    <td className="py-2.5 text-right font-mono tabular-nums">{d.shopCount}</td>
                    <td className="py-2.5 text-right font-mono tabular-nums">
                      ₹{d.factoryBuys.toLocaleString('en-IN')}
                    </td>
                    <td className="py-2.5 text-right font-mono tabular-nums">
                      ₹{d.wholesaleOut.toLocaleString('en-IN')}
                    </td>
                    <td className={`py-2.5 text-right font-mono tabular-nums font-bold ${theme.primaryText}`}>
                      ₹{d.totalBrought.toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      );
    }

    // Desktop Profile View
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-6 bg-white border border-zinc-200 rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-4">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`w-11 h-11 rounded-full ${theme.primaryBg} text-white flex items-center justify-center font-bold shrink-0`}
              >
                {(activeDist?.businessName || 'D').charAt(0)}
              </div>
              <div className="min-w-0">
                <h2 className="text-base font-bold text-zinc-900 truncate">{activeDist?.businessName}</h2>
                <p className="text-xs text-zinc-500 truncate">
                  {activeDist?.name} · {partnerDiscountPct}% Partner Discount
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={openProfileEdit}
                className="px-2.5 py-1.5 text-xs font-semibold border border-zinc-300 rounded-lg hover:bg-zinc-50 cursor-pointer flex items-center gap-1"
              >
                <Pencil className="w-3 h-3" />
                {editingProfile ? (lang === 'ta' ? 'ரத்து' : 'Cancel') : lang === 'ta' ? 'திருத்து' : 'Edit'}
              </button>
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className={`px-2.5 py-1.5 text-xs font-semibold text-white rounded-lg cursor-pointer ${theme.primaryBg}`}
              >
                {t.signIn} / {t.signUp}
              </button>
            </div>
          </div>

          {profileSavedMsg && (
            <p className="text-xs text-emerald-700 font-medium">
              {lang === 'ta' ? 'ஏஜென்சி விவரங்கள் சேமிக்கப்பட்டன.' : 'Partner profile & business details saved.'}
            </p>
          )}

          {editingProfile ? (
            <form onSubmit={handleSaveProfile} className="space-y-2.5 text-xs">
              <input
                required
                value={profileDraft.businessName}
                onChange={(e) => setProfileDraft((p) => ({ ...p, businessName: e.target.value }))}
                placeholder="Business / Agency Name"
                className="w-full px-3 py-2 border border-zinc-300 rounded-lg"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={profileDraft.businessType}
                  onChange={(e) => setProfileDraft((p) => ({ ...p, businessType: e.target.value }))}
                  placeholder="Business Type"
                  className="w-full px-3 py-2 border border-zinc-300 rounded-lg"
                />
                <input
                  value={profileDraft.gstNumber}
                  onChange={(e) => setProfileDraft((p) => ({ ...p, gstNumber: e.target.value }))}
                  placeholder="GSTIN"
                  className="w-full px-3 py-2 border border-zinc-300 rounded-lg font-mono"
                />
                <input
                  value={profileDraft.tradeLicenseNo}
                  onChange={(e) => setProfileDraft((p) => ({ ...p, tradeLicenseNo: e.target.value }))}
                  placeholder="Trade License No."
                  className="w-full px-3 py-2 border border-zinc-300 rounded-lg font-mono"
                />
                <input
                  value={profileDraft.panNumber}
                  onChange={(e) => setProfileDraft((p) => ({ ...p, panNumber: e.target.value }))}
                  placeholder="PAN Number"
                  className="w-full px-3 py-2 border border-zinc-300 rounded-lg font-mono"
                />
                <input
                  required
                  value={profileDraft.phone}
                  onChange={(e) => setProfileDraft((p) => ({ ...p, phone: e.target.value }))}
                  placeholder="Phone"
                  className="w-full px-3 py-2 border border-zinc-300 rounded-lg"
                />
                <input
                  required
                  value={profileDraft.city}
                  onChange={(e) => setProfileDraft((p) => ({ ...p, city: e.target.value }))}
                  placeholder="City"
                  className="w-full px-3 py-2 border border-zinc-300 rounded-lg"
                />
              </div>
              <textarea
                rows={2}
                required
                value={profileDraft.address}
                onChange={(e) => setProfileDraft((p) => ({ ...p, address: e.target.value }))}
                placeholder="Address"
                className="w-full px-3 py-2 border border-zinc-300 rounded-lg"
              />
              <label className="flex items-center justify-between gap-2 p-2.5 border border-dashed border-zinc-300 rounded-lg cursor-pointer bg-zinc-50">
                <span className="flex items-center gap-1.5 text-zinc-700 truncate">
                  <Upload className="w-3.5 h-3.5 shrink-0" />
                  {profileDraft.businessDocName || 'Upload GST / Trade License Certificate'}
                </span>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  className="hidden"
                  onChange={(e) => handleProfileDocUpload(e.target.files?.[0])}
                />
              </label>
              <button
                type="submit"
                className={`px-4 py-2 text-xs font-semibold text-white rounded-lg cursor-pointer ${theme.primaryBg}`}
              >
                {lang === 'ta' ? 'சேமி' : 'Save Business Details'}
              </button>
            </form>
          ) : (
            <div className="space-y-2 text-xs text-zinc-700">
              <div className="flex items-center gap-2">
                <User className="w-4 h-4 text-zinc-400" />
                <span>
                  {activeDist?.phone} · {activeDist?.city}
                </span>
              </div>
              <div className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-zinc-400 shrink-0 mt-0.5" />
                <span>{activeDist?.address}</span>
              </div>
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-zinc-100 font-mono text-[11px]">
                <div>
                  <span className="text-zinc-400 block">GSTIN</span>
                  <span className="font-semibold">{activeDist?.gstNumber || 'Not set'}</span>
                </div>
                <div>
                  <span className="text-zinc-400 block">Trade License</span>
                  <span className="font-semibold">{activeDist?.tradeLicenseNo || 'Verified'}</span>
                </div>
                <div>
                  <span className="text-zinc-400 block">Business Type</span>
                  <span>{activeDist?.businessType || 'Wholesale'}</span>
                </div>
                <div>
                  <span className="text-zinc-400 block">Document</span>
                  <span className="text-emerald-700 flex items-center gap-1">
                    <FileText className="w-3 h-3" />
                    {activeDist?.businessDocName || 'Verified on file'}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-6 bg-white border border-zinc-200 rounded-2xl p-6 space-y-4">
          <h3 className="text-base font-bold text-zinc-900 font-display">{t.paymentDetails}</h3>
          <div className="space-y-3 text-xs">
            <div className="p-3 rounded-xl border border-zinc-200 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CreditCard className={`w-4 h-4 ${theme.primaryText}`} />
                <span className="font-semibold">GSTIN</span>
              </div>
              <input
                type="text"
                value={gstNumber}
                onChange={(e) => setGstNumber(e.target.value)}
                className="px-2.5 py-1.5 border border-zinc-300 rounded-lg font-mono w-44"
              />
            </div>
            <div className="p-3 rounded-xl border border-zinc-200 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Building2 className={`w-4 h-4 ${theme.primaryText}`} />
                <span className="font-semibold">Bank Account</span>
              </div>
              <input
                type="text"
                value={bankAccount}
                onChange={(e) => setBankAccount(e.target.value)}
                className="px-2.5 py-1.5 border border-zinc-300 rounded-lg font-mono w-48"
              />
            </div>
            <div className="p-3 rounded-xl border border-zinc-200 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Wallet className={`w-4 h-4 ${theme.primaryText}`} />
                <span className="font-semibold">Business UPI</span>
              </div>
              <input
                type="text"
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                className="px-2.5 py-1.5 border border-zinc-300 rounded-lg font-mono w-44"
              />
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-full flex bg-[#F8F7F4]">
      {/* Desktop B2B SaaS Left Sidebar */}
      <aside className="hidden lg:flex w-60 shrink-0 bg-white border-r border-zinc-200 flex-col justify-between no-print">
        <div>
          <div className="h-16 px-4 border-b border-zinc-200/80 flex items-center">
            <button
              type="button"
              onClick={() => setDistPage('dashboard')}
              className="text-left cursor-pointer w-full"
            >
              <BrandLogo
                size="sm"
                textClassName={`text-sm ${theme.primaryText}`}
                subText={lang === 'ta' ? 'பி2பி பார்ட்னர் தளம்' : 'B2B Partner ERP'}
              />
            </button>
          </div>

          <nav className="p-3 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = distPage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setDistPage(item.id)}
                  className={`w-full px-3 py-2.5 rounded-xl text-xs font-medium flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                    active
                      ? `${theme.softBg} ${theme.primaryText} font-semibold`
                      : 'text-zinc-600 hover:bg-zinc-100/70 hover:text-zinc-900'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badge && (
                    <span
                      className={`text-[10px] font-mono font-bold tabular-nums px-1.5 py-0.5 rounded-md ${
                        active ? 'bg-white/80 text-zinc-900' : 'bg-zinc-100 text-zinc-600'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Pinned Partner Identity Card */}
        <div className="p-3 border-t border-zinc-200/80">
          <div className="p-3 rounded-xl bg-[#F8F7F4] border border-zinc-200/80 space-y-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`w-8 h-8 rounded-full ${theme.primaryBg} text-white flex items-center justify-center text-xs font-bold shrink-0`}
              >
                {(activeDist?.businessName || 'D').charAt(0)}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-zinc-900 truncate">
                  {activeDist?.businessName || activeDist?.name}
                </p>
                <p className="text-[10px] font-mono text-zinc-500 truncate">
                  {activeDist?.city} · {partnerDiscountPct}% off
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="w-full py-1.5 text-[11px] font-semibold bg-white border border-zinc-300 rounded-lg hover:bg-zinc-50 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <LogIn className="w-3 h-3" />
              <span>{lang === 'ta' ? 'கணக்கு மாற்று' : 'Switch / Apply'}</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean Contextual Top Workspace Bar (Notification Bell + Bulk Cart) */}
        <header className="bg-white/95 backdrop-blur-md border-b border-zinc-200/80 sticky top-0 z-30 no-print">
          <div className="px-6 h-16 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <h1 className="text-base font-bold font-display text-zinc-900 truncate">{activeNavMeta.label}</h1>
              <p className="text-xs text-zinc-500 truncate">{activeNavMeta.subtitle}</p>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotificationsOpen((v) => !v)}
                  className="h-10 w-10 flex items-center justify-center relative rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-700 cursor-pointer"
                  aria-label="Notifications"
                >
                  <Bell className="w-4 h-4" />
                  {unreadNotifCount > 0 && (
                    <span
                      className={`absolute -top-1 -right-1 ${theme.primaryBg} text-white text-[10px] font-mono font-bold tabular-nums min-w-[18px] h-[18px] px-1 rounded-full flex items-center justify-center`}
                    >
                      {unreadNotifCount}
                    </span>
                  )}
                </button>

                {notificationsOpen && (
                  <div className="absolute right-0 mt-2 w-80 bg-white border border-zinc-200 rounded-2xl shadow-xl p-4 space-y-3 z-50">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-sm font-bold text-zinc-900 font-display">
                          {lang === 'ta' ? 'அறிவிப்புகள்' : 'Partner Alerts'}
                        </h3>
                        <p className="text-[11px] text-zinc-500">{unreadNotifCount} unread updates</p>
                      </div>
                      {unreadNotifCount > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            const all: Record<string, boolean> = {};
                            distNotifications.forEach((n) => {
                              all[n.id] = true;
                            });
                            setReadNotifIds(all);
                          }}
                          className={`text-[11px] font-semibold cursor-pointer ${theme.primaryText}`}
                        >
                          {lang === 'ta' ? 'அனைத்தும் படித்தது' : 'Mark read'}
                        </button>
                      )}
                    </div>
                    <div className="divide-y divide-zinc-100 max-h-72 overflow-y-auto">
                      {distNotifications.map((n) => {
                        const read = !!readNotifIds[n.id];
                        return (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              setReadNotifIds((p) => ({ ...p, [n.id]: true }));
                              setNotificationsOpen(false);
                              setDistPage(n.targetView);
                            }}
                            className={`w-full py-2.5 px-2 text-left flex items-start justify-between gap-2 hover:bg-zinc-50 rounded-xl cursor-pointer ${
                              read ? 'opacity-65' : ''
                            }`}
                          >
                            <div className="min-w-0 space-y-0.5">
                              <p className="text-xs font-semibold text-zinc-900 truncate">{n.title}</p>
                              <p className="text-[11px] text-zinc-500 truncate">{n.subtitle}</p>
                            </div>
                            {!read && (
                              <span className={`text-[10px] font-semibold shrink-0 ${theme.primaryText}`}>New</span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setCartOpen(true)}
                className={`h-10 flex items-center gap-2 px-4 text-xs font-semibold text-white rounded-xl cursor-pointer whitespace-nowrap ${theme.primaryBg} ${theme.primaryHover}`}
              >
                <ShoppingBag className="w-4 h-4" />
                <span>
                  {lang === 'ta' ? 'பல்க் கூடை' : 'Bulk Cart'} ({wholesalePacksCount})
                </span>
              </button>
            </div>
          </div>

          {/* Compact Mobile-Break Fallback Strip for Tablet Widths < lg */}
          <div className="lg:hidden px-6 pb-2.5 flex items-center gap-2 overflow-x-auto">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setDistPage(item.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
                  distPage === item.id
                    ? `${theme.primaryBg} text-white`
                    : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </header>

        <main className="flex-1 p-6 max-w-6xl w-full mx-auto">{renderDesktopSection()}</main>
      </div>

      {/* Wholesale Bulk Cart Slide-Over Drawer */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex justify-end">
          <div className="w-full max-w-md bg-white h-full flex flex-col shadow-2xl border-l border-zinc-200">
            <div className={`px-6 py-4 border-b border-zinc-200 ${theme.softBg} flex items-center justify-between`}>
              <h3 className="text-lg font-semibold text-zinc-900 font-display">
                {lang === 'ta' ? 'ஹோல்சேல் ஆர்டர் கூடை' : 'Wholesale Bulk Cart'}
              </h3>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                className="p-2 text-zinc-500 hover:text-zinc-900 rounded-lg hover:bg-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {wholesaleEntries.length === 0 ? (
                <p className="text-sm text-zinc-500 text-center py-12">
                  {lang === 'ta' ? 'கூடை காலியாக உள்ளது.' : 'Your bulk cart is empty.'}
                </p>
              ) : (
                wholesaleEntries.map(({ prod, qty, total, belowMoq }) => (
                  <div key={prod.id} className="pb-3 border-b border-zinc-100 text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold text-zinc-900">{lang === 'ta' ? prod.nameTa : prod.nameEn}</p>
                        <p className="font-mono text-zinc-500 mt-0.5">
                          ₹{prod.wholesalePrice} × {qty} packs (MOQ {prod.minWholesaleQty})
                        </p>
                      </div>
                      <span className="font-mono font-bold tabular-nums text-zinc-900">
                        ₹{total.toLocaleString('en-IN')}
                      </span>
                    </div>
                    {belowMoq && (
                      <div className="flex items-center justify-between text-[11px] text-rose-700 bg-rose-50 px-2.5 py-1 rounded">
                        <span>Below MOQ ({prod.minWholesaleQty} packs)</span>
                        <button
                          type="button"
                          onClick={() =>
                            setWholesaleCart((p) => ({ ...p, [prod.id]: prod.minWholesaleQty }))
                          }
                          className="font-semibold underline cursor-pointer"
                        >
                          Set MOQ
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>

            {wholesaleEntries.length > 0 && (
              <div className="p-6 border-t border-zinc-200 bg-[#F8F7F4] space-y-3.5">
                <div className="space-y-1.5">
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Tag className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={distCouponInput}
                        onChange={(e) => setDistCouponInput(e.target.value)}
                        placeholder={distributorOffers[0] ? `Promo: ${distributorOffers[0].code}` : 'Promo Code'}
                        className="w-full pl-8 pr-2.5 py-1.5 text-xs font-mono border border-zinc-300 rounded-lg bg-white uppercase"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => handleApplyDistCoupon()}
                      className="px-3 py-1.5 text-xs font-semibold bg-zinc-900 text-white rounded-lg cursor-pointer"
                    >
                      Apply
                    </button>
                  </div>
                  {distributorOffers.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {distributorOffers.map((off) => (
                        <button
                          key={off.id}
                          type="button"
                          onClick={() => handleApplyDistCoupon(off.code)}
                          className="px-2 py-0.5 text-[10px] font-mono font-semibold bg-amber-50 border border-amber-200 text-amber-900 rounded cursor-pointer hover:bg-amber-100"
                        >
                          {off.code} ({off.discountType === 'percent' ? `${off.discountValue}%` : `₹${off.discountValue}`})
                        </button>
                      ))}
                    </div>
                  )}
                  {distCouponError && <p className="text-[11px] text-rose-600">{distCouponError}</p>}
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-zinc-700">{t.paymentDetails}</label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['Bank Transfer', 'UPI', 'Credit 15 Days'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setPaymentMethod(m)}
                        className={`py-2 text-xs font-medium rounded-lg border cursor-pointer ${
                          paymentMethod === m
                            ? `${theme.primaryBg} text-white border-transparent`
                            : 'bg-white text-zinc-700 border-zinc-300'
                        }`}
                      >
                        {m === 'Credit 15 Days' ? '15d Credit' : m}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    value={bulkPaymentRef}
                    onChange={(e) => setBulkPaymentRef(e.target.value)}
                    placeholder="NEFT / UPI Reference (optional)"
                    className="w-full px-3 py-1.5 text-xs font-mono border border-zinc-300 rounded-lg bg-white"
                  />
                </div>

                <div className="space-y-1 text-xs pt-2 border-t border-zinc-200">
                  <div className="flex justify-between text-zinc-600">
                    <span>Gross Wholesale Subtotal</span>
                    <span className="font-mono">₹{wholesaleSubtotal.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between text-emerald-700">
                    <span>Partner Tier Discount ({partnerDiscountPct}%)</span>
                    <span className="font-mono">-₹{partnerDiscountAmount.toLocaleString('en-IN')}</span>
                  </div>
                  {volumeBonusAmount > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <span>Bulk Volume Slab ({volumeBonusPct}%)</span>
                      <span className="font-mono">-₹{volumeBonusAmount.toLocaleString('en-IN')}</span>
                    </div>
                  )}
                  {distCouponInfo.valid && (
                    <div className="flex justify-between text-emerald-700">
                      <span>Coupon ({distCouponInfo.label})</span>
                      <span className="font-mono">-₹{distCouponInfo.amount.toLocaleString('en-IN')}</span>
                    </div>
                  )}
                  <div className="flex justify-between items-center pt-1.5 border-t border-zinc-200">
                    <span className="text-sm font-medium text-zinc-700">Net Wholesale Total</span>
                    <span className={`text-xl font-bold font-mono tabular-nums ${theme.primaryText}`}>
                      ₹{wholesaleNetTotal.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>

                {hasMoqViolation && (
                  <p className="text-xs text-rose-700 font-medium flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    Adjust items below Minimum Order Quantity (MOQ) before placing order.
                  </p>
                )}

                <button
                  type="button"
                  disabled={submitting || hasMoqViolation}
                  onClick={handlePlaceWholesaleOrder}
                  className={`w-full py-3 text-white text-sm font-semibold rounded-xl cursor-pointer disabled:opacity-50 ${theme.primaryBg} ${theme.primaryHover}`}
                >
                  {submitting ? '...' : t.checkout}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {sharedModals}
    </div>
  );
}

function DistributorAuthModal({
  lang,
  theme,
  authMode,
  setAuthMode,
  signInInput,
  setSignInInput,
  signInPassword,
  setSignInPassword,
  signUpForm,
  setSignUpForm,
  approvedDistributors,
  pendingDistributors,
  authStatusMsg,
  onQuickSelect,
  onSignIn,
  onSignUp,
  onClose,
}: {
  lang: Language;
  theme: AppTheme;
  authMode: 'signin' | 'signup';
  setAuthMode: (m: 'signin' | 'signup') => void;
  signInInput: string;
  setSignInInput: (v: string) => void;
  signInPassword: string;
  setSignInPassword: (v: string) => void;
  signUpForm: {
    name: string;
    businessName: string;
    businessType: string;
    gstNumber: string;
    tradeLicenseNo: string;
    panNumber: string;
    businessDocName: string;
    businessDocUrl: string;
    phone: string;
    email: string;
    city: string;
    address: string;
    password: string;
  };
  setSignUpForm: React.Dispatch<
    React.SetStateAction<{
      name: string;
      businessName: string;
      businessType: string;
      gstNumber: string;
      tradeLicenseNo: string;
      panNumber: string;
      businessDocName: string;
      businessDocUrl: string;
      phone: string;
      email: string;
      city: string;
      address: string;
      password: string;
    }>
  >;
  approvedDistributors: UserAccount[];
  pendingDistributors: UserAccount[];
  authStatusMsg: { type: 'error' | 'pending' | 'success'; text: string } | null;
  onQuickSelect: (id: string) => void;
  onSignIn: (e: React.FormEvent) => void;
  onSignUp: (e: React.FormEvent) => void;
  onClose: () => void;
}) {
  const t = COPY[lang];

  const handleDocUpload = (file?: File | null) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setSignUpForm((p) => ({
          ...p,
          businessDocName: file.name,
          businessDocUrl: reader.result as string,
        }));
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border border-zinc-200 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1 p-1 bg-zinc-100 rounded-lg">
            <button
              type="button"
              onClick={() => setAuthMode('signin')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                authMode === 'signin' ? `${theme.primaryBg} text-white` : 'text-zinc-600'
              }`}
            >
              {lang === 'ta' ? 'உள்நுழைக (Sign In)' : 'Distributor Login'}
            </button>
            <button
              type="button"
              onClick={() => setAuthMode('signup')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                authMode === 'signup' ? `${theme.primaryBg} text-white` : 'text-zinc-600'
              }`}
            >
              {lang === 'ta' ? 'விண்ணப்பம் (Apply)' : 'Apply for Distributor'}
            </button>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 text-zinc-500 hover:text-zinc-900 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {authStatusMsg && (
          <div
            className={`p-3 rounded-xl text-xs border ${
              authStatusMsg.type === 'pending'
                ? 'bg-indigo-50 border-indigo-200 text-indigo-900'
                : authStatusMsg.type === 'error'
                  ? 'bg-rose-50 border-rose-200 text-rose-800'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-900'
            }`}
          >
            {authStatusMsg.text}
          </div>
        )}

        {authMode === 'signin' ? (
          <div className="space-y-4">
            <form onSubmit={onSignIn} className="space-y-2.5">
              <input
                required
                type="text"
                value={signInInput}
                onChange={(e) => setSignInInput(e.target.value)}
                placeholder={lang === 'ta' ? 'மொபைல் எண் அல்லது மின்னஞ்சல்' : 'Phone number or Email'}
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg"
              />
              <input
                required
                type="password"
                value={signInPassword}
                onChange={(e) => setSignInPassword(e.target.value)}
                placeholder={lang === 'ta' ? 'கடவுச்சொல் (Password)' : 'Password'}
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg"
              />
              <button
                type="submit"
                className={`w-full py-2.5 text-xs font-semibold text-white rounded-lg cursor-pointer ${theme.primaryBg}`}
              >
                {lang === 'ta' ? 'சரிபார்த்து உள்நுழைக' : 'Verify & Sign In'}
              </button>
            </form>

            {pendingDistributors.length > 0 && (
              <div className="p-3 bg-indigo-50/70 border border-indigo-200 rounded-xl space-y-1.5">
                <p className="text-[11px] font-semibold text-indigo-950">{t.pendingApproval}:</p>
                {pendingDistributors.map((p) => (
                  <div key={p.id} className="text-xs text-indigo-800 flex items-center justify-between gap-2">
                    <span className="truncate">{p.businessName || p.name}</span>
                    <span className="font-mono text-[11px] shrink-0">{p.phone}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="pt-3 border-t border-zinc-100 space-y-2">
              <p className="text-xs font-medium text-zinc-700">
                {lang === 'ta' ? 'சரிபார்க்கப்பட்ட டிஸ்ட்ரிபியூட்டர்கள்:' : 'Verified Distributor Partners:'}
              </p>
              <div className="space-y-1.5 max-h-36 overflow-y-auto">
                {approvedDistributors.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => onQuickSelect(d.id)}
                    className="w-full p-2.5 text-left border border-zinc-200 rounded-lg hover:bg-zinc-50 text-xs flex justify-between items-center cursor-pointer"
                  >
                    <span className="min-w-0 pr-2">
                      <span className="font-semibold text-zinc-900 block truncate">{d.businessName}</span>
                      <span className="text-[11px] text-emerald-700">
                        {d.name} · {d.distributorDiscountPct || 5}% off
                      </span>
                    </span>
                    <span className="text-zinc-500 shrink-0">{d.city}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <form onSubmit={onSignUp} className="space-y-2.5">
            <p className="text-[11px] text-indigo-900 bg-indigo-50 border border-indigo-200 rounded-lg p-2.5">
              {lang === 'ta'
                ? 'பதிவு செய்த பின் சூப்பர் அட்மின் உங்கள் வணிக ஆவணங்களை சரிபார்த்து ஒப்புதல் அளிப்பார்.'
                : 'Submit your business details & license document. Admin approval unlocks wholesale ordering.'}
            </p>
            <input
              required
              type="text"
              placeholder={lang === 'ta' ? 'ஏஜென்சி / நிறுவனத்தின் பெயர் *' : 'Agency / Business Name *'}
              value={signUpForm.businessName}
              onChange={(e) => setSignUpForm((p) => ({ ...p, businessName: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={signUpForm.businessType}
                onChange={(e) => setSignUpForm((p) => ({ ...p, businessType: e.target.value }))}
                className="px-2.5 py-2 text-xs border border-zinc-300 rounded-lg bg-white"
              >
                <option value="Wholesale & Agency">Wholesale & Agency</option>
                <option value="Supermarket Chain">Supermarket Chain</option>
                <option value="Temple Supply Trader">Temple Supply Trader</option>
                <option value="Regional Stockist">Regional Stockist</option>
              </select>
              <input
                type="text"
                placeholder={lang === 'ta' ? 'உரிமையாளர் பெயர்' : 'Contact Person'}
                value={signUpForm.name}
                onChange={(e) => setSignUpForm((p) => ({ ...p, name: e.target.value }))}
                className="px-3 py-2 text-xs border border-zinc-300 rounded-lg"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="GSTIN"
                value={signUpForm.gstNumber}
                onChange={(e) => setSignUpForm((p) => ({ ...p, gstNumber: e.target.value }))}
                className="px-3 py-2 text-xs border border-zinc-300 rounded-lg font-mono"
              />
              <input
                type="text"
                placeholder="Trade License No."
                value={signUpForm.tradeLicenseNo}
                onChange={(e) => setSignUpForm((p) => ({ ...p, tradeLicenseNo: e.target.value }))}
                className="px-3 py-2 text-xs border border-zinc-300 rounded-lg font-mono"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="PAN Number"
                value={signUpForm.panNumber}
                onChange={(e) => setSignUpForm((p) => ({ ...p, panNumber: e.target.value }))}
                className="px-3 py-2 text-xs border border-zinc-300 rounded-lg font-mono"
              />
              <input
                required
                type="tel"
                placeholder={lang === 'ta' ? 'மொபைல் எண் *' : 'Phone Number *'}
                value={signUpForm.phone}
                onChange={(e) => setSignUpForm((p) => ({ ...p, phone: e.target.value }))}
                className="px-3 py-2 text-xs border border-zinc-300 rounded-lg"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="email"
                placeholder={lang === 'ta' ? 'மின்னஞ்சல்' : 'Email'}
                value={signUpForm.email}
                onChange={(e) => setSignUpForm((p) => ({ ...p, email: e.target.value }))}
                className="px-3 py-2 text-xs border border-zinc-300 rounded-lg"
              />
              <input
                type="text"
                placeholder={lang === 'ta' ? 'நகரம்' : 'City'}
                value={signUpForm.city}
                onChange={(e) => setSignUpForm((p) => ({ ...p, city: e.target.value }))}
                className="px-3 py-2 text-xs border border-zinc-300 rounded-lg"
              />
            </div>
            <input
              type="text"
              placeholder={lang === 'ta' ? 'முகவரி' : 'Full Business Address'}
              value={signUpForm.address}
              onChange={(e) => setSignUpForm((p) => ({ ...p, address: e.target.value }))}
              className="w-full px-3 py-2 text-xs border border-zinc-300 rounded-lg"
            />
            <label className="flex items-center justify-between gap-2 p-2.5 border border-dashed border-zinc-300 rounded-lg cursor-pointer bg-zinc-50 text-xs">
              <span className="flex items-center gap-1.5 text-zinc-700 truncate">
                <Upload className="w-3.5 h-3.5 shrink-0" />
                {signUpForm.businessDocName || (lang === 'ta' ? 'GST / உரிமம் அப்லோட் செய்க' : 'Upload GST / Trade License (PDF/Img)')}
              </span>
              <input
                type="file"
                accept="image/*,.pdf"
                className="hidden"
                onChange={(e) => handleDocUpload(e.target.files?.[0])}
              />
            </label>
            <input
              required
              type="password"
              minLength={4}
              placeholder={lang === 'ta' ? 'கடவுச்சொல் (குறைந்தது 4 எழுத்து) *' : 'Password (min 4 chars) *'}
              value={signUpForm.password}
              onChange={(e) => setSignUpForm((p) => ({ ...p, password: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg"
            />
            <button
              type="submit"
              className={`w-full py-2.5 text-xs font-semibold text-white rounded-lg cursor-pointer ${theme.primaryBg}`}
            >
              {lang === 'ta' ? 'சரிபார்ப்புக்கு விண்ணப்பி' : 'Submit Distributor Application'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
