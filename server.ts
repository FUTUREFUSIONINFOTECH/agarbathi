import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_OFFERS,
  INITIAL_STORE_STATE,
  ORDER_STAGES,
  buildTimeline,
  getDeliveryKindForChannel,
} from './src/data/seedData.ts';
import type {
  AppStoreState,
  CategoryItem,
  OfferCoupon,
  Order,
  OrderChannel,
  OrderStage,
  Product,
  ProductionBatch,
  RawMaterialPurchase,
  UserAccount,
} from './src/types.ts';

interface StoredUserAccount extends UserAccount {
  passwordHash?: string;
}

interface StoredAppState extends Omit<AppStoreState, 'users'> {
  users: StoredUserAccount[];
}

const PORT = 3000;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_FILE = path.join(DATA_DIR, 'store.json');
const activeSessions = new Map<string, { userId: string; role: string; createdAt: number }>();

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function sanitizeUser(u: StoredUserAccount): UserAccount {
  const { passwordHash: _removed, ...safe } = u;
  return {
    ...safe,
    verificationStatus: safe.role === 'customer' ? 'approved' : safe.verificationStatus || 'approved',
  };
}

function sanitizeStore(state: StoredAppState): AppStoreState {
  return {
    ...state,
    users: state.users.map(sanitizeUser),
  };
}

function loadStore(): StoredAppState {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(STORE_FILE)) {
      const raw = fs.readFileSync(STORE_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as StoredAppState;
      if (parsed && Array.isArray(parsed.products) && Array.isArray(parsed.orders)) {
        if (!Array.isArray(parsed.categories) || parsed.categories.length === 0) {
          parsed.categories = structuredClone(DEFAULT_CATEGORIES);
        }
        if (!Array.isArray(parsed.offers) || parsed.offers.length === 0) {
          parsed.offers = structuredClone(DEFAULT_OFFERS);
        }
        parsed.users = (parsed.users || [])
          .filter((u) => u.id !== 'cust-pending-1' || u.verificationStatus === 'approved')
          .map((u) => {
            const defaultAddresses =
              u.role === 'customer' && (!Array.isArray(u.addresses) || u.addresses.length === 0)
                ? [
                    {
                      id: `addr-${u.id}-default`,
                      label: 'Home',
                      recipientName: u.name,
                      phone: u.phone,
                      addressLine: u.address || u.city || 'Tamil Nadu',
                      city: u.city || 'Tamil Nadu',
                      pincode: '',
                      isDefault: true,
                    },
                  ]
                : u.addresses;
            return {
              ...u,
              addresses: defaultAddresses,
              verificationStatus: u.role === 'customer' ? 'approved' : u.verificationStatus || 'approved',
              distributorDiscountPct:
                u.role === 'distributor' ? (u.distributorDiscountPct ?? 5) : u.distributorDiscountPct,
            };
          });
        if (!parsed.users.some((u) => u.role === 'sub_distributor')) {
          const seedSubs = INITIAL_STORE_STATE.users.filter((u) => u.role === 'sub_distributor');
          parsed.users.push(...structuredClone(seedSubs));
        }
        parsed.orders = (parsed.orders || []).map((o) => {
          const migratedChannel =
            o.id === 'ord-105' && o.channel === 'distributor_to_customer'
              ? 'subdistributor_to_customer'
              : o.channel;
          const migratedSeller =
            o.id === 'ord-105' && o.sellerName === 'Sri Murugan Agencies'
              ? 'Sri Ganesh Pooja Stores'
              : o.sellerName;
          return {
            ...o,
            channel: migratedChannel,
            sellerName: migratedSeller,
            timeline: buildTimeline(o.status, o.createdAt, getDeliveryKindForChannel(migratedChannel)),
          };
        });
        return parsed;
      }
    }
  } catch (err) {
    console.error('Failed to read store file, using seed data:', err);
  }
  saveStore(INITIAL_STORE_STATE);
  return structuredClone(INITIAL_STORE_STATE);
}

function saveStore(state: StoredAppState): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(STORE_FILE, JSON.stringify(state, null, 2), 'utf-8');
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  let store: StoredAppState = loadStore();

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, timestamp: new Date().toISOString() });
  });

  app.get('/api/bootstrap', (_req, res) => {
    res.json(sanitizeStore(store));
  });

  app.post('/api/reset-demo', (_req, res) => {
    store = structuredClone(INITIAL_STORE_STATE);
    activeSessions.clear();
    saveStore(store);
    res.json(sanitizeStore(store));
  });

  // Register Customer (auto-approved), Distributor (pending Super Admin), or Sub-Distributor (pending Parent Distributor)
  app.post('/api/users/register', (req, res) => {
    const {
      name,
      businessName,
      businessType,
      gstNumber,
      tradeLicenseNo,
      panNumber,
      businessDocName,
      businessDocUrl,
      distributorDiscountPct,
      parentDistributorId,
      parentDistributorName,
      phone,
      email,
      city,
      address,
      addresses,
      password,
      role,
      source,
    } = req.body as Partial<UserAccount> & {
      password?: string;
      source?: 'self' | 'super_admin' | 'distributor';
    };

    if (!name || !phone || (role !== 'customer' && role !== 'distributor' && role !== 'sub_distributor')) {
      res.status(400).json({ error: 'Name, phone, and valid role are required.' });
      return;
    }

    if (source !== 'super_admin' && source !== 'distributor' && (!password || String(password).trim().length < 4)) {
      res.status(400).json({ error: 'Password of at least 4 characters is required.' });
      return;
    }

    const cleanPhone = String(phone).trim();
    const cleanEmail = email ? String(email).trim() : `${Date.now()}@example.in`;
    const duplicate = store.users.find(
      (u) =>
        u.role === role &&
        (u.phone.replace(/\s+/g, '') === cleanPhone.replace(/\s+/g, '') ||
          (email && u.email.toLowerCase() === cleanEmail.toLowerCase()))
    );
    if (duplicate) {
      res.status(409).json({
        error: 'An account with this phone or email already exists for this portal.',
      });
      return;
    }

    const parentDist =
      role === 'sub_distributor' && parentDistributorId
        ? store.users.find((u) => u.id === parentDistributorId && u.role === 'distributor')
        : undefined;

    const autoApprove = source === 'super_admin' || source === 'distributor' || role === 'customer';
    const nowIso = new Date().toISOString();
    const cleanAddress = address ? String(address).trim() : city || 'Tamil Nadu';
    const cleanCity = city ? String(city).trim() : 'Tamil Nadu';
    const initialAddresses =
      role === 'customer'
        ? Array.isArray(addresses) && addresses.length > 0
          ? addresses
          : [
              {
                id: `addr-${Date.now()}`,
                label: 'Home',
                recipientName: String(name).trim(),
                phone: cleanPhone,
                addressLine: cleanAddress,
                city: cleanCity,
                pincode: '',
                isDefault: true,
              },
            ]
        : addresses;

    const newUser: StoredUserAccount = {
      id: `${role}-${Date.now()}`,
      name: String(name).trim(),
      businessName: businessName ? String(businessName).trim() : undefined,
      businessType: businessType ? String(businessType).trim() : undefined,
      gstNumber: gstNumber ? String(gstNumber).trim().toUpperCase() : undefined,
      tradeLicenseNo: tradeLicenseNo ? String(tradeLicenseNo).trim().toUpperCase() : undefined,
      panNumber: panNumber ? String(panNumber).trim().toUpperCase() : undefined,
      businessDocName: businessDocName ? String(businessDocName).trim() : undefined,
      businessDocUrl: businessDocUrl ? String(businessDocUrl) : undefined,
      distributorDiscountPct:
        role === 'distributor'
          ? Math.min(30, Math.max(0, Number(distributorDiscountPct) || 5))
          : undefined,
      parentDistributorId:
        role === 'sub_distributor' ? parentDist?.id || parentDistributorId || 'dist-1' : undefined,
      parentDistributorName:
        role === 'sub_distributor'
          ? parentDist?.businessName || parentDist?.name || parentDistributorName || 'Sri Murugan Agencies'
          : undefined,
      phone: cleanPhone,
      email: cleanEmail,
      city: cleanCity,
      address: cleanAddress,
      addresses: initialAddresses,
      role,
      verificationStatus: autoApprove ? 'approved' : 'pending',
      verifiedAt: autoApprove ? nowIso : undefined,
      verifiedBy: autoApprove
        ? source === 'super_admin'
          ? 'Sundaramoorthy N'
          : source === 'distributor'
          ? parentDist?.name || 'Distributor Agency'
          : 'Self-Registered'
        : undefined,
      passwordHash: password && String(password).trim() ? hashPassword(String(password).trim()) : undefined,
      createdAt: nowIso,
    };

    store.users.unshift(newUser);
    saveStore(store);
    res.status(201).json(sanitizeUser(newUser));
  });

  // Customer, Distributor & Sub-Distributor Login
  app.post('/api/users/login', (req, res) => {
    const { identifier, password, role, demoQuickLogin, userId } = req.body as {
      identifier?: string;
      password?: string;
      role?: 'customer' | 'distributor' | 'sub_distributor';
      demoQuickLogin?: boolean;
      userId?: string;
    };

    let user: StoredUserAccount | undefined;
    if (demoQuickLogin && userId) {
      user = store.users.find((u) => u.id === userId && (!role || u.role === role));
    } else if (identifier) {
      const cleanId = String(identifier).trim().toLowerCase();
      const digitsOnly = cleanId.replace(/\D/g, '');
      user = store.users.find((u) => {
        if (role && u.role !== role) return false;
        const userDigits = u.phone.replace(/\D/g, '');
        return (
          u.email.toLowerCase() === cleanId ||
          u.phone.toLowerCase() === cleanId ||
          (digitsOnly.length >= 6 && userDigits.endsWith(digitsOnly))
        );
      });
    }

    if (!user) {
      res.status(404).json({ error: 'not_found', message: 'No matching account found. Please register first.' });
      return;
    }

    if (user.passwordHash && !demoQuickLogin) {
      if (!password || !verifyPassword(String(password), user.passwordHash)) {
        res.status(401).json({ error: 'invalid_password', message: 'Invalid password.' });
        return;
      }
    }

    if ((user.role === 'distributor' || user.role === 'sub_distributor') && user.verificationStatus === 'pending') {
      res.status(403).json({
        error: 'pending_verification',
        message:
          user.role === 'sub_distributor'
            ? `Your Sub-Distributor shop profile is pending approval from ${user.parentDistributorName || 'your Distributor'}.`
            : 'Your distributor profile is pending Super Admin verification.',
        user: sanitizeUser(user),
      });
      return;
    }

    if ((user.role === 'distributor' || user.role === 'sub_distributor') && user.verificationStatus === 'rejected') {
      res.status(403).json({
        error: 'rejected',
        message:
          user.rejectionReason ||
          (user.role === 'sub_distributor'
            ? 'Your registration request was declined by the Parent Distributor.'
            : 'Your registration request was declined by Super Admin.'),
        user: sanitizeUser(user),
      });
      return;
    }

    const token = crypto.randomBytes(32).toString('hex');
    activeSessions.set(token, { userId: user.id, role: user.role, createdAt: Date.now() });
    res.json({ user: sanitizeUser(user), token });
  });

  // Super Admin or Parent Distributor: Verify & Accept or Reject Partner Registration
  app.patch('/api/users/:id/verify', (req, res) => {
    const user = store.users.find((u) => u.id === req.params.id);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const { action, rejectionReason, distributorDiscountPct, verifiedBy } = req.body as {
      action: 'approve' | 'reject';
      rejectionReason?: string;
      distributorDiscountPct?: number;
      verifiedBy?: string;
    };
    if (action !== 'approve' && action !== 'reject') {
      res.status(400).json({ error: 'Action must be approve or reject.' });
      return;
    }
    user.verificationStatus = action === 'approve' ? 'approved' : 'rejected';
    user.verifiedAt = new Date().toISOString();
    user.verifiedBy = verifiedBy?.trim() || (user.role === 'sub_distributor' ? user.parentDistributorName || 'Distributor' : 'Sundaramoorthy N');
    if (action === 'approve' && distributorDiscountPct !== undefined) {
      user.distributorDiscountPct = Math.min(30, Math.max(0, Number(distributorDiscountPct) || 0));
    }
    user.rejectionReason = action === 'reject' ? (rejectionReason?.trim() || 'Profile details incomplete') : undefined;
    saveStore(store);
    res.json(sanitizeUser(user));
  });

  // Update Customer, Distributor, or Sub-Distributor Profile + Saved Addresses
  app.patch('/api/users/:id', (req, res) => {
    const user = store.users.find((u) => u.id === req.params.id);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const body = req.body as Partial<UserAccount>;
    if (body.name !== undefined) user.name = String(body.name).trim() || user.name;
    if (body.businessName !== undefined) user.businessName = String(body.businessName).trim();
    if (body.businessType !== undefined) user.businessType = String(body.businessType).trim();
    if (body.gstNumber !== undefined) user.gstNumber = String(body.gstNumber).trim().toUpperCase();
    if (body.tradeLicenseNo !== undefined) user.tradeLicenseNo = String(body.tradeLicenseNo).trim().toUpperCase();
    if (body.panNumber !== undefined) user.panNumber = String(body.panNumber).trim().toUpperCase();
    if (body.businessDocName !== undefined) user.businessDocName = String(body.businessDocName).trim();
    if (body.businessDocUrl !== undefined) user.businessDocUrl = String(body.businessDocUrl);
    if (body.distributorDiscountPct !== undefined) {
      user.distributorDiscountPct = Math.min(30, Math.max(0, Number(body.distributorDiscountPct) || 0));
    }
    if (body.phone !== undefined) user.phone = String(body.phone).trim() || user.phone;
    if (body.email !== undefined) user.email = String(body.email).trim() || user.email;
    if (body.city !== undefined) user.city = String(body.city).trim() || user.city;
    if (body.address !== undefined) user.address = String(body.address).trim() || user.address;
    if (Array.isArray(body.addresses)) {
      user.addresses = body.addresses;
      const defaultAddr = body.addresses.find((a) => a.isDefault) || body.addresses[0];
      if (defaultAddr) {
        user.address = [defaultAddr.addressLine, defaultAddr.city, defaultAddr.pincode].filter(Boolean).join(', ');
        if (defaultAddr.city) user.city = defaultAddr.city;
      }
    }
    saveStore(store);
    res.json(sanitizeUser(user));
  });

  // Manufacturer: Category Management CRUD
  app.post('/api/categories', (req, res) => {
    const body = req.body as Partial<CategoryItem>;
    if (!body.nameEn) {
      res.status(400).json({ error: 'Category English name is required.' });
      return;
    }
    const slug =
      body.slug?.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-') ||
      body.nameEn.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const newCat: CategoryItem = {
      id: `cat-${Date.now()}`,
      slug,
      nameEn: body.nameEn.trim(),
      nameTa: body.nameTa?.trim() || body.nameEn.trim(),
      descriptionEn: body.descriptionEn?.trim() || 'Handcrafted pooja essentials',
      descriptionTa: body.descriptionTa?.trim() || 'பாரம்பரிய பூஜை நறுமணப் பொருட்கள்',
      image: body.image || '/src/assets/images/product_sandalwood_incense_1796902681412.jpg',
      active: body.active !== undefined ? Boolean(body.active) : true,
    };
    store.categories.push(newCat);
    saveStore(store);
    res.status(201).json(newCat);
  });

  app.patch('/api/categories/:id', (req, res) => {
    const cat = store.categories.find((c) => c.id === req.params.id);
    if (!cat) {
      res.status(404).json({ error: 'Category not found.' });
      return;
    }
    const body = req.body as Partial<CategoryItem>;
    if (body.nameEn !== undefined) cat.nameEn = String(body.nameEn).trim() || cat.nameEn;
    if (body.nameTa !== undefined) cat.nameTa = String(body.nameTa).trim() || cat.nameTa;
    if (body.descriptionEn !== undefined) cat.descriptionEn = String(body.descriptionEn).trim();
    if (body.descriptionTa !== undefined) cat.descriptionTa = String(body.descriptionTa).trim();
    if (body.image !== undefined && body.image.trim()) cat.image = body.image;
    if (body.active !== undefined) cat.active = Boolean(body.active);
    saveStore(store);
    res.json(cat);
  });

  app.delete('/api/categories/:id', (req, res) => {
    const idx = store.categories.findIndex((c) => c.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Category not found.' });
      return;
    }
    const [removed] = store.categories.splice(idx, 1);
    saveStore(store);
    res.json({ deleted: removed.id });
  });

  // Manufacturer: Offers & Coupons CRUD
  app.post('/api/offers', (req, res) => {
    const body = req.body as Partial<OfferCoupon>;
    if (!body.code || !body.discountValue) {
      res.status(400).json({ error: 'Coupon code and discount value are required.' });
      return;
    }
    const newOffer: OfferCoupon = {
      id: `off-${Date.now()}`,
      code: String(body.code).trim().toUpperCase(),
      titleEn: body.titleEn?.trim() || `${body.code} Offer`,
      titleTa: body.titleTa?.trim() || body.titleEn?.trim() || `${body.code} சலுகை`,
      audience: body.audience || 'all',
      discountType: body.discountType || 'percent',
      discountValue: Math.max(1, Number(body.discountValue)),
      minOrderAmount: Math.max(0, Number(body.minOrderAmount) || 0),
      active: body.active !== undefined ? Boolean(body.active) : true,
      expiresAt: body.expiresAt || '2026-12-31',
    };
    store.offers.unshift(newOffer);
    saveStore(store);
    res.status(201).json(newOffer);
  });

  app.patch('/api/offers/:id', (req, res) => {
    const offer = store.offers.find((o) => o.id === req.params.id);
    if (!offer) {
      res.status(404).json({ error: 'Offer not found.' });
      return;
    }
    const body = req.body as Partial<OfferCoupon>;
    if (body.code !== undefined) offer.code = String(body.code).trim().toUpperCase() || offer.code;
    if (body.titleEn !== undefined) offer.titleEn = String(body.titleEn).trim() || offer.titleEn;
    if (body.titleTa !== undefined) offer.titleTa = String(body.titleTa).trim() || offer.titleTa;
    if (body.audience !== undefined) offer.audience = body.audience;
    if (body.discountType !== undefined) offer.discountType = body.discountType;
    if (body.discountValue !== undefined) offer.discountValue = Math.max(1, Number(body.discountValue));
    if (body.minOrderAmount !== undefined) offer.minOrderAmount = Math.max(0, Number(body.minOrderAmount));
    if (body.active !== undefined) offer.active = Boolean(body.active);
    if (body.expiresAt !== undefined) offer.expiresAt = body.expiresAt;
    saveStore(store);
    res.json(offer);
  });

  app.delete('/api/offers/:id', (req, res) => {
    const idx = store.offers.findIndex((o) => o.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Offer not found.' });
      return;
    }
    const [removed] = store.offers.splice(idx, 1);
    saveStore(store);
    res.json({ deleted: removed.id });
  });

  // Manufacturer: Add Product
  app.post('/api/products', (req, res) => {
    const body = req.body as Partial<Product>;
    if (!body.nameEn || !body.retailPrice || !body.wholesalePrice) {
      res.status(400).json({ error: 'Product name, retail price, and wholesale price are required.' });
      return;
    }
    const newProduct: Product = {
      id: `prod-${Date.now()}`,
      sku: body.sku || `KS-${Math.floor(100 + Math.random() * 900)}`,
      categoryId: body.categoryId || store.categories[0]?.id || 'cat-woody',
      nameEn: body.nameEn.trim(),
      nameTa: body.nameTa?.trim() || body.nameEn.trim(),
      scentEn: body.scentEn?.trim() || 'Natural Herbal Blend',
      scentTa: body.scentTa?.trim() || 'இயற்கை நறுமணக் கலவை',
      packWeight: body.packWeight?.trim() || '100g Box',
      sticksCount: Number(body.sticksCount) || 75,
      burnMinutes: Number(body.burnMinutes) || 40,
      image: body.image || 'svg:lavender',
      manufacturingCost: Number(body.manufacturingCost) || 35,
      wholesalePrice: Number(body.wholesalePrice),
      retailPrice: Number(body.retailPrice),
      minWholesaleQty: Number(body.minWholesaleQty) || 25,
      stockPacks: Number(body.stockPacks) || 500,
      active: true,
    };
    store.products.unshift(newProduct);
    saveStore(store);
    res.status(201).json(newProduct);
  });

  // Manufacturer: Update Product (prices, stock, image, category, MOQ, active status)
  app.patch('/api/products/:id', (req, res) => {
    const prod = store.products.find((p) => p.id === req.params.id);
    if (!prod) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    const body = req.body as Partial<Product>;
    if (body.nameEn !== undefined) prod.nameEn = String(body.nameEn).trim() || prod.nameEn;
    if (body.nameTa !== undefined) prod.nameTa = String(body.nameTa).trim() || prod.nameTa;
    if (body.scentEn !== undefined) prod.scentEn = String(body.scentEn).trim() || prod.scentEn;
    if (body.scentTa !== undefined) prod.scentTa = String(body.scentTa).trim() || prod.scentTa;
    if (body.categoryId !== undefined) prod.categoryId = body.categoryId;
    if (body.packWeight !== undefined) prod.packWeight = String(body.packWeight).trim() || prod.packWeight;
    if (body.manufacturingCost !== undefined) prod.manufacturingCost = Math.max(0, Number(body.manufacturingCost));
    if (body.wholesalePrice !== undefined) prod.wholesalePrice = Math.max(1, Number(body.wholesalePrice));
    if (body.retailPrice !== undefined) prod.retailPrice = Math.max(1, Number(body.retailPrice));
    if (body.minWholesaleQty !== undefined) prod.minWholesaleQty = Math.max(1, Number(body.minWholesaleQty));
    if (body.stockPacks !== undefined) prod.stockPacks = Math.max(0, Number(body.stockPacks));
    if (body.image !== undefined && body.image.trim()) prod.image = body.image;
    if (body.active !== undefined) prod.active = Boolean(body.active);
    saveStore(store);
    res.json(prod);
  });

  // Manufacturer: Delete Product
  app.delete('/api/products/:id', (req, res) => {
    const idx = store.products.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    const [removed] = store.products.splice(idx, 1);
    saveStore(store);
    res.json({ deleted: removed.id });
  });

  // Place Order (Customer Retail, Distributor Wholesale, or Distributor Sales Desk)
  app.post('/api/orders', (req, res) => {
    const {
      channel,
      buyerRole,
      buyerId,
      buyerName,
      buyerPhone,
      deliveryAddress,
      sellerName,
      pricingTier,
      items,
      paymentMethod,
      paymentRef,
      couponCode,
      discountAmount,
    } = req.body as {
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
    };

    if (!buyerName || !items || items.length === 0) {
      res.status(400).json({ error: 'Buyer name and at least one item are required.' });
      return;
    }

    const orderItems = items
      .map((entry) => {
        const prod = store.products.find((p) => p.id === entry.productId);
        if (!prod || entry.qty <= 0) return null;
        const unitPrice = pricingTier === 'wholesale' ? prod.wholesalePrice : prod.retailPrice;
        const unitCost =
          channel === 'distributor_to_customer' ||
          channel === 'distributor_to_subdistributor' ||
          channel === 'subdistributor_to_customer'
            ? prod.wholesalePrice
            : prod.manufacturingCost;
        if (channel === 'manufacturer_to_customer' || channel === 'manufacturer_to_distributor') {
          prod.stockPacks = Math.max(0, prod.stockPacks - entry.qty);
        }
        return {
          productId: prod.id,
          sku: prod.sku,
          productNameEn: prod.nameEn,
          productNameTa: prod.nameTa,
          qty: entry.qty,
          unitPrice,
          unitCost,
          lineTotal: unitPrice * entry.qty,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    if (orderItems.length === 0) {
      res.status(400).json({ error: 'No valid products found in order.' });
      return;
    }

    const subtotal = orderItems.reduce((sum, item) => sum + item.lineTotal, 0);
    const safeDiscount = Math.min(subtotal, Math.max(0, Number(discountAmount) || 0));
    const totalAmount = Math.max(0, subtotal - safeDiscount);
    const totalCost = orderItems.reduce((sum, item) => sum + item.unitCost * item.qty, 0);
    const orderNumber = store.nextOrderNumber;
    store.nextOrderNumber += 1;
    const nowIso = new Date().toISOString();
    const isPaidImmediate = paymentMethod !== 'Cash on Delivery' && paymentMethod !== 'Credit 15 Days';
    const orderChannel = channel || 'manufacturer_to_customer';
    const courierForChannel =
      orderChannel === 'manufacturer_to_distributor'
        ? 'Kaveri Cargo Logistics'
        : orderChannel === 'distributor_to_subdistributor'
        ? 'Distributor Agency Van'
        : orderChannel === 'subdistributor_to_customer'
        ? 'Shop Local Delivery'
        : 'ST Courier Express';

    const newOrder: Order = {
      id: `ord-${orderNumber}`,
      orderNumber,
      channel: orderChannel,
      buyerRole: buyerRole || 'customer',
      buyerId: buyerId || `guest-${Date.now()}`,
      buyerName: buyerName.trim(),
      buyerPhone: buyerPhone?.trim() || '+91 98400 00000',
      deliveryAddress: deliveryAddress?.trim() || 'Tamil Nadu',
      sellerName: sellerName || 'Pooja Products Manufactures',
      pricingTier: pricingTier || 'retail',
      items: orderItems,
      totalAmount,
      totalCost,
      discountAmount: safeDiscount > 0 ? safeDiscount : undefined,
      couponCode: couponCode?.trim() || undefined,
      trackingCode: `KS-TRK-${orderNumber}`,
      courierPartner: courierForChannel,
      estimatedDelivery: new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10),
      paymentMethod: paymentMethod || 'UPI',
      paymentStatus: isPaidImmediate ? 'Paid' : 'Pending',
      paymentRef: paymentRef?.trim() || (isPaidImmediate ? `TXN-${orderNumber}${Date.now().toString().slice(-4)}` : undefined),
      paymentVerifiedAt: isPaidImmediate ? nowIso : undefined,
      status: 'order_placed',
      timeline: buildTimeline('order_placed', nowIso, getDeliveryKindForChannel(orderChannel)),
      createdAt: nowIso,
    };

    store.orders.unshift(newOrder);
    saveStore(store);
    res.status(201).json(newOrder);
  });

  // Update Order Stage (#100 -> Delivered to Home / Distributor Office / Shop)
  app.patch('/api/orders/:orderNumber/stage', (req, res) => {
    const orderNo = Number(req.params.orderNumber);
    const { status, courierPartner, estimatedDelivery } = req.body as {
      status: OrderStage;
      courierPartner?: string;
      estimatedDelivery?: string;
    };
    const order = store.orders.find((o) => o.orderNumber === orderNo);
    if (!order) {
      res.status(404).json({ error: `Order #${orderNo} not found.` });
      return;
    }
    if (!ORDER_STAGES.some((s) => s.stage === status)) {
      res.status(400).json({ error: 'Invalid order stage.' });
      return;
    }
    order.status = status;
    if (courierPartner !== undefined && courierPartner.trim()) {
      order.courierPartner = courierPartner.trim();
    }
    if (estimatedDelivery !== undefined && estimatedDelivery.trim()) {
      order.estimatedDelivery = estimatedDelivery.trim();
    }
    if (status === 'home_delivered') {
      order.paymentStatus = 'Paid';
      order.estimatedDelivery = 'Delivered';
      if (!order.paymentVerifiedAt) {
        order.paymentVerifiedAt = new Date().toISOString();
      }
    }
    order.timeline = buildTimeline(status, order.createdAt, getDeliveryKindForChannel(order.channel));
    saveStore(store);
    res.json(order);
  });

  // Mark Order Payment Collected / Verified (for COD / Credit 15 Days / UPI Verification)
  app.patch('/api/orders/:orderNumber/payment', (req, res) => {
    const orderNo = Number(req.params.orderNumber);
    const order = store.orders.find((o) => o.orderNumber === orderNo);
    if (!order) {
      res.status(404).json({ error: `Order #${orderNo} not found.` });
      return;
    }
    const { paymentRef } = (req.body || {}) as { paymentRef?: string };
    order.paymentStatus = 'Paid';
    if (paymentRef && paymentRef.trim()) {
      order.paymentRef = paymentRef.trim();
    } else if (!order.paymentRef) {
      order.paymentRef = `VER-${orderNo}-${Date.now().toString().slice(-4)}`;
    }
    order.paymentVerifiedAt = new Date().toISOString();
    saveStore(store);
    res.json(order);
  });

  // Manufacturer: Record Raw Material Purchase
  app.post('/api/raw-materials', (req, res) => {
    const body = req.body as Partial<RawMaterialPurchase>;
    if (!body.materialNameEn || !body.quantity || !body.unitCost) {
      res.status(400).json({ error: 'Material name, quantity, and unit cost are required.' });
      return;
    }
    const qty = Number(body.quantity);
    const unitCost = Number(body.unitCost);
    const totalAmount = Math.round(qty * unitCost);
    const paidAmount = body.paidAmount !== undefined ? Number(body.paidAmount) : totalAmount;
    const paymentStatus: RawMaterialPurchase['paymentStatus'] =
      paidAmount >= totalAmount ? 'Paid' : paidAmount > 0 ? 'Partial' : 'Pending';

    const newPurchase: RawMaterialPurchase = {
      id: `rm-${Date.now()}`,
      invoiceNo: body.invoiceNo?.trim() || `RM-${1001 + store.rawMaterialPurchases.length}`,
      materialNameEn: body.materialNameEn.trim(),
      materialNameTa: body.materialNameTa?.trim() || body.materialNameEn.trim(),
      category: body.category || 'Bamboo Sticks',
      supplierName: body.supplierName?.trim() || 'Direct Supplier',
      quantity: qty,
      unit: body.unit || 'kg',
      unitCost,
      totalAmount,
      paidAmount,
      paymentStatus,
      purchaseDate: body.purchaseDate || new Date().toISOString().slice(0, 10),
    };

    store.rawMaterialPurchases.unshift(newPurchase);
    saveStore(store);
    res.status(201).json(newPurchase);
  });

  // Manufacturer: Settle Raw Material Balance
  app.patch('/api/raw-materials/:id/settle', (req, res) => {
    const item = store.rawMaterialPurchases.find((r) => r.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Purchase record not found.' });
      return;
    }
    item.paidAmount = item.totalAmount;
    item.paymentStatus = 'Paid';
    saveStore(store);
    res.json(item);
  });

  // Manufacturer: Partial or Custom Payment against Raw Material Invoice
  app.patch('/api/raw-materials/:id/pay', (req, res) => {
    const item = store.rawMaterialPurchases.find((r) => r.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Purchase record not found.' });
      return;
    }
    const { amount } = req.body as { amount: number };
    const addAmt = Math.max(0, Number(amount) || 0);
    item.paidAmount = Math.min(item.totalAmount, item.paidAmount + addAmt);
    item.paymentStatus =
      item.paidAmount >= item.totalAmount ? 'Paid' : item.paidAmount > 0 ? 'Partial' : 'Pending';
    saveStore(store);
    res.json(item);
  });

  // Manufacturer: Log Production Batch (Finished Goods Inventory + Cost Tally)
  app.post('/api/production-batches', (req, res) => {
    const { productId, packsProduced, rawMaterialUsedKg, rawMaterialCostUsed, laborOverheadCost, supervisor } =
      req.body as {
        productId: string;
        packsProduced: number;
        rawMaterialUsedKg: number;
        rawMaterialCostUsed: number;
        laborOverheadCost: number;
        supervisor: string;
      };

    const prod = store.products.find((p) => p.id === productId);
    if (!prod || !packsProduced || packsProduced <= 0) {
      res.status(400).json({ error: 'Valid product and packs produced are required.' });
      return;
    }

    const rmCost = Number(rawMaterialCostUsed) || packsProduced * (prod.manufacturingCost * 0.75);
    const laborCost = Number(laborOverheadCost) || packsProduced * (prod.manufacturingCost * 0.25);

    const newBatch: ProductionBatch = {
      id: `batch-${Date.now()}`,
      batchCode: `BATCH-${new Date().toISOString().slice(2, 7).replace('-', '')}-${String.fromCharCode(
        65 + (store.productionBatches.length % 26)
      )}`,
      productId: prod.id,
      productNameEn: prod.nameEn,
      productNameTa: prod.nameTa,
      packsProduced: Number(packsProduced),
      rawMaterialUsedKg: Number(rawMaterialUsedKg) || Math.round(Number(packsProduced) * 0.11),
      rawMaterialCostUsed: rmCost,
      laborOverheadCost: laborCost,
      totalBatchCost: rmCost + laborCost,
      date: new Date().toISOString().slice(0, 10),
      supervisor: supervisor?.trim() || 'Ramesh Babu',
    };

    prod.stockPacks += Number(packsProduced);
    store.productionBatches.unshift(newBatch);
    saveStore(store);
    res.status(201).json({ batch: newBatch, product: prod });
  });

  app.use('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  // Serve Vite or built static assets
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Kaveri Sugandh Agarbathi server running on http://localhost:${PORT}`);
  });
}

startServer();
