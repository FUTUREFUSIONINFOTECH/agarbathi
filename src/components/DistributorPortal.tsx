import { useMemo, useState } from 'react';
import {
  BarChart3,
  Boxes,
  Building2,
  CheckCircle2,
  CreditCard,
  Download,
  LogIn,
  MapPin,
  PackageCheck,
  Printer,
  RotateCcw,
  Search,
  ShoppingBag,
  Store,
  Truck,
  User,
  Wallet,
  X,
} from 'lucide-react';
import type { Language, Order, OrderChannel, OrderStage, Product, UserAccount, ViewMode } from '../types.ts';
import type { AppTheme } from '../themes.ts';
import { COPY } from '../i18n.ts';
import { ProductVisual } from './ProductVisual.tsx';

interface DistributorPortalProps {
  products: Product[];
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
    couponCode?: string;
    discountAmount?: number;
  }) => Promise<Order | null>;
  onRegisterUser: (payload: {
    name: string;
    businessName: string;
    gstNumber?: string;
    phone: string;
    email: string;
    city: string;
    address: string;
    password?: string;
    role: 'distributor';
    source?: 'self' | 'super_admin';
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
      Pick<UserAccount, 'name' | 'businessName' | 'gstNumber' | 'phone' | 'email' | 'city' | 'address'>
    >
  ) => Promise<UserAccount | null>;
  onMarkOrderPaid: (orderNumber: number) => Promise<void>;
  onUpdateOrderStage: (orderNumber: number, status: OrderStage) => Promise<void>;
}

type DistPage = 'shop' | 'orders' | 'sales_desk' | 'inventory' | 'reports' | 'profile';
type DistMobileTab = 'shop' | 'sales_desk' | 'inventory' | 'reports' | 'profile' | 'cart';
type ScentCategory = 'all' | 'woody' | 'floral' | 'resin';

function classifyScent(product: Product): ScentCategory {
  const txt = `${product.nameEn} ${product.scentEn}`.toLowerCase();
  if (txt.includes('sandal') || txt.includes('nag champa')) return 'woody';
  if (txt.includes('sambrani') || txt.includes('loban')) return 'resin';
  return 'floral';
}

const STAGE_META: Record<OrderStage, { ta: string; en: string; pct: number }> = {
  order_placed: { ta: 'ஆர்டர் உறுதி', en: 'Confirmed', pct: 20 },
  manufacturing_qc: { ta: 'தயாரிப்பு & QC', en: 'Mfg & QC', pct: 40 },
  packed: { ta: 'பேக்கிங் முடிந்தது', en: 'Packed', pct: 65 },
  out_for_delivery: { ta: 'லாரியில் அனுப்பப்பட்டது', en: 'In Transit', pct: 85 },
  home_delivered: { ta: 'ஸ்டாக் பெறப்பட்டது', en: 'Delivered', pct: 100 },
};

const SAVED_B2B_BUYERS = [
  {
    name: 'Theni Pandian Pooja Wholesale',
    phone: '+91 96290 55418',
    address: '104 Periyakulam Rd, Theni 625531',
    type: 'subdist_wholesale' as const,
  },
  {
    name: 'Sri Ganesh Pooja Stores',
    phone: '+91 98425 33110',
    address: '12 Big Bazaar Street, Trichy 620002',
    type: 'customer_retail' as const,
  },
  {
    name: 'Madurai Meenakshi Supermarket',
    phone: '+91 94433 19022',
    address: '82 South Masi St, Madurai 625001',
    type: 'customer_retail' as const,
  },
];

export function DistributorPortal({
  products,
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
}: DistributorPortalProps) {
  const t = COPY[lang];
  const distributors = users.filter((u) => u.role === 'distributor');
  const approvedDistributors = distributors.filter((d) => d.verificationStatus === 'approved');
  const pendingDistributors = distributors.filter((d) => d.verificationStatus === 'pending');

  const [activeDistId, setActiveDistId] = useState<string>(approvedDistributors[0]?.id || 'dist-1');
  const [, setSessionToken] = useState<string | null>(null);
  const activeDist =
    approvedDistributors.find((d) => d.id === activeDistId) || approvedDistributors[0];

  const [distPage, setDistPage] = useState<DistPage>('shop');
  const [mobileTab, setMobileTab] = useState<DistMobileTab>('shop');
  const [searchQuery, setSearchQuery] = useState('');
  const [category, setCategory] = useState<ScentCategory>('all');
  const [cartOpen, setCartOpen] = useState(false);

  const [wholesaleCart, setWholesaleCart] = useState<Record<string, number>>({
    'prod-1': 50,
    'prod-2': 50,
  });

  // Payment Details
  const [paymentMethod, setPaymentMethod] = useState<'Bank Transfer' | 'UPI' | 'Credit 15 Days'>('Bank Transfer');
  const [gstNumber, setGstNumber] = useState('33AABCS1429B1Z5');
  const [bankAccount, setBankAccount] = useState('HDFC Bank · A/C •••• 9182');
  const [upiId, setUpiId] = useState('srimurugan@icici');

  // Sales Desk State
  const [saleTarget, setSaleTarget] = useState<'customer_retail' | 'subdist_wholesale'>('customer_retail');
  const [salePaymentMode, setSalePaymentMode] = useState<'UPI' | 'Cash on Delivery' | 'Bank Transfer' | 'Credit 15 Days'>('UPI');
  const [saleDiscountPct, setSaleDiscountPct] = useState<number>(0);
  const [saleBuyerName, setSaleBuyerName] = useState('Sri Ganesh Pooja Stores');
  const [saleBuyerPhone, setSaleBuyerPhone] = useState('+91 98425 33110');
  const [saleBuyerAddress, setSaleBuyerAddress] = useState('12 Big Bazaar Street, Trichy 620002');
  const [saleItems, setSaleItems] = useState<Record<string, number>>({ 'prod-1': 10 });
  const [lastCreatedInvoice, setLastCreatedInvoice] = useState<Order | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Profile Editing State
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileDraft, setProfileDraft] = useState({
    businessName: '',
    name: '',
    phone: '',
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
    name: '',
    businessName: '',
    gstNumber: '',
    phone: '',
    email: '',
    city: '',
    address: '',
    password: '',
  });

  const activeProducts = products.filter((p) => p.active);

  const filteredProducts = useMemo(() => {
    return activeProducts.filter((p) => {
      const matchesCat = category === 'all' || classifyScent(p) === category;
      const q = searchQuery.trim().toLowerCase();
      const matchesQ =
        !q ||
        p.nameEn.toLowerCase().includes(q) ||
        p.nameTa.toLowerCase().includes(q) ||
        p.scentEn.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q);
      return matchesCat && matchesQ;
    });
  }, [activeProducts, category, searchQuery]);

  // Distributor Revenue, Stock & Credit Analytics
  const distAnalytics = useMemo(() => {
    const distName = activeDist?.businessName || activeDist?.name || '';

    const factoryPurchases = orders.filter(
      (o) => o.channel === 'manufacturer_to_distributor' && o.buyerId === activeDistId
    );
    const totalStockPurchased = factoryPurchases.reduce((s, o) => s + o.totalAmount, 0);

    const myRetailSales = orders.filter(
      (o) => o.channel === 'distributor_to_customer' && o.sellerName === distName
    );
    const mySubDistSales = orders.filter(
      (o) => o.channel === 'distributor_to_subdistributor' && o.sellerName === distName
    );
    const allOutboundSales = [...myRetailSales, ...mySubDistSales];
    const pendingCreditOrders = allOutboundSales.filter((o) => o.paymentStatus === 'Pending');
    const pendingCreditAmount = pendingCreditOrders.reduce((s, o) => s + o.totalAmount, 0);

    const retailRevenue = myRetailSales.reduce((s, o) => s + o.totalAmount, 0);
    const retailProfit = myRetailSales.reduce((s, o) => s + (o.totalAmount - o.totalCost), 0);

    const subDistRevenue = mySubDistSales.reduce((s, o) => s + o.totalAmount, 0);
    const subDistProfit = mySubDistSales.reduce((s, o) => s + (o.totalAmount - o.totalCost), 0);

    const totalRevenueBrought = retailRevenue + subDistRevenue + totalStockPurchased;

    // Per-SKU Warehouse Inventory for Active Distributor (baseline 80 + factory buys - outbound sales)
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
      const factoryBuys = orders
        .filter((o) => o.channel === 'manufacturer_to_distributor' && o.buyerId === d.id)
        .reduce((s, o) => s + o.totalAmount, 0);
      const retailOut = orders
        .filter((o) => o.channel === 'distributor_to_customer' && o.sellerName === bName)
        .reduce((s, o) => s + o.totalAmount, 0);
      const wholesaleOut = orders
        .filter((o) => o.channel === 'distributor_to_subdistributor' && o.sellerName === bName)
        .reduce((s, o) => s + o.totalAmount, 0);
      return {
        id: d.id,
        name: bName,
        city: d.city,
        factoryBuys,
        retailOut,
        wholesaleOut,
        totalBrought: factoryBuys + retailOut + wholesaleOut,
      };
    });

    return {
      factoryPurchases,
      totalStockPurchased,
      myRetailSales,
      mySubDistSales,
      allOutboundSales,
      pendingCreditOrders,
      pendingCreditAmount,
      retailRevenue,
      retailProfit,
      subDistRevenue,
      subDistProfit,
      totalRevenueBrought,
      skuInventory,
      allDistributorStats,
    };
  }, [orders, activeDist, activeDistId, distributors, activeProducts]);

  const wholesaleEntries = Object.entries(wholesaleCart)
    .map(([pid, qty]) => {
      const prod = activeProducts.find((p) => p.id === pid);
      if (!prod || qty <= 0) return null;
      return { prod, qty, total: prod.wholesalePrice * qty };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);
  const wholesaleTotal = wholesaleEntries.reduce((s, e) => s + e.total, 0);
  const wholesalePacksCount = wholesaleEntries.reduce((s, e) => s + e.qty, 0);

  const saleEntries = Object.entries(saleItems)
    .map(([pid, qty]) => {
      const prod = activeProducts.find((p) => p.id === pid);
      if (!prod || qty <= 0) return null;
      const rate = saleTarget === 'customer_retail' ? prod.retailPrice : prod.wholesalePrice;
      return { prod, qty, rate, total: rate * qty, cost: prod.wholesalePrice * qty };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);
  const saleSubtotal = saleEntries.reduce((s, e) => s + e.total, 0);
  const saleDiscountAmt = Math.round((saleSubtotal * saleDiscountPct) / 100);
  const saleTotal = Math.max(0, saleSubtotal - saleDiscountAmt);
  const saleEstCost = saleEntries.reduce((s, e) => s + e.cost, 0);
  const saleEstProfit = saleTotal - saleEstCost;

  const handlePlaceWholesaleOrder = async () => {
    if (!activeDist || wholesaleEntries.length === 0) return;
    setSubmitting(true);
    const created = await onPlaceOrder({
      channel: 'manufacturer_to_distributor',
      buyerRole: 'distributor',
      buyerId: activeDist.id,
      buyerName: `${activeDist.businessName || activeDist.name} (${activeDist.city})`,
      buyerPhone: activeDist.phone,
      deliveryAddress: activeDist.address,
      sellerName: 'Kaveri Sugandh Manufacturer',
      pricingTier: 'wholesale',
      items: wholesaleEntries.map((e) => ({ productId: e.prod.id, qty: e.qty })),
      paymentMethod,
    });
    setSubmitting(false);
    if (created) {
      setWholesaleCart({});
      setCartOpen(false);
      if (viewMode === 'mobile') {
        setMobileTab('reports');
      } else {
        setDistPage('orders');
      }
    }
  };

  const handleReorderFactoryOrder = (ord: Order) => {
    setWholesaleCart((prev) => {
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

  const handleRecordDistributorSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDist || saleEntries.length === 0 || !saleBuyerName.trim()) return;
    setSubmitting(true);
    const isRetail = saleTarget === 'customer_retail';
    const created = await onPlaceOrder({
      channel: isRetail ? 'distributor_to_customer' : 'distributor_to_subdistributor',
      buyerRole: isRetail ? 'customer' : 'sub_distributor',
      buyerId: `buyer-${Date.now()}`,
      buyerName: saleBuyerName,
      buyerPhone: saleBuyerPhone,
      deliveryAddress: saleBuyerAddress,
      sellerName: activeDist.businessName || activeDist.name,
      pricingTier: isRetail ? 'retail' : 'wholesale',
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

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDist) return;
    await onUpdateUser(activeDist.id, profileDraft);
    setEditingProfile(false);
    setProfileSavedMsg(true);
    setTimeout(() => setProfileSavedMsg(false), 2500);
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
        gstNumber: '',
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
        `#${o.orderNumber}`,
        'Factory Wholesale Purchase',
        o.sellerName,
        o.totalAmount,
        0,
        o.status,
      ]),
      ...distAnalytics.myRetailSales.map((o) => [
        `#${o.orderNumber}`,
        'Customer Retail Sale',
        o.buyerName,
        o.totalAmount,
        o.totalAmount - o.totalCost,
        o.status,
      ]),
      ...distAnalytics.mySubDistSales.map((o) => [
        `#${o.orderNumber}`,
        'Sub-Distributor Wholesale Sale',
        o.buyerName,
        o.totalAmount,
        o.totalAmount - o.totalCost,
        o.status,
      ]),
    ];
    const headers = ['Order #', 'Type', 'Party', 'Amount (INR)', 'Profit (INR)', 'Stage'];
    const csv = [headers.join(','), ...rows.map((r) => r.map((c) => `"${c}"`).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `distributor_revenue_report_${activeDistId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // ============================================================================
  // MOBILE APP VIEW — ONLY THE SMARTPHONE FRAME
  // ============================================================================
  if (viewMode === 'mobile') {
    return (
      <div className="py-6 px-4 flex justify-center items-start">
        <div className="w-full max-w-[395px] h-[780px] bg-[#F8F7F4] border-[9px] border-zinc-900 rounded-[44px] shadow-2xl overflow-hidden flex flex-col relative">
          {/* Status bar + B2B App Header */}
          <div className={`${theme.primaryBg} text-white shrink-0`}>
            <div className="px-6 pt-2.5 pb-1 flex items-center justify-between text-[11px] font-mono opacity-90">
              <span>9:41</span>
              <span className="w-16 h-3.5 bg-zinc-900/40 rounded-full" />
              <span>B2B · 5G</span>
            </div>
            <div className="h-12 px-4 flex items-center justify-between gap-2">
              <span className="font-display font-bold text-sm truncate">
                {activeDist?.businessName || t.brand}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(true)}
                  className="min-h-[38px] px-2.5 text-[11px] font-semibold bg-white/15 rounded-lg flex items-center gap-1 cursor-pointer"
                >
                  <User className="w-3.5 h-3.5" />
                  <span>{lang === 'ta' ? 'கணக்கு' : 'Account'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMobileTab('cart')}
                  className="min-h-[38px] min-w-[38px] flex items-center justify-center relative cursor-pointer"
                  aria-label="Bulk Cart"
                >
                  <ShoppingBag className="w-5 h-5" />
                  {wholesalePacksCount > 0 && (
                    <span className="absolute top-0.5 right-0 bg-zinc-900 text-white text-[10px] font-mono tabular-nums px-1.5 rounded-full">
                      {wholesalePacksCount}
                    </span>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Mobile Body */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5">
            {mobileTab === 'shop' && (
              <>
                <div className={`rounded-2xl p-4 text-white bg-gradient-to-br ${theme.gradientHero}`}>
                  <p className="text-[11px] opacity-90">{t.distRevenueBrought}</p>
                  <p className="text-xl font-bold font-mono tabular-nums mt-0.5">
                    ₹{distAnalytics.totalRevenueBrought.toLocaleString('en-IN')}
                  </p>
                  <p className="text-[10px] opacity-85 mt-1 font-mono">
                    {distAnalytics.pendingCreditOrders.length} credit dues · ₹
                    {distAnalytics.pendingCreditAmount.toLocaleString('en-IN')}
                  </p>
                </div>

                <div className="relative">
                  <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={lang === 'ta' ? 'ஹோல்சேல் பொருட்கள் தேடு...' : 'Search wholesale SKU...'}
                    className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-zinc-200 rounded-xl"
                  />
                </div>

                <div className="space-y-3">
                  {filteredProducts.map((p) => {
                    const qty = wholesaleCart[p.id] || 0;
                    const margin = p.retailPrice - p.wholesalePrice;
                    return (
                      <div key={p.id} className="bg-white border border-zinc-200 rounded-2xl p-3 flex gap-3">
                        <div className="w-20 h-20 rounded-xl overflow-hidden shrink-0 bg-[#EFECE6]">
                          <ProductVisual image={p.image} alt={p.nameEn} className="w-full h-full" />
                        </div>
                        <div className="flex-1 min-w-0 flex flex-col justify-between">
                          <div>
                            <p className="text-[10px] font-mono text-zinc-500">
                              {p.sku} · MOQ {p.minWholesaleQty}
                            </p>
                            <h3 className="text-xs font-semibold text-zinc-900 truncate">
                              {lang === 'ta' ? p.nameTa : p.nameEn}
                            </h3>
                            <p className="text-[11px] font-mono text-emerald-700 mt-0.5">
                              Wholesale ₹{p.wholesalePrice} · Margin +₹{margin}
                            </p>
                          </div>
                          <div className="flex items-center justify-between pt-1.5">
                            <span className="text-xs font-mono font-bold tabular-nums text-zinc-900">
                              {qty} packs
                            </span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  setWholesaleCart((prev) => ({
                                    ...prev,
                                    [p.id]: Math.max(0, (prev[p.id] || 0) - 25),
                                  }))
                                }
                                className="px-2 py-1 text-[11px] font-mono border border-zinc-300 rounded-lg cursor-pointer"
                              >
                                -25
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setWholesaleCart((prev) => ({ ...prev, [p.id]: (prev[p.id] || 0) + 25 }))
                                }
                                className={`px-2 py-1 text-[11px] font-mono text-white rounded-lg cursor-pointer ${theme.primaryBg}`}
                              >
                                +25
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {mobileTab === 'sales_desk' && (
              <div className="space-y-3">
                <h2 className="text-base font-bold font-display text-zinc-900">{t.distSalesDeskTab}</h2>
                <div className="grid grid-cols-2 gap-1.5 p-1 bg-white border border-zinc-200 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setSaleTarget('customer_retail')}
                    className={`py-2 text-[11px] font-semibold rounded-lg cursor-pointer ${
                      saleTarget === 'customer_retail' ? `${theme.primaryBg} text-white` : 'text-zinc-700'
                    }`}
                  >
                    {lang === 'ta' ? 'கஸ்டமர் (ரீடெய்ல்)' : 'Customer (Retail)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSaleTarget('subdist_wholesale')}
                    className={`py-2 text-[11px] font-semibold rounded-lg cursor-pointer ${
                      saleTarget === 'subdist_wholesale' ? `${theme.primaryBg} text-white` : 'text-zinc-700'
                    }`}
                  >
                    {lang === 'ta' ? 'சப்-டிஸ்ட் (ஹோல்சேல்)' : 'Sub-Dist (Wholesale)'}
                  </button>
                </div>

                {lastCreatedInvoice && (
                  <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-900 flex items-center justify-between">
                    <span>
                      Invoice #{lastCreatedInvoice.orderNumber} · ₹{lastCreatedInvoice.totalAmount}
                    </span>
                    <button
                      type="button"
                      onClick={() => setLastCreatedInvoice(null)}
                      className="underline text-[11px]"
                    >
                      OK
                    </button>
                  </div>
                )}

                <form onSubmit={handleRecordDistributorSale} className="space-y-2.5">
                  <input
                    required
                    type="text"
                    value={saleBuyerName}
                    onChange={(e) => setSaleBuyerName(e.target.value)}
                    placeholder="Buyer Name"
                    className="w-full px-3 py-2 text-xs bg-white border border-zinc-300 rounded-xl"
                  />
                  {activeProducts.slice(0, 4).map((p) => {
                    const rate = saleTarget === 'customer_retail' ? p.retailPrice : p.wholesalePrice;
                    return (
                      <div
                        key={p.id}
                        className="bg-white border border-zinc-200 rounded-xl p-2.5 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-zinc-900 truncate">
                            {lang === 'ta' ? p.nameTa : p.nameEn}
                          </p>
                          <p className="text-[11px] font-mono text-zinc-500">₹{rate}</p>
                        </div>
                        <input
                          type="number"
                          min={0}
                          value={saleItems[p.id] || 0}
                          onChange={(e) =>
                            setSaleItems((prev) => ({ ...prev, [p.id]: Math.max(0, Number(e.target.value)) }))
                          }
                          className="w-16 px-2 py-1 text-xs font-mono border border-zinc-300 rounded-lg text-right"
                        />
                      </div>
                    );
                  })}
                  <div className="grid grid-cols-2 gap-1.5">
                    <select
                      value={salePaymentMode}
                      onChange={(e) =>
                        setSalePaymentMode(
                          e.target.value as 'UPI' | 'Cash on Delivery' | 'Bank Transfer' | 'Credit 15 Days'
                        )
                      }
                      className="px-2.5 py-2 text-xs bg-white border border-zinc-300 rounded-xl"
                    >
                      <option value="UPI">UPI</option>
                      <option value="Cash on Delivery">Cash</option>
                      <option value="Credit 15 Days">Credit 15d</option>
                    </select>
                    <select
                      value={saleDiscountPct}
                      onChange={(e) => setSaleDiscountPct(Number(e.target.value))}
                      className="px-2.5 py-2 text-xs bg-white border border-zinc-300 rounded-xl"
                    >
                      <option value={0}>0% Disc</option>
                      <option value={5}>5% Disc</option>
                      <option value={10}>10% Disc</option>
                    </select>
                  </div>
                  <button
                    type="submit"
                    disabled={submitting || saleTotal === 0}
                    className={`w-full h-11 text-white text-xs font-semibold rounded-xl cursor-pointer ${theme.primaryBg}`}
                  >
                    {lang === 'ta'
                      ? `பில் உருவாக்கு (₹${saleTotal.toLocaleString('en-IN')})`
                      : `Record Sale (₹${saleTotal.toLocaleString('en-IN')})`}
                  </button>
                </form>
              </div>
            )}

            {mobileTab === 'inventory' && (
              <div className="space-y-3">
                <h2 className="text-base font-bold font-display text-zinc-900">{t.distInventoryTab}</h2>
                {distAnalytics.pendingCreditOrders.length > 0 && (
                  <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3 space-y-2">
                    <p className="text-xs font-semibold text-amber-900">
                      Pending Credit Dues: ₹{distAnalytics.pendingCreditAmount.toLocaleString('en-IN')}
                    </p>
                    {distAnalytics.pendingCreditOrders.map((ord) => (
                      <div key={ord.id} className="bg-white rounded-xl p-2.5 flex items-center justify-between text-xs">
                        <div className="min-w-0 pr-2">
                          <p className="font-semibold text-zinc-900 truncate">{ord.buyerName}</p>
                          <p className="font-mono text-[11px] text-zinc-500">
                            #{ord.orderNumber} · ₹{ord.totalAmount}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onMarkOrderPaid(ord.orderNumber)}
                          className="px-2.5 py-1 text-[11px] font-semibold bg-emerald-700 text-white rounded-lg shrink-0 cursor-pointer"
                        >
                          Collect
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="space-y-2">
                  {distAnalytics.skuInventory.map(({ prod, onHand }) => (
                    <div
                      key={prod.id}
                      className="bg-white border border-zinc-200 rounded-xl p-3 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-zinc-900 truncate">
                          {lang === 'ta' ? prod.nameTa : prod.nameEn}
                        </p>
                        <p className="text-[11px] font-mono text-zinc-500">
                          Stock: {onHand} packs
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setWholesaleCart((prev) => ({ ...prev, [prod.id]: (prev[prod.id] || 0) + 50 }));
                          setMobileTab('cart');
                        }}
                        className={`px-2.5 py-1.5 text-[11px] font-semibold text-white rounded-lg shrink-0 cursor-pointer ${theme.primaryBg}`}
                      >
                        +50
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {mobileTab === 'reports' && (
              <div className="space-y-3">
                <h2 className="text-base font-bold font-display text-zinc-900">{t.distReportsTab}</h2>
                <div className={`rounded-2xl p-4 text-white bg-gradient-to-br ${theme.gradientHero}`}>
                  <p className="text-xs opacity-90">{t.distRevenueBrought}</p>
                  <p className="text-2xl font-bold font-mono tabular-nums mt-1">
                    ₹{distAnalytics.totalRevenueBrought.toLocaleString('en-IN')}
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="bg-white border border-zinc-200 rounded-xl p-3">
                    <p className="text-[11px] text-zinc-500">Retail Sales</p>
                    <p className="text-sm font-bold font-mono tabular-nums text-zinc-900 mt-0.5">
                      ₹{distAnalytics.retailRevenue.toLocaleString('en-IN')}
                    </p>
                  </div>
                  <div className="bg-white border border-zinc-200 rounded-xl p-3">
                    <p className="text-[11px] text-zinc-500">Wholesale Sales</p>
                    <p className="text-sm font-bold font-mono tabular-nums text-zinc-900 mt-0.5">
                      ₹{distAnalytics.subDistRevenue.toLocaleString('en-IN')}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleExportDistCsv}
                  className={`w-full py-2.5 text-xs font-semibold text-white rounded-xl cursor-pointer ${theme.primaryBg}`}
                >
                  {t.exportCsv}
                </button>
              </div>
            )}

            {mobileTab === 'cart' && (
              <div className="space-y-3">
                <h2 className="text-base font-bold font-display text-zinc-900">
                  {lang === 'ta' ? 'ஹோல்சேல் கூடை' : 'Wholesale Bulk Cart'}
                </h2>
                {wholesaleEntries.length === 0 ? (
                  <div className="bg-white border border-zinc-200 rounded-2xl p-6 text-center text-xs text-zinc-500">
                    {lang === 'ta' ? 'பொருட்களை +25 என சேர்க்கவும்.' : 'Add bulk cartons (+25) to cart.'}
                  </div>
                ) : (
                  <div className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-3">
                    {wholesaleEntries.map(({ prod, qty, total }) => (
                      <div key={prod.id} className="flex justify-between text-xs border-b border-zinc-100 pb-2">
                        <span className="truncate pr-2">
                          {lang === 'ta' ? prod.nameTa : prod.nameEn} ({qty})
                        </span>
                        <span className="font-mono font-semibold tabular-nums">
                          ₹{total.toLocaleString('en-IN')}
                        </span>
                      </div>
                    ))}
                    <div className="space-y-1.5">
                      <p className="text-xs font-semibold text-zinc-800">{t.paymentDetails}</p>
                      <div className="grid grid-cols-3 gap-1">
                        {(['Bank Transfer', 'UPI', 'Credit 15 Days'] as const).map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setPaymentMethod(m)}
                            className={`py-1.5 text-[10px] font-medium rounded-lg border cursor-pointer ${
                              paymentMethod === m
                                ? `${theme.primaryBg} text-white border-transparent`
                                : 'bg-zinc-50 text-zinc-700 border-zinc-200'
                            }`}
                          >
                            {m === 'Credit 15 Days' ? '15d Credit' : m}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="flex justify-between text-sm font-bold pt-2 border-t border-zinc-100">
                      <span>Total</span>
                      <span className="font-mono tabular-nums">₹{wholesaleTotal.toLocaleString('en-IN')}</span>
                    </div>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={handlePlaceWholesaleOrder}
                      className={`w-full h-11 text-white text-xs font-semibold rounded-xl cursor-pointer ${theme.primaryBg}`}
                    >
                      {submitting ? '...' : t.checkout}
                    </button>
                  </div>
                )}
              </div>
            )}

            {mobileTab === 'profile' && (
              <div className="space-y-3">
                <div className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-zinc-900 truncate">{activeDist?.businessName}</p>
                      <p className="text-xs text-zinc-500">{activeDist?.name} · {activeDist?.city}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAuthModalOpen(true)}
                      className={`px-3 py-1.5 text-[11px] font-semibold text-white rounded-lg shrink-0 cursor-pointer ${theme.primaryBg}`}
                    >
                      {t.signIn} / {t.signUp}
                    </button>
                  </div>
                  <p className="text-xs text-zinc-600 pt-2 border-t border-zinc-100">{activeDist?.address}</p>
                </div>

                <div className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-2 text-xs">
                  <p className="font-semibold text-zinc-900">{t.paymentDetails}</p>
                  <p className="text-zinc-600 font-mono">GSTIN: {gstNumber}</p>
                  <p className="text-zinc-600 font-mono">{bankAccount}</p>
                  <p className="text-zinc-600 font-mono">UPI: {upiId}</p>
                </div>
              </div>
            )}
          </div>

          {/* 5-Tab B2B Mobile Bottom Navigation */}
          <div className="h-16 bg-white border-t border-zinc-200 grid grid-cols-5 shrink-0">
            {[
              { id: 'shop' as const, icon: Store, label: lang === 'ta' ? 'ஹோல்சேல்' : 'Shop' },
              { id: 'sales_desk' as const, icon: Building2, label: lang === 'ta' ? 'விற்பனை' : 'Sell' },
              { id: 'inventory' as const, icon: Boxes, label: lang === 'ta' ? 'கையிருப்பு' : 'Stock' },
              { id: 'reports' as const, icon: BarChart3, label: lang === 'ta' ? 'ரிப்போர்ட்' : 'Reports' },
              { id: 'profile' as const, icon: User, label: t.profile },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = mobileTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMobileTab(tab.id)}
                  className={`flex flex-col items-center justify-center min-h-[44px] cursor-pointer ${
                    active ? theme.primaryText : 'text-zinc-500'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span className="text-[10px] font-medium mt-0.5 truncate max-w-[64px]">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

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
      </div>
    );
  }

  // ============================================================================
  // B2B E-COMMERCE WEBSITE VIEW (Rendered inside Desktop MonitorFrame)
  // ============================================================================
  return (
    <div className="min-h-full flex flex-col bg-[#F8F7F4]">
      {/* Authentic B2B E-Commerce Header */}
      <div className="bg-white border-b border-zinc-200 sticky top-0 z-30 no-print">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-6">
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => setDistPage('shop')}
              className={`text-lg font-bold font-display whitespace-nowrap cursor-pointer ${theme.primaryText}`}
            >
              {t.brand} B2B
            </button>

            <nav className="hidden lg:flex items-center gap-4 text-xs font-medium text-zinc-600">
              {(
                [
                  { id: 'shop', label: t.distWholesaleTab },
                  { id: 'orders', label: `${t.distOrdersTab} (${distAnalytics.factoryPurchases.length})` },
                  { id: 'sales_desk', label: t.distSalesDeskTab },
                  { id: 'inventory', label: t.distInventoryTab },
                  { id: 'reports', label: t.distReportsTab },
                  { id: 'profile', label: t.profile },
                ] as const
              ).map((nav) => (
                <button
                  key={nav.id}
                  type="button"
                  onClick={() => setDistPage(nav.id)}
                  className={`whitespace-nowrap cursor-pointer transition-colors ${
                    distPage === nav.id
                      ? `${theme.primaryText} font-semibold underline underline-offset-4`
                      : 'hover:text-zinc-900'
                  }`}
                >
                  {nav.label}
                </button>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="relative hidden sm:block">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (distPage !== 'shop') setDistPage('shop');
                }}
                placeholder={lang === 'ta' ? 'ஹோல்சேல் தேடல்...' : 'Search SKU...'}
                className="pl-8 pr-3 py-1.5 text-xs border border-zinc-300 rounded-lg bg-zinc-50 w-36 focus:outline-none focus:bg-white"
              />
            </div>

            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-zinc-300 rounded-lg hover:bg-zinc-50 cursor-pointer whitespace-nowrap"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span className="max-w-[110px] truncate">
                {activeDist?.businessName || `${t.signIn} / ${t.signUp}`}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white rounded-lg cursor-pointer whitespace-nowrap ${theme.primaryBg} ${theme.primaryHover}`}
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>
                {lang === 'ta' ? 'கூடை' : 'Bulk Cart'} ({wholesalePacksCount})
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 max-w-6xl w-full mx-auto px-6 py-8 space-y-8">
        {/* VIEW 1: WHOLESALE E-COMMERCE SHOP */}
        {distPage === 'shop' && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className={`rounded-xl p-4 text-white bg-gradient-to-br ${theme.gradientHero}`}>
                <p className="text-xs opacity-90">{t.distRevenueBrought}</p>
                <p className="text-2xl font-bold font-mono tabular-nums mt-1">
                  ₹{distAnalytics.totalRevenueBrought.toLocaleString('en-IN')}
                </p>
                <p className="text-xs opacity-85 mt-1 truncate">{activeDist?.businessName}</p>
              </div>
              <div className="bg-white border border-zinc-200 rounded-xl p-4">
                <p className="text-xs text-zinc-500">
                  {lang === 'ta' ? 'கஸ்டமர் ரீடெய்ல் விற்பனை' : 'Customer Retail Sales'}
                </p>
                <p className="text-xl font-bold font-mono tabular-nums text-zinc-900 mt-1">
                  ₹{distAnalytics.retailRevenue.toLocaleString('en-IN')}
                </p>
                <p className="text-xs text-emerald-700 font-mono mt-1">
                  Profit: +₹{distAnalytics.retailProfit.toLocaleString('en-IN')}
                </p>
              </div>
              <div className="bg-white border border-zinc-200 rounded-xl p-4">
                <p className="text-xs text-zinc-500">
                  {lang === 'ta' ? 'சப்-டிஸ்ட்ரிபியூட்டர் விற்பனை' : 'Sub-Distributor Sales'}
                </p>
                <p className="text-xl font-bold font-mono tabular-nums text-zinc-900 mt-1">
                  ₹{distAnalytics.subDistRevenue.toLocaleString('en-IN')}
                </p>
                <p className="text-xs text-emerald-700 font-mono mt-1">
                  Margin: +₹{distAnalytics.subDistProfit.toLocaleString('en-IN')}
                </p>
              </div>
              <div className="bg-white border border-zinc-200 rounded-xl p-4">
                <p className="text-xs text-zinc-500">
                  {lang === 'ta' ? 'வர வேண்டிய கடன் பாக்கி' : 'Pending Credit Dues'}
                </p>
                <p className="text-xl font-bold font-mono tabular-nums text-amber-700 mt-1">
                  ₹{distAnalytics.pendingCreditAmount.toLocaleString('en-IN')}
                </p>
                <p className="text-xs text-zinc-500 font-mono mt-1">
                  {distAnalytics.pendingCreditOrders.length} open credit invoices
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4">
              <h2 className="text-xl font-semibold text-zinc-900 font-display">
                {lang === 'ta' ? 'ஹோல்சேல் மொத்த விற்பனை பட்டியல்' : 'Wholesale Factory Catalog'}
              </h2>
              <div className="flex items-center gap-1 p-1 bg-white border border-zinc-200 rounded-lg">
                {(
                  [
                    { id: 'all', label: lang === 'ta' ? 'அனைத்தும்' : 'All' },
                    { id: 'woody', label: lang === 'ta' ? 'சந்தனம்' : 'Woody' },
                    { id: 'floral', label: lang === 'ta' ? 'மலர்கள்' : 'Floral' },
                    { id: 'resin', label: lang === 'ta' ? 'சாம்பிராணி' : 'Resin' },
                  ] as const
                ).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCategory(c.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                      category === c.id ? `${theme.primaryBg} text-white` : 'text-zinc-600'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {filteredProducts.map((prod) => {
                const qty = wholesaleCart[prod.id] || 0;
                const margin = prod.retailPrice - prod.wholesalePrice;
                const marginPct = Math.round((margin / prod.retailPrice) * 100);
                return (
                  <div
                    key={prod.id}
                    className="bg-white border border-zinc-200 rounded-xl overflow-hidden flex flex-col justify-between"
                  >
                    <div className="aspect-[4/3] bg-[#EFECE6]">
                      <ProductVisual image={prod.image} alt={prod.nameEn} className="w-full h-full" />
                    </div>
                    <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                      <div>
                        <p className="text-[11px] font-mono text-zinc-500">
                          {prod.sku} · MOQ {prod.minWholesaleQty} · Factory Stock {prod.stockPacks}
                        </p>
                        <h3 className="text-sm font-semibold text-zinc-900 mt-1">
                          {lang === 'ta' ? prod.nameTa : prod.nameEn}
                        </h3>
                      </div>

                      <div className="grid grid-cols-3 gap-2 py-2.5 border-y border-zinc-100 text-xs">
                        <div>
                          <span className="text-zinc-500 block">{t.wholesalePriceLabel}</span>
                          <span className={`font-mono tabular-nums font-bold ${theme.primaryText}`}>
                            ₹{prod.wholesalePrice}
                          </span>
                        </div>
                        <div>
                          <span className="text-zinc-500 block">{t.retailPriceLabel}</span>
                          <span className="font-mono tabular-nums text-zinc-700">₹{prod.retailPrice}</span>
                        </div>
                        <div>
                          <span className="text-zinc-500 block">Margin</span>
                          <span className="font-mono tabular-nums text-emerald-700 font-semibold">
                            +₹{margin} ({marginPct}%)
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              setWholesaleCart((p) => ({
                                ...p,
                                [prod.id]: Math.max(0, (p[prod.id] || 0) - 25),
                              }))
                            }
                            className="px-2 py-1.5 text-xs font-mono border border-zinc-300 rounded-lg cursor-pointer"
                          >
                            -25
                          </button>
                          <span className="w-9 text-center text-xs font-mono font-bold tabular-nums">
                            {qty}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setWholesaleCart((p) => ({ ...p, [prod.id]: (p[prod.id] || 0) + 25 }))
                            }
                            className={`px-2 py-1.5 text-xs font-mono text-white rounded-lg cursor-pointer ${theme.primaryBg}`}
                          >
                            +25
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
          </>
        )}

        {/* VIEW 2: FACTORY WHOLESALE ORDERS TRACKING */}
        {distPage === 'orders' && (
          <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 pb-4">
              <div>
                <h2 className="text-lg font-semibold text-zinc-900 font-display flex items-center gap-2">
                  <Truck className={`w-5 h-5 ${theme.primaryText}`} />
                  {t.distOrdersTab}
                </h2>
                <p className="text-xs text-zinc-500 mt-0.5">
                  {lang === 'ta'
                    ? 'ஃபேக்டரியில் இருந்து வரும் மொத்த சரக்கு ஆர்டர்களை டிராக் செய்து ஸ்டாக் பெறப்பட்டதை உறுதிசெய்யவும்.'
                    : 'Track incoming wholesale shipments from the manufacturing factory and confirm warehouse receipt.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDistPage('shop')}
                className={`px-4 py-2 text-xs font-semibold text-white rounded-lg cursor-pointer ${theme.primaryBg}`}
              >
                + {lang === 'ta' ? 'புதிய ஹோல்சேல் ஆர்டர்' : 'New Wholesale Order'}
              </button>
            </div>

            {distAnalytics.factoryPurchases.length === 0 ? (
              <p className="text-sm text-zinc-500 py-8 text-center">No wholesale factory orders yet.</p>
            ) : (
              <div className="space-y-4">
                {distAnalytics.factoryPurchases.map((ord) => {
                  const stage = STAGE_META[ord.status];
                  return (
                    <div key={ord.id} className="border border-zinc-200 rounded-xl p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <span className={`text-sm font-mono font-bold ${theme.primaryText}`}>
                            Order #{ord.orderNumber} · {ord.trackingCode || `KS-TRK-${ord.orderNumber}`}
                          </span>
                          <p className="text-xs text-zinc-500 mt-0.5">
                            {ord.items
                              .map((i) => `${lang === 'ta' ? i.productNameTa : i.productNameEn} × ${i.qty}`)
                              .join(' · ')}
                          </p>
                        </div>
                        <div className="flex items-center gap-2.5">
                          <span className="text-sm font-mono font-bold tabular-nums text-zinc-900">
                            ₹{ord.totalAmount.toLocaleString('en-IN')}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleReorderFactoryOrder(ord)}
                            className="px-3 py-1.5 text-xs font-medium border border-zinc-300 rounded-lg hover:bg-zinc-50 flex items-center gap-1 cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" />
                            {t.reorder}
                          </button>
                          {ord.status !== 'home_delivered' && (
                            <button
                              type="button"
                              onClick={() => onUpdateOrderStage(ord.orderNumber, 'home_delivered')}
                              className="px-3 py-1.5 text-xs font-semibold bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 flex items-center gap-1 cursor-pointer"
                            >
                              <PackageCheck className="w-3.5 h-3.5" />
                              {lang === 'ta' ? 'ஸ்டாக் பெறப்பட்டது' : 'Mark Received'}
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex justify-between text-[11px] font-medium">
                          <span className="text-zinc-700">
                            {lang === 'ta' ? stage.ta : stage.en} · {ord.paymentMethod} ({ord.paymentStatus})
                          </span>
                          <span className="font-mono text-zinc-500">{stage.pct}%</span>
                        </div>
                        <div className="h-2 w-full bg-zinc-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full ${theme.primaryBg} transition-all`}
                            style={{ width: `${stage.pct}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* VIEW 3: SALES DESK */}
        {distPage === 'sales_desk' && (
          <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200 pb-4">
              <div>
                <h2 className="text-lg font-semibold text-zinc-900 font-display">{t.distSalesDeskTab}</h2>
                <p className="text-xs text-zinc-500 mt-1">
                  {lang === 'ta'
                    ? 'கஸ்டமர்களுக்கு ரீடெய்ல் விலையிலும், சப்-டிஸ்ட்ரிபியூட்டர்களுக்கு ஹோல்சேல் விலையிலும் விற்பனை பதிவு செய்யவும்.'
                    : 'Sell to Customers at Retail price or Sub-Distributors at Wholesale price with live profit calculation.'}
                </p>
              </div>
              <div className="flex items-center gap-1 p-1 bg-zinc-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => {
                    setSaleTarget('customer_retail');
                    setSalePaymentMode('UPI');
                    setSaleBuyerName('Sri Ganesh Pooja Stores');
                  }}
                  className={`px-3 py-2 text-xs font-medium rounded-md cursor-pointer ${
                    saleTarget === 'customer_retail' ? `${theme.primaryBg} text-white` : 'text-zinc-700'
                  }`}
                >
                  {t.sellToCustomer}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSaleTarget('subdist_wholesale');
                    setSalePaymentMode('Credit 15 Days');
                    setSaleBuyerName('Theni Pandian Pooja Wholesale');
                  }}
                  className={`px-3 py-2 text-xs font-medium rounded-md cursor-pointer ${
                    saleTarget === 'subdist_wholesale' ? `${theme.primaryBg} text-white` : 'text-zinc-700'
                  }`}
                >
                  {t.sellToDistributor}
                </button>
              </div>
            </div>

            {lastCreatedInvoice && (
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-300 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-emerald-900 font-medium">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                  <span>
                    Invoice #{lastCreatedInvoice.orderNumber} recorded for {lastCreatedInvoice.buyerName} · ₹
                    {lastCreatedInvoice.totalAmount.toLocaleString('en-IN')} ({lastCreatedInvoice.paymentMethod})
                  </span>
                </div>
                <div className="flex items-center gap-2 no-print">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="px-3 py-1.5 text-xs font-semibold bg-white border border-emerald-300 rounded-lg flex items-center gap-1 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Print Bill
                  </button>
                  <button
                    type="button"
                    onClick={() => setLastCreatedInvoice(null)}
                    className="text-xs text-emerald-800 underline cursor-pointer"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            )}

            <form onSubmit={handleRecordDistributorSale} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 space-y-3">
                {activeProducts.map((prod) => {
                  const rate = saleTarget === 'customer_retail' ? prod.retailPrice : prod.wholesalePrice;
                  const qty = saleItems[prod.id] || 0;
                  return (
                    <div
                      key={prod.id}
                      className="flex items-center justify-between gap-3 p-3 border border-zinc-200 rounded-lg"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-zinc-900 truncate">
                          {lang === 'ta' ? prod.nameTa : prod.nameEn}
                        </p>
                        <p className="text-xs text-zinc-500 font-mono tabular-nums">
                          {saleTarget === 'customer_retail' ? 'Retail MRP' : 'Wholesale'}: ₹{rate}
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
                          className="w-20 px-2.5 py-1.5 text-sm font-mono tabular-nums border border-zinc-300 rounded-lg text-right"
                        />
                        <span className="w-24 text-right text-sm font-mono tabular-nums font-semibold">
                          ₹{(qty * rate).toLocaleString('en-IN')}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className={`lg:col-span-5 ${theme.softBg} border ${theme.softBorder} rounded-xl p-5 space-y-3`}>
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-zinc-900">
                    {saleTarget === 'customer_retail' ? 'Customer Billing Details' : 'Sub-Distributor Details'}
                  </h4>
                </div>

                {/* Quick Pick Saved Buyer */}
                <div className="flex flex-wrap gap-1.5">
                  {SAVED_B2B_BUYERS.map((b) => (
                    <button
                      key={b.name}
                      type="button"
                      onClick={() => {
                        setSaleBuyerName(b.name);
                        setSaleBuyerPhone(b.phone);
                        setSaleBuyerAddress(b.address);
                        setSaleTarget(b.type);
                      }}
                      className="px-2 py-1 text-[11px] bg-white border border-zinc-200 rounded-md hover:border-zinc-400 cursor-pointer"
                    >
                      {b.name.split(' ').slice(0, 2).join(' ')}
                    </button>
                  ))}
                </div>

                <input
                  required
                  type="text"
                  value={saleBuyerName}
                  onChange={(e) => setSaleBuyerName(e.target.value)}
                  placeholder="Buyer Name"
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
                  placeholder="Address"
                  className="w-full px-3 py-2 text-xs border border-zinc-300 rounded-lg bg-white"
                />

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] text-zinc-600 block mb-1">Payment Mode</label>
                    <select
                      value={salePaymentMode}
                      onChange={(e) =>
                        setSalePaymentMode(
                          e.target.value as 'UPI' | 'Cash on Delivery' | 'Bank Transfer' | 'Credit 15 Days'
                        )
                      }
                      className="w-full px-2.5 py-2 text-xs border border-zinc-300 rounded-lg bg-white"
                    >
                      <option value="UPI">UPI</option>
                      <option value="Bank Transfer">Bank Transfer</option>
                      <option value="Cash on Delivery">Cash</option>
                      <option value="Credit 15 Days">Credit 15 Days</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] text-zinc-600 block mb-1">Trade Discount</label>
                    <select
                      value={saleDiscountPct}
                      onChange={(e) => setSaleDiscountPct(Number(e.target.value))}
                      className="w-full px-2.5 py-2 text-xs border border-zinc-300 rounded-lg bg-white"
                    >
                      <option value={0}>0% (Standard)</option>
                      <option value={5}>5% Trade Off</option>
                      <option value={10}>10% Bulk Off</option>
                    </select>
                  </div>
                </div>

                <div className="pt-3 border-t border-zinc-200 space-y-1 text-xs">
                  <div className="flex justify-between text-zinc-600">
                    <span>Estimated Net Profit</span>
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
                  className={`w-full py-2.5 text-white text-sm font-semibold rounded-lg cursor-pointer ${theme.primaryBg} ${theme.primaryHover}`}
                >
                  {submitting ? '...' : lang === 'ta' ? 'விற்பனை பில் உருவாக்கு' : 'Confirm Sale Invoice'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* VIEW 4: WAREHOUSE STOCK INVENTORY & CREDIT 15-DAY LEDGER */}
        {distPage === 'inventory' && (
          <div className="space-y-6">
            <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-semibold text-zinc-900 font-display">
                    {lang === 'ta' ? 'டிஸ்ட்ரிபியூட்டர் குடோன் கையிருப்பு' : 'My Warehouse Stock Inventory'}
                  </h2>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    {lang === 'ta'
                      ? 'குறைவான கையிருப்பு உள்ள பொருட்களை உடனே ஃபேக்டரியில் ஆர்டர் செய்யலாம்.'
                      : 'Live stock on hand calculated from Factory Wholesale orders minus Sales Desk invoices.'}
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-zinc-200 text-zinc-500">
                      <th className="py-2 font-medium">Product</th>
                      <th className="py-2 font-medium text-right">Factory Bought</th>
                      <th className="py-2 font-medium text-right">Sold Outbound</th>
                      <th className="py-2 font-medium text-right">On Hand</th>
                      <th className="py-2 font-medium text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {distAnalytics.skuInventory.map(({ prod, bought, sold, onHand }) => (
                      <tr key={prod.id}>
                        <td className="py-3 font-medium text-zinc-900">
                          {lang === 'ta' ? prod.nameTa : prod.nameEn}{' '}
                          <span className="text-zinc-400 font-mono">({prod.sku})</span>
                        </td>
                        <td className="py-3 text-right font-mono tabular-nums">{bought}</td>
                        <td className="py-3 text-right font-mono tabular-nums">{sold}</td>
                        <td
                          className={`py-3 text-right font-mono tabular-nums font-bold ${
                            onHand < 50 ? 'text-rose-700' : 'text-emerald-700'
                          }`}
                        >
                          {onHand} packs
                        </td>
                        <td className="py-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setWholesaleCart((prev) => ({ ...prev, [prod.id]: (prev[prod.id] || 0) + 50 }));
                              setCartOpen(true);
                            }}
                            className={`px-3 py-1 text-[11px] font-semibold text-white rounded-md cursor-pointer ${theme.primaryBg}`}
                          >
                            Restock +50
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Credit 15 Days & Pending Payments Ledger */}
            <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-semibold text-zinc-900 font-display">
                    {lang === 'ta' ? 'கடன் வசூல் கணக்கு (Credit 15 Days)' : 'Credit & Pending Payment Ledger'}
                  </h3>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    {lang === 'ta'
                      ? 'சப்-டிஸ்ட்ரிபியூட்டர் மற்றும் கஸ்டமர் பாக்கித் தொகைகள்.'
                      : 'Collect outstanding 15-day credit or COD payments from buyers.'}
                  </p>
                </div>
                <span className="text-sm font-mono font-bold text-amber-700">
                  Due: ₹{distAnalytics.pendingCreditAmount.toLocaleString('en-IN')}
                </span>
              </div>

              {distAnalytics.pendingCreditOrders.length === 0 ? (
                <p className="text-xs text-emerald-700 font-medium py-4">
                  {lang === 'ta' ? 'அனைத்து கடன் பில்களும் வசூலிக்கப்பட்டுவிட்டன!' : 'All distributor invoices are settled!'}
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-zinc-200 text-zinc-500">
                        <th className="py-2 font-medium">Order #</th>
                        <th className="py-2 font-medium">Buyer</th>
                        <th className="py-2 font-medium">Terms</th>
                        <th className="py-2 font-medium text-right">Amount ₹</th>
                        <th className="py-2 font-medium text-right">Collect</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {distAnalytics.pendingCreditOrders.map((ord) => (
                        <tr key={ord.id}>
                          <td className="py-2.5 font-mono font-semibold">#{ord.orderNumber}</td>
                          <td className="py-2.5">{ord.buyerName}</td>
                          <td className="py-2.5 text-amber-700 font-medium">{ord.paymentMethod}</td>
                          <td className="py-2.5 text-right font-mono font-bold tabular-nums">
                            ₹{ord.totalAmount.toLocaleString('en-IN')}
                          </td>
                          <td className="py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => onMarkOrderPaid(ord.orderNumber)}
                              className="px-3 py-1 text-[11px] font-semibold bg-emerald-700 text-white rounded-md hover:bg-emerald-800 cursor-pointer"
                            >
                              {lang === 'ta' ? 'பணம் பெறப்பட்டது' : 'Mark Paid'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* VIEW 5: DISTRIBUTOR REVENUE & REPORTS */}
        {distPage === 'reports' && (
          <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200 pb-4">
              <div>
                <h2 className="text-lg font-semibold text-zinc-900 font-display">
                  {activeDist?.businessName} — {t.distReportsTab}
                </h2>
                <p className="text-xs text-zinc-500 mt-1">
                  {lang === 'ta'
                    ? 'டிஸ்ட்ரிபியூட்டர் கொண்டு வந்த மொத்த அமௌன்ட் மற்றும் விற்பனை விவரம்.'
                    : 'Total revenue brought by this distributor across Retail, Sub-Distributor, and Factory orders.'}
                </p>
              </div>
              <div className="flex items-center gap-2 no-print">
                <button
                  type="button"
                  onClick={handleExportDistCsv}
                  className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white rounded-lg cursor-pointer ${theme.primaryBg}`}
                >
                  <Download className="w-3.5 h-3.5" />
                  {t.exportCsv}
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-zinc-300 rounded-lg cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  {t.printReport}
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-zinc-200 text-zinc-500">
                    <th className="py-2 font-medium">Distributor</th>
                    <th className="py-2 font-medium text-right">Factory Orders ₹</th>
                    <th className="py-2 font-medium text-right">Retail Sales ₹</th>
                    <th className="py-2 font-medium text-right">Sub-Dist Sales ₹</th>
                    <th className="py-2 font-medium text-right">Total Brought ₹</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {distAnalytics.allDistributorStats.map((d) => (
                    <tr key={d.id} className={d.id === activeDistId ? `${theme.softBg} font-semibold` : ''}>
                      <td className="py-2.5">
                        {d.name} <span className="text-zinc-500 font-normal">· {d.city}</span>
                      </td>
                      <td className="py-2.5 text-right font-mono tabular-nums">
                        ₹{d.factoryBuys.toLocaleString('en-IN')}
                      </td>
                      <td className="py-2.5 text-right font-mono tabular-nums">
                        ₹{d.retailOut.toLocaleString('en-IN')}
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
        )}

        {/* VIEW 6: DISTRIBUTOR PROFILE & PAYMENT DETAILS */}
        {distPage === 'profile' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 bg-white border border-zinc-200 rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-zinc-100 pb-4">
                <div className="flex items-center gap-3">
                  <div className={`w-11 h-11 rounded-full ${theme.primaryBg} text-white flex items-center justify-center font-bold`}>
                    {(activeDist?.businessName || 'D').charAt(0)}
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-zinc-900">{activeDist?.businessName}</h2>
                    <p className="text-xs text-zinc-500">{activeDist?.name} · {activeDist?.email}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (!activeDist) return;
                      setProfileDraft({
                        businessName: activeDist.businessName || '',
                        name: activeDist.name,
                        phone: activeDist.phone,
                        city: activeDist.city,
                        address: activeDist.address,
                      });
                      setEditingProfile((v) => !v);
                    }}
                    className="px-3 py-1.5 text-xs font-semibold border border-zinc-300 rounded-lg hover:bg-zinc-50 cursor-pointer"
                  >
                    {editingProfile ? (lang === 'ta' ? 'ரத்து' : 'Cancel') : lang === 'ta' ? 'திருத்து' : 'Edit'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAuthModalOpen(true)}
                    className={`px-3 py-1.5 text-xs font-semibold text-white rounded-lg cursor-pointer ${theme.primaryBg}`}
                  >
                    {t.signIn} / {t.signUp}
                  </button>
                </div>
              </div>

              {profileSavedMsg && (
                <p className="text-xs text-emerald-700 font-medium">
                  {lang === 'ta' ? 'ஏஜென்சி விவரங்கள் சேமிக்கப்பட்டன.' : 'Partner profile updated.'}
                </p>
              )}

              {editingProfile ? (
                <form onSubmit={handleSaveProfile} className="space-y-3 text-xs">
                  <input
                    required
                    value={profileDraft.businessName}
                    onChange={(e) => setProfileDraft((p) => ({ ...p, businessName: e.target.value }))}
                    placeholder="Business Name"
                    className="w-full px-3 py-2 border border-zinc-300 rounded-lg"
                  />
                  <div className="grid grid-cols-2 gap-2">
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
                  <button
                    type="submit"
                    className={`px-4 py-2 text-xs font-semibold text-white rounded-lg cursor-pointer ${theme.primaryBg}`}
                  >
                    {lang === 'ta' ? 'சேமி' : 'Save Details'}
                  </button>
                </form>
              ) : (
                <div className="space-y-2 text-xs text-zinc-700">
                  <div className="flex items-center gap-2">
                    <User className="w-4 h-4 text-zinc-400" />
                    <span>{activeDist?.phone} · {activeDist?.city}</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <MapPin className="w-4 h-4 text-zinc-400 shrink-0 mt-0.5" />
                    <span>{activeDist?.address}</span>
                  </div>
                </div>
              )}
            </div>

            <div className="lg:col-span-6 bg-white border border-zinc-200 rounded-xl p-6 space-y-4">
              <h3 className="text-base font-bold text-zinc-900 font-display">{t.paymentDetails}</h3>
              <div className="space-y-3 text-xs">
                <div className="p-3 rounded-lg border border-zinc-200 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CreditCard className={`w-4 h-4 ${theme.primaryText}`} />
                    <span className="font-semibold">GSTIN</span>
                  </div>
                  <input
                    type="text"
                    value={gstNumber}
                    onChange={(e) => setGstNumber(e.target.value)}
                    className="px-2.5 py-1 border border-zinc-300 rounded font-mono w-44"
                  />
                </div>
                <div className="p-3 rounded-lg border border-zinc-200 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Building2 className={`w-4 h-4 ${theme.primaryText}`} />
                    <span className="font-semibold">Bank Account</span>
                  </div>
                  <input
                    type="text"
                    value={bankAccount}
                    onChange={(e) => setBankAccount(e.target.value)}
                    className="px-2.5 py-1 border border-zinc-300 rounded font-mono w-48"
                  />
                </div>
                <div className="p-3 rounded-lg border border-zinc-200 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Wallet className={`w-4 h-4 ${theme.primaryText}`} />
                    <span className="font-semibold">Business UPI</span>
                  </div>
                  <input
                    type="text"
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    className="px-2.5 py-1 border border-zinc-300 rounded font-mono w-44"
                  />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Wholesale Bulk Cart Drawer */}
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
                wholesaleEntries.map(({ prod, qty, total }) => (
                  <div key={prod.id} className="flex items-center justify-between pb-3 border-b border-zinc-100 text-xs">
                    <div>
                      <p className="font-semibold text-zinc-900">{lang === 'ta' ? prod.nameTa : prod.nameEn}</p>
                      <p className="font-mono text-zinc-500 mt-0.5">
                        ₹{prod.wholesalePrice} × {qty} packs
                      </p>
                    </div>
                    <span className="font-mono font-bold tabular-nums text-zinc-900">
                      ₹{total.toLocaleString('en-IN')}
                    </span>
                  </div>
                ))
              )}
            </div>
            {wholesaleEntries.length > 0 && (
              <div className="p-6 border-t border-zinc-200 bg-[#F8F7F4] space-y-4">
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
                </div>
                <div className="flex justify-between items-center pt-2 border-t border-zinc-200">
                  <span className="text-sm font-medium text-zinc-700">Wholesale Total</span>
                  <span className={`text-xl font-bold font-mono tabular-nums ${theme.primaryText}`}>
                    ₹{wholesaleTotal.toLocaleString('en-IN')}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handlePlaceWholesaleOrder}
                  className={`w-full py-3 text-white text-sm font-semibold rounded-lg cursor-pointer ${theme.primaryBg} ${theme.primaryHover}`}
                >
                  {submitting ? '...' : t.checkout}
                </button>
              </div>
            )}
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
    gstNumber: string;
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
      gstNumber: string;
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
              {lang === 'ta' ? 'உள்நுழைக (Sign In)' : 'Sign In'}
            </button>
            <button
              type="button"
              onClick={() => setAuthMode('signup')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                authMode === 'signup' ? `${theme.primaryBg} text-white` : 'text-zinc-600'
              }`}
            >
              {lang === 'ta' ? 'புதிய பதிவு (Register)' : 'Register Request'}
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
                placeholder={lang === 'ta' ? 'மொபைல் எண் அல்லது மின்னஞ்சல்' : 'Phone or Email'}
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
                {lang === 'ta' ? 'சரிபார்த்து உள்நுழைக' : 'Sign In'}
              </button>
            </form>

            <div className="pt-3 border-t border-zinc-100 space-y-2">
              <p className="text-xs font-medium text-zinc-700">
                {lang === 'ta' ? 'சரிபார்க்கப்பட்ட டிஸ்ட்ரிபியூட்டர்கள்:' : 'Verified Distributor Partners (Quick Demo):'}
              </p>
              <div className="space-y-1.5 max-h-32 overflow-y-auto">
                {approvedDistributors.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => onQuickSelect(d.id)}
                    className="w-full p-2.5 text-left border border-zinc-200 rounded-lg hover:bg-zinc-50 text-xs flex justify-between items-center cursor-pointer"
                  >
                    <span>
                      <span className="font-semibold text-zinc-900 block">{d.businessName || d.name}</span>
                      <span className="text-[11px] text-emerald-700">{t.verifiedLabel} · {d.phone}</span>
                    </span>
                    <span className="text-zinc-500">{d.city}</span>
                  </button>
                ))}
              </div>
            </div>

            {pendingDistributors.length > 0 && (
              <div className="pt-2 border-t border-zinc-100 space-y-1.5">
                <p className="text-[11px] font-medium text-indigo-700">
                  {t.pendingApproval} ({pendingDistributors.length}):
                </p>
                {pendingDistributors.map((d) => (
                  <div
                    key={d.id}
                    className="p-2 bg-indigo-50/70 border border-indigo-200 rounded-lg text-[11px] flex justify-between items-center text-indigo-900"
                  >
                    <span className="font-medium truncate">
                      {d.businessName || d.name} · {d.phone}
                    </span>
                    <span className="shrink-0 font-semibold">{lang === 'ta' ? 'நிலுவை' : 'Pending'}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={onSignUp} className="space-y-2.5">
            <p className="text-[11px] text-zinc-500">
              {lang === 'ta'
                ? 'ஏஜென்சி & GST விவரங்களைப் பதிவு செய்யவும். சூப்பர் அட்மின் சரிபார்த்து ஏற்றுக்கொண்ட பின் உள்நுழையலாம்.'
                : 'Submit agency & GST details. Once Super Admin verifies & accepts your profile, you can sign in.'}
            </p>
            <input
              required
              type="text"
              placeholder={lang === 'ta' ? 'ஏஜென்சி பெயர் *' : 'Agency / Business Name *'}
              value={signUpForm.businessName}
              onChange={(e) => setSignUpForm((p) => ({ ...p, businessName: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                required
                type="text"
                placeholder={lang === 'ta' ? 'உரிமையாளர் பெயர் *' : 'Contact Person *'}
                value={signUpForm.name}
                onChange={(e) => setSignUpForm((p) => ({ ...p, name: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg"
              />
              <input
                type="text"
                placeholder="GSTIN (Optional)"
                value={signUpForm.gstNumber}
                onChange={(e) => setSignUpForm((p) => ({ ...p, gstNumber: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg font-mono"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                required
                type="tel"
                placeholder={lang === 'ta' ? 'மொபைல் எண் *' : 'Phone *'}
                value={signUpForm.phone}
                onChange={(e) => setSignUpForm((p) => ({ ...p, phone: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg"
              />
              <input
                type="email"
                placeholder={lang === 'ta' ? 'மின்னஞ்சல்' : 'Email'}
                value={signUpForm.email}
                onChange={(e) => setSignUpForm((p) => ({ ...p, email: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder={lang === 'ta' ? 'நகரம்' : 'City'}
                value={signUpForm.city}
                onChange={(e) => setSignUpForm((p) => ({ ...p, city: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg"
              />
              <input
                required
                minLength={4}
                type="password"
                placeholder={lang === 'ta' ? 'கடவுச்சொல் *' : 'Password *'}
                value={signUpForm.password}
                onChange={(e) => setSignUpForm((p) => ({ ...p, password: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg"
              />
            </div>
            <textarea
              rows={2}
              placeholder={lang === 'ta' ? 'முகவரி' : 'Address'}
              value={signUpForm.address}
              onChange={(e) => setSignUpForm((p) => ({ ...p, address: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg"
            />
            <button
              type="submit"
              className={`w-full py-2.5 text-xs font-semibold text-white rounded-lg cursor-pointer ${theme.primaryBg}`}
            >
              {lang === 'ta' ? 'சரிபார்ப்புக்கு பதிவு அனுப்பு' : 'Submit Partner Request'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
