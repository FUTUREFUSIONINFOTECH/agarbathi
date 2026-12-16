import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BadgePercent,
  BarChart3,
  Boxes,
  CheckCircle2,
  CreditCard,
  Download,
  Eye,
  FileText,
  Grid,
  ImagePlus,
  IndianRupee,
  Package,
  Pencil,
  Plus,
  Printer,
  Search,
  ShieldCheck,
  Tag,
  Trash2,
  Truck,
  Upload,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import type {
  AppStoreState,
  CategoryItem,
  Language,
  OfferCoupon,
  Order,
  OrderStage,
  Product,
  RawMaterialCategory,
  RawMaterialPurchase,
  SavedAddress,
  UserAccount,
} from '../types.ts';
import { COPY } from '../i18n.ts';
import { ORDER_STAGES } from '../data/seedData.ts';
import type { AppTheme } from '../themes.ts';
import { ProductVisual } from './ProductVisual.tsx';
import { BrandLogo } from './BrandLogo.tsx';

const PRESET_PRODUCT_IMAGES = [
  {
    id: '/src/assets/images/product_sandalwood_incense_1796902681412.jpg',
    label: 'Sandalwood',
  },
  {
    id: '/src/assets/images/product_jasmine_incense_1796902681644.jpg',
    label: 'Jasmine',
  },
  {
    id: '/src/assets/images/product_dasangam_sambrani_1796902681941.jpg',
    label: 'Sambrani',
  },
  {
    id: '/src/assets/images/product_rose_floral_1796902682060.jpg',
    label: 'Rose Floral',
  },
  {
    id: 'svg:lavender',
    label: 'Lavender',
  },
  {
    id: 'svg:nagchampa',
    label: 'Nag Champa',
  },
];

interface SuperAdminPanelProps {
  store: AppStoreState;
  lang: Language;
  theme: AppTheme;
  initialSection?: AdminSection;
  onAddProduct: (payload: Partial<Product>) => Promise<void>;
  onUpdateProduct: (id: string, payload: Partial<Product>) => Promise<void>;
  onDeleteProduct: (id: string) => Promise<void>;
  onAddCategory: (payload: Partial<CategoryItem>) => Promise<void>;
  onUpdateCategory: (id: string, payload: Partial<CategoryItem>) => Promise<void>;
  onDeleteCategory: (id: string) => Promise<void>;
  onAddOffer: (payload: Partial<OfferCoupon>) => Promise<void>;
  onUpdateOffer: (id: string, payload: Partial<OfferCoupon>) => Promise<void>;
  onDeleteOffer: (id: string) => Promise<void>;
  onAddRawMaterial: (payload: Partial<RawMaterialPurchase>) => Promise<void>;
  onSettleRawMaterial: (id: string) => Promise<void>;
  onPayRawMaterial: (id: string, amount: number) => Promise<void>;
  onAddProductionBatch: (payload: {
    productId: string;
    packsProduced: number;
    rawMaterialUsedKg: number;
    rawMaterialCostUsed: number;
    laborOverheadCost: number;
    supervisor: string;
  }) => Promise<void>;
  onUpdateOrderStage: (
    orderNumber: number,
    status: OrderStage,
    courierPartner?: string,
    estimatedDelivery?: string
  ) => Promise<void>;
  onMarkOrderPaid: (orderNumber: number, paymentRef?: string) => Promise<void>;
  onRegisterUser: (payload: {
    name: string;
    businessName?: string;
    businessType?: string;
    gstNumber?: string;
    tradeLicenseNo?: string;
    panNumber?: string;
    distributorDiscountPct?: number;
    parentDistributorId?: string;
    parentDistributorName?: string;
    phone: string;
    email: string;
    city: string;
    address: string;
    password?: string;
    role: 'customer' | 'distributor' | 'sub_distributor';
    source?: 'self' | 'super_admin' | 'distributor';
  }) => Promise<{ user?: UserAccount; error?: string }>;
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
        | 'distributorDiscountPct'
        | 'phone'
        | 'email'
        | 'city'
        | 'address'
        | 'addresses'
      >
    >
  ) => Promise<UserAccount | null>;
  onVerifyUser: (
    id: string,
    action: 'approve' | 'reject',
    rejectionReason?: string,
    distributorDiscountPct?: number
  ) => Promise<void>;
}

export type AdminSection =
  | 'overview'
  | 'products'
  | 'categories'
  | 'pricing'
  | 'customers'
  | 'distributors'
  | 'orders'
  | 'inventory'
  | 'payments'
  | 'offers'
  | 'delivery'
  | 'reports';

export function SuperAdminPanel({
  store,
  lang,
  theme,
  initialSection = 'overview',
  onAddProduct,
  onUpdateProduct,
  onDeleteProduct,
  onAddCategory,
  onUpdateCategory,
  onDeleteCategory,
  onAddOffer,
  onUpdateOffer,
  onDeleteOffer,
  onAddRawMaterial,
  onSettleRawMaterial,
  onPayRawMaterial,
  onAddProductionBatch,
  onUpdateOrderStage,
  onMarkOrderPaid,
  onRegisterUser,
  onUpdateUser,
  onVerifyUser,
}: SuperAdminPanelProps) {
  const t = COPY[lang];
  const [section, setSection] = useState<AdminSection>(initialSection);

  // Products state
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [productSearch, setProductSearch] = useState('');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [imageUploadError, setImageUploadError] = useState<string | null>(null);
  const [prodForm, setProdForm] = useState({
    nameEn: '',
    nameTa: '',
    categoryId: store.categories?.[0]?.id || 'cat-woody',
    scentEn: 'Pure Botanical Fragrance',
    scentTa: 'இயற்கை நறுமணக் கலவை',
    sku: '',
    packWeight: '100g Box',
    sticksCount: 75,
    manufacturingCost: 38,
    wholesalePrice: 72,
    retailPrice: 115,
    minWholesaleQty: 25,
    stockPacks: 500,
    image: PRESET_PRODUCT_IMAGES[0].id,
  });

  // Categories state
  const [showAddCategory, setShowAddCategory] = useState(false);
  const [editingCategory, setEditingCategory] = useState<CategoryItem | null>(null);
  const [catForm, setCatForm] = useState({
    nameEn: '',
    nameTa: '',
    slug: '',
    descriptionEn: '',
    descriptionTa: '',
    image: PRESET_PRODUCT_IMAGES[0].id,
  });

  // Pricing inline drafts
  const [pricingDrafts, setPricingDrafts] = useState<
    Record<string, { manufacturingCost: number; wholesalePrice: number; retailPrice: number; minWholesaleQty: number }>
  >({});
  const [pricingSavedId, setPricingSavedId] = useState<string | null>(null);

  // Inventory sub-tabs (Finished Goods Stock, Raw Materials Tally, Production Batches)
  const [inventoryTab, setInventoryTab] = useState<'stock' | 'raw_materials' | 'production'>('stock');
  const [showAddRM, setShowAddRM] = useState(false);
  const [rmCategoryFilter, setRmCategoryFilter] = useState<string>('all');
  const [rmSearch, setRmSearch] = useState('');
  const [partialPayAmounts, setPartialPayAmounts] = useState<Record<string, string>>({});
  const [rmForm, setRmForm] = useState<{
    materialNameEn: string;
    materialNameTa: string;
    category: RawMaterialCategory;
    supplierName: string;
    quantity: number;
    unit: 'kg' | 'L' | 'boxes';
    unitCost: number;
    paidAmount: number;
  }>({
    materialNameEn: '',
    materialNameTa: '',
    category: 'Bamboo Sticks',
    supplierName: '',
    quantity: 100,
    unit: 'kg',
    unitCost: 110,
    paidAmount: 11000,
  });

  const [batchForm, setBatchForm] = useState({
    productId: store.products[0]?.id || 'prod-1',
    packsProduced: 400,
    rawMaterialUsedKg: 45,
    rawMaterialCostUsed: 12600,
    laborOverheadCost: 4200,
    supervisor: 'Ramesh Babu',
  });

  // Orders & Delivery state
  const [orderFilter, setOrderFilter] = useState<'all' | 'customer' | 'distributor' | 'dist_sales'>('all');
  const [orderSearch, setOrderSearch] = useState('');
  const [selectedOrderDetail, setSelectedOrderDetail] = useState<Order | null>(null);
  const [deliveryStageFilter, setDeliveryStageFilter] = useState<'all' | OrderStage>('all');
  const [deliveryDrafts, setDeliveryDrafts] = useState<
    Record<number, { courierPartner: string; estimatedDelivery: string }>
  >({});

  // Payments verification state
  const [paymentTab, setPaymentTab] = useState<'orders' | 'suppliers'>('orders');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<'all' | 'Pending' | 'Paid'>('all');
  const [paymentChannelFilter, setPaymentChannelFilter] = useState<
    'all' | 'distributor' | 'customer' | 'network'
  >('all');
  const [paymentRefInputs, setPaymentRefInputs] = useState<Record<number, string>>({});

  // Offers & Coupons state
  const [showAddOffer, setShowAddOffer] = useState(false);
  const [offerForm, setOfferForm] = useState({
    code: '',
    titleEn: '',
    titleTa: '',
    audience: 'all' as 'customer' | 'distributor' | 'all',
    discountType: 'percent' as 'percent' | 'flat',
    discountValue: 10,
    minOrderAmount: 0,
    expiresAt: '2026-12-31',
  });

  // Customers & Distributors management state
  const [customerSearch, setCustomerSearch] = useState('');
  const [showAddCustomer, setShowAddCustomer] = useState(false);
  const [editingUser, setEditingUser] = useState<UserAccount | null>(null);
  const [customerForm, setCustomerForm] = useState({
    name: '',
    phone: '',
    email: '',
    city: '',
    address: '',
    password: '',
  });

  const [showAddDistributor, setShowAddDistributor] = useState(false);
  const [selectedParentDistFilter, setSelectedParentDistFilter] = useState<string>('all');
  const [inspectingUser, setInspectingUser] = useState<UserAccount | null>(null);
  const [rejectionNote, setRejectionNote] = useState('');
  const [approvalDiscountDraft, setApprovalDiscountDraft] = useState<Record<string, number>>({});
  const [distForm, setDistForm] = useState({
    name: '',
    businessName: '',
    businessType: 'Wholesale & Agency',
    gstNumber: '',
    tradeLicenseNo: '',
    panNumber: '',
    distributorDiscountPct: 8,
    phone: '',
    email: '',
    city: '',
    address: '',
    password: '',
  });

  // Reports state
  const [reportTab, setReportTab] = useState<'sales' | 'purchase'>('sales');

  const handleImageFileChange = (file?: File | null, target: 'product' | 'category' = 'product') => {
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setImageUploadError(
        lang === 'ta' ? 'படம் 4MB-க்கு குறைவாக இருக்க வேண்டும்.' : 'Image size must be under 4MB.'
      );
      return;
    }
    setImageUploadError(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        if (target === 'category') {
          setCatForm((c) => ({ ...c, image: reader.result as string }));
        } else {
          setProdForm((p) => ({ ...p, image: reader.result as string }));
        }
      }
    };
    reader.readAsDataURL(file);
  };

  // Financial & Operational Tally Calculations
  const tally = useMemo(() => {
    const totalRmSpend = store.rawMaterialPurchases.reduce((s, r) => s + r.totalAmount, 0);
    const totalRmPaid = store.rawMaterialPurchases.reduce((s, r) => s + r.paidAmount, 0);
    const totalRmPending = totalRmSpend - totalRmPaid;

    const mfgToDistOrders = store.orders.filter((o) => o.channel === 'manufacturer_to_distributor');
    const mfgToCustOrders = store.orders.filter((o) => o.channel === 'manufacturer_to_customer');
    const distSecondaryOrders = store.orders.filter(
      (o) =>
        o.channel === 'distributor_to_customer' ||
        o.channel === 'distributor_to_subdistributor' ||
        o.channel === 'subdistributor_to_customer'
    );

    const distSalesRevenue = mfgToDistOrders.reduce((s, o) => s + o.totalAmount, 0);
    const distSalesPacks = mfgToDistOrders.reduce(
      (s, o) => s + o.items.reduce((is, i) => is + i.qty, 0),
      0
    );
    const custSalesRevenue = mfgToCustOrders.reduce((s, o) => s + o.totalAmount, 0);
    const custSalesPacks = mfgToCustOrders.reduce(
      (s, o) => s + o.items.reduce((is, i) => is + i.qty, 0),
      0
    );

    const totalMfgSales = distSalesRevenue + custSalesRevenue;
    const totalMfgCostOfGoods = [...mfgToDistOrders, ...mfgToCustOrders].reduce(
      (s, o) => s + o.totalCost,
      0
    );

    const distSecondaryRevenue = distSecondaryOrders.reduce((s, o) => s + o.totalAmount, 0);

    const distPaidRevenue = mfgToDistOrders
      .filter((o) => o.paymentStatus === 'Paid')
      .reduce((s, o) => s + o.totalAmount, 0);
    const distPendingCredit = mfgToDistOrders
      .filter((o) => o.paymentStatus === 'Pending')
      .reduce((s, o) => s + o.totalAmount, 0);
    const custPaidRevenue = mfgToCustOrders
      .filter((o) => o.paymentStatus === 'Paid')
      .reduce((s, o) => s + o.totalAmount, 0);
    const custPendingCash = mfgToCustOrders
      .filter((o) => o.paymentStatus === 'Pending')
      .reduce((s, o) => s + o.totalAmount, 0);
    const networkPaidRevenue = distSecondaryOrders
      .filter((o) => o.paymentStatus === 'Paid')
      .reduce((s, o) => s + o.totalAmount, 0);
    const networkPending = distSecondaryOrders
      .filter((o) => o.paymentStatus === 'Pending')
      .reduce((s, o) => s + o.totalAmount, 0);

    const monthlyMap: Record<
      string,
      { month: string; distWholesale: number; custRetail: number; subDistNetwork: number; mfgMargin: number }
    > = {};
    for (const o of store.orders) {
      const m = (o.createdAt || '').slice(0, 7) || '2026-01';
      if (!monthlyMap[m]) {
        monthlyMap[m] = { month: m, distWholesale: 0, custRetail: 0, subDistNetwork: 0, mfgMargin: 0 };
      }
      if (o.channel === 'manufacturer_to_distributor') {
        monthlyMap[m].distWholesale += o.totalAmount;
        monthlyMap[m].mfgMargin += o.totalAmount - o.totalCost;
      } else if (o.channel === 'manufacturer_to_customer') {
        monthlyMap[m].custRetail += o.totalAmount;
        monthlyMap[m].mfgMargin += o.totalAmount - o.totalCost;
      } else {
        monthlyMap[m].subDistNetwork += o.totalAmount;
      }
    }
    const monthlyRevenueLedger = Object.values(monthlyMap).sort((a, b) => b.month.localeCompare(a.month));

    const rmByCategory = store.rawMaterialPurchases.reduce<Record<string, number>>((acc, item) => {
      acc[item.category] = (acc[item.category] || 0) + item.totalAmount;
      return acc;
    }, {});

    return {
      totalRmSpend,
      totalRmPaid,
      totalRmPending,
      mfgToDistOrders,
      mfgToCustOrders,
      distSecondaryOrders,
      distSalesRevenue,
      distSalesPacks,
      custSalesRevenue,
      custSalesPacks,
      totalMfgSales,
      totalMfgCostOfGoods,
      grossSalesMargin: totalMfgSales - totalMfgCostOfGoods,
      distSecondaryRevenue,
      distPaidRevenue,
      distPendingCredit,
      custPaidRevenue,
      custPendingCash,
      networkPaidRevenue,
      networkPending,
      monthlyRevenueLedger,
      rmByCategory,
    };
  }, [store]);

  const lowStockProducts = useMemo(
    () => store.products.filter((p) => p.stockPacks < 300),
    [store.products]
  );

  const pendingPaymentOrders = useMemo(
    () => store.orders.filter((o) => o.paymentStatus === 'Pending'),
    [store.orders]
  );

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return store.products;
    return store.products.filter(
      (p) =>
        p.nameEn.toLowerCase().includes(q) ||
        p.nameTa.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.scentEn.toLowerCase().includes(q)
    );
  }, [store.products, productSearch]);

  const filteredOrders = store.orders.filter((o) => {
    const matchesChannel =
      orderFilter === 'customer'
        ? o.channel === 'manufacturer_to_customer'
        : orderFilter === 'distributor'
          ? o.channel === 'manufacturer_to_distributor'
          : orderFilter === 'dist_sales'
            ? o.channel === 'distributor_to_customer' ||
              o.channel === 'distributor_to_subdistributor' ||
              o.channel === 'subdistributor_to_customer'
            : true;
    if (!matchesChannel) return false;
    const q = orderSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      String(o.orderNumber).includes(q.replace('#', '')) ||
      o.buyerName.toLowerCase().includes(q) ||
      o.deliveryAddress.toLowerCase().includes(q) ||
      (o.trackingCode || '').toLowerCase().includes(q)
    );
  });

  const filteredRawMaterials = store.rawMaterialPurchases.filter((r) => {
    const matchesCat = rmCategoryFilter === 'all' ? true : r.category === rmCategoryFilter;
    if (!matchesCat) return false;
    const q = rmSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      r.invoiceNo.toLowerCase().includes(q) ||
      r.materialNameEn.toLowerCase().includes(q) ||
      r.materialNameTa.toLowerCase().includes(q) ||
      r.supplierName.toLowerCase().includes(q)
    );
  });

  const pendingVerificationUsers = useMemo(
    () => store.users.filter((u) => u.role === 'distributor' && u.verificationStatus === 'pending'),
    [store.users]
  );
  const rejectedVerificationUsers = useMemo(
    () => store.users.filter((u) => u.role === 'distributor' && u.verificationStatus === 'rejected'),
    [store.users]
  );
  const customerAccounts = useMemo(
    () =>
      store.users
        .filter((u) => u.role === 'customer')
        .filter((u) => {
          const q = customerSearch.trim().toLowerCase();
          if (!q) return true;
          return (
            u.name.toLowerCase().includes(q) ||
            u.phone.toLowerCase().includes(q) ||
            u.city.toLowerCase().includes(q)
          );
        }),
    [store.users, customerSearch]
  );
  const distributorAccounts = useMemo(
    () => store.users.filter((u) => u.role === 'distributor' && u.verificationStatus === 'approved'),
    [store.users]
  );
  const subDistributorAccounts = useMemo(
    () => store.users.filter((u) => u.role === 'sub_distributor'),
    [store.users]
  );

  const downloadCsv = (filename: string, headers: string[], rows: (string | number)[][]) => {
    const csvLines = [
      headers.join(','),
      ...rows.map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')),
    ];
    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportPurchaseCsv = () => {
    downloadCsv(
      'manufacturer_raw_material_purchase_report.csv',
      ['Invoice', 'Date', 'Category', 'Material', 'Supplier', 'Qty', 'Unit', 'Unit Cost', 'Total Amount', 'Paid', 'Status'],
      filteredRawMaterials.map((r) => [
        r.invoiceNo,
        r.purchaseDate,
        r.category,
        r.materialNameEn,
        r.supplierName,
        r.quantity,
        r.unit,
        r.unitCost,
        r.totalAmount,
        r.paidAmount,
        r.paymentStatus,
      ])
    );
  };

  const handleExportSalesCsv = () => {
    const mfgOrders = [...tally.mfgToDistOrders, ...tally.mfgToCustOrders];
    downloadCsv(
      'manufacturer_sales_report.csv',
      ['Month', 'Order #', 'Channel', 'Buyer', 'Pricing Tier', 'Packs', 'Revenue (INR)', 'Mfg Cost (INR)', 'Profit (INR)', 'Payment', 'Stage'],
      mfgOrders.map((o) => [
        (o.createdAt || '').slice(0, 7),
        `#${o.orderNumber}`,
        o.channel === 'manufacturer_to_distributor' ? 'Distributor Wholesale' : 'Direct Customer Retail',
        o.buyerName,
        o.pricingTier,
        o.items.reduce((s, i) => s + i.qty, 0),
        o.totalAmount,
        o.totalCost,
        o.totalAmount - o.totalCost,
        `${o.paymentMethod} (${o.paymentStatus})`,
        o.status,
      ])
    );
  };

  // All 12 Admin Control Modules matching the specification table
  const navItems: { id: AdminSection; label: string; icon: typeof BarChart3; badge?: number }[] = [
    { id: 'overview', label: t.adminOverview, icon: BarChart3 },
    { id: 'products', label: t.adminProducts, icon: Package },
    { id: 'categories', label: t.adminCategories, icon: Grid },
    { id: 'pricing', label: t.adminPricing, icon: IndianRupee },
    { id: 'customers', label: t.adminCustomers, icon: Users },
    {
      id: 'distributors',
      label: t.adminDistributors,
      icon: ShieldCheck,
      badge: pendingVerificationUsers.length,
    },
    { id: 'orders', label: t.adminOrders, icon: FileText },
    { id: 'inventory', label: t.adminInventory, icon: Boxes },
    {
      id: 'payments',
      label: t.adminPayments,
      icon: CreditCard,
      badge: pendingPaymentOrders.length,
    },
    { id: 'offers', label: t.adminOffers, icon: BadgePercent },
    { id: 'delivery', label: t.adminDelivery, icon: Truck },
    { id: 'reports', label: t.adminReports, icon: Download },
  ];

  const activeNav = navItems.find((n) => n.id === section) || navItems[0];

  return (
    <div className="min-h-full flex flex-col lg:flex-row bg-[#F8F7F4]">
      {/* Left Admin Sidebar Rail with BrandLogo & 12 Modules */}
      <aside className="lg:w-64 shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-zinc-200 flex flex-col justify-between no-print">
        <div className="p-4 space-y-4">
          <div className={`px-3 py-4 rounded-xl ${theme.softBg} border ${theme.softBorder} flex flex-col items-center text-center gap-2`}>
            <BrandLogo size="xl" showText={false} />
            <div>
              <p className="font-display font-bold text-sm text-zinc-900 leading-tight">
                Pooja Products Manufactures
              </p>
              <p className="text-[11px] font-medium text-zinc-600 mt-0.5">
                {lang === 'ta' ? 'சூப்பர் அட்மின் & தொழிற்சாலை' : 'Manufacturer Admin'}
              </p>
            </div>
          </div>

          <nav className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-1 gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-xs font-medium rounded-lg transition-colors text-left cursor-pointer ${
                    active ? `${theme.primaryBg} text-white` : 'text-zinc-700 hover:bg-zinc-100'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span
                      className={`text-[10px] font-mono tabular-nums font-bold px-1.5 py-0.5 rounded ${
                        active ? 'bg-white/20 text-white' : 'bg-amber-100 text-amber-800'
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

        <div className="hidden lg:block p-4 border-t border-zinc-200 bg-zinc-50/70">
          <p className="text-xs font-semibold text-zinc-900">Sundaramoorthy N</p>
          <p className="text-[11px] text-zinc-500">Factory Super Admin</p>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        <div className="h-14 px-6 bg-white border-b border-zinc-200 flex items-center justify-between gap-4 shrink-0 no-print">
          <div className="flex items-center gap-2 text-xs text-zinc-500 min-w-0">
            <span className="font-medium text-zinc-700">
              {lang === 'ta' ? 'சூப்பர் அட்மின்' : 'Super Admin'}
            </span>
            <span aria-hidden="true">/</span>
            <span className="font-semibold text-zinc-900 truncate">{activeNav.label}</span>
          </div>
          <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-zinc-600 shrink-0">
            <span>{store.products.length} SKUs</span>
            <span aria-hidden="true">·</span>
            <span>{(store.categories || []).length} Cats</span>
            <span aria-hidden="true">·</span>
            <span>{store.orders.length} Orders</span>
          </div>
        </div>

        <main className="flex-1 p-5 sm:p-6 space-y-6">
          {/* 1. DASHBOARD OVERVIEW */}
          {section === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="bg-white border border-rose-200 rounded-xl p-4">
                  <p className="text-xs text-rose-700 font-medium">
                    {lang === 'ta' ? 'ரா மெட்டீரியல்ஸ் கொள்முதல்' : 'Raw Material Purchases'}
                  </p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-zinc-900 mt-1">
                    ₹{tally.totalRmSpend.toLocaleString('en-IN')}
                  </p>
                  <p className="text-xs text-zinc-500 mt-1 font-mono tabular-nums">
                    Paid ₹{tally.totalRmPaid.toLocaleString('en-IN')} · Due ₹{tally.totalRmPending.toLocaleString('en-IN')}
                  </p>
                </div>

                <div className="bg-white border border-amber-200 rounded-xl p-4">
                  <p className="text-xs text-amber-800 font-medium">{t.distributorSalesLabel}</p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-amber-800 mt-1">
                    ₹{tally.distSalesRevenue.toLocaleString('en-IN')}
                  </p>
                  <p className="text-xs text-zinc-500 mt-1 font-mono tabular-nums">
                    {tally.mfgToDistOrders.length} orders · {tally.distSalesPacks} packs
                  </p>
                </div>

                <div className="bg-white border border-emerald-200 rounded-xl p-4">
                  <p className="text-xs text-emerald-800 font-medium">{t.customerSalesLabel}</p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-emerald-800 mt-1">
                    ₹{tally.custSalesRevenue.toLocaleString('en-IN')}
                  </p>
                  <p className="text-xs text-zinc-500 mt-1 font-mono tabular-nums">
                    {tally.mfgToCustOrders.length} orders · {tally.custSalesPacks} packs
                  </p>
                </div>

                <div className={`bg-gradient-to-br ${theme.gradientHero} text-white rounded-xl p-4`}>
                  <p className="text-xs text-white/85">
                    {lang === 'ta' ? 'நிகர விற்பனை லாபம் (COGS)' : 'Gross Manufacturing Margin'}
                  </p>
                  <p className="text-2xl font-bold font-mono tabular-nums mt-1">
                    ₹{tally.grossSalesMargin.toLocaleString('en-IN')}
                  </p>
                  <p className="text-xs text-white/85 mt-1 font-mono tabular-nums">
                    Orders #{store.orders[store.orders.length - 1]?.orderNumber || 100}–#
                    {store.nextOrderNumber - 1}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <button
                  type="button"
                  onClick={() => setSection('customers')}
                  className="bg-white border border-zinc-200 rounded-xl p-3.5 text-left hover:border-zinc-300 cursor-pointer"
                >
                  <span className="text-[11px] text-zinc-500 block">
                    {lang === 'ta' ? 'மொத்த கஸ்டமர்கள்' : 'Registered Customers'}
                  </span>
                  <span className="text-lg font-bold font-mono tabular-nums text-zinc-900 mt-0.5 block">
                    {store.users.filter((u) => u.role === 'customer').length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setSection('distributors')}
                  className="bg-white border border-zinc-200 rounded-xl p-3.5 text-left hover:border-zinc-300 cursor-pointer"
                >
                  <span className="text-[11px] text-zinc-500 block">
                    {lang === 'ta' ? 'டிஸ்ட்ரிபியூட்டர்கள்' : 'Approved Distributors'}
                  </span>
                  <span className="text-lg font-bold font-mono tabular-nums text-zinc-900 mt-0.5 block">
                    {distributorAccounts.length}{' '}
                    {pendingVerificationUsers.length > 0 && (
                      <span className="text-xs text-indigo-700 font-sans">
                        (+{pendingVerificationUsers.length} pending)
                      </span>
                    )}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setSection('distributors')}
                  className="bg-white border border-zinc-200 rounded-xl p-3.5 text-left hover:border-zinc-300 cursor-pointer"
                >
                  <span className="text-[11px] text-zinc-500 block">
                    {lang === 'ta' ? 'சப்-டிஸ்ட்ரிபியூட்டர் & கடைகள்' : 'Sub-Distributors & Shops'}
                  </span>
                  <span className="text-lg font-bold font-mono tabular-nums text-zinc-900 mt-0.5 block">
                    {subDistributorAccounts.length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setSection('payments')}
                  className="bg-white border border-amber-200 rounded-xl p-3.5 text-left hover:border-amber-300 cursor-pointer"
                >
                  <span className="text-[11px] text-amber-800 block">
                    {lang === 'ta' ? 'டிஸ்ட்ரிபியூட்டர் கடன் நிலுவை' : 'Distributor Credit Dues'}
                  </span>
                  <span className="text-lg font-bold font-mono tabular-nums text-amber-800 mt-0.5 block">
                    ₹{tally.distPendingCredit.toLocaleString('en-IN')}
                  </span>
                </button>
              </div>

              {(pendingVerificationUsers.length > 0 ||
                lowStockProducts.length > 0 ||
                pendingPaymentOrders.length > 0) && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {pendingVerificationUsers.length > 0 && (
                    <div className="lg:col-span-2 bg-indigo-50/70 border border-indigo-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-1">
                        <p className="text-xs font-semibold text-indigo-950 flex items-center gap-1.5">
                          <ShieldCheck className="w-4 h-4 text-indigo-700" />
                          {lang === 'ta'
                            ? `புதிய டிஸ்ட்ரிபியூட்டர் சரிபார்ப்பு கோரிக்கைகள் (${pendingVerificationUsers.length})`
                            : `Pending Distributor Verification Requests (${pendingVerificationUsers.length})`}
                        </p>
                        <p className="text-xs text-indigo-800">
                          {pendingVerificationUsers.map((u) => u.businessName || u.name).join(' · ')}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSection('distributors')}
                        className="px-3.5 py-2 text-xs font-semibold bg-indigo-700 text-white rounded-lg shrink-0 cursor-pointer hover:bg-indigo-800"
                      >
                        {lang === 'ta' ? 'சரிபார் & ஏற்றுக்கொள்' : 'Approve / Reject Distributors'}
                      </button>
                    </div>
                  )}

                  {lowStockProducts.length > 0 && (
                    <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-4 flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <p className="text-xs font-semibold text-amber-900 flex items-center gap-1.5">
                          <AlertTriangle className="w-4 h-4 text-amber-700" />
                          {lang === 'ta'
                            ? `குறைந்த கையிருப்பு எச்சரிக்கை (${lowStockProducts.length} SKU)`
                            : `Low Finished Stock Alert (${lowStockProducts.length} SKUs < 300 packs)`}
                        </p>
                        <p className="text-xs text-amber-800">
                          {lowStockProducts.map((p) => `${lang === 'ta' ? p.nameTa : p.nameEn} (${p.stockPacks})`).join(' · ')}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setBatchForm((prev) => ({ ...prev, productId: lowStockProducts[0].id }));
                          setInventoryTab('production');
                          setSection('inventory');
                        }}
                        className="px-3 py-1.5 text-xs font-semibold bg-amber-700 text-white rounded-lg shrink-0 cursor-pointer hover:bg-amber-800"
                      >
                        {lang === 'ta' ? 'பேட்ச் சேர்' : 'Log Batch'}
                      </button>
                    </div>
                  )}

                  {pendingPaymentOrders.length > 0 && (
                    <div className="bg-white border border-zinc-200 rounded-xl p-4 flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <p className="text-xs font-semibold text-zinc-900">
                          {lang === 'ta'
                            ? `சரிபார்ப்புக்கு நிலுவை பேமெண்ட்கள் (${pendingPaymentOrders.length})`
                            : `Pending Payment Verifications (${pendingPaymentOrders.length} orders)`}
                        </p>
                        <p className="text-xs font-mono tabular-nums text-zinc-600">
                          Total Pending: ₹
                          {pendingPaymentOrders.reduce((s, o) => s + o.totalAmount, 0).toLocaleString('en-IN')}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSection('payments')}
                        className="px-3 py-1.5 text-xs font-semibold bg-zinc-900 text-white rounded-lg shrink-0 cursor-pointer hover:bg-zinc-800"
                      >
                        {lang === 'ta' ? 'பேமெண்ட் சரிபார்' : 'Verify Payments'}
                      </button>
                    </div>
                  )}
                </div>
              )}

              <div className="bg-white border border-indigo-200 rounded-xl p-6 space-y-4">
                <h3 className="text-base font-semibold text-zinc-900 font-display">
                  {lang === 'ta'
                    ? 'கொள்முதல் & விற்பனை டேலி சுருக்கம்'
                    : 'Purchase Tally & Segregated Sales Breakdown'}
                </h3>
                <div className="space-y-3 text-sm">
                  {[
                    {
                      label: lang === 'ta' ? 'ரா மெட்டீரியல்ஸ் மொத்த கொள்முதல்' : 'Raw Materials Purchased (Inventory + WIP)',
                      value: tally.totalRmSpend,
                      color: 'bg-rose-600',
                      max: Math.max(tally.totalRmSpend, tally.totalMfgSales, 1),
                    },
                    {
                      label: t.distributorSalesLabel,
                      value: tally.distSalesRevenue,
                      color: 'bg-amber-600',
                      max: Math.max(tally.totalRmSpend, tally.totalMfgSales, 1),
                    },
                    {
                      label: t.customerSalesLabel,
                      value: tally.custSalesRevenue,
                      color: 'bg-emerald-600',
                      max: Math.max(tally.totalRmSpend, tally.totalMfgSales, 1),
                    },
                    {
                      label: lang === 'ta' ? 'டிஸ்ட்ரிபியூட்டர் நெட்வொர்க் விற்பனை' : 'Distributor Network Outbound Sales',
                      value: tally.distSecondaryRevenue,
                      color: 'bg-indigo-600',
                      max: Math.max(tally.totalRmSpend, tally.totalMfgSales, 1),
                    },
                  ].map((row) => (
                    <div key={row.label} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="text-zinc-700 font-medium">{row.label}</span>
                        <span className="font-mono tabular-nums font-semibold text-zinc-900">
                          ₹{row.value.toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div className="h-2.5 w-full bg-zinc-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full ${row.color} rounded-full`}
                          style={{ width: `${Math.min(100, Math.round((row.value / row.max) * 100))}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 2. PRODUCTS (ADD, EDIT, DELETE) */}
          {section === 'products' && (
            <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-semibold text-zinc-900 font-display">{t.adminProducts}</h3>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    {lang === 'ta'
                      ? 'தயாரிப்புகளைச் சேர்க்கவும், திருத்தவும், நீக்கவும்.'
                      : 'Add, edit, pause, or delete products with SKU categories and MOQ.'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={productSearch}
                      onChange={(e) => setProductSearch(e.target.value)}
                      placeholder={lang === 'ta' ? 'பொருள் / SKU தேடுக...' : 'Search SKU or scent...'}
                      className="pl-8 pr-3 py-1.5 text-xs border border-zinc-300 rounded-lg bg-white w-48"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAddProduct((v) => !v)}
                    className={`flex items-center gap-1.5 px-4 py-2 text-xs font-medium ${theme.primaryBg} ${theme.primaryHover} text-white rounded-lg cursor-pointer`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {lang === 'ta' ? 'புதிய தயாரிப்பு சேர்' : 'Add New Product'}
                  </button>
                </div>
              </div>

              {showAddProduct && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await onAddProduct(prodForm);
                    setShowAddProduct(false);
                    setImageUploadError(null);
                    setProdForm({
                      nameEn: '',
                      nameTa: '',
                      categoryId: store.categories?.[0]?.id || 'cat-woody',
                      scentEn: 'Pure Botanical Fragrance',
                      scentTa: 'இயற்கை நறுமணக் கலவை',
                      sku: '',
                      packWeight: '100g Box',
                      sticksCount: 75,
                      manufacturingCost: 38,
                      wholesalePrice: 72,
                      retailPrice: 115,
                      minWholesaleQty: 25,
                      stockPacks: 500,
                      image: PRESET_PRODUCT_IMAGES[0].id,
                    });
                  }}
                  className="p-5 bg-[#F8F7F4] border border-zinc-200 rounded-xl space-y-4"
                >
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                    <div className="lg:col-span-5 space-y-3 bg-white border border-zinc-200 rounded-xl p-4">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-zinc-900 flex items-center gap-1.5">
                          <ImagePlus className={`w-4 h-4 ${theme.primaryText}`} />
                          {lang === 'ta' ? 'தயாரிப்பு படம்' : 'Product Image'}
                        </span>
                        <label
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold ${theme.primaryBg} text-white rounded-lg cursor-pointer`}
                        >
                          <Upload className="w-3 h-3" />
                          <span>{lang === 'ta' ? 'படம் அப்லோட்' : 'Upload File'}</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => handleImageFileChange(e.target.files?.[0], 'product')}
                          />
                        </label>
                      </div>
                      <div className="flex gap-3 items-start">
                        <div className="w-24 h-24 rounded-xl overflow-hidden border border-zinc-200 bg-zinc-100 shrink-0">
                          <ProductVisual image={prodForm.image} alt="Preview" className="w-full h-full" />
                        </div>
                        <div className="flex-1 space-y-2 min-w-0">
                          <input
                            type="text"
                            placeholder="https://... or preset"
                            value={prodForm.image.startsWith('data:') ? 'Uploaded image file (ready)' : prodForm.image}
                            onChange={(e) => setProdForm((p) => ({ ...p, image: e.target.value }))}
                            className="w-full px-2.5 py-1.5 text-xs border border-zinc-300 rounded-lg bg-white"
                          />
                          {imageUploadError && <p className="text-[11px] text-red-600">{imageUploadError}</p>}
                          <div className="grid grid-cols-6 gap-1.5">
                            {PRESET_PRODUCT_IMAGES.map((preset) => (
                              <button
                                key={preset.id}
                                type="button"
                                onClick={() => setProdForm((p) => ({ ...p, image: preset.id }))}
                                className={`h-9 rounded-md overflow-hidden border-2 cursor-pointer ${
                                  prodForm.image === preset.id ? 'border-zinc-900' : 'border-zinc-200 opacity-80'
                                }`}
                              >
                                <ProductVisual image={preset.id} alt={preset.label} className="w-full h-full" />
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-3 content-start">
                      <div>
                        <label className="text-[11px] text-zinc-500 block mb-1">Product Name (En) *</label>
                        <input
                          required
                          placeholder="e.g. Vettiver Herbal"
                          value={prodForm.nameEn}
                          onChange={(e) => setProdForm((p) => ({ ...p, nameEn: e.target.value }))}
                          className="w-full px-3 py-2 text-xs border border-zinc-300 rounded-lg bg-white"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-zinc-500 block mb-1">Product Name (Ta)</label>
                        <input
                          placeholder="வெட்டிவேர் ஊதுபத்தி"
                          value={prodForm.nameTa}
                          onChange={(e) => setProdForm((p) => ({ ...p, nameTa: e.target.value }))}
                          className="w-full px-3 py-2 text-xs border border-zinc-300 rounded-lg bg-white"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-zinc-500 block mb-1">Category</label>
                        <select
                          value={prodForm.categoryId}
                          onChange={(e) => setProdForm((p) => ({ ...p, categoryId: e.target.value }))}
                          className="w-full px-3 py-2 text-xs border border-zinc-300 rounded-lg bg-white"
                        >
                          {(store.categories || []).map((c) => (
                            <option key={c.id} value={c.id}>
                              {lang === 'ta' ? c.nameTa : c.nameEn}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-[11px] text-zinc-500 block mb-1">SKU Code</label>
                        <input
                          placeholder="PP-VET-100"
                          value={prodForm.sku}
                          onChange={(e) => setProdForm((p) => ({ ...p, sku: e.target.value }))}
                          className="w-full px-3 py-2 text-xs border border-zinc-300 rounded-lg bg-white font-mono"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-zinc-500 block mb-1">Pack Weight</label>
                        <input
                          value={prodForm.packWeight}
                          onChange={(e) => setProdForm((p) => ({ ...p, packWeight: e.target.value }))}
                          className="w-full px-3 py-2 text-xs border border-zinc-300 rounded-lg bg-white"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-zinc-500 block mb-1">MOQ (Wholesale)</label>
                        <input
                          type="number"
                          min={1}
                          value={prodForm.minWholesaleQty}
                          onChange={(e) => setProdForm((p) => ({ ...p, minWholesaleQty: Number(e.target.value) }))}
                          className="w-full px-3 py-2 text-xs border border-zinc-300 rounded-lg bg-white font-mono"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-zinc-500 block mb-1">{t.mfgCostLabel} (₹)</label>
                        <input
                          type="number"
                          min={1}
                          value={prodForm.manufacturingCost}
                          onChange={(e) => setProdForm((p) => ({ ...p, manufacturingCost: Number(e.target.value) }))}
                          className="w-full px-3 py-2 text-xs border border-zinc-300 rounded-lg bg-white font-mono"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-zinc-500 block mb-1">{t.wholesalePriceLabel} (₹) *</label>
                        <input
                          type="number"
                          min={1}
                          required
                          value={prodForm.wholesalePrice}
                          onChange={(e) => setProdForm((p) => ({ ...p, wholesalePrice: Number(e.target.value) }))}
                          className="w-full px-3 py-2 text-xs border border-zinc-300 rounded-lg bg-white font-mono"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-zinc-500 block mb-1">{t.retailPriceLabel} (₹) *</label>
                        <input
                          type="number"
                          min={1}
                          required
                          value={prodForm.retailPrice}
                          onChange={(e) => setProdForm((p) => ({ ...p, retailPrice: Number(e.target.value) }))}
                          className="w-full px-3 py-2 text-xs border border-zinc-300 rounded-lg bg-white font-mono"
                        />
                      </div>
                    </div>
                  </div>
                  <div className="flex justify-end gap-2 pt-2 border-t border-zinc-200">
                    <button
                      type="button"
                      onClick={() => setShowAddProduct(false)}
                      className="px-4 py-2 text-xs border border-zinc-300 rounded-lg bg-white cursor-pointer"
                    >
                      {lang === 'ta' ? 'ரத்து' : 'Cancel'}
                    </button>
                    <button
                      type="submit"
                      className={`px-5 py-2 text-xs font-semibold ${theme.primaryBg} text-white rounded-lg cursor-pointer`}
                    >
                      {lang === 'ta' ? 'தயாரிப்பை சேமி' : 'Save Product'}
                    </button>
                  </div>
                </form>
              )}

              {editingProduct && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await onUpdateProduct(editingProduct.id, {
                      nameEn: editingProduct.nameEn,
                      nameTa: editingProduct.nameTa,
                      categoryId: editingProduct.categoryId,
                      scentEn: editingProduct.scentEn,
                      packWeight: editingProduct.packWeight,
                      minWholesaleQty: editingProduct.minWholesaleQty,
                      manufacturingCost: editingProduct.manufacturingCost,
                      wholesalePrice: editingProduct.wholesalePrice,
                      retailPrice: editingProduct.retailPrice,
                      stockPacks: editingProduct.stockPacks,
                      image: editingProduct.image,
                    });
                    setEditingProduct(null);
                  }}
                  className="p-5 bg-amber-50/50 border border-amber-200 rounded-xl space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-semibold text-zinc-900">Edit Product: {editingProduct.sku}</h4>
                    <button
                      type="button"
                      onClick={() => setEditingProduct(null)}
                      className="text-zinc-500 hover:text-zinc-900 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                    <input
                      required
                      value={editingProduct.nameEn}
                      onChange={(e) => setEditingProduct({ ...editingProduct, nameEn: e.target.value })}
                      placeholder="Name (En)"
                      className="px-3 py-1.5 text-xs border border-zinc-300 rounded-lg bg-white"
                    />
                    <input
                      value={editingProduct.nameTa}
                      onChange={(e) => setEditingProduct({ ...editingProduct, nameTa: e.target.value })}
                      placeholder="Name (Ta)"
                      className="px-3 py-1.5 text-xs border border-zinc-300 rounded-lg bg-white"
                    />
                    <select
                      value={editingProduct.categoryId || ''}
                      onChange={(e) => setEditingProduct({ ...editingProduct, categoryId: e.target.value })}
                      className="px-3 py-1.5 text-xs border border-zinc-300 rounded-lg bg-white"
                    >
                      {(store.categories || []).map((c) => (
                        <option key={c.id} value={c.id}>
                          {lang === 'ta' ? c.nameTa : c.nameEn}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={1}
                      value={editingProduct.minWholesaleQty}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, minWholesaleQty: Number(e.target.value) })
                      }
                      placeholder="MOQ"
                      className="px-3 py-1.5 text-xs border border-zinc-300 rounded-lg bg-white font-mono"
                    />
                    <input
                      type="number"
                      min={1}
                      value={editingProduct.manufacturingCost}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, manufacturingCost: Number(e.target.value) })
                      }
                      placeholder="Mfg Cost"
                      className="px-3 py-1.5 text-xs border border-zinc-300 rounded-lg bg-white font-mono"
                    />
                    <input
                      type="number"
                      min={1}
                      value={editingProduct.wholesalePrice}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, wholesalePrice: Number(e.target.value) })
                      }
                      placeholder="Wholesale"
                      className="px-3 py-1.5 text-xs border border-zinc-300 rounded-lg bg-white font-mono"
                    />
                    <input
                      type="number"
                      min={1}
                      value={editingProduct.retailPrice}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, retailPrice: Number(e.target.value) })
                      }
                      placeholder="Retail"
                      className="px-3 py-1.5 text-xs border border-zinc-300 rounded-lg bg-white font-mono"
                    />
                    <input
                      type="number"
                      min={0}
                      value={editingProduct.stockPacks}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, stockPacks: Number(e.target.value) })
                      }
                      placeholder="Stock"
                      className="px-3 py-1.5 text-xs border border-zinc-300 rounded-lg bg-white font-mono"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingProduct(null)}
                      className="px-3.5 py-1.5 text-xs border border-zinc-300 rounded-lg bg-white cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className={`px-4 py-1.5 text-xs font-semibold ${theme.primaryBg} text-white rounded-lg cursor-pointer`}
                    >
                      Update Product
                    </button>
                  </div>
                </form>
              )}

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-zinc-200 text-zinc-500">
                      <th className="py-2.5 font-medium">Product & Category</th>
                      <th className="py-2.5 font-medium text-right">MOQ</th>
                      <th className="py-2.5 font-medium text-right">{t.wholesalePriceLabel}</th>
                      <th className="py-2.5 font-medium text-right">{t.retailPriceLabel}</th>
                      <th className="py-2.5 font-medium text-right">Stock</th>
                      <th className="py-2.5 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {filteredProducts.map((p) => {
                      const cat = (store.categories || []).find((c) => c.id === p.categoryId);
                      return (
                        <tr key={p.id} className={`hover:bg-zinc-50/70 ${!p.active ? 'opacity-60' : ''}`}>
                          <td className="py-3 pr-4">
                            <div className="flex items-center gap-3">
                              <div className="w-11 h-11 rounded-lg overflow-hidden border border-zinc-200 bg-zinc-100 shrink-0">
                                <ProductVisual image={p.image} alt={p.nameEn} className="w-full h-full" />
                              </div>
                              <div className="min-w-0">
                                <span className="font-semibold text-zinc-900 block truncate">
                                  {lang === 'ta' ? p.nameTa : p.nameEn}
                                </span>
                                <span className="text-[11px] font-mono text-zinc-500">
                                  {p.sku} · {cat ? (lang === 'ta' ? cat.nameTa : cat.nameEn) : p.packWeight} ·{' '}
                                  <span className={p.active ? 'text-emerald-700' : 'text-zinc-400'}>
                                    {p.active ? 'Active' : 'Paused'}
                                  </span>
                                </span>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 text-right font-mono tabular-nums text-zinc-600">{p.minWholesaleQty}</td>
                          <td className={`py-3 text-right font-mono tabular-nums font-semibold ${theme.primaryText}`}>
                            ₹{p.wholesalePrice}
                          </td>
                          <td className="py-3 text-right font-mono tabular-nums font-semibold text-zinc-900">
                            ₹{p.retailPrice}
                          </td>
                          <td className="py-3 text-right font-mono tabular-nums font-semibold">
                            {p.stockPacks.toLocaleString('en-IN')}
                          </td>
                          <td className="py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setEditingProduct(p)}
                                className="p-1.5 text-zinc-600 hover:text-zinc-900 border border-zinc-300 rounded hover:bg-zinc-100 cursor-pointer"
                                title="Edit product"
                              >
                                <Pencil className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onUpdateProduct(p.id, { active: !p.active })}
                                className="px-2 py-1 text-[11px] font-medium border border-zinc-300 rounded hover:bg-zinc-100 cursor-pointer"
                              >
                                {p.active ? (lang === 'ta' ? 'நிறுத்து' : 'Pause') : lang === 'ta' ? 'இயக்கு' : 'Activate'}
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteProduct(p.id)}
                                className="p-1.5 text-rose-600 hover:bg-rose-50 border border-rose-200 rounded cursor-pointer"
                                title="Delete product"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 3. CATEGORIES MANAGEMENT (GRID VIEW + CRUD) */}
          {section === 'categories' && (
            <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-semibold text-zinc-900 font-display">{t.adminCategories}</h3>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    {lang === 'ta'
                      ? 'கஸ்டமர் மற்றும் டிஸ்ட்ரிபியூட்டர் தளங்களில் கிரிட் வியூவாகத் தெரியும் வகைகளை நிர்வகிக்கவும்.'
                      : 'Manage product categories displayed in the Customer & Distributor visual Grid View.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddCategory((v) => !v)}
                  className={`flex items-center gap-1.5 px-4 py-2 text-xs font-medium ${theme.primaryBg} text-white rounded-lg cursor-pointer`}
                >
                  <Plus className="w-3.5 h-3.5" />
                  {lang === 'ta' ? 'புதிய வகை சேர்' : 'Add Category'}
                </button>
              </div>

              {showAddCategory && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await onAddCategory(catForm);
                    setShowAddCategory(false);
                    setCatForm({
                      nameEn: '',
                      nameTa: '',
                      slug: '',
                      descriptionEn: '',
                      descriptionTa: '',
                      image: PRESET_PRODUCT_IMAGES[0].id,
                    });
                  }}
                  className="p-4 bg-[#F8F7F4] border border-zinc-200 rounded-xl grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs"
                >
                  <input
                    required
                    placeholder="Category Name (En) *"
                    value={catForm.nameEn}
                    onChange={(e) => setCatForm((c) => ({ ...c, nameEn: e.target.value }))}
                    className="px-3 py-2 border border-zinc-300 rounded-lg bg-white"
                  />
                  <input
                    placeholder="வகை பெயர் (தமிழ்)"
                    value={catForm.nameTa}
                    onChange={(e) => setCatForm((c) => ({ ...c, nameTa: e.target.value }))}
                    className="px-3 py-2 border border-zinc-300 rounded-lg bg-white"
                  />
                  <input
                    placeholder="Slug (e.g. dhoop-cones)"
                    value={catForm.slug}
                    onChange={(e) => setCatForm((c) => ({ ...c, slug: e.target.value }))}
                    className="px-3 py-2 border border-zinc-300 rounded-lg bg-white font-mono"
                  />
                  <input
                    placeholder="Description (En)"
                    value={catForm.descriptionEn}
                    onChange={(e) => setCatForm((c) => ({ ...c, descriptionEn: e.target.value }))}
                    className="px-3 py-2 border border-zinc-300 rounded-lg bg-white sm:col-span-2"
                  />
                  <label className="flex items-center justify-center gap-1.5 px-3 py-2 border border-zinc-300 rounded-lg bg-white cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload Thumbnail</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleImageFileChange(e.target.files?.[0], 'category')}
                    />
                  </label>
                  <div className="sm:col-span-3 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {PRESET_PRODUCT_IMAGES.slice(0, 4).map((pr) => (
                        <button
                          key={pr.id}
                          type="button"
                          onClick={() => setCatForm((c) => ({ ...c, image: pr.id }))}
                          className={`w-9 h-9 rounded-lg overflow-hidden border-2 cursor-pointer ${
                            catForm.image === pr.id ? 'border-zinc-900' : 'border-zinc-200'
                          }`}
                        >
                          <ProductVisual image={pr.id} alt={pr.label} className="w-full h-full" />
                        </button>
                      ))}
                    </div>
                    <button
                      type="submit"
                      className={`px-4 py-2 text-xs font-semibold text-white rounded-lg cursor-pointer ${theme.primaryBg}`}
                    >
                      Save Category
                    </button>
                  </div>
                </form>
              )}

              {editingCategory && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await onUpdateCategory(editingCategory.id, editingCategory);
                    setEditingCategory(null);
                  }}
                  className="p-4 bg-amber-50/60 border border-amber-200 rounded-xl grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs"
                >
                  <input
                    required
                    value={editingCategory.nameEn}
                    onChange={(e) => setEditingCategory({ ...editingCategory, nameEn: e.target.value })}
                    className="px-3 py-2 border border-zinc-300 rounded-lg bg-white"
                  />
                  <input
                    value={editingCategory.nameTa}
                    onChange={(e) => setEditingCategory({ ...editingCategory, nameTa: e.target.value })}
                    className="px-3 py-2 border border-zinc-300 rounded-lg bg-white"
                  />
                  <input
                    value={editingCategory.descriptionEn}
                    onChange={(e) => setEditingCategory({ ...editingCategory, descriptionEn: e.target.value })}
                    className="px-3 py-2 border border-zinc-300 rounded-lg bg-white"
                  />
                  <div className="sm:col-span-3 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingCategory(null)}
                      className="px-3 py-1.5 border border-zinc-300 rounded-lg bg-white cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className={`px-4 py-1.5 font-semibold text-white rounded-lg cursor-pointer ${theme.primaryBg}`}
                    >
                      Save Changes
                    </button>
                  </div>
                </form>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {(store.categories || []).map((cat) => {
                  const skuCount = store.products.filter((p) => p.categoryId === cat.id).length;
                  return (
                    <div
                      key={cat.id}
                      className={`border border-zinc-200 rounded-xl overflow-hidden flex flex-col justify-between ${
                        !cat.active ? 'opacity-60' : ''
                      }`}
                    >
                      <div className="aspect-[16/10] bg-[#EFECE6] relative">
                        <ProductVisual image={cat.image} alt={cat.nameEn} className="w-full h-full" />
                        <span className="absolute top-2 right-2 bg-zinc-900/80 text-white text-[10px] font-mono px-2 py-0.5 rounded">
                          {skuCount} SKUs
                        </span>
                      </div>
                      <div className="p-4 space-y-2 flex-1 flex flex-col justify-between">
                        <div>
                          <h4 className="text-sm font-semibold text-zinc-900">
                            {lang === 'ta' ? cat.nameTa : cat.nameEn}
                          </h4>
                          <p className="text-xs text-zinc-500 mt-0.5">
                            {lang === 'ta' ? cat.descriptionTa : cat.descriptionEn}
                          </p>
                        </div>
                        <div className="flex items-center justify-between pt-2 border-t border-zinc-100">
                          <button
                            type="button"
                            onClick={() => onUpdateCategory(cat.id, { active: !cat.active })}
                            className="text-[11px] font-medium text-zinc-700 underline cursor-pointer"
                          >
                            {cat.active ? 'Pause' : 'Activate'}
                          </button>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditingCategory(cat)}
                              className="p-1.5 border border-zinc-300 rounded hover:bg-zinc-50 cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteCategory(cat.id)}
                              className="p-1.5 text-rose-600 border border-rose-200 rounded hover:bg-rose-50 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 4. PRICING MANAGEMENT (RETAIL & WHOLESALE) */}
          {section === 'pricing' && (
            <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-5">
              <div>
                <h3 className="text-lg font-semibold text-zinc-900 font-display">{t.adminPricing}</h3>
                <p className="text-xs text-zinc-500 mt-0.5">
                  {lang === 'ta'
                    ? 'தயாரிப்பு செலவு, ஹோல்சேல் விலை, ரீடெய்ல் MRP மற்றும் MOQ ஆகியவற்றை உடனுக்குடன் மாற்றி சேமிக்கவும்.'
                    : 'Manage Retail MRP, Wholesale Rate, Manufacturing Cost, MOQ, and live Distributor Margin % per SKU.'}
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-zinc-200 text-zinc-500">
                      <th className="py-2.5 font-medium">Product</th>
                      <th className="py-2.5 font-medium text-right">{t.mfgCostLabel} ₹</th>
                      <th className="py-2.5 font-medium text-right">{t.wholesalePriceLabel} ₹</th>
                      <th className="py-2.5 font-medium text-right">{t.retailPriceLabel} ₹</th>
                      <th className="py-2.5 font-medium text-right">MOQ</th>
                      <th className="py-2.5 font-medium text-right">Margin %</th>
                      <th className="py-2.5 font-medium text-right">Save</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {store.products.map((p) => {
                      const d = pricingDrafts[p.id] || {
                        manufacturingCost: p.manufacturingCost,
                        wholesalePrice: p.wholesalePrice,
                        retailPrice: p.retailPrice,
                        minWholesaleQty: p.minWholesaleQty,
                      };
                      const marginPct =
                        d.retailPrice > 0 ? Math.round(((d.retailPrice - d.wholesalePrice) / d.retailPrice) * 100) : 0;
                      const dirty = !!pricingDrafts[p.id];
                      return (
                        <tr key={p.id}>
                          <td className="py-3 pr-3 font-medium text-zinc-900">
                            {lang === 'ta' ? p.nameTa : p.nameEn}
                            <span className="block text-[10px] font-mono text-zinc-400">{p.sku}</span>
                          </td>
                          <td className="py-3 text-right">
                            <input
                              type="number"
                              min={1}
                              value={d.manufacturingCost}
                              onChange={(e) =>
                                setPricingDrafts((prev) => ({
                                  ...prev,
                                  [p.id]: { ...d, manufacturingCost: Number(e.target.value) },
                                }))
                              }
                              className="w-20 px-2 py-1 text-right font-mono border border-zinc-300 rounded"
                            />
                          </td>
                          <td className="py-3 text-right">
                            <input
                              type="number"
                              min={1}
                              value={d.wholesalePrice}
                              onChange={(e) =>
                                setPricingDrafts((prev) => ({
                                  ...prev,
                                  [p.id]: { ...d, wholesalePrice: Number(e.target.value) },
                                }))
                              }
                              className="w-20 px-2 py-1 text-right font-mono border border-zinc-300 rounded"
                            />
                          </td>
                          <td className="py-3 text-right">
                            <input
                              type="number"
                              min={1}
                              value={d.retailPrice}
                              onChange={(e) =>
                                setPricingDrafts((prev) => ({
                                  ...prev,
                                  [p.id]: { ...d, retailPrice: Number(e.target.value) },
                                }))
                              }
                              className="w-20 px-2 py-1 text-right font-mono border border-zinc-300 rounded"
                            />
                          </td>
                          <td className="py-3 text-right">
                            <input
                              type="number"
                              min={1}
                              value={d.minWholesaleQty}
                              onChange={(e) =>
                                setPricingDrafts((prev) => ({
                                  ...prev,
                                  [p.id]: { ...d, minWholesaleQty: Number(e.target.value) },
                                }))
                              }
                              className="w-16 px-2 py-1 text-right font-mono border border-zinc-300 rounded"
                            />
                          </td>
                          <td className="py-3 text-right font-mono font-semibold text-emerald-700">{marginPct}%</td>
                          <td className="py-3 text-right">
                            <button
                              type="button"
                              disabled={!dirty}
                              onClick={async () => {
                                await onUpdateProduct(p.id, d);
                                setPricingDrafts((prev) => {
                                  const copy = { ...prev };
                                  delete copy[p.id];
                                  return copy;
                                });
                                setPricingSavedId(p.id);
                                setTimeout(() => setPricingSavedId(null), 2000);
                              }}
                              className={`px-3 py-1 text-[11px] font-semibold rounded cursor-pointer ${
                                dirty
                                  ? `${theme.primaryBg} text-white`
                                  : pricingSavedId === p.id
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-zinc-100 text-zinc-400'
                              }`}
                            >
                              {pricingSavedId === p.id ? 'Saved' : 'Save'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 5. CUSTOMERS MANAGEMENT */}
          {section === 'customers' && (
            <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-semibold text-zinc-900 font-display">{t.adminCustomers}</h3>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    {lang === 'ta'
                      ? 'கஸ்டமர் விவரங்கள், ஆர்டர்கள் மற்றும் மொத்த செலவு கணக்குகள்.'
                      : 'Manage retail customers, edit contact addresses, and review order spend.'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={customerSearch}
                      onChange={(e) => setCustomerSearch(e.target.value)}
                      placeholder="Search customer..."
                      className="pl-8 pr-3 py-1.5 text-xs border border-zinc-300 rounded-lg w-44"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAddCustomer((v) => !v)}
                    className={`flex items-center gap-1.5 px-4 py-2 text-xs font-medium ${theme.primaryBg} text-white rounded-lg cursor-pointer`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {lang === 'ta' ? 'புதிய கஸ்டமர் சேர்' : 'Add Customer'}
                  </button>
                </div>
              </div>

              {showAddCustomer && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await onRegisterUser({ ...customerForm, role: 'customer', source: 'super_admin' });
                    setShowAddCustomer(false);
                    setCustomerForm({ name: '', phone: '', email: '', city: '', address: '', password: '' });
                  }}
                  className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 bg-[#F8F7F4] border border-zinc-200 rounded-xl text-xs"
                >
                  <input
                    required
                    placeholder="Customer Name *"
                    value={customerForm.name}
                    onChange={(e) => setCustomerForm((c) => ({ ...c, name: e.target.value }))}
                    className="px-3 py-2 border border-zinc-300 rounded-lg bg-white"
                  />
                  <input
                    required
                    placeholder="Phone *"
                    value={customerForm.phone}
                    onChange={(e) => setCustomerForm((c) => ({ ...c, phone: e.target.value }))}
                    className="px-3 py-2 border border-zinc-300 rounded-lg bg-white"
                  />
                  <input
                    placeholder="Email"
                    value={customerForm.email}
                    onChange={(e) => setCustomerForm((c) => ({ ...c, email: e.target.value }))}
                    className="px-3 py-2 border border-zinc-300 rounded-lg bg-white"
                  />
                  <input
                    placeholder="City"
                    value={customerForm.city}
                    onChange={(e) => setCustomerForm((c) => ({ ...c, city: e.target.value }))}
                    className="px-3 py-2 border border-zinc-300 rounded-lg bg-white"
                  />
                  <input
                    placeholder="Delivery Address"
                    value={customerForm.address}
                    onChange={(e) => setCustomerForm((c) => ({ ...c, address: e.target.value }))}
                    className="px-3 py-2 border border-zinc-300 rounded-lg bg-white sm:col-span-2"
                  />
                  <div className="sm:col-span-3 flex justify-end">
                    <button
                      type="submit"
                      className={`px-4 py-2 text-xs font-semibold text-white rounded-lg cursor-pointer ${theme.primaryBg}`}
                    >
                      Save Customer
                    </button>
                  </div>
                </form>
              )}

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-zinc-200 text-zinc-500">
                      <th className="py-2 font-medium">Customer</th>
                      <th className="py-2 font-medium">City & Address</th>
                      <th className="py-2 font-medium text-right">Orders</th>
                      <th className="py-2 font-medium text-right">Total Spend ₹</th>
                      <th className="py-2 font-medium text-right">Edit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {customerAccounts.map((u) => {
                      const userOrders = store.orders.filter(
                        (o) => o.buyerId === u.id || o.buyerName.toLowerCase() === u.name.toLowerCase()
                      );
                      const spend = userOrders.reduce((s, o) => s + o.totalAmount, 0);
                      return (
                        <tr key={u.id}>
                          <td className="py-2.5 pr-3">
                            <span className="font-semibold text-zinc-900 block">{u.name}</span>
                            <span className="text-[11px] text-zinc-500">{u.phone} · {u.email}</span>
                          </td>
                          <td className="py-2.5 pr-3 text-zinc-600">
                            {u.city} · {u.address}
                          </td>
                          <td className="py-2.5 text-right font-mono tabular-nums">{userOrders.length}</td>
                          <td className="py-2.5 text-right font-mono tabular-nums font-semibold text-zinc-900">
                            ₹{spend.toLocaleString('en-IN')}
                          </td>
                          <td className="py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => setEditingUser(u)}
                              className="p-1.5 border border-zinc-300 rounded hover:bg-zinc-50 cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 6. DISTRIBUTORS (APPROVE / REJECT / BUSINESS DOCS / PARTNER DISCOUNT) */}
          {section === 'distributors' && (
            <div className="space-y-6">
              {/* Pending Approval Queue */}
              <div className="bg-white border border-indigo-200 rounded-xl p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-semibold text-zinc-900 font-display flex items-center gap-2">
                      <ShieldCheck className="w-5 h-5 text-indigo-700" />
                      {lang === 'ta'
                        ? 'புதிய டிஸ்ட்ரிபியூட்டர் விண்ணப்பங்கள் (ஒப்புதல் / நிராகரிப்பு)'
                        : 'Pending Distributor Applications (Approve / Reject)'}
                    </h3>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      {lang === 'ta'
                        ? 'வணிக ஆவணங்கள், GSTIN சரிபார்த்து சிறப்பு தள்ளுபடி % உடன் ஒப்புதல் அளிக்கவும்.'
                        : 'Inspect uploaded business details, GST/Trade License, assign partner discount %, and approve or decline.'}
                    </p>
                  </div>
                  <span className="text-xs font-mono font-semibold text-indigo-800">
                    {pendingVerificationUsers.length} Pending
                  </span>
                </div>

                {pendingVerificationUsers.length === 0 ? (
                  <p className="text-xs text-zinc-500 py-2">
                    {lang === 'ta' ? 'நிலுவையில் விண்ணப்பங்கள் இல்லை.' : 'All distributor applications reviewed.'}
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {pendingVerificationUsers.map((u) => {
                      const discPct = approvalDiscountDraft[u.id] ?? u.distributorDiscountPct ?? 8;
                      return (
                        <div key={u.id} className="p-4 bg-[#F8F7F4] border border-zinc-200 rounded-xl space-y-3">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-[11px] font-semibold uppercase tracking-wide text-indigo-700">
                                {u.businessType || 'Distributor Application'}
                              </p>
                              <p className="text-sm font-bold text-zinc-900 truncate mt-0.5">
                                {u.businessName || u.name}
                              </p>
                              <p className="text-xs text-zinc-600">{u.name}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setInspectingUser(u);
                                setRejectionNote('');
                              }}
                              className="px-2.5 py-1 text-[11px] font-medium border border-zinc-300 bg-white rounded-lg hover:bg-zinc-50 cursor-pointer shrink-0"
                            >
                              {lang === 'ta' ? 'ஆவணங்கள் பார்' : 'Inspect Docs'}
                            </button>
                          </div>

                          <div className="text-xs text-zinc-600 space-y-1">
                            <p>{u.phone} · {u.email}</p>
                            <p>{u.address}, {u.city}</p>
                            <p className="font-mono text-[11px] text-zinc-800">
                              {u.gstNumber ? `GSTIN: ${u.gstNumber}` : 'GSTIN: —'}
                              {u.tradeLicenseNo ? ` · Lic: ${u.tradeLicenseNo}` : ''}
                            </p>
                            {u.businessDocName && (
                              <p className="text-[11px] text-indigo-700 font-medium flex items-center gap-1">
                                <FileText className="w-3 h-3" />
                                Doc: {u.businessDocName}
                              </p>
                            )}
                          </div>

                          <div className="flex items-center gap-2 pt-2 border-t border-zinc-200">
                            <div className="flex items-center gap-1 text-xs">
                              <span className="text-zinc-500">Disc %:</span>
                              <input
                                type="number"
                                min={0}
                                max={25}
                                value={discPct}
                                onChange={(e) =>
                                  setApprovalDiscountDraft((p) => ({ ...p, [u.id]: Number(e.target.value) }))
                                }
                                className="w-12 px-1.5 py-1 border border-zinc-300 rounded bg-white font-mono text-center"
                              />
                            </div>
                            <button
                              type="button"
                              onClick={() => onVerifyUser(u.id, 'approve', undefined, discPct)}
                              className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg cursor-pointer"
                            >
                              <UserCheck className="w-3.5 h-3.5" />
                              {t.verifyAndAccept}
                            </button>
                            <button
                              type="button"
                              onClick={() => onVerifyUser(u.id, 'reject', 'Business verification failed')}
                              className="py-2 px-3 text-xs font-medium border border-rose-300 text-rose-700 bg-white hover:bg-rose-50 rounded-lg cursor-pointer"
                            >
                              {lang === 'ta' ? 'நிராகரி' : 'Reject'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Approved Distributors + Add Distributor */}
              <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-lg font-semibold text-zinc-900 font-display">
                    {lang === 'ta' ? 'அங்கீகரிக்கப்பட்ட டிஸ்ட்ரிபியூட்டர்கள்' : 'Approved Distributors'} ({distributorAccounts.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowAddDistributor((v) => !v)}
                    className={`flex items-center gap-1.5 px-4 py-2 text-xs font-medium ${theme.primaryBg} text-white rounded-lg cursor-pointer`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {lang === 'ta' ? 'புதிய டிஸ்ட்ரிபியூட்டர் சேர்' : 'Add Approved Distributor'}
                  </button>
                </div>

                {showAddDistributor && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      await onRegisterUser({ ...distForm, role: 'distributor', source: 'super_admin' });
                      setShowAddDistributor(false);
                      setDistForm({
                        name: '',
                        businessName: '',
                        businessType: 'Wholesale & Agency',
                        gstNumber: '',
                        tradeLicenseNo: '',
                        panNumber: '',
                        distributorDiscountPct: 8,
                        phone: '',
                        email: '',
                        city: '',
                        address: '',
                        password: '',
                      });
                    }}
                    className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 bg-[#F8F7F4] border border-zinc-200 rounded-xl text-xs"
                  >
                    <input
                      required
                      placeholder="Business / Agency Name *"
                      value={distForm.businessName}
                      onChange={(e) => setDistForm((d) => ({ ...d, businessName: e.target.value }))}
                      className="px-3 py-2 border border-zinc-300 rounded-lg bg-white"
                    />
                    <input
                      required
                      placeholder="Owner / Contact Name *"
                      value={distForm.name}
                      onChange={(e) => setDistForm((d) => ({ ...d, name: e.target.value }))}
                      className="px-3 py-2 border border-zinc-300 rounded-lg bg-white"
                    />
                    <input
                      required
                      placeholder="Phone *"
                      value={distForm.phone}
                      onChange={(e) => setDistForm((d) => ({ ...d, phone: e.target.value }))}
                      className="px-3 py-2 border border-zinc-300 rounded-lg bg-white"
                    />
                    <input
                      placeholder="GSTIN"
                      value={distForm.gstNumber}
                      onChange={(e) => setDistForm((d) => ({ ...d, gstNumber: e.target.value }))}
                      className="px-3 py-2 border border-zinc-300 rounded-lg bg-white font-mono"
                    />
                    <input
                      placeholder="City"
                      value={distForm.city}
                      onChange={(e) => setDistForm((d) => ({ ...d, city: e.target.value }))}
                      className="px-3 py-2 border border-zinc-300 rounded-lg bg-white"
                    />
                    <input
                      type="number"
                      min={0}
                      max={25}
                      placeholder="Discount %"
                      value={distForm.distributorDiscountPct}
                      onChange={(e) =>
                        setDistForm((d) => ({ ...d, distributorDiscountPct: Number(e.target.value) }))
                      }
                      className="px-3 py-2 border border-zinc-300 rounded-lg bg-white font-mono"
                    />
                    <input
                      placeholder="Address"
                      value={distForm.address}
                      onChange={(e) => setDistForm((d) => ({ ...d, address: e.target.value }))}
                      className="px-3 py-2 border border-zinc-300 rounded-lg bg-white sm:col-span-2"
                    />
                    <input
                      type="password"
                      placeholder="Password (optional)"
                      value={distForm.password}
                      onChange={(e) => setDistForm((d) => ({ ...d, password: e.target.value }))}
                      className="px-3 py-2 border border-zinc-300 rounded-lg bg-white"
                    />
                    <div className="sm:col-span-3 flex justify-end">
                      <button
                        type="submit"
                        className={`px-4 py-2 text-xs font-semibold text-white rounded-lg cursor-pointer ${theme.primaryBg}`}
                      >
                        Save & Approve Distributor
                      </button>
                    </div>
                  </form>
                )}

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-zinc-200 text-zinc-500">
                        <th className="py-2 font-medium">Business & GSTIN</th>
                        <th className="py-2 font-medium">City & Phone</th>
                        <th className="py-2 font-medium text-right">Partner Disc %</th>
                        <th className="py-2 font-medium text-right">Sub-Dists / Shops</th>
                        <th className="py-2 font-medium text-right">Orders</th>
                        <th className="py-2 font-medium text-right">Total B2B Purchase ₹</th>
                        <th className="py-2 font-medium text-right">Edit</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {distributorAccounts.map((u) => {
                        const userOrders = store.orders.filter(
                          (o) =>
                            o.channel === 'manufacturer_to_distributor' &&
                            (o.buyerId === u.id ||
                              o.buyerName.toLowerCase() === (u.businessName || u.name).toLowerCase())
                        );
                        const spend = userOrders.reduce((s, o) => s + o.totalAmount, 0);
                        const linkedSubs = subDistributorAccounts.filter(
                          (sub) =>
                            sub.parentDistributorId === u.id ||
                            (sub.parentDistributorName || '').toLowerCase() ===
                              (u.businessName || u.name).toLowerCase()
                        );
                        return (
                          <tr key={u.id}>
                            <td className="py-2.5 pr-3">
                              <span className="font-semibold text-zinc-900 block">
                                {u.businessName || u.name}
                              </span>
                              <span className="text-[11px] text-emerald-700 font-medium">
                                {u.name} · {u.gstNumber || 'Verified'}
                              </span>
                            </td>
                            <td className="py-2.5 pr-3 text-zinc-600">{u.city} · {u.phone}</td>
                            <td className="py-2.5 text-right font-mono font-semibold text-amber-800">
                              {u.distributorDiscountPct || 5}%
                            </td>
                            <td className="py-2.5 text-right">
                              <button
                                type="button"
                                onClick={() =>
                                  setSelectedParentDistFilter((prev) => (prev === u.id ? 'all' : u.id))
                                }
                                className={`px-2 py-0.5 rounded font-mono text-[11px] font-semibold border cursor-pointer ${
                                  selectedParentDistFilter === u.id
                                    ? `${theme.primaryBg} text-white border-transparent`
                                    : 'bg-zinc-50 border-zinc-200 text-zinc-800 hover:bg-zinc-100'
                                }`}
                              >
                                {linkedSubs.length} shops
                              </button>
                            </td>
                            <td className="py-2.5 text-right font-mono tabular-nums">{userOrders.length}</td>
                            <td className="py-2.5 text-right font-mono tabular-nums font-semibold text-zinc-900">
                              ₹{spend.toLocaleString('en-IN')}
                            </td>
                            <td className="py-2.5 text-right">
                              <button
                                type="button"
                                onClick={() => setEditingUser(u)}
                                className="p-1.5 border border-zinc-300 rounded hover:bg-zinc-50 cursor-pointer"
                              >
                                <Pencil className="w-3 h-3" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {rejectedVerificationUsers.length > 0 && (
                  <div className="pt-4 border-t border-zinc-200 space-y-2">
                    <h4 className="text-xs font-semibold text-zinc-600">
                      Declined Requests ({rejectedVerificationUsers.length})
                    </h4>
                    {rejectedVerificationUsers.map((u) => (
                      <div
                        key={u.id}
                        className="flex flex-wrap items-center justify-between gap-2 p-3 bg-rose-50/60 border border-rose-200 rounded-lg text-xs"
                      >
                        <span>
                          <strong>{u.businessName || u.name}</strong> · {u.phone} ·{' '}
                          <span className="text-rose-700">{u.rejectionReason}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => onVerifyUser(u.id, 'approve', undefined, 5)}
                          className="px-2.5 py-1 text-[11px] font-semibold bg-emerald-700 text-white rounded cursor-pointer"
                        >
                          {t.verifyAndAccept}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Sub-Distributors & Retail Shops Network */}
              <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-semibold text-zinc-900 font-display">
                      {lang === 'ta'
                        ? 'சப்-டிஸ்ட்ரிபியூட்டர்கள் & ரீடெய்ல் கடைகள்'
                        : 'Sub-Distributors & Retail Shops Network'}{' '}
                      ({subDistributorAccounts.length})
                    </h3>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      {lang === 'ta'
                        ? 'டிஸ்ட்ரிபியூட்டர்கள் கீழ் இணைந்த சூப்பர்மார்க்கெட்கள் மற்றும் சில்லறை விற்பனைக் கடைகள்.'
                        : 'Supermarkets and retail shops onboarded & approved by parent wholesale distributors.'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <select
                      value={selectedParentDistFilter}
                      onChange={(e) => setSelectedParentDistFilter(e.target.value)}
                      className="px-3 py-1.5 border border-zinc-300 rounded-lg bg-white"
                    >
                      <option value="all">
                        {lang === 'ta' ? 'அனைத்து டிஸ்ட்ரிபியூட்டர்கள்' : 'All Parent Distributors'}
                      </option>
                      {distributorAccounts.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.businessName || d.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {subDistributorAccounts.length === 0 ? (
                  <p className="text-xs text-zinc-500">
                    {lang === 'ta' ? 'சப்-டிஸ்ட்ரிபியூட்டர்கள் எதுவும் இல்லை.' : 'No sub-distributors registered yet.'}
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-zinc-200 text-zinc-500">
                          <th className="py-2 font-medium">Shop / Business</th>
                          <th className="py-2 font-medium">Parent Distributor</th>
                          <th className="py-2 font-medium">City & Phone</th>
                          <th className="py-2 font-medium">Status</th>
                          <th className="py-2 font-medium text-right">Wholesale Bought ₹</th>
                          <th className="py-2 font-medium text-right">Edit</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100">
                        {subDistributorAccounts
                          .filter((sub) => {
                            if (selectedParentDistFilter === 'all') return true;
                            const parent = distributorAccounts.find((d) => d.id === selectedParentDistFilter);
                            return (
                              sub.parentDistributorId === selectedParentDistFilter ||
                              (parent &&
                                (sub.parentDistributorName || '').toLowerCase() ===
                                  (parent.businessName || parent.name).toLowerCase())
                            );
                          })
                          .map((sub) => {
                            const subOrders = store.orders.filter(
                              (o) =>
                                o.channel === 'distributor_to_subdistributor' &&
                                (o.buyerId === sub.id ||
                                  o.buyerName.toLowerCase() === (sub.businessName || sub.name).toLowerCase())
                            );
                            const subSpend = subOrders.reduce((s, o) => s + o.totalAmount, 0);
                            return (
                              <tr key={sub.id}>
                                <td className="py-2.5 pr-3">
                                  <span className="font-semibold text-zinc-900 block">
                                    {sub.businessName || sub.name}
                                  </span>
                                  <span className="text-[11px] text-zinc-500">
                                    {sub.name} · {sub.businessType || 'Retail Shop'}
                                  </span>
                                </td>
                                <td className="py-2.5 pr-3 font-medium text-zinc-700">
                                  {sub.parentDistributorName || 'Parent Distributor'}
                                </td>
                                <td className="py-2.5 pr-3 text-zinc-600">
                                  {sub.city} · {sub.phone}
                                </td>
                                <td className="py-2.5 pr-3">
                                  <span
                                    className={`px-2 py-0.5 rounded text-[11px] font-medium ${
                                      sub.verificationStatus === 'approved'
                                        ? 'bg-emerald-50 text-emerald-700'
                                        : sub.verificationStatus === 'pending'
                                          ? 'bg-amber-50 text-amber-800'
                                          : 'bg-rose-50 text-rose-700'
                                    }`}
                                  >
                                    {sub.verificationStatus === 'approved'
                                      ? 'Approved'
                                      : sub.verificationStatus === 'pending'
                                        ? 'Pending Parent'
                                        : 'Declined'}
                                  </span>
                                </td>
                                <td className="py-2.5 text-right font-mono tabular-nums font-semibold text-zinc-900">
                                  ₹{subSpend.toLocaleString('en-IN')}
                                </td>
                                <td className="py-2.5 text-right">
                                  <button
                                    type="button"
                                    onClick={() => setEditingUser(sub)}
                                    className="p-1.5 border border-zinc-300 rounded hover:bg-zinc-50 cursor-pointer"
                                  >
                                    <Pencil className="w-3 h-3" />
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 7. ORDERS MANAGEMENT */}
          {section === 'orders' && (
            <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-semibold text-zinc-900 font-display">{t.adminOrders}</h3>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    {lang === 'ta'
                      ? 'அனைத்து கஸ்டமர் & டிஸ்ட்ரிபியூட்டர் ஆர்டர்கள், நிலை மாற்றம் மற்றும் ரசீது.'
                      : 'Search and manage all orders, delivery stages, and payment collection.'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={orderSearch}
                      onChange={(e) => setOrderSearch(e.target.value)}
                      placeholder="Search #100 or buyer..."
                      className="pl-8 pr-3 py-1.5 text-xs border border-zinc-300 rounded-lg bg-white w-44"
                    />
                  </div>
                  <div className="flex items-center gap-1 p-1 bg-zinc-100 rounded-lg">
                    {[
                      { id: 'all' as const, label: 'All' },
                      { id: 'customer' as const, label: 'Customer Direct' },
                      { id: 'distributor' as const, label: 'Distributor Wholesale' },
                      { id: 'dist_sales' as const, label: 'B2B & Shop Network' },
                    ].map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setOrderFilter(f.id)}
                        className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                          orderFilter === f.id ? 'bg-white text-zinc-900 shadow-xs' : 'text-zinc-600'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={() => setOrderFilter('customer')}
                  className={`p-3.5 rounded-xl border text-left cursor-pointer ${
                    orderFilter === 'customer' ? 'bg-emerald-50 border-emerald-300' : 'bg-[#F8F7F4] border-zinc-200'
                  }`}
                >
                  <span className="text-[11px] text-emerald-800 font-medium block">
                    {lang === 'ta' ? 'நேரடி கஸ்டமர் ஆர்டர்கள் (Retail)' : 'Direct Customer Orders (Retail)'}
                  </span>
                  <span className="text-base font-bold font-mono tabular-nums text-zinc-900 mt-0.5 block">
                    {tally.mfgToCustOrders.length} orders · ₹{tally.custSalesRevenue.toLocaleString('en-IN')}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setOrderFilter('distributor')}
                  className={`p-3.5 rounded-xl border text-left cursor-pointer ${
                    orderFilter === 'distributor' ? 'bg-amber-50 border-amber-300' : 'bg-[#F8F7F4] border-zinc-200'
                  }`}
                >
                  <span className="text-[11px] text-amber-800 font-medium block">
                    {lang === 'ta' ? 'டிஸ்ட்ரிபியூட்டர் ஹோல்சேல் ஆர்டர்கள்' : 'Distributor Wholesale Orders'}
                  </span>
                  <span className="text-base font-bold font-mono tabular-nums text-zinc-900 mt-0.5 block">
                    {tally.mfgToDistOrders.length} orders · ₹{tally.distSalesRevenue.toLocaleString('en-IN')}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setOrderFilter('dist_sales')}
                  className={`p-3.5 rounded-xl border text-left cursor-pointer ${
                    orderFilter === 'dist_sales' ? 'bg-indigo-50 border-indigo-300' : 'bg-[#F8F7F4] border-zinc-200'
                  }`}
                >
                  <span className="text-[11px] text-indigo-800 font-medium block">
                    {lang === 'ta' ? 'சப்-டிஸ்ட்ரிபியூட்டர் & கடை நெட்வொர்க்' : 'Sub-Distributors & Shops Network'}
                  </span>
                  <span className="text-base font-bold font-mono tabular-nums text-zinc-900 mt-0.5 block">
                    {tally.distSecondaryOrders.length} orders · ₹{tally.distSecondaryRevenue.toLocaleString('en-IN')}
                  </span>
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-zinc-200 text-zinc-500">
                      <th className="py-2 font-medium">Order # & Tracking</th>
                      <th className="py-2 font-medium">Channel & Buyer</th>
                      <th className="py-2 font-medium text-right">Amount & Payment</th>
                      <th className="py-2 font-medium text-right">Stage & Invoice</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {filteredOrders.map((ord) => {
                      const stageIdx = ORDER_STAGES.findIndex((s) => s.stage === ord.status);
                      const nextStage =
                        stageIdx >= 0 && stageIdx < ORDER_STAGES.length - 1
                          ? ORDER_STAGES[stageIdx + 1]
                          : null;
                      const channelLabel =
                        ord.channel === 'manufacturer_to_distributor'
                          ? 'Mfg → Distributor'
                          : ord.channel === 'distributor_to_subdistributor'
                            ? 'Dist → Sub-Dist'
                            : ord.channel === 'subdistributor_to_customer'
                              ? 'Sub-Dist → Customer'
                              : ord.channel === 'distributor_to_customer'
                                ? 'Dist → Customer'
                                : 'Mfg → Customer';
                      return (
                        <tr key={ord.id} className="hover:bg-zinc-50/70">
                          <td className="py-3 pr-3 font-mono tabular-nums">
                            <span className="font-bold text-zinc-900 block">#{ord.orderNumber}</span>
                            <span className="text-[11px] text-zinc-400">
                              {ord.trackingCode || `PP-TRK-${ord.orderNumber}`}
                            </span>
                          </td>
                          <td className="py-3 pr-3">
                            <span className="font-semibold text-zinc-900 block">{ord.buyerName}</span>
                            <span className="text-[11px] text-zinc-500">
                              {channelLabel} · {ord.pricingTier === 'wholesale' ? 'Wholesale' : 'Retail'} · {ord.sellerName}
                            </span>
                          </td>
                          <td className="py-3 pr-3 text-right font-mono tabular-nums">
                            <span className="font-semibold text-zinc-900 block">
                              ₹{ord.totalAmount.toLocaleString('en-IN')}
                            </span>
                            <span
                              className={`text-[11px] font-sans ${
                                ord.paymentStatus === 'Paid' ? 'text-emerald-700' : 'text-amber-700 font-medium'
                              }`}
                            >
                              {ord.paymentMethod} · {ord.paymentStatus}
                            </span>
                          </td>
                          <td className="py-3 text-right">
                            <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                              {ord.paymentStatus === 'Pending' && (
                                <button
                                  type="button"
                                  onClick={() => onMarkOrderPaid(ord.orderNumber, `ADM-${ord.orderNumber}`)}
                                  className="px-2 py-1 text-[11px] font-medium bg-emerald-700 text-white rounded cursor-pointer"
                                >
                                  Mark Paid
                                </button>
                              )}
                              {nextStage && (
                                <button
                                  type="button"
                                  onClick={() => onUpdateOrderStage(ord.orderNumber, nextStage.stage)}
                                  className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium ${theme.primaryBg} text-white rounded cursor-pointer`}
                                >
                                  <span>Advance</span>
                                  <ArrowRight className="w-3 h-3" />
                                </button>
                              )}
                              <select
                                value={ord.status}
                                onChange={(e) => onUpdateOrderStage(ord.orderNumber, e.target.value as OrderStage)}
                                className="px-2 py-1 text-xs border border-zinc-300 rounded-lg bg-white"
                              >
                                {ORDER_STAGES.map((st) => (
                                  <option key={st.stage} value={st.stage}>
                                    {lang === 'ta' ? st.labelTa : st.labelEn}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                onClick={() => setSelectedOrderDetail(ord)}
                                className="p-1.5 border border-zinc-300 rounded-lg bg-white cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 8. INVENTORY (FINISHED GOODS STOCK + RAW MATERIALS TALLY + PRODUCTION BATCHES) */}
          {section === 'inventory' && (
            <div className="space-y-6">
              <div className="bg-white border border-zinc-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1 p-1 bg-zinc-100 rounded-lg">
                  {(
                    [
                      { id: 'stock', label: lang === 'ta' ? 'தயார் நிலை கையிருப்பு' : 'Finished Goods Stock' },
                      { id: 'raw_materials', label: t.adminRawMaterials },
                      { id: 'production', label: t.adminProduction },
                    ] as const
                  ).map((sub) => (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => setInventoryTab(sub.id)}
                      className={`px-3.5 py-2 text-xs font-medium rounded-md cursor-pointer ${
                        inventoryTab === sub.id ? 'bg-white text-zinc-900 shadow-xs' : 'text-zinc-600'
                      }`}
                    >
                      {sub.label}
                    </button>
                  ))}
                </div>
                <span className="text-xs font-mono text-zinc-500">
                  Total Stock: {store.products.reduce((s, p) => s + p.stockPacks, 0).toLocaleString('en-IN')} packs
                </span>
              </div>

              {inventoryTab === 'stock' && (
                <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-4">
                  <h3 className="text-lg font-semibold text-zinc-900 font-display">
                    {lang === 'ta' ? 'பொருட்கள் வாரியான கையிருப்பு நிர்வாகம்' : 'Finished Goods Inventory Management'}
                  </h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-zinc-200 text-zinc-500">
                          <th className="py-2 font-medium">SKU & Product</th>
                          <th className="py-2 font-medium text-right">Stock Packs</th>
                          <th className="py-2 font-medium text-right">Status</th>
                          <th className="py-2 font-medium text-right">Quick Restock</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100">
                        {store.products.map((p) => {
                          const low = p.stockPacks < 300;
                          return (
                            <tr key={p.id}>
                              <td className="py-3 font-medium text-zinc-900">
                                {lang === 'ta' ? p.nameTa : p.nameEn}{' '}
                                <span className="text-zinc-400 font-mono">({p.sku})</span>
                              </td>
                              <td className="py-3 text-right font-mono font-bold tabular-nums">
                                {p.stockPacks.toLocaleString('en-IN')}
                              </td>
                              <td className="py-3 text-right">
                                <span
                                  className={`px-2 py-0.5 text-[10px] font-semibold rounded ${
                                    low ? 'bg-amber-100 text-amber-800' : 'bg-emerald-50 text-emerald-700'
                                  }`}
                                >
                                  {low ? 'Low Stock' : 'Healthy'}
                                </span>
                              </td>
                              <td className="py-3 text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => onUpdateProduct(p.id, { stockPacks: p.stockPacks + 100 })}
                                    className="px-2.5 py-1 text-[11px] font-mono border border-zinc-300 rounded hover:bg-zinc-50 cursor-pointer"
                                  >
                                    +100
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onUpdateProduct(p.id, { stockPacks: p.stockPacks + 500 })}
                                    className={`px-2.5 py-1 text-[11px] font-mono text-white rounded cursor-pointer ${theme.primaryBg}`}
                                  >
                                    +500
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {inventoryTab === 'raw_materials' && (
                <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-lg font-semibold text-zinc-900 font-display">{t.adminRawMaterials}</h3>
                      <p className="text-xs text-zinc-500 mt-0.5">
                        Total ₹{tally.totalRmSpend.toLocaleString('en-IN')} · Paid ₹
                        {tally.totalRmPaid.toLocaleString('en-IN')} · Due ₹
                        {tally.totalRmPending.toLocaleString('en-IN')}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={rmSearch}
                        onChange={(e) => setRmSearch(e.target.value)}
                        placeholder="Search bill or supplier..."
                        className="px-3 py-1.5 text-xs border border-zinc-300 rounded-lg w-40"
                      />
                      <select
                        value={rmCategoryFilter}
                        onChange={(e) => setRmCategoryFilter(e.target.value)}
                        className="px-2.5 py-1.5 text-xs border border-zinc-300 rounded-lg bg-white"
                      >
                        <option value="all">All Categories</option>
                        <option value="Bamboo Sticks">Bamboo Sticks</option>
                        <option value="Charcoal & Wood Dust">Charcoal & Wood Dust</option>
                        <option value="Jigat Binder">Jigat Binder</option>
                        <option value="Fragrance Oils">Fragrance Oils</option>
                        <option value="Packaging">Packaging</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => setShowAddRM((v) => !v)}
                        className={`flex items-center gap-1.5 px-4 py-2 text-xs font-medium ${theme.primaryBg} text-white rounded-lg cursor-pointer`}
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Log Purchase
                      </button>
                    </div>
                  </div>

                  {showAddRM && (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        await onAddRawMaterial(rmForm);
                        setShowAddRM(false);
                      }}
                      className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 bg-[#F8F7F4] border border-zinc-200 rounded-xl text-xs"
                    >
                      <input
                        required
                        placeholder="Material Name (En) *"
                        value={rmForm.materialNameEn}
                        onChange={(e) => setRmForm((p) => ({ ...p, materialNameEn: e.target.value }))}
                        className="px-3 py-2 border border-zinc-300 rounded-lg bg-white"
                      />
                      <input
                        placeholder="பொருள் பெயர் (தமிழ்)"
                        value={rmForm.materialNameTa}
                        onChange={(e) => setRmForm((p) => ({ ...p, materialNameTa: e.target.value }))}
                        className="px-3 py-2 border border-zinc-300 rounded-lg bg-white"
                      />
                      <select
                        value={rmForm.category}
                        onChange={(e) =>
                          setRmForm((p) => ({ ...p, category: e.target.value as RawMaterialCategory }))
                        }
                        className="px-3 py-2 border border-zinc-300 rounded-lg bg-white"
                      >
                        <option value="Bamboo Sticks">Bamboo Sticks</option>
                        <option value="Charcoal & Wood Dust">Charcoal & Wood Dust</option>
                        <option value="Jigat Binder">Jigat Binder</option>
                        <option value="Fragrance Oils">Fragrance Oils</option>
                        <option value="Packaging">Packaging</option>
                      </select>
                      <input
                        required
                        placeholder="Supplier Name *"
                        value={rmForm.supplierName}
                        onChange={(e) => setRmForm((p) => ({ ...p, supplierName: e.target.value }))}
                        className="px-3 py-2 border border-zinc-300 rounded-lg bg-white"
                      />
                      <input
                        type="number"
                        min={1}
                        value={rmForm.quantity}
                        onChange={(e) => {
                          const qty = Number(e.target.value);
                          setRmForm((p) => ({ ...p, quantity: qty, paidAmount: qty * p.unitCost }));
                        }}
                        className="px-3 py-2 border border-zinc-300 rounded-lg bg-white font-mono"
                      />
                      <input
                        type="number"
                        min={1}
                        value={rmForm.unitCost}
                        onChange={(e) => {
                          const rate = Number(e.target.value);
                          setRmForm((p) => ({ ...p, unitCost: rate, paidAmount: p.quantity * rate }));
                        }}
                        className="px-3 py-2 border border-zinc-300 rounded-lg bg-white font-mono"
                      />
                      <div className="sm:col-span-3 flex justify-end gap-3 items-center">
                        <span className="font-mono">
                          Total: ₹{(rmForm.quantity * rmForm.unitCost).toLocaleString('en-IN')}
                        </span>
                        <button
                          type="submit"
                          className="px-4 py-2 text-xs font-semibold bg-zinc-900 text-white rounded-lg cursor-pointer"
                        >
                          Save Purchase
                        </button>
                      </div>
                    </form>
                  )}

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-zinc-200 text-zinc-500">
                          <th className="py-2 font-medium">Invoice / Date</th>
                          <th className="py-2 font-medium">Material & Supplier</th>
                          <th className="py-2 font-medium text-right">Total ₹</th>
                          <th className="py-2 font-medium text-right">Paid / Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100">
                        {filteredRawMaterials.map((rm) => {
                          const dueAmount = Math.max(0, rm.totalAmount - rm.paidAmount);
                          return (
                            <tr key={rm.id}>
                              <td className="py-2.5 font-mono">
                                <span className="font-semibold block">{rm.invoiceNo}</span>
                                <span className="text-[11px] text-zinc-400">{rm.purchaseDate}</span>
                              </td>
                              <td className="py-2.5">
                                <span className="font-medium block">
                                  {lang === 'ta' ? rm.materialNameTa : rm.materialNameEn}
                                </span>
                                <span className="text-[11px] text-zinc-500">
                                  {rm.category} · {rm.supplierName}
                                </span>
                              </td>
                              <td className="py-2.5 text-right font-mono font-semibold">
                                ₹{rm.totalAmount.toLocaleString('en-IN')}
                              </td>
                              <td className="py-2.5 text-right font-mono">
                                <div className="flex flex-wrap items-center justify-end gap-1.5">
                                  <span className={rm.paymentStatus === 'Paid' ? 'text-emerald-700' : 'text-amber-700'}>
                                    ₹{rm.paidAmount.toLocaleString('en-IN')} · {rm.paymentStatus}
                                  </span>
                                  {rm.paymentStatus !== 'Paid' && (
                                    <>
                                      <input
                                        type="number"
                                        min={1}
                                        max={dueAmount}
                                        placeholder={String(Math.min(5000, dueAmount))}
                                        value={partialPayAmounts[rm.id] ?? ''}
                                        onChange={(e) =>
                                          setPartialPayAmounts((prev) => ({ ...prev, [rm.id]: e.target.value }))
                                        }
                                        className="w-20 px-1.5 py-0.5 text-[11px] border border-zinc-300 rounded bg-white"
                                      />
                                      <button
                                        type="button"
                                        onClick={async () => {
                                          const amt = Number(partialPayAmounts[rm.id]) || Math.min(5000, dueAmount);
                                          await onPayRawMaterial(rm.id, amt);
                                          setPartialPayAmounts((prev) => ({ ...prev, [rm.id]: '' }));
                                        }}
                                        className="px-2 py-1 text-[11px] border border-zinc-300 rounded cursor-pointer"
                                      >
                                        Pay
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => onSettleRawMaterial(rm.id)}
                                        className="px-2 py-1 text-[11px] bg-zinc-900 text-white rounded cursor-pointer"
                                      >
                                        Settle
                                      </button>
                                    </>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {inventoryTab === 'production' && (
                <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-4">
                  <h3 className="text-lg font-semibold text-zinc-900 font-display">{t.adminProduction}</h3>
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      await onAddProductionBatch(batchForm);
                    }}
                    className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 bg-[#F8F7F4] border border-zinc-200 rounded-xl text-xs"
                  >
                    <select
                      value={batchForm.productId}
                      onChange={(e) => setBatchForm((p) => ({ ...p, productId: e.target.value }))}
                      className="px-3 py-2 border border-zinc-300 rounded-lg bg-white"
                    >
                      {store.products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {lang === 'ta' ? p.nameTa : p.nameEn}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={10}
                      placeholder="Packs Produced"
                      value={batchForm.packsProduced}
                      onChange={(e) => setBatchForm((p) => ({ ...p, packsProduced: Number(e.target.value) }))}
                      className="px-3 py-2 border border-zinc-300 rounded-lg bg-white font-mono"
                    />
                    <input
                      type="number"
                      min={1}
                      placeholder="Raw Material Used (kg)"
                      value={batchForm.rawMaterialUsedKg}
                      onChange={(e) => setBatchForm((p) => ({ ...p, rawMaterialUsedKg: Number(e.target.value) }))}
                      className="px-3 py-2 border border-zinc-300 rounded-lg bg-white font-mono"
                    />
                    <input
                      type="number"
                      min={0}
                      placeholder="RM Cost Used ₹"
                      value={batchForm.rawMaterialCostUsed}
                      onChange={(e) => setBatchForm((p) => ({ ...p, rawMaterialCostUsed: Number(e.target.value) }))}
                      className="px-3 py-2 border border-zinc-300 rounded-lg bg-white font-mono"
                    />
                    <input
                      type="number"
                      min={0}
                      placeholder="Labor & Overhead ₹"
                      value={batchForm.laborOverheadCost}
                      onChange={(e) => setBatchForm((p) => ({ ...p, laborOverheadCost: Number(e.target.value) }))}
                      className="px-3 py-2 border border-zinc-300 rounded-lg bg-white font-mono"
                    />
                    <button
                      type="submit"
                      className={`px-4 py-2 text-xs font-semibold ${theme.primaryBg} text-white rounded-lg cursor-pointer`}
                    >
                      + Record Batch
                    </button>
                  </form>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-zinc-200 text-zinc-500">
                          <th className="py-2 font-medium">Batch Code / Date</th>
                          <th className="py-2 font-medium">Product</th>
                          <th className="py-2 font-medium text-right">Packs</th>
                          <th className="py-2 font-medium text-right">RM Used</th>
                          <th className="py-2 font-medium text-right">Total Cost ₹</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100">
                        {store.productionBatches.map((b) => (
                          <tr key={b.id}>
                            <td className="py-2.5 font-mono">
                              <span className="font-semibold block">{b.batchCode}</span>
                              <span className="text-[11px] text-zinc-400">{b.date}</span>
                            </td>
                            <td className="py-2.5">
                              {lang === 'ta' ? b.productNameTa : b.productNameEn}
                              <span className="block text-[11px] text-zinc-500">Supervisor: {b.supervisor}</span>
                            </td>
                            <td className="py-2.5 text-right font-mono font-semibold">{b.packsProduced}</td>
                            <td className="py-2.5 text-right font-mono">{b.rawMaterialUsedKg} kg</td>
                            <td className="py-2.5 text-right font-mono font-semibold">
                              ₹{b.totalBatchCost.toLocaleString('en-IN')}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 9. PAYMENTS VERIFICATION */}
          {section === 'payments' && (
            <div className="space-y-5">
              <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-semibold text-zinc-900 font-display">{t.adminPayments}</h3>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      {lang === 'ta'
                        ? 'UPI / Bank Transfer / Credit 15 Days ஆர்டர் பேமெண்ட்கள் மற்றும் சப்ளையர் பில்களை சரிபார்க்கவும்.'
                        : 'Verify incoming order payments with UTR/Reference IDs and settle supplier bills.'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1 p-1 bg-zinc-100 rounded-lg">
                      <button
                        type="button"
                        onClick={() => setPaymentTab('orders')}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                          paymentTab === 'orders' ? 'bg-white text-zinc-900 shadow-xs' : 'text-zinc-600'
                        }`}
                      >
                        Order Payments ({store.orders.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setPaymentTab('suppliers')}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                          paymentTab === 'suppliers' ? 'bg-white text-zinc-900 shadow-xs' : 'text-zinc-600'
                        }`}
                      >
                        Supplier Bills ({store.rawMaterialPurchases.length})
                      </button>
                    </div>
                  </div>
                </div>

                {paymentTab === 'orders' ? (
                  <>
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                      <div className="p-3.5 bg-[#F8F7F4] border border-zinc-200 rounded-xl">
                        <span className="text-[11px] text-zinc-500 block">
                          {lang === 'ta' ? 'டிஸ்ட்ரிபியூட்டர் வசூல்' : 'Distributor Paid'}
                        </span>
                        <span className="text-base font-bold font-mono tabular-nums text-zinc-900 mt-0.5 block">
                          ₹{tally.distPaidRevenue.toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div className="p-3.5 bg-amber-50/70 border border-amber-200 rounded-xl">
                        <span className="text-[11px] text-amber-800 block">
                          {lang === 'ta' ? 'டிஸ்ட்ரிபியூட்டர் கடன் நிலுவை' : 'Distributor Credit Due'}
                        </span>
                        <span className="text-base font-bold font-mono tabular-nums text-amber-800 mt-0.5 block">
                          ₹{tally.distPendingCredit.toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div className="p-3.5 bg-emerald-50/70 border border-emerald-200 rounded-xl">
                        <span className="text-[11px] text-emerald-800 block">
                          {lang === 'ta' ? 'கஸ்டமர் Cash / UPI வசூல்' : 'Customer Cash / UPI Paid'}
                        </span>
                        <span className="text-base font-bold font-mono tabular-nums text-emerald-800 mt-0.5 block">
                          ₹{tally.custPaidRevenue.toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div className="p-3.5 bg-[#F8F7F4] border border-zinc-200 rounded-xl">
                        <span className="text-[11px] text-zinc-500 block">
                          {lang === 'ta' ? 'கஸ்டமர் COD / நெட்வொர்க் நிலுவை' : 'Customer COD Pending'}
                        </span>
                        <span className="text-base font-bold font-mono tabular-nums text-zinc-900 mt-0.5 block">
                          ₹{tally.custPendingCash.toLocaleString('en-IN')}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap gap-1.5">
                        {(
                          [
                            { id: 'all', label: lang === 'ta' ? 'அனைத்து பிரிவுகள்' : 'All Channels' },
                            { id: 'distributor', label: lang === 'ta' ? 'டிஸ்ட்ரிபியூட்டர் (Credit/B2B)' : 'Distributor Wholesale' },
                            { id: 'customer', label: lang === 'ta' ? 'நேரடி கஸ்டமர் (Cash/UPI)' : 'Direct Customer' },
                            { id: 'network', label: lang === 'ta' ? 'சப்-டிஸ்ட் & கடைகள்' : 'Sub-Dist & Shop' },
                          ] as const
                        ).map((ch) => (
                          <button
                            key={ch.id}
                            type="button"
                            onClick={() => setPaymentChannelFilter(ch.id)}
                            className={`px-3 py-1 text-xs font-medium rounded-lg border cursor-pointer ${
                              paymentChannelFilter === ch.id
                                ? `${theme.primaryBg} text-white border-transparent`
                                : 'bg-white border-zinc-200 text-zinc-700'
                            }`}
                          >
                            {ch.label}
                          </button>
                        ))}
                      </div>
                      <div className="flex gap-1.5">
                        {(['all', 'Pending', 'Paid'] as const).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => setPaymentStatusFilter(st)}
                            className={`px-3 py-1 text-xs font-medium rounded-lg border cursor-pointer ${
                              paymentStatusFilter === st
                                ? 'bg-zinc-900 text-white border-transparent'
                                : 'bg-white border-zinc-200 text-zinc-700'
                            }`}
                          >
                            {st === 'all' ? 'All Status' : st}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-zinc-200 text-zinc-500">
                            <th className="py-2 font-medium">Order #</th>
                            <th className="py-2 font-medium">Channel, Buyer & Mode</th>
                            <th className="py-2 font-medium">UTR / Ref</th>
                            <th className="py-2 font-medium text-right">Amount ₹</th>
                            <th className="py-2 font-medium text-right">Verify</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-100">
                          {store.orders
                            .filter((o) =>
                              paymentChannelFilter === 'distributor'
                                ? o.channel === 'manufacturer_to_distributor'
                                : paymentChannelFilter === 'customer'
                                  ? o.channel === 'manufacturer_to_customer'
                                  : paymentChannelFilter === 'network'
                                    ? o.channel === 'distributor_to_subdistributor' ||
                                      o.channel === 'subdistributor_to_customer' ||
                                      o.channel === 'distributor_to_customer'
                                    : true
                            )
                            .filter((o) =>
                              paymentStatusFilter === 'all' ? true : o.paymentStatus === paymentStatusFilter
                            )
                            .map((ord) => (
                              <tr key={ord.id}>
                                <td className="py-2.5 font-mono font-bold">#{ord.orderNumber}</td>
                                <td className="py-2.5">
                                  <span className="font-medium text-zinc-900 block">{ord.buyerName}</span>
                                  <span className="text-[11px] text-zinc-500">
                                    {ord.channel === 'manufacturer_to_distributor'
                                      ? 'Distributor Wholesale'
                                      : ord.channel === 'manufacturer_to_customer'
                                        ? 'Direct Customer'
                                        : 'Sub-Dist / Shop'}{' '}
                                    · {ord.paymentMethod}
                                  </span>
                                </td>
                                <td className="py-2.5 font-mono text-[11px]">
                                  {ord.paymentStatus === 'Paid' ? (
                                    <span className="text-emerald-700">{ord.paymentRef || 'VERIFIED'}</span>
                                  ) : (
                                    <input
                                      type="text"
                                      placeholder="Enter UTR / Ref"
                                      value={paymentRefInputs[ord.orderNumber] || ''}
                                      onChange={(e) =>
                                        setPaymentRefInputs((p) => ({
                                          ...p,
                                          [ord.orderNumber]: e.target.value,
                                        }))
                                      }
                                      className="px-2 py-1 border border-zinc-300 rounded w-28"
                                    />
                                  )}
                                </td>
                                <td className="py-2.5 text-right font-mono font-bold tabular-nums">
                                  ₹{ord.totalAmount.toLocaleString('en-IN')}
                                </td>
                                <td className="py-2.5 text-right">
                                  {ord.paymentStatus === 'Pending' ? (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onMarkOrderPaid(
                                          ord.orderNumber,
                                          paymentRefInputs[ord.orderNumber]?.trim() || `VER-${ord.orderNumber}`
                                        )
                                      }
                                      className="px-3 py-1 text-[11px] font-semibold bg-emerald-700 text-white rounded cursor-pointer"
                                    >
                                      Verify & Mark Paid
                                    </button>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                                      <CheckCircle2 className="w-3.5 h-3.5" /> Verified
                                    </span>
                                  )}
                                </td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                ) : (
                  <div className="space-y-2">
                    {store.rawMaterialPurchases.map((rm) => (
                      <div
                        key={rm.id}
                        className="p-3 border border-zinc-200 rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <span className="font-mono font-bold">{rm.invoiceNo}</span> ·{' '}
                          <span className="font-semibold">{rm.supplierName}</span>
                          <span className="block text-[11px] text-zinc-500">
                            {lang === 'ta' ? rm.materialNameTa : rm.materialNameEn}
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-mono font-semibold">
                            Paid ₹{rm.paidAmount.toLocaleString('en-IN')} / ₹{rm.totalAmount.toLocaleString('en-IN')}
                          </span>
                          {rm.paymentStatus !== 'Paid' ? (
                            <button
                              type="button"
                              onClick={() => onSettleRawMaterial(rm.id)}
                              className="px-3 py-1 text-[11px] font-semibold bg-zinc-900 text-white rounded cursor-pointer"
                            >
                              Settle Bill
                            </button>
                          ) : (
                            <span className="text-emerald-700 font-semibold">Paid</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 10. OFFERS & COUPONS */}
          {section === 'offers' && (
            <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-semibold text-zinc-900 font-display">{t.adminOffers}</h3>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    {lang === 'ta'
                      ? 'கஸ்டமர் மற்றும் டிஸ்ட்ரிபியூட்டர் கூப்பன் குறியீடுகள் மற்றும் தள்ளுபடி விதிகள்.'
                      : 'Create and manage promotional coupons for Customers and B2B Distributors.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddOffer((v) => !v)}
                  className={`flex items-center gap-1.5 px-4 py-2 text-xs font-medium ${theme.primaryBg} text-white rounded-lg cursor-pointer`}
                >
                  <Plus className="w-3.5 h-3.5" />
                  {lang === 'ta' ? 'புதிய கூப்பன் சேர்' : 'Create Coupon / Offer'}
                </button>
              </div>

              {showAddOffer && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await onAddOffer(offerForm);
                    setShowAddOffer(false);
                    setOfferForm({
                      code: '',
                      titleEn: '',
                      titleTa: '',
                      audience: 'all',
                      discountType: 'percent',
                      discountValue: 10,
                      minOrderAmount: 0,
                      expiresAt: '2026-12-31',
                    });
                  }}
                  className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 bg-[#F8F7F4] border border-zinc-200 rounded-xl text-xs"
                >
                  <input
                    required
                    placeholder="Coupon Code (e.g. POOJA15) *"
                    value={offerForm.code}
                    onChange={(e) => setOfferForm((o) => ({ ...o, code: e.target.value.toUpperCase() }))}
                    className="px-3 py-2 border border-zinc-300 rounded-lg bg-white font-mono uppercase"
                  />
                  <input
                    required
                    placeholder="Offer Title (En) *"
                    value={offerForm.titleEn}
                    onChange={(e) => setOfferForm((o) => ({ ...o, titleEn: e.target.value }))}
                    className="px-3 py-2 border border-zinc-300 rounded-lg bg-white"
                  />
                  <input
                    placeholder="சலுகை தலைப்பு (தமிழ்)"
                    value={offerForm.titleTa}
                    onChange={(e) => setOfferForm((o) => ({ ...o, titleTa: e.target.value }))}
                    className="px-3 py-2 border border-zinc-300 rounded-lg bg-white"
                  />
                  <select
                    value={offerForm.audience}
                    onChange={(e) =>
                      setOfferForm((o) => ({ ...o, audience: e.target.value as 'customer' | 'distributor' | 'all' }))
                    }
                    className="px-3 py-2 border border-zinc-300 rounded-lg bg-white"
                  >
                    <option value="all">All (Customer & Distributor)</option>
                    <option value="customer">Customer Retail Only</option>
                    <option value="distributor">Distributor B2B Only</option>
                  </select>
                  <div className="flex gap-2">
                    <select
                      value={offerForm.discountType}
                      onChange={(e) =>
                        setOfferForm((o) => ({ ...o, discountType: e.target.value as 'percent' | 'flat' }))
                      }
                      className="px-2 py-2 border border-zinc-300 rounded-lg bg-white"
                    >
                      <option value="percent">% Percent</option>
                      <option value="flat">₹ Flat</option>
                    </select>
                    <input
                      type="number"
                      min={1}
                      value={offerForm.discountValue}
                      onChange={(e) => setOfferForm((o) => ({ ...o, discountValue: Number(e.target.value) }))}
                      className="w-full px-3 py-2 border border-zinc-300 rounded-lg bg-white font-mono"
                    />
                  </div>
                  <input
                    type="number"
                    min={0}
                    placeholder="Min Order ₹"
                    value={offerForm.minOrderAmount}
                    onChange={(e) => setOfferForm((o) => ({ ...o, minOrderAmount: Number(e.target.value) }))}
                    className="px-3 py-2 border border-zinc-300 rounded-lg bg-white font-mono"
                  />
                  <div className="sm:col-span-3 flex justify-end">
                    <button
                      type="submit"
                      className={`px-4 py-2 text-xs font-semibold text-white rounded-lg cursor-pointer ${theme.primaryBg}`}
                    >
                      Save Offer
                    </button>
                  </div>
                </form>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(store.offers || []).map((off) => (
                  <div
                    key={off.id}
                    className={`p-4 border rounded-xl flex items-start justify-between gap-3 ${
                      off.active ? 'bg-white border-zinc-200' : 'bg-zinc-50 border-zinc-200 opacity-60'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Tag className={`w-4 h-4 ${theme.primaryText}`} />
                        <span className="font-mono font-bold text-sm text-zinc-900">{off.code}</span>
                        <span className="text-[11px] font-semibold text-amber-800 bg-amber-50 px-2 py-0.5 rounded capitalize">
                          {off.audience}
                        </span>
                      </div>
                      <p className="text-xs font-medium text-zinc-800">
                        {lang === 'ta' ? off.titleTa : off.titleEn}
                      </p>
                      <p className="text-[11px] font-mono text-zinc-500">
                        Discount: {off.discountType === 'percent' ? `${off.discountValue}%` : `₹${off.discountValue}`} ·
                        Min Order ₹{off.minOrderAmount.toLocaleString('en-IN')}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onUpdateOffer(off.id, { active: !off.active })}
                        className="px-2.5 py-1 text-[11px] font-medium border border-zinc-300 rounded cursor-pointer"
                      >
                        {off.active ? 'Disable' : 'Enable'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteOffer(off.id)}
                        className="p-1.5 text-rose-600 border border-rose-200 rounded hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 11. DELIVERY & SHIPPING TRACKING */}
          {section === 'delivery' && (
            <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-5">
              <div>
                <h3 className="text-lg font-semibold text-zinc-900 font-display">{t.adminDelivery}</h3>
                <p className="text-xs text-zinc-500 mt-0.5">
                  {lang === 'ta'
                    ? 'ஆர்டர் #100 முதல் ஹோம் டெலிவரி வரை கொரியர், ETA மற்றும் ஷிப்பிங் நிலைகளை நிர்வகிக்கவும்.'
                    : 'Manage shipment stages, assign courier partners, and update estimated delivery dates.'}
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
                <button
                  type="button"
                  onClick={() => setDeliveryStageFilter('all')}
                  className={`p-3 rounded-xl border text-left cursor-pointer ${
                    deliveryStageFilter === 'all' ? `${theme.primaryBg} text-white border-transparent` : 'bg-[#F8F7F4] border-zinc-200'
                  }`}
                >
                  <span className="text-[11px] block opacity-80">All</span>
                  <span className="text-lg font-bold font-mono">{store.orders.length}</span>
                </button>
                {ORDER_STAGES.map((st) => {
                  const count = store.orders.filter((o) => o.status === st.stage).length;
                  const active = deliveryStageFilter === st.stage;
                  return (
                    <button
                      key={st.stage}
                      type="button"
                      onClick={() => setDeliveryStageFilter(st.stage)}
                      className={`p-3 rounded-xl border text-left cursor-pointer ${
                        active ? `${theme.primaryBg} text-white border-transparent` : 'bg-[#F8F7F4] border-zinc-200'
                      }`}
                    >
                      <span className="text-[10px] block truncate opacity-85">
                        {lang === 'ta' ? st.labelTa : st.labelEn}
                      </span>
                      <span className="text-lg font-bold font-mono">{count}</span>
                    </button>
                  );
                })}
              </div>

              <div className="space-y-3">
                {store.orders
                  .filter((o) => (deliveryStageFilter === 'all' ? true : o.status === deliveryStageFilter))
                  .map((ord) => {
                    const draft = deliveryDrafts[ord.orderNumber] || {
                      courierPartner: ord.courierPartner || 'Pooja Express Logistics',
                      estimatedDelivery: ord.estimatedDelivery || '',
                    };
                    const stageIdx = ORDER_STAGES.findIndex((s) => s.stage === ord.status);
                    const nextStage =
                      stageIdx >= 0 && stageIdx < ORDER_STAGES.length - 1
                        ? ORDER_STAGES[stageIdx + 1]
                        : null;
                    return (
                      <div
                        key={ord.id}
                        className="p-4 border border-zinc-200 rounded-xl flex flex-wrap items-center justify-between gap-3 text-xs"
                      >
                        <div className="space-y-0.5 min-w-[200px]">
                          <p className="font-mono font-bold text-zinc-900">
                            Order #{ord.orderNumber} · {ord.trackingCode || `PP-TRK-${ord.orderNumber}`}
                          </p>
                          <p className="text-zinc-700 font-medium">{ord.buyerName}</p>
                          <p className="text-[11px] text-zinc-500">{ord.deliveryAddress}</p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            value={draft.courierPartner}
                            onChange={(e) =>
                              setDeliveryDrafts((p) => ({
                                ...p,
                                [ord.orderNumber]: { ...draft, courierPartner: e.target.value },
                              }))
                            }
                            placeholder="Courier Partner"
                            className="px-2.5 py-1.5 border border-zinc-300 rounded-lg w-36"
                          />
                          <input
                            type="text"
                            value={draft.estimatedDelivery}
                            onChange={(e) =>
                              setDeliveryDrafts((p) => ({
                                ...p,
                                [ord.orderNumber]: { ...draft, estimatedDelivery: e.target.value },
                              }))
                            }
                            placeholder="ETA (YYYY-MM-DD)"
                            className="px-2.5 py-1.5 border border-zinc-300 rounded-lg font-mono w-28"
                          />
                          <select
                            value={ord.status}
                            onChange={(e) =>
                              onUpdateOrderStage(
                                ord.orderNumber,
                                e.target.value as OrderStage,
                                draft.courierPartner,
                                draft.estimatedDelivery
                              )
                            }
                            className="px-2.5 py-1.5 border border-zinc-300 rounded-lg bg-white"
                          >
                            {ORDER_STAGES.map((st) => (
                              <option key={st.stage} value={st.stage}>
                                {lang === 'ta' ? st.labelTa : st.labelEn}
                              </option>
                            ))}
                          </select>
                          {nextStage && (
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateOrderStage(
                                  ord.orderNumber,
                                  nextStage.stage,
                                  draft.courierPartner,
                                  draft.estimatedDelivery
                                )
                              }
                              className={`px-3 py-1.5 font-semibold text-white rounded-lg cursor-pointer ${theme.primaryBg}`}
                            >
                              Advance →
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}

          {/* 12. REPORTS (SALES & REVENUE + RAW MATERIAL PURCHASE) */}
          {section === 'reports' && (
            <div className="space-y-6">
              <div className="bg-white border border-zinc-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4 no-print">
                <div className="flex items-center gap-1 p-1 bg-zinc-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setReportTab('sales')}
                    className={`px-3.5 py-2 text-xs font-medium rounded-md cursor-pointer ${
                      reportTab === 'sales' ? 'bg-white text-zinc-900 shadow-xs' : 'text-zinc-600'
                    }`}
                  >
                    {lang === 'ta' ? 'சேல்ஸ் & வருமான ரிப்போர்ட்' : 'Sales & Revenue Report'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setReportTab('purchase')}
                    className={`px-3.5 py-2 text-xs font-medium rounded-md cursor-pointer ${
                      reportTab === 'purchase' ? 'bg-white text-zinc-900 shadow-xs' : 'text-zinc-600'
                    }`}
                  >
                    {lang === 'ta' ? 'பர்சேஸ் ரிப்போர்ட் (Purchase)' : 'Purchase Report (Raw Materials)'}
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={reportTab === 'sales' ? handleExportSalesCsv : handleExportPurchaseCsv}
                    className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-zinc-900 text-white rounded-lg cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    {t.exportCsv}
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-zinc-300 text-zinc-800 rounded-lg cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    {t.printReport}
                  </button>
                </div>
              </div>

              {reportTab === 'sales' ? (
                <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-5">
                  <div>
                    <h3 className="text-lg font-semibold text-zinc-900 font-display">{t.salesReportTitle}</h3>
                    <p className="text-xs text-zinc-500 mt-1">
                      Separate ledger tallying Manufacturer sales to Distributors (Wholesale) vs Direct Customers (Retail).
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="p-4 bg-[#F8F7F4] border border-zinc-200 rounded-xl">
                      <span className="text-xs text-zinc-500 block">{t.distributorSalesLabel}</span>
                      <span className="text-xl font-bold font-mono tabular-nums text-amber-800 block mt-1">
                        ₹{tally.distSalesRevenue.toLocaleString('en-IN')}
                      </span>
                      <span className="text-xs text-zinc-500 font-mono">
                        {tally.distSalesPacks} packs · {tally.mfgToDistOrders.length} orders
                      </span>
                    </div>
                    <div className="p-4 bg-[#F8F7F4] border border-zinc-200 rounded-xl">
                      <span className="text-xs text-zinc-500 block">{t.customerSalesLabel}</span>
                      <span className="text-xl font-bold font-mono tabular-nums text-emerald-800 block mt-1">
                        ₹{tally.custSalesRevenue.toLocaleString('en-IN')}
                      </span>
                      <span className="text-xs text-zinc-500 font-mono">
                        {tally.custSalesPacks} packs · {tally.mfgToCustOrders.length} orders
                      </span>
                    </div>
                    <div className="p-4 bg-[#F8F7F4] border border-zinc-200 rounded-xl">
                      <span className="text-xs text-zinc-500 block">
                        {lang === 'ta' ? 'சப்-டிஸ்ட்ரிபியூட்டர் & கடை நெட்வொர்க்' : 'Sub-Distributor & Shop Volume'}
                      </span>
                      <span className="text-xl font-bold font-mono tabular-nums text-indigo-800 block mt-1">
                        ₹{tally.distSecondaryRevenue.toLocaleString('en-IN')}
                      </span>
                      <span className="text-xs text-zinc-500 font-mono">
                        {tally.distSecondaryOrders.length} network orders
                      </span>
                    </div>
                    <div className="p-4 bg-[#F8F7F4] border border-zinc-200 rounded-xl">
                      <span className="text-xs text-zinc-500 block">Combined Manufacturer Revenue</span>
                      <span className="text-xl font-bold font-mono tabular-nums text-zinc-900 block mt-1">
                        ₹{tally.totalMfgSales.toLocaleString('en-IN')}
                      </span>
                      <span className="text-xs text-zinc-500 font-mono">
                        Net Margin: ₹{tally.grossSalesMargin.toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>

                  {tally.monthlyRevenueLedger.length > 0 && (
                    <div className="p-4 bg-[#F8F7F4] border border-zinc-200 rounded-xl space-y-3">
                      <h4 className="text-sm font-semibold text-zinc-900">
                        {lang === 'ta' ? 'மாதாந்திர வருமான அறிக்கை' : 'Month-Wise Segregated Revenue Summary'}
                      </h4>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="border-b border-zinc-200 text-zinc-500">
                              <th className="py-2 font-medium">Month</th>
                              <th className="py-2 font-medium text-right">Distributor Wholesale ₹</th>
                              <th className="py-2 font-medium text-right">Direct Customer Retail ₹</th>
                              <th className="py-2 font-medium text-right">Sub-Dist Network ₹</th>
                              <th className="py-2 font-medium text-right">Mfg Gross Margin ₹</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-zinc-200/70">
                            {tally.monthlyRevenueLedger.map((row) => (
                              <tr key={row.month}>
                                <td className="py-2 font-mono font-bold text-zinc-900">{row.month}</td>
                                <td className="py-2 text-right font-mono tabular-nums text-amber-800 font-semibold">
                                  ₹{row.distWholesale.toLocaleString('en-IN')}
                                </td>
                                <td className="py-2 text-right font-mono tabular-nums text-emerald-800 font-semibold">
                                  ₹{row.custRetail.toLocaleString('en-IN')}
                                </td>
                                <td className="py-2 text-right font-mono tabular-nums text-indigo-800">
                                  ₹{row.subDistNetwork.toLocaleString('en-IN')}
                                </td>
                                <td className="py-2 text-right font-mono tabular-nums font-bold text-zinc-900">
                                  ₹{row.mfgMargin.toLocaleString('en-IN')}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-zinc-200 text-zinc-500">
                          <th className="py-2 font-medium">Order #</th>
                          <th className="py-2 font-medium">Channel & Buyer</th>
                          <th className="py-2 font-medium text-right">Packs</th>
                          <th className="py-2 font-medium text-right">Revenue ₹</th>
                          <th className="py-2 font-medium text-right">Profit ₹</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100">
                        {[...tally.mfgToDistOrders, ...tally.mfgToCustOrders].map((o) => (
                          <tr key={o.id}>
                            <td className="py-2.5 font-mono font-semibold">#{o.orderNumber}</td>
                            <td className="py-2.5">
                              {o.buyerName} ·{' '}
                              <span className="text-zinc-500">
                                {o.pricingTier === 'wholesale' ? 'Distributor Wholesale' : 'Direct Retail'}
                              </span>
                            </td>
                            <td className="py-2.5 text-right font-mono">
                              {o.items.reduce((s, i) => s + i.qty, 0)}
                            </td>
                            <td className="py-2.5 text-right font-mono font-semibold">
                              ₹{o.totalAmount.toLocaleString('en-IN')}
                            </td>
                            <td className="py-2.5 text-right font-mono text-emerald-700 font-semibold">
                              ₹{(o.totalAmount - o.totalCost).toLocaleString('en-IN')}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-5">
                  <h3 className="text-lg font-semibold text-zinc-900 font-display">{t.purchaseReportTitle}</h3>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                    {Object.entries(tally.rmByCategory).map(([cat, amt]) => (
                      <div key={cat} className="p-3 bg-[#F8F7F4] border border-zinc-200 rounded-lg">
                        <span className="text-[11px] text-zinc-500 block truncate">{cat}</span>
                        <span className="text-sm font-bold font-mono tabular-nums text-zinc-900 mt-0.5 block">
                          ₹{amt.toLocaleString('en-IN')}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-zinc-200 text-zinc-500">
                          <th className="py-2 font-medium">Invoice</th>
                          <th className="py-2 font-medium">Material & Supplier</th>
                          <th className="py-2 font-medium text-right">Amount ₹</th>
                          <th className="py-2 font-medium text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100">
                        {filteredRawMaterials.map((rm) => (
                          <tr key={rm.id}>
                            <td className="py-2.5 font-mono font-semibold">{rm.invoiceNo}</td>
                            <td className="py-2.5">
                              {lang === 'ta' ? rm.materialNameTa : rm.materialNameEn} · {rm.supplierName}
                            </td>
                            <td className="py-2.5 text-right font-mono font-semibold">
                              ₹{rm.totalAmount.toLocaleString('en-IN')}
                            </td>
                            <td className="py-2.5 text-right font-medium text-emerald-700">{rm.paymentStatus}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Order Detail & Invoice Modal */}
      {selectedOrderDetail && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white border border-zinc-200 rounded-xl max-w-lg w-full p-5 space-y-4 shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-zinc-200 pb-3">
              <BrandLogo size="lg" subText={`Order #${selectedOrderDetail.orderNumber}`} />
              <button
                type="button"
                onClick={() => setSelectedOrderDetail(null)}
                className="text-zinc-500 hover:text-zinc-900 cursor-pointer no-print"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 bg-[#F8F7F4] rounded-lg border border-zinc-200 text-xs space-y-1">
              <p className="font-semibold text-zinc-900">{selectedOrderDetail.buyerName}</p>
              <p className="text-zinc-600">{selectedOrderDetail.buyerPhone}</p>
              <p className="text-zinc-600">{selectedOrderDetail.deliveryAddress}</p>
              <p className="font-mono text-[11px] text-zinc-500">
                {selectedOrderDetail.paymentMethod} ({selectedOrderDetail.paymentStatus})
              </p>
            </div>
            <div className="space-y-1.5 text-xs">
              {selectedOrderDetail.items.map((item) => (
                <div key={item.productId} className="flex justify-between py-1 border-b border-zinc-100">
                  <span>
                    {lang === 'ta' ? item.productNameTa : item.productNameEn} × {item.qty}
                  </span>
                  <span className="font-mono font-semibold">₹{item.lineTotal.toLocaleString('en-IN')}</span>
                </div>
              ))}
              <div className="flex justify-between pt-2 font-bold text-sm">
                <span>Total</span>
                <span className="font-mono">₹{selectedOrderDetail.totalAmount.toLocaleString('en-IN')}</span>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-zinc-200 no-print">
              <button
                type="button"
                onClick={() => window.print()}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-zinc-300 rounded-lg cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" /> Print
              </button>
              <button
                type="button"
                onClick={() => setSelectedOrderDetail(null)}
                className="px-4 py-1.5 text-xs font-semibold bg-zinc-900 text-white rounded-lg cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Inspect Pending Distributor Modal */}
      {inspectingUser && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white border border-zinc-200 rounded-xl max-w-md w-full p-5 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-indigo-700">
                  Distributor Verification & Documents
                </p>
                <h4 className="text-base font-bold text-zinc-900 mt-0.5">
                  {inspectingUser.businessName || inspectingUser.name}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setInspectingUser(null)}
                className="text-zinc-500 hover:text-zinc-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 bg-[#F8F7F4] border border-zinc-200 rounded-lg text-xs space-y-1.5">
              <p><strong>Contact:</strong> {inspectingUser.name} · {inspectingUser.phone}</p>
              <p><strong>Business Type:</strong> {inspectingUser.businessType || 'Wholesale'}</p>
              <p><strong>Address:</strong> {inspectingUser.address}, {inspectingUser.city}</p>
              <p className="font-mono"><strong>GSTIN:</strong> {inspectingUser.gstNumber || 'N/A'}</p>
              <p className="font-mono"><strong>Trade License:</strong> {inspectingUser.tradeLicenseNo || 'N/A'}</p>
              <p className="font-mono"><strong>PAN:</strong> {inspectingUser.panNumber || 'N/A'}</p>
              {inspectingUser.businessDocName && (
                <p className="text-indigo-700 font-medium">Document: {inspectingUser.businessDocName}</p>
              )}
              {inspectingUser.businessDocUrl && inspectingUser.businessDocUrl.startsWith('data:image/') && (
                <img
                  src={inspectingUser.businessDocUrl}
                  alt="Uploaded Business License"
                  className="w-full max-h-40 object-contain rounded border border-zinc-200 bg-white mt-2"
                />
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <label className="text-[11px] text-zinc-500 block mb-1">Special Discount %</label>
                <input
                  type="number"
                  min={0}
                  max={25}
                  value={approvalDiscountDraft[inspectingUser.id] ?? 8}
                  onChange={(e) =>
                    setApprovalDiscountDraft((p) => ({ ...p, [inspectingUser.id]: Number(e.target.value) }))
                  }
                  className="w-full px-3 py-1.5 border border-zinc-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="text-[11px] text-zinc-500 block mb-1">Rejection Note</label>
                <input
                  type="text"
                  value={rejectionNote}
                  onChange={(e) => setRejectionNote(e.target.value)}
                  placeholder="Optional if declining"
                  className="w-full px-3 py-1.5 border border-zinc-300 rounded-lg"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-200">
              <button
                type="button"
                onClick={async () => {
                  await onVerifyUser(inspectingUser.id, 'reject', rejectionNote);
                  setInspectingUser(null);
                }}
                className="px-3.5 py-2 text-xs font-medium border border-rose-300 text-rose-700 rounded-lg hover:bg-rose-50 cursor-pointer"
              >
                {lang === 'ta' ? 'நிராகரி' : 'Reject'}
              </button>
              <button
                type="button"
                onClick={async () => {
                  await onVerifyUser(
                    inspectingUser.id,
                    'approve',
                    undefined,
                    approvalDiscountDraft[inspectingUser.id] ?? 8
                  );
                  setInspectingUser(null);
                }}
                className="px-4 py-2 text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg cursor-pointer"
              >
                {t.verifyAndAccept}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Customer / Distributor User Modal */}
      {editingUser && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await onUpdateUser(editingUser.id, {
                name: editingUser.name,
                businessName: editingUser.businessName,
                gstNumber: editingUser.gstNumber,
                distributorDiscountPct: editingUser.distributorDiscountPct,
                phone: editingUser.phone,
                city: editingUser.city,
                address: editingUser.address,
              });
              setEditingUser(null);
            }}
            className="bg-white border border-zinc-200 rounded-xl max-w-md w-full p-5 space-y-3 shadow-xl text-xs"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-zinc-900">
                Edit{' '}
                {editingUser.role === 'distributor'
                  ? 'Distributor'
                  : editingUser.role === 'sub_distributor'
                    ? 'Sub-Distributor / Shop'
                    : 'Customer'}
              </h4>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="text-zinc-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {(editingUser.role === 'distributor' || editingUser.role === 'sub_distributor') && (
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={editingUser.businessName || ''}
                  onChange={(e) => setEditingUser({ ...editingUser, businessName: e.target.value })}
                  placeholder="Business Name"
                  className={`px-3 py-2 border border-zinc-300 rounded-lg ${
                    editingUser.role === 'sub_distributor' ? 'col-span-2' : ''
                  }`}
                />
                {editingUser.role === 'distributor' && (
                  <input
                    type="number"
                    min={0}
                    max={25}
                    value={editingUser.distributorDiscountPct ?? 5}
                    onChange={(e) =>
                      setEditingUser({ ...editingUser, distributorDiscountPct: Number(e.target.value) })
                    }
                    placeholder="Discount %"
                    className="px-3 py-2 border border-zinc-300 rounded-lg font-mono"
                  />
                )}
              </div>
            )}
            <input
              required
              value={editingUser.name}
              onChange={(e) => setEditingUser({ ...editingUser, name: e.target.value })}
              placeholder="Name"
              className="w-full px-3 py-2 border border-zinc-300 rounded-lg"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                required
                value={editingUser.phone}
                onChange={(e) => setEditingUser({ ...editingUser, phone: e.target.value })}
                placeholder="Phone"
                className="px-3 py-2 border border-zinc-300 rounded-lg"
              />
              <input
                required
                value={editingUser.city}
                onChange={(e) => setEditingUser({ ...editingUser, city: e.target.value })}
                placeholder="City"
                className="px-3 py-2 border border-zinc-300 rounded-lg"
              />
            </div>
            <input
              required
              value={editingUser.address}
              onChange={(e) => setEditingUser({ ...editingUser, address: e.target.value })}
              placeholder="Address"
              className="w-full px-3 py-2 border border-zinc-300 rounded-lg"
            />
            <div className="flex justify-end gap-2 pt-2 border-t border-zinc-200">
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="px-3 py-1.5 border border-zinc-300 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className={`px-4 py-1.5 font-semibold text-white rounded-lg cursor-pointer ${theme.primaryBg}`}
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
