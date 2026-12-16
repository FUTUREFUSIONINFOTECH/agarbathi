import { useEffect, useState } from 'react';
import { Monitor, Palette, RotateCcw, Smartphone } from 'lucide-react';
import type {
  AppStoreState,
  Language,
  Order,
  OrderChannel,
  OrderStage,
  PortalRole,
  Product,
  RawMaterialPurchase,
  UserAccount,
  ViewMode,
} from './types.ts';
import { COPY } from './i18n.ts';
import { APP_THEMES, type ThemeId } from './themes.ts';
import { CustomerPortal } from './components/CustomerPortal.tsx';
import { DistributorPortal } from './components/DistributorPortal.tsx';
import { SuperAdminPanel, type AdminSection } from './components/SuperAdminPanel.tsx';
import { MonitorFrame } from './components/MonitorFrame.tsx';

export default function App() {
  const [store, setStore] = useState<AppStoreState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [role, setRole] = useState<PortalRole>('customer');
  const [viewMode, setViewMode] = useState<ViewMode>('web');
  const [lang, setLang] = useState<Language>('ta');
  const [themeId, setThemeId] = useState<ThemeId>('amber');
  const [adminInitialSection, setAdminInitialSection] = useState<AdminSection>('overview');

  const [cartOpen, setCartOpen] = useState(false);
  const [cart, setCart] = useState<Record<string, number>>({});

  const t = COPY[lang];
  const theme = APP_THEMES[themeId];

  const fetchBootstrap = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/bootstrap');
      if (!res.ok) throw new Error('Failed to load workspace data');
      const data = (await res.json()) as AppStoreState;
      setStore(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error');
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
    gstNumber?: string;
    phone: string;
    email: string;
    city: string;
    address: string;
    password?: string;
    role: 'customer' | 'distributor';
    source?: 'self' | 'super_admin';
  }): Promise<{ user?: UserAccount; error?: string }> => {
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
    role: 'customer' | 'distributor';
    demoQuickLogin?: boolean;
    userId?: string;
  }): Promise<{ user?: UserAccount; token?: string; error?: string; message?: string }> => {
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
    rejectionReason?: string
  ): Promise<void> => {
    const res = await fetch(`/api/users/${id}/verify`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, rejectionReason }),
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
      Pick<UserAccount, 'name' | 'businessName' | 'gstNumber' | 'phone' | 'email' | 'city' | 'address'>
    >
  ): Promise<UserAccount | null> => {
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
    couponCode?: string;
    discountAmount?: number;
  }): Promise<Order | null> => {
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
    const res = await fetch('/api/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) await fetchBootstrap();
  };

  const handleUpdateProduct = async (id: string, payload: Partial<Product>) => {
    const res = await fetch(`/api/products/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) await fetchBootstrap();
  };

  const handleAddRawMaterial = async (payload: Partial<RawMaterialPurchase>) => {
    const res = await fetch('/api/raw-materials', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) await fetchBootstrap();
  };

  const handleSettleRawMaterial = async (id: string) => {
    const res = await fetch(`/api/raw-materials/${id}/settle`, { method: 'PATCH' });
    if (res.ok) await fetchBootstrap();
  };

  const handlePayRawMaterial = async (id: string, amount: number) => {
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
    const res = await fetch('/api/production-batches', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) await fetchBootstrap();
  };

  const handleUpdateOrderStage = async (orderNumber: number, status: OrderStage) => {
    const res = await fetch(`/api/orders/${orderNumber}/stage`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (res.ok) await fetchBootstrap();
  };

  const handleMarkOrderPaid = async (orderNumber: number) => {
    const res = await fetch(`/api/orders/${orderNumber}/payment`, { method: 'PATCH' });
    if (res.ok) await fetchBootstrap();
  };

  const handleResetDemo = async () => {
    const res = await fetch('/api/reset-demo', { method: 'POST' });
    if (res.ok) {
      const fresh = (await res.json()) as AppStoreState;
      setStore(fresh);
      setCart({});
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F7F4] text-zinc-900">
      {/* Live Selectable App Theme Top Accent Strip */}
      <div className={`h-1.5 w-full ${theme.topStrip} transition-colors no-print`} />

      {/* Strict 3-Zone Top Bar Contract */}
      <header className="bg-white/95 backdrop-blur-md border-b border-zinc-200 sticky top-0 z-40 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element Brand Wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setRole('customer');
            }}
            className="text-lg font-bold tracking-tight text-zinc-900 font-display whitespace-nowrap shrink-0"
          >
            {t.brand}
          </a>

          {/* Zone 2: 3 Portal Nav Links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-zinc-600">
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
              className={`flex items-center gap-2 px-4 py-2 text-xs font-semibold ${theme.primaryBg} ${theme.primaryHover} text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{lang === 'ta' ? 'டெமோ ரீசெட்' : 'Reset Demo'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Workspace Control Sub-Bar */}
      <div className={`${theme.softBg} border-b ${theme.softBorder} transition-colors no-print`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex md:hidden items-center gap-1 p-1 bg-white rounded-lg border border-zinc-200">
              {(
                [
                  { id: 'customer', label: lang === 'ta' ? 'கஸ்டமர்' : 'Customer' },
                  { id: 'distributor', label: lang === 'ta' ? 'டிஸ்ட்ரிபியூட்டர்' : 'Distributor' },
                  { id: 'super_admin', label: lang === 'ta' ? 'சூப்பர் அட்மின்' : 'Admin' },
                ] as const
              ).map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setRole(r.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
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
                <MonitorFrame url="https://kaverisugandh.in/shop">
                  <CustomerPortal
                    products={store.products}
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
                <MonitorFrame url="https://kaverisugandh.in/distributor-portal">
                  <DistributorPortal
                    products={store.products}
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
                <DistributorPortal
                  products={store.products}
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
              <MonitorFrame url="https://admin.kaverisugandh.in/super-admin">
                <SuperAdminPanel
                  key={adminInitialSection}
                  store={store}
                  lang={lang}
                  theme={theme}
                  initialSection={adminInitialSection}
                  onAddProduct={handleAddProduct}
                  onUpdateProduct={handleUpdateProduct}
                  onAddRawMaterial={handleAddRawMaterial}
                  onSettleRawMaterial={handleSettleRawMaterial}
                  onPayRawMaterial={handlePayRawMaterial}
                  onAddProductionBatch={handleAddProductionBatch}
                  onUpdateOrderStage={handleUpdateOrderStage}
                  onMarkOrderPaid={handleMarkOrderPaid}
                  onRegisterUser={handleRegisterUser}
                  onVerifyUser={handleVerifyUser}
                />
              </MonitorFrame>
            )}
          </>
        ) : null}
      </div>

      {/* Clean Minimal Footer */}
      <footer className="border-t border-zinc-200 bg-white py-6 px-4 sm:px-6 no-print">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4 text-xs text-zinc-500">
          <span>© 2026 Kaveri Sugandh Agarbathi Works · Tamil Nadu</span>
          <span>
            {lang === 'ta'
              ? 'கஸ்டமர் · டிஸ்ட்ரிபியூட்டர் · மேனுபேக்சரர் சூப்பர் அட்மின் தளம்'
              : 'Customer · Distributor · Manufacturer Super Admin Platform'}
          </span>
        </div>
      </footer>
    </div>
  );
}
