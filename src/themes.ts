export type ThemeId = 'amber' | 'rose' | 'teal' | 'indigo' | 'emerald' | 'crimson';

export interface AppTheme {
  id: ThemeId;
  nameEn: string;
  nameTa: string;
  swatchHex: string;
  primaryBg: string;
  primaryHover: string;
  primaryText: string;
  softBg: string;
  softBorder: string;
  badgeBg: string;
  ringFocus: string;
  gradientHero: string;
  topStrip: string;
}

export const APP_THEMES: Record<ThemeId, AppTheme> = {
  amber: {
    id: 'amber',
    nameEn: 'Saffron Gold',
    nameTa: 'குங்குமம் கோல்ட்',
    swatchHex: '#B45309',
    primaryBg: 'bg-amber-700',
    primaryHover: 'hover:bg-amber-800',
    primaryText: 'text-amber-700',
    softBg: 'bg-amber-50',
    softBorder: 'border-amber-200',
    badgeBg: 'bg-amber-100 text-amber-900',
    ringFocus: 'focus:border-amber-700 focus:ring-amber-700/20',
    gradientHero: 'from-amber-700 via-orange-600 to-amber-800',
    topStrip: 'bg-amber-600',
  },
  rose: {
    id: 'rose',
    nameEn: 'Lotus Rose',
    nameTa: 'தாமரை ரோஸ்',
    swatchHex: '#BE123C',
    primaryBg: 'bg-rose-700',
    primaryHover: 'hover:bg-rose-800',
    primaryText: 'text-rose-700',
    softBg: 'bg-rose-50',
    softBorder: 'border-rose-200',
    badgeBg: 'bg-rose-100 text-rose-900',
    ringFocus: 'focus:border-rose-700 focus:ring-rose-700/20',
    gradientHero: 'from-rose-700 via-pink-600 to-rose-800',
    topStrip: 'bg-rose-600',
  },
  teal: {
    id: 'teal',
    nameEn: 'Peacock Teal',
    nameTa: 'மயில் டீல்',
    swatchHex: '#0F766E',
    primaryBg: 'bg-teal-700',
    primaryHover: 'hover:bg-teal-800',
    primaryText: 'text-teal-700',
    softBg: 'bg-teal-50',
    softBorder: 'border-teal-200',
    badgeBg: 'bg-teal-100 text-teal-900',
    ringFocus: 'focus:border-teal-700 focus:ring-teal-700/20',
    gradientHero: 'from-teal-700 via-cyan-700 to-teal-900',
    topStrip: 'bg-teal-600',
  },
  indigo: {
    id: 'indigo',
    nameEn: 'Royal Indigo',
    nameTa: 'ராயல் இண்டிகோ',
    swatchHex: '#4338CA',
    primaryBg: 'bg-indigo-700',
    primaryHover: 'hover:bg-indigo-800',
    primaryText: 'text-indigo-700',
    softBg: 'bg-indigo-50',
    softBorder: 'border-indigo-200',
    badgeBg: 'bg-indigo-100 text-indigo-900',
    ringFocus: 'focus:border-indigo-700 focus:ring-indigo-700/20',
    gradientHero: 'from-indigo-700 via-violet-700 to-indigo-900',
    topStrip: 'bg-indigo-600',
  },
  emerald: {
    id: 'emerald',
    nameEn: 'Tulsi Emerald',
    nameTa: 'துளசி பச்சை',
    swatchHex: '#047857',
    primaryBg: 'bg-emerald-700',
    primaryHover: 'hover:bg-emerald-800',
    primaryText: 'text-emerald-700',
    softBg: 'bg-emerald-50',
    softBorder: 'border-emerald-200',
    badgeBg: 'bg-emerald-100 text-emerald-900',
    ringFocus: 'focus:border-emerald-700 focus:ring-emerald-700/20',
    gradientHero: 'from-emerald-700 via-green-700 to-emerald-900',
    topStrip: 'bg-emerald-600',
  },
  crimson: {
    id: 'crimson',
    nameEn: 'Kumkum Red',
    nameTa: 'குங்குமம் சிவப்பு',
    swatchHex: '#B91C1C',
    primaryBg: 'bg-red-700',
    primaryHover: 'hover:bg-red-800',
    primaryText: 'text-red-700',
    softBg: 'bg-red-50',
    softBorder: 'border-red-200',
    badgeBg: 'bg-red-100 text-red-900',
    ringFocus: 'focus:border-red-700 focus:ring-red-700/20',
    gradientHero: 'from-red-700 via-rose-700 to-red-900',
    topStrip: 'bg-red-600',
  },
};
