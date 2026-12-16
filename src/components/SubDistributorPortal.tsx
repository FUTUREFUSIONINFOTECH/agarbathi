import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  Bell,
  Boxes,
  Building2,
  CheckCircle2,
  ChevronRight,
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
  Truck,
  User,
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

interface SubDistributorPortalProps {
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
    role: 'sub_distributor';
    parentDistributorId?: string;
    parentDistributorName?: string;
    source?: 'self' | 'super_admin' | 'distributor';
  }) => Promise<{ user?: UserAccount; error?: string }>;
  onLoginUser: (payload: {
    identifier?: string;
    password?: string;
    role: 'sub_distributor';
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
        | 'phone'
        | 'email'
        | 'city'
        | 'address'
      >
    >
  ) => Promise<UserAccount | null>;
  onMarkOrderPaid: (orderNumber: number, paymentRef?: string) => Promise<void>;
  onUpdateOrderStage: (
    orderNumber: number,
    status: OrderStage,
    courierPartner?: string,
    estimatedDelivery?: string
  ) => Promise<void>;
}

type ShopPage =
  | 'dashboard'
  | 'shop'
  | 'orders'
  | 'payments'
  | 'sales_desk'
  | 'inventory'
  | 'reports'
  | 'profile';
type ShopMobileTab = ShopPage | 'cart';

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

const SHOP_STAGE_META: Record<OrderStage, { ta: string; en: string; pct: number }> = {
  order_placed: { ta: 'ஆர்டர் உறுதி', en: 'Order Confirmed', pct: 20 },
  manufacturing_qc: { ta: 'டிப்போ QC சரிபார்ப்பு', en: 'Distributor QC', pct: 40 },
  packed: { ta: 'பேக்கிங் முடிந்தது', en: 'Packed & Sealed', pct: 65 },
  out_for_delivery: { ta: 'டெலிவரிக்கு அனுப்பப்பட்டது', en: 'Out for Shop Delivery', pct: 85 },
  home_delivered: { ta: 'கடை / ஆபிஸ் டெலிவரி', en: 'Delivered to Shop / Office', pct: 100 },
};

function downloadShopInvoiceHtml(ord: Order, shopGstin: string) {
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
<title>Shop Invoice #${ord.orderNumber} - ${APP_NAME_EN}</title>
</head>
<body style="font-family:system-ui,-apple-system,sans-serif;color:#18181b;padding:32px;max-width:820px;margin:0 auto;">
  <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #92400e;padding-bottom:16px;margin-bottom:20px;">
    <div style="display:flex;align-items:center;gap:12px;">
      <img src="${logoSrc}" alt="${APP_NAME_EN}" style="width:52px;height:52px;border-radius:999px;object-fit:cover;border:1px solid #d97706;" />
      <div>
        <h1 style="margin:0;font-size:20px;color:#78350f;">${ord.sellerName}</h1>
        <p style="margin:2px 0 0;font-size:12px;color:#52525b;">${ord.channel === 'subdistributor_to_customer' ? 'Retail Customer Receipt' : 'Sub-Distributor Stock Invoice'}${shopGstin ? ` · GSTIN: ${shopGstin}` : ''}</p>
      </div>
    </div>
    <div style="text-align:right;font-size:12px;">
      <div style="font-size:16px;font-weight:700;">BILL #${ord.orderNumber}</div>
      <div>Tracking: ${ord.trackingCode || `PP-TRK-${ord.orderNumber}`}</div>
      <div>Date: ${new Date(ord.createdAt).toLocaleDateString('en-IN')}</div>
    </div>
  </div>
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;background:#fafaf9;padding:14px;border:1px solid #e4e4e7;border-radius:8px;margin-bottom:20px;font-size:12px;">
    <div>
      <div style="color:#71717a;font-weight:600;margin-bottom:4px;">Billed To</div>
      <div style="font-weight:700;font-size:13px;">${ord.buyerName}</div>
      <div>${ord.buyerPhone}</div>
      <div>${ord.deliveryAddress}</div>
    </div>
    <div style="text-align:right;">
      <div style="color:#71717a;font-weight:600;margin-bottom:4px;">Payment & Delivery</div>
      <div>Supplier: ${ord.sellerName}</div>
      <div>Payment: ${ord.paymentMethod} (${ord.paymentStatus})</div>
      ${ord.paymentRef ? `<div>Ref/UTR: ${ord.paymentRef}</div>` : ''}
      <div>Dispatch: ${ord.courierPartner || 'Regional Van Delivery'}</div>
    </div>
  </div>
  <table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:20px;">
    <thead>
      <tr style="background:#f4f4f5;text-align:left;">
        <th style="padding:8px;">#</th>
        <th style="padding:8px;">Item & SKU</th>
        <th style="padding:8px;text-align:right;">Qty</th>
        <th style="padding:8px;text-align:right;">Rate</th>
        <th style="padding:8px;text-align:right;">Total</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
  <div style="margin-left:auto;max-width:300px;font-size:13px;">
    <div style="display:flex;justify-content:space-between;padding:4px 0;"><span>Subtotal</span><span>₹${subtotal.toLocaleString('en-IN')}</span></div>
    ${discount > 0 ? `<div style="display:flex;justify-content:space-between;padding:4px 0;color:#047857;"><span>Discount</span><span>-₹${discount.toLocaleString('en-IN')}</span></div>` : ''}
    <div style="display:flex;justify-content:space-between;padding:8px 0;border-top:2px solid #18181b;font-weight:700;font-size:16px;"><span>Total Payable</span><span>₹${ord.totalAmount.toLocaleString('en-IN')}</span></div>
  </div>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Shop_Invoice_${ord.orderNumber}.html`;
  a.click();
  URL.revokeObjectURL(url);
}

export function SubDistributorPortal({
  products,
  categories,
  users,
  orders,
  lang,
  viewMode,
  theme,
  onPlaceOrder,
  onRegisterUser,
  onLoginUser,
  onUpdateUser,
  onMarkOrderPaid,
  onUpdateOrderStage,
}: SubDistributorPortalProps) {
  const t = COPY[lang];
  const subDistributors = users.filter((u) => u.role === 'sub_distributor');
  const approvedSubDists = subDistributors.filter((u) => u.verificationStatus === 'approved');
  const pendingSubDists = subDistributors.filter((u) => u.verificationStatus === 'pending');
  const approvedDistributors = users.filter(
    (u) => u.role === 'distributor' && u.verificationStatus === 'approved'
  );
  const retailCustomers = users.filter((u) => u.role === 'customer');

  const [activeShopId, setActiveShopId] = useState<string>(approvedSubDists[0]?.id || 'subdist-1');
  const activeShop =
    approvedSubDists.find((s) => s.id === activeShopId) || approvedSubDists[0];
  const parentDistributor =
    approvedDistributors.find((d) => d.id === activeShop?.parentDistributorId) ||
    approvedDistributors[0];

  const [shopPage, setShopPage] = useState<ShopPage>('dashboard');
  const [mobileTab, setMobileTab] = useState<ShopMobileTab>('dashboard');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCatId, setSelectedCatId] = useState<string>('all');
  const [cartOpen, setCartOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [readNotifIds, setReadNotifIds] = useState<Record<string, boolean>>({});

  // Cart to buy Wholesale Stock from Parent Distributor
  const [stockCart, setStockCart] = useState<Record<string, number>>({
    'prod-1': 20,
    'prod-2': 15,
  });
  const [stockPaymentMethod, setStockPaymentMethod] = useState<
    'Credit 15 Days' | 'Bank Transfer' | 'UPI' | 'Cash on Delivery'
  >('Credit 15 Days');
  const [stockPaymentRef, setStockPaymentRef] = useState('');

  // Order Tracking & Invoice Modal
  const [orderTrackInput, setOrderTrackInput] = useState('');
  const [trackedOrderNumber, setTrackedOrderNumber] = useState<number | null>(null);
  const [invoiceModalOrder, setInvoiceModalOrder] = useState<Order | null>(null);

  // Payment Filter
  const [paymentFilter, setPaymentFilter] = useState<'all' | 'purchases' | 'retail' | 'pending'>('all');
  const [paymentRefDrafts, setPaymentRefDrafts] = useState<Record<string, string>>({});

  // Retail Counter Sales Desk State (Strictly Sub-Distributor -> Retail Customer MRP)
  const [retailBuyerId, setRetailBuyerId] = useState<string>(retailCustomers[0]?.id || '');
  const [retailBuyerName, setRetailBuyerName] = useState<string>(
    retailCustomers[0]?.name || 'Walk-in Retail Customer'
  );
  const [retailBuyerPhone, setRetailBuyerPhone] = useState<string>(
    retailCustomers[0]?.phone || '+91 98401 11223'
  );
  const [retailBuyerAddress, setRetailBuyerAddress] = useState<string>(
    retailCustomers[0]?.address || 'Local Counter Pickup'
  );
  const [retailPaymentMode, setRetailPaymentMode] = useState<
    'UPI' | 'Cash on Delivery' | 'Bank Transfer'
  >('UPI');
  const [retailDiscountPct, setRetailDiscountPct] = useState<number>(0);
  const [retailItems, setRetailItems] = useState<Record<string, number>>({ 'prod-1': 2, 'prod-2': 1 });
  const [lastCreatedReceipt, setLastCreatedReceipt] = useState<Order | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Profile Editing
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileDraft, setProfileDraft] = useState({
    businessName: '',
    businessType: '',
    gstNumber: '',
    tradeLicenseNo: '',
    name: '',
    phone: '',
    email: '',
    city: '',
    address: '',
  });
  const [profileSavedMsg, setProfileSavedMsg] = useState(false);

  // Auth Modal
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [signInInput, setSignInInput] = useState('');
  const [signInPassword, setSignInPassword] = useState('');
  const [authStatusMsg, setAuthStatusMsg] = useState<{
    type: 'error' | 'pending' | 'success';
    text: string;
  } | null>(null);
  const [signUpForm, setSignUpForm] = useState({
    businessName: '',
    businessType: 'Retail Pooja Store',
    name: '',
    gstNumber: '',
    tradeLicenseNo: '',
    phone: '',
    email: '',
    city: '',
    address: '',
    password: '',
    parentDistributorId: approvedDistributors[0]?.id || 'dist-1',
  });

  const activeProducts = products.filter((p) => p.active);
  const activeCategories = categories.filter((c) => c.active);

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

  // Shop Analytics: Wholesale Bought from Parent Distributor vs Retail Sales to Customers
  const shopAnalytics = useMemo(() => {
    const shopName = activeShop?.businessName || activeShop?.name || '';
    const parentDistId = parentDistributor?.id || '';
    const parentDistName =
      parentDistributor?.businessName ||
      parentDistributor?.name ||
      activeShop?.parentDistributorName ||
      '';

    const parentMfgPurchases = orders.filter(
      (o) =>
        o.channel === 'manufacturer_to_distributor' &&
        (o.buyerId === parentDistId || o.buyerName === parentDistName)
    );
    const parentSubDistDispatches = orders.filter(
      (o) =>
        o.channel === 'distributor_to_subdistributor' &&
        o.sellerName === parentDistName
    );

    const parentDistributorStockMap: Record<string, number> = {};
    for (const prod of activeProducts) {
      const boughtByParent = parentMfgPurchases.reduce(
        (sum, o) => sum + o.items.filter((i) => i.productId === prod.id).reduce((s, i) => s + i.qty, 0),
        0
      );
      const soldByParent = parentSubDistDispatches.reduce(
        (sum, o) => sum + o.items.filter((i) => i.productId === prod.id).reduce((s, i) => s + i.qty, 0),
        0
      );
      parentDistributorStockMap[prod.id] = Math.max(0, 60 + boughtByParent - soldByParent);
    }

    const distributorPurchases = orders.filter(
      (o) =>
        o.channel === 'distributor_to_subdistributor' &&
        (o.buyerId === activeShop?.id || o.buyerName === shopName)
    );
    const retailCustomerSales = orders.filter(
      (o) =>
        o.channel === 'subdistributor_to_customer' &&
        o.sellerName === shopName
    );

    const totalStockPurchased = distributorPurchases.reduce((s, o) => s + o.totalAmount, 0);
    const distPaidAmount = distributorPurchases
      .filter((o) => o.paymentStatus === 'Paid')
      .reduce((s, o) => s + o.totalAmount, 0);
    const pendingDistPayableOrders = distributorPurchases.filter((o) => o.paymentStatus === 'Pending');
    const pendingDistPayableAmount = pendingDistPayableOrders.reduce((s, o) => s + o.totalAmount, 0);

    const retailRevenue = retailCustomerSales.reduce((s, o) => s + o.totalAmount, 0);
    const retailProfit = retailCustomerSales.reduce((s, o) => s + Math.max(0, o.totalAmount - o.totalCost), 0);
    const retailCollectedAmount = retailCustomerSales
      .filter((o) => o.paymentStatus === 'Paid')
      .reduce((s, o) => s + o.totalAmount, 0);
    const pendingCustomerOrders = retailCustomerSales.filter((o) => o.paymentStatus === 'Pending');
    const retailPendingAmount = pendingCustomerOrders.reduce((s, o) => s + o.totalAmount, 0);

    const allPaymentOrders = [...distributorPurchases, ...retailCustomerSales].sort(
      (a, b) => b.orderNumber - a.orderNumber
    );

    const skuInventory = activeProducts.map((prod) => {
      const bought = distributorPurchases.reduce(
        (sum, o) => sum + o.items.filter((i) => i.productId === prod.id).reduce((s, i) => s + i.qty, 0),
        0
      );
      const sold = retailCustomerSales.reduce(
        (sum, o) => sum + o.items.filter((i) => i.productId === prod.id).reduce((s, i) => s + i.qty, 0),
        0
      );
      const onHand = Math.max(0, 25 + bought - sold);
      const parentAvailable = parentDistributorStockMap[prod.id] ?? 0;
      return { prod, bought, sold, onHand, parentAvailable };
    });

    const shopStockMap: Record<string, number> = {};
    for (const item of skuInventory) {
      shopStockMap[item.prod.id] = item.onHand;
    }

    const monthlyMap: Record<
      string,
      { month: string; distBought: number; retailSales: number; shopProfit: number; ordersCount: number }
    > = {};
    for (const o of distributorPurchases) {
      const m = (o.createdAt || '').slice(0, 7) || '2026-01';
      if (!monthlyMap[m]) {
        monthlyMap[m] = { month: m, distBought: 0, retailSales: 0, shopProfit: 0, ordersCount: 0 };
      }
      monthlyMap[m].distBought += o.totalAmount;
      monthlyMap[m].ordersCount += 1;
    }
    for (const o of retailCustomerSales) {
      const m = (o.createdAt || '').slice(0, 7) || '2026-01';
      if (!monthlyMap[m]) {
        monthlyMap[m] = { month: m, distBought: 0, retailSales: 0, shopProfit: 0, ordersCount: 0 };
      }
      monthlyMap[m].retailSales += o.totalAmount;
      monthlyMap[m].shopProfit += Math.max(0, o.totalAmount - o.totalCost);
      monthlyMap[m].ordersCount += 1;
    }
    const monthlyShopLedger = Object.values(monthlyMap).sort((a, b) => b.month.localeCompare(a.month));

    return {
      distributorPurchases,
      retailCustomerSales,
      totalStockPurchased,
      distPaidAmount,
      pendingDistPayableOrders,
      pendingDistPayableAmount,
      retailRevenue,
      retailProfit,
      retailCollectedAmount,
      pendingCustomerOrders,
      retailPendingAmount,
      allPaymentOrders,
      skuInventory,
      parentDistributorStockMap,
      shopStockMap,
      monthlyShopLedger,
    };
  }, [orders, activeShop, parentDistributor, activeProducts]);

  const totalShopStockPacks = useMemo(
    () => shopAnalytics.skuInventory.reduce((s, x) => s + x.onHand, 0),
    [shopAnalytics.skuInventory]
  );

  // Stock Cart Totals (from Parent Distributor at Wholesale Price)
  const stockCartEntries = Object.entries(stockCart)
    .map(([pid, qty]) => {
      const prod = activeProducts.find((p) => p.id === pid);
      if (!prod || qty <= 0) return null;
      return { prod, qty, total: prod.wholesalePrice * qty };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);
  const stockCartPacks = stockCartEntries.reduce((s, e) => s + e.qty, 0);
  const stockCartTotal = stockCartEntries.reduce((s, e) => s + e.total, 0);

  // Retail Customer Sale Totals (strictly Retail Price MRP)
  const retailSaleEntries = Object.entries(retailItems)
    .map(([pid, qty]) => {
      const prod = activeProducts.find((p) => p.id === pid);
      if (!prod || qty <= 0) return null;
      return {
        prod,
        qty,
        rate: prod.retailPrice,
        total: prod.retailPrice * qty,
        cost: prod.wholesalePrice * qty,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);
  const retailSubtotal = retailSaleEntries.reduce((s, e) => s + e.total, 0);
  const retailDiscountAmt = Math.round((retailSubtotal * retailDiscountPct) / 100);
  const retailNetTotal = Math.max(0, retailSubtotal - retailDiscountAmt);
  const retailEstCost = retailSaleEntries.reduce((s, e) => s + e.cost, 0);
  const retailEstProfit = Math.max(0, retailNetTotal - retailEstCost);

  const filteredStockOrders = useMemo(() => {
    const q = orderTrackInput.trim().replace('#', '').toLowerCase();
    if (!q) return shopAnalytics.distributorPurchases;
    return shopAnalytics.distributorPurchases.filter(
      (o) =>
        String(o.orderNumber).includes(q) ||
        (o.trackingCode || '').toLowerCase().includes(q)
    );
  }, [shopAnalytics.distributorPurchases, orderTrackInput]);

  const trackedStockOrder = useMemo(() => {
    if (trackedOrderNumber !== null) {
      return (
        shopAnalytics.distributorPurchases.find((o) => o.orderNumber === trackedOrderNumber) ||
        orders.find((o) => o.orderNumber === trackedOrderNumber) ||
        null
      );
    }
    return shopAnalytics.distributorPurchases[0] || null;
  }, [trackedOrderNumber, shopAnalytics.distributorPurchases, orders]);

  const filteredPaymentOrders = useMemo(() => {
    return shopAnalytics.allPaymentOrders.filter((o) => {
      if (paymentFilter === 'purchases') return o.channel === 'distributor_to_subdistributor';
      if (paymentFilter === 'retail') return o.channel === 'subdistributor_to_customer';
      if (paymentFilter === 'pending') return o.paymentStatus === 'Pending';
      return true;
    });
  }, [shopAnalytics.allPaymentOrders, paymentFilter]);

  const shopNotifications = useMemo(() => {
    const list: { id: string; title: string; subtitle: string; targetView: ShopPage }[] = [];
    shopAnalytics.distributorPurchases.slice(0, 3).forEach((ord) => {
      const st = SHOP_STAGE_META[ord.status];
      list.push({
        id: `shop-ord-${ord.id}-${ord.status}`,
        title: `Stock #${ord.orderNumber} · ${lang === 'ta' ? st.ta : st.en}`,
        subtitle: `From ${ord.sellerName} · ₹${ord.totalAmount.toLocaleString('en-IN')}`,
        targetView: 'orders',
      });
    });
    if (shopAnalytics.pendingDistPayableAmount > 0) {
      list.push({
        id: `shop-due-${shopAnalytics.pendingDistPayableAmount}`,
        title:
          lang === 'ta'
            ? `டிஸ்ட்ரிபியூட்டர் நிலுவை: ₹${shopAnalytics.pendingDistPayableAmount.toLocaleString('en-IN')}`
            : `Distributor Due: ₹${shopAnalytics.pendingDistPayableAmount.toLocaleString('en-IN')}`,
        subtitle: `${shopAnalytics.pendingDistPayableOrders.length} invoice(s) to settle`,
        targetView: 'payments',
      });
    }
    return list;
  }, [shopAnalytics, lang]);

  const unreadNotifCount = shopNotifications.filter((n) => !readNotifIds[n.id]).length;

  const handlePlaceDistributorRestock = async () => {
    if (!activeShop || !parentDistributor || stockCartEntries.length === 0) return;
    setSubmitting(true);
    const created = await onPlaceOrder({
      channel: 'distributor_to_subdistributor',
      buyerRole: 'sub_distributor',
      buyerId: activeShop.id,
      buyerName: activeShop.businessName || activeShop.name,
      buyerPhone: activeShop.phone,
      deliveryAddress: activeShop.address,
      sellerName: parentDistributor.businessName || parentDistributor.name,
      pricingTier: 'wholesale',
      items: stockCartEntries.map((e) => ({ productId: e.prod.id, qty: e.qty })),
      paymentMethod: stockPaymentMethod,
      paymentRef: stockPaymentRef.trim() || undefined,
    });
    setSubmitting(false);
    if (created) {
      setStockCart({});
      setStockPaymentRef('');
      setCartOpen(false);
      setTrackedOrderNumber(created.orderNumber);
      if (viewMode === 'mobile') {
        setMobileTab('orders');
      } else {
        setShopPage('orders');
      }
    }
  };

  const handleReorderStock = (ord: Order) => {
    setStockCart((prev) => {
      const next = { ...prev };
      for (const item of ord.items) {
        next[item.productId] = (next[item.productId] || 0) + item.qty;
      }
      return next;
    });
    if (viewMode === 'mobile') {
      setMobileTab('cart');
    } else {
      setCartOpen(true);
    }
  };

  const handleRecordRetailSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeShop || retailSaleEntries.length === 0 || !retailBuyerName.trim()) return;
    setSubmitting(true);
    const created = await onPlaceOrder({
      channel: 'subdistributor_to_customer',
      buyerRole: 'customer',
      buyerId: retailBuyerId || `walkin-${Date.now()}`,
      buyerName: retailBuyerName.trim(),
      buyerPhone: retailBuyerPhone.trim() || '+91 98400 00000',
      deliveryAddress: retailBuyerAddress.trim() || 'Shop Counter Pickup',
      sellerName: activeShop.businessName || activeShop.name,
      pricingTier: 'retail',
      items: retailSaleEntries.map((e) => ({ productId: e.prod.id, qty: e.qty })),
      paymentMethod: retailPaymentMode,
      couponCode: retailDiscountPct > 0 ? `SHOP-${retailDiscountPct}%` : undefined,
      discountAmount: retailDiscountAmt > 0 ? retailDiscountAmt : undefined,
    });
    setSubmitting(false);
    if (created) {
      setRetailItems({});
      setRetailDiscountPct(0);
      setLastCreatedReceipt(created);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeShop) return;
    await onUpdateUser(activeShop.id, profileDraft);
    setEditingProfile(false);
    setProfileSavedMsg(true);
    setTimeout(() => setProfileSavedMsg(false), 2500);
  };

  const openProfileEdit = () => {
    if (!activeShop) return;
    setProfileDraft({
      businessName: activeShop.businessName || '',
      businessType: activeShop.businessType || 'Retail Pooja Store',
      gstNumber: activeShop.gstNumber || '',
      tradeLicenseNo: activeShop.tradeLicenseNo || '',
      name: activeShop.name,
      phone: activeShop.phone,
      email: activeShop.email || '',
      city: activeShop.city,
      address: activeShop.address,
    });
    setEditingProfile((v) => !v);
  };

  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthStatusMsg(null);
    const res = await onLoginUser({
      identifier: signInInput,
      password: signInPassword,
      role: 'sub_distributor',
    });
    if (res.user && res.token) {
      setActiveShopId(res.user.id);
      setSignInPassword('');
      setAuthStatusMsg(null);
      setAuthModalOpen(false);
    } else if (res.error === 'pending_verification') {
      setAuthStatusMsg({
        type: 'pending',
        text:
          res.message ||
          (lang === 'ta'
            ? 'உங்கள் கடை விண்ணப்பம் டிஸ்ட்ரிபியூட்டர் ஒப்புதலில் உள்ளது.'
            : 'Your shop application is awaiting Parent Distributor approval.'),
      });
    } else {
      setAuthStatusMsg({
        type: 'error',
        text: res.message || (lang === 'ta' ? 'உள்நுழைவு தோல்வி.' : 'Invalid login details.'),
      });
    }
  };

  const handleQuickDemoSignIn = async (id: string) => {
    const res = await onLoginUser({ demoQuickLogin: true, userId: id, role: 'sub_distributor' });
    if (res.user && res.token) {
      setActiveShopId(res.user.id);
      setAuthStatusMsg(null);
      setAuthModalOpen(false);
    }
  };

  const handleSignUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!signUpForm.businessName.trim() || !signUpForm.phone.trim() || signUpForm.password.trim().length < 4) {
      setAuthStatusMsg({
        type: 'error',
        text:
          lang === 'ta'
            ? 'கடை பெயர், மொபைல் எண் மற்றும் குறைந்தது 4 எழுத்து கடவுச்சொல் அவசியம்.'
            : 'Shop name, phone, and a password (min 4 chars) are required.',
      });
      return;
    }
    const chosenParent = approvedDistributors.find((d) => d.id === signUpForm.parentDistributorId);
    const res = await onRegisterUser({
      name: signUpForm.name.trim() || signUpForm.businessName.trim(),
      businessName: signUpForm.businessName.trim(),
      businessType: signUpForm.businessType,
      gstNumber: signUpForm.gstNumber.trim(),
      tradeLicenseNo: signUpForm.tradeLicenseNo.trim(),
      phone: signUpForm.phone.trim(),
      email: signUpForm.email.trim(),
      city: signUpForm.city.trim(),
      address: signUpForm.address.trim(),
      password: signUpForm.password,
      role: 'sub_distributor',
      parentDistributorId: chosenParent?.id || signUpForm.parentDistributorId,
      parentDistributorName: chosenParent?.businessName || chosenParent?.name,
      source: 'self',
    });
    if (res.error) {
      setAuthStatusMsg({ type: 'error', text: res.error });
      return;
    }
    if (res.user) {
      setSignUpForm({
        businessName: '',
        businessType: 'Retail Pooja Store',
        name: '',
        gstNumber: '',
        tradeLicenseNo: '',
        phone: '',
        email: '',
        city: '',
        address: '',
        password: '',
        parentDistributorId: approvedDistributors[0]?.id || 'dist-1',
      });
      setAuthMode('signin');
      setSignInInput(res.user.phone);
      setAuthStatusMsg({
        type: 'pending',
        text:
          lang === 'ta'
            ? `${res.user.businessName || res.user.name} விண்ணப்பம் ${chosenParent?.businessName || 'டிஸ்ட்ரிபியூட்டருக்கு'} அனுப்பப்பட்டது.`
            : `Application for ${res.user.businessName || res.user.name} sent to ${chosenParent?.businessName || 'Parent Distributor'} for verification.`,
      });
    }
  };

  const handleExportShopCsv = () => {
    const rows = [
      ...shopAnalytics.distributorPurchases.map((o) => [
        (o.createdAt || '').slice(0, 7),
        `#${o.orderNumber}`,
        'Wholesale Stock Purchase (From Distributor)',
        o.sellerName,
        o.totalAmount,
        0,
        o.paymentMethod,
        o.paymentStatus,
        o.status,
      ]),
      ...shopAnalytics.retailCustomerSales.map((o) => [
        (o.createdAt || '').slice(0, 7),
        `#${o.orderNumber}`,
        'Retail Customer Sale (Counter POS)',
        o.buyerName,
        o.totalAmount,
        Math.max(0, o.totalAmount - o.totalCost),
        o.paymentMethod,
        o.paymentStatus,
        o.status,
      ]),
    ];
    const headers = ['Month', 'Order #', 'Channel', 'Party', 'Amount (INR)', 'Profit (INR)', 'Method', 'Payment', 'Stage'];
    const csv = [headers.join(','), ...rows.map((r) => r.map((c) => `"${c}"`).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pooja_shop_report_${activeShopId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const isMobile = viewMode === 'mobile';

  const navItems: {
    id: ShopPage;
    label: string;
    subtitle: string;
    icon: typeof Home;
    badge?: string;
  }[] = [
    {
      id: 'dashboard',
      label: lang === 'ta' ? 'டாஷ்போர்டு' : 'Dashboard',
      subtitle: lang === 'ta' ? 'கடை சுருக்கம் & சப்ளையர் நிலை' : 'Shop overview, supplier & quick counter tools',
      icon: Home,
    },
    {
      id: 'shop',
      label: lang === 'ta' ? 'டிஸ்ட்ரிபியூட்டர் ஆர்டர்' : 'Order from Distributor',
      subtitle: lang === 'ta' ? 'ஹோல்சேல் விலையில் கடைக்கு சரக்கு ஆர்டர்' : 'Restock cartons at Wholesale price from Parent Distributor',
      icon: Store,
      badge: stockCartPacks > 0 ? String(stockCartPacks) : undefined,
    },
    {
      id: 'orders',
      label: lang === 'ta' ? 'டெலிவரி டிராக்' : 'Incoming Deliveries',
      subtitle: lang === 'ta' ? 'கடை / ஆபிஸ் டெலிவரி நிலை & இன்வாய்ஸ்' : 'Track Distributor to Shop / Office dispatches',
      icon: Truck,
      badge:
        shopAnalytics.distributorPurchases.length > 0
          ? String(shopAnalytics.distributorPurchases.length)
          : undefined,
    },
    {
      id: 'sales_desk',
      label: lang === 'ta' ? 'கஸ்டமர் பில்லிங்' : 'Retail Counter POS',
      subtitle: lang === 'ta' ? 'கஸ்டமர்களுக்கு ரீடெய்ல் MRP விற்பனை' : 'Sell exclusively to Retail Customers at MRP',
      icon: FileText,
    },
    {
      id: 'inventory',
      label: lang === 'ta' ? 'கடை கையிருப்பு' : 'Shop Inventory',
      subtitle: lang === 'ta' ? 'கடை ஸ்டாக் & ரீஸ்டாக்' : 'Purchased vs Retail Sold SKU stock balance',
      icon: Boxes,
    },
    {
      id: 'payments',
      label: lang === 'ta' ? 'பேமெண்ட் கணக்கு' : 'Payments & Bills',
      subtitle: lang === 'ta' ? 'டிஸ்ட்ரிபியூட்டர் & கஸ்டமர் பில்கள்' : 'Distributor payables & counter collections',
      icon: Receipt,
      badge:
        shopAnalytics.pendingDistPayableOrders.length > 0
          ? String(shopAnalytics.pendingDistPayableOrders.length)
          : undefined,
    },
    {
      id: 'reports',
      label: lang === 'ta' ? 'கடை ரிப்போர்ட்' : 'Shop Reports & CSV',
      subtitle: lang === 'ta' ? 'கொள்முதல், விற்பனை & லாபம்' : 'Wholesale buys vs Retail profit & CSV export',
      icon: BarChart3,
    },
    {
      id: 'profile',
      label: t.profile,
      subtitle: lang === 'ta' ? 'கடை விவரம் & டிஸ்ட்ரிபியூட்டர்' : 'Shop KYC, Parent Distributor & account switch',
      icon: User,
    },
  ];

  const activeNavMeta = navItems.find((n) => n.id === shopPage) || navItems[0];

  const sharedModals = (
    <>
      {invoiceModalOrder && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-zinc-200 rounded-2xl max-w-xl w-full p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3 border-b border-zinc-200 pb-4">
              <BrandLogo
                size="lg"
                subText={`${invoiceModalOrder.sellerName} · Bill #${invoiceModalOrder.orderNumber}`}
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
              </div>
              <div className="sm:text-right space-y-0.5">
                <p className="text-zinc-500 font-semibold">Order & Payment</p>
                <p className="font-mono font-semibold text-zinc-900">
                  {invoiceModalOrder.trackingCode || `PP-TRK-${invoiceModalOrder.orderNumber}`}
                </p>
                <p className="text-zinc-700 font-medium">
                  {invoiceModalOrder.paymentMethod} · {invoiceModalOrder.paymentStatus}
                </p>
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

            <div className="border-t border-zinc-200 pt-3 flex justify-between text-sm font-bold text-zinc-900">
              <span>Net Total</span>
              <span className={`font-mono tabular-nums ${theme.primaryText}`}>
                ₹{invoiceModalOrder.totalAmount.toLocaleString('en-IN')}
              </span>
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-zinc-200 no-print">
              <button
                type="button"
                onClick={() => downloadShopInvoiceHtml(invoiceModalOrder, activeShop?.gstNumber || '')}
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
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-zinc-200 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1 p-1 bg-zinc-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('signin');
                    setAuthStatusMsg(null);
                  }}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                    authMode === 'signin' ? `${theme.primaryBg} text-white` : 'text-zinc-600'
                  }`}
                >
                  {lang === 'ta' ? 'கடை உள்நுழைவு' : 'Shop Login'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('signup');
                    setAuthStatusMsg(null);
                  }}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                    authMode === 'signup' ? `${theme.primaryBg} text-white` : 'text-zinc-600'
                  }`}
                >
                  {lang === 'ta' ? 'புதிய கடை பதிவு' : 'Apply as Shop / Sub-Dist'}
                </button>
              </div>
              <button
                type="button"
                onClick={() => setAuthModalOpen(false)}
                className="p-1.5 text-zinc-500 hover:text-zinc-900 cursor-pointer"
              >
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
                <form onSubmit={handleSignInSubmit} className="space-y-2.5">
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
                    placeholder={lang === 'ta' ? 'கடவுச்சொல்' : 'Password'}
                    className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg"
                  />
                  <button
                    type="submit"
                    className={`w-full py-2.5 text-xs font-semibold text-white rounded-lg cursor-pointer ${theme.primaryBg}`}
                  >
                    {lang === 'ta' ? 'உள்நுழைக' : 'Verify & Sign In'}
                  </button>
                </form>

                {pendingSubDists.length > 0 && (
                  <div className="p-3 bg-indigo-50/70 border border-indigo-200 rounded-xl space-y-1.5">
                    <p className="text-[11px] font-semibold text-indigo-950">
                      {t.pendingApproval} ({pendingSubDists.length}):
                    </p>
                    {pendingSubDists.map((p) => (
                      <div key={p.id} className="text-xs text-indigo-800 flex items-center justify-between gap-2">
                        <span className="truncate">
                          {p.businessName || p.name} ({p.parentDistributorName || 'Distributor'})
                        </span>
                        <span className="font-mono text-[11px] shrink-0">{p.phone}</span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="pt-3 border-t border-zinc-100 space-y-2">
                  <p className="text-xs font-medium text-zinc-700">
                    {lang === 'ta' ? 'அங்கீகரிக்கப்பட்ட கடைகள் & சப்-டிஸ்ட்ரிபியூட்டர்கள்:' : 'Approved Sub-Distributors & Shops:'}
                  </p>
                  <div className="space-y-1.5 max-h-40 overflow-y-auto">
                    {approvedSubDists.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => handleQuickDemoSignIn(s.id)}
                        className="w-full p-2.5 text-left border border-zinc-200 rounded-lg hover:bg-zinc-50 text-xs flex justify-between items-center cursor-pointer"
                      >
                        <span className="min-w-0 pr-2">
                          <span className="font-semibold text-zinc-900 block truncate">{s.businessName || s.name}</span>
                          <span className="text-[11px] text-emerald-700">
                            {s.businessType || 'Retail Shop'} · {s.parentDistributorName || 'Distributor'}
                          </span>
                        </span>
                        <span className="text-zinc-500 shrink-0">{s.city}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSignUpSubmit} className="space-y-2.5">
                <p className="text-[11px] text-indigo-900 bg-indigo-50 border border-indigo-200 rounded-lg p-2.5">
                  {lang === 'ta'
                    ? 'நீங்கள் தேர்ந்தெடுக்கும் டிஸ்ட்ரிபியூட்டர் உங்கள் கடையை சரிபார்த்து ஒப்புதல் அளித்த பின் ஹோல்சேல் ஆர்டர் செய்யலாம்.'
                    : 'Your selected Parent Distributor approves your shop application for wholesale restocking.'}
                </p>
                <label className="block space-y-1 text-xs">
                  <span className="font-semibold text-zinc-700">
                    {lang === 'ta' ? 'டிஸ்ட்ரிபியூட்டர் தேர்வு *' : 'Select Parent Distributor *'}
                  </span>
                  <select
                    value={signUpForm.parentDistributorId}
                    onChange={(e) => setSignUpForm((p) => ({ ...p, parentDistributorId: e.target.value }))}
                    className="w-full px-3 py-2 text-xs border border-zinc-300 rounded-lg bg-white"
                  >
                    {approvedDistributors.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.businessName || d.name} ({d.city})
                      </option>
                    ))}
                  </select>
                </label>
                <input
                  required
                  type="text"
                  placeholder={lang === 'ta' ? 'கடை / சூப்பர் மார்க்கெட் பெயர் *' : 'Shop / Supermarket Name *'}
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
                    <option value="Retail Pooja Store">Retail Pooja Store</option>
                    <option value="Supermarket">Supermarket</option>
                    <option value="Sub-Distributor Wholesale">Sub-Distributor Wholesale</option>
                    <option value="General Provision Store">General Provision Store</option>
                  </select>
                  <input
                    type="text"
                    placeholder="Owner Name"
                    value={signUpForm.name}
                    onChange={(e) => setSignUpForm((p) => ({ ...p, name: e.target.value }))}
                    className="px-3 py-2 text-xs border border-zinc-300 rounded-lg"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="GSTIN (Optional)"
                    value={signUpForm.gstNumber}
                    onChange={(e) => setSignUpForm((p) => ({ ...p, gstNumber: e.target.value }))}
                    className="px-3 py-2 text-xs border border-zinc-300 rounded-lg font-mono"
                  />
                  <input
                    type="text"
                    placeholder="Shop License No."
                    value={signUpForm.tradeLicenseNo}
                    onChange={(e) => setSignUpForm((p) => ({ ...p, tradeLicenseNo: e.target.value }))}
                    className="px-3 py-2 text-xs border border-zinc-300 rounded-lg font-mono"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    required
                    type="tel"
                    placeholder="Phone Number *"
                    value={signUpForm.phone}
                    onChange={(e) => setSignUpForm((p) => ({ ...p, phone: e.target.value }))}
                    className="px-3 py-2 text-xs border border-zinc-300 rounded-lg"
                  />
                  <input
                    type="text"
                    placeholder="City"
                    value={signUpForm.city}
                    onChange={(e) => setSignUpForm((p) => ({ ...p, city: e.target.value }))}
                    className="px-3 py-2 text-xs border border-zinc-300 rounded-lg"
                  />
                </div>
                <input
                  type="text"
                  placeholder="Full Shop Address"
                  value={signUpForm.address}
                  onChange={(e) => setSignUpForm((p) => ({ ...p, address: e.target.value }))}
                  className="w-full px-3 py-2 text-xs border border-zinc-300 rounded-lg"
                />
                <input
                  required
                  type="password"
                  minLength={4}
                  placeholder="Password (min 4 chars) *"
                  value={signUpForm.password}
                  onChange={(e) => setSignUpForm((p) => ({ ...p, password: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg"
                />
                <button
                  type="submit"
                  className={`w-full py-2.5 text-xs font-semibold text-white rounded-lg cursor-pointer ${theme.primaryBg}`}
                >
                  {lang === 'ta' ? 'டிஸ்ட்ரிபியூட்டர் ஒப்புதலுக்கு விண்ணப்பி' : 'Submit Shop Application'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );

  // ============================================================================
  // NATIVE MOBILE SHOP & SUB-DISTRIBUTOR APP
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
      const latestShipment = shopAnalytics.distributorPurchases[0] || null;
      const quickItems: { id: ShopPage; title: string; meta: string; icon: typeof Store }[] = [
        {
          id: 'shop',
          title: lang === 'ta' ? 'ஸ்டாக் ஆர்டர்' : 'Order Stock',
          meta: `${activeProducts.length} SKUs`,
          icon: Store,
        },
        {
          id: 'orders',
          title: lang === 'ta' ? 'டெலிவரி டிராக்' : 'Deliveries',
          meta: `${shopAnalytics.distributorPurchases.length} orders`,
          icon: Truck,
        },
        {
          id: 'sales_desk',
          title: lang === 'ta' ? 'கஸ்டமர் பில்' : 'Retail POS',
          meta: `${shopAnalytics.retailCustomerSales.length} bills`,
          icon: FileText,
        },
        {
          id: 'inventory',
          title: lang === 'ta' ? 'கடை ஸ்டாக்' : 'Shop Stock',
          meta: `${totalShopStockPacks} packs`,
          icon: Boxes,
        },
        {
          id: 'payments',
          title: lang === 'ta' ? 'பேமெண்ட்' : 'Payments',
          meta:
            shopAnalytics.pendingDistPayableAmount > 0
              ? `₹${shopAnalytics.pendingDistPayableAmount.toLocaleString('en-IN')} due`
              : 'Settled',
          icon: Receipt,
        },
        {
          id: 'reports',
          title: lang === 'ta' ? 'ரிப்போர்ட்' : 'Reports',
          meta: lang === 'ta' ? 'லாப விவரம்' : 'Retail P&L',
          icon: BarChart3,
        },
      ];

      return (
        <div className="space-y-4">
          <div className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-3">
            <div className="flex items-start justify-between gap-2.5">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-zinc-500 truncate">
                  {activeShop?.businessType || 'Retail Shop'} · {activeShop?.city}
                </p>
                <h2 className="text-base font-bold font-display text-zinc-900 truncate mt-0.5">
                  {activeShop?.businessName || activeShop?.name}
                </h2>
                <p className="text-[11px] font-mono text-zinc-500 mt-0.5 truncate">
                  Supplier: {parentDistributor?.businessName || activeShop?.parentDistributorName}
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
                <span>{lang === 'ta' ? 'ஸ்டாக் ஆர்டர்' : 'Buy Wholesale'}</span>
              </button>
              <button
                type="button"
                onClick={() => setMobileTab('sales_desk')}
                className="min-h-[42px] px-3.5 text-xs font-semibold border border-zinc-200 bg-[#F8F7F4] text-zinc-800 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <FileText className="w-4 h-4" />
                <span>{lang === 'ta' ? 'ரீடெய்ல் பில்' : 'Retail Bill'}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setMobileTab('reports')}
              className="bg-white border border-zinc-200 rounded-2xl p-3.5 text-left cursor-pointer"
            >
              <span className="text-[11px] text-zinc-500 block">
                {lang === 'ta' ? 'ரீடெய்ல் விற்பனை' : 'Retail Sales'}
              </span>
              <span className={`text-base font-bold font-mono tabular-nums mt-1 block ${theme.primaryText}`}>
                ₹{shopAnalytics.retailRevenue.toLocaleString('en-IN')}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setMobileTab('reports')}
              className="bg-white border border-zinc-200 rounded-2xl p-3.5 text-left cursor-pointer"
            >
              <span className="text-[11px] text-zinc-500 block">
                {lang === 'ta' ? 'கடை நிகர லாபம்' : 'Shop Margin'}
              </span>
              <span className="text-base font-bold font-mono tabular-nums text-emerald-700 mt-1 block">
                ₹{shopAnalytics.retailProfit.toLocaleString('en-IN')}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setMobileTab('payments')}
              className="bg-white border border-zinc-200 rounded-2xl p-3.5 text-left cursor-pointer"
            >
              <span className="text-[11px] text-zinc-500 block">
                {lang === 'ta' ? 'சப்ளையர் நிலுவை' : 'Supplier Dues'}
              </span>
              <span className="text-base font-bold font-mono tabular-nums text-amber-700 mt-1 block">
                ₹{shopAnalytics.pendingDistPayableAmount.toLocaleString('en-IN')}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setMobileTab('inventory')}
              className="bg-white border border-zinc-200 rounded-2xl p-3.5 text-left cursor-pointer"
            >
              <span className="text-[11px] text-zinc-500 block">
                {lang === 'ta' ? 'கடை கையிருப்பு' : 'Stock Ready'}
              </span>
              <span className="text-base font-bold font-mono tabular-nums text-zinc-900 mt-1 block">
                {totalShopStockPacks} packs
              </span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {quickItems.map((item) => {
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

          {latestShipment && (
            <div className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] text-zinc-500">
                    {lang === 'ta' ? 'சமீபத்திய சரக்கு வருகை' : 'Latest Distributor Dispatch'}
                  </p>
                  <p className={`text-xs font-bold font-mono truncate ${theme.primaryText}`}>
                    Order #{latestShipment.orderNumber} · {latestShipment.sellerName}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setTrackedOrderNumber(latestShipment.orderNumber);
                    setMobileTab('orders');
                  }}
                  className="min-h-[34px] px-3 text-[11px] font-semibold border border-zinc-200 rounded-xl cursor-pointer shrink-0"
                >
                  {t.trackOrder}
                </button>
              </div>
              <div className="h-2 w-full bg-zinc-100 rounded-full overflow-hidden">
                <div
                  className={`h-full ${theme.primaryBg}`}
                  style={{ width: `${SHOP_STAGE_META[latestShipment.status].pct}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-zinc-600">
                <span>
                  {lang === 'ta'
                    ? SHOP_STAGE_META[latestShipment.status].ta
                    : SHOP_STAGE_META[latestShipment.status].en}
                </span>
                <span className="font-mono tabular-nums font-bold text-zinc-900">
                  ₹{latestShipment.totalAmount.toLocaleString('en-IN')}
                </span>
              </div>
            </div>
          )}
        </div>
      );
    }

    if (mobileTab === 'shop') {
      return (
        <div className="space-y-3.5 pb-14">
          {mobileSubHeader(lang === 'ta' ? 'டிஸ்ட்ரிபியூட்டரிடம் ஆர்டர்' : 'Order from Distributor')}

          <div className="bg-white border border-zinc-200 rounded-2xl p-3 flex items-center justify-between gap-2 text-xs">
            <div className="min-w-0">
              <p className="font-semibold text-zinc-900 truncate">
                {parentDistributor?.businessName || activeShop?.parentDistributorName}
              </p>
              <p className="text-[11px] text-zinc-500">
                {lang === 'ta' ? 'ஹோல்சேல் விலை · கடை டெலிவரி' : 'Wholesale Rate · Shop / Office Delivery'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setMobileTab('cart')}
              className="text-[11px] font-mono font-bold underline shrink-0 cursor-pointer"
            >
              {stockCartPacks} packs
            </button>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={lang === 'ta' ? 'SKU / பெயர் தேடுக...' : 'Search SKU or scent...'}
              className="w-full h-11 pl-9 pr-3 text-xs bg-white border border-zinc-200 rounded-xl"
            />
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setSelectedCatId('all')}
              className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 border cursor-pointer ${
                selectedCatId === 'all'
                  ? `${theme.primaryBg} text-white border-transparent`
                  : 'bg-white border-zinc-200 text-zinc-700'
              }`}
            >
              {lang === 'ta' ? 'அனைத்தும்' : 'All'}
            </button>
            {activeCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCatId(cat.id)}
                className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 border cursor-pointer ${
                  selectedCatId === cat.id
                    ? `${theme.primaryBg} text-white border-transparent`
                    : 'bg-white border-zinc-200 text-zinc-700'
                }`}
              >
                {lang === 'ta' ? cat.nameTa : cat.nameEn}
              </button>
            ))}
          </div>

          <div className="space-y-3">
            {filteredProducts.map((prod) => {
              const qty = stockCart[prod.id] || 0;
              const margin = prod.retailPrice - prod.wholesalePrice;
              const parentStock = shopAnalytics.parentDistributorStockMap[prod.id] ?? 0;
              const myStock = shopAnalytics.shopStockMap[prod.id] ?? 0;
              return (
                <div key={prod.id} className="bg-white border border-zinc-200 rounded-2xl p-3 space-y-2.5">
                  <div className="flex gap-3">
                    <div className="w-16 h-16 rounded-xl overflow-hidden shrink-0 bg-[#EFECE6]">
                      <ProductVisual image={prod.image} alt={prod.nameEn} className="w-full h-full" />
                    </div>
                    <div className="flex-1 min-w-0 space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-mono text-zinc-500">{prod.sku}</span>
                        <span
                          className={`text-[10px] font-mono font-semibold ${
                            parentStock > 0 ? 'text-indigo-700' : 'text-rose-700'
                          }`}
                        >
                          {lang === 'ta' ? `டிஸ்ட். ஸ்டாக்: ${parentStock}` : `Dist Stock: ${parentStock}`}
                        </span>
                      </div>
                      <h3 className="text-sm font-semibold text-zinc-900 leading-snug line-clamp-2">
                        {lang === 'ta' ? prod.nameTa : prod.nameEn}
                      </h3>
                      <p className="text-[11px] font-mono text-emerald-700 font-semibold">
                        Wholesale ₹{prod.wholesalePrice} · MRP ₹{prod.retailPrice} (+₹{margin}/pack)
                      </p>
                      <p className="text-[10px] font-mono text-zinc-500">
                        {lang === 'ta' ? `கடை கையிருப்பு: ${myStock} packs` : `Shop On Hand: ${myStock} packs`}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-zinc-100">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setStockCart((p) => ({ ...p, [prod.id]: Math.max(0, (p[prod.id] || 0) - 10) }))
                        }
                        className="min-h-[36px] px-2.5 text-xs font-mono border border-zinc-300 rounded-xl cursor-pointer"
                      >
                        -10
                      </button>
                      <input
                        type="number"
                        min={0}
                        max={parentStock}
                        value={qty}
                        onChange={(e) =>
                          setStockCart((p) => ({
                            ...p,
                            [prod.id]: Math.min(parentStock, Math.max(0, Number(e.target.value))),
                          }))
                        }
                        className="w-14 h-[36px] text-center text-xs font-mono font-bold border border-zinc-300 rounded-xl"
                      />
                      <button
                        type="button"
                        disabled={parentStock === 0 || qty >= parentStock}
                        onClick={() =>
                          setStockCart((p) => ({
                            ...p,
                            [prod.id]: Math.min(parentStock, (p[prod.id] || 0) + 10),
                          }))
                        }
                        className={`min-h-[36px] px-2.5 text-xs font-mono text-white rounded-xl cursor-pointer disabled:opacity-40 ${theme.primaryBg}`}
                      >
                        +10
                      </button>
                    </div>
                    <span className="text-xs font-mono font-bold tabular-nums">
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
      return (
        <div className="space-y-3.5">
          {mobileSubHeader(lang === 'ta' ? 'கடை டெலிவரி டிராக்' : 'Incoming Deliveries')}
          {trackedStockOrder && (
            <div className={`p-3.5 rounded-2xl border ${theme.softBorder} ${theme.softBg} space-y-2.5`}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className={`text-xs font-mono font-bold ${theme.primaryText}`}>
                    Order #{trackedStockOrder.orderNumber}
                  </span>
                  <p className="text-[11px] text-zinc-600">{trackedStockOrder.sellerName}</p>
                </div>
                <span className="text-xs font-mono font-bold">
                  ₹{trackedStockOrder.totalAmount.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="h-2 w-full bg-white rounded-full overflow-hidden border border-zinc-200">
                <div
                  className={`h-full ${theme.primaryBg}`}
                  style={{ width: `${SHOP_STAGE_META[trackedStockOrder.status].pct}%` }}
                />
              </div>
              <div className="space-y-1">
                {trackedStockOrder.timeline.map((step) => (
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
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => downloadShopInvoiceHtml(trackedStockOrder, activeShop?.gstNumber || '')}
                  className="flex-1 min-h-[38px] text-xs font-semibold bg-white border border-zinc-300 rounded-xl flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Invoice
                </button>
                {trackedStockOrder.status !== 'home_delivered' && (
                  <button
                    type="button"
                    onClick={() => onUpdateOrderStage(trackedStockOrder.orderNumber, 'home_delivered')}
                    className="flex-1 min-h-[38px] text-xs font-semibold bg-emerald-700 text-white rounded-xl flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <PackageCheck className="w-3.5 h-3.5" />
                    {lang === 'ta' ? 'கடையில் பெறப்பட்டது' : 'Mark Shop Received'}
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="space-y-2.5">
            {filteredStockOrders.map((ord) => {
              const st = SHOP_STAGE_META[ord.status];
              return (
                <div key={ord.id} className="bg-white border border-zinc-200 rounded-2xl p-3.5 space-y-2 text-xs">
                  <div className="flex justify-between gap-2">
                    <div>
                      <span className={`font-mono font-bold ${theme.primaryText}`}>#{ord.orderNumber}</span>
                      <p className="text-[11px] text-zinc-500">
                        {ord.items.map((i) => `${lang === 'ta' ? i.productNameTa : i.productNameEn} × ${i.qty}`).join(' · ')}
                      </p>
                    </div>
                    <span className="font-mono font-bold shrink-0">₹{ord.totalAmount.toLocaleString('en-IN')}</span>
                  </div>
                  <p className="text-[11px] text-zinc-600">
                    {lang === 'ta' ? st.ta : st.en} · {ord.paymentStatus}
                  </p>
                  <div className="grid grid-cols-3 gap-1.5 pt-1 border-t border-zinc-100">
                    <button
                      type="button"
                      onClick={() => setTrackedOrderNumber(ord.orderNumber)}
                      className="min-h-[34px] text-[11px] font-semibold border border-zinc-200 rounded-xl cursor-pointer"
                    >
                      Track
                    </button>
                    <button
                      type="button"
                      onClick={() => setInvoiceModalOrder(ord)}
                      className="min-h-[34px] text-[11px] font-semibold border border-zinc-200 rounded-xl cursor-pointer"
                    >
                      Invoice
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReorderStock(ord)}
                      className="min-h-[34px] text-[11px] font-semibold border border-zinc-200 rounded-xl cursor-pointer"
                    >
                      Reorder
                    </button>
                  </div>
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
          {mobileSubHeader(lang === 'ta' ? 'கஸ்டமர் ரீடெய்ல் பில்' : 'Retail Counter POS')}
          <div className={`p-3 rounded-2xl border ${theme.softBorder} ${theme.softBg} text-xs`}>
            <p className="font-bold text-zinc-900">{t.sellToRetailCustomer}</p>
            <p className="text-[11px] text-zinc-600 mt-0.5">
              {lang === 'ta'
                ? 'சப்-டிஸ்ட்ரிபியூட்டர்கள் & கடைகள் நேரடியாக கஸ்டமர்களுக்கு MRP விலையில் விற்பனை செய்யலாம்.'
                : 'Shops sell exclusively to direct Retail Customers at MRP.'}
            </p>
          </div>

          {lastCreatedReceipt && (
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-300 space-y-2 text-xs">
              <p className="font-semibold text-emerald-900">
                Receipt #{lastCreatedReceipt.orderNumber} · ₹{lastCreatedReceipt.totalAmount.toLocaleString('en-IN')}
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => downloadShopInvoiceHtml(lastCreatedReceipt, activeShop?.gstNumber || '')}
                  className="flex-1 min-h-[36px] bg-white border border-emerald-300 rounded-xl font-semibold cursor-pointer"
                >
                  Download Bill
                </button>
                <button
                  type="button"
                  onClick={() => setInvoiceModalOrder(lastCreatedReceipt)}
                  className="flex-1 min-h-[36px] bg-white border border-emerald-300 rounded-xl font-semibold cursor-pointer"
                >
                  Print
                </button>
              </div>
            </div>
          )}

          <form onSubmit={handleRecordRetailSale} className="space-y-3">
            <div className="space-y-2">
              {activeProducts.map((prod) => {
                const qty = retailItems[prod.id] || 0;
                const onHand = shopAnalytics.shopStockMap[prod.id] ?? 0;
                return (
                  <div
                    key={prod.id}
                    className="bg-white border border-zinc-200 rounded-2xl p-3 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-zinc-900 truncate">
                        {lang === 'ta' ? prod.nameTa : prod.nameEn}
                      </p>
                      <p className="text-[11px] font-mono text-zinc-500">
                        MRP: ₹{prod.retailPrice} ·{' '}
                        <span className={onHand < 15 ? 'text-rose-700 font-semibold' : 'text-emerald-700'}>
                          {onHand} packs
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setRetailItems((p) => ({ ...p, [prod.id]: Math.max(0, (p[prod.id] || 0) - 1) }))
                        }
                        className="w-8 h-8 rounded-lg border border-zinc-300 flex items-center justify-center cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <input
                        type="number"
                        min={0}
                        max={onHand}
                        value={qty}
                        onChange={(e) =>
                          setRetailItems((p) => ({
                            ...p,
                            [prod.id]: Math.min(onHand, Math.max(0, Number(e.target.value))),
                          }))
                        }
                        className="w-11 h-8 text-center text-xs font-mono font-bold border border-zinc-300 rounded-lg"
                      />
                      <button
                        type="button"
                        disabled={onHand === 0 || qty >= onHand}
                        onClick={() =>
                          setRetailItems((p) => ({
                            ...p,
                            [prod.id]: Math.min(onHand, (p[prod.id] || 0) + 1),
                          }))
                        }
                        className={`w-8 h-8 rounded-lg text-white flex items-center justify-center cursor-pointer disabled:opacity-40 ${theme.primaryBg}`}
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-2.5 text-xs">
              <p className="font-bold text-zinc-900">
                {lang === 'ta' ? 'கஸ்டமர் விவரம்' : 'Retail Customer Details'}
              </p>
              <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setRetailBuyerId('');
                    setRetailBuyerName('Walk-in Retail Customer');
                    setRetailBuyerPhone('+91 98400 00000');
                    setRetailBuyerAddress('Shop Counter Pickup');
                  }}
                  className={`min-h-[32px] px-2.5 rounded-lg border shrink-0 cursor-pointer ${
                    !retailBuyerId ? `${theme.primaryBg} text-white border-transparent` : 'bg-[#F8F7F4] border-zinc-200'
                  }`}
                >
                  Walk-in
                </button>
                {retailCustomers.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setRetailBuyerId(c.id);
                      setRetailBuyerName(c.name);
                      setRetailBuyerPhone(c.phone);
                      setRetailBuyerAddress(c.address);
                    }}
                    className={`min-h-[32px] px-2.5 rounded-lg border shrink-0 cursor-pointer ${
                      retailBuyerId === c.id
                        ? `${theme.primaryBg} text-white border-transparent`
                        : 'bg-[#F8F7F4] border-zinc-200'
                    }`}
                  >
                    {c.name.split(' ')[0]}
                  </button>
                ))}
              </div>
              <input
                required
                value={retailBuyerName}
                onChange={(e) => setRetailBuyerName(e.target.value)}
                placeholder="Customer Name"
                className="w-full h-10 px-3 border border-zinc-300 rounded-xl"
              />
              <input
                required
                value={retailBuyerPhone}
                onChange={(e) => setRetailBuyerPhone(e.target.value)}
                placeholder="Phone"
                className="w-full h-10 px-3 border border-zinc-300 rounded-xl"
              />
              <input
                required
                value={retailBuyerAddress}
                onChange={(e) => setRetailBuyerAddress(e.target.value)}
                placeholder="Address / Counter Pickup"
                className="w-full h-10 px-3 border border-zinc-300 rounded-xl"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={retailPaymentMode}
                  onChange={(e) =>
                    setRetailPaymentMode(e.target.value as 'UPI' | 'Cash on Delivery' | 'Bank Transfer')
                  }
                  className="h-10 px-2.5 border border-zinc-300 rounded-xl bg-white"
                >
                  <option value="UPI">UPI</option>
                  <option value="Cash on Delivery">Cash</option>
                  <option value="Bank Transfer">Card / Bank</option>
                </select>
                <select
                  value={retailDiscountPct}
                  onChange={(e) => setRetailDiscountPct(Number(e.target.value))}
                  className="h-10 px-2.5 border border-zinc-300 rounded-xl bg-white"
                >
                  <option value={0}>0% Disc</option>
                  <option value={2}>2% Loyalty</option>
                  <option value={5}>5% Offer</option>
                </select>
              </div>
              <div className="pt-2 border-t border-zinc-100 flex justify-between items-center">
                <span className="text-zinc-600">
                  Profit: <strong className="font-mono text-emerald-700">+₹{retailEstProfit.toLocaleString('en-IN')}</strong>
                </span>
                <span className={`text-lg font-bold font-mono tabular-nums ${theme.primaryText}`}>
                  ₹{retailNetTotal.toLocaleString('en-IN')}
                </span>
              </div>
              <button
                type="submit"
                disabled={submitting || retailNetTotal === 0}
                className={`w-full h-11 text-white font-semibold rounded-xl cursor-pointer disabled:opacity-50 ${theme.primaryBg}`}
              >
                {submitting ? '...' : lang === 'ta' ? 'கஸ்டமர் பில் உருவாக்கு' : 'Generate Retail Receipt'}
              </button>
            </div>
          </form>
        </div>
      );
    }

    if (mobileTab === 'inventory') {
      return (
        <div className="space-y-3">
          {mobileSubHeader(lang === 'ta' ? 'கடை கையிருப்பு' : 'Shop Inventory')}
          {shopAnalytics.skuInventory.map(({ prod, bought, sold, onHand }) => (
            <div key={prod.id} className="bg-white border border-zinc-200 rounded-2xl p-3.5 space-y-2 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-bold text-zinc-900 truncate">{lang === 'ta' ? prod.nameTa : prod.nameEn}</p>
                  <p className="font-mono text-[11px] text-zinc-500">{prod.sku}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setStockCart((p) => ({ ...p, [prod.id]: (p[prod.id] || 0) + 25 }));
                    setMobileTab('cart');
                  }}
                  className={`min-h-[34px] px-2.5 text-[11px] font-semibold text-white rounded-xl cursor-pointer shrink-0 ${theme.primaryBg}`}
                >
                  +25 Restock
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-zinc-100 font-mono">
                <div>
                  <span className="text-[10px] text-zinc-500 block">Bought</span>
                  <span>{bought}</span>
                </div>
                <div>
                  <span className="text-[10px] text-zinc-500 block">Sold</span>
                  <span>{sold}</span>
                </div>
                <div>
                  <span className="text-[10px] text-zinc-500 block">On Hand</span>
                  <span className={`font-bold ${onHand < 20 ? 'text-rose-700' : 'text-emerald-700'}`}>
                    {onHand} packs
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      );
    }

    if (mobileTab === 'payments') {
      return (
        <div className="space-y-3">
          {mobileSubHeader(lang === 'ta' ? 'பேமெண்ட் & பில்கள்' : 'Payments & Bills')}
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="bg-white border border-zinc-200 rounded-2xl p-3">
              <span className="text-[10px] text-zinc-500 block">
                {lang === 'ta' ? 'டிஸ்ட்ரிபியூட்டருக்கு செலுத்தியது' : 'Paid to Distributor'}
              </span>
              <span className="font-mono font-bold text-zinc-900 mt-0.5 block">
                ₹{shopAnalytics.distPaidAmount.toLocaleString('en-IN')}
              </span>
            </div>
            <div className="bg-white border border-amber-200 rounded-2xl p-3">
              <span className="text-[10px] text-amber-800 block">
                {lang === 'ta' ? 'டிஸ்ட்ரிபியூட்டர் நிலுவை' : 'Due to Distributor'}
              </span>
              <span className="font-mono font-bold text-amber-700 mt-0.5 block">
                ₹{shopAnalytics.pendingDistPayableAmount.toLocaleString('en-IN')}
              </span>
            </div>
            <div className="bg-white border border-emerald-200 rounded-2xl p-3">
              <span className="text-[10px] text-emerald-800 block">
                {lang === 'ta' ? 'ரீடெய்ல் வசூல்' : 'Retail Collected'}
              </span>
              <span className="font-mono font-bold text-emerald-700 mt-0.5 block">
                ₹{shopAnalytics.retailCollectedAmount.toLocaleString('en-IN')}
              </span>
            </div>
            <div className="bg-white border border-zinc-200 rounded-2xl p-3">
              <span className="text-[10px] text-zinc-500 block">
                {lang === 'ta' ? 'கஸ்டமர் நிலுவை' : 'Retail Pending'}
              </span>
              <span className="font-mono font-bold text-zinc-900 mt-0.5 block">
                ₹{shopAnalytics.retailPendingAmount.toLocaleString('en-IN')}
              </span>
            </div>
          </div>

          <div className="flex gap-1.5 overflow-x-auto pb-0.5 text-[11px]">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'purchases', label: 'Distributor Bills' },
                { id: 'retail', label: 'Retail Bills' },
                { id: 'pending', label: 'Pending' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setPaymentFilter(f.id)}
                className={`min-h-[34px] px-2.5 rounded-xl border font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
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
            {filteredPaymentOrders.map((ord) => (
              <div key={ord.id} className="bg-white border border-zinc-200 rounded-2xl p-3.5 space-y-2 text-xs">
                <div className="flex justify-between gap-2">
                  <div className="min-w-0">
                    <span className={`font-mono font-bold ${theme.primaryText}`}>#{ord.orderNumber}</span>
                    <p className="font-semibold text-zinc-900 truncate">
                      {ord.channel === 'distributor_to_subdistributor'
                        ? `Stock from ${ord.sellerName}`
                        : `Retail Bill · ${ord.buyerName}`}
                    </p>
                    <p className="text-[11px] font-mono text-zinc-500">
                      {ord.paymentMethod} · {ord.paymentStatus}
                    </p>
                  </div>
                  <span className="font-mono font-bold shrink-0">₹{ord.totalAmount.toLocaleString('en-IN')}</span>
                </div>
                {ord.paymentStatus === 'Pending' && (
                  <button
                    type="button"
                    onClick={() => onMarkOrderPaid(ord.orderNumber, `SHOP-${ord.orderNumber}`)}
                    className="w-full min-h-[36px] bg-emerald-700 text-white font-semibold rounded-xl cursor-pointer"
                  >
                    Mark Paid
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (mobileTab === 'reports') {
      return (
        <div className="space-y-3.5">
          {mobileSubHeader(lang === 'ta' ? 'கடை ரிப்போர்ட்' : 'Shop Reports')}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleExportShopCsv}
              className={`flex-1 min-h-[40px] text-xs font-semibold text-white rounded-xl cursor-pointer ${theme.primaryBg}`}
            >
              {t.exportCsv}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="flex-1 min-h-[40px] text-xs font-semibold bg-white border border-zinc-300 rounded-xl cursor-pointer"
            >
              {t.printReport}
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="bg-white border border-zinc-200 rounded-2xl p-3.5">
              <p className="text-zinc-500">Distributor Purchases</p>
              <p className="text-base font-bold font-mono mt-1">
                ₹{shopAnalytics.totalStockPurchased.toLocaleString('en-IN')}
              </p>
            </div>
            <div className="bg-white border border-zinc-200 rounded-2xl p-3.5">
              <p className="text-zinc-500">Retail Sales</p>
              <p className={`text-base font-bold font-mono mt-1 ${theme.primaryText}`}>
                ₹{shopAnalytics.retailRevenue.toLocaleString('en-IN')}
              </p>
            </div>
            <div className="bg-white border border-zinc-200 rounded-2xl p-3.5 col-span-2">
              <p className="text-zinc-500">Retail Profit Margin</p>
              <p className="text-lg font-bold font-mono text-emerald-700 mt-1">
                ₹{shopAnalytics.retailProfit.toLocaleString('en-IN')}
              </p>
            </div>
          </div>

          {shopAnalytics.monthlyShopLedger.length > 0 && (
            <div className="bg-white border border-zinc-200 rounded-2xl p-3.5 space-y-2 text-xs">
              <p className="font-bold text-zinc-900">
                {lang === 'ta' ? 'மாதாந்திர கடை கணக்கு' : 'Month-Wise Shop Summary'}
              </p>
              {shopAnalytics.monthlyShopLedger.map((row) => (
                <div key={row.month} className="pt-2 border-t border-zinc-100 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-mono font-bold text-zinc-900">{row.month}</p>
                    <p className="text-[11px] font-mono text-zinc-500">
                      Dist Buy: ₹{row.distBought.toLocaleString('en-IN')}
                    </p>
                  </div>
                  <div className="text-right font-mono">
                    <p className="font-bold text-zinc-900">₹{row.retailSales.toLocaleString('en-IN')}</p>
                    <p className="text-[11px] text-emerald-700">+₹{row.shopProfit.toLocaleString('en-IN')}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      );
    }

    if (mobileTab === 'profile') {
      return (
        <div className="space-y-3.5">
          {mobileSubHeader(t.profile)}
          <div className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-3 text-xs">
            <div className="flex items-center gap-3">
              <div className={`w-11 h-11 rounded-full ${theme.primaryBg} text-white flex items-center justify-center font-bold`}>
                {(activeShop?.businessName || 'S').charAt(0)}
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-zinc-900 truncate">{activeShop?.businessName}</h3>
                <p className="text-[11px] text-zinc-500 truncate">
                  {activeShop?.businessType || 'Retail Shop'} · {activeShop?.city}
                </p>
              </div>
            </div>
            <p className="text-[11px] bg-[#F8F7F4] border border-zinc-200 rounded-xl p-2.5">
              Supplier Distributor: <strong>{parentDistributor?.businessName || activeShop?.parentDistributorName}</strong>
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={openProfileEdit}
                className="min-h-[38px] font-semibold border border-zinc-300 rounded-xl cursor-pointer"
              >
                {editingProfile ? 'Cancel' : 'Edit'}
              </button>
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className={`min-h-[38px] font-semibold text-white rounded-xl cursor-pointer ${theme.primaryBg}`}
              >
                Switch / Apply
              </button>
            </div>
            {profileSavedMsg && <p className="text-emerald-700 font-medium">Shop profile updated.</p>}
            {editingProfile ? (
              <form onSubmit={handleSaveProfile} className="space-y-2 pt-2 border-t border-zinc-100">
                <input
                  required
                  value={profileDraft.businessName}
                  onChange={(e) => setProfileDraft((p) => ({ ...p, businessName: e.target.value }))}
                  className="w-full h-10 px-3 border border-zinc-300 rounded-xl"
                />
                <input
                  required
                  value={profileDraft.phone}
                  onChange={(e) => setProfileDraft((p) => ({ ...p, phone: e.target.value }))}
                  className="w-full h-10 px-3 border border-zinc-300 rounded-xl"
                />
                <textarea
                  rows={2}
                  required
                  value={profileDraft.address}
                  onChange={(e) => setProfileDraft((p) => ({ ...p, address: e.target.value }))}
                  className="w-full p-3 border border-zinc-300 rounded-xl"
                />
                <button type="submit" className={`w-full h-10 text-white font-semibold rounded-xl ${theme.primaryBg}`}>
                  Save
                </button>
              </form>
            ) : (
              <div className="space-y-1 text-zinc-700 pt-2 border-t border-zinc-100">
                <p>{activeShop?.name} · {activeShop?.phone}</p>
                <p>{activeShop?.address}</p>
                <p className="font-mono text-[11px]">GSTIN: {activeShop?.gstNumber || 'Unregistered'}</p>
              </div>
            )}
          </div>
        </div>
      );
    }

    // Mobile Cart View
    return (
      <div className="space-y-3.5">
        {mobileSubHeader(lang === 'ta' ? 'ஸ்டாக் ஆர்டர் கூடை' : 'Distributor Stock Cart')}
        {stockCartEntries.length === 0 ? (
          <div className="bg-white border border-zinc-200 rounded-2xl p-6 text-center space-y-3 text-xs text-zinc-500">
            <p>{lang === 'ta' ? 'பொருட்களை சேர்க்கவும்.' : 'Add SKUs from Order Stock catalog.'}</p>
            <button
              type="button"
              onClick={() => setMobileTab('shop')}
              className={`min-h-[40px] px-4 text-white font-semibold rounded-xl cursor-pointer ${theme.primaryBg}`}
            >
              Browse Catalog
            </button>
          </div>
        ) : (
          <div className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-3 text-xs">
            {stockCartEntries.map(({ prod, qty, total }) => (
              <div key={prod.id} className="flex justify-between pb-2 border-b border-zinc-100">
                <span>
                  {lang === 'ta' ? prod.nameTa : prod.nameEn} ({qty})
                </span>
                <span className="font-mono font-bold">₹{total.toLocaleString('en-IN')}</span>
              </div>
            ))}
            <div className="grid grid-cols-2 gap-1.5">
              {(['Credit 15 Days', 'UPI', 'Bank Transfer', 'Cash on Delivery'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setStockPaymentMethod(m)}
                  className={`min-h-[36px] rounded-xl border font-semibold cursor-pointer ${
                    stockPaymentMethod === m
                      ? `${theme.primaryBg} text-white border-transparent`
                      : 'bg-zinc-50 border-zinc-200 text-zinc-700'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
            <div className="flex justify-between text-sm font-bold pt-2 border-t border-zinc-100">
              <span>Net Wholesale Payable</span>
              <span className="font-mono">₹{stockCartTotal.toLocaleString('en-IN')}</span>
            </div>
            <button
              type="button"
              disabled={submitting}
              onClick={handlePlaceDistributorRestock}
              className={`w-full h-11 text-white font-semibold rounded-xl cursor-pointer ${theme.primaryBg}`}
            >
              {submitting ? '...' : lang === 'ta' ? 'டிஸ்ட்ரிபியூட்டரிடம் ஆர்டர் செய்க' : 'Place Order with Distributor'}
            </button>
          </div>
        )}
      </div>
    );
  };

  if (isMobile) {
    return (
      <div className="py-6 px-4 flex justify-center items-start">
        <div className="w-full max-w-[395px] h-[780px] bg-[#F8F7F4] border-[9px] border-zinc-900 rounded-[44px] shadow-2xl overflow-hidden flex flex-col relative">
          <div className="bg-white/95 backdrop-blur-md border-b border-zinc-200/80 text-zinc-900 shrink-0">
            <div className="px-6 pt-2.5 pb-1 flex items-center justify-between text-[11px] font-mono text-zinc-500">
              <span>9:41</span>
              <span className="w-16 h-3.5 bg-zinc-900 rounded-full" />
              <span>SHOP · 5G</span>
            </div>
            <div className="h-[52px] px-3.5 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setMobileTab('dashboard')}
                className="flex-1 min-w-0 text-left cursor-pointer"
              >
                <BrandLogo
                  size="sm"
                  textClassName="text-xs text-zinc-900"
                  subText={lang === 'ta' ? 'கடை & சப்-டிஸ்ட்ரிபியூட்டர்' : 'Shop & Sub-Dist App'}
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
                      className={`absolute top-1.5 right-1.5 ${theme.primaryBg} text-white text-[9px] font-mono font-bold min-w-[16px] h-4 px-1 rounded-full flex items-center justify-center`}
                    >
                      {unreadNotifCount}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setMobileTab('cart')}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center relative rounded-xl hover:bg-zinc-100 text-zinc-700 cursor-pointer"
                  aria-label="Cart"
                >
                  <ShoppingBag className="w-5 h-5" />
                  {stockCartPacks > 0 && (
                    <span className="absolute top-1.5 right-1.5 bg-zinc-900 text-white text-[9px] font-mono font-bold min-w-[16px] h-4 px-1 rounded-full flex items-center justify-center">
                      {stockCartPacks}
                    </span>
                  )}
                </button>
              </div>
            </div>
          </div>

          {notificationsOpen && (
            <div className="absolute inset-x-0 top-[82px] bottom-16 z-40 bg-black/40 backdrop-blur-xs flex flex-col">
              <div className="bg-white border-b border-zinc-200 rounded-b-3xl shadow-xl p-4 space-y-2.5 max-h-[75%] overflow-y-auto">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-zinc-900 font-display">Shop Alerts</h3>
                  <button
                    type="button"
                    onClick={() => setNotificationsOpen(false)}
                    className="p-1 text-zinc-500 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                {shopNotifications.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => {
                      setReadNotifIds((p) => ({ ...p, [n.id]: true }));
                      setNotificationsOpen(false);
                      setMobileTab(n.targetView);
                    }}
                    className="w-full py-2 px-2 text-left hover:bg-zinc-50 rounded-xl cursor-pointer"
                  >
                    <p className="text-xs font-semibold text-zinc-900">{n.title}</p>
                    <p className="text-[11px] text-zinc-500">{n.subtitle}</p>
                  </button>
                ))}
              </div>
              <div className="flex-1" onClick={() => setNotificationsOpen(false)} />
            </div>
          )}

          <div className="flex-1 overflow-y-auto p-3.5">{renderMobileBody()}</div>

          {stockCartPacks > 0 && mobileTab === 'shop' && (
            <div className="absolute inset-x-3 bottom-[72px] z-30">
              <button
                type="button"
                onClick={() => setMobileTab('cart')}
                className={`w-full h-11 px-4 rounded-2xl shadow-lg text-white flex items-center justify-between text-xs font-semibold cursor-pointer ${theme.primaryBg}`}
              >
                <span className="font-mono tabular-nums">
                  {stockCartPacks} packs · ₹{stockCartTotal.toLocaleString('en-IN')}
                </span>
                <span className="flex items-center gap-1">
                  Checkout <ChevronRight className="w-4 h-4" />
                </span>
              </button>
            </div>
          )}

          <div className="h-16 bg-white/95 backdrop-blur-md border-t border-zinc-200/80 grid grid-cols-5 shrink-0">
            {[
              { id: 'dashboard' as const, icon: Home, label: lang === 'ta' ? 'முகப்பு' : 'Home' },
              { id: 'shop' as const, icon: Store, label: lang === 'ta' ? 'ஸ்டாக்' : 'Restock' },
              { id: 'orders' as const, icon: Truck, label: lang === 'ta' ? 'ஆர்டர்' : 'Orders' },
              { id: 'sales_desk' as const, icon: FileText, label: lang === 'ta' ? 'பில்' : 'POS' },
              { id: 'profile' as const, icon: User, label: t.profile },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = mobileTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMobileTab(tab.id)}
                  className={`relative flex flex-col items-center justify-center min-h-[44px] cursor-pointer ${
                    active ? `${theme.primaryText} font-semibold` : 'text-zinc-500 hover:text-zinc-800'
                  }`}
                >
                  {active && <span className={`absolute top-0 w-7 h-0.5 rounded-full ${theme.primaryBg}`} />}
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
  // DESKTOP SUB-DISTRIBUTOR & SHOPS PORTAL
  // ============================================================================
  const renderDesktopSection = () => {
    if (shopPage === 'dashboard') {
      const latestShipment = shopAnalytics.distributorPurchases[0] || null;
      return (
        <div className="space-y-6">
          <div className={`rounded-2xl p-6 text-white bg-gradient-to-br ${theme.gradientHero} flex flex-wrap items-center justify-between gap-4`}>
            <div className="flex items-center gap-4 min-w-0">
              <BrandLogo size="lg" showText={false} />
              <div className="min-w-0">
                <p className="text-xs font-medium opacity-90 truncate">
                  {activeShop?.businessType || 'Authorized Retail Shop'} · {activeShop?.city}
                </p>
                <h2 className="text-2xl font-bold font-display truncate">
                  {activeShop?.businessName || activeShop?.name}
                </h2>
                <p className="text-xs font-mono opacity-85 mt-0.5 truncate">
                  Parent Distributor: {parentDistributor?.businessName || activeShop?.parentDistributorName}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setShopPage('sales_desk')}
                className="px-4 py-2 text-xs font-semibold bg-white/15 hover:bg-white/25 rounded-xl cursor-pointer"
              >
                {lang === 'ta' ? 'கஸ்டமர் ரீடெய்ல் பில்' : 'Open Retail POS'}
              </button>
              <button
                type="button"
                onClick={() => setShopPage('shop')}
                className="px-4 py-2 text-xs font-semibold bg-white text-zinc-900 rounded-xl cursor-pointer hover:bg-zinc-100"
              >
                {lang === 'ta' ? 'டிஸ்ட்ரிபியூட்டரிடம் ஆர்டர்' : 'Order Stock'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <button
              type="button"
              onClick={() => setShopPage('reports')}
              className="bg-white border border-zinc-200 rounded-2xl p-4 text-left hover:border-zinc-300 cursor-pointer"
            >
              <span className="text-xs text-zinc-500 block">
                {lang === 'ta' ? 'ரீடெய்ல் விற்பனை' : 'Retail Sales'}
              </span>
              <span className={`text-xl font-bold font-mono tabular-nums mt-1.5 block ${theme.primaryText}`}>
                ₹{shopAnalytics.retailRevenue.toLocaleString('en-IN')}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setShopPage('reports')}
              className="bg-white border border-zinc-200 rounded-2xl p-4 text-left hover:border-zinc-300 cursor-pointer"
            >
              <span className="text-xs text-zinc-500 block">
                {lang === 'ta' ? 'கடை நிகர லாபம்' : 'Retail Margin Earned'}
              </span>
              <span className="text-xl font-bold font-mono tabular-nums text-emerald-700 mt-1.5 block">
                ₹{shopAnalytics.retailProfit.toLocaleString('en-IN')}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setShopPage('payments')}
              className="bg-white border border-zinc-200 rounded-2xl p-4 text-left hover:border-zinc-300 cursor-pointer"
            >
              <span className="text-xs text-zinc-500 block">
                {lang === 'ta' ? 'டிஸ்ட்ரிபியூட்டர் நிலுவை' : 'Supplier Payables'}
              </span>
              <span className="text-xl font-bold font-mono tabular-nums text-amber-700 mt-1.5 block">
                ₹{shopAnalytics.pendingDistPayableAmount.toLocaleString('en-IN')}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setShopPage('inventory')}
              className="bg-white border border-zinc-200 rounded-2xl p-4 text-left hover:border-zinc-300 cursor-pointer"
            >
              <span className="text-xs text-zinc-500 block">
                {lang === 'ta' ? 'கடை கையிருப்பு' : 'Shop Stock Ready'}
              </span>
              <span className="text-xl font-bold font-mono tabular-nums text-zinc-900 mt-1.5 block">
                {totalShopStockPacks} packs
              </span>
            </button>
          </div>

          {latestShipment && (
            <div className="bg-white border border-zinc-200 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs text-zinc-500">
                    {lang === 'ta' ? 'சமீபத்திய சரக்கு டெலிவரி' : 'Latest Distributor Dispatch'}
                  </p>
                  <p className={`text-sm font-bold font-mono ${theme.primaryText}`}>
                    Order #{latestShipment.orderNumber} · {latestShipment.sellerName}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setTrackedOrderNumber(latestShipment.orderNumber);
                    setShopPage('orders');
                  }}
                  className="px-3 py-1.5 text-xs font-semibold border border-zinc-300 rounded-xl hover:bg-zinc-50 cursor-pointer"
                >
                  {t.trackOrder}
                </button>
              </div>
              <div className="h-2 w-full bg-zinc-100 rounded-full overflow-hidden">
                <div
                  className={`h-full ${theme.primaryBg}`}
                  style={{ width: `${SHOP_STAGE_META[latestShipment.status].pct}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-xs text-zinc-600">
                <span>
                  {lang === 'ta'
                    ? SHOP_STAGE_META[latestShipment.status].ta
                    : SHOP_STAGE_META[latestShipment.status].en}
                </span>
                <span className="font-mono font-semibold tabular-nums">
                  ₹{latestShipment.totalAmount.toLocaleString('en-IN')}
                </span>
              </div>
            </div>
          )}
        </div>
      );
    }

    if (shopPage === 'shop') {
      return (
        <div className="space-y-5">
          <div className={`rounded-2xl p-5 text-white bg-gradient-to-br ${theme.gradientHero} flex flex-wrap items-center justify-between gap-4`}>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide opacity-90">
                Supplier: {parentDistributor?.businessName || activeShop?.parentDistributorName}
              </p>
              <h2 className="text-xl font-bold font-display mt-0.5">
                {lang === 'ta' ? 'ஹோல்சேல் விலையில் கடைக்கு சரக்கு ஆர்டர்' : 'Wholesale Restock Catalog for Your Shop'}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="px-4 py-2 text-xs font-semibold bg-white text-zinc-900 rounded-xl flex items-center gap-2 cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>
                Cart ({stockCartPacks} · ₹{stockCartTotal.toLocaleString('en-IN')})
              </span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[240px]">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search SKU or scent..."
                className="w-full h-10 pl-9 pr-3 text-xs bg-white border border-zinc-200 rounded-xl"
              />
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto">
              <button
                type="button"
                onClick={() => setSelectedCatId('all')}
                className={`px-3 py-2 text-xs font-semibold rounded-xl border cursor-pointer ${
                  selectedCatId === 'all'
                    ? `${theme.primaryBg} text-white border-transparent`
                    : 'bg-white border-zinc-200 text-zinc-700'
                }`}
              >
                All ({activeProducts.length})
              </button>
              {activeCategories.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedCatId(c.id)}
                  className={`px-3 py-2 text-xs font-semibold rounded-xl border cursor-pointer ${
                    selectedCatId === c.id
                      ? `${theme.primaryBg} text-white border-transparent`
                      : 'bg-white border-zinc-200 text-zinc-700'
                  }`}
                >
                  {lang === 'ta' ? c.nameTa : c.nameEn}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredProducts.map((prod) => {
              const qty = stockCart[prod.id] || 0;
              const margin = prod.retailPrice - prod.wholesalePrice;
              const parentStock = shopAnalytics.parentDistributorStockMap[prod.id] ?? 0;
              const myStock = shopAnalytics.shopStockMap[prod.id] ?? 0;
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
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-mono text-zinc-500">{prod.sku}</span>
                        <span
                          className={`text-[11px] font-mono font-semibold ${
                            parentStock > 0 ? 'text-indigo-700' : 'text-rose-700'
                          }`}
                        >
                          {lang === 'ta'
                            ? `டிஸ்ட்ரிபியூட்டர் ஸ்டாக்: ${parentStock}`
                            : `Distributor Stock: ${parentStock} packs`}
                        </span>
                      </div>
                      <h3 className="text-sm font-semibold text-zinc-900">
                        {lang === 'ta' ? prod.nameTa : prod.nameEn}
                      </h3>
                      <p className="text-[11px] text-zinc-500">
                        {prod.packWeight} ·{' '}
                        <span className="font-mono">
                          {lang === 'ta' ? `கடை கையிருப்பு: ${myStock}` : `Shop On Hand: ${myStock}`}
                        </span>
                      </p>
                    </div>
                  </div>
                  <div className="px-4 pb-4 space-y-3">
                    <div className="grid grid-cols-3 gap-2 py-2 border-y border-zinc-100 text-xs">
                      <div>
                        <span className="text-zinc-500 block text-[10px]">Wholesale</span>
                        <span className={`font-mono font-bold ${theme.primaryText}`}>₹{prod.wholesalePrice}</span>
                      </div>
                      <div>
                        <span className="text-zinc-500 block text-[10px]">Retail MRP</span>
                        <span className="font-mono text-zinc-700">₹{prod.retailPrice}</span>
                      </div>
                      <div>
                        <span className="text-zinc-500 block text-[10px]">Shop Margin</span>
                        <span className="font-mono font-semibold text-emerald-700">+₹{margin}</span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            setStockCart((p) => ({ ...p, [prod.id]: Math.max(0, (p[prod.id] || 0) - 10) }))
                          }
                          className="px-2.5 py-1.5 text-[11px] font-mono border border-zinc-300 rounded-lg cursor-pointer"
                        >
                          -10
                        </button>
                        <input
                          type="number"
                          min={0}
                          max={parentStock}
                          value={qty}
                          onChange={(e) =>
                            setStockCart((p) => ({
                              ...p,
                              [prod.id]: Math.min(parentStock, Math.max(0, Number(e.target.value))),
                            }))
                          }
                          className="w-14 py-1 text-center text-xs font-mono font-bold border border-zinc-300 rounded-lg"
                        />
                        <button
                          type="button"
                          disabled={parentStock === 0 || qty >= parentStock}
                          onClick={() =>
                            setStockCart((p) => ({
                              ...p,
                              [prod.id]: Math.min(parentStock, (p[prod.id] || 0) + 10),
                            }))
                          }
                          className={`px-2.5 py-1.5 text-[11px] font-mono text-white rounded-lg cursor-pointer disabled:opacity-40 ${theme.primaryBg}`}
                        >
                          +10
                        </button>
                      </div>
                      <span className="text-xs font-mono font-bold tabular-nums">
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

    if (shopPage === 'orders') {
      return (
        <div className="bg-white border border-zinc-200 rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 pb-4">
            <div>
              <h2 className="text-lg font-semibold text-zinc-900 font-display">
                {lang === 'ta' ? 'கடை டெலிவரி டிராக் & இன்வாய்ஸ்' : 'Incoming Shop Deliveries'}
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                {lang === 'ta'
                  ? 'டிஸ்ட்ரிபியூட்டரிடமிருந்து கடை / ஆபிஸுக்கு வரும் சரக்கு நிலை.'
                  : 'Track shipments from your Parent Distributor to Shop / Office.'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={orderTrackInput}
                onChange={(e) => setOrderTrackInput(e.target.value)}
                placeholder="Order # or tracking..."
                className="px-3 py-1.5 text-xs font-mono border border-zinc-300 rounded-xl w-44"
              />
              <button
                type="button"
                onClick={() => setShopPage('shop')}
                className={`px-3.5 py-2 text-xs font-semibold text-white rounded-xl cursor-pointer ${theme.primaryBg}`}
              >
                + New Restock Order
              </button>
            </div>
          </div>

          {trackedStockOrder && (
            <div className={`p-4 rounded-xl border ${theme.softBorder} ${theme.softBg} space-y-3`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className={`text-xs font-mono font-bold ${theme.primaryText}`}>
                    Order #{trackedStockOrder.orderNumber} · {trackedStockOrder.sellerName}
                  </span>
                  <p className="text-xs text-zinc-600">
                    {trackedStockOrder.courierPartner || 'Regional Van Delivery'}
                    {trackedStockOrder.estimatedDelivery ? ` · ETA: ${trackedStockOrder.estimatedDelivery}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => downloadShopInvoiceHtml(trackedStockOrder, activeShop?.gstNumber || '')}
                    className="px-2.5 py-1.5 text-xs font-semibold bg-white border border-zinc-300 rounded-lg cursor-pointer"
                  >
                    Download Invoice
                  </button>
                  {trackedStockOrder.status !== 'home_delivered' && (
                    <button
                      type="button"
                      onClick={() => onUpdateOrderStage(trackedStockOrder.orderNumber, 'home_delivered')}
                      className="px-2.5 py-1.5 text-xs font-semibold bg-emerald-700 text-white rounded-lg cursor-pointer"
                    >
                      Mark Received at Shop
                    </button>
                  )}
                </div>
              </div>
              <div className="h-2 w-full bg-white rounded-full overflow-hidden border border-zinc-200">
                <div
                  className={`h-full ${theme.primaryBg}`}
                  style={{ width: `${SHOP_STAGE_META[trackedStockOrder.status].pct}%` }}
                />
              </div>
              <div className="grid grid-cols-5 gap-2">
                {trackedStockOrder.timeline.map((step) => (
                  <div
                    key={step.stage}
                    className={`p-2 rounded-lg border text-[11px] flex flex-col gap-1 ${
                      step.completed ? 'bg-white border-emerald-300 text-zinc-900' : 'bg-white/60 border-zinc-200 text-zinc-400'
                    }`}
                  >
                    <span className="flex items-center gap-1 font-medium">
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

          <div className="space-y-3">
            {filteredStockOrders.map((ord) => {
              const st = SHOP_STAGE_META[ord.status];
              return (
                <div key={ord.id} className="border border-zinc-200 rounded-xl p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className={`text-sm font-mono font-bold ${theme.primaryText}`}>
                        Order #{ord.orderNumber} · {ord.sellerName}
                      </span>
                      <p className="text-xs text-zinc-500">
                        {ord.items.map((i) => `${lang === 'ta' ? i.productNameTa : i.productNameEn} × ${i.qty}`).join(' · ')}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-mono font-bold tabular-nums">
                        ₹{ord.totalAmount.toLocaleString('en-IN')}
                      </span>
                      <button
                        type="button"
                        onClick={() => setTrackedOrderNumber(ord.orderNumber)}
                        className="px-2.5 py-1.5 text-xs font-medium border border-zinc-300 rounded-lg cursor-pointer"
                      >
                        Track
                      </button>
                      <button
                        type="button"
                        onClick={() => setInvoiceModalOrder(ord)}
                        className="px-2.5 py-1.5 text-xs font-medium border border-zinc-300 rounded-lg cursor-pointer"
                      >
                        Invoice
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReorderStock(ord)}
                        className="px-2.5 py-1.5 text-xs font-medium border border-zinc-300 rounded-lg flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Reorder
                      </button>
                    </div>
                  </div>
                  <p className="text-[11px] text-zinc-600 pt-1 border-t border-zinc-100">
                    {lang === 'ta' ? st.ta : st.en} · {ord.paymentMethod} ({ord.paymentStatus})
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    if (shopPage === 'sales_desk') {
      return (
        <div className="bg-white border border-zinc-200 rounded-2xl p-6 space-y-5">
          <div className="border-b border-zinc-200 pb-4">
            <h2 className="text-lg font-semibold text-zinc-900 font-display">{t.sellToRetailCustomer}</h2>
            <p className="text-xs text-zinc-500 mt-1">
              {lang === 'ta'
                ? 'கடை / சப்-டிஸ்ட்ரிபியூட்டர்கள் நேரடியாக கஸ்டமர்களுக்கு ரீடெய்ல் விலையில் (MRP) பில் போடலாம்.'
                : 'Issue direct retail receipts to walk-in and neighbourhood Customers at Retail MRP.'}
            </p>
          </div>

          {lastCreatedReceipt && (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-300 flex flex-wrap items-center justify-between gap-3 text-xs">
              <span className="font-semibold text-emerald-900">
                Retail Receipt #{lastCreatedReceipt.orderNumber} recorded for {lastCreatedReceipt.buyerName} · ₹
                {lastCreatedReceipt.totalAmount.toLocaleString('en-IN')}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => downloadShopInvoiceHtml(lastCreatedReceipt, activeShop?.gstNumber || '')}
                  className="px-3 py-1.5 bg-white border border-emerald-300 rounded-lg font-semibold cursor-pointer"
                >
                  Download Bill
                </button>
                <button
                  type="button"
                  onClick={() => setInvoiceModalOrder(lastCreatedReceipt)}
                  className="px-3 py-1.5 bg-white border border-emerald-300 rounded-lg font-semibold cursor-pointer"
                >
                  Print
                </button>
              </div>
            </div>
          )}

          <form onSubmit={handleRecordRetailSale} className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 space-y-2.5">
              {activeProducts.map((prod) => {
                const qty = retailItems[prod.id] || 0;
                const onHand = shopAnalytics.shopStockMap[prod.id] ?? 0;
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
                        Retail MRP: ₹{prod.retailPrice} · Margin +₹{prod.retailPrice - prod.wholesalePrice}/pack ·{' '}
                        <span className={onHand < 15 ? 'text-rose-700 font-semibold' : 'text-emerald-700 font-semibold'}>
                          {lang === 'ta' ? `கையிருப்பு: ${onHand}` : `On Hand: ${onHand} packs`}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setRetailItems((p) => ({ ...p, [prod.id]: Math.max(0, (p[prod.id] || 0) - 1) }))
                        }
                        className="w-7 h-7 rounded-lg border border-zinc-300 flex items-center justify-center cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <input
                        type="number"
                        min={0}
                        max={onHand}
                        value={qty}
                        onChange={(e) =>
                          setRetailItems((p) => ({
                            ...p,
                            [prod.id]: Math.min(onHand, Math.max(0, Number(e.target.value))),
                          }))
                        }
                        className="w-14 px-2 py-1 text-xs font-mono border border-zinc-300 rounded-lg text-center"
                      />
                      <button
                        type="button"
                        disabled={onHand === 0 || qty >= onHand}
                        onClick={() =>
                          setRetailItems((p) => ({
                            ...p,
                            [prod.id]: Math.min(onHand, (p[prod.id] || 0) + 1),
                          }))
                        }
                        className={`w-7 h-7 rounded-lg text-white flex items-center justify-center cursor-pointer disabled:opacity-40 ${theme.primaryBg}`}
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                      <span className="w-20 text-right text-xs font-mono font-semibold tabular-nums">
                        ₹{(qty * prod.retailPrice).toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className={`lg:col-span-5 ${theme.softBg} border ${theme.softBorder} rounded-2xl p-4 space-y-3`}>
              <h4 className="text-sm font-semibold text-zinc-900">Retail Customer Billing Details</h4>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setRetailBuyerId('');
                    setRetailBuyerName('Walk-in Retail Customer');
                    setRetailBuyerPhone('+91 98400 00000');
                    setRetailBuyerAddress('Shop Counter Pickup');
                  }}
                  className={`px-2.5 py-1 text-[11px] rounded-lg border cursor-pointer ${
                    !retailBuyerId ? `${theme.primaryBg} text-white border-transparent` : 'bg-white border-zinc-200'
                  }`}
                >
                  Walk-in Customer
                </button>
                {retailCustomers.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setRetailBuyerId(c.id);
                      setRetailBuyerName(c.name);
                      setRetailBuyerPhone(c.phone);
                      setRetailBuyerAddress(c.address);
                    }}
                    className={`px-2.5 py-1 text-[11px] rounded-lg border cursor-pointer ${
                      retailBuyerId === c.id
                        ? `${theme.primaryBg} text-white border-transparent`
                        : 'bg-white border-zinc-200'
                    }`}
                  >
                    {c.name}
                  </button>
                ))}
              </div>
              <input
                required
                value={retailBuyerName}
                onChange={(e) => setRetailBuyerName(e.target.value)}
                placeholder="Customer Name"
                className="w-full px-3 py-2 text-xs border border-zinc-300 rounded-lg bg-white"
              />
              <input
                required
                value={retailBuyerPhone}
                onChange={(e) => setRetailBuyerPhone(e.target.value)}
                placeholder="Phone"
                className="w-full px-3 py-2 text-xs border border-zinc-300 rounded-lg bg-white"
              />
              <input
                required
                value={retailBuyerAddress}
                onChange={(e) => setRetailBuyerAddress(e.target.value)}
                placeholder="Customer Address / Counter Pickup"
                className="w-full px-3 py-2 text-xs border border-zinc-300 rounded-lg bg-white"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={retailPaymentMode}
                  onChange={(e) =>
                    setRetailPaymentMode(e.target.value as 'UPI' | 'Cash on Delivery' | 'Bank Transfer')
                  }
                  className="px-2.5 py-2 text-xs border border-zinc-300 rounded-lg bg-white"
                >
                  <option value="UPI">UPI</option>
                  <option value="Cash on Delivery">Cash</option>
                  <option value="Bank Transfer">Card / Bank</option>
                </select>
                <select
                  value={retailDiscountPct}
                  onChange={(e) => setRetailDiscountPct(Number(e.target.value))}
                  className="px-2.5 py-2 text-xs border border-zinc-300 rounded-lg bg-white"
                >
                  <option value={0}>0% Disc</option>
                  <option value={2}>2% Loyalty Off</option>
                  <option value={5}>5% Festival Off</option>
                </select>
              </div>
              <div className="pt-2 border-t border-zinc-200 space-y-1 text-xs">
                <div className="flex justify-between text-zinc-600">
                  <span>Shop Retail Profit</span>
                  <span className="font-mono font-semibold text-emerald-700">
                    +₹{retailEstProfit.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-sm font-medium text-zinc-700">Receipt Total</span>
                  <span className={`text-xl font-bold font-mono tabular-nums ${theme.primaryText}`}>
                    ₹{retailNetTotal.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>
              <button
                type="submit"
                disabled={submitting || retailNetTotal === 0}
                className={`w-full py-2.5 text-white text-sm font-semibold rounded-xl cursor-pointer disabled:opacity-50 ${theme.primaryBg}`}
              >
                {submitting ? '...' : lang === 'ta' ? 'கஸ்டமர் ரசீது உருவாக்கு' : 'Confirm Retail Sale Receipt'}
              </button>
            </div>
          </form>
        </div>
      );
    }

    if (shopPage === 'inventory') {
      return (
        <div className="bg-white border border-zinc-200 rounded-2xl p-6 space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-zinc-900 font-display">
              {lang === 'ta' ? 'கடை கையிருப்பு' : 'Shop Stock Inventory'}
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Stock bought from Parent Distributor minus direct Retail Counter sales.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-zinc-200 text-zinc-500">
                  <th className="py-2 font-medium">Product</th>
                  <th className="py-2 font-medium text-right">Bought (Dist)</th>
                  <th className="py-2 font-medium text-right">Sold (Retail)</th>
                  <th className="py-2 font-medium text-right">On Hand</th>
                  <th className="py-2 font-medium text-right">Restock</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {shopAnalytics.skuInventory.map(({ prod, bought, sold, onHand }) => (
                  <tr key={prod.id}>
                    <td className="py-2.5 pr-2 font-medium text-zinc-900">
                      {lang === 'ta' ? prod.nameTa : prod.nameEn}
                      <span className="block text-[10px] font-mono text-zinc-400">{prod.sku}</span>
                    </td>
                    <td className="py-2.5 text-right font-mono tabular-nums">{bought}</td>
                    <td className="py-2.5 text-right font-mono tabular-nums">{sold}</td>
                    <td
                      className={`py-2.5 text-right font-mono tabular-nums font-bold ${
                        onHand < 20 ? 'text-rose-700' : 'text-emerald-700'
                      }`}
                    >
                      {onHand}
                    </td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setStockCart((p) => ({ ...p, [prod.id]: (p[prod.id] || 0) + 25 }));
                          setCartOpen(true);
                        }}
                        className={`px-2.5 py-1 text-[11px] font-semibold text-white rounded-lg cursor-pointer ${theme.primaryBg}`}
                      >
                        +25
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      );
    }

    if (shopPage === 'payments') {
      return (
        <div className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-zinc-200 rounded-2xl p-4">
              <p className="text-xs text-zinc-500">
                {lang === 'ta' ? 'டிஸ்ட்ரிபியூட்டருக்கு செலுத்தியது' : 'Paid to Distributor'}
              </p>
              <p className="text-xl font-bold font-mono tabular-nums text-zinc-900 mt-1">
                ₹{shopAnalytics.distPaidAmount.toLocaleString('en-IN')}
              </p>
            </div>
            <div className="bg-white border border-amber-200 rounded-2xl p-4">
              <p className="text-xs text-amber-800">
                {lang === 'ta' ? 'டிஸ்ட்ரிபியூட்டர் நிலுவை' : 'Due to Distributor'}
              </p>
              <p className="text-xl font-bold font-mono tabular-nums text-amber-700 mt-1">
                ₹{shopAnalytics.pendingDistPayableAmount.toLocaleString('en-IN')}
              </p>
            </div>
            <div className="bg-white border border-emerald-200 rounded-2xl p-4">
              <p className="text-xs text-emerald-800">
                {lang === 'ta' ? 'ரீடெய்ல் வசூல்' : 'Retail Collected'}
              </p>
              <p className="text-xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
                ₹{shopAnalytics.retailCollectedAmount.toLocaleString('en-IN')}
              </p>
            </div>
            <div className="bg-white border border-zinc-200 rounded-2xl p-4">
              <p className="text-xs text-zinc-500">
                {lang === 'ta' ? 'கஸ்டமர் நிலுவை' : 'Retail Pending'}
              </p>
              <p className="text-xl font-bold font-mono tabular-nums text-zinc-900 mt-1">
                ₹{shopAnalytics.retailPendingAmount.toLocaleString('en-IN')}
              </p>
            </div>
          </div>

          <div className="bg-white border border-zinc-200 rounded-2xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-zinc-900 font-display">
                  {lang === 'ta' ? 'கடை பேமெண்ட் & பில் வரலாறு' : 'Shop Payments & Supplier Bills'}
                </h2>
                <p className="text-xs text-zinc-500">
                  Separate tracking for wholesale payables to {parentDistributor?.businessName} vs retail customer collections.
                </p>
              </div>
              <div className="flex gap-1 p-1 bg-zinc-100 rounded-xl text-xs">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'purchases', label: 'Distributor Bills' },
                    { id: 'retail', label: 'Retail Receipts' },
                    { id: 'pending', label: 'Pending' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setPaymentFilter(f.id)}
                    className={`px-3 py-1.5 rounded-lg font-medium cursor-pointer ${
                      paymentFilter === f.id ? 'bg-white text-zinc-900 shadow-xs' : 'text-zinc-600'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              {filteredPaymentOrders.map((ord) => (
                <div
                  key={ord.id}
                  className="border border-zinc-200 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className={`font-mono font-bold ${theme.primaryText}`}>#{ord.orderNumber}</span>
                      <span className="font-semibold text-zinc-900">
                        {ord.channel === 'distributor_to_subdistributor'
                          ? `Wholesale from ${ord.sellerName}`
                          : `Retail Sale to ${ord.buyerName}`}
                      </span>
                      <span className={ord.paymentStatus === 'Paid' ? 'text-emerald-700 font-semibold' : 'text-amber-700 font-semibold'}>
                        · {ord.paymentStatus}
                      </span>
                    </div>
                    <p className="text-[11px] font-mono text-zinc-500">
                      {ord.paymentMethod} · {new Date(ord.createdAt).toLocaleDateString('en-IN')}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-mono font-bold tabular-nums">
                      ₹{ord.totalAmount.toLocaleString('en-IN')}
                    </span>
                    {ord.paymentStatus === 'Pending' && (
                      <>
                        <input
                          type="text"
                          placeholder="UTR / Ref"
                          value={paymentRefDrafts[ord.id] || ''}
                          onChange={(e) => setPaymentRefDrafts((p) => ({ ...p, [ord.id]: e.target.value }))}
                          className="w-24 px-2 py-1 text-[11px] font-mono border border-zinc-300 rounded-lg"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            onMarkOrderPaid(ord.orderNumber, paymentRefDrafts[ord.id]?.trim() || `SHOP-${ord.orderNumber}`)
                          }
                          className="px-2.5 py-1 text-[11px] font-semibold bg-emerald-700 text-white rounded-lg cursor-pointer"
                        >
                          Mark Paid
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => downloadShopInvoiceHtml(ord, activeShop?.gstNumber || '')}
                      className="px-2.5 py-1 text-[11px] font-semibold border border-zinc-300 rounded-lg cursor-pointer"
                    >
                      Invoice
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      );
    }

    if (shopPage === 'reports') {
      const maxBar = Math.max(shopAnalytics.totalStockPurchased, shopAnalytics.retailRevenue, 1);
      return (
        <div className="bg-white border border-zinc-200 rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 pb-4">
            <div>
              <h2 className="text-lg font-semibold text-zinc-900 font-display">
                {activeShop?.businessName} — {lang === 'ta' ? 'கடை ரிப்போர்ட்' : 'Shop Performance Report'}
              </h2>
              <p className="text-xs text-zinc-500">Wholesale stock bought from Distributor vs direct Retail Customer revenue.</p>
            </div>
            <div className="flex gap-2 no-print">
              <button
                type="button"
                onClick={handleExportShopCsv}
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

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-[#F8F7F4] border border-zinc-200 rounded-xl p-4">
              <p className="text-[11px] text-zinc-500">Wholesale Stock Bought</p>
              <p className="text-xl font-bold font-mono tabular-nums mt-1">
                ₹{shopAnalytics.totalStockPurchased.toLocaleString('en-IN')}
              </p>
            </div>
            <div className={`rounded-xl p-4 text-white bg-gradient-to-br ${theme.gradientHero}`}>
              <p className="text-[11px] opacity-90">Retail Customer Sales</p>
              <p className="text-xl font-bold font-mono tabular-nums mt-1">
                ₹{shopAnalytics.retailRevenue.toLocaleString('en-IN')}
              </p>
            </div>
            <div className="bg-[#F8F7F4] border border-zinc-200 rounded-xl p-4">
              <p className="text-[11px] text-zinc-500">Net Shop Profit</p>
              <p className="text-xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
                ₹{shopAnalytics.retailProfit.toLocaleString('en-IN')}
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            {[
              { label: 'Wholesale Purchases (Distributor)', val: shopAnalytics.totalStockPurchased, bar: 'bg-amber-600' },
              { label: 'Retail Sales (Direct Customers)', val: shopAnalytics.retailRevenue, bar: 'bg-emerald-600' },
            ].map((r) => (
              <div key={r.label} className="space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="font-medium text-zinc-700">{r.label}</span>
                  <span className="font-mono font-bold">₹{r.val.toLocaleString('en-IN')}</span>
                </div>
                <div className="h-2 w-full bg-zinc-100 rounded-full overflow-hidden">
                  <div className={`h-full ${r.bar} rounded-full`} style={{ width: `${Math.round((r.val / maxBar) * 100)}%` }} />
                </div>
              </div>
            ))}
          </div>

          {shopAnalytics.monthlyShopLedger.length > 0 && (
            <div className="pt-4 border-t border-zinc-200 space-y-3">
              <h3 className="text-sm font-semibold text-zinc-900">
                {lang === 'ta' ? 'மாதாந்திர கொள்முதல் & ரீடெய்ல் விற்பனை' : 'Month-Wise Wholesale Purchases vs Retail Sales'}
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-zinc-200 text-zinc-500">
                      <th className="py-2 font-medium">Month</th>
                      <th className="py-2 font-medium text-right">Bought from Distributor ₹</th>
                      <th className="py-2 font-medium text-right">Retail Customer Sales ₹</th>
                      <th className="py-2 font-medium text-right">Shop Profit ₹</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {shopAnalytics.monthlyShopLedger.map((row) => (
                      <tr key={row.month}>
                        <td className="py-2 font-mono font-bold">{row.month}</td>
                        <td className="py-2 text-right font-mono tabular-nums">
                          ₹{row.distBought.toLocaleString('en-IN')}
                        </td>
                        <td className="py-2 text-right font-mono tabular-nums font-semibold">
                          ₹{row.retailSales.toLocaleString('en-IN')}
                        </td>
                        <td className="py-2 text-right font-mono tabular-nums font-bold text-emerald-700">
                          +₹{row.shopProfit.toLocaleString('en-IN')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      );
    }

    // Desktop Profile View
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 bg-white border border-zinc-200 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-zinc-100 pb-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className={`w-11 h-11 rounded-full ${theme.primaryBg} text-white flex items-center justify-center font-bold shrink-0`}>
                {(activeShop?.businessName || 'S').charAt(0)}
              </div>
              <div className="min-w-0">
                <h2 className="text-base font-bold text-zinc-900 truncate">{activeShop?.businessName}</h2>
                <p className="text-xs text-zinc-500 truncate">
                  {activeShop?.businessType || 'Retail Shop'} · {activeShop?.city}
                </p>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={openProfileEdit}
                className="px-2.5 py-1.5 text-xs font-semibold border border-zinc-300 rounded-lg cursor-pointer flex items-center gap-1"
              >
                <Pencil className="w-3 h-3" />
                {editingProfile ? 'Cancel' : 'Edit'}
              </button>
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className={`px-2.5 py-1.5 text-xs font-semibold text-white rounded-lg cursor-pointer ${theme.primaryBg}`}
              >
                Switch / Apply
              </button>
            </div>
          </div>

          {profileSavedMsg && <p className="text-xs text-emerald-700 font-medium">Shop details updated.</p>}

          {editingProfile ? (
            <form onSubmit={handleSaveProfile} className="space-y-2.5 text-xs">
              <input
                required
                value={profileDraft.businessName}
                onChange={(e) => setProfileDraft((p) => ({ ...p, businessName: e.target.value }))}
                placeholder="Shop Name"
                className="w-full px-3 py-2 border border-zinc-300 rounded-lg"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  value={profileDraft.phone}
                  onChange={(e) => setProfileDraft((p) => ({ ...p, phone: e.target.value }))}
                  placeholder="Phone"
                  className="px-3 py-2 border border-zinc-300 rounded-lg"
                />
                <input
                  required
                  value={profileDraft.city}
                  onChange={(e) => setProfileDraft((p) => ({ ...p, city: e.target.value }))}
                  placeholder="City"
                  className="px-3 py-2 border border-zinc-300 rounded-lg"
                />
                <input
                  value={profileDraft.gstNumber}
                  onChange={(e) => setProfileDraft((p) => ({ ...p, gstNumber: e.target.value }))}
                  placeholder="GSTIN"
                  className="px-3 py-2 border border-zinc-300 rounded-lg font-mono"
                />
                <input
                  value={profileDraft.tradeLicenseNo}
                  onChange={(e) => setProfileDraft((p) => ({ ...p, tradeLicenseNo: e.target.value }))}
                  placeholder="Shop License"
                  className="px-3 py-2 border border-zinc-300 rounded-lg font-mono"
                />
              </div>
              <textarea
                rows={2}
                required
                value={profileDraft.address}
                onChange={(e) => setProfileDraft((p) => ({ ...p, address: e.target.value }))}
                className="w-full px-3 py-2 border border-zinc-300 rounded-lg"
              />
              <button type="submit" className={`px-4 py-2 text-xs font-semibold text-white rounded-lg ${theme.primaryBg}`}>
                Save Shop Profile
              </button>
            </form>
          ) : (
            <div className="space-y-2 text-xs text-zinc-700">
              <p className="flex items-center gap-2">
                <User className="w-4 h-4 text-zinc-400" />
                {activeShop?.name} · {activeShop?.phone}
              </p>
              <p className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-zinc-400 mt-0.5" />
                {activeShop?.address}
              </p>
              <p className="font-mono text-[11px] pt-2 border-t border-zinc-100">
                GSTIN: {activeShop?.gstNumber || 'Unregistered'} · Lic: {activeShop?.tradeLicenseNo || 'Verified'}
              </p>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white border border-zinc-200 rounded-2xl p-6 space-y-3 text-xs">
          <h3 className="text-base font-bold text-zinc-900 font-display flex items-center gap-2">
            <Building2 className={`w-4 h-4 ${theme.primaryText}`} />
            Assigned Parent Distributor
          </h3>
          <div className="p-4 rounded-xl bg-[#F8F7F4] border border-zinc-200 space-y-1">
            <p className="text-sm font-bold text-zinc-900">
              {parentDistributor?.businessName || activeShop?.parentDistributorName}
            </p>
            <p className="text-zinc-600">{parentDistributor?.name} · {parentDistributor?.phone}</p>
            <p className="text-zinc-500">{parentDistributor?.address}</p>
          </div>
          <p className="text-[11px] text-zinc-500">
            All wholesale stock orders placed in this portal are fulfilled by your assigned Parent Distributor to your Shop / Office address.
          </p>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-full flex bg-[#F8F7F4]">
      <aside className="hidden lg:flex w-60 shrink-0 bg-white border-r border-zinc-200 flex-col justify-between no-print">
        <div>
          <div className="h-16 px-4 border-b border-zinc-200/80 flex items-center">
            <button
              type="button"
              onClick={() => setShopPage('dashboard')}
              className="text-left cursor-pointer w-full"
            >
              <BrandLogo
                size="sm"
                textClassName={`text-sm ${theme.primaryText}`}
                subText={lang === 'ta' ? 'கடை & சப்-டிஸ்ட்ரிபியூட்டர்' : 'Sub-Dist & Shop ERP'}
              />
            </button>
          </div>
          <nav className="p-3 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = shopPage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setShopPage(item.id)}
                  className={`w-full px-3 py-2.5 rounded-xl text-xs font-medium flex items-center justify-between gap-2 cursor-pointer ${
                    active ? `${theme.softBg} ${theme.primaryText} font-semibold` : 'text-zinc-600 hover:bg-zinc-100/70'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badge && (
                    <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-md bg-zinc-100 text-zinc-700">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-3 border-t border-zinc-200/80">
          <div className="p-3 rounded-xl bg-[#F8F7F4] border border-zinc-200/80 space-y-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className={`w-8 h-8 rounded-full ${theme.primaryBg} text-white flex items-center justify-center text-xs font-bold shrink-0`}>
                {(activeShop?.businessName || 'S').charAt(0)}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-zinc-900 truncate">{activeShop?.businessName}</p>
                <p className="text-[10px] font-mono text-zinc-500 truncate">{activeShop?.city}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="w-full py-1.5 text-[11px] font-semibold bg-white border border-zinc-300 rounded-lg hover:bg-zinc-50 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <LogIn className="w-3 h-3" />
              <span>{lang === 'ta' ? 'கடை மாற்று / விண்ணப்பி' : 'Switch / Apply'}</span>
            </button>
          </div>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="bg-white/95 backdrop-blur-md border-b border-zinc-200/80 sticky top-0 z-30 no-print">
          <div className="px-6 h-16 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <h1 className="text-base font-bold font-display text-zinc-900 truncate">{activeNavMeta.label}</h1>
              <p className="text-xs text-zinc-500 truncate">{activeNavMeta.subtitle}</p>
            </div>
            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setCartOpen(true)}
                className={`h-10 flex items-center gap-2 px-4 text-xs font-semibold text-white rounded-xl cursor-pointer ${theme.primaryBg}`}
              >
                <ShoppingBag className="w-4 h-4" />
                <span>Stock Cart ({stockCartPacks})</span>
              </button>
            </div>
          </div>

          <div className="lg:hidden px-6 pb-2.5 flex items-center gap-2 overflow-x-auto">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setShopPage(item.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
                  shopPage === item.id ? `${theme.primaryBg} text-white` : 'bg-zinc-100 text-zinc-700'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </header>

        <main className="flex-1 p-6 max-w-6xl w-full mx-auto">{renderDesktopSection()}</main>
      </div>

      {cartOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex justify-end">
          <div className="w-full max-w-md bg-white h-full flex flex-col shadow-2xl border-l border-zinc-200">
            <div className={`px-6 py-4 border-b border-zinc-200 ${theme.softBg} flex items-center justify-between`}>
              <div>
                <h3 className="text-base font-semibold text-zinc-900 font-display">
                  {lang === 'ta' ? 'ஸ்டாக் ஆர்டர் கூடை' : 'Distributor Restock Cart'}
                </h3>
                <p className="text-[11px] text-zinc-600">
                  From: {parentDistributor?.businessName || activeShop?.parentDistributorName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                className="p-2 text-zinc-500 hover:text-zinc-900 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-3">
              {stockCartEntries.length === 0 ? (
                <p className="text-sm text-zinc-500 text-center py-12">Your stock cart is empty.</p>
              ) : (
                stockCartEntries.map(({ prod, qty, total }) => (
                  <div key={prod.id} className="pb-3 border-b border-zinc-100 flex justify-between text-xs">
                    <div>
                      <p className="font-semibold text-zinc-900">{lang === 'ta' ? prod.nameTa : prod.nameEn}</p>
                      <p className="font-mono text-zinc-500">₹{prod.wholesalePrice} × {qty} packs</p>
                    </div>
                    <span className="font-mono font-bold">₹{total.toLocaleString('en-IN')}</span>
                  </div>
                ))
              )}
            </div>
            {stockCartEntries.length > 0 && (
              <div className="p-6 border-t border-zinc-200 bg-[#F8F7F4] space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  {(['Credit 15 Days', 'Bank Transfer', 'UPI', 'Cash on Delivery'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setStockPaymentMethod(m)}
                      className={`py-2 text-xs font-medium rounded-lg border cursor-pointer ${
                        stockPaymentMethod === m
                          ? `${theme.primaryBg} text-white border-transparent`
                          : 'bg-white text-zinc-700 border-zinc-300'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={stockPaymentRef}
                  onChange={(e) => setStockPaymentRef(e.target.value)}
                  placeholder="UTR / Payment Reference (optional)"
                  className="w-full px-3 py-1.5 text-xs font-mono border border-zinc-300 rounded-lg bg-white"
                />
                <div className="flex justify-between items-center pt-2 border-t border-zinc-200">
                  <span className="text-sm font-medium text-zinc-700">Wholesale Order Total</span>
                  <span className={`text-xl font-bold font-mono tabular-nums ${theme.primaryText}`}>
                    ₹{stockCartTotal.toLocaleString('en-IN')}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handlePlaceDistributorRestock}
                  className={`w-full py-3 text-white text-sm font-semibold rounded-xl cursor-pointer ${theme.primaryBg}`}
                >
                  {submitting ? '...' : lang === 'ta' ? 'ஆர்டர் உறுதி செய்க' : 'Confirm Order with Distributor'}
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
