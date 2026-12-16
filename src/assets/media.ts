import heroCraftImg from './images/hero_agarbathi_craft_1796902681151.jpg';
import sandalwoodImg from './images/product_sandalwood_incense_1796902681412.jpg';
import jasmineImg from './images/product_jasmine_incense_1796902681644.jpg';
import sambraniImg from './images/product_dasangam_sambrani_1796902681941.jpg';
import roseImg from './images/product_rose_floral_1796902682060.jpg';

const BUNDLED_IMAGE_MAP: Record<string, string> = {
  '/src/assets/images/hero_agarbathi_craft_1796902681151.jpg': heroCraftImg,
  '/src/assets/images/product_sandalwood_incense_1796902681412.jpg': sandalwoodImg,
  '/src/assets/images/product_jasmine_incense_1796902681644.jpg': jasmineImg,
  '/src/assets/images/product_dasangam_sambrani_1796902681941.jpg': sambraniImg,
  '/src/assets/images/product_rose_floral_1796902682060.jpg': roseImg,
};

export const HERO_BANNER_SRC = heroCraftImg;

export function resolveMediaUrl(src?: string): string {
  if (!src) return '';
  if (BUNDLED_IMAGE_MAP[src]) {
    return BUNDLED_IMAGE_MAP[src];
  }
  const base = import.meta.env.BASE_URL || './';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  if (src.startsWith('/assets/')) {
    return `${normalizedBase}${src.slice(1)}`;
  }
  if (src.startsWith('/src/assets/')) {
    return `${normalizedBase}${src.slice(1)}`;
  }
  return src;
}
