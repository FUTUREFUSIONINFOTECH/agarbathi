import { useEffect, useRef, useState } from 'react';
import { Globe, Mail, MessageCircle, Monitor, Palette, RotateCcw, Smartphone } from 'lucide-react';
import type {
  AppStoreState,
  CategoryItem,
  Language,
  OfferCoupon,
  Order,
  OrderChannel,
  OrderStage,
  PortalRole,
  Product,
  ProductionBatch,
  RawMaterialPurchase,
  UserAccount,
  ViewMode,
} from './types.ts';
import { COPY } from './i18n.ts';
import { APP_THEMES, type ThemeId } from './themes.ts';
import {
  COMPANY_CONTACT,
  COMPANY_LOGO_URL,
  INITIAL_STORE_STATE,
  ORDER_STAGES,
  buildTimeline,
  getDeliveryKindForChannel,
} from './data/seedData.ts';
import { resolveMediaUrl } from './assets/media.ts';
import { CustomerPortal } from './components/CustomerPortal.tsx';
import { DistributorPortal } from './components/DistributorPortal.tsx';
import { SubDistributorPortal } from './components/SubDistributorPortal.tsx';
import { SuperAdminPanel, type AdminSection } from './components/SuperAdminPanel.tsx';
import { MonitorFrame } from './components/MonitorFrame.tsx';
import { BrandLogo } from './components/BrandLogo.tsx';

const STATIC_STORE_KEY = 'pooja_static_store_v1';

function loadStaticStore(): AppStoreState {
  try {
    const raw = localStorage.getItem(STATIC_STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppStoreState;
      if (parsed && Array.isArray(parsed.products) && Array.isArray(parsed.orders)) {
        return parsed;
      }
    }
  } catch {
    // ignore storage errors
  }
  const fresh = structuredClone(INITIAL_STORE_STATE);
  try {
    localStorage.setItem(STATIC_STORE_KEY, JSON.stringify(fresh));
  } catch {
    // ignore storage errors
  }
  return fresh;
}

function saveStaticStore(state: AppStoreState): void {
  try {
    localStorage.setItem(STATIC_STORE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

export default function App() {
  const [store, setStore] = useState<AppStoreState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const staticModeRef = useRef(false);

  const [role, setRole] = useState<PortalRole>('customer');
  const [viewMode, setViewMode] = useState<ViewMode>('web');
  const [lang, setLang] = useState<Language>('ta');
  const [themeId, setThemeId] = useState<ThemeId>('amber');
  const [adminInitialSection, setAdminInitialSection] = useState<AdminSection>('overview');

  const [cartOpen, setCartOpen] = useState(false);
  const [cart, setCart] = useState<Record<string, number>>({});

  const t = COPY[lang];
  const theme = APP_THEMES[themeId];

  const commitStaticStore = (updater: (prev: AppStoreState) => AppStoreState): AppStoreState | null => {
    let nextState: AppStoreState | null = null;
    setStore((prev) => {
      const base = prev || loadStaticStore();
      nextState = updater(base);
      saveStaticStore(nextState);
      return nextState;
    });
    return nextState;
  };

  const fetchBootstrap = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/bootstrap');
      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.includes('application/json')) {
        staticModeRef.current = true;
        setStore(loadStaticStore());
        setError(null);
        return;
      }
      const data = (await res.json()) as AppStoreState;
      staticModeRef.current = false;
      setStore(data);
      setError(null);
    } catch {
      staticModeRef.current = true;
      setStore(loadStaticStore());
      setError(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBootstrap();
  }, []);

  const handleRegisterUser = async (payload: {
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
    password?: string;
    role: 'customer' | 'distributor' | 'sub_distributor';
    source?: 'self' | 'super_admin' | 'distributor';
  }): Promise<{ user?: UserAccount; error?: string }> => {
    if (staticModeRef.current) {
      const base = store || loadStaticStore();
      const dup = base.users.find(
        (u) =>
          u.role === payload.role &&
          ((payload.phone && u.phone.trim() === payload.phone.trim()) ||
            (payload.email && u.email.trim().toLowerCase() === payload.email.trim().toLowerCase()))
      );
      if (dup) {
        return { error: 'Account already exists with this phone or email.' };
      }
      const autoApprove =
        payload.role === 'customer' ||
        (payload.role === 'distributor' && payload.source === 'super_admin') ||
        (payload.role === 'sub_distributor' &&
          (payload.source === 'super_admin' || payload.source === 'distributor'));
      const parentDist =
        payload.role === 'sub_distributor'
          ? base.users.find((u) => u.id === payload.parentDistributorId) ||
            base.users.find((u) => u.role === 'distributor' && u.verificationStatus === 'approved')
          : undefined;
      const created: UserAccount = {
        id: `${payload.role}-${Date.now()}`,
        name: payload.name.trim(),
        businessName: payload.businessName?.trim() || undefined,
        businessType: payload.businessType?.trim() || undefined,
        gstNumber: payload.gstNumber?.trim() || undefined,
        tradeLicenseNo: payload.tradeLicenseNo?.trim() || undefined,
        panNumber: payload.panNumber?.trim() || undefined,
        businessDocName: payload.businessDocName,
        businessDocUrl: payload.businessDocUrl,
        distributorDiscountPct:
          payload.role === 'distributor' ? Number(payload.distributorDiscountPct ?? 5) : undefined,
        parentDistributorId:
          payload.role === 'sub_distributor' ? payload.parentDistributorId || parentDist?.id : undefined,
        parentDistributorName:
          payload.role === 'sub_distributor'
            ? payload.parentDistributorName || parentDist?.businessName || parentDist?.name
            : undefined,
        phone: payload.phone.trim(),
        email: payload.email.trim(),
        city: payload.city.trim(),
        address: payload.address.trim(),
        addresses:
          payload.role === 'customer'
            ? [
                {
                  id: `addr-${Date.now()}`,
                  label: 'Home',
                  recipientName: payload.name.trim(),
                  phone: payload.phone.trim(),
                  addressLine: payload.address.trim() || payload.city.trim(),
                  city: payload.city.trim(),
                  pincode: '',
                  isDefault: true,
                },
              ]
            : undefined,
        role: payload.role,
        verificationStatus: autoApprove ? 'approved' : 'pending',
        verifiedAt: autoApprove ? new Date().toISOString() : undefined,
        createdAt: new Date().toISOString(),
      };
      commitStaticStore((prev) => ({ ...prev, users: [created, ...prev.users] }));
      return { user: created };
    }

    const res = await fetch('/api/users/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      return { error: data.error || 'Registration failed.' };
    }
    const created = data as UserAccount;
    setStore((prev) => (prev ? { ...prev, users: [created, ...prev.users] } : prev));
    return { user: created };
  };

  const handleLoginUser = async (payload: {
    identifier?: string;
    password?: string;
    role: 'customer' | 'distributor' | 'sub_distributor';
    demoQuickLogin?: boolean;
    userId?: string;
  }): Promise<{ user?: UserAccount; token?: string; error?: string; message?: string }> => {
    if (staticModeRef.current) {
      const base = store || loadStaticStore();
      const ident = (payload.identifier || '').trim().toLowerCase();
      const user = payload.userId
        ? base.users.find((u) => u.id === payload.userId && u.role === payload.role)
        : base.users.find(
            (u) =>
              u.role === payload.role &&
              (u.phone.toLowerCase() === ident ||
                u.email.toLowerCase() === ident ||
                u.name.toLowerCase() === ident)
          );
      if (!user) {
        return { error: 'not_found', message: 'Account not found for this role.' };
      }
      if ((user.role === 'distributor' || user.role === 'sub_distributor') && user.verificationStatus === 'pending') {
        return {
          error: 'pending_verification',
          message:
            user.role === 'sub_distributor'
              ? 'Sub-distributor account is pending approval from Parent Distributor.'
              : 'Distributor verification is pending Super Admin approval.',
          user,
        };
      }
      if ((user.role === 'distributor' || user.role === 'sub_distributor') && user.verificationStatus === 'rejected') {
        return {
          error: 'rejected',
          message: user.rejectionReason || 'Verification declined.',
          user,
        };
      }
      return { user, token: `static-tok-${Date.now()}` };
    }

    const res = await fetch('/api/users/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      return {
        error: data.error || 'login_failed',
        message: data.message || data.error || 'Login failed.',
        user: data.user,
      };
    }
    return { user: data.user as UserAccount, token: data.token as string };
  };

  const handleVerifyUser = async (
    id: string,
    action: 'approve' | 'reject',
    rejectionReason?: string,
    distributorDiscountPct?: number
  ): Promise<void> => {
    if (staticModeRef.current) {
      commitStaticStore((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === id
            ? {
                ...u,
                verificationStatus: action === 'approve' ? 'approved' : 'rejected',
                rejectionReason: action === 'reject' ? rejectionReason || 'Verification declined' : undefined,
                distributorDiscountPct:
                  action === 'approve' && u.role === 'distributor'
                    ? (distributorDiscountPct ?? u.distributorDiscountPct ?? 5)
                    : u.distributorDiscountPct,
                verifiedAt: action === 'approve' ? new Date().toISOString() : undefined,
              }
            : u
        ),
      }));
      return;
    }

    const res = await fetch(`/api/users/${id}/verify`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, rejectionReason, distributorDiscountPct }),
    });
    if (res.ok) {
      const updated = (await res.json()) as UserAccount;
      setStore((prev) =>
        prev ? { ...prev, users: prev.users.map((u) => (u.id === id ? updated : u)) } : prev
      );
    }
  };

  const handleUpdateUser = async (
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
        | 'distributorDiscountPct'
        | 'phone'
        | 'email'
        | 'city'
        | 'address'
        | 'addresses'
      >
    >
  ): Promise<UserAccount | null> => {
    if (staticModeRef.current) {
      let updatedUser: UserAccount | null = null;
      commitStaticStore((prev) => ({
        ...prev,
        users: prev.users.map((u) => {
          if (u.id !== id) return u;
          const nextAddresses = Array.isArray(payload.addresses) ? payload.addresses : u.addresses;
          const defaultAddr = nextAddresses?.find((a) => a.isDefault) || nextAddresses?.[0];
          updatedUser = {
            ...u,
            ...payload,
            addresses: nextAddresses,
            address:
              payload.address !== undefined
                ? payload.address
                : defaultAddr
                  ? `${defaultAddr.addressLine}${defaultAddr.pincode ? `, ${defaultAddr.pincode}` : ''}`
                  : u.address,
            city: payload.city !== undefined ? payload.city : defaultAddr?.city || u.city,
          };
          return updatedUser;
        }),
      }));
      return updatedUser;
    }

    const res = await fetch(`/api/users/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return null;
    const updated = (await res.json()) as UserAccount;
    setStore((prev) =>
      prev ? { ...prev, users: prev.users.map((u) => (u.id === id ? updated : u)) } : prev
    );
    return updated;
  };

  const handlePlaceOrder = async (payload: {
    channel: OrderChannel;
    buyerRole: 'customer' | 'distributor' | 'sub_distributor';
    buyerId: string;
    buyerName: string;
    buyerPhone: string;
    deliveryAddress: string;
    sellerName: string;
    pricingTier: 'retail' | 'wholesale';
    items: { productId: string; qty: number }[];
    paymentMethod: Order['paymentMethod'];
    paymentRef?: string;
    couponCode?: string;
    discountAmount?: number;
  }): Promise<Order | null> => {
    if (staticModeRef.current) {
      const base = store || loadStaticStore();
      const nextOrderNumber =
        base.orders.reduce((max, o) => (o.orderNumber > max ? o.orderNumber : max), 99) + 1;
      const lineItems = payload.items
        .map((reqItem) => {
          const prod = base.products.find((p) => p.id === reqItem.productId);
          if (!prod || reqItem.qty <= 0) return null;
          const unitPrice = payload.pricingTier === 'wholesale' ? prod.wholesalePrice : prod.retailPrice;
          const qty = Math.floor(reqItem.qty);
          return {
            productId: prod.id,
            sku: prod.sku,
            productNameEn: prod.nameEn,
            productNameTa: prod.nameTa,
            qty,
            unitPrice,
            unitCost: prod.manufacturingCost,
            lineTotal: unitPrice * qty,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);
      if (lineItems.length === 0) return null;

      const subtotalAmount = lineItems.reduce((s, li) => s + li.lineTotal, 0);
      const discountAmount = Math.max(0, Math.min(subtotalAmount, Number(payload.discountAmount || 0)));
      const totalAmount = subtotalAmount - discountAmount;
      const totalCost = lineItems.reduce((s, li) => s + li.unitCost * li.qty, 0);
      const nowIso = new Date().toISOString();
      const created: Order = {
        id: `ord-${nextOrderNumber}`,
        orderNumber: nextOrderNumber,
        trackingCode: `PP-TRK-${nextOrderNumber}`,
        channel: payload.channel,
        buyerRole: payload.buyerRole,
        buyerId: payload.buyerId,
        buyerName: payload.buyerName,
        buyerPhone: payload.buyerPhone,
        deliveryAddress: payload.deliveryAddress,
        sellerName: payload.sellerName,
        pricingTier: payload.pricingTier,
        items: lineItems,
        discountAmount,
        couponCode: payload.couponCode,
        totalAmount,
        totalCost,
        paymentMethod: payload.paymentMethod,
        paymentStatus:
          payload.paymentMethod === 'Cash on Delivery' || payload.paymentMethod === 'Credit 15 Days'
            ? 'Pending'
            : 'Paid',
        paymentRef: payload.paymentRef,
        status: 'order_placed',
        courierPartner: 'Kaveri Express Logistics',
        estimatedDelivery: '3-4 Days',
        createdAt: nowIso,
        timeline: buildTimeline('order_placed', nowIso, getDeliveryKindForChannel(payload.channel)),
      };

      const shouldDeductMfgStock =
        payload.channel === 'manufacturer_to_customer' ||
        payload.channel === 'manufacturer_to_distributor';

      commitStaticStore((prev) => ({
        ...prev,
        orders: [created, ...prev.orders],
        products: shouldDeductMfgStock
          ? prev.products.map((p) => {
              const ordered = lineItems.find((li) => li.productId === p.id);
              return ordered ? { ...p, stockPacks: Math.max(0, p.stockPacks - ordered.qty) } : p;
            })
          : prev.products,
      }));
      return created;
    }

    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return null;
    const created = (await res.json()) as Order;
    await fetchBootstrap();
    return created;
  };

  const handleAddProduct = async (payload: Partial<Product>) => {
    if (staticModeRef.current) {
      const created: Product = {
        id: `prod-${Date.now()}`,
        sku: payload.sku || `KSA-${Math.floor(100 + Math.random() * 900)}`,
        categoryId: payload.categoryId || 'cat-woody',
        nameEn: payload.nameEn || 'New Agarbathi Product',
        nameTa: payload.nameTa || 'புதிய ஊதுபத்தி',
        scentEn: payload.scentEn || 'Temple Blend',
        scentTa: payload.scentTa || 'கோவில் நறுமணம்',
        packWeight: payload.packWeight || '100g (80 sticks)',
        sticksCount: Number(payload.sticksCount || 80),
        burnMinutes: Number(payload.burnMinutes || 45),
        image: payload.image || '/src/assets/images/product_sandalwood_incense_1796902681412.jpg',
        manufacturingCost: Number(payload.manufacturingCost || 30),
        wholesalePrice: Number(payload.wholesalePrice || 50),
        retailPrice: Number(payload.retailPrice || 75),
        minWholesaleQty: Number(payload.minWholesaleQty || 25),
        stockPacks: Number(payload.stockPacks || 500),
        active: payload.active ?? true,
      };
      commitStaticStore((prev) => ({ ...prev, products: [created, ...prev.products] }));
      return;
    }
    const res = await fetch('/api/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) await fetchBootstrap();
  };

  const handleUpdateProduct = async (id: string, payload: Partial<Product>) => {
    if (staticModeRef.current) {
      commitStaticStore((prev) => ({
        ...prev,
        products: prev.products.map((p) => (p.id === id ? { ...p, ...payload } : p)),
      }));
      return;
    }
    const res = await fetch(`/api/products/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) await fetchBootstrap();
  };

  const handleDeleteProduct = async (id: string) => {
    if (staticModeRef.current) {
      commitStaticStore((prev) => ({
        ...prev,
        products: prev.products.filter((p) => p.id !== id),
      }));
      return;
    }
    const res = await fetch(`/api/products/${id}`, { method: 'DELETE' });
    if (res.ok) await fetchBootstrap();
  };

  const handleAddCategory = async (payload: Partial<CategoryItem>) => {
    if (staticModeRef.current) {
      const created: CategoryItem = {
        id: `cat-${Date.now()}`,
        slug: payload.slug || (payload.nameEn || 'category').toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        nameEn: payload.nameEn || 'New Category',
        nameTa: payload.nameTa || 'புதிய வகை',
        descriptionEn: payload.descriptionEn || '',
        descriptionTa: payload.descriptionTa || '',
        image: payload.image || '/src/assets/images/product_sandalwood_incense_1796902681412.jpg',
        active: payload.active ?? true,
      };
      commitStaticStore((prev) => ({ ...prev, categories: [...prev.categories, created] }));
      return;
    }
    const res = await fetch('/api/categories', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) await fetchBootstrap();
  };

  const handleUpdateCategory = async (id: string, payload: Partial<CategoryItem>) => {
    if (staticModeRef.current) {
      commitStaticStore((prev) => ({
        ...prev,
        categories: prev.categories.map((c) => (c.id === id ? { ...c, ...payload } : c)),
      }));
      return;
    }
    const res = await fetch(`/api/categories/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) await fetchBootstrap();
  };

  const handleDeleteCategory = async (id: string) => {
    if (staticModeRef.current) {
      commitStaticStore((prev) => ({
        ...prev,
        categories: prev.categories.filter((c) => c.id !== id),
      }));
      return;
    }
    const res = await fetch(`/api/categories/${id}`, { method: 'DELETE' });
    if (res.ok) await fetchBootstrap();
  };

  const handleAddOffer = async (payload: Partial<OfferCoupon>) => {
    if (staticModeRef.current) {
      const created: OfferCoupon = {
        id: `off-${Date.now()}`,
        code: (payload.code || 'POOJA10').toUpperCase(),
        titleEn: payload.titleEn || 'Special Offer',
        titleTa: payload.titleTa || 'சிறப்பு சலுகை',
        audience: payload.audience || 'customer',
        discountType: payload.discountType || 'percent',
        discountValue: Number(payload.discountValue || 10),
        minOrderAmount: Number(payload.minOrderAmount || 0),
        active: payload.active ?? true,
        expiresAt: payload.expiresAt || '2026-12-31',
      };
      commitStaticStore((prev) => ({ ...prev, offers: [created, ...prev.offers] }));
      return;
    }
    const res = await fetch('/api/offers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) await fetchBootstrap();
  };

  const handleUpdateOffer = async (id: string, payload: Partial<OfferCoupon>) => {
    if (staticModeRef.current) {
      commitStaticStore((prev) => ({
        ...prev,
        offers: prev.offers.map((o) => (o.id === id ? { ...o, ...payload } : o)),
      }));
      return;
    }
    const res = await fetch(`/api/offers/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) await fetchBootstrap();
  };

  const handleDeleteOffer = async (id: string) => {
    if (staticModeRef.current) {
      commitStaticStore((prev) => ({
        ...prev,
        offers: prev.offers.filter((o) => o.id !== id),
      }));
      return;
    }
    const res = await fetch(`/api/offers/${id}`, { method: 'DELETE' });
    if (res.ok) await fetchBootstrap();
  };

  const handleAddRawMaterial = async (payload: Partial<RawMaterialPurchase>) => {
    if (staticModeRef.current) {
      const qty = Number(payload.quantity || 0);
      const unitCost = Number(payload.unitCost || 0);
      const totalAmount = Number(payload.totalAmount ?? qty * unitCost);
      const paidAmount = Number(payload.paidAmount || 0);
      const created: RawMaterialPurchase = {
        id: `rm-${Date.now()}`,
        invoiceNo: payload.invoiceNo || `RM-${Math.floor(1000 + Math.random() * 9000)}`,
        materialNameEn: payload.materialNameEn || 'Raw Material',
        materialNameTa: payload.materialNameTa || 'மூலப்பொருள்',
        category: payload.category || 'Charcoal & Wood Dust',
        supplierName: payload.supplierName || 'Supplier',
        quantity: qty,
        unit: payload.unit || 'kg',
        unitCost,
        totalAmount,
        paidAmount,
        paymentStatus: paidAmount >= totalAmount ? 'Paid' : paidAmount > 0 ? 'Partial' : 'Pending',
        purchaseDate: payload.purchaseDate || new Date().toISOString().slice(0, 10),
      };
      commitStaticStore((prev) => ({
        ...prev,
        rawMaterialPurchases: [created, ...prev.rawMaterialPurchases],
      }));
      return;
    }
    const res = await fetch('/api/raw-materials', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) await fetchBootstrap();
  };

  const handleSettleRawMaterial = async (id: string) => {
    if (staticModeRef.current) {
      commitStaticStore((prev) => ({
        ...prev,
        rawMaterialPurchases: prev.rawMaterialPurchases.map((r) =>
          r.id === id ? { ...r, paidAmount: r.totalAmount, paymentStatus: 'Paid' } : r
        ),
      }));
      return;
    }
    const res = await fetch(`/api/raw-materials/${id}/settle`, { method: 'PATCH' });
    if (res.ok) await fetchBootstrap();
  };

  const handlePayRawMaterial = async (id: string, amount: number) => {
    if (staticModeRef.current) {
      commitStaticStore((prev) => ({
        ...prev,
        rawMaterialPurchases: prev.rawMaterialPurchases.map((r) => {
          if (r.id !== id) return r;
          const nextPaid = Math.min(r.totalAmount, r.paidAmount + Math.max(0, amount));
          return {
            ...r,
            paidAmount: nextPaid,
            paymentStatus: nextPaid >= r.totalAmount ? 'Paid' : nextPaid > 0 ? 'Partial' : 'Pending',
          };
        }),
      }));
      return;
    }
    const res = await fetch(`/api/raw-materials/${id}/pay`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount }),
    });
    if (res.ok) await fetchBootstrap();
  };

  const handleAddProductionBatch = async (payload: {
    productId: string;
    packsProduced: number;
    rawMaterialUsedKg: number;
    rawMaterialCostUsed: number;
    laborOverheadCost: number;
    supervisor: string;
  }) => {
    if (staticModeRef.current) {
      commitStaticStore((prev) => {
        const prod = prev.products.find((p) => p.id === payload.productId);
        if (!prod) return prev;
        const batch: ProductionBatch = {
          id: `batch-${Date.now()}`,
          batchCode: `BATCH-${new Date().toISOString().slice(2, 7).replace('-', '')}-${Math.floor(
            10 + Math.random() * 89
          )}`,
          productId: prod.id,
          productNameEn: prod.nameEn,
          productNameTa: prod.nameTa,
          packsProduced: payload.packsProduced,
          rawMaterialUsedKg: payload.rawMaterialUsedKg,
          rawMaterialCostUsed: payload.rawMaterialCostUsed,
          laborOverheadCost: payload.laborOverheadCost,
          totalBatchCost: payload.rawMaterialCostUsed + payload.laborOverheadCost,
          date: new Date().toISOString().slice(0, 10),
          supervisor: payload.supervisor || 'Factory Floor',
        };
        return {
          ...prev,
          productionBatches: [batch, ...prev.productionBatches],
          products: prev.products.map((p) =>
            p.id === prod.id ? { ...p, stockPacks: p.stockPacks + payload.packsProduced } : p
          ),
        };
      });
      return;
    }
    const res = await fetch('/api/production-batches', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) await fetchBootstrap();
  };

  const handleUpdateOrderStage = async (
    orderNumber: number,
    status: OrderStage,
    courierPartner?: string,
    estimatedDelivery?: string
  ) => {
    if (staticModeRef.current) {
      if (!ORDER_STAGES.some((s) => s.stage === status)) return;
      commitStaticStore((prev) => ({
        ...prev,
        orders: prev.orders.map((o) =>
          o.orderNumber === orderNumber
            ? {
                ...o,
                status,
                courierPartner: courierPartner ?? o.courierPartner,
                estimatedDelivery: estimatedDelivery ?? o.estimatedDelivery,
                timeline: buildTimeline(status, o.createdAt, getDeliveryKindForChannel(o.channel)),
              }
            : o
        ),
      }));
      return;
    }
    const res = await fetch(`/api/orders/${orderNumber}/stage`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status, courierPartner, estimatedDelivery }),
    });
    if (res.ok) await fetchBootstrap();
  };

  const handleMarkOrderPaid = async (orderNumber: number, paymentRef?: string) => {
    if (staticModeRef.current) {
      commitStaticStore((prev) => ({
        ...prev,
        orders: prev.orders.map((o) =>
          o.orderNumber === orderNumber
            ? { ...o, paymentStatus: 'Paid', paymentRef: paymentRef || o.paymentRef || `REF-${orderNumber}` }
            : o
        ),
      }));
      return;
    }
    const res = await fetch(`/api/orders/${orderNumber}/payment`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paymentRef }),
    });
    if (res.ok) await fetchBootstrap();
  };

  const handleResetDemo = async () => {
    if (staticModeRef.current) {
      const fresh = structuredClone(INITIAL_STORE_STATE);
      saveStaticStore(fresh);
      setStore(fresh);
      setCart({});
      return;
    }
    const res = await fetch('/api/reset-demo', { method: 'POST' });
    if (res.ok) {
      const fresh = (await res.json()) as AppStoreState;
      setStore(fresh);
      setCart({});
    }
  };

  return (
    <div className="min-h-screen w-full overflow-x-clip flex flex-col bg-[#F8F7F4] text-zinc-900">
      {/* Live Selectable App Theme Top Accent Strip */}
      <div className={`h-1.5 w-full ${theme.topStrip} transition-colors no-print`} />

      {/* Strict 3-Zone Top Bar Contract with Prominent Brand Logo */}
      <header className="w-full bg-white/95 backdrop-blur-md border-b border-zinc-200 sticky top-0 z-40 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 min-h-20 py-2 flex items-center justify-between gap-4">
          {/* Zone 1: Brand Logo + Name */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setRole('customer');
            }}
            className="min-w-0 shrink flex items-center"
          >
            <BrandLogo
              size="lg"
              textClassName="text-base sm:text-lg xl:text-xl text-zinc-900"
              subText="Puja Samagri · Divine Essentials"
            />
          </a>

          {/* Zone 2: Portal Nav Links (Ultra-wide screens; clean compact role bar shown below 2xl) */}
          <nav className="hidden 2xl:flex items-center justify-center gap-x-4 gap-y-1 text-[13px] font-medium text-zinc-600 min-w-0 flex-wrap">
            <button
              type="button"
              onClick={() => setRole('customer')}
              className={`hover:text-zinc-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                role === 'customer' ? `${theme.primaryText} font-semibold underline underline-offset-4` : ''
              }`}
            >
              {t.customerPortal}
            </button>
            <button
              type="button"
              onClick={() => setRole('distributor')}
              className={`hover:text-zinc-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                role === 'distributor' ? `${theme.primaryText} font-semibold underline underline-offset-4` : ''
              }`}
            >
              {t.distributorPortal}
            </button>
            <button
              type="button"
              onClick={() => setRole('sub_distributor')}
              className={`hover:text-zinc-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                role === 'sub_distributor' ? `${theme.primaryText} font-semibold underline underline-offset-4` : ''
              }`}
            >
              {t.subDistributorPortal}
            </button>
            <button
              type="button"
              onClick={() => {
                setAdminInitialSection('overview');
                setRole('super_admin');
              }}
              className={`hover:text-zinc-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                role === 'super_admin' ? `${theme.primaryText} font-semibold underline underline-offset-4` : ''
              }`}
            >
              {t.adminPortal}
            </button>
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleResetDemo}
              className={`flex items-center gap-2 px-3.5 sm:px-4 py-2 text-xs font-semibold ${theme.primaryBg} ${theme.primaryHover} text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{lang === 'ta' ? 'டெமோ ரீசெட்' : 'Reset Demo'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Workspace Control Sub-Bar */}
      <div className={`w-full ${theme.softBg} border-b ${theme.softBorder} transition-colors no-print`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 max-w-full">
            <div className="flex 2xl:hidden items-center gap-1 p-1 bg-white rounded-lg border border-zinc-200 flex-wrap max-w-full">
              {(
                [
                  { id: 'customer', label: lang === 'ta' ? 'கஸ்டமர்' : 'Customer' },
                  { id: 'distributor', label: lang === 'ta' ? 'டிஸ்ட்ரிபியூட்டர்' : 'Distributor' },
                  { id: 'sub_distributor', label: lang === 'ta' ? 'சப்-டிஸ்ட் / கடை' : 'Sub-Dist / Shop' },
                  { id: 'super_admin', label: lang === 'ta' ? 'சூப்பர் அட்மின்' : 'Admin' },
                ] as const
              ).map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setRole(r.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
                    role === r.id ? `${theme.primaryBg} text-white` : 'text-zinc-700'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>

            {role !== 'super_admin' && (
              <div className="flex items-center gap-1 p-1 bg-white rounded-lg border border-zinc-200">
                <button
                  type="button"
                  onClick={() => setViewMode('web')}
                  className={`flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    viewMode === 'web'
                      ? `${theme.primaryBg} text-white`
                      : 'text-zinc-700 hover:text-zinc-900'
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5" />
                  {t.webView}
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('mobile')}
                  className={`flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    viewMode === 'mobile'
                      ? `${theme.primaryBg} text-white`
                      : 'text-zinc-700 hover:text-zinc-900'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  {t.mobileAppView}
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Live App Theme Color Swatches */}
            <div className="flex items-center gap-1.5 px-2.5 py-1 bg-white rounded-lg border border-zinc-200">
              <Palette className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
              <span className="text-[11px] font-medium text-zinc-600 hidden sm:inline">
                {t.appThemeLabel}
              </span>
              <div className="flex items-center gap-1">
                {Object.values(APP_THEMES).map((th) => {
                  const active = themeId === th.id;
                  return (
                    <button
                      key={th.id}
                      type="button"
                      onClick={() => setThemeId(th.id)}
                      title={lang === 'ta' ? th.nameTa : th.nameEn}
                      aria-label={lang === 'ta' ? th.nameTa : th.nameEn}
                      className={`w-4 h-4 rounded-full transition-transform cursor-pointer ${
                        active ? 'ring-2 ring-offset-1 ring-zinc-900 scale-110' : 'opacity-80 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: th.swatchHex }}
                    />
                  );
                })}
              </div>
              <span className="text-[11px] font-semibold text-zinc-800 ml-0.5 hidden lg:inline">
                {lang === 'ta' ? theme.nameTa : theme.nameEn}
              </span>
            </div>

            <div className="flex items-center gap-1 p-1 bg-white rounded-lg border border-zinc-200">
              <button
                type="button"
                onClick={() => setLang('ta')}
                className={`px-2.5 py-1 text-xs font-medium rounded cursor-pointer ${
                  lang === 'ta' ? 'bg-zinc-900 text-white' : 'text-zinc-600'
                }`}
              >
                தமிழ்
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-2.5 py-1 text-xs font-medium rounded cursor-pointer ${
                  lang === 'en' ? 'bg-zinc-900 text-white' : 'text-zinc-600'
                }`}
              >
                EN
              </button>
            </div>

            <button
              type="button"
              onClick={handleResetDemo}
              title="Reset Demo Data"
              className="p-2 bg-white border border-zinc-200 rounded-lg text-zinc-600 hover:text-zinc-900 cursor-pointer"
              aria-label="Reset Demo Data"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1">
        {loading && !store ? (
          <div className="max-w-7xl mx-auto px-6 py-20 space-y-4">
            <div className="h-8 w-64 bg-zinc-200 rounded animate-pulse" />
            <div className="h-64 w-full bg-zinc-200 rounded-xl animate-pulse" />
          </div>
        ) : error ? (
          <div className="max-w-xl mx-auto my-20 bg-white border border-red-200 rounded-xl p-6 text-center space-y-3">
            <p className="text-sm font-semibold text-red-700">{error}</p>
            <button
              type="button"
              onClick={fetchBootstrap}
              className="px-4 py-2 text-xs font-medium bg-zinc-900 text-white rounded-lg cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : store ? (
          <>
            {role === 'customer' &&
              (viewMode === 'web' ? (
                <MonitorFrame url="https://poojaproductsmfg.in/shop">
                  <CustomerPortal
                    products={store.products}
                    categories={store.categories || []}
                    offers={store.offers || []}
                    users={store.users}
                    orders={store.orders}
                    lang={lang}
                    viewMode={viewMode}
                    theme={theme}
                    onPlaceOrder={handlePlaceOrder}
                    onRegisterUser={handleRegisterUser}
                    onLoginUser={handleLoginUser}
                    onUpdateUser={handleUpdateUser}
                    cartOpen={cartOpen}
                    setCartOpen={setCartOpen}
                    cart={cart}
                    setCart={setCart}
                  />
                </MonitorFrame>
              ) : (
                <CustomerPortal
                  products={store.products}
                  categories={store.categories || []}
                  offers={store.offers || []}
                  users={store.users}
                  orders={store.orders}
                  lang={lang}
                  viewMode={viewMode}
                  theme={theme}
                  onPlaceOrder={handlePlaceOrder}
                  onRegisterUser={handleRegisterUser}
                  onLoginUser={handleLoginUser}
                  onUpdateUser={handleUpdateUser}
                  cartOpen={cartOpen}
                  setCartOpen={setCartOpen}
                  cart={cart}
                  setCart={setCart}
                />
              ))}

            {role === 'distributor' &&
              (viewMode === 'web' ? (
                <MonitorFrame url="https://poojaproductsmfg.in/distributor-portal">
                  <DistributorPortal
                    products={store.products}
                    categories={store.categories || []}
                    offers={store.offers || []}
                    users={store.users}
                    orders={store.orders}
                    lang={lang}
                    viewMode={viewMode}
                    theme={theme}
                    onPlaceOrder={handlePlaceOrder}
                    onRegisterUser={handleRegisterUser}
                    onLoginUser={handleLoginUser}
                    onUpdateUser={handleUpdateUser}
                    onVerifyUser={handleVerifyUser}
                    onMarkOrderPaid={handleMarkOrderPaid}
                    onUpdateOrderStage={handleUpdateOrderStage}
                  />
                </MonitorFrame>
              ) : (
                <DistributorPortal
                  products={store.products}
                  categories={store.categories || []}
                  offers={store.offers || []}
                  users={store.users}
                  orders={store.orders}
                  lang={lang}
                  viewMode={viewMode}
                  theme={theme}
                  onPlaceOrder={handlePlaceOrder}
                  onRegisterUser={handleRegisterUser}
                  onLoginUser={handleLoginUser}
                  onUpdateUser={handleUpdateUser}
                  onVerifyUser={handleVerifyUser}
                  onMarkOrderPaid={handleMarkOrderPaid}
                  onUpdateOrderStage={handleUpdateOrderStage}
                />
              ))}

            {role === 'sub_distributor' &&
              (viewMode === 'web' ? (
                <MonitorFrame url="https://poojaproductsmfg.in/sub-distributor-portal">
                  <SubDistributorPortal
                    products={store.products}
                    categories={store.categories || []}
                    offers={store.offers || []}
                    users={store.users}
                    orders={store.orders}
                    lang={lang}
                    viewMode={viewMode}
                    theme={theme}
                    onPlaceOrder={handlePlaceOrder}
                    onRegisterUser={handleRegisterUser}
                    onLoginUser={handleLoginUser}
                    onUpdateUser={handleUpdateUser}
                    onMarkOrderPaid={handleMarkOrderPaid}
                    onUpdateOrderStage={handleUpdateOrderStage}
                  />
                </MonitorFrame>
              ) : (
                <SubDistributorPortal
                  products={store.products}
                  categories={store.categories || []}
                  offers={store.offers || []}
                  users={store.users}
                  orders={store.orders}
                  lang={lang}
                  viewMode={viewMode}
                  theme={theme}
                  onPlaceOrder={handlePlaceOrder}
                  onRegisterUser={handleRegisterUser}
                  onLoginUser={handleLoginUser}
                  onUpdateUser={handleUpdateUser}
                  onMarkOrderPaid={handleMarkOrderPaid}
                  onUpdateOrderStage={handleUpdateOrderStage}
                />
              ))}

            {role === 'super_admin' && (
              <MonitorFrame url="https://admin.poojaproductsmfg.in/super-admin">
                <SuperAdminPanel
                  key={adminInitialSection}
                  store={store}
                  lang={lang}
                  theme={theme}
                  initialSection={adminInitialSection}
                  onAddProduct={handleAddProduct}
                  onUpdateProduct={handleUpdateProduct}
                  onDeleteProduct={handleDeleteProduct}
                  onAddCategory={handleAddCategory}
                  onUpdateCategory={handleUpdateCategory}
                  onDeleteCategory={handleDeleteCategory}
                  onAddOffer={handleAddOffer}
                  onUpdateOffer={handleUpdateOffer}
                  onDeleteOffer={handleDeleteOffer}
                  onAddRawMaterial={handleAddRawMaterial}
                  onSettleRawMaterial={handleSettleRawMaterial}
                  onPayRawMaterial={handlePayRawMaterial}
                  onAddProductionBatch={handleAddProductionBatch}
                  onUpdateOrderStage={handleUpdateOrderStage}
                  onMarkOrderPaid={handleMarkOrderPaid}
                  onRegisterUser={handleRegisterUser}
                  onUpdateUser={handleUpdateUser}
                  onVerifyUser={handleVerifyUser}
                />
              </MonitorFrame>
            )}
          </>
        ) : null}
      </div>

      {/* Bottom Footer: Client Brand + Future Fusion Info Tech Company Logo & Details */}
      <footer className="border-t border-zinc-200 bg-white py-6 px-4 sm:px-6 no-print">
        <div className="max-w-7xl mx-auto space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-zinc-500">
            <div className="flex items-center gap-3">
              <BrandLogo size="md" textClassName="text-sm sm:text-base text-zinc-800" />
              <span>· Tamil Nadu</span>
            </div>
            <span>
              {lang === 'ta'
                ? 'கஸ்டமர் · டிஸ்ட்ரிபியூட்டர் · சப்-டிஸ்ட்ரிபியூட்டர் · மேனுபேக்சரர் சூப்பர் அட்மின் தளம்'
                : 'Customer · Distributor · Sub-Distributor · Manufacturer Super Admin Platform'}
            </span>
          </div>

          <div className="pt-4 border-t border-zinc-200 flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
            <a
              href={COMPANY_CONTACT.website}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center bg-white rounded-xl border border-zinc-200 px-3.5 py-2 shadow-xs hover:border-blue-300 transition-colors shrink-0"
            >
              <img
                src={resolveMediaUrl(COMPANY_LOGO_URL)}
                alt={COMPANY_CONTACT.name}
                className="h-12 sm:h-14 w-auto object-contain"
              />
            </a>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2.5 text-xs sm:text-sm text-zinc-700">
              <a
                href={`mailto:${COMPANY_CONTACT.email}`}
                className="inline-flex items-center gap-2 hover:text-blue-700 transition-colors font-medium"
              >
                <Mail className="w-4 h-4 text-blue-600 shrink-0" />
                <span>
                  <span className="text-zinc-500 font-normal">E-Mail: </span>
                  {COMPANY_CONTACT.email}
                </span>
              </a>

              <a
                href={COMPANY_CONTACT.whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 hover:text-emerald-700 transition-colors font-medium"
              >
                <MessageCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  <span className="text-zinc-500 font-normal">WhatsApp: </span>
                  <span className="font-mono">{COMPANY_CONTACT.whatsappDisplay}</span>
                </span>
              </a>

              <a
                href={COMPANY_CONTACT.website}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 hover:text-blue-700 transition-colors font-medium"
              >
                <Globe className="w-4 h-4 text-blue-600 shrink-0" />
                <span>
                  <span className="text-zinc-500 font-normal">Website: </span>
                  {COMPANY_CONTACT.website}
                </span>
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
