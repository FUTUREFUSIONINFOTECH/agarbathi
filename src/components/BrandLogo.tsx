import { useState } from 'react';
import { APP_LOGO_URL, APP_NAME_EN } from '../data/seedData.ts';
import { resolveMediaUrl } from '../assets/media.ts';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showText?: boolean;
  textClassName?: string;
  subText?: string;
  subTextClassName?: string;
}

export function BrandLogo({
  size = 'md',
  showText = true,
  textClassName = 'text-zinc-900',
  subText,
  subTextClassName = 'text-zinc-500',
}: BrandLogoProps) {
  const [imgError, setImgError] = useState(false);

  const dim =
    size === 'sm'
      ? 'w-11 h-11'
      : size === 'lg'
        ? 'w-16 h-16'
        : size === 'xl'
          ? 'w-24 h-24 sm:w-28 sm:h-28'
          : 'w-14 h-14';

  return (
    <span className="inline-flex items-center gap-3 min-w-0 max-w-full">
      <span
        className={`${dim} rounded-full overflow-hidden ring-2 ring-amber-400/90 bg-[#4A0D10] shadow-md shrink-0 flex items-center justify-center`}
      >
        {!imgError ? (
          <img
            src={resolveMediaUrl(APP_LOGO_URL)}
            alt={APP_NAME_EN}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover object-center scale-[1.03]"
          />
        ) : (
          <span className="text-sm font-bold text-amber-200 font-display">PP</span>
        )}
      </span>
      {showText && (
        <span className="flex flex-col leading-tight min-w-0">
          <span className={`font-display font-bold tracking-tight whitespace-nowrap truncate ${textClassName}`}>
            {APP_NAME_EN}
          </span>
          {subText && (
            <span className={`text-[10px] font-medium whitespace-nowrap truncate ${subTextClassName}`}>
              {subText}
            </span>
          )}
        </span>
      )}
    </span>
  );
}
