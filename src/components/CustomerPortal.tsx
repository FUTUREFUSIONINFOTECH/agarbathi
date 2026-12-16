import { useMemo, useRef, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  ChevronRight,
  Grid,
  Heart,
  Home,
  LogIn,
  MapPin,
  Minus,
  Package,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Search,
  ShoppingBag,
  Sparkles,
  Tag,
  Trash2,
  Truck,
  User,
  X,
} from 'lucide-react';
import type {
  CategoryItem,
  Language,
  OfferCoupon,
  Order,
  Product,
  SavedAddress,
  UserAccount,
  ViewMode,
} from '../types.ts';
import type { AppTheme } from '../themes.ts';
import { COPY } from '../i18n.ts';
import { APP_NAME_EN } from '../data/seedData.ts';
import { HERO_BANNER_SRC } from '../assets/media.ts';
import { ProductVisual } from './ProductVisual.tsx';
import { BrandLogo } from './BrandLogo.tsx';

interface CustomerPortalProps {
  products: Product[];
  categories: CategoryItem[];
  offers: OfferCoupon[];
  users: UserAccount[];
  orders: Order[];
  lang: Language;
  viewMode: ViewMode;
  theme: AppTheme;
  onPlaceOrder: (payload: {
    channel: 'manufacturer_to_customer';
    buyerRole: 'customer';
    buyerId: string;
    buyerName: string;
    buyerPhone: string;
    deliveryAddress: string;
    sellerName: string;
    pricingTier: 'retail';
    items: { productId: string; qty: number }[];
    paymentMethod: 'UPI' | 'Cash on Delivery';
    couponCode?: string;
    discountAmount?: number;
  }) => Promise<Order | null>;
  onRegisterUser: (payload: {
    name: string;
    phone: string;
    email: string;
    city: string;
    address: string;
    password?: string;
    role: 'customer';
    source?: 'self' | 'super_admin';
  }) => Promise<{ user?: UserAccount; error?: string }>;
  onLoginUser: (payload: {
    identifier?: string;
    password?: string;
    role: 'customer';
    demoQuickLogin?: boolean;
    userId?: string;
  }) => Promise<{ user?: UserAccount; token?: string; error?: string; message?: string }>;
  onUpdateUser: (
    id: string,
    payload: Partial<Pick<UserAccount, 'name' | 'phone' | 'email' | 'city' | 'address' | 'addresses'>>
  ) => Promise<UserAccount | null>;
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  cart: Record<string, number>;
  setCart: React.Dispatch<React.SetStateAction<Record<string, number>>>;
}

type SortBy = 'featured' | 'price_asc' | 'price_desc';
type StorePage = 'home' | 'categories' | 'orders' | 'profile';
type MobileTab = 'home' | 'categories' | 'orders' | 'cart' | 'profile';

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
  if (product.categoryId) {
    return product.categoryId === selectedCatId;
  }
  const cat = categories.find((c) => c.id === selectedCatId);
  if (!cat) return false;
  return inferCategorySlug(product) === cat.slug;
}

const STAGE_LABELS: Record<Order['status'], { ta: string; en: string; pct: number }> = {
  order_placed: { ta: 'ஆர்டர் உறுதிசெய்யப்பட்டது', en: 'Order Confirmed', pct: 20 },
  manufacturing_qc: { ta: 'தயாரிப்பு & தரச் சோதனை', en: 'Manufacturing & QC', pct: 40 },
  packed: { ta: 'பேக்கிங் முடிந்தது', en: 'Packed & Sealed', pct: 65 },
  out_for_delivery: { ta: 'டெலிவரிக்கு அனுப்பப்பட்டது', en: 'Out for Delivery', pct: 85 },
  home_delivered: { ta: 'வீட்டிற்கு டெலிவரி செய்யப்பட்டது', en: 'Home Delivered', pct: 100 },
};

function computeOfferDiscount(
  code: string,
  subtotal: number,
  customerOffers: OfferCoupon[]
): { valid: boolean; amount: number; label: string; reason?: string } {
  const normalized = code.trim().toUpperCase();
  if (!normalized) return { valid: false, amount: 0, label: '' };
  const offer = customerOffers.find((o) => o.code.toUpperCase() === normalized);
  if (!offer) {
    return { valid: false, amount: 0, label: '', reason: 'Invalid coupon code' };
  }
  if (subtotal < offer.minOrderAmount) {
    return {
      valid: false,
      amount: 0,
      label: '',
      reason: `Minimum order ₹${offer.minOrderAmount} required for ${offer.code}`,
    };
  }
  const amount =
    offer.discountType === 'percent'
      ? Math.round((subtotal * offer.discountValue) / 100)
      : Math.min(subtotal, offer.discountValue);
  const label =
    offer.discountType === 'percent'
      ? `${offer.discountValue}% OFF (${offer.code})`
      : `₹${offer.discountValue} OFF (${offer.code})`;
  return { valid: true, amount, label };
}

export function CustomerPortal({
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
  cartOpen,
  setCartOpen,
  cart,
  setCart,
}: CustomerPortalProps) {
  const t = COPY[lang];
  const customers = users.filter((u) => u.role === 'customer');

  const [activeCustomerId, setActiveCustomerId] = useState<string>(customers[0]?.id || 'cust-1');
  const [, setSessionToken] = useState<string | null>(null);
  const activeCustomer = customers.find((c) => c.id === activeCustomerId) || customers[0];

  const [storePage, setStorePage] = useState<StorePage>('home');
  const [mobileTab, setMobileTab] = useState<MobileTab>('home');
  const [searchQuery, setSearchQuery] = useState('');
  const [category, setCategory] = useState<string>('all');
  const [wishlistOnly, setWishlistOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortBy>('featured');
  const [wishlist, setWishlist] = useState<Record<string, boolean>>({});
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [readNotifIds, setReadNotifIds] = useState<Record<string, boolean>>({});

  const webCatProductsRef = useRef<HTMLDivElement | null>(null);
  const mobileCatProductsRef = useRef<HTMLDivElement | null>(null);

  // Order Tracking Logic State
  const [trackInput, setTrackInput] = useState('');
  const [trackedOrderNumber, setTrackedOrderNumber] = useState<number | null>(null);
  const [trackNotFound, setTrackNotFound] = useState(false);

  // Coupon & Checkout State
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState('');
  const [couponErrorMsg, setCouponErrorMsg] = useState<string | null>(null);

  // Editable Profile & Saved Addresses State
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileDraft, setProfileDraft] = useState({
    name: '',
    email: '',
    phone: '',
    city: '',
    address: '',
  });
  const [profileSavedMsg, setProfileSavedMsg] = useState(false);
  const [selectedAddressId, setSelectedAddressId] = useState<string>('');
  const [showAddAddrForm, setShowAddAddrForm] = useState(false);
  const [showCartAddAddr, setShowCartAddAddr] = useState(false);
  const [addrForm, setAddrForm] = useState({
    label: 'Home',
    recipientName: '',
    phone: '',
    addressLine: '',
    city: '',
    pincode: '',
    isDefault: true,
  });

  // Auth Modal
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [signUpForm, setSignUpForm] = useState({
    name: '',
    phone: '',
    email: '',
    city: '',
    address: '',
    password: '',
  });
  const [signInPhone, setSignInPhone] = useState('');
  const [signInPassword, setSignInPassword] = useState('');
  const [authStatusMsg, setAuthStatusMsg] = useState<{
    type: 'error' | 'pending' | 'success';
    text: string;
  } | null>(null);

  // Payment Selection State (used at Checkout)
  const [paymentMethod, setPaymentMethod] = useState<'UPI' | 'Card' | 'Cash on Delivery'>('UPI');
  const [upiId, setUpiId] = useState('karthik@okaxis');
  const [cardLast4] = useState('4821');
  const [placingOrder, setPlacingOrder] = useState(false);
  const [lastOrderBanner, setLastOrderBanner] = useState<number | null>(null);

  const activeProducts = products.filter((p) => p.active);
  const activeCategories = categories.filter((c) => c.active);
  const customerOffers = useMemo(
    () => offers.filter((o) => o.active && (o.audience === 'customer' || o.audience === 'all')),
    [offers]
  );

  const categoryGridItems = useMemo(() => {
    const dynamicCards = activeCategories.map((cat) => {
      const count = activeProducts.filter((p) => matchesProductCategory(p, cat.id, activeCategories)).length;
      return {
        id: cat.id,
        titleTa: cat.nameTa,
        titleEn: cat.nameEn,
        subTa: cat.descriptionTa || `${count} வகைகள்`,
        subEn: cat.descriptionEn || `${count} blends`,
        image: cat.image,
        count,
      };
    });
    return [
      {
        id: 'all',
        titleTa: 'அனைத்து ஊதுபத்திகள்',
        titleEn: 'All Fragrances',
        subTa: 'முழு நறுமணத் தொகுப்பு',
        subEn: 'Complete pooja collection',
        image: HERO_BANNER_SRC,
        count: activeProducts.length,
      },
      ...dynamicCards,
    ];
  }, [activeCategories, activeProducts]);

  const homeProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = activeProducts.filter((p) => {
      const matchesWish = !wishlistOnly || !!wishlist[p.id];
      const matchesQ =
        !q ||
        p.nameEn.toLowerCase().includes(q) ||
        p.nameTa.toLowerCase().includes(q) ||
        p.scentEn.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q);
      return matchesWish && matchesQ;
    });
    if (sortBy === 'price_asc') return [...list].sort((a, b) => a.retailPrice - b.retailPrice);
    if (sortBy === 'price_desc') return [...list].sort((a, b) => b.retailPrice - a.retailPrice);
    return list;
  }, [activeProducts, searchQuery, sortBy, wishlist, wishlistOnly]);

  const filteredProducts = useMemo(() => {
    const list = activeProducts.filter((p) => {
      const matchesCat =
        category === 'all'
          ? true
          : category === 'wishlist'
            ? !!wishlist[p.id]
            : matchesProductCategory(p, category, activeCategories);
      const q = searchQuery.trim().toLowerCase();
      const matchesQ =
        !q ||
        p.nameEn.toLowerCase().includes(q) ||
        p.nameTa.toLowerCase().includes(q) ||
        p.scentEn.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q);
      return matchesCat && matchesQ;
    });
    if (sortBy === 'price_asc') return [...list].sort((a, b) => a.retailPrice - b.retailPrice);
    if (sortBy === 'price_desc') return [...list].sort((a, b) => b.retailPrice - a.retailPrice);
    return list;
  }, [activeProducts, activeCategories, category, searchQuery, sortBy, wishlist]);

  const cartItems = Object.entries(cart)
    .map(([productId, qty]) => {
      const prod = activeProducts.find((p) => p.id === productId);
      if (!prod || qty <= 0) return null;
      return { product: prod, qty, lineTotal: prod.retailPrice * qty };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const cartSubtotal = cartItems.reduce((s, i) => s + i.lineTotal, 0);
  const couponInfo = computeOfferDiscount(appliedCoupon, cartSubtotal, customerOffers);
  const cartTotal = Math.max(0, cartSubtotal - couponInfo.amount);
  const cartCount = cartItems.reduce((s, i) => s + i.qty, 0);

  const customerAddresses: SavedAddress[] = useMemo(() => {
    if (!activeCustomer) return [];
    if (Array.isArray(activeCustomer.addresses) && activeCustomer.addresses.length > 0) {
      return activeCustomer.addresses;
    }
    return [
      {
        id: `addr-${activeCustomer.id}-primary`,
        label: 'Home',
        recipientName: activeCustomer.name,
        phone: activeCustomer.phone,
        addressLine: activeCustomer.address || activeCustomer.city || 'Tamil Nadu',
        city: activeCustomer.city || 'Tamil Nadu',
        pincode: '',
        isDefault: true,
      },
    ];
  }, [activeCustomer]);

  const activeDeliveryAddress: SavedAddress | undefined =
    customerAddresses.find((a) => a.id === selectedAddressId) ||
    customerAddresses.find((a) => a.isDefault) ||
    customerAddresses[0];

  const customerOrders = orders.filter(
    (o) =>
      (o.channel === 'manufacturer_to_customer' ||
        o.channel === 'subdistributor_to_customer' ||
        o.channel === 'distributor_to_customer') &&
      (o.buyerId === activeCustomerId || o.buyerName === activeCustomer?.name)
  );

  const customerNotifications = useMemo(() => {
    const items: {
      id: string;
      kind: 'order' | 'offer';
      title: string;
      subtitle: string;
      orderNumber?: number;
      couponCode?: string;
    }[] = [];

    customerOrders.slice(0, 4).forEach((ord) => {
      const st = STAGE_LABELS[ord.status];
      items.push({
        id: `ord-${ord.id}-${ord.status}`,
        kind: 'order',
        title: `Order #${ord.orderNumber} · ${lang === 'ta' ? st.ta : st.en}`,
        subtitle: `${ord.courierPartner || 'Pooja Express'} · ₹${ord.totalAmount.toLocaleString('en-IN')}`,
        orderNumber: ord.orderNumber,
      });
    });

    customerOffers.slice(0, 3).forEach((off) => {
      items.push({
        id: `off-${off.id}`,
        kind: 'offer',
        title: `${off.code} · ${
          off.discountType === 'percent' ? `${off.discountValue}% OFF` : `₹${off.discountValue} OFF`
        }`,
        subtitle:
          (lang === 'ta' ? off.titleTa : off.titleEn) +
          (off.minOrderAmount > 0 ? ` (Min ₹${off.minOrderAmount})` : ''),
        couponCode: off.code,
      });
    });

    return items;
  }, [customerOrders, customerOffers, lang]);

  const unreadNotifCount = customerNotifications.filter((n) => !readNotifIds[n.id]).length;

  const trackedOrder = useMemo(() => {
    const targetNo = trackedOrderNumber ?? customerOrders[0]?.orderNumber ?? null;
    if (targetNo === null) return null;
    return orders.find((o) => o.orderNumber === targetNo) || null;
  }, [trackedOrderNumber, customerOrders, orders]);

  const handleSelectCategory = (catId: string, scrollTarget: 'web' | 'mobile') => {
    setCategory(catId);
    setTimeout(() => {
      const target = scrollTarget === 'web' ? webCatProductsRef.current : mobileCatProductsRef.current;
      target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 40);
  };

  const handleTrackSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = Number(trackInput.replace(/[^0-9]/g, ''));
    if (!cleaned) return;
    const found = orders.find((o) => o.orderNumber === cleaned);
    if (found) {
      setTrackedOrderNumber(found.orderNumber);
      setTrackNotFound(false);
    } else {
      setTrackNotFound(true);
    }
  };

  const handleApplyCoupon = (codeOverride?: string) => {
    const code = (codeOverride ?? couponInput).trim().toUpperCase();
    setCouponInput(code);
    const res = computeOfferDiscount(code, cartSubtotal, customerOffers);
    if (res.valid) {
      setAppliedCoupon(code);
      setCouponErrorMsg(null);
    } else {
      setCouponErrorMsg(res.reason || 'Invalid coupon code');
    }
  };

  const handleAddToCart = (productId: string) => {
    setCart((prev) => ({ ...prev, [productId]: (prev[productId] || 0) + 1 }));
  };

  const handleReorder = (order: Order) => {
    setCart((prev) => {
      const next = { ...prev };
      for (const item of order.items) {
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

  const updateCartQty = (productId: string, delta: number) => {
    setCart((prev) => {
      const next = (prev[productId] || 0) + delta;
      if (next <= 0) {
        const copy = { ...prev };
        delete copy[productId];
        return copy;
      }
      return { ...prev, [productId]: next };
    });
  };

  const handleSignUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!signUpForm.name.trim() || !signUpForm.phone.trim() || signUpForm.password.trim().length < 4) {
      setAuthStatusMsg({
        type: 'error',
        text:
          lang === 'ta'
            ? 'பெயர், மொபைல் எண் மற்றும் குறைந்தது 4 எழுத்து கடவுச்சொல் அவசியம்.'
            : 'Name, phone, and a password (min 4 chars) are required.',
      });
      return;
    }
    const rawPassword = signUpForm.password;
    const res = await onRegisterUser({ ...signUpForm, role: 'customer', source: 'self' });
    if (res.error) {
      setAuthStatusMsg({ type: 'error', text: res.error });
      return;
    }
    if (res.user) {
      const loginRes = await onLoginUser({
        identifier: res.user.phone,
        password: rawPassword,
        role: 'customer',
      });
      setActiveCustomerId(loginRes.user?.id || res.user.id);
      if (loginRes.token) {
        setSessionToken(loginRes.token);
      }
      setSignUpForm({ name: '', phone: '', email: '', city: '', address: '', password: '' });
      setAuthStatusMsg(null);
      setAuthModalOpen(false);
    }
  };

  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthStatusMsg(null);
    const res = await onLoginUser({
      identifier: signInPhone,
      password: signInPassword,
      role: 'customer',
    });
    if (res.user && res.token) {
      setActiveCustomerId(res.user.id);
      setSessionToken(res.token);
      setSignInPassword('');
      setAuthStatusMsg(null);
      setAuthModalOpen(false);
    } else {
      setAuthStatusMsg({
        type: 'error',
        text: res.message || (lang === 'ta' ? 'உள்நுழைவு தோல்வி.' : 'Invalid login details.'),
      });
    }
  };

  const handleQuickDemoSignIn = async (id: string) => {
    const res = await onLoginUser({ demoQuickLogin: true, userId: id, role: 'customer' });
    if (res.user && res.token) {
      setActiveCustomerId(res.user.id);
      setSessionToken(res.token);
      setAuthStatusMsg(null);
      setAuthModalOpen(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCustomer) return;
    await onUpdateUser(activeCustomer.id, profileDraft);
    setEditingProfile(false);
    setProfileSavedMsg(true);
    setTimeout(() => setProfileSavedMsg(false), 2500);
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCustomer || !addrForm.addressLine.trim() || !addrForm.city.trim()) return;
    const newId = `addr-${Date.now()}`;
    const newEntry: SavedAddress = {
      id: newId,
      label: addrForm.label.trim() || 'Home',
      recipientName: addrForm.recipientName.trim() || activeCustomer.name,
      phone: addrForm.phone.trim() || activeCustomer.phone,
      addressLine: addrForm.addressLine.trim(),
      city: addrForm.city.trim(),
      pincode: addrForm.pincode.trim(),
      isDefault: addrForm.isDefault || customerAddresses.length === 0,
    };
    const nextList = newEntry.isDefault
      ? [newEntry, ...customerAddresses.map((a) => ({ ...a, isDefault: false }))]
      : [...customerAddresses, newEntry];
    await onUpdateUser(activeCustomer.id, { addresses: nextList });
    setSelectedAddressId(newId);
    setShowAddAddrForm(false);
    setShowCartAddAddr(false);
    setAddrForm({
      label: 'Home',
      recipientName: '',
      phone: '',
      addressLine: '',
      city: '',
      pincode: '',
      isDefault: false,
    });
    setProfileSavedMsg(true);
    setTimeout(() => setProfileSavedMsg(false), 2500);
  };

  const handleSetDefaultAddress = async (addressId: string) => {
    if (!activeCustomer) return;
    const nextList = customerAddresses.map((a) => ({ ...a, isDefault: a.id === addressId }));
    await onUpdateUser(activeCustomer.id, { addresses: nextList });
    setSelectedAddressId(addressId);
  };

  const handleDeleteAddress = async (addressId: string) => {
    if (!activeCustomer || customerAddresses.length <= 1) return;
    const remaining = customerAddresses.filter((a) => a.id !== addressId);
    if (!remaining.some((a) => a.isDefault) && remaining[0]) {
      remaining[0] = { ...remaining[0], isDefault: true };
    }
    await onUpdateUser(activeCustomer.id, { addresses: remaining });
    if (selectedAddressId === addressId) {
      setSelectedAddressId(remaining[0]?.id || '');
    }
  };

  const handleCheckout = async () => {
    if (cartItems.length === 0 || !activeCustomer) return;
    setPlacingOrder(true);
    const chosenAddrText = activeDeliveryAddress
      ? [
          activeDeliveryAddress.addressLine,
          activeDeliveryAddress.city,
          activeDeliveryAddress.pincode,
        ]
          .filter(Boolean)
          .join(', ')
      : activeCustomer.address;
    const created = await onPlaceOrder({
      channel: 'manufacturer_to_customer',
      buyerRole: 'customer',
      buyerId: activeCustomer.id,
      buyerName: activeDeliveryAddress?.recipientName || activeCustomer.name,
      buyerPhone: activeDeliveryAddress?.phone || activeCustomer.phone,
      deliveryAddress: chosenAddrText,
      sellerName: APP_NAME_EN,
      pricingTier: 'retail',
      items: cartItems.map((i) => ({ productId: i.product.id, qty: i.qty })),
      paymentMethod: paymentMethod === 'Cash on Delivery' ? 'Cash on Delivery' : 'UPI',
      couponCode: couponInfo.valid ? appliedCoupon : undefined,
      discountAmount: couponInfo.amount > 0 ? couponInfo.amount : undefined,
    });
    setPlacingOrder(false);
    if (created) {
      setCart({});
      setAppliedCoupon('');
      setCouponInput('');
      setCouponErrorMsg(null);
      setCartOpen(false);
      setLastOrderBanner(created.orderNumber);
      setTrackedOrderNumber(created.orderNumber);
      if (viewMode === 'mobile') {
        setMobileTab('orders');
      } else {
        setStorePage('orders');
      }
    }
  };

  const wishlistCount = Object.values(wishlist).filter(Boolean).length;
  const activeCategoryObj = categoryGridItems.find((c) => c.id === category);

  const markAllNotificationsRead = () => {
    const all: Record<string, boolean> = {};
    customerNotifications.forEach((n) => {
      all[n.id] = true;
    });
    setReadNotifIds(all);
  };

  const sharedModals = (
    <>
      {/* Quick View Product Modal */}
      {quickViewProduct && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-zinc-200 rounded-2xl max-w-xl w-full overflow-hidden grid grid-cols-1 sm:grid-cols-2 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="aspect-square bg-[#EFECE6]">
              <ProductVisual image={quickViewProduct.image} alt={quickViewProduct.nameEn} className="w-full h-full" />
            </div>
            <div className="p-6 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="flex justify-between items-start gap-2">
                  <span className="text-xs font-mono text-zinc-500">{quickViewProduct.sku} · 4.9 ★</span>
                  <button
                    type="button"
                    onClick={() => setQuickViewProduct(null)}
                    className="p-1 text-zinc-400 hover:text-zinc-900 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <h3 className="text-lg font-bold text-zinc-900 font-display">
                  {lang === 'ta' ? quickViewProduct.nameTa : quickViewProduct.nameEn}
                </h3>
                <p className="text-xs text-zinc-600">
                  {lang === 'ta' ? quickViewProduct.scentTa : quickViewProduct.scentEn}
                </p>
                <p className="text-xs text-zinc-500 pt-2">
                  {quickViewProduct.packWeight} · {quickViewProduct.sticksCount} sticks · {quickViewProduct.burnMinutes} mins burn
                </p>
                <p className="text-xs text-emerald-700 font-medium">
                  In Stock ({quickViewProduct.stockPacks} packs ready to ship)
                </p>
              </div>
              <div className="space-y-3 pt-4 border-t border-zinc-100">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-zinc-500">{t.retailPriceLabel}</span>
                  <span className={`text-xl font-bold font-mono tabular-nums ${theme.primaryText}`}>
                    ₹{quickViewProduct.retailPrice}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    handleAddToCart(quickViewProduct.id);
                    setQuickViewProduct(null);
                    if (viewMode === 'mobile') {
                      setMobileTab('cart');
                    } else {
                      setCartOpen(true);
                    }
                  }}
                  className={`w-full py-2.5 text-xs font-semibold text-white rounded-xl cursor-pointer ${theme.primaryBg}`}
                >
                  {t.addToCart}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Printable Invoice Modal */}
      {invoiceOrder && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-zinc-200 rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3 border-b border-zinc-200 pb-4">
              <BrandLogo
                size="lg"
                subText={`Order #${invoiceOrder.orderNumber} · Retail Tax Invoice`}
              />
              <button
                type="button"
                onClick={() => setInvoiceOrder(null)}
                className="p-1.5 text-zinc-500 hover:text-zinc-900 cursor-pointer no-print"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs bg-[#F8F7F4] p-3.5 rounded-xl border border-zinc-200">
              <div>
                <p className="text-zinc-500">Billed To</p>
                <p className="font-semibold text-zinc-900 mt-0.5">{invoiceOrder.buyerName}</p>
                <p className="text-zinc-600">{invoiceOrder.buyerPhone}</p>
                <p className="text-zinc-600 mt-0.5">{invoiceOrder.deliveryAddress}</p>
              </div>
              <div className="text-right">
                <p className="text-zinc-500">Tracking & Payment</p>
                <p className="font-mono font-semibold text-zinc-900 mt-0.5">
                  {invoiceOrder.trackingCode || `PP-TRK-${invoiceOrder.orderNumber}`}
                </p>
                <p className="text-zinc-600">{invoiceOrder.courierPartner || 'Pooja Express Logistics'}</p>
                <p className="text-zinc-700 font-medium mt-0.5">
                  {invoiceOrder.paymentMethod} · {invoiceOrder.paymentStatus}
                </p>
              </div>
            </div>
            <div className="space-y-2 text-xs">
              {invoiceOrder.items.map((item) => (
                <div key={item.productId} className="flex justify-between py-1.5 border-b border-zinc-100">
                  <span>
                    {lang === 'ta' ? item.productNameTa : item.productNameEn} × {item.qty} (@ ₹{item.unitPrice})
                  </span>
                  <span className="font-mono font-semibold tabular-nums">
                    ₹{item.lineTotal.toLocaleString('en-IN')}
                  </span>
                </div>
              ))}
              {invoiceOrder.discountAmount && invoiceOrder.discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700 font-medium">
                  <span>Coupon Discount ({invoiceOrder.couponCode})</span>
                  <span className="font-mono tabular-nums">-₹{invoiceOrder.discountAmount.toLocaleString('en-IN')}</span>
                </div>
              )}
              <div className="flex justify-between pt-2 text-sm font-bold text-zinc-900">
                <span>Grand Total</span>
                <span className={`font-mono tabular-nums ${theme.primaryText}`}>
                  ₹{invoiceOrder.totalAmount.toLocaleString('en-IN')}
                </span>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-zinc-200 no-print">
              <button
                type="button"
                onClick={() => window.print()}
                className={`px-4 py-2 text-xs font-semibold text-white rounded-lg flex items-center gap-1.5 cursor-pointer ${theme.primaryBg}`}
              >
                <Printer className="w-3.5 h-3.5" />
                {lang === 'ta' ? 'ரசீது பிரிண்ட்' : 'Print Invoice'}
              </button>
              <button
                type="button"
                onClick={() => setInvoiceOrder(null)}
                className="px-4 py-2 text-xs font-medium border border-zinc-300 rounded-lg cursor-pointer"
              >
                {lang === 'ta' ? 'மூடு' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Auth Modal */}
      {authModalOpen && (
        <CustomerAuthModal
          lang={lang}
          theme={theme}
          authMode={authMode}
          setAuthMode={(m) => {
            setAuthMode(m);
            setAuthStatusMsg(null);
          }}
          signInPhone={signInPhone}
          setSignInPhone={setSignInPhone}
          signInPassword={signInPassword}
          setSignInPassword={setSignInPassword}
          signUpForm={signUpForm}
          setSignUpForm={setSignUpForm}
          customers={customers}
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
  // MOBILE APP VIEW — NATIVE E-COMMERCE APP SHELL
  // Top bar: Brand + Notifications Bell + Cart (NO profile name at top)
  // Bottom bar: Home | Categories | Orders | Profile
  // ============================================================================
  if (viewMode === 'mobile') {
    return (
      <div className="py-6 px-4 flex justify-center items-start">
        <div className="w-full max-w-[395px] h-[780px] bg-[#F6F5F2] border-[9px] border-zinc-900 rounded-[44px] shadow-2xl overflow-hidden flex flex-col relative">
          {/* Native Mobile Top App Bar (54px + Status Strip) */}
          <div className="bg-white/95 backdrop-blur-md border-b border-zinc-200/80 text-zinc-900 shrink-0">
            <div className="px-6 pt-2.5 pb-1 flex items-center justify-between text-[11px] font-mono text-zinc-500">
              <span>9:41</span>
              <span className="w-16 h-3.5 bg-zinc-900 rounded-full" />
              <span>5G · 100%</span>
            </div>
            <div className="h-[52px] px-3.5 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setMobileTab('home')}
                className="min-w-0 text-left cursor-pointer"
              >
                <BrandLogo
                  size="sm"
                  textClassName="text-xs text-zinc-900"
                  subText={lang === 'ta' ? 'பூஜா நறுமண ஸ்டோர்' : 'Direct Pooja Store'}
                  subTextClassName="text-zinc-500"
                />
              </button>
              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setNotificationsOpen((v) => !v)}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center relative rounded-2xl hover:bg-zinc-100 text-zinc-800 cursor-pointer"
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
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center relative rounded-2xl hover:bg-zinc-100 text-zinc-800 cursor-pointer"
                  aria-label="Cart"
                >
                  <ShoppingBag className="w-5 h-5" />
                  {cartCount > 0 && (
                    <span className="absolute top-1.5 right-1.5 bg-zinc-900 text-white text-[9px] font-mono font-bold tabular-nums min-w-[16px] h-4 px-1 rounded-full flex items-center justify-center">
                      {cartCount}
                    </span>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Mobile Notification Drawer */}
          {notificationsOpen && (
            <div className="absolute inset-x-0 top-[82px] bottom-16 z-40 bg-black/40 backdrop-blur-xs flex flex-col">
              <div className="bg-white border-b border-zinc-200 rounded-b-3xl shadow-xl p-4 space-y-3 max-h-[82%] overflow-y-auto">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-zinc-900 font-display">
                      {lang === 'ta' ? 'அறிவிப்புகள்' : 'Notifications'}
                    </h3>
                    <p className="text-[11px] text-zinc-500">
                      {unreadNotifCount} {lang === 'ta' ? 'புதிய செய்திகள்' : 'unread updates'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {unreadNotifCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllNotificationsRead}
                        className={`text-[11px] font-semibold cursor-pointer ${theme.primaryText}`}
                      >
                        {lang === 'ta' ? 'அனைத்தும் படித்தது' : 'Mark all read'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setNotificationsOpen(false)}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-zinc-500 hover:bg-zinc-100 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {customerNotifications.length === 0 ? (
                  <p className="text-xs text-zinc-500 py-6 text-center">
                    {lang === 'ta' ? 'புதிய அறிவிப்புகள் இல்லை.' : 'You are all caught up.'}
                  </p>
                ) : (
                  <div className="divide-y divide-zinc-100">
                    {customerNotifications.map((n) => {
                      const read = !!readNotifIds[n.id];
                      return (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            setReadNotifIds((prev) => ({ ...prev, [n.id]: true }));
                            setNotificationsOpen(false);
                            if (n.orderNumber) {
                              setTrackedOrderNumber(n.orderNumber);
                              setMobileTab('orders');
                            } else if (n.couponCode) {
                              setCouponInput(n.couponCode);
                              setMobileTab('cart');
                            }
                          }}
                          className={`w-full py-3 px-2 text-left flex items-center justify-between gap-2 hover:bg-zinc-50 rounded-xl cursor-pointer ${
                            read ? 'opacity-65' : ''
                          }`}
                        >
                          <div className="min-w-0 space-y-0.5">
                            <p className="text-xs font-semibold text-zinc-900 truncate">{n.title}</p>
                            <p className="text-[11px] text-zinc-500 truncate">{n.subtitle}</p>
                          </div>
                          <ChevronRight className="w-4 h-4 text-zinc-400 shrink-0" />
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
              <div className="flex-1" onClick={() => setNotificationsOpen(false)} />
            </div>
          )}

          {/* Mobile Screen Body */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5 pb-20">
            {lastOrderBanner !== null && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-emerald-900">
                  {lang === 'ta'
                    ? `ஆர்டர் #${lastOrderBanner} உறுதிசெய்யப்பட்டது!`
                    : `Order #${lastOrderBanner} confirmed!`}
                </span>
                <button
                  type="button"
                  onClick={() => setLastOrderBanner(null)}
                  className="text-[11px] font-semibold underline text-emerald-800 cursor-pointer"
                >
                  OK
                </button>
              </div>
            )}

            {/* MOBILE HOME: SEARCH + EDITORIAL BANNER + PRODUCTS ONLY (NO CATEGORIES ON HOME) */}
            {mobileTab === 'home' && (
              <>
                <div className="relative">
                  <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={lang === 'ta' ? 'சந்தனம், மல்லிகை தேடவும்...' : 'Search sandalwood, jasmine, sambrani...'}
                    className="w-full h-11 pl-10 pr-3 text-xs bg-white border border-zinc-200/90 rounded-2xl shadow-2xs focus:outline-none"
                  />
                </div>

                {/* Compact Mobile Editorial Hero Banner */}
                <div className={`rounded-3xl overflow-hidden bg-gradient-to-br ${theme.gradientHero} text-white p-4 space-y-3 shadow-sm`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium bg-white/15 px-2.5 py-1 rounded-lg">
                      <Sparkles className="w-3 h-3" />
                      {lang === 'ta' ? 'தொழிற்சாலை நேரடி தரம்' : 'Factory-Direct Craft'}
                    </span>
                    {customerOffers[0] && (
                      <span className="text-[11px] font-mono font-bold bg-black/25 px-2.5 py-1 rounded-lg">
                        {customerOffers[0].code}
                      </span>
                    )}
                  </div>
                  <h2 className="text-base font-bold font-display leading-snug text-balance">{t.heroTitle}</h2>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setMobileTab('categories')}
                      className="min-h-[40px] px-4 text-xs font-semibold bg-white text-zinc-900 rounded-xl cursor-pointer active:scale-[0.98] transition-transform"
                    >
                      {t.categories}
                    </button>
                    <button
                      type="button"
                      onClick={() => setMobileTab('orders')}
                      className="min-h-[40px] px-4 text-xs font-semibold bg-black/25 text-white rounded-xl flex items-center gap-1.5 cursor-pointer active:scale-[0.98] transition-transform"
                    >
                      <Truck className="w-3.5 h-3.5" />
                      {t.trackOrder}
                    </button>
                  </div>
                </div>

                {/* Sort + Wishlist Bar */}
                <div className="flex items-center justify-between gap-2">
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as SortBy)}
                    className="flex-1 min-h-[40px] px-3 text-xs border border-zinc-200 rounded-2xl bg-white text-zinc-700"
                  >
                    <option value="featured">{lang === 'ta' ? 'வரிசை: சிறப்பு' : 'Sort: Featured'}</option>
                    <option value="price_asc">{lang === 'ta' ? 'விலை: குறைவு → அதிகம்' : 'Price: Low to High'}</option>
                    <option value="price_desc">{lang === 'ta' ? 'விலை: அதிகம் → குறைவு' : 'Price: High to Low'}</option>
                  </select>
                  {wishlistCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setWishlistOnly((v) => !v)}
                      className={`min-h-[40px] px-3.5 text-xs font-semibold rounded-2xl border flex items-center gap-1.5 shrink-0 cursor-pointer ${
                        wishlistOnly
                          ? `${theme.primaryBg} text-white border-transparent`
                          : 'bg-white text-zinc-700 border-zinc-200'
                      }`}
                    >
                      <Heart className="w-3.5 h-3.5" />
                      <span>{wishlistCount}</span>
                    </button>
                  )}
                </div>

                {/* 2-Column Mobile Product Grid Directly on Home */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between px-0.5">
                    <h3 className="text-sm font-bold font-display text-zinc-900">
                      {wishlistOnly
                        ? lang === 'ta'
                          ? 'விருப்பப்பட்ட பொருட்கள்'
                          : 'Saved Wishlist'
                        : lang === 'ta'
                          ? 'நறுமண ஊதுபத்திகள்'
                          : 'Signature Incense'}
                    </h3>
                    <span className="text-[11px] font-mono tabular-nums text-zinc-500">
                      {homeProducts.length} items
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    {homeProducts.map((p) => {
                      const qty = cart[p.id] || 0;
                      const wished = !!wishlist[p.id];
                      return (
                        <div
                          key={p.id}
                          className="bg-white border border-zinc-200/80 rounded-2xl overflow-hidden flex flex-col justify-between shadow-2xs"
                        >
                          <div
                            className="relative aspect-[4/3] bg-[#EFECE6] cursor-pointer"
                            onClick={() => setQuickViewProduct(p)}
                          >
                            <ProductVisual image={p.image} alt={p.nameEn} className="w-full h-full" />
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setWishlist((w) => ({ ...w, [p.id]: !w[p.id] }));
                              }}
                              className="absolute top-2 right-2 w-8 h-8 rounded-full bg-white/95 flex items-center justify-center shadow-xs cursor-pointer"
                              aria-label="Wishlist"
                            >
                              <Heart
                                className={`w-3.5 h-3.5 ${wished ? 'fill-rose-600 text-rose-600' : 'text-zinc-500'}`}
                              />
                            </button>
                          </div>
                          <div className="p-2.5 flex-1 flex flex-col justify-between gap-2">
                            <div>
                              <p className="text-[10px] text-zinc-500 truncate">{p.packWeight} · 4.9 ★</p>
                              <h3
                                onClick={() => setQuickViewProduct(p)}
                                className="text-xs font-semibold text-zinc-900 line-clamp-2 leading-snug mt-0.5 cursor-pointer"
                              >
                                {lang === 'ta' ? p.nameTa : p.nameEn}
                              </h3>
                            </div>
                            <div className="flex items-center justify-between gap-1 pt-1">
                              <span className={`text-sm font-bold font-mono tabular-nums ${theme.primaryText}`}>
                                ₹{p.retailPrice}
                              </span>
                              {qty > 0 ? (
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => updateCartQty(p.id, -1)}
                                    className="w-7 h-7 border border-zinc-300 rounded-lg flex items-center justify-center cursor-pointer"
                                  >
                                    <Minus className="w-3 h-3" />
                                  </button>
                                  <span className="text-xs font-mono font-bold tabular-nums">{qty}</span>
                                  <button
                                    type="button"
                                    onClick={() => updateCartQty(p.id, 1)}
                                    className="w-7 h-7 border border-zinc-300 rounded-lg flex items-center justify-center cursor-pointer"
                                  >
                                    <Plus className="w-3 h-3" />
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleAddToCart(p.id)}
                                  className={`px-2.5 py-1.5 text-[11px] font-semibold text-white rounded-xl cursor-pointer active:scale-95 transition-transform ${theme.primaryBg}`}
                                >
                                  + {lang === 'ta' ? 'சேர்' : 'Add'}
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {/* MOBILE CATEGORIES TAB: COMPACT CATEGORY GRID + SELECTED CATEGORY PRODUCTS IMMEDIATELY BELOW */}
            {mobileTab === 'categories' && (
              <div className="space-y-3.5">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-bold font-display text-zinc-900">{t.categories}</h2>
                    <p className="text-[11px] text-zinc-500">
                      {lang === 'ta' ? 'வகையைத் தேர்வு செய்தால் பொருட்கள் கீழே வரும்' : 'Select a category to view its products below'}
                    </p>
                  </div>
                  {category !== 'all' && (
                    <button
                      type="button"
                      onClick={() => handleSelectCategory('all', 'mobile')}
                      className={`text-[11px] font-semibold cursor-pointer ${theme.primaryText}`}
                    >
                      {lang === 'ta' ? 'அனைத்தும்' : 'All'}
                    </button>
                  )}
                </div>

                {/* Compact 2-Col Horizontal Strip Cards so Products fit right in the Viewport */}
                <div className="grid grid-cols-2 gap-2">
                  {categoryGridItems.map((c) => {
                    const active = category === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => handleSelectCategory(c.id, 'mobile')}
                        className={`p-2 rounded-2xl border text-left flex items-center gap-2.5 transition-all cursor-pointer min-h-[56px] ${
                          active
                            ? `${theme.primaryBg} text-white border-transparent shadow-sm`
                            : 'bg-white border-zinc-200 text-zinc-900'
                        }`}
                      >
                        <div className="w-10 h-10 rounded-xl overflow-hidden shrink-0 bg-[#EFECE6]">
                          <ProductVisual image={c.image} alt={c.titleEn} className="w-full h-full" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-[11px] font-bold leading-tight line-clamp-2">
                            {lang === 'ta' ? c.titleTa : c.titleEn}
                          </p>
                          <p className={`text-[10px] font-mono mt-0.5 ${active ? 'text-white/80' : 'text-zinc-500'}`}>
                            {c.count} items
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Selected Category Products Displayed Immediately Below */}
                <div ref={mobileCatProductsRef} className="pt-3 border-t border-zinc-200 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold font-display text-zinc-900 truncate">
                        {activeCategoryObj
                          ? lang === 'ta'
                            ? activeCategoryObj.titleTa
                            : activeCategoryObj.titleEn
                          : lang === 'ta'
                            ? 'தேர்ந்தெடுத்த பொருட்கள்'
                            : 'Selected Products'}
                      </h3>
                      <p className="text-[10px] text-zinc-500 truncate">
                        {activeCategoryObj ? (lang === 'ta' ? activeCategoryObj.subTa : activeCategoryObj.subEn) : ''}
                      </p>
                    </div>
                    <span className="text-[11px] font-mono tabular-nums text-zinc-500 shrink-0">
                      {filteredProducts.length} items
                    </span>
                  </div>

                  {filteredProducts.length === 0 ? (
                    <div className="bg-white border border-zinc-200 rounded-2xl p-5 text-center text-xs text-zinc-500">
                      {lang === 'ta' ? 'இந்த வகையில் பொருட்கள் இல்லை.' : 'No products in this category yet.'}
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2.5">
                      {filteredProducts.map((p) => {
                        const qty = cart[p.id] || 0;
                        const wished = !!wishlist[p.id];
                        return (
                          <div
                            key={p.id}
                            className="bg-white border border-zinc-200/80 rounded-2xl overflow-hidden flex flex-col justify-between shadow-2xs"
                          >
                            <div
                              className="relative aspect-[4/3] bg-[#EFECE6] cursor-pointer"
                              onClick={() => setQuickViewProduct(p)}
                            >
                              <ProductVisual image={p.image} alt={p.nameEn} className="w-full h-full" />
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setWishlist((w) => ({ ...w, [p.id]: !w[p.id] }));
                                }}
                                className="absolute top-2 right-2 w-8 h-8 rounded-full bg-white/95 flex items-center justify-center shadow-xs cursor-pointer"
                                aria-label="Wishlist"
                              >
                                <Heart
                                  className={`w-3.5 h-3.5 ${wished ? 'fill-rose-600 text-rose-600' : 'text-zinc-500'}`}
                                />
                              </button>
                            </div>
                            <div className="p-2.5 flex-1 flex flex-col justify-between gap-2">
                              <div>
                                <p className="text-[10px] text-zinc-500 truncate">{p.packWeight} · 4.9 ★</p>
                                <h4
                                  onClick={() => setQuickViewProduct(p)}
                                  className="text-xs font-semibold text-zinc-900 line-clamp-2 leading-snug mt-0.5 cursor-pointer"
                                >
                                  {lang === 'ta' ? p.nameTa : p.nameEn}
                                </h4>
                              </div>
                              <div className="flex items-center justify-between gap-1 pt-1">
                                <span className={`text-sm font-bold font-mono tabular-nums ${theme.primaryText}`}>
                                  ₹{p.retailPrice}
                                </span>
                                {qty > 0 ? (
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => updateCartQty(p.id, -1)}
                                      className="w-7 h-7 border border-zinc-300 rounded-lg flex items-center justify-center cursor-pointer"
                                    >
                                      <Minus className="w-3 h-3" />
                                    </button>
                                    <span className="text-xs font-mono font-bold tabular-nums">{qty}</span>
                                    <button
                                      type="button"
                                      onClick={() => updateCartQty(p.id, 1)}
                                      className="w-7 h-7 border border-zinc-300 rounded-lg flex items-center justify-center cursor-pointer"
                                    >
                                      <Plus className="w-3 h-3" />
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => handleAddToCart(p.id)}
                                    className={`px-2.5 py-1.5 text-[11px] font-semibold text-white rounded-xl cursor-pointer ${theme.primaryBg}`}
                                  >
                                    + {lang === 'ta' ? 'சேர்' : 'Add'}
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {mobileTab === 'orders' && (
              <div className="space-y-3.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold font-display text-zinc-900">{t.myOrders}</h2>
                  <span className="text-[11px] font-mono text-zinc-500">{customerOrders.length} orders</span>
                </div>

                {/* Live Order Lookup by Order # */}
                <form onSubmit={handleTrackSubmit} className="bg-white border border-zinc-200 rounded-2xl p-3 space-y-2">
                  <label className="text-[11px] font-semibold text-zinc-700 flex items-center gap-1.5">
                    <Truck className={`w-3.5 h-3.5 ${theme.primaryText}`} />
                    {t.trackOrder}
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={trackInput}
                      onChange={(e) => setTrackInput(e.target.value)}
                      placeholder={t.enterOrderNumber}
                      className="flex-1 h-10 px-3 text-xs font-mono border border-zinc-300 rounded-xl"
                    />
                    <button
                      type="submit"
                      className={`h-10 px-4 text-xs font-semibold text-white rounded-xl cursor-pointer ${theme.primaryBg}`}
                    >
                      {lang === 'ta' ? 'தேடு' : 'Track'}
                    </button>
                  </div>
                  {trackNotFound && (
                    <p className="text-[11px] text-rose-600">
                      {lang === 'ta' ? 'ஆர்டர் எண் கிடைக்கவில்லை.' : 'Order # not found.'}
                    </p>
                  )}
                </form>

                {/* Live Tracking Progress Card */}
                {trackedOrder && (
                  <div className="bg-white border border-zinc-200 rounded-2xl p-3.5 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className={`text-xs font-mono font-bold ${theme.primaryText}`}>
                          #{trackedOrder.orderNumber} · {trackedOrder.trackingCode || `PP-TRK-${trackedOrder.orderNumber}`}
                        </span>
                        <p className="text-[11px] text-zinc-500 mt-0.5">
                          {trackedOrder.buyerName} · {trackedOrder.courierPartner || 'Pooja Express'}
                        </p>
                        {trackedOrder.estimatedDelivery && (
                          <p className="text-[10px] font-mono text-zinc-500">
                            ETA: {trackedOrder.estimatedDelivery}
                          </p>
                        )}
                      </div>
                      <span className="text-xs font-mono font-bold tabular-nums text-emerald-700">
                        {STAGE_LABELS[trackedOrder.status].pct}%
                      </span>
                    </div>

                    <div className="h-2 w-full bg-zinc-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full ${theme.primaryBg} transition-all duration-300`}
                        style={{ width: `${STAGE_LABELS[trackedOrder.status].pct}%` }}
                      />
                    </div>

                    <div className="space-y-2 pt-1">
                      {trackedOrder.timeline.map((step) => (
                        <div key={step.stage} className="flex items-start justify-between gap-2 text-[11px]">
                          <div className="flex items-center gap-2">
                            <CheckCircle2
                              className={`w-3.5 h-3.5 shrink-0 ${
                                step.completed ? 'text-emerald-600' : 'text-zinc-300'
                              }`}
                            />
                            <span className={step.completed ? 'font-medium text-zinc-900' : 'text-zinc-400'}>
                              {lang === 'ta' ? step.labelTa : step.labelEn}
                            </span>
                          </div>
                          <span className="font-mono text-[10px] text-zinc-400 shrink-0">{step.timestamp}</span>
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => handleReorder(trackedOrder)}
                        className="h-10 text-xs font-semibold border border-zinc-300 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer hover:bg-zinc-50"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        {t.reorder}
                      </button>
                      <button
                        type="button"
                        onClick={() => setInvoiceOrder(trackedOrder)}
                        className="h-10 text-xs font-semibold border border-zinc-300 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer hover:bg-zinc-50"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        {lang === 'ta' ? 'ரசீது' : 'Invoice'}
                      </button>
                    </div>
                  </div>
                )}

                {/* Customer Order History List */}
                {customerOrders.map((ord) => (
                  <div key={ord.id} className="bg-white border border-zinc-200 rounded-2xl p-3.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className={`text-xs font-mono font-bold ${theme.primaryText}`}>
                        Order #{ord.orderNumber}
                      </span>
                      <span className="text-xs font-mono font-bold text-zinc-900 tabular-nums">
                        ₹{ord.totalAmount.toLocaleString('en-IN')}
                      </span>
                    </div>
                    <p className="text-xs text-zinc-600">
                      {ord.items.map((i) => `${lang === 'ta' ? i.productNameTa : i.productNameEn} × ${i.qty}`).join(', ')}
                    </p>
                    <div className="pt-2 border-t border-zinc-100 flex items-center justify-between text-[11px]">
                      <span className="font-medium text-emerald-700">
                        {lang === 'ta' ? STAGE_LABELS[ord.status].ta : STAGE_LABELS[ord.status].en}
                      </span>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => setInvoiceOrder(ord)}
                          className="font-medium text-zinc-600 underline cursor-pointer"
                        >
                          {lang === 'ta' ? 'ரசீது' : 'Invoice'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setTrackedOrderNumber(ord.orderNumber)}
                          className={`font-semibold underline cursor-pointer ${theme.primaryText}`}
                        >
                          {t.trackOrder}
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {mobileTab === 'cart' && (
              <div className="space-y-3">
                <h2 className="text-base font-bold font-display text-zinc-900">{t.cartTitle}</h2>
                {cartItems.length === 0 ? (
                  <div className="bg-white border border-zinc-200 rounded-2xl p-6 text-center space-y-3">
                    <p className="text-xs text-zinc-600">
                      {lang === 'ta' ? 'கூடை காலியாக உள்ளது.' : 'Your shopping bag is empty.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => setMobileTab('home')}
                      className={`px-4 py-2.5 text-xs font-semibold text-white rounded-xl cursor-pointer ${theme.primaryBg}`}
                    >
                      {t.shopNow}
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="space-y-2">
                      {cartItems.map(({ product, qty, lineTotal }) => (
                        <div
                          key={product.id}
                          className="bg-white border border-zinc-200 rounded-2xl p-3 flex items-center justify-between gap-2.5"
                        >
                          <div className="w-12 h-12 rounded-xl overflow-hidden bg-[#EFECE6] shrink-0">
                            <ProductVisual image={product.image} alt={product.nameEn} className="w-full h-full" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-zinc-900 truncate">
                              {lang === 'ta' ? product.nameTa : product.nameEn}
                            </p>
                            <p className="text-[11px] font-mono text-zinc-500 tabular-nums">
                              ₹{product.retailPrice} × {qty} = ₹{lineTotal}
                            </p>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => updateCartQty(product.id, -1)}
                              className="w-8 h-8 border border-zinc-200 rounded-lg flex items-center justify-center cursor-pointer"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => updateCartQty(product.id, 1)}
                              className="w-8 h-8 border border-zinc-200 rounded-lg flex items-center justify-center cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => updateCartQty(product.id, -qty)}
                              className="w-8 h-8 flex items-center justify-center text-zinc-400 hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Dynamic Promo Coupon Box */}
                    <div className="bg-white border border-zinc-200 rounded-2xl p-3 space-y-2">
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={couponInput}
                          onChange={(e) => setCouponInput(e.target.value)}
                          placeholder={customerOffers[0] ? `Coupon: ${customerOffers[0].code}` : 'Promo Code'}
                          className="flex-1 h-9 px-2.5 text-xs font-mono border border-zinc-300 rounded-xl uppercase"
                        />
                        <button
                          type="button"
                          onClick={() => handleApplyCoupon()}
                          className="h-9 px-3.5 text-xs font-semibold bg-zinc-900 text-white rounded-xl cursor-pointer"
                        >
                          Apply
                        </button>
                      </div>
                      {customerOffers.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {customerOffers.map((off) => (
                            <button
                              key={off.id}
                              type="button"
                              onClick={() => handleApplyCoupon(off.code)}
                              className="px-2 py-1 text-[10px] font-mono font-semibold bg-amber-50 border border-amber-200 text-amber-900 rounded-lg cursor-pointer"
                            >
                              {off.code} ({off.discountType === 'percent' ? `${off.discountValue}%` : `₹${off.discountValue}`})
                            </button>
                          ))}
                        </div>
                      )}
                      {couponInfo.valid && (
                        <p className="text-[11px] text-emerald-700 font-medium">
                          {couponInfo.label} (-₹{couponInfo.amount})
                        </p>
                      )}
                      {couponErrorMsg && <p className="text-[11px] text-rose-600">{couponErrorMsg}</p>}
                    </div>

                    {/* Delivery Address Picker + Quick Add on Mobile Cart */}
                    <div className="bg-white border border-zinc-200 rounded-2xl p-3.5 space-y-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-zinc-900 flex items-center gap-1.5">
                          <MapPin className={`w-3.5 h-3.5 ${theme.primaryText}`} />
                          {lang === 'ta' ? 'டெலிவரி முகவரி' : 'Delivery Address'}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setAddrForm((p) => ({
                              ...p,
                              recipientName: activeCustomer?.name || '',
                              phone: activeCustomer?.phone || '',
                              city: activeCustomer?.city || '',
                              isDefault: false,
                            }));
                            setShowCartAddAddr((v) => !v);
                          }}
                          className={`text-[11px] font-semibold cursor-pointer ${theme.primaryText}`}
                        >
                          {showCartAddAddr ? (lang === 'ta' ? 'ரத்து' : 'Cancel') : `+ ${t.addAddress}`}
                        </button>
                      </div>

                      <div className="space-y-1.5">
                        {customerAddresses.map((addr) => {
                          const selected = activeDeliveryAddress?.id === addr.id;
                          return (
                            <button
                              key={addr.id}
                              type="button"
                              onClick={() => setSelectedAddressId(addr.id)}
                              className={`w-full text-left p-2.5 rounded-xl border transition-colors cursor-pointer ${
                                selected
                                  ? `${theme.softBg} ${theme.softBorder}`
                                  : 'bg-zinc-50 border-zinc-200'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-semibold text-zinc-900">
                                  {addr.label} · {addr.recipientName}
                                </span>
                                {addr.isDefault && (
                                  <span className="text-[10px] font-semibold text-emerald-700">Default</span>
                                )}
                              </div>
                              <p className="text-[11px] text-zinc-600 mt-0.5">
                                {addr.addressLine}, {addr.city} {addr.pincode} · {addr.phone}
                              </p>
                            </button>
                          );
                        })}
                      </div>

                      {showCartAddAddr && (
                        <form onSubmit={handleAddAddress} className="space-y-2 pt-2 border-t border-zinc-100">
                          <div className="grid grid-cols-3 gap-1.5">
                            {(['Home', 'Office', 'Temple'] as const).map((lbl) => (
                              <button
                                key={lbl}
                                type="button"
                                onClick={() => setAddrForm((p) => ({ ...p, label: lbl }))}
                                className={`py-1.5 text-[11px] font-medium rounded-lg border cursor-pointer ${
                                  addrForm.label === lbl
                                    ? `${theme.primaryBg} text-white border-transparent`
                                    : 'bg-white border-zinc-200 text-zinc-700'
                                }`}
                              >
                                {lbl}
                              </button>
                            ))}
                          </div>
                          <div className="grid grid-cols-2 gap-1.5">
                            <input
                              required
                              placeholder="Recipient Name *"
                              value={addrForm.recipientName}
                              onChange={(e) => setAddrForm((p) => ({ ...p, recipientName: e.target.value }))}
                              className="px-2.5 py-2 border border-zinc-300 rounded-xl"
                            />
                            <input
                              required
                              placeholder="Phone *"
                              value={addrForm.phone}
                              onChange={(e) => setAddrForm((p) => ({ ...p, phone: e.target.value }))}
                              className="px-2.5 py-2 border border-zinc-300 rounded-xl"
                            />
                          </div>
                          <input
                            required
                            placeholder="Door No, Street, Area *"
                            value={addrForm.addressLine}
                            onChange={(e) => setAddrForm((p) => ({ ...p, addressLine: e.target.value }))}
                            className="w-full px-2.5 py-2 border border-zinc-300 rounded-xl"
                          />
                          <div className="grid grid-cols-2 gap-1.5">
                            <input
                              required
                              placeholder="City *"
                              value={addrForm.city}
                              onChange={(e) => setAddrForm((p) => ({ ...p, city: e.target.value }))}
                              className="px-2.5 py-2 border border-zinc-300 rounded-xl"
                            />
                            <input
                              placeholder="Pincode"
                              value={addrForm.pincode}
                              onChange={(e) => setAddrForm((p) => ({ ...p, pincode: e.target.value }))}
                              className="px-2.5 py-2 border border-zinc-300 rounded-xl font-mono"
                            />
                          </div>
                          <button
                            type="submit"
                            className={`w-full py-2 text-xs font-semibold text-white rounded-xl cursor-pointer ${theme.primaryBg}`}
                          >
                            {lang === 'ta' ? 'முகவரியை சேமித்து தேர்வு செய்' : 'Save & Use Address'}
                          </button>
                        </form>
                      )}
                    </div>

                    <div className="bg-white border border-zinc-200 rounded-2xl p-3.5 space-y-3">
                      <p className="text-xs font-semibold text-zinc-900">{t.paymentDetails}</p>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(['UPI', 'Card', 'Cash on Delivery'] as const).map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setPaymentMethod(m)}
                            className={`h-10 text-[11px] font-medium rounded-xl border cursor-pointer ${
                              paymentMethod === m
                                ? `${theme.primaryBg} text-white border-transparent`
                                : 'bg-zinc-50 text-zinc-700 border-zinc-200'
                            }`}
                          >
                            {m === 'Cash on Delivery' ? 'COD' : m}
                          </button>
                        ))}
                      </div>
                      {paymentMethod === 'UPI' && (
                        <input
                          type="text"
                          value={upiId}
                          onChange={(e) => setUpiId(e.target.value)}
                          placeholder="UPI ID"
                          className="w-full px-3 py-2 text-xs font-mono border border-zinc-300 rounded-xl"
                        />
                      )}
                      {paymentMethod === 'Card' && (
                        <input
                          type="text"
                          readOnly
                          value={`VISA •••• •••• •••• ${cardLast4}`}
                          className="w-full px-3 py-2 text-xs font-mono border border-zinc-300 rounded-xl bg-zinc-50"
                        />
                      )}
                      <div className="flex justify-between text-sm font-bold pt-1 border-t border-zinc-100">
                        <span>Total</span>
                        <span className="font-mono tabular-nums">₹{cartTotal.toLocaleString('en-IN')}</span>
                      </div>
                      <button
                        type="button"
                        disabled={placingOrder}
                        onClick={handleCheckout}
                        className={`w-full h-12 text-white text-xs font-semibold rounded-2xl cursor-pointer active:scale-[0.98] transition-transform ${theme.primaryBg}`}
                      >
                        {placingOrder ? '...' : t.checkout}
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}

            {mobileTab === 'profile' && (
              <div className="space-y-3">
                <div className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-11 h-11 rounded-full ${theme.primaryBg} text-white flex items-center justify-center font-bold shrink-0`}
                      >
                        {activeCustomer?.name.charAt(0)}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-zinc-900 truncate">{activeCustomer?.name}</p>
                        <p className="text-xs text-zinc-500 truncate">{activeCustomer?.email}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          if (!activeCustomer) return;
                          setProfileDraft({
                            name: activeCustomer.name,
                            email: activeCustomer.email,
                            phone: activeCustomer.phone,
                            city: activeCustomer.city,
                            address: activeCustomer.address,
                          });
                          setEditingProfile((v) => !v);
                        }}
                        className="px-2.5 py-2 text-[11px] font-semibold border border-zinc-300 rounded-xl cursor-pointer flex items-center gap-1"
                      >
                        <Pencil className="w-3 h-3" />
                        {editingProfile ? (lang === 'ta' ? 'ரத்து' : 'Cancel') : lang === 'ta' ? 'திருத்து' : 'Edit'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setAuthModalOpen(true)}
                        className={`px-2.5 py-2 text-[11px] font-semibold rounded-xl text-white cursor-pointer ${theme.primaryBg}`}
                      >
                        {t.signIn}
                      </button>
                    </div>
                  </div>

                  {profileSavedMsg && (
                    <p className="text-xs text-emerald-700 font-medium">
                      {lang === 'ta' ? 'முகவரி மற்றும் விவரங்கள் சேமிக்கப்பட்டது.' : 'Profile & addresses updated successfully.'}
                    </p>
                  )}

                  {editingProfile ? (
                    <form onSubmit={handleSaveProfile} className="space-y-2 text-xs pt-2 border-t border-zinc-100">
                      <input
                        required
                        value={profileDraft.name}
                        onChange={(e) => setProfileDraft((p) => ({ ...p, name: e.target.value }))}
                        placeholder="Full Name"
                        className="w-full px-3 py-2 border border-zinc-300 rounded-xl"
                      />
                      <input
                        type="email"
                        value={profileDraft.email}
                        onChange={(e) => setProfileDraft((p) => ({ ...p, email: e.target.value }))}
                        placeholder="Email"
                        className="w-full px-3 py-2 border border-zinc-300 rounded-xl"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          required
                          value={profileDraft.phone}
                          onChange={(e) => setProfileDraft((p) => ({ ...p, phone: e.target.value }))}
                          placeholder="Phone"
                          className="w-full px-3 py-2 border border-zinc-300 rounded-xl"
                        />
                        <input
                          required
                          value={profileDraft.city}
                          onChange={(e) => setProfileDraft((p) => ({ ...p, city: e.target.value }))}
                          placeholder="City"
                          className="w-full px-3 py-2 border border-zinc-300 rounded-xl"
                        />
                      </div>
                      <textarea
                        rows={2}
                        required
                        value={profileDraft.address}
                        onChange={(e) => setProfileDraft((p) => ({ ...p, address: e.target.value }))}
                        placeholder="Primary Address"
                        className="w-full px-3 py-2 border border-zinc-300 rounded-xl"
                      />
                      <button
                        type="submit"
                        className={`w-full py-2.5 text-xs font-semibold text-white rounded-xl cursor-pointer ${theme.primaryBg}`}
                      >
                        {lang === 'ta' ? 'மாற்றங்களை சேமி' : 'Save Profile'}
                      </button>
                    </form>
                  ) : (
                    <>
                      <div className="space-y-1.5 text-xs text-zinc-600 pt-2 border-t border-zinc-100">
                        <p className="font-mono text-zinc-700">
                          {activeCustomer?.phone} · {activeCustomer?.city}
                        </p>
                        <p className="flex items-start gap-2">
                          <MapPin className="w-3.5 h-3.5 text-zinc-400 shrink-0 mt-0.5" />
                          <span>{activeDeliveryAddress?.addressLine || activeCustomer?.address}</span>
                        </p>
                      </div>
                      <div className="grid grid-cols-2 gap-2 pt-1 text-center text-xs">
                        <button
                          type="button"
                          onClick={() => setMobileTab('orders')}
                          className="p-2.5 bg-zinc-50 rounded-xl cursor-pointer hover:bg-zinc-100"
                        >
                          <span className="font-bold font-mono block">{customerOrders.length}</span>
                          <span className="text-[10px] text-zinc-500">{t.myOrders}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setWishlistOnly(true);
                            setMobileTab('home');
                          }}
                          className="p-2.5 bg-zinc-50 rounded-xl cursor-pointer hover:bg-zinc-100"
                        >
                          <span className="font-bold font-mono block">{wishlistCount}</span>
                          <span className="text-[10px] text-zinc-500">Wishlist</span>
                        </button>
                      </div>
                    </>
                  )}
                </div>

                {/* Saved Delivery Addresses Book on Mobile */}
                <div className="bg-white border border-zinc-200 rounded-2xl p-4 space-y-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-zinc-900 flex items-center gap-1.5">
                      <MapPin className={`w-4 h-4 ${theme.primaryText}`} />
                      {t.savedAddresses} ({customerAddresses.length})
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setAddrForm((p) => ({
                          ...p,
                          recipientName: activeCustomer?.name || '',
                          phone: activeCustomer?.phone || '',
                          city: activeCustomer?.city || '',
                          isDefault: false,
                        }));
                        setShowAddAddrForm((v) => !v);
                      }}
                      className={`px-2.5 py-1.5 text-[11px] font-semibold rounded-xl text-white cursor-pointer flex items-center gap-1 ${theme.primaryBg}`}
                    >
                      <Plus className="w-3 h-3" />
                      {showAddAddrForm ? (lang === 'ta' ? 'ரத்து' : 'Close') : t.addAddress}
                    </button>
                  </div>

                  {showAddAddrForm && (
                    <form onSubmit={handleAddAddress} className="p-3 bg-[#F8F7F4] border border-zinc-200 rounded-xl space-y-2">
                      <div className="grid grid-cols-3 gap-1.5">
                        {(['Home', 'Office', 'Temple'] as const).map((lbl) => (
                          <button
                            key={lbl}
                            type="button"
                            onClick={() => setAddrForm((p) => ({ ...p, label: lbl }))}
                            className={`py-1.5 text-[11px] font-medium rounded-lg border cursor-pointer ${
                              addrForm.label === lbl
                                ? `${theme.primaryBg} text-white border-transparent`
                                : 'bg-white border-zinc-200 text-zinc-700'
                            }`}
                          >
                            {lbl}
                          </button>
                        ))}
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          required
                          placeholder="Recipient Name *"
                          value={addrForm.recipientName}
                          onChange={(e) => setAddrForm((p) => ({ ...p, recipientName: e.target.value }))}
                          className="px-2.5 py-2 border border-zinc-300 rounded-xl bg-white"
                        />
                        <input
                          required
                          placeholder="Phone *"
                          value={addrForm.phone}
                          onChange={(e) => setAddrForm((p) => ({ ...p, phone: e.target.value }))}
                          className="px-2.5 py-2 border border-zinc-300 rounded-xl bg-white"
                        />
                      </div>
                      <input
                        required
                        placeholder="Door No, Street, Landmark *"
                        value={addrForm.addressLine}
                        onChange={(e) => setAddrForm((p) => ({ ...p, addressLine: e.target.value }))}
                        className="w-full px-2.5 py-2 border border-zinc-300 rounded-xl bg-white"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          required
                          placeholder="City *"
                          value={addrForm.city}
                          onChange={(e) => setAddrForm((p) => ({ ...p, city: e.target.value }))}
                          className="px-2.5 py-2 border border-zinc-300 rounded-xl bg-white"
                        />
                        <input
                          placeholder="Pincode"
                          value={addrForm.pincode}
                          onChange={(e) => setAddrForm((p) => ({ ...p, pincode: e.target.value }))}
                          className="px-2.5 py-2 border border-zinc-300 rounded-xl bg-white font-mono"
                        />
                      </div>
                      <label className="flex items-center gap-2 text-[11px] text-zinc-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={addrForm.isDefault}
                          onChange={(e) => setAddrForm((p) => ({ ...p, isDefault: e.target.checked }))}
                        />
                        <span>{lang === 'ta' ? 'இதை முதன்மை முகவரியாக்கு' : 'Set as default delivery address'}</span>
                      </label>
                      <button
                        type="submit"
                        className={`w-full py-2.5 text-xs font-semibold text-white rounded-xl cursor-pointer ${theme.primaryBg}`}
                      >
                        {lang === 'ta' ? 'முகவரியை சேமி' : 'Save Address'}
                      </button>
                    </form>
                  )}

                  <div className="space-y-2">
                    {customerAddresses.map((addr) => (
                      <div
                        key={addr.id}
                        className={`p-3 rounded-xl border space-y-1.5 ${
                          addr.isDefault ? `${theme.softBg} ${theme.softBorder}` : 'border-zinc-200 bg-white'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-zinc-900">
                            {addr.label} · {addr.recipientName}
                          </span>
                          {addr.isDefault ? (
                            <span className="text-[10px] font-semibold text-emerald-700">Default</span>
                          ) : (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleSetDefaultAddress(addr.id)}
                                className={`text-[11px] font-semibold cursor-pointer ${theme.primaryText}`}
                              >
                                Set Default
                              </button>
                              {customerAddresses.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteAddress(addr.id)}
                                  className="text-zinc-400 hover:text-rose-600 cursor-pointer"
                                  aria-label="Delete address"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                        <p className="text-[11px] text-zinc-600">
                          {addr.addressLine}, {addr.city} {addr.pincode}
                        </p>
                        <p className="text-[11px] font-mono text-zinc-500">{addr.phone}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Floating Sticky Cart Summary Bar when items in Cart and not already in Cart tab */}
          {cartCount > 0 && mobileTab !== 'cart' && (
            <div className="absolute bottom-[70px] inset-x-3 z-30">
              <button
                type="button"
                onClick={() => setMobileTab('cart')}
                className={`w-full h-11 px-4 rounded-2xl ${theme.primaryBg} text-white shadow-lg flex items-center justify-between text-xs font-semibold cursor-pointer active:scale-[0.98] transition-transform`}
              >
                <span className="flex items-center gap-2">
                  <ShoppingBag className="w-4 h-4" />
                  <span>
                    {cartCount} {lang === 'ta' ? 'பொருட்கள்' : cartCount === 1 ? 'item' : 'items'} · ₹
                    {cartTotal.toLocaleString('en-IN')}
                  </span>
                </span>
                <span className="flex items-center gap-1">
                  {lang === 'ta' ? 'கூடை பார்' : 'View Cart'}
                  <ChevronRight className="w-4 h-4" />
                </span>
              </button>
            </div>
          )}

          {/* 4-Tab E-Commerce Mobile Bottom Navigation (Profile lives strictly here) */}
          <div className="h-16 bg-white/95 backdrop-blur-md border-t border-zinc-200/80 grid grid-cols-4 shrink-0">
            {[
              { id: 'home' as const, icon: Home, label: t.home },
              { id: 'categories' as const, icon: Grid, label: t.categories },
              { id: 'orders' as const, icon: Package, label: lang === 'ta' ? 'ஆர்டர்' : 'Orders' },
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
                  <span className="text-[10px] mt-0.5 truncate max-w-[68px]">{tab.label}</span>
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
  // E-COMMERCE WEBSITE VIEW (Rendered inside Desktop MonitorFrame)
  // Strict 3-Zone Header: Brand — 4 Single-line Nav Links — Search + Notifications Bell + Cart
  // ============================================================================
  return (
    <div className="min-h-full flex flex-col bg-[#F8F7F4]">
      <div className="bg-white/95 backdrop-blur-md border-b border-zinc-200/90 sticky top-0 z-30 no-print">
        <div className="max-w-6xl mx-auto px-6 h-18 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Mark */}
          <button
            type="button"
            onClick={() => setStorePage('home')}
            className="whitespace-nowrap shrink-0 cursor-pointer text-left"
          >
            <BrandLogo size="md" textClassName={`text-base ${theme.primaryText}`} />
          </button>

          {/* Zone 2: 4 Clean Single-Line Nav Links */}
          <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-zinc-600">
            {(
              [
                { id: 'home', label: t.home },
                { id: 'categories', label: t.categories },
                { id: 'orders', label: `${t.myOrders} (${customerOrders.length})` },
                { id: 'profile', label: t.profile },
              ] as const
            ).map((nav) => (
              <button
                key={nav.id}
                type="button"
                onClick={() => setStorePage(nav.id)}
                className={`whitespace-nowrap shrink-0 cursor-pointer transition-colors py-1 ${
                  storePage === nav.id
                    ? `${theme.primaryText} font-semibold underline underline-offset-4`
                    : 'hover:text-zinc-900'
                }`}
              >
                {nav.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Search + Notification Bell + Cart (NO signed-in user name at top) */}
          <div className="flex items-center gap-2.5 shrink-0 relative">
            <div className="relative hidden sm:block">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (storePage !== 'home' && storePage !== 'categories') setStorePage('home');
                }}
                placeholder={lang === 'ta' ? 'பொருள் தேடவும்...' : 'Search incense...'}
                className="pl-8 pr-3 py-1.5 text-xs border border-zinc-200 rounded-xl bg-zinc-50 w-44 focus:outline-none focus:bg-white focus:border-zinc-400"
              />
            </div>

            <button
              type="button"
              onClick={() => setNotificationsOpen((v) => !v)}
              className="w-9 h-9 flex items-center justify-center relative rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-700 cursor-pointer"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadNotifCount > 0 && (
                <span
                  className={`absolute -top-1 -right-1 ${theme.primaryBg} text-white text-[9px] font-mono font-bold tabular-nums min-w-[16px] h-4 px-1 rounded-full flex items-center justify-center`}
                >
                  {unreadNotifCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white rounded-xl cursor-pointer whitespace-nowrap shrink-0 ${theme.primaryBg} ${theme.primaryHover}`}
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>
                {lang === 'ta' ? 'கூடை' : 'Cart'} ({cartCount})
              </span>
            </button>

            {/* Desktop Notification Popover */}
            {notificationsOpen && (
              <div className="absolute right-0 top-12 w-80 bg-white border border-zinc-200 rounded-2xl shadow-xl p-4 space-y-3 z-50">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-sm font-bold text-zinc-900 font-display">
                      {lang === 'ta' ? 'அறிவிப்புகள்' : 'Notifications'}
                    </h4>
                    <p className="text-[11px] text-zinc-500">
                      {unreadNotifCount} {lang === 'ta' ? 'புதிய தகவல்கள்' : 'unread updates'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {unreadNotifCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllNotificationsRead}
                        className={`text-[11px] font-semibold cursor-pointer ${theme.primaryText}`}
                      >
                        {lang === 'ta' ? 'படித்தது' : 'Mark read'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setNotificationsOpen(false)}
                      className="p-1 text-zinc-400 hover:text-zinc-900 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                {customerNotifications.length === 0 ? (
                  <p className="text-xs text-zinc-500 py-4 text-center">
                    {lang === 'ta' ? 'அறிவிப்புகள் இல்லை.' : 'No notifications yet.'}
                  </p>
                ) : (
                  <div className="divide-y divide-zinc-100 max-h-64 overflow-y-auto">
                    {customerNotifications.map((n) => {
                      const read = !!readNotifIds[n.id];
                      return (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            setReadNotifIds((prev) => ({ ...prev, [n.id]: true }));
                            setNotificationsOpen(false);
                            if (n.orderNumber) {
                              setTrackedOrderNumber(n.orderNumber);
                              setStorePage('orders');
                            } else if (n.couponCode) {
                              setCouponInput(n.couponCode);
                              setCartOpen(true);
                            }
                          }}
                          className={`w-full py-2.5 px-2 text-left flex items-center justify-between gap-2 hover:bg-zinc-50 rounded-xl cursor-pointer ${
                            read ? 'opacity-65' : ''
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-zinc-900 truncate">{n.title}</p>
                            <p className="text-[11px] text-zinc-500 truncate">{n.subtitle}</p>
                          </div>
                          <ChevronRight className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Storefront Main Content */}
      <div className="flex-1 max-w-6xl w-full mx-auto px-6 py-7 space-y-8">
        {lastOrderBanner !== null && (
          <div className="bg-emerald-50 border border-emerald-300 rounded-2xl px-5 py-3 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-xs font-medium text-emerald-900">
              <CheckCircle2 className="w-4 h-4 text-emerald-700" />
              <span>
                {lang === 'ta'
                  ? `ஆர்டர் #${lastOrderBanner} வெற்றிகரமாகப் பதிவு செய்யப்பட்டது.`
                  : `Order #${lastOrderBanner} confirmed! Live tracking is active below.`}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setLastOrderBanner(null)}
              className="text-xs text-emerald-800 hover:underline cursor-pointer"
            >
              {lang === 'ta' ? 'மூடு' : 'Dismiss'}
            </button>
          </div>
        )}

        {/* VIEW 1: HOME (EDITORIAL HERO + PRODUCTS ONLY — NO CATEGORIES GRID ON HOME) */}
        {storePage === 'home' && (
          <>
            <section className="bg-white border border-zinc-200/90 rounded-3xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch shadow-xs">
              <div className={`lg:col-span-6 p-7 sm:p-9 flex flex-col justify-between gap-5 ${theme.softBg}`}>
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between gap-3">
                    <span className={`text-xs font-semibold ${theme.primaryText}`}>{APP_NAME_EN}</span>
                    {customerOffers[0] && (
                      <span className="text-xs font-mono font-semibold text-zinc-700">
                        {lang === 'ta' ? 'கூப்பன்:' : 'Code:'} {customerOffers[0].code}
                      </span>
                    )}
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-bold text-zinc-900 font-display leading-tight text-balance">
                    {t.heroTitle}
                  </h1>
                  <p className="text-sm text-zinc-600 leading-relaxed max-w-lg">{t.heroSubtitle}</p>
                </div>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setStorePage('categories')}
                    className={`px-5 py-2.5 text-xs font-semibold text-white rounded-xl cursor-pointer transition-colors ${theme.primaryBg} ${theme.primaryHover}`}
                  >
                    {t.categories}
                  </button>
                  <button
                    type="button"
                    onClick={() => setStorePage('orders')}
                    className="px-5 py-2.5 text-xs font-semibold bg-white border border-zinc-300 text-zinc-800 rounded-xl hover:bg-zinc-50 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Truck className="w-3.5 h-3.5" />
                    {t.trackOrder}
                  </button>
                </div>
              </div>
              <div className="lg:col-span-6 min-h-[260px] bg-[#EFECE6]">
                <img
                  src={HERO_BANNER_SRC}
                  alt={`${APP_NAME_EN} Collection`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </section>

            {/* Clean, Compact 3-Column Product Collection Directly on Home */}
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-semibold text-zinc-900 font-display">
                    {wishlistOnly
                      ? lang === 'ta'
                        ? 'விருப்பப்பட்ட பொருட்கள்'
                        : 'Saved Wishlist'
                      : lang === 'ta'
                        ? 'நறுமண ஊதுபத்தி தொகுப்பு'
                        : 'Featured Incense Collection'}
                  </h2>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    {lang === 'ta'
                      ? 'தொழிற்சாலை நேரடி சில்லறை விற்பனை விலை'
                      : 'Fresh hand-rolled blends direct from Pooja Products Manufactures'}
                  </p>
                </div>
                <div className="flex items-center gap-2.5">
                  {wishlistCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setWishlistOnly((v) => !v)}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-xl border flex items-center gap-1.5 cursor-pointer ${
                        wishlistOnly
                          ? `${theme.primaryBg} text-white border-transparent`
                          : 'bg-white border-zinc-200 text-zinc-700 hover:bg-zinc-50'
                      }`}
                    >
                      <Heart className="w-3.5 h-3.5" />
                      <span>Wishlist ({wishlistCount})</span>
                    </button>
                  )}
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as SortBy)}
                    className="px-3 py-1.5 text-xs border border-zinc-200 rounded-xl bg-white text-zinc-700 cursor-pointer"
                  >
                    <option value="featured">{lang === 'ta' ? 'வரிசை: சிறப்பு' : 'Sort: Featured'}</option>
                    <option value="price_asc">{lang === 'ta' ? 'விலை: குறைவு → அதிகம்' : 'Price: Low to High'}</option>
                    <option value="price_desc">{lang === 'ta' ? 'விலை: அதிகம் → குறைவு' : 'Price: High to Low'}</option>
                  </select>
                  <span className="text-xs text-zinc-500 font-mono tabular-nums">{homeProducts.length} items</span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {homeProducts.map((product) => {
                  const inCartQty = cart[product.id] || 0;
                  const wished = !!wishlist[product.id];
                  return (
                    <div
                      key={product.id}
                      className="bg-white border border-zinc-200/90 rounded-2xl overflow-hidden flex flex-col justify-between transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md"
                    >
                      <div
                        className="relative aspect-[4/3] bg-[#EFECE6] cursor-pointer"
                        onClick={() => setQuickViewProduct(product)}
                      >
                        <ProductVisual image={product.image} alt={product.nameEn} className="w-full h-full" />
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setWishlist((w) => ({ ...w, [product.id]: !w[product.id] }));
                          }}
                          className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/95 flex items-center justify-center shadow-xs cursor-pointer"
                          aria-label="Save to Wishlist"
                        >
                          <Heart
                            className={`w-4 h-4 ${wished ? 'fill-rose-600 text-rose-600' : 'text-zinc-500'}`}
                          />
                        </button>
                      </div>

                      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                        <div className="space-y-1">
                          <div className="text-xs text-zinc-500 flex items-center gap-1.5">
                            <span>{product.packWeight}</span>
                            <span aria-hidden="true">·</span>
                            <span>{product.sticksCount} sticks</span>
                            <span aria-hidden="true">·</span>
                            <span>4.9 ★</span>
                          </div>
                          <h3
                            onClick={() => setQuickViewProduct(product)}
                            className="text-sm font-semibold text-zinc-900 leading-snug cursor-pointer hover:underline"
                          >
                            {lang === 'ta' ? product.nameTa : product.nameEn}
                          </h3>
                          <p className="text-xs text-zinc-500 line-clamp-1">
                            {lang === 'ta' ? product.scentTa : product.scentEn}
                          </p>
                        </div>

                        <div className="pt-2.5 border-t border-zinc-100 flex items-center justify-between gap-2">
                          <div>
                            <span className="block text-[11px] text-zinc-500">{t.retailPriceLabel}</span>
                            <span className={`text-lg font-bold font-mono tabular-nums ${theme.primaryText}`}>
                              ₹{product.retailPrice}
                            </span>
                          </div>

                          {inCartQty > 0 ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => updateCartQty(product.id, -1)}
                                className="w-8 h-8 flex items-center justify-center border border-zinc-300 rounded-lg cursor-pointer"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="w-6 text-center text-xs font-mono font-bold tabular-nums">
                                {inCartQty}
                              </span>
                              <button
                                type="button"
                                onClick={() => updateCartQty(product.id, 1)}
                                className="w-8 h-8 flex items-center justify-center border border-zinc-300 rounded-lg cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleAddToCart(product.id)}
                              className={`px-3.5 py-2 text-xs font-semibold text-white rounded-xl cursor-pointer ${theme.primaryBg} ${theme.primaryHover}`}
                            >
                              + {t.addToCart}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </>
        )}

        {/* VIEW 2: CATEGORIES TAB (COMPACT CATEGORY GRID + SELECTED CATEGORY PRODUCTS IMMEDIATELY BELOW) */}
        {storePage === 'categories' && (
          <div className="space-y-6">
            <section className="space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-bold text-zinc-900 font-display">{t.categories}</h2>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    {lang === 'ta'
                      ? 'நறுமணப் பிரிவை தேர்வு செய்தால் அதற்கான பொருட்கள் உடனே கீழே தெரியும்'
                      : 'Select any category below to view its products immediately underneath'}
                  </p>
                </div>
                {category !== 'all' && (
                  <button
                    type="button"
                    onClick={() => handleSelectCategory('all', 'web')}
                    className="px-3 py-1.5 text-xs font-semibold bg-white border border-zinc-200 rounded-xl hover:bg-zinc-50 cursor-pointer"
                  >
                    {lang === 'ta' ? 'அனைத்து வகைகளும் பார்' : 'Show All Categories'}
                  </button>
                )}
              </div>

              {/* Compact Horizontal Category Cards so Products stay prominently visible in the first viewport */}
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
                {categoryGridItems.map((c) => {
                  const active = category === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => handleSelectCategory(c.id, 'web')}
                      className={`p-2.5 rounded-2xl border text-left transition-all cursor-pointer flex items-center gap-3 ${
                        active
                          ? `${theme.primaryBg} text-white border-transparent shadow-sm`
                          : 'bg-white border-zinc-200 hover:border-zinc-300 text-zinc-900'
                      }`}
                    >
                      <div className="w-12 h-12 rounded-xl overflow-hidden shrink-0 bg-[#EFECE6]">
                        <ProductVisual image={c.image} alt={c.titleEn} className="w-full h-full" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold leading-snug line-clamp-2">
                          {lang === 'ta' ? c.titleTa : c.titleEn}
                        </p>
                        <p className={`text-[11px] font-mono mt-0.5 ${active ? 'text-white/85' : 'text-zinc-500'}`}>
                          {c.count} items
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Selected Category Products Displayed Immediately Below */}
            <section ref={webCatProductsRef} className="pt-5 border-t border-zinc-200 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-xl font-semibold text-zinc-900 font-display">
                    {activeCategoryObj
                      ? lang === 'ta'
                        ? activeCategoryObj.titleTa
                        : activeCategoryObj.titleEn
                      : lang === 'ta'
                        ? 'தேர்ந்தெடுத்த வகையின் பொருட்கள்'
                        : 'Selected Category Products'}
                  </h3>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    {activeCategoryObj
                      ? lang === 'ta'
                        ? activeCategoryObj.subTa
                        : activeCategoryObj.subEn
                      : ''}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as SortBy)}
                    className="px-3 py-1.5 text-xs border border-zinc-200 rounded-xl bg-white text-zinc-700 cursor-pointer"
                  >
                    <option value="featured">{lang === 'ta' ? 'வரிசை: சிறப்பு' : 'Sort: Featured'}</option>
                    <option value="price_asc">{lang === 'ta' ? 'விலை: குறைவு → அதிகம்' : 'Price: Low to High'}</option>
                    <option value="price_desc">{lang === 'ta' ? 'விலை: அதிகம் → குறைவு' : 'Price: High to Low'}</option>
                  </select>
                  <span className="text-xs text-zinc-500 font-mono tabular-nums">
                    {filteredProducts.length} items
                  </span>
                </div>
              </div>

              {filteredProducts.length === 0 ? (
                <div className="bg-white border border-zinc-200 rounded-2xl p-10 text-center space-y-3">
                  <p className="text-sm text-zinc-600">
                    {lang === 'ta' ? 'இந்த வகையில் பொருட்கள் இல்லை.' : 'No products matched this category.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => setCategory('all')}
                    className={`px-4 py-2 text-xs font-semibold text-white rounded-xl cursor-pointer ${theme.primaryBg}`}
                  >
                    {lang === 'ta' ? 'அனைத்து பொருட்களையும் பார்' : 'View All Products'}
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  {filteredProducts.map((product) => {
                    const inCartQty = cart[product.id] || 0;
                    const wished = !!wishlist[product.id];
                    return (
                      <div
                        key={product.id}
                        className="bg-white border border-zinc-200/90 rounded-2xl overflow-hidden flex flex-col justify-between transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md"
                      >
                        <div
                          className="relative aspect-[4/3] bg-[#EFECE6] cursor-pointer"
                          onClick={() => setQuickViewProduct(product)}
                        >
                          <ProductVisual image={product.image} alt={product.nameEn} className="w-full h-full" />
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setWishlist((w) => ({ ...w, [product.id]: !w[product.id] }));
                            }}
                            className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/95 flex items-center justify-center shadow-xs cursor-pointer"
                            aria-label="Save to Wishlist"
                          >
                            <Heart
                              className={`w-4 h-4 ${wished ? 'fill-rose-600 text-rose-600' : 'text-zinc-500'}`}
                            />
                          </button>
                        </div>

                        <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                          <div className="space-y-1">
                            <div className="text-xs text-zinc-500 flex items-center gap-1.5">
                              <span>{product.packWeight}</span>
                              <span aria-hidden="true">·</span>
                              <span>{product.sticksCount} sticks</span>
                              <span aria-hidden="true">·</span>
                              <span>4.9 ★</span>
                            </div>
                            <h4
                              onClick={() => setQuickViewProduct(product)}
                              className="text-sm font-semibold text-zinc-900 leading-snug cursor-pointer hover:underline"
                            >
                              {lang === 'ta' ? product.nameTa : product.nameEn}
                            </h4>
                            <p className="text-xs text-zinc-500 line-clamp-1">
                              {lang === 'ta' ? product.scentTa : product.scentEn}
                            </p>
                          </div>

                          <div className="pt-2.5 border-t border-zinc-100 flex items-center justify-between gap-2">
                            <div>
                              <span className="block text-[11px] text-zinc-500">{t.retailPriceLabel}</span>
                              <span className={`text-lg font-bold font-mono tabular-nums ${theme.primaryText}`}>
                                ₹{product.retailPrice}
                              </span>
                            </div>

                            {inCartQty > 0 ? (
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => updateCartQty(product.id, -1)}
                                  className="w-8 h-8 flex items-center justify-center border border-zinc-300 rounded-lg cursor-pointer"
                                >
                                  <Minus className="w-3.5 h-3.5" />
                                </button>
                                <span className="w-6 text-center text-xs font-mono font-bold tabular-nums">
                                  {inCartQty}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => updateCartQty(product.id, 1)}
                                  className="w-8 h-8 flex items-center justify-center border border-zinc-300 rounded-lg cursor-pointer"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleAddToCart(product.id)}
                                className={`px-3.5 py-2 text-xs font-semibold text-white rounded-xl cursor-pointer ${theme.primaryBg} ${theme.primaryHover}`}
                              >
                                + {t.addToCart}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}

        {/* VIEW 3: MY ORDERS + LIVE ORDER TRACKING LOGIC */}
        {storePage === 'orders' && (
          <section className="space-y-6">
            <div className="bg-white border border-zinc-200 rounded-2xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-semibold text-zinc-900 font-display flex items-center gap-2">
                    <Truck className={`w-5 h-5 ${theme.primaryText}`} />
                    {t.trackOrder} & {t.myOrders}
                  </h2>
                  <p className="text-xs text-zinc-500 mt-1">
                    {lang === 'ta'
                      ? 'ஆர்டர் #100 முதல் ஹோம் டெலிவரி வரை நேரடி நிலையை ஆர்டர் எண் மூலம் சரிபார்க்கவும்.'
                      : 'Enter any Order # (e.g. 100, 102, 104) or click an order below to inspect live delivery tracking.'}
                  </p>
                </div>

                <form onSubmit={handleTrackSubmit} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={trackInput}
                    onChange={(e) => setTrackInput(e.target.value)}
                    placeholder={t.enterOrderNumber}
                    className="px-3 py-2 text-xs font-mono border border-zinc-300 rounded-xl bg-zinc-50 w-44"
                  />
                  <button
                    type="submit"
                    className={`px-4 py-2 text-xs font-semibold text-white rounded-xl cursor-pointer ${theme.primaryBg} ${theme.primaryHover}`}
                  >
                    {t.trackOrder}
                  </button>
                </form>
              </div>

              {trackNotFound && (
                <p className="text-xs text-rose-600 font-medium">
                  {lang === 'ta'
                    ? 'கொடுக்கப்பட்ட ஆர்டர் எண் கிடைக்கவில்லை. #100 முதல் உள்ள எண்களை முயற்சிக்கவும்.'
                    : 'Order number not found. Try #100, #102, #104, or your new order number.'}
                </p>
              )}

              {trackedOrder && (
                <div className={`p-5 rounded-2xl border ${theme.softBorder} ${theme.softBg} space-y-5`}>
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-zinc-600 font-mono">
                        <span className={`font-bold text-sm ${theme.primaryText}`}>
                          Order #{trackedOrder.orderNumber}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{trackedOrder.trackingCode || `PP-TRK-${trackedOrder.orderNumber}`}</span>
                        <span aria-hidden="true">·</span>
                        <span>{trackedOrder.courierPartner || 'Pooja Express Logistics'}</span>
                      </div>
                      <p className="text-xs text-zinc-700 mt-1">
                        {trackedOrder.buyerName} · {trackedOrder.deliveryAddress}
                        {trackedOrder.estimatedDelivery ? ` · ETA: ${trackedOrder.estimatedDelivery}` : ''}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 no-print">
                      <button
                        type="button"
                        onClick={() => handleReorder(trackedOrder)}
                        className="px-3 py-1.5 text-xs font-semibold bg-white border border-zinc-300 rounded-xl hover:bg-zinc-50 flex items-center gap-1.5 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        {t.reorder}
                      </button>
                      <button
                        type="button"
                        onClick={() => setInvoiceOrder(trackedOrder)}
                        className="px-3 py-1.5 text-xs font-semibold bg-white border border-zinc-300 rounded-xl hover:bg-zinc-50 flex items-center gap-1.5 cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        {lang === 'ta' ? 'ரசீது' : 'Invoice'}
                      </button>
                    </div>
                  </div>

                  {/* Visual Progress Bar */}
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs font-medium">
                      <span className="text-zinc-800">
                        {lang === 'ta'
                          ? STAGE_LABELS[trackedOrder.status].ta
                          : STAGE_LABELS[trackedOrder.status].en}
                      </span>
                      <span className="font-mono tabular-nums text-zinc-700">
                        {STAGE_LABELS[trackedOrder.status].pct}% Complete
                      </span>
                    </div>
                    <div className="h-2.5 w-full bg-white rounded-full overflow-hidden border border-zinc-200">
                      <div
                        className={`h-full ${theme.primaryBg} transition-all duration-300`}
                        style={{ width: `${STAGE_LABELS[trackedOrder.status].pct}%` }}
                      />
                    </div>
                  </div>

                  {/* 5-Stage Shipment Timeline */}
                  <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
                    {trackedOrder.timeline.map((step, idx) => (
                      <div
                        key={step.stage}
                        className={`p-3 rounded-xl border text-xs ${
                          step.completed
                            ? 'bg-white border-emerald-300 text-zinc-900'
                            : 'bg-white/60 border-zinc-200 text-zinc-400'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-mono text-[10px] font-bold">0{idx + 1}</span>
                          <CheckCircle2
                            className={`w-3.5 h-3.5 ${step.completed ? 'text-emerald-600' : 'text-zinc-300'}`}
                          />
                        </div>
                        <p className="font-semibold leading-snug">
                          {lang === 'ta' ? step.labelTa : step.labelEn}
                        </p>
                        <p className="text-[10px] font-mono mt-1">{step.timestamp}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {customerOrders.length === 0 ? (
              <div className="bg-white border border-zinc-200 rounded-2xl p-10 text-center space-y-3">
                <p className="text-sm text-zinc-600">
                  {lang === 'ta' ? 'நீங்கள் இன்னும் ஆர்டர் செய்யவில்லை.' : 'You have not placed any orders yet.'}
                </p>
                <button
                  type="button"
                  onClick={() => setStorePage('home')}
                  className={`px-4 py-2 text-xs font-semibold text-white rounded-xl cursor-pointer ${theme.primaryBg}`}
                >
                  {t.shopNow}
                </button>
              </div>
            ) : (
              <div className="space-y-3.5">
                {customerOrders.map((ord) => {
                  const isTracked = trackedOrder?.orderNumber === ord.orderNumber;
                  return (
                    <div
                      key={ord.id}
                      className={`bg-white border rounded-2xl p-5 space-y-3 ${
                        isTracked ? theme.softBorder : 'border-zinc-200'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-100 pb-3">
                        <div>
                          <span className={`font-mono font-bold text-sm ${theme.primaryText}`}>
                            Order #{ord.orderNumber}
                          </span>
                          <p className="text-xs text-zinc-500 mt-0.5">
                            {ord.deliveryAddress} · {ord.paymentMethod} ({ord.paymentStatus})
                            {ord.couponCode ? ` · ${ord.couponCode}` : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="text-right">
                            <span className="text-base font-bold font-mono tabular-nums text-zinc-900 block">
                              ₹{ord.totalAmount.toLocaleString('en-IN')}
                            </span>
                            <span className="text-xs font-medium text-emerald-700">
                              {lang === 'ta' ? STAGE_LABELS[ord.status].ta : STAGE_LABELS[ord.status].en}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setInvoiceOrder(ord)}
                            className="px-3 py-1.5 text-xs font-medium border border-zinc-300 rounded-xl hover:bg-zinc-50 cursor-pointer"
                          >
                            {lang === 'ta' ? 'ரசீது' : 'Invoice'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setTrackedOrderNumber(ord.orderNumber)}
                            className={`px-3 py-1.5 text-xs font-semibold rounded-xl text-white cursor-pointer ${theme.primaryBg}`}
                          >
                            {t.trackOrder}
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-600">
                        <span>
                          {ord.items
                            .map((i) => `${lang === 'ta' ? i.productNameTa : i.productNameEn} × ${i.qty}`)
                            .join(' · ')}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleReorder(ord)}
                          className={`text-xs font-semibold hover:underline cursor-pointer ${theme.primaryText}`}
                        >
                          + {t.reorder}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* VIEW 4: CUSTOMER PROFILE & SAVED DELIVERY ADDRESSES */}
        {storePage === 'profile' && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 bg-white border border-zinc-200 rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-zinc-100 pb-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-11 h-11 rounded-full ${theme.primaryBg} text-white flex items-center justify-center font-bold shrink-0`}
                  >
                    {activeCustomer?.name.charAt(0)}
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-base font-bold text-zinc-900 truncate">{activeCustomer?.name}</h2>
                    <p className="text-xs text-zinc-500 truncate">{activeCustomer?.email}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      if (!activeCustomer) return;
                      setProfileDraft({
                        name: activeCustomer.name,
                        email: activeCustomer.email,
                        phone: activeCustomer.phone,
                        city: activeCustomer.city,
                        address: activeCustomer.address,
                      });
                      setEditingProfile((v) => !v);
                    }}
                    className="px-3 py-1.5 text-xs font-semibold border border-zinc-300 rounded-xl hover:bg-zinc-50 cursor-pointer"
                  >
                    {editingProfile ? (lang === 'ta' ? 'ரத்து' : 'Cancel') : lang === 'ta' ? 'திருத்து' : 'Edit'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAuthModalOpen(true)}
                    className={`px-3 py-1.5 text-xs font-semibold text-white rounded-xl flex items-center gap-1.5 cursor-pointer ${theme.primaryBg}`}
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    {t.signIn} / {t.signUp}
                  </button>
                </div>
              </div>

              {profileSavedMsg && (
                <p className="text-xs text-emerald-700 font-medium">
                  {lang === 'ta' ? 'முகவரி மற்றும் விவரங்கள் சேமிக்கப்பட்டது.' : 'Profile & addresses updated successfully.'}
                </p>
              )}

              {editingProfile ? (
                <form onSubmit={handleSaveProfile} className="space-y-3 text-xs">
                  <input
                    required
                    value={profileDraft.name}
                    onChange={(e) => setProfileDraft((p) => ({ ...p, name: e.target.value }))}
                    placeholder="Full Name"
                    className="w-full px-3 py-2 border border-zinc-300 rounded-xl"
                  />
                  <input
                    type="email"
                    value={profileDraft.email}
                    onChange={(e) => setProfileDraft((p) => ({ ...p, email: e.target.value }))}
                    placeholder="Email Address"
                    className="w-full px-3 py-2 border border-zinc-300 rounded-xl"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      required
                      value={profileDraft.phone}
                      onChange={(e) => setProfileDraft((p) => ({ ...p, phone: e.target.value }))}
                      placeholder="Phone"
                      className="w-full px-3 py-2 border border-zinc-300 rounded-xl"
                    />
                    <input
                      required
                      value={profileDraft.city}
                      onChange={(e) => setProfileDraft((p) => ({ ...p, city: e.target.value }))}
                      placeholder="City"
                      className="w-full px-3 py-2 border border-zinc-300 rounded-xl"
                    />
                  </div>
                  <textarea
                    rows={2}
                    required
                    value={profileDraft.address}
                    onChange={(e) => setProfileDraft((p) => ({ ...p, address: e.target.value }))}
                    placeholder="Primary Address"
                    className="w-full px-3 py-2 border border-zinc-300 rounded-xl"
                  />
                  <button
                    type="submit"
                    className={`px-4 py-2 text-xs font-semibold text-white rounded-xl cursor-pointer ${theme.primaryBg}`}
                  >
                    {lang === 'ta' ? 'மாற்றங்களை சேமி' : 'Save Profile'}
                  </button>
                </form>
              ) : (
                <div className="space-y-3 text-xs text-zinc-700">
                  <div className="flex items-center gap-2">
                    <User className="w-4 h-4 text-zinc-400" />
                    <span className="font-mono">
                      {activeCustomer?.phone} · {activeCustomer?.city}
                    </span>
                  </div>
                  <div className="flex items-start gap-2">
                    <MapPin className="w-4 h-4 text-zinc-400 shrink-0 mt-0.5" />
                    <span>{activeDeliveryAddress?.addressLine || activeCustomer?.address}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-3 pt-2 border-t border-zinc-100">
                    <button
                      type="button"
                      onClick={() => setStorePage('orders')}
                      className="p-3 bg-[#F8F7F4] rounded-xl text-left hover:bg-zinc-100 cursor-pointer"
                    >
                      <span className="text-[11px] text-zinc-500 block">{t.myOrders}</span>
                      <span className="text-lg font-bold font-mono tabular-nums text-zinc-900">
                        {customerOrders.length}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setWishlistOnly(true);
                        setStorePage('home');
                      }}
                      className="p-3 bg-[#F8F7F4] rounded-xl text-left hover:bg-zinc-100 cursor-pointer"
                    >
                      <span className="text-[11px] text-zinc-500 block">Wishlist</span>
                      <span className="text-lg font-bold font-mono tabular-nums text-zinc-900">
                        {wishlistCount}
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="lg:col-span-7 bg-white border border-zinc-200 rounded-2xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-3">
                <div>
                  <h3 className="text-base font-bold text-zinc-900 font-display flex items-center gap-2">
                    <MapPin className={`w-4 h-4 ${theme.primaryText}`} />
                    {t.savedAddresses} ({customerAddresses.length})
                  </h3>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    {lang === 'ta'
                      ? 'வீடு, அலுவலகம் அல்லது கோவில் டெலிவரி முகவரிகளைச் சேமிக்கவும்.'
                      : 'Add multiple delivery addresses and pick your default for checkout.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setAddrForm((p) => ({
                      ...p,
                      recipientName: activeCustomer?.name || '',
                      phone: activeCustomer?.phone || '',
                      city: activeCustomer?.city || '',
                      isDefault: false,
                    }));
                    setShowAddAddrForm((v) => !v);
                  }}
                  className={`px-3.5 py-2 text-xs font-semibold text-white rounded-xl flex items-center gap-1.5 cursor-pointer ${theme.primaryBg}`}
                >
                  <Plus className="w-3.5 h-3.5" />
                  {showAddAddrForm ? (lang === 'ta' ? 'ரத்து' : 'Cancel') : t.addAddress}
                </button>
              </div>

              {showAddAddrForm && (
                <form
                  onSubmit={handleAddAddress}
                  className="p-4 bg-[#F8F7F4] border border-zinc-200 rounded-xl space-y-3 text-xs"
                >
                  <div className="flex items-center gap-2">
                    {(['Home', 'Office', 'Temple'] as const).map((lbl) => (
                      <button
                        key={lbl}
                        type="button"
                        onClick={() => setAddrForm((p) => ({ ...p, label: lbl }))}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                          addrForm.label === lbl
                            ? `${theme.primaryBg} text-white border-transparent`
                            : 'bg-white border-zinc-200 text-zinc-700'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      required
                      placeholder="Recipient Name *"
                      value={addrForm.recipientName}
                      onChange={(e) => setAddrForm((p) => ({ ...p, recipientName: e.target.value }))}
                      className="px-3 py-2 border border-zinc-300 rounded-xl bg-white"
                    />
                    <input
                      required
                      placeholder="Phone *"
                      value={addrForm.phone}
                      onChange={(e) => setAddrForm((p) => ({ ...p, phone: e.target.value }))}
                      className="px-3 py-2 border border-zinc-300 rounded-xl bg-white"
                    />
                  </div>
                  <input
                    required
                    placeholder="Door No, Street, Area *"
                    value={addrForm.addressLine}
                    onChange={(e) => setAddrForm((p) => ({ ...p, addressLine: e.target.value }))}
                    className="w-full px-3 py-2 border border-zinc-300 rounded-xl bg-white"
                  />
                  <div className="grid grid-cols-2 gap-2.5">
                    <input
                      required
                      placeholder="City *"
                      value={addrForm.city}
                      onChange={(e) => setAddrForm((p) => ({ ...p, city: e.target.value }))}
                      className="px-3 py-2 border border-zinc-300 rounded-xl bg-white"
                    />
                    <input
                      placeholder="Pincode"
                      value={addrForm.pincode}
                      onChange={(e) => setAddrForm((p) => ({ ...p, pincode: e.target.value }))}
                      className="px-3 py-2 border border-zinc-300 rounded-xl bg-white font-mono"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <label className="flex items-center gap-2 text-zinc-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={addrForm.isDefault}
                        onChange={(e) => setAddrForm((p) => ({ ...p, isDefault: e.target.checked }))}
                      />
                      <span>{lang === 'ta' ? 'முதன்மை முகவரியாக்கு' : 'Set as default address'}</span>
                    </label>
                    <button
                      type="submit"
                      className={`px-4 py-2 text-xs font-semibold text-white rounded-xl cursor-pointer ${theme.primaryBg}`}
                    >
                      {lang === 'ta' ? 'முகவரியை சேமி' : 'Save Address'}
                    </button>
                  </div>
                </form>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {customerAddresses.map((addr) => (
                  <div
                    key={addr.id}
                    className={`p-4 rounded-xl border flex flex-col justify-between gap-2.5 ${
                      addr.isDefault ? `${theme.softBg} ${theme.softBorder}` : 'bg-white border-zinc-200'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-zinc-900">{addr.label}</span>
                        {addr.isDefault && (
                          <span className="text-[11px] font-semibold text-emerald-700">Default</span>
                        )}
                      </div>
                      <p className="font-semibold text-zinc-800">{addr.recipientName}</p>
                      <p className="text-zinc-600">
                        {addr.addressLine}, {addr.city} {addr.pincode}
                      </p>
                      <p className="font-mono text-[11px] text-zinc-500">{addr.phone}</p>
                    </div>
                    {!addr.isDefault && (
                      <div className="flex items-center justify-between pt-2 border-t border-zinc-100">
                        <button
                          type="button"
                          onClick={() => handleSetDefaultAddress(addr.id)}
                          className={`text-[11px] font-semibold hover:underline cursor-pointer ${theme.primaryText}`}
                        >
                          {lang === 'ta' ? 'முதன்மையாக்கு' : 'Set as Default'}
                        </button>
                        {customerAddresses.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleDeleteAddress(addr.id)}
                            className="text-zinc-400 hover:text-rose-600 cursor-pointer"
                            aria-label="Delete address"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}
      </div>

      {/* Slide-over Cart & Payment Drawer */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex justify-end">
          <div className="w-full max-w-md bg-white h-full flex flex-col shadow-2xl border-l border-zinc-200">
            <div className={`px-6 py-4 border-b border-zinc-200 ${theme.softBg} flex items-center justify-between`}>
              <h3 className="text-lg font-semibold text-zinc-900 font-display">{t.cartTitle}</h3>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                className="p-2 text-zinc-500 hover:text-zinc-900 rounded-lg hover:bg-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {cartItems.length === 0 ? (
                <div className="py-16 text-center text-sm text-zinc-500">
                  {lang === 'ta' ? 'கூடையில் பொருட்கள் இல்லை.' : 'No items in your cart yet.'}
                </div>
              ) : (
                cartItems.map(({ product, qty, lineTotal }) => (
                  <div key={product.id} className="flex items-center justify-between gap-4 pb-4 border-b border-zinc-100">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-zinc-900 truncate">
                        {lang === 'ta' ? product.nameTa : product.nameEn}
                      </p>
                      <p className="text-xs font-mono text-zinc-500 tabular-nums mt-0.5">
                        ₹{product.retailPrice} × {qty} = ₹{lineTotal.toLocaleString('en-IN')}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => updateCartQty(product.id, -1)}
                        className="w-8 h-8 flex items-center justify-center border border-zinc-200 rounded-lg cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-6 text-center text-xs font-mono tabular-nums">{qty}</span>
                      <button
                        type="button"
                        onClick={() => updateCartQty(product.id, 1)}
                        className="w-8 h-8 flex items-center justify-center border border-zinc-200 rounded-lg cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => updateCartQty(product.id, -qty)}
                        className="w-8 h-8 flex items-center justify-center text-zinc-400 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {cartItems.length > 0 && (
              <div className="p-6 border-t border-zinc-200 bg-[#F8F7F4] space-y-4 max-h-[65vh] overflow-y-auto">
                {/* Delivery Address Picker + Quick Add inside Web Cart Drawer */}
                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-zinc-800 flex items-center gap-1.5">
                      <MapPin className={`w-3.5 h-3.5 ${theme.primaryText}`} />
                      {lang === 'ta' ? 'டெலிவரி முகவரி' : 'Deliver To'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setAddrForm((p) => ({
                          ...p,
                          recipientName: activeCustomer?.name || '',
                          phone: activeCustomer?.phone || '',
                          city: activeCustomer?.city || '',
                          isDefault: false,
                        }));
                        setShowCartAddAddr((v) => !v);
                      }}
                      className={`text-[11px] font-semibold cursor-pointer ${theme.primaryText}`}
                    >
                      {showCartAddAddr ? (lang === 'ta' ? 'ரத்து' : 'Cancel') : `+ ${t.addAddress}`}
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    {customerAddresses.map((addr) => {
                      const selected = activeDeliveryAddress?.id === addr.id;
                      return (
                        <button
                          key={addr.id}
                          type="button"
                          onClick={() => setSelectedAddressId(addr.id)}
                          className={`w-full text-left p-2.5 rounded-xl border transition-colors cursor-pointer ${
                            selected ? `${theme.softBg} ${theme.softBorder} bg-white` : 'bg-white border-zinc-200'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-zinc-900">
                              {addr.label} · {addr.recipientName}
                            </span>
                            {addr.isDefault && (
                              <span className="text-[10px] font-semibold text-emerald-700">Default</span>
                            )}
                          </div>
                          <p className="text-[11px] text-zinc-600 mt-0.5">
                            {addr.addressLine}, {addr.city} {addr.pincode}
                          </p>
                        </button>
                      );
                    })}
                  </div>

                  {showCartAddAddr && (
                    <form onSubmit={handleAddAddress} className="p-3 bg-white border border-zinc-200 rounded-xl space-y-2">
                      <div className="grid grid-cols-2 gap-1.5">
                        <input
                          required
                          placeholder="Recipient *"
                          value={addrForm.recipientName}
                          onChange={(e) => setAddrForm((p) => ({ ...p, recipientName: e.target.value }))}
                          className="px-2.5 py-1.5 border border-zinc-300 rounded-lg"
                        />
                        <input
                          required
                          placeholder="Phone *"
                          value={addrForm.phone}
                          onChange={(e) => setAddrForm((p) => ({ ...p, phone: e.target.value }))}
                          className="px-2.5 py-1.5 border border-zinc-300 rounded-lg"
                        />
                      </div>
                      <input
                        required
                        placeholder="Door No, Street, Area *"
                        value={addrForm.addressLine}
                        onChange={(e) => setAddrForm((p) => ({ ...p, addressLine: e.target.value }))}
                        className="w-full px-2.5 py-1.5 border border-zinc-300 rounded-lg"
                      />
                      <div className="grid grid-cols-2 gap-1.5">
                        <input
                          required
                          placeholder="City *"
                          value={addrForm.city}
                          onChange={(e) => setAddrForm((p) => ({ ...p, city: e.target.value }))}
                          className="px-2.5 py-1.5 border border-zinc-300 rounded-lg"
                        />
                        <input
                          placeholder="Pincode"
                          value={addrForm.pincode}
                          onChange={(e) => setAddrForm((p) => ({ ...p, pincode: e.target.value }))}
                          className="px-2.5 py-1.5 border border-zinc-300 rounded-lg font-mono"
                        />
                      </div>
                      <button
                        type="submit"
                        className={`w-full py-2 text-xs font-semibold text-white rounded-lg cursor-pointer ${theme.primaryBg}`}
                      >
                        {lang === 'ta' ? 'முகவரியை சேமித்து தேர்வு செய்' : 'Save & Use Address'}
                      </button>
                    </form>
                  )}
                </div>

                {/* Dynamic Coupon Code Box */}
                <div className="space-y-2">
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Tag className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={couponInput}
                        onChange={(e) => setCouponInput(e.target.value)}
                        placeholder={customerOffers[0] ? `Promo: ${customerOffers[0].code}` : 'Promo Code'}
                        className="w-full pl-8 pr-2.5 py-1.5 text-xs font-mono border border-zinc-300 rounded-lg bg-white uppercase"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => handleApplyCoupon()}
                      className="px-3 py-1.5 text-xs font-semibold bg-zinc-900 text-white rounded-lg cursor-pointer"
                    >
                      Apply
                    </button>
                  </div>
                  {customerOffers.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {customerOffers.map((off) => (
                        <button
                          key={off.id}
                          type="button"
                          onClick={() => handleApplyCoupon(off.code)}
                          className="px-2 py-1 text-[10px] font-mono font-semibold bg-amber-50 border border-amber-200 text-amber-900 rounded cursor-pointer hover:bg-amber-100"
                        >
                          {off.code} ({off.discountType === 'percent' ? `${off.discountValue}%` : `₹${off.discountValue}`})
                        </button>
                      ))}
                    </div>
                  )}
                  {couponInfo.valid && (
                    <div className="flex items-center justify-between text-xs text-emerald-700 font-medium">
                      <span>{couponInfo.label}</span>
                      <span>-₹{couponInfo.amount}</span>
                    </div>
                  )}
                  {couponErrorMsg && <p className="text-[11px] text-rose-600">{couponErrorMsg}</p>}
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-zinc-700">{t.paymentDetails}</label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['UPI', 'Card', 'Cash on Delivery'] as const).map((method) => (
                      <button
                        key={method}
                        type="button"
                        onClick={() => setPaymentMethod(method)}
                        className={`py-2 px-2 text-xs font-medium rounded-lg border cursor-pointer ${
                          paymentMethod === method
                            ? `${theme.primaryBg} text-white border-transparent`
                            : 'bg-white text-zinc-700 border-zinc-300'
                        }`}
                      >
                        {method === 'Cash on Delivery' ? 'COD' : method}
                      </button>
                    ))}
                  </div>
                  {paymentMethod === 'UPI' && (
                    <input
                      type="text"
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value)}
                      placeholder="Enter UPI ID"
                      className="w-full px-3 py-2 text-xs font-mono border border-zinc-300 rounded-lg bg-white"
                    />
                  )}
                  {paymentMethod === 'Card' && (
                    <input
                      type="text"
                      readOnly
                      value={`VISA •••• •••• •••• ${cardLast4}`}
                      className="w-full px-3 py-2 text-xs font-mono border border-zinc-300 rounded-lg bg-white text-zinc-600"
                    />
                  )}
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-zinc-200">
                  <span className="text-sm font-medium text-zinc-700">
                    {lang === 'ta' ? 'மொத்த தொகை' : 'Order Total'}
                  </span>
                  <span className={`text-xl font-bold font-mono tabular-nums ${theme.primaryText}`}>
                    ₹{cartTotal.toLocaleString('en-IN')}
                  </span>
                </div>

                <button
                  type="button"
                  disabled={placingOrder}
                  onClick={handleCheckout}
                  className={`w-full py-3 text-white text-sm font-semibold rounded-xl cursor-pointer ${theme.primaryBg} ${theme.primaryHover}`}
                >
                  {placingOrder ? '...' : t.checkout}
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

function CustomerAuthModal({
  lang,
  theme,
  authMode,
  setAuthMode,
  signInPhone,
  setSignInPhone,
  signInPassword,
  setSignInPassword,
  signUpForm,
  setSignUpForm,
  customers,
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
  signInPhone: string;
  setSignInPhone: (v: string) => void;
  signInPassword: string;
  setSignInPassword: (v: string) => void;
  signUpForm: { name: string; phone: string; email: string; city: string; address: string; password: string };
  setSignUpForm: React.Dispatch<
    React.SetStateAction<{
      name: string;
      phone: string;
      email: string;
      city: string;
      address: string;
      password: string;
    }>
  >;
  customers: UserAccount[];
  authStatusMsg: { type: 'error' | 'pending' | 'success'; text: string } | null;
  onQuickSelect: (id: string) => void;
  onSignIn: (e: React.FormEvent) => void;
  onSignUp: (e: React.FormEvent) => void;
  onClose: () => void;
}) {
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
              {lang === 'ta' ? 'புதிய பதிவு (Sign Up)' : 'Sign Up'}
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
                value={signInPhone}
                onChange={(e) => setSignInPhone(e.target.value)}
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
                {lang === 'ta' ? 'சரிபார்த்து உள்நுழைக' : 'Sign In'}
              </button>
            </form>

            <div className="pt-3 border-t border-zinc-100 space-y-2">
              <p className="text-xs font-medium text-zinc-700">
                {lang === 'ta' ? 'டெமோ கஸ்டமர் கணக்குகள் (Quick Switch):' : 'Customer Accounts (Quick Switch):'}
              </p>
              <div className="space-y-1.5 max-h-36 overflow-y-auto">
                {customers.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onQuickSelect(c.id)}
                    className="w-full p-2.5 text-left border border-zinc-200 rounded-lg hover:bg-zinc-50 text-xs flex justify-between items-center cursor-pointer"
                  >
                    <span>
                      <span className="font-semibold text-zinc-900 block">{c.name}</span>
                      <span className="text-[11px] text-zinc-500">{c.phone}</span>
                    </span>
                    <span className="text-zinc-500">{c.city}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <form onSubmit={onSignUp} className="space-y-2.5">
            <p className="text-[11px] text-zinc-500">
              {lang === 'ta'
                ? 'புதிய கணக்கை உருவாக்கி உடனடியாக உள்நுழைந்து ஆர்டர் செய்யலாம்.'
                : 'Create your account to sign in immediately and place orders.'}
            </p>
            <input
              required
              type="text"
              placeholder={lang === 'ta' ? 'முழு பெயர் *' : 'Full Name *'}
              value={signUpForm.name}
              onChange={(e) => setSignUpForm((p) => ({ ...p, name: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg"
            />
            <input
              required
              type="tel"
              placeholder={lang === 'ta' ? 'மொபைல் எண் *' : 'Phone Number *'}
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
            <input
              type="text"
              placeholder={lang === 'ta' ? 'நகரம்' : 'City'}
              value={signUpForm.city}
              onChange={(e) => setSignUpForm((p) => ({ ...p, city: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg"
            />
            <input
              type="text"
              placeholder={lang === 'ta' ? 'முகவரி' : 'Delivery Address'}
              value={signUpForm.address}
              onChange={(e) => setSignUpForm((p) => ({ ...p, address: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg"
            />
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
              {lang === 'ta' ? 'பதிவு செய்து உள்நுழைக' : 'Create Account & Sign In'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
