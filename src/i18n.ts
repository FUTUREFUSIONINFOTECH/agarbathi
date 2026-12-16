import type { Language } from './types.ts';

export const COPY: Record<
  Language,
  {
    brand: string;
    customerPortal: string;
    distributorPortal: string;
    adminPortal: string;
    webView: string;
    mobileAppView: string;
    appThemeLabel: string;
    heroTitle: string;
    heroSubtitle: string;
    shopNow: string;
    retailPriceLabel: string;
    wholesalePriceLabel: string;
    mfgCostLabel: string;
    addToCart: string;
    cartTitle: string;
    checkout: string;
    signIn: string;
    signUp: string;
    profile: string;
    myOrders: string;
    paymentDetails: string;
    categories: string;
    home: string;
    distWholesaleTab: string;
    distSalesDeskTab: string;
    distReportsTab: string;
    distRevenueBrought: string;
    sellToCustomer: string;
    sellToDistributor: string;
    adminOverview: string;
    adminProducts: string;
    adminRawMaterials: string;
    adminProduction: string;
    adminOrders: string;
    adminPartners: string;
    adminReports: string;
    trackOrder: string;
    enterOrderNumber: string;
    reorder: string;
    distInventoryTab: string;
    distOrdersTab: string;
    purchaseReportTitle: string;
    salesReportTitle: string;
    distributorSalesLabel: string;
    customerSalesLabel: string;
    exportCsv: string;
    printReport: string;
    pendingApproval: string;
    verifyAndAccept: string;
    verifiedLabel: string;
    registrationSubmitted: string;
  }
> = {
  ta: {
    brand: 'காவேரி சுகந்த்',
    customerPortal: 'கஸ்டமர் போர்டல்',
    distributorPortal: 'டிஸ்ட்ரிபியூட்டர் போர்டல்',
    adminPortal: 'சூப்பர் அட்மின் & மேனுபேக்சரர்',
    webView: 'வெப்சைட் (மானிட்டர்)',
    mobileAppView: 'மொபைல் ஆப்',
    appThemeLabel: 'ஆப் தீம்:',
    heroTitle: 'பாரம்பரிய நறுமண அகர்பத்தி தயாரிப்பு & விநியோகம்',
    heroSubtitle:
      'சந்தனம், மல்லிகை, தசாங்கம் மற்றும் பன்னீர் ரோஜா ஊதுபத்திகளை நேரடியாக ஆன்லைனில் வாங்கவும். ஆர்டர் #100 முதல் ஹோம் டெலிவரி வரை உடனுக்குடன் பெறலாம்.',
    shopNow: 'பொருட்களை வாங்க',
    retailPriceLabel: 'ரீடெய்ல் விலை (MRP)',
    wholesalePriceLabel: 'ஹோல்சேல் விலை',
    mfgCostLabel: 'தயாரிப்பு செலவு',
    addToCart: 'கார்ட்டில் சேர்',
    cartTitle: 'வாங்கும் கூடை (Cart)',
    checkout: 'பணம் செலுத்தி ஆர்டர் செய்',
    signIn: 'உள்நுழைக',
    signUp: 'புதிய பதிவு',
    profile: 'ப்ரொபைல்',
    myOrders: 'எனது ஆர்டர்கள்',
    paymentDetails: 'பேமெண்ட் விவரங்கள்',
    categories: 'வகைகள்',
    home: 'முகப்பு',
    distWholesaleTab: 'ஹோல்சேல் ஷாப்',
    distSalesDeskTab: 'விற்பனை டெஸ்க்',
    distReportsTab: 'வருமானம் & ரிப்போர்ட்',
    distRevenueBrought: 'டிஸ்ட்ரிபியூட்டர் கொண்டு வந்த மொத்த வருமானம்',
    sellToCustomer: 'கஸ்டமருக்கு ரீடெய்ல் விற்பனை',
    sellToDistributor: 'டிஸ்ட்ரிபியூட்டருக்கு ஹோல்சேல் விற்பனை',
    adminOverview: 'மேலோட்டம் & டேலி',
    adminProducts: 'தயாரிப்பு பட்டியல்',
    adminRawMaterials: 'ரா மெட்டீரியல்ஸ் டேலி',
    adminProduction: 'தயாரிப்பு பேட்ச்',
    adminOrders: 'ஆர்டர் #100+ டெலிவரி',
    adminPartners: 'கஸ்டமர் & டிஸ்ட்ரிபியூட்டர்',
    adminReports: 'பர்சேஸ் & சேல்ஸ் ரிப்போர்ட்',
    trackOrder: 'ஆர்டர் டிராக் செய்',
    enterOrderNumber: 'ஆர்டர் எண் (உம்: 102)',
    reorder: 'மீண்டும் ஆர்டர் செய்',
    distInventoryTab: 'கையிருப்பு & கடன்',
    distOrdersTab: 'ஃபேக்டரி ஆர்டர்கள்',
    purchaseReportTitle: 'மேனுபேக்சரர் ரா மெட்டீரியல்ஸ் பர்சேஸ் ரிப்போர்ட்',
    salesReportTitle: 'மேனுபேக்சரர் சேல்ஸ் ரிப்போர்ட் (டிஸ்ட்ரிபியூட்டர் vs கஸ்டமர்)',
    distributorSalesLabel: 'டிஸ்ட்ரிபியூட்டர் விற்பனை (ஹோல்சேல்)',
    customerSalesLabel: 'கஸ்டமர் நேரடி விற்பனை (ரீடெய்ல்)',
    exportCsv: 'CSV பதிவிறக்கம்',
    printReport: 'ரிப்போர்ட் பிரிண்ட்',
    pendingApproval: 'சூப்பர் அட்மின் ஒப்புதல் நிலுவையில்',
    verifyAndAccept: 'சரிபார்த்து ஏற்றுக்கொள்',
    verifiedLabel: 'சரிபார்க்கப்பட்டது',
    registrationSubmitted: 'பதிவு கோரிக்கை சூப்பர் அட்மினுக்கு அனுப்பப்பட்டது',
  },
  en: {
    brand: 'Kaveri Sugandh',
    customerPortal: 'Customer Portal',
    distributorPortal: 'Distributor Portal',
    adminPortal: 'Super Admin & Manufacturer',
    webView: 'Website (Monitor)',
    mobileAppView: 'Mobile App',
    appThemeLabel: 'App Theme:',
    heroTitle: 'Heritage Agarbathi Manufacturing & Direct Distribution',
    heroSubtitle:
      'Pure sandalwood, Madurai jasmine, temple sambrani, and traditional floral incense crafted at our manufacturing unit. Shop online with live delivery updates.',
    shopNow: 'Shop Collection',
    retailPriceLabel: 'Retail Price (MRP)',
    wholesalePriceLabel: 'Wholesale Price',
    mfgCostLabel: 'Mfg. Cost',
    addToCart: 'Add to Cart',
    cartTitle: 'Shopping Cart',
    checkout: 'Pay & Confirm Order',
    signIn: 'Sign In',
    signUp: 'Sign Up',
    profile: 'Profile',
    myOrders: 'My Orders',
    paymentDetails: 'Payment Details',
    categories: 'Categories',
    home: 'Home',
    distWholesaleTab: 'Wholesale Shop',
    distSalesDeskTab: 'Sales Desk',
    distReportsTab: 'Revenue & Reports',
    distRevenueBrought: 'Total Revenue Brought by Distributor',
    sellToCustomer: 'Sell to Customer (Retail Price)',
    sellToDistributor: 'Sell to Sub-Distributor (Wholesale Price)',
    adminOverview: 'Tally Overview',
    adminProducts: 'Product Catalog',
    adminRawMaterials: 'Raw Materials Tally',
    adminProduction: 'Production Batches',
    adminOrders: 'Order #100+ Pipeline',
    adminPartners: 'Customers & Partners',
    adminReports: 'Purchase & Sales Reports',
    trackOrder: 'Track Order',
    enterOrderNumber: 'Order # (e.g. 102)',
    reorder: 'Reorder Items',
    distInventoryTab: 'Stock & Credit',
    distOrdersTab: 'Factory Orders',
    purchaseReportTitle: 'Manufacturer Raw Material Purchase Report',
    salesReportTitle: 'Manufacturer Sales Report (Distributor vs Customer)',
    distributorSalesLabel: 'Distributor Sales (Wholesale)',
    customerSalesLabel: 'Direct Customer Sales (Retail)',
    exportCsv: 'Download CSV',
    printReport: 'Print Report',
    pendingApproval: 'Pending Super Admin Verification',
    verifyAndAccept: 'Verify & Accept',
    verifiedLabel: 'Verified',
    registrationSubmitted: 'Registration sent to Super Admin for verification',
  },
};
