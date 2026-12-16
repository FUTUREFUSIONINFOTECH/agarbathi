import { useState } from 'react';
import { Flame } from 'lucide-react';
import { resolveMediaUrl } from '../assets/media.ts';

interface ProductVisualProps {
  image: string;
  alt: string;
  className?: string;
}

export function ProductVisual({ image, alt, className = '' }: ProductVisualProps) {
  const [imgError, setImgError] = useState(false);

  if (image === 'svg:lavender') {
    return (
      <div
        className={`relative flex items-center justify-center bg-[#EFECE6] overflow-hidden ${className}`}
        aria-label={alt}
      >
        <svg viewBox="0 0 320 240" className="w-full h-full" fill="none">
          <rect width="320" height="240" fill="#EFECE6" />
          <rect x="86" y="42" width="84" height="156" rx="4" fill="#3F3A4D" />
          <rect x="94" y="54" width="68" height="132" rx="2" stroke="#D6C7B2" strokeWidth="1" />
          <text
            x="128"
            y="108"
            textAnchor="middle"
            fill="#F4EFE6"
            fontSize="11"
            fontFamily="Georgia, serif"
            letterSpacing="1.5"
          >
            NILGIRI
          </text>
          <text
            x="128"
            y="124"
            textAnchor="middle"
            fill="#D6C7B2"
            fontSize="8.5"
            fontFamily="sans-serif"
            letterSpacing="1.8"
          >
            LAVENDER
          </text>
          <line x1="108" y1="138" x2="148" y2="138" stroke="#A78BFA" strokeWidth="1" />
          <g stroke="#4A3F35" strokeWidth="2.5" strokeLinecap="round">
            <line x1="194" y1="192" x2="236" y2="66" />
            <line x1="204" y1="194" x2="248" y2="74" />
            <line x1="214" y1="195" x2="258" y2="84" />
          </g>
          <g stroke="#C8A97E" strokeWidth="2" strokeLinecap="round">
            <line x1="186" y1="215" x2="194" y2="192" />
            <line x1="196" y1="216" x2="204" y2="194" />
            <line x1="206" y1="217" x2="214" y2="195" />
          </g>
          <circle cx="242" cy="174" r="20" fill="#DDD6FE" opacity="0.7" />
          <circle cx="256" cy="186" r="14" fill="#C4B5FD" opacity="0.65" />
        </svg>
      </div>
    );
  }

  if (image === 'svg:nagchampa') {
    return (
      <div
        className={`relative flex items-center justify-center bg-[#EFECE6] overflow-hidden ${className}`}
        aria-label={alt}
      >
        <svg viewBox="0 0 320 240" className="w-full h-full" fill="none">
          <rect width="320" height="240" fill="#EFECE6" />
          <rect x="82" y="46" width="96" height="148" rx="4" fill="#78350F" />
          <rect x="90" y="56" width="80" height="128" rx="2" stroke="#FDE68A" strokeWidth="1" />
          <text
            x="130"
            y="108"
            textAnchor="middle"
            fill="#FEF3C7"
            fontSize="11"
            fontFamily="Georgia, serif"
            letterSpacing="1.4"
          >
            KAVERI SUGANDH
          </text>
          <text
            x="130"
            y="126"
            textAnchor="middle"
            fill="#FCD34D"
            fontSize="9"
            fontFamily="sans-serif"
            letterSpacing="1.6"
          >
            NAG CHAMPA
          </text>
          <path d="M115 144 Q130 134 145 144 Q130 154 115 144Z" fill="#FDE68A" opacity="0.75" />
          <g stroke="#3F2E21" strokeWidth="2.5" strokeLinecap="round">
            <line x1="200" y1="190" x2="242" y2="62" />
            <line x1="210" y1="192" x2="254" y2="72" />
            <line x1="220" y1="194" x2="264" y2="82" />
          </g>
          <g stroke="#D4A373" strokeWidth="2" strokeLinecap="round">
            <line x1="192" y1="214" x2="200" y2="190" />
            <line x1="202" y1="215" x2="210" y2="192" />
            <line x1="212" y1="216" x2="220" y2="194" />
          </g>
          <circle cx="246" cy="180" r="16" fill="#F59E0B" opacity="0.25" />
          <circle cx="258" cy="188" r="11" fill="#D97706" opacity="0.3" />
        </svg>
      </div>
    );
  }

  if (imgError) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#EFECE6] text-zinc-600 p-4 text-center ${className}`}
      >
        <Flame className="w-7 h-7 text-amber-700 mb-2" />
        <span className="text-xs font-medium text-zinc-700">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={resolveMediaUrl(image)}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setImgError(true)}
      className={`object-cover w-full h-full ${className}`}
    />
  );
}
