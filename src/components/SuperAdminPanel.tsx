import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Download,
  Eye,
  Factory,
  ImagePlus,
  Layers,
  Package,
  Pencil,
  Plus,
  Printer,
  Search,
  ShieldCheck,
  Truck,
  Upload,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import type {
  AppStoreState,
  Language,
  Order,
  OrderStage,
  Product,
  RawMaterialCategory,
  RawMaterialPurchase,
  UserAccount,
} from '../types.ts';
import { COPY } from '../i18n.ts';
import { ORDER_STAGES } from '../data/seedData.ts';
import type { AppTheme } from '../themes.ts';
import { ProductVisual } from './ProductVisual.tsx';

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
  onUpdateOrderStage: (orderNumber: number, status: OrderStage) => Promise<void>;
  onMarkOrderPaid: (orderNumber: number) => Promise<void>;
  onRegisterUser: (payload: {
    name: string;
    businessName?: string;
    gstNumber?: string;
    phone: string;
    email: string;
    city: string;
    address: string;
    password?: string;
    role: 'customer' | 'distributor';
    source?: 'self' | 'super_admin';
  }) => Promise<{ user?: UserAccount; error?: string }>;
  onVerifyUser: (id: string, action: 'approve' | 'reject', rejectionReason?: string) => Promise<void>;
}

export type AdminSection =
  | 'overview'
  | 'products'
  | 'raw_materials'
  | 'production'
  | 'orders'
  | 'partners'
  | 'reports';

export function SuperAdminPanel({
  store,
  lang,
  theme,
  initialSection = 'overview',
  onAddProduct,
  onUpdateProduct,
  onAddRawMaterial,
  onSettleRawMaterial,
  onPayRawMaterial,
  onAddProductionBatch,
  onUpdateOrderStage,
  onMarkOrderPaid,
  onRegisterUser,
  onVerifyUser,
}: SuperAdminPanelProps) {
  const t = COPY[lang];
  const [section, setSection] = useState<AdminSection>(initialSection);

  // Forms state
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [prodForm, setProdForm] = useState({
    nameEn: '',
    nameTa: '',
    scentEn: 'Pure Botanical Fragrance',
    scentTa: 'இயற்கை நறுமணக் கலவை',
    sku: '',
    packWeight: '100g Box',
    sticksCount: 75,
    manufacturingCost: 38,
    wholesalePrice: 72,
    retailPrice: 115,
    stockPacks: 500,
    image: PRESET_PRODUCT_IMAGES[0].id,
  });
  const [imageUploadError, setImageUploadError] = useState<string | null>(null);

  const handleImageFileChange = (file?: File | null) => {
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
        setProdForm((p) => ({ ...p, image: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const [showAddRM, setShowAddRM] = useState(false);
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

  const [orderFilter, setOrderFilter] = useState<'all' | 'customer' | 'distributor' | 'dist_sales'>('all');
  const [orderSearch, setOrderSearch] = useState('');
  const [selectedOrderDetail, setSelectedOrderDetail] = useState<Order | null>(null);
  const [productSearch, setProductSearch] = useState('');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [rmCategoryFilter, setRmCategoryFilter] = useState<string>('all');
  const [rmSearch, setRmSearch] = useState('');
  const [partialPayAmounts, setPartialPayAmounts] = useState<Record<string, string>>({});
  const [reportTab, setReportTab] = useState<'sales' | 'purchase'>('sales');
  const [showAddPartner, setShowAddPartner] = useState(false);
  const [inspectingUser, setInspectingUser] = useState<UserAccount | null>(null);
  const [rejectionNote, setRejectionNote] = useState('');
  const [partnerForm, setPartnerForm] = useState({
    name: '',
    businessName: '',
    gstNumber: '',
    phone: '',
    email: '',
    city: '',
    address: '',
    password: '',
    role: 'distributor' as 'customer' | 'distributor',
  });

  // Financial & Operational Tally Calculations
  const tally = useMemo(() => {
    const totalRmSpend = store.rawMaterialPurchases.reduce((s, r) => s + r.totalAmount, 0);
    const totalRmPaid = store.rawMaterialPurchases.reduce((s, r) => s + r.paidAmount, 0);
    const totalRmPending = totalRmSpend - totalRmPaid;

    const mfgToDistOrders = store.orders.filter((o) => o.channel === 'manufacturer_to_distributor');
    const mfgToCustOrders = store.orders.filter((o) => o.channel === 'manufacturer_to_customer');
    const distSecondaryOrders = store.orders.filter(
      (o) => o.channel === 'distributor_to_customer' || o.channel === 'distributor_to_subdistributor'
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
            ? o.channel === 'distributor_to_customer' || o.channel === 'distributor_to_subdistributor'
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
    () =>
      store.users.filter(
        (u) => u.role === 'distributor' && u.verificationStatus === 'pending'
      ),
    [store.users]
  );

  const rejectedVerificationUsers = useMemo(
    () =>
      store.users.filter(
        (u) => u.role === 'distributor' && u.verificationStatus === 'rejected'
      ),
    [store.users]
  );

  const customerAccounts = useMemo(
    () => store.users.filter((u) => u.role === 'customer'),
    [store.users]
  );
  const distributorAccounts = useMemo(
    () => store.users.filter((u) => u.role === 'distributor' && u.verificationStatus === 'approved'),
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
      ['Order #', 'Channel', 'Buyer', 'Pricing Tier', 'Packs', 'Revenue (INR)', 'Mfg Cost (INR)', 'Profit (INR)', 'Stage'],
      mfgOrders.map((o) => [
        `#${o.orderNumber}`,
        o.channel === 'manufacturer_to_distributor' ? 'Distributor Wholesale' : 'Direct Customer Retail',
        o.buyerName,
        o.pricingTier,
        o.items.reduce((s, i) => s + i.qty, 0),
        o.totalAmount,
        o.totalCost,
        o.totalAmount - o.totalCost,
        o.status,
      ])
    );
  };

  const navItems: { id: AdminSection; label: string; icon: typeof BarChart3 }[] = [
    { id: 'overview', label: t.adminOverview, icon: BarChart3 },
    { id: 'products', label: t.adminProducts, icon: Package },
    { id: 'raw_materials', label: t.adminRawMaterials, icon: Layers },
    { id: 'production', label: t.adminProduction, icon: Factory },
    { id: 'orders', label: t.adminOrders, icon: Truck },
    { id: 'partners', label: t.adminPartners, icon: Users },
    { id: 'reports', label: t.adminReports, icon: Download },
  ];

  const activeNav = navItems.find((n) => n.id === section) || navItems[0];

  return (
    <div className="min-h-full flex flex-col lg:flex-row bg-[#F8F7F4]">
      {/* Left Web App Sidebar Rail */}
      <aside className="lg:w-64 shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-zinc-200 flex flex-col justify-between no-print">
        <div className="p-4 space-y-4">
          <div className={`px-3 py-3 rounded-xl ${theme.softBg} border ${theme.softBorder}`}>
            <p className={`text-[11px] font-semibold ${theme.primaryText}`}>
              {lang === 'ta' ? 'சூப்பர் அட்மின் & மேனுபேக்சரர்' : 'Manufacturer Super Admin'}
            </p>
            <p className="text-sm font-bold text-zinc-900 truncate font-display mt-0.5">
              Kaveri Sugandh Works
            </p>
          </div>

          <nav className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-1 gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 text-xs font-medium rounded-lg transition-colors text-left cursor-pointer ${
                    active ? `${theme.primaryBg} text-white` : 'text-zinc-700 hover:bg-zinc-100'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.id === 'partners' && pendingVerificationUsers.length > 0 && (
                    <span
                      className={`text-[11px] font-mono tabular-nums font-bold px-1.5 py-0.5 rounded ${
                        active ? 'bg-white/20 text-white' : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {pendingVerificationUsers.length}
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

      {/* Web App Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* In-App Breadcrumb Header */}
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
            <span>{store.orders.length} Orders</span>
          </div>
        </div>

        <main className="flex-1 p-5 sm:p-6 space-y-6">
          {/* SECTION 1: OVERVIEW & TALLY */}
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

              {/* Pending Account Verifications, Low Stock & Pending Collection Alerts */}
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
                          {pendingVerificationUsers
                            .map((u) => u.businessName || u.name)
                            .join(' · ')}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSection('partners')}
                        className="px-3.5 py-2 text-xs font-semibold bg-indigo-700 text-white rounded-lg shrink-0 cursor-pointer hover:bg-indigo-800"
                      >
                        {lang === 'ta' ? 'ப்ரொபைல் சரிபார் & ஏற்றுக்கொள்' : 'Inspect & Verify Distributors'}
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
                          {lowStockProducts
                            .map((p) => `${lang === 'ta' ? p.nameTa : p.nameEn} (${p.stockPacks})`)
                            .join(' · ')}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setBatchForm((prev) => ({ ...prev, productId: lowStockProducts[0].id }));
                          setSection('production');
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
                            ? `நிலுவையில் உள்ள ஆர்டர் வசூல் (${pendingPaymentOrders.length})`
                            : `Pending COD / Credit Collections (${pendingPaymentOrders.length} orders)`}
                        </p>
                        <p className="text-xs font-mono tabular-nums text-zinc-600">
                          Total Pending: ₹
                          {pendingPaymentOrders.reduce((s, o) => s + o.totalAmount, 0).toLocaleString('en-IN')}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSection('orders')}
                        className="px-3 py-1.5 text-xs font-semibold bg-zinc-900 text-white rounded-lg shrink-0 cursor-pointer hover:bg-zinc-800"
                      >
                        {lang === 'ta' ? 'ஆர்டர்கள் பார்' : 'Review Orders'}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Raw Material Tally vs Sales Comparison */}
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

          {/* SECTION 2: PRODUCTS CATALOG */}
          {section === 'products' && (
            <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-semibold text-zinc-900 font-display">{t.adminProducts}</h3>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    {lang === 'ta'
                      ? 'தயாரிப்பு செலவு, ஹோல்சேல் விலை, ரீடெய்ல் விலை, திருத்தம் மற்றும் கையிருப்பு.'
                      : 'Manage SKU pricing tiers, edit product details, restock inventory, or pause listings.'}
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
                      scentEn: 'Pure Botanical Fragrance',
                      scentTa: 'இயற்கை நறுமணக் கலவை',
                      sku: '',
                      packWeight: '100g Box',
                      sticksCount: 75,
                      manufacturingCost: 38,
                      wholesalePrice: 72,
                      retailPrice: 115,
                      stockPacks: 500,
                      image: PRESET_PRODUCT_IMAGES[0].id,
                    });
                  }}
                  className="p-5 bg-[#F8F7F4] border border-zinc-200 rounded-xl space-y-4"
                >
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                    {/* Product Image Upload + URL + Gallery Presets */}
                    <div className="lg:col-span-5 space-y-3 bg-white border border-zinc-200 rounded-xl p-4">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-zinc-900 flex items-center gap-1.5">
                          <ImagePlus className={`w-4 h-4 ${theme.primaryText}`} />
                          {lang === 'ta' ? 'தயாரிப்பு படம் (Product Image)' : 'Product Image'}
                        </span>
                        <label
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold ${theme.primaryBg} ${theme.primaryHover} text-white rounded-lg cursor-pointer`}
                        >
                          <Upload className="w-3 h-3" />
                          <span>{lang === 'ta' ? 'படம் அப்லோட்' : 'Upload File'}</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => handleImageFileChange(e.target.files?.[0])}
                          />
                        </label>
                      </div>

                      <div className="flex gap-3 items-start">
                        <div className="w-24 h-24 rounded-xl overflow-hidden border border-zinc-200 bg-zinc-100 shrink-0">
                          <ProductVisual
                            image={prodForm.image}
                            alt={prodForm.nameEn || 'Preview'}
                            className="w-full h-full"
                          />
                        </div>
                        <div className="flex-1 space-y-2 min-w-0">
                          <label className="text-[11px] text-zinc-500 block">
                            {lang === 'ta' ? 'படம் URL அல்லது Preset தேர்வு' : 'Image URL or Preset Gallery'}
                          </label>
                          <input
                            type="text"
                            placeholder="https://... or /src/assets/..."
                            value={prodForm.image.startsWith('data:') ? 'Uploaded image file (ready)' : prodForm.image}
                            onChange={(e) => setProdForm((p) => ({ ...p, image: e.target.value }))}
                            className="w-full px-2.5 py-1.5 text-xs border border-zinc-300 rounded-lg bg-white"
                          />
                          {imageUploadError && (
                            <p className="text-[11px] text-red-600 font-medium">{imageUploadError}</p>
                          )}
                          <div className="grid grid-cols-6 gap-1.5 pt-1">
                            {PRESET_PRODUCT_IMAGES.map((preset) => {
                              const selected = prodForm.image === preset.id;
                              return (
                                <button
                                  key={preset.id}
                                  type="button"
                                  onClick={() => setProdForm((p) => ({ ...p, image: preset.id }))}
                                  title={preset.label}
                                  className={`h-9 rounded-md overflow-hidden border-2 transition-all cursor-pointer ${
                                    selected ? 'border-zinc-900 scale-105' : 'border-zinc-200 opacity-80 hover:opacity-100'
                                  }`}
                                >
                                  <ProductVisual image={preset.id} alt={preset.label} className="w-full h-full" />
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Product Details Fields */}
                    <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-3 content-start">
                      <div>
                        <label className="text-[11px] text-zinc-500 block mb-1">
                          {lang === 'ta' ? 'பெயர் (English) *' : 'Product Name (English) *'}
                        </label>
                        <input
                          required
                          placeholder="e.g. Vettiver Herbal"
                          value={prodForm.nameEn}
                          onChange={(e) => setProdForm((p) => ({ ...p, nameEn: e.target.value }))}
                          className="w-full px-3 py-2 text-xs border border-zinc-300 rounded-lg bg-white"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-zinc-500 block mb-1">
                          {lang === 'ta' ? 'பெயர் (தமிழ்)' : 'Product Name (Tamil)'}
                        </label>
                        <input
                          placeholder="வெட்டிவேர் மூலிகை ஊதுபத்தி"
                          value={prodForm.nameTa}
                          onChange={(e) => setProdForm((p) => ({ ...p, nameTa: e.target.value }))}
                          className="w-full px-3 py-2 text-xs border border-zinc-300 rounded-lg bg-white"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-zinc-500 block mb-1">SKU Code</label>
                        <input
                          placeholder="KS-VET-100"
                          value={prodForm.sku}
                          onChange={(e) => setProdForm((p) => ({ ...p, sku: e.target.value }))}
                          className="w-full px-3 py-2 text-xs border border-zinc-300 rounded-lg bg-white font-mono"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-zinc-500 block mb-1">
                          {lang === 'ta' ? 'நறுமணம் (Scent)' : 'Scent / Fragrance'}
                        </label>
                        <input
                          placeholder="Earthy Vetiver Root"
                          value={prodForm.scentEn}
                          onChange={(e) => setProdForm((p) => ({ ...p, scentEn: e.target.value }))}
                          className="w-full px-3 py-2 text-xs border border-zinc-300 rounded-lg bg-white"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-zinc-500 block mb-1">
                          {lang === 'ta' ? 'எடை (Pack)' : 'Pack Weight'}
                        </label>
                        <input
                          placeholder="100g Box"
                          value={prodForm.packWeight}
                          onChange={(e) => setProdForm((p) => ({ ...p, packWeight: e.target.value }))}
                          className="w-full px-3 py-2 text-xs border border-zinc-300 rounded-lg bg-white"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-zinc-500 block mb-1">
                          {lang === 'ta' ? 'தொடக்க கையிருப்பு' : 'Initial Stock (Packs)'}
                        </label>
                        <input
                          type="number"
                          min={1}
                          value={prodForm.stockPacks}
                          onChange={(e) => setProdForm((p) => ({ ...p, stockPacks: Number(e.target.value) }))}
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
                      className="px-4 py-2 text-xs font-medium border border-zinc-300 rounded-lg bg-white cursor-pointer"
                    >
                      {lang === 'ta' ? 'ரத்து' : 'Cancel'}
                    </button>
                    <button
                      type="submit"
                      className={`px-5 py-2 text-xs font-semibold ${theme.primaryBg} ${theme.primaryHover} text-white rounded-lg cursor-pointer`}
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
                      scentEn: editingProduct.scentEn,
                      packWeight: editingProduct.packWeight,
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
                    <h4 className="text-sm font-semibold text-zinc-900">
                      {lang === 'ta' ? 'தயாரிப்பு விவரம் திருத்து' : 'Edit Product'}: {editingProduct.sku}
                    </h4>
                    <button
                      type="button"
                      onClick={() => setEditingProduct(null)}
                      className="text-zinc-500 hover:text-zinc-900 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                    <div>
                      <label className="text-[11px] text-zinc-500 block mb-1">Name (En)</label>
                      <input
                        required
                        value={editingProduct.nameEn}
                        onChange={(e) => setEditingProduct({ ...editingProduct, nameEn: e.target.value })}
                        className="w-full px-3 py-1.5 text-xs border border-zinc-300 rounded-lg bg-white"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-zinc-500 block mb-1">Name (Ta)</label>
                      <input
                        value={editingProduct.nameTa}
                        onChange={(e) => setEditingProduct({ ...editingProduct, nameTa: e.target.value })}
                        className="w-full px-3 py-1.5 text-xs border border-zinc-300 rounded-lg bg-white"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-zinc-500 block mb-1">Scent</label>
                      <input
                        value={editingProduct.scentEn}
                        onChange={(e) => setEditingProduct({ ...editingProduct, scentEn: e.target.value })}
                        className="w-full px-3 py-1.5 text-xs border border-zinc-300 rounded-lg bg-white"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-zinc-500 block mb-1">Pack Weight</label>
                      <input
                        value={editingProduct.packWeight}
                        onChange={(e) => setEditingProduct({ ...editingProduct, packWeight: e.target.value })}
                        className="w-full px-3 py-1.5 text-xs border border-zinc-300 rounded-lg bg-white"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-zinc-500 block mb-1">{t.mfgCostLabel} (₹)</label>
                      <input
                        type="number"
                        min={1}
                        value={editingProduct.manufacturingCost}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, manufacturingCost: Number(e.target.value) })
                        }
                        className="w-full px-3 py-1.5 text-xs border border-zinc-300 rounded-lg bg-white font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-zinc-500 block mb-1">{t.wholesalePriceLabel} (₹)</label>
                      <input
                        type="number"
                        min={1}
                        value={editingProduct.wholesalePrice}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, wholesalePrice: Number(e.target.value) })
                        }
                        className="w-full px-3 py-1.5 text-xs border border-zinc-300 rounded-lg bg-white font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-zinc-500 block mb-1">{t.retailPriceLabel} (₹)</label>
                      <input
                        type="number"
                        min={1}
                        value={editingProduct.retailPrice}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, retailPrice: Number(e.target.value) })
                        }
                        className="w-full px-3 py-1.5 text-xs border border-zinc-300 rounded-lg bg-white font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-zinc-500 block mb-1">Stock Packs</label>
                      <input
                        type="number"
                        min={0}
                        value={editingProduct.stockPacks}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, stockPacks: Number(e.target.value) })
                        }
                        className="w-full px-3 py-1.5 text-xs border border-zinc-300 rounded-lg bg-white font-mono"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingProduct(null)}
                      className="px-3.5 py-1.5 text-xs border border-zinc-300 rounded-lg bg-white cursor-pointer"
                    >
                      {lang === 'ta' ? 'ரத்து' : 'Cancel'}
                    </button>
                    <button
                      type="submit"
                      className={`px-4 py-1.5 text-xs font-semibold ${theme.primaryBg} text-white rounded-lg cursor-pointer`}
                    >
                      {lang === 'ta' ? 'மாற்றங்களைச் சேமி' : 'Update Product'}
                    </button>
                  </div>
                </form>
              )}

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-zinc-200 text-zinc-500">
                      <th className="py-2.5 font-medium">Product & Image</th>
                      <th className="py-2.5 font-medium text-right">{t.mfgCostLabel}</th>
                      <th className="py-2.5 font-medium text-right">{t.wholesalePriceLabel}</th>
                      <th className="py-2.5 font-medium text-right">{t.retailPriceLabel}</th>
                      <th className="py-2.5 font-medium text-right">{lang === 'ta' ? 'கையிருப்பு' : 'Stock'}</th>
                      <th className="py-2.5 font-medium text-right">{lang === 'ta' ? 'செயல்கள்' : 'Actions'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {filteredProducts.map((p) => (
                      <tr key={p.id} className={`hover:bg-zinc-50/70 ${!p.active ? 'opacity-60' : ''}`}>
                        <td className="py-3 pr-4">
                          <div className="flex items-center gap-3">
                            <div className="w-11 h-11 rounded-lg overflow-hidden border border-zinc-200 bg-zinc-100 shrink-0">
                              <ProductVisual
                                image={p.image}
                                alt={lang === 'ta' ? p.nameTa : p.nameEn}
                                className="w-full h-full"
                              />
                            </div>
                            <div className="min-w-0">
                              <span className="font-semibold text-zinc-900 block truncate">
                                {lang === 'ta' ? p.nameTa : p.nameEn}
                              </span>
                              <span className="text-[11px] font-mono text-zinc-500">
                                {p.sku} · {p.packWeight} ·{' '}
                                <span className={p.active ? 'text-emerald-700' : 'text-zinc-400'}>
                                  {p.active ? 'Active' : 'Paused'}
                                </span>
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 text-right font-mono tabular-nums text-zinc-600">
                          ₹{p.manufacturingCost}
                        </td>
                        <td className={`py-3 text-right font-mono tabular-nums font-semibold ${theme.primaryText}`}>
                          ₹{p.wholesalePrice}
                        </td>
                        <td className="py-3 text-right font-mono tabular-nums font-semibold text-zinc-900">
                          ₹{p.retailPrice}
                        </td>
                        <td className="py-3 text-right font-mono tabular-nums font-semibold">
                          <span className={p.stockPacks < 300 ? 'text-amber-700' : 'text-zinc-900'}>
                            {p.stockPacks.toLocaleString('en-IN')}
                          </span>
                        </td>
                        <td className="py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onUpdateProduct(p.id, { stockPacks: p.stockPacks + 100 })}
                              className="px-2 py-1 text-[11px] font-mono font-medium border border-zinc-300 rounded hover:bg-zinc-100 cursor-pointer"
                              title="Quick restock +100 packs"
                            >
                              +100
                            </button>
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
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* SECTION 3: RAW MATERIALS PURCHASE & TALLY */}
          {section === 'raw_materials' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white border border-zinc-200 rounded-xl p-4">
                  <p className="text-xs text-zinc-500">
                    {lang === 'ta' ? 'மொத்த கொள்முதல் மதிப்பு' : 'Total Purchased Tally'}
                  </p>
                  <p className="text-xl font-bold font-mono tabular-nums text-zinc-900 mt-1">
                    ₹{tally.totalRmSpend.toLocaleString('en-IN')}
                  </p>
                </div>
                <div className="bg-white border border-zinc-200 rounded-xl p-4">
                  <p className="text-xs text-zinc-500">{lang === 'ta' ? 'செலுத்தப்பட்ட தொகை' : 'Total Paid'}</p>
                  <p className="text-xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
                    ₹{tally.totalRmPaid.toLocaleString('en-IN')}
                  </p>
                </div>
                <div className="bg-white border border-zinc-200 rounded-xl p-4">
                  <p className="text-xs text-zinc-500">{lang === 'ta' ? 'பாக்கி தொகை' : 'Balance Payable'}</p>
                  <p className="text-xl font-bold font-mono tabular-nums text-amber-700 mt-1">
                    ₹{tally.totalRmPending.toLocaleString('en-IN')}
                  </p>
                </div>
              </div>

              <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-semibold text-zinc-900 font-display">{t.adminRawMaterials}</h3>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      {lang === 'ta'
                        ? 'மூங்கில் குச்சி, கரித்தூள், ஜிகட், நறுமண எண்ணெய் மற்றும் அட்டைப் பெட்டி கொள்முதல் டேலி.'
                        : 'Track every raw material bill, supplier balance, partial payments, and amount tally.'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={rmSearch}
                        onChange={(e) => setRmSearch(e.target.value)}
                        placeholder={lang === 'ta' ? 'பில் / சப்ளையர் தேடுக...' : 'Search bill or supplier...'}
                        className="pl-8 pr-3 py-1.5 text-xs border border-zinc-300 rounded-lg bg-white w-44"
                      />
                    </div>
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
                      className={`flex items-center gap-1.5 px-4 py-2 text-xs font-medium ${theme.primaryBg} ${theme.primaryHover} text-white rounded-lg cursor-pointer`}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      {lang === 'ta' ? 'புதிய கொள்முதல் பதிவு' : 'Log Raw Material Purchase'}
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
                    className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 bg-[#F8F7F4] border border-zinc-200 rounded-xl"
                  >
                    <input
                      required
                      placeholder="Material Name (En) *"
                      value={rmForm.materialNameEn}
                      onChange={(e) => setRmForm((p) => ({ ...p, materialNameEn: e.target.value }))}
                      className="px-3 py-2 text-xs border border-zinc-300 rounded-lg bg-white"
                    />
                    <input
                      placeholder="பொருள் பெயர் (தமிழ்)"
                      value={rmForm.materialNameTa}
                      onChange={(e) => setRmForm((p) => ({ ...p, materialNameTa: e.target.value }))}
                      className="px-3 py-2 text-xs border border-zinc-300 rounded-lg bg-white"
                    />
                    <select
                      value={rmForm.category}
                      onChange={(e) =>
                        setRmForm((p) => ({ ...p, category: e.target.value as RawMaterialCategory }))
                      }
                      className="px-3 py-2 text-xs border border-zinc-300 rounded-lg bg-white"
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
                      className="px-3 py-2 text-xs border border-zinc-300 rounded-lg bg-white"
                    />
                    <div className="flex gap-2">
                      <input
                        type="number"
                        min={1}
                        placeholder="Qty"
                        value={rmForm.quantity}
                        onChange={(e) => {
                          const qty = Number(e.target.value);
                          setRmForm((p) => ({ ...p, quantity: qty, paidAmount: qty * p.unitCost }));
                        }}
                        className="w-full px-3 py-2 text-xs border border-zinc-300 rounded-lg bg-white font-mono"
                      />
                      <select
                        value={rmForm.unit}
                        onChange={(e) =>
                          setRmForm((p) => ({ ...p, unit: e.target.value as 'kg' | 'L' | 'boxes' }))
                        }
                        className="px-2 py-2 text-xs border border-zinc-300 rounded-lg bg-white"
                      >
                        <option value="kg">kg</option>
                        <option value="L">L</option>
                        <option value="boxes">boxes</option>
                      </select>
                    </div>
                    <input
                      type="number"
                      min={1}
                      placeholder="Unit Cost ₹"
                      value={rmForm.unitCost}
                      onChange={(e) => {
                        const rate = Number(e.target.value);
                        setRmForm((p) => ({ ...p, unitCost: rate, paidAmount: p.quantity * rate }));
                      }}
                      className="px-3 py-2 text-xs border border-zinc-300 rounded-lg bg-white font-mono"
                    />
                    <input
                      type="number"
                      min={0}
                      placeholder="Paid Amount ₹"
                      value={rmForm.paidAmount}
                      onChange={(e) => setRmForm((p) => ({ ...p, paidAmount: Number(e.target.value) }))}
                      className="px-3 py-2 text-xs border border-zinc-300 rounded-lg bg-white font-mono"
                    />
                    <div className="sm:col-span-2 flex items-center justify-end gap-3">
                      <span className="text-xs font-mono text-zinc-700">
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
                        <th className="py-2 font-medium text-right">Qty × Rate</th>
                        <th className="py-2 font-medium text-right">Total ₹</th>
                        <th className="py-2 font-medium text-right">Paid / Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {filteredRawMaterials.map((rm) => {
                        const dueAmount = Math.max(0, rm.totalAmount - rm.paidAmount);
                        return (
                          <tr key={rm.id} className="hover:bg-zinc-50/70">
                            <td className="py-3 pr-3 font-mono tabular-nums">
                              <span className="font-semibold text-zinc-900 block">{rm.invoiceNo}</span>
                              <span className="text-[11px] text-zinc-400">{rm.purchaseDate}</span>
                            </td>
                            <td className="py-3 pr-3">
                              <span className="font-medium text-zinc-900 block">
                                {lang === 'ta' ? rm.materialNameTa : rm.materialNameEn}
                              </span>
                              <span className="text-[11px] text-zinc-500">
                                {rm.category} · {rm.supplierName}
                              </span>
                            </td>
                            <td className="py-3 text-right font-mono tabular-nums text-zinc-600">
                              {rm.quantity} {rm.unit} × ₹{rm.unitCost}
                            </td>
                            <td className="py-3 text-right font-mono tabular-nums font-semibold text-zinc-900">
                              ₹{rm.totalAmount.toLocaleString('en-IN')}
                            </td>
                            <td className="py-3 text-right font-mono tabular-nums">
                              <div className="flex flex-wrap items-center justify-end gap-2">
                                <span
                                  className={
                                    rm.paymentStatus === 'Paid'
                                      ? 'text-emerald-700 font-medium'
                                      : 'text-amber-700 font-medium'
                                  }
                                >
                                  ₹{rm.paidAmount.toLocaleString('en-IN')} · {rm.paymentStatus}
                                </span>
                                {rm.paymentStatus !== 'Paid' && (
                                  <>
                                    <div className="inline-flex items-center gap-1">
                                      <input
                                        type="number"
                                        min={1}
                                        max={dueAmount}
                                        placeholder={String(Math.min(5000, dueAmount))}
                                        value={partialPayAmounts[rm.id] ?? ''}
                                        onChange={(e) =>
                                          setPartialPayAmounts((prev) => ({ ...prev, [rm.id]: e.target.value }))
                                        }
                                        className="w-20 px-1.5 py-0.5 text-[11px] border border-zinc-300 rounded bg-white font-mono"
                                      />
                                      <button
                                        type="button"
                                        onClick={async () => {
                                          const amt = Number(partialPayAmounts[rm.id]) || Math.min(5000, dueAmount);
                                          await onPayRawMaterial(rm.id, amt);
                                          setPartialPayAmounts((prev) => ({ ...prev, [rm.id]: '' }));
                                        }}
                                        className="px-2 py-1 text-[11px] font-sans font-medium border border-zinc-300 bg-white hover:bg-zinc-100 text-zinc-900 rounded cursor-pointer"
                                      >
                                        {lang === 'ta' ? 'பகுதி' : 'Pay'}
                                      </button>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => onSettleRawMaterial(rm.id)}
                                      className="px-2 py-1 text-[11px] font-sans font-medium bg-zinc-900 text-white rounded cursor-pointer"
                                    >
                                      {lang === 'ta' ? 'முழு பில்' : 'Settle'}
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
            </div>
          )}

          {/* SECTION 4: PRODUCTION BATCHES */}
          {section === 'production' && (
            <div className="space-y-6">
              <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-4">
                <h3 className="text-lg font-semibold text-zinc-900 font-display">{t.adminProduction}</h3>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await onAddProductionBatch(batchForm);
                  }}
                  className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 bg-[#F8F7F4] border border-zinc-200 rounded-xl"
                >
                  <select
                    value={batchForm.productId}
                    onChange={(e) => setBatchForm((p) => ({ ...p, productId: e.target.value }))}
                    className="px-3 py-2 text-xs border border-zinc-300 rounded-lg bg-white"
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
                    className="px-3 py-2 text-xs border border-zinc-300 rounded-lg bg-white font-mono"
                  />
                  <input
                    type="number"
                    min={1}
                    placeholder="Raw Material Used (kg)"
                    value={batchForm.rawMaterialUsedKg}
                    onChange={(e) =>
                      setBatchForm((p) => ({ ...p, rawMaterialUsedKg: Number(e.target.value) }))
                    }
                    className="px-3 py-2 text-xs border border-zinc-300 rounded-lg bg-white font-mono"
                  />
                  <input
                    type="number"
                    min={0}
                    placeholder="RM Cost Used ₹"
                    value={batchForm.rawMaterialCostUsed}
                    onChange={(e) =>
                      setBatchForm((p) => ({ ...p, rawMaterialCostUsed: Number(e.target.value) }))
                    }
                    className="px-3 py-2 text-xs border border-zinc-300 rounded-lg bg-white font-mono"
                  />
                  <input
                    type="number"
                    min={0}
                    placeholder="Labor & Overhead ₹"
                    value={batchForm.laborOverheadCost}
                    onChange={(e) =>
                      setBatchForm((p) => ({ ...p, laborOverheadCost: Number(e.target.value) }))
                    }
                    className="px-3 py-2 text-xs border border-zinc-300 rounded-lg bg-white font-mono"
                  />
                  <button
                    type="submit"
                    className={`px-4 py-2 text-xs font-semibold ${theme.primaryBg} ${theme.primaryHover} text-white rounded-lg cursor-pointer`}
                  >
                    {lang === 'ta' ? '+ தயாரிப்பு பேட்ச் சேர்' : '+ Record Production Batch'}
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
                          <td className="py-3 font-mono tabular-nums">
                            <span className="font-semibold text-zinc-900 block">{b.batchCode}</span>
                            <span className="text-[11px] text-zinc-400">{b.date}</span>
                          </td>
                          <td className="py-3">
                            <span className="font-medium text-zinc-900">
                              {lang === 'ta' ? b.productNameTa : b.productNameEn}
                            </span>
                            <span className="block text-[11px] text-zinc-500">Supervisor: {b.supervisor}</span>
                          </td>
                          <td className="py-3 text-right font-mono tabular-nums font-semibold">
                            {b.packsProduced.toLocaleString('en-IN')}
                          </td>
                          <td className="py-3 text-right font-mono tabular-nums text-zinc-600">
                            {b.rawMaterialUsedKg} kg
                          </td>
                          <td className="py-3 text-right font-mono tabular-nums font-semibold text-zinc-900">
                            ₹{b.totalBatchCost.toLocaleString('en-IN')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* SECTION 5: ORDER #100 TO HOME DELIVERY PIPELINE */}
          {section === 'orders' && (
            <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-semibold text-zinc-900 font-display">{t.adminOrders}</h3>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    {lang === 'ta'
                      ? 'ஆர்டர் #100 முதல் ஹோம் டெலிவரி வரை நிலைகளை உடனுக்குடன் மாற்றவும் & பேமெண்ட் வசூலிக்கவும்.'
                      : 'Search orders, advance delivery stages in 1 click, verify tracking codes, and mark pending payments paid.'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={orderSearch}
                      onChange={(e) => setOrderSearch(e.target.value)}
                      placeholder={lang === 'ta' ? '#100 அல்லது வாங்குபவர்...' : 'Search #100 or buyer...'}
                      className="pl-8 pr-3 py-1.5 text-xs border border-zinc-300 rounded-lg bg-white w-48"
                    />
                  </div>
                  <div className="flex items-center gap-1 p-1 bg-zinc-100 rounded-lg">
                    {[
                      { id: 'all' as const, label: 'All' },
                      { id: 'customer' as const, label: 'Customer Direct' },
                      { id: 'distributor' as const, label: 'Distributor Wholesale' },
                      { id: 'dist_sales' as const, label: 'Dist. Sales Desk' },
                    ].map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setOrderFilter(f.id)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                          orderFilter === f.id ? 'bg-white text-zinc-900 shadow-xs' : 'text-zinc-600'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-zinc-200 text-zinc-500">
                      <th className="py-2 font-medium">Order # & Tracking</th>
                      <th className="py-2 font-medium">Channel & Buyer</th>
                      <th className="py-2 font-medium text-right">Amount & Payment</th>
                      <th className="py-2 font-medium text-right">Tracking Stage & Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {filteredOrders.map((ord) => {
                      const stageIdx = ORDER_STAGES.findIndex((s) => s.stage === ord.status);
                      const nextStage =
                        stageIdx >= 0 && stageIdx < ORDER_STAGES.length - 1
                          ? ORDER_STAGES[stageIdx + 1]
                          : null;
                      return (
                        <tr key={ord.id} className="hover:bg-zinc-50/70">
                          <td className="py-3 pr-3 font-mono tabular-nums">
                            <span className="font-bold text-zinc-900 block">#{ord.orderNumber}</span>
                            <span className="text-[11px] text-zinc-400">
                              {ord.trackingCode || `KS-TRK-${ord.orderNumber}`}
                            </span>
                          </td>
                          <td className="py-3 pr-3">
                            <span className="font-semibold text-zinc-900 block">{ord.buyerName}</span>
                            <span className="text-[11px] text-zinc-500">
                              {ord.pricingTier === 'wholesale' ? 'Wholesale' : 'Retail'} · {ord.sellerName}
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
                                  onClick={() => onMarkOrderPaid(ord.orderNumber)}
                                  className="px-2 py-1 text-[11px] font-medium bg-emerald-700 text-white rounded hover:bg-emerald-800 cursor-pointer"
                                >
                                  {lang === 'ta' ? 'பணம் பெற்றது' : 'Mark Paid'}
                                </button>
                              )}
                              {nextStage && (
                                <button
                                  type="button"
                                  onClick={() => onUpdateOrderStage(ord.orderNumber, nextStage.stage)}
                                  className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium ${theme.primaryBg} text-white rounded cursor-pointer`}
                                  title={`Advance to ${nextStage.labelEn}`}
                                >
                                  <span>{lang === 'ta' ? 'அடுத்த நிலை' : 'Advance'}</span>
                                  <ArrowRight className="w-3 h-3" />
                                </button>
                              )}
                              <select
                                value={ord.status}
                                onChange={(e) => onUpdateOrderStage(ord.orderNumber, e.target.value as OrderStage)}
                                className={`px-2 py-1 text-xs font-medium border rounded-lg cursor-pointer ${
                                  ord.status === 'home_delivered'
                                    ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                                    : 'bg-white border-zinc-300 text-zinc-900'
                                }`}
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
                                className="p-1.5 text-zinc-600 hover:text-zinc-900 border border-zinc-300 rounded-lg bg-white cursor-pointer"
                                title="View order details & invoice"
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

              {selectedOrderDetail && (
                <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
                  <div className="bg-white border border-zinc-200 rounded-xl max-w-lg w-full p-5 space-y-4 shadow-xl">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h4 className="text-base font-bold text-zinc-900 font-mono">
                          Order #{selectedOrderDetail.orderNumber}
                        </h4>
                        <p className="text-xs text-zinc-500 font-mono">
                          {selectedOrderDetail.trackingCode || `KS-TRK-${selectedOrderDetail.orderNumber}`} ·{' '}
                          {selectedOrderDetail.paymentMethod} ({selectedOrderDetail.paymentStatus})
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedOrderDetail(null)}
                        className="text-zinc-500 hover:text-zinc-900 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="p-3 bg-[#F8F7F4] rounded-lg border border-zinc-200 text-xs space-y-1">
                      <p className="font-semibold text-zinc-900">{selectedOrderDetail.buyerName}</p>
                      <p className="text-zinc-600">{selectedOrderDetail.buyerPhone}</p>
                      <p className="text-zinc-600">{selectedOrderDetail.deliveryAddress}</p>
                    </div>

                    <div className="space-y-1.5 text-xs">
                      {selectedOrderDetail.items.map((item) => (
                        <div
                          key={item.productId}
                          className="flex items-center justify-between py-1 border-b border-zinc-100"
                        >
                          <span className="text-zinc-800">
                            {lang === 'ta' ? item.productNameTa : item.productNameEn} × {item.qty}
                          </span>
                          <span className="font-mono tabular-nums font-semibold">
                            ₹{item.lineTotal.toLocaleString('en-IN')}
                          </span>
                        </div>
                      ))}
                      {selectedOrderDetail.discountAmount && selectedOrderDetail.discountAmount > 0 && (
                        <div className="flex items-center justify-between text-emerald-700">
                          <span>Discount ({selectedOrderDetail.couponCode || 'Promo'})</span>
                          <span className="font-mono tabular-nums">
                            -₹{selectedOrderDetail.discountAmount.toLocaleString('en-IN')}
                          </span>
                        </div>
                      )}
                      <div className="flex items-center justify-between pt-1 font-bold text-sm text-zinc-900">
                        <span>Total</span>
                        <span className="font-mono tabular-nums">
                          ₹{selectedOrderDetail.totalAmount.toLocaleString('en-IN')}
                        </span>
                      </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-2 border-t border-zinc-200">
                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-zinc-300 rounded-lg cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        Print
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
            </div>
          )}

          {/* SECTION 5B: CUSTOMERS, DISTRIBUTOR PARTNERS & DISTRIBUTOR VERIFICATION QUEUE */}
          {section === 'partners' && (
            <div className="space-y-6">
              {/* Pending Distributor Profile Verification Queue */}
              <div className="bg-white border border-indigo-200 rounded-xl p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-semibold text-zinc-900 font-display flex items-center gap-2">
                      <ShieldCheck className="w-5 h-5 text-indigo-700" />
                      {lang === 'ta'
                        ? 'புதிய டிஸ்ட்ரிபியூட்டர் பதிவு & சரிபார்ப்பு கோரிக்கைகள்'
                        : 'Pending Distributor Verification Requests'}
                    </h3>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      {lang === 'ta'
                        ? 'டிஸ்ட்ரிபியூட்டர்களின் முழு ப்ரொபைல் மற்றும் GSTIN சரிபார்த்து ஒப்புதல் அளித்த பின்னரே அவர்கள் லாகின் செய்ய முடியும்.'
                        : 'Inspect submitted distributor profile & GST details and click Verify & Accept before they can sign in.'}
                    </p>
                  </div>
                  <span className="text-xs font-mono tabular-nums font-semibold text-indigo-800">
                    {pendingVerificationUsers.length} {lang === 'ta' ? 'நிலுவை' : 'Pending'}
                  </span>
                </div>

                {pendingVerificationUsers.length === 0 ? (
                  <p className="text-xs text-zinc-500 py-3">
                    {lang === 'ta'
                      ? 'தற்போது நிலுவையில் உள்ள டிஸ்ட்ரிபியூட்டர் கோரிக்கைகள் இல்லை.'
                      : 'All distributor registration requests have been reviewed.'}
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {pendingVerificationUsers.map((u) => (
                      <div
                        key={u.id}
                        className="p-4 bg-[#F8F7F4] border border-zinc-200 rounded-xl space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-[11px] font-semibold uppercase tracking-wide text-indigo-700">
                              {lang === 'ta' ? 'டிஸ்ட்ரிபியூட்டர் கோரிக்கை' : 'Distributor Request'}
                            </p>
                            <p className="text-sm font-bold text-zinc-900 truncate mt-0.5">
                              {u.businessName || u.name}
                            </p>
                            {u.businessName && (
                              <p className="text-xs text-zinc-600">{u.name}</p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setInspectingUser(u);
                              setRejectionNote('');
                            }}
                            className="px-2.5 py-1 text-[11px] font-medium border border-zinc-300 bg-white rounded-lg hover:bg-zinc-50 cursor-pointer shrink-0"
                          >
                            {lang === 'ta' ? 'விவரம் பார்' : 'Inspect Profile'}
                          </button>
                        </div>

                        <div className="text-xs text-zinc-600 space-y-1">
                          <p>
                            {u.phone} · {u.email}
                          </p>
                          <p>
                            {u.address}, {u.city}
                          </p>
                          {u.gstNumber && (
                            <p className="font-mono text-[11px] text-zinc-800">GSTIN: {u.gstNumber}</p>
                          )}
                        </div>

                        <div className="flex items-center gap-2 pt-2 border-t border-zinc-200">
                          <button
                            type="button"
                            onClick={() => onVerifyUser(u.id, 'approve')}
                            className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg cursor-pointer"
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                            {t.verifyAndAccept}
                          </button>
                          <button
                            type="button"
                            onClick={() => onVerifyUser(u.id, 'reject', 'Profile verification failed')}
                            className="py-2 px-3 text-xs font-medium border border-rose-300 text-rose-700 bg-white hover:bg-rose-50 rounded-lg cursor-pointer"
                          >
                            {lang === 'ta' ? 'நிராகரி' : 'Decline'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-semibold text-zinc-900 font-display">{t.adminPartners}</h3>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      {lang === 'ta'
                        ? 'சரிபார்க்கப்பட்ட டிஸ்ட்ரிபியூட்டர்கள் மற்றும் கஸ்டமர்களின் கணக்குகள்.'
                        : 'Verified B2B Distributor Partners and Direct Retail Customer accounts.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAddPartner((v) => !v)}
                    className={`flex items-center gap-1.5 px-4 py-2 text-xs font-medium ${theme.primaryBg} ${theme.primaryHover} text-white rounded-lg cursor-pointer`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {lang === 'ta' ? 'நேரடி பார்ட்னர் / கஸ்டமர் சேர்' : 'Add Approved Distributor / Customer'}
                  </button>
                </div>

                {showAddPartner && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      await onRegisterUser({ ...partnerForm, source: 'super_admin' });
                      setShowAddPartner(false);
                      setPartnerForm({
                        name: '',
                        businessName: '',
                        gstNumber: '',
                        phone: '',
                        email: '',
                        city: '',
                        address: '',
                        password: '',
                        role: 'distributor',
                      });
                    }}
                    className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 bg-[#F8F7F4] border border-zinc-200 rounded-xl"
                  >
                    <select
                      value={partnerForm.role}
                      onChange={(e) =>
                        setPartnerForm((p) => ({ ...p, role: e.target.value as 'customer' | 'distributor' }))
                      }
                      className="px-3 py-2 text-xs border border-zinc-300 rounded-lg bg-white"
                    >
                      <option value="distributor">Distributor (Wholesale)</option>
                      <option value="customer">Direct Customer (Retail)</option>
                    </select>
                    <input
                      required
                      placeholder="Contact Name *"
                      value={partnerForm.name}
                      onChange={(e) => setPartnerForm((p) => ({ ...p, name: e.target.value }))}
                      className="px-3 py-2 text-xs border border-zinc-300 rounded-lg bg-white"
                    />
                    <input
                      placeholder="Business / Agency Name"
                      value={partnerForm.businessName}
                      onChange={(e) => setPartnerForm((p) => ({ ...p, businessName: e.target.value }))}
                      className="px-3 py-2 text-xs border border-zinc-300 rounded-lg bg-white"
                    />
                    <input
                      required
                      placeholder="Phone *"
                      value={partnerForm.phone}
                      onChange={(e) => setPartnerForm((p) => ({ ...p, phone: e.target.value }))}
                      className="px-3 py-2 text-xs border border-zinc-300 rounded-lg bg-white"
                    />
                    <input
                      placeholder="Email"
                      value={partnerForm.email}
                      onChange={(e) => setPartnerForm((p) => ({ ...p, email: e.target.value }))}
                      className="px-3 py-2 text-xs border border-zinc-300 rounded-lg bg-white"
                    />
                    <input
                      placeholder="City"
                      value={partnerForm.city}
                      onChange={(e) => setPartnerForm((p) => ({ ...p, city: e.target.value }))}
                      className="px-3 py-2 text-xs border border-zinc-300 rounded-lg bg-white"
                    />
                    <input
                      placeholder="GSTIN (for Distributor)"
                      value={partnerForm.gstNumber}
                      onChange={(e) => setPartnerForm((p) => ({ ...p, gstNumber: e.target.value }))}
                      className="px-3 py-2 text-xs border border-zinc-300 rounded-lg bg-white font-mono"
                    />
                    <input
                      placeholder="Login Password (optional)"
                      type="password"
                      value={partnerForm.password}
                      onChange={(e) => setPartnerForm((p) => ({ ...p, password: e.target.value }))}
                      className="px-3 py-2 text-xs border border-zinc-300 rounded-lg bg-white"
                    />
                    <input
                      placeholder="Full Address"
                      value={partnerForm.address}
                      onChange={(e) => setPartnerForm((p) => ({ ...p, address: e.target.value }))}
                      className="px-3 py-2 text-xs border border-zinc-300 rounded-lg bg-white"
                    />
                    <div className="sm:col-span-3 flex justify-end">
                      <button
                        type="submit"
                        className={`px-5 py-2 text-xs font-semibold ${theme.primaryBg} text-white rounded-lg cursor-pointer`}
                      >
                        {lang === 'ta' ? 'சரிபார்த்து கணக்கைச் சேர்' : 'Save & Approve Account'}
                      </button>
                    </div>
                  </form>
                )}

                <div className="space-y-6">
                  <div>
                    <h4 className="text-sm font-semibold text-zinc-900 mb-2">
                      {lang === 'ta' ? 'சரிபார்க்கப்பட்ட டிஸ்ட்ரிபியூட்டர்கள்' : 'Verified Distributor Partners'} (
                      {distributorAccounts.length})
                    </h4>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-zinc-200 text-zinc-500">
                            <th className="py-2 font-medium">Business & Contact</th>
                            <th className="py-2 font-medium">City & Phone</th>
                            <th className="py-2 font-medium text-right">Factory Orders</th>
                            <th className="py-2 font-medium text-right">Total B2B Purchase ₹</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-100">
                          {distributorAccounts.map((u) => {
                            const userOrders = store.orders.filter(
                              (o) =>
                                o.buyerId === u.id ||
                                o.buyerName.toLowerCase() === (u.businessName || u.name).toLowerCase()
                            );
                            const spend = userOrders.reduce((s, o) => s + o.totalAmount, 0);
                            return (
                              <tr key={u.id}>
                                <td className="py-2.5 pr-3">
                                  <span className="font-semibold text-zinc-900 block">
                                    {u.businessName || u.name}
                                  </span>
                                  <span className="text-[11px] text-emerald-700 font-medium">
                                    {u.name} · {t.verifiedLabel}
                                    {u.gstNumber ? ` · ${u.gstNumber}` : ''}
                                  </span>
                                </td>
                                <td className="py-2.5 pr-3 text-zinc-600">
                                  {u.city} · {u.phone}
                                </td>
                                <td className="py-2.5 text-right font-mono tabular-nums">{userOrders.length}</td>
                                <td className="py-2.5 text-right font-mono tabular-nums font-semibold text-zinc-900">
                                  ₹{spend.toLocaleString('en-IN')}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-zinc-200">
                    <h4 className="text-sm font-semibold text-zinc-900 mb-2">
                      {lang === 'ta' ? 'சில்லறை கஸ்டமர்கள் (நேரடி பதிவு)' : 'Direct Retail Customers'} (
                      {customerAccounts.length})
                    </h4>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-zinc-200 text-zinc-500">
                            <th className="py-2 font-medium">Customer</th>
                            <th className="py-2 font-medium">City & Phone</th>
                            <th className="py-2 font-medium text-right">Orders</th>
                            <th className="py-2 font-medium text-right">Total Spend ₹</th>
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
                                  <span className="text-[11px] text-zinc-500">{u.email}</span>
                                </td>
                                <td className="py-2.5 pr-3 text-zinc-600">
                                  {u.city} · {u.phone}
                                </td>
                                <td className="py-2.5 text-right font-mono tabular-nums">{userOrders.length}</td>
                                <td className="py-2.5 text-right font-mono tabular-nums font-semibold text-zinc-900">
                                  ₹{spend.toLocaleString('en-IN')}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {rejectedVerificationUsers.length > 0 && (
                    <div className="pt-4 border-t border-zinc-200">
                      <h4 className="text-xs font-semibold text-zinc-600 mb-2">
                        {lang === 'ta' ? 'நிராகரிக்கப்பட்ட டிஸ்ட்ரிபியூட்டர் கோரிக்கைகள்' : 'Declined Distributor Requests'} (
                        {rejectedVerificationUsers.length})
                      </h4>
                      <div className="space-y-2">
                        {rejectedVerificationUsers.map((u) => (
                          <div
                            key={u.id}
                            className="flex flex-wrap items-center justify-between gap-2 p-3 bg-rose-50/60 border border-rose-200 rounded-lg text-xs"
                          >
                            <div>
                              <span className="font-semibold text-zinc-900">{u.businessName || u.name}</span> ·{' '}
                              <span className="text-zinc-600">{u.phone}</span> ·{' '}
                              <span className="text-rose-700">{u.rejectionReason}</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => onVerifyUser(u.id, 'approve')}
                              className="px-2.5 py-1 text-[11px] font-semibold bg-emerald-700 text-white rounded cursor-pointer"
                            >
                              {t.verifyAndAccept}
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {inspectingUser && (
                <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
                  <div className="bg-white border border-zinc-200 rounded-xl max-w-md w-full p-5 space-y-4 shadow-xl">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-indigo-700">
                          Distributor Profile Check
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
                      <p>
                        <span className="text-zinc-500">Contact Person:</span>{' '}
                        <span className="font-semibold text-zinc-900">{inspectingUser.name}</span>
                      </p>
                      <p>
                        <span className="text-zinc-500">Phone:</span>{' '}
                        <span className="font-mono text-zinc-900">{inspectingUser.phone}</span>
                      </p>
                      <p>
                        <span className="text-zinc-500">Email:</span>{' '}
                        <span className="text-zinc-900">{inspectingUser.email}</span>
                      </p>
                      <p>
                        <span className="text-zinc-500">City & Address:</span>{' '}
                        <span className="text-zinc-900">
                          {inspectingUser.address}, {inspectingUser.city}
                        </span>
                      </p>
                      {inspectingUser.gstNumber && (
                        <p>
                          <span className="text-zinc-500">GSTIN:</span>{' '}
                          <span className="font-mono font-semibold text-zinc-900">{inspectingUser.gstNumber}</span>
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="text-[11px] text-zinc-500 block mb-1">
                        {lang === 'ta' ? 'நிராகரிப்பு காரணம் (தேவைப்பட்டால்)' : 'Rejection Note (optional if declining)'}
                      </label>
                      <input
                        type="text"
                        value={rejectionNote}
                        onChange={(e) => setRejectionNote(e.target.value)}
                        placeholder="e.g. Invalid GSTIN or incomplete address"
                        className="w-full px-3 py-1.5 text-xs border border-zinc-300 rounded-lg"
                      />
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
                        {lang === 'ta' ? 'நிராகரி' : 'Decline'}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await onVerifyUser(inspectingUser.id, 'approve');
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
            </div>
          )}

          {/* SECTION 6: SEPARATE PURCHASE & SALES REPORTS */}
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
                    {lang === 'ta' ? 'சேல்ஸ் ரிப்போர்ட் (Sales)' : 'Sales Report (Segregated)'}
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
                    className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-zinc-900 text-white rounded-lg hover:bg-zinc-800 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    {t.exportCsv}
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-zinc-300 text-zinc-800 rounded-lg hover:bg-zinc-50 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    {t.printReport}
                  </button>
                </div>
              </div>

              {reportTab === 'sales' ? (
                <div className="space-y-6">
                  {/* Segregated Sales Header */}
                  <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-5">
                    <div>
                      <h3 className="text-lg font-semibold text-zinc-900 font-display">{t.salesReportTitle}</h3>
                      <p className="text-xs text-zinc-500 mt-1">
                        {lang === 'ta'
                          ? 'டிஸ்ட்ரிபியூட்டர்களுக்கு (ஹோல்சேல்) மற்றும் கஸ்டமர்களுக்கு (ரீடெய்ல்) செய்யப்பட்ட விற்பனை தனித்தனி கணக்கு.'
                          : 'Separate ledger tallying Manufacturer sales to Distributors (Wholesale) vs Direct Customers (Retail).'}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="p-4 bg-[#F8F7F4] border border-zinc-200 rounded-xl">
                        <span className="text-xs text-zinc-500 block">{t.distributorSalesLabel}</span>
                        <span className="text-xl font-bold font-mono tabular-nums text-amber-800 block mt-1">
                          ₹{tally.distSalesRevenue.toLocaleString('en-IN')}
                        </span>
                        <span className="text-xs text-zinc-500 font-mono tabular-nums">
                          {tally.distSalesPacks} packs · {tally.mfgToDistOrders.length} orders
                        </span>
                      </div>
                      <div className="p-4 bg-[#F8F7F4] border border-zinc-200 rounded-xl">
                        <span className="text-xs text-zinc-500 block">{t.customerSalesLabel}</span>
                        <span className="text-xl font-bold font-mono tabular-nums text-emerald-800 block mt-1">
                          ₹{tally.custSalesRevenue.toLocaleString('en-IN')}
                        </span>
                        <span className="text-xs text-zinc-500 font-mono tabular-nums">
                          {tally.custSalesPacks} packs · {tally.mfgToCustOrders.length} orders
                        </span>
                      </div>
                      <div className="p-4 bg-[#F8F7F4] border border-zinc-200 rounded-xl">
                        <span className="text-xs text-zinc-500 block">
                          {lang === 'ta' ? 'மொத்த மேனுபேக்சரர் விற்பனை' : 'Combined Manufacturer Sales'}
                        </span>
                        <span className="text-xl font-bold font-mono tabular-nums text-zinc-900 block mt-1">
                          ₹{tally.totalMfgSales.toLocaleString('en-IN')}
                        </span>
                        <span className="text-xs text-zinc-500 font-mono tabular-nums">
                          Net Margin: ₹{tally.grossSalesMargin.toLocaleString('en-IN')}
                        </span>
                      </div>
                    </div>

                    {/* Table A: Distributor Wholesale Sales */}
                    <div className="space-y-2 pt-2">
                      <h4 className="text-sm font-semibold text-zinc-900">
                        01. {t.distributorSalesLabel}
                      </h4>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="border-b border-zinc-200 text-zinc-500">
                              <th className="py-2 font-medium">Order #</th>
                              <th className="py-2 font-medium">Distributor</th>
                              <th className="py-2 font-medium text-right">Packs</th>
                              <th className="py-2 font-medium text-right">Wholesale Revenue ₹</th>
                              <th className="py-2 font-medium text-right">Mfg Cost ₹</th>
                              <th className="py-2 font-medium text-right">Profit ₹</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-zinc-100">
                            {tally.mfgToDistOrders.map((o) => (
                              <tr key={o.id}>
                                <td className="py-2.5 font-mono tabular-nums font-semibold">#{o.orderNumber}</td>
                                <td className="py-2.5">{o.buyerName}</td>
                                <td className="py-2.5 text-right font-mono tabular-nums">
                                  {o.items.reduce((s, i) => s + i.qty, 0)}
                                </td>
                                <td className="py-2.5 text-right font-mono tabular-nums font-semibold">
                                  ₹{o.totalAmount.toLocaleString('en-IN')}
                                </td>
                                <td className="py-2.5 text-right font-mono tabular-nums text-zinc-500">
                                  ₹{o.totalCost.toLocaleString('en-IN')}
                                </td>
                                <td className="py-2.5 text-right font-mono tabular-nums text-emerald-700 font-semibold">
                                  ₹{(o.totalAmount - o.totalCost).toLocaleString('en-IN')}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Table B: Direct Customer Retail Sales */}
                    <div className="space-y-2 pt-4 border-t border-zinc-200">
                      <h4 className="text-sm font-semibold text-zinc-900">
                        02. {t.customerSalesLabel}
                      </h4>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="border-b border-zinc-200 text-zinc-500">
                              <th className="py-2 font-medium">Order #</th>
                              <th className="py-2 font-medium">Customer</th>
                              <th className="py-2 font-medium text-right">Packs</th>
                              <th className="py-2 font-medium text-right">Retail Revenue ₹</th>
                              <th className="py-2 font-medium text-right">Mfg Cost ₹</th>
                              <th className="py-2 font-medium text-right">Profit ₹</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-zinc-100">
                            {tally.mfgToCustOrders.map((o) => (
                              <tr key={o.id}>
                                <td className="py-2.5 font-mono tabular-nums font-semibold">#{o.orderNumber}</td>
                                <td className="py-2.5">{o.buyerName}</td>
                                <td className="py-2.5 text-right font-mono tabular-nums">
                                  {o.items.reduce((s, i) => s + i.qty, 0)}
                                </td>
                                <td className="py-2.5 text-right font-mono tabular-nums font-semibold">
                                  ₹{o.totalAmount.toLocaleString('en-IN')}
                                </td>
                                <td className="py-2.5 text-right font-mono tabular-nums text-zinc-500">
                                  ₹{o.totalCost.toLocaleString('en-IN')}
                                </td>
                                <td className="py-2.5 text-right font-mono tabular-nums text-emerald-700 font-semibold">
                                  ₹{(o.totalAmount - o.totalCost).toLocaleString('en-IN')}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Table C: Distributor Secondary Network Sales */}
                    <div className="space-y-2 pt-4 border-t border-zinc-200">
                      <h4 className="text-sm font-semibold text-zinc-900">
                        03.{' '}
                        {lang === 'ta'
                          ? 'டிஸ்ட்ரிபியூட்டர் வழியான விற்பனை (ரீடெய்ல் & சப்-டிஸ்ட்ரிபியூட்டர்)'
                          : 'Distributor Outbound Sales (to Customers & Sub-Distributors)'}
                      </h4>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="border-b border-zinc-200 text-zinc-500">
                              <th className="py-2 font-medium">Order #</th>
                              <th className="py-2 font-medium">Distributor Seller</th>
                              <th className="py-2 font-medium">Buyer & Tier</th>
                              <th className="py-2 font-medium text-right">Total ₹</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-zinc-100">
                            {tally.distSecondaryOrders.map((o) => (
                              <tr key={o.id}>
                                <td className="py-2.5 font-mono tabular-nums font-semibold">#{o.orderNumber}</td>
                                <td className="py-2.5">{o.sellerName}</td>
                                <td className="py-2.5">
                                  {o.buyerName} · {o.pricingTier === 'retail' ? 'Retail' : 'Wholesale'}
                                </td>
                                <td className="py-2.5 text-right font-mono tabular-nums font-semibold">
                                  ₹{o.totalAmount.toLocaleString('en-IN')}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                /* Purchase Report */
                <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-lg font-semibold text-zinc-900 font-display">{t.purchaseReportTitle}</h3>
                      <p className="text-xs text-zinc-500 mt-1">
                        {lang === 'ta'
                          ? 'பிரிவு வாரியாக ரா மெட்டீரியல்ஸ் கொள்முதல் மற்றும் சப்ளையர் பில் டேலி.'
                          : 'Category-wise and invoice-level raw material procurement report for Manufacturer.'}
                      </p>
                    </div>
                    <select
                      value={rmCategoryFilter}
                      onChange={(e) => setRmCategoryFilter(e.target.value)}
                      className="px-3 py-1.5 text-xs border border-zinc-300 rounded-lg bg-white"
                    >
                      <option value="all">All Categories</option>
                      <option value="Bamboo Sticks">Bamboo Sticks</option>
                      <option value="Charcoal & Wood Dust">Charcoal & Wood Dust</option>
                      <option value="Jigat Binder">Jigat Binder</option>
                      <option value="Fragrance Oils">Fragrance Oils</option>
                      <option value="Packaging">Packaging</option>
                    </select>
                  </div>

                  {/* Category Totals */}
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
                          <th className="py-2 font-medium">Date</th>
                          <th className="py-2 font-medium">Material & Category</th>
                          <th className="py-2 font-medium">Supplier</th>
                          <th className="py-2 font-medium text-right">Qty</th>
                          <th className="py-2 font-medium text-right">Amount ₹</th>
                          <th className="py-2 font-medium text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100">
                        {filteredRawMaterials.map((rm) => (
                          <tr key={rm.id}>
                            <td className="py-2.5 font-mono tabular-nums font-semibold">{rm.invoiceNo}</td>
                            <td className="py-2.5 font-mono tabular-nums text-zinc-500">{rm.purchaseDate}</td>
                            <td className="py-2.5">
                              {lang === 'ta' ? rm.materialNameTa : rm.materialNameEn} ·{' '}
                              <span className="text-zinc-500">{rm.category}</span>
                            </td>
                            <td className="py-2.5 text-zinc-600">{rm.supplierName}</td>
                            <td className="py-2.5 text-right font-mono tabular-nums">
                              {rm.quantity} {rm.unit}
                            </td>
                            <td className="py-2.5 text-right font-mono tabular-nums font-semibold">
                              ₹{rm.totalAmount.toLocaleString('en-IN')}
                            </td>
                            <td className="py-2.5 text-right">
                              <span
                                className={`inline-flex items-center gap-1 font-medium ${
                                  rm.paymentStatus === 'Paid' ? 'text-emerald-700' : 'text-amber-700'
                                }`}
                              >
                                {rm.paymentStatus === 'Paid' && <CheckCircle2 className="w-3 h-3" />}
                                {rm.paymentStatus}
                              </span>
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
        </main>
      </div>
    </div>
  );
}
