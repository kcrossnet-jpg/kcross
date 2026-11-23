import React from 'react';
import { getBrandLogoMeta } from '../utils/brandLogos';

interface BrandLogoProps {
  brandId: string;
  brandName: string;
}

const SERIF = '"Cormorant Garamond", Georgia, serif';
const SANS = '"Montserrat", system-ui, sans-serif';

export const BrandLogo: React.FC<BrandLogoProps> = ({ brandId, brandName }) => {
  const meta = getBrandLogoMeta(brandId);

  const renderSvg = () => {
    switch (brandId) {
      case 'olaplex':
        return (
          <svg
            viewBox="0 0 260 72"
            className="h-14 w-full max-w-[230px]"
            role="img"
            aria-label={`${brandName} logo`}
          >
            {/* Geometric bond-ring mark */}
            <circle cx="34" cy="36" r="14" fill="none" stroke="#111111" strokeWidth="2.5" />
            <line x1="25" y1="45" x2="43" y2="27" stroke="#111111" strokeWidth="2.2" />
            <circle cx="44" cy="26" r="3" fill="#111111" />
            <circle cx="24" cy="46" r="3" fill="#111111" />
            <text
              x="64"
              y="42"
              fill="#111111"
              fontFamily={SANS}
              fontSize="24"
              fontWeight="700"
              letterSpacing="5"
            >
              OLAPLEX
            </text>
            <line x1="64" y1="50" x2="236" y2="50" stroke="#D4D4D8" strokeWidth="1" />
            <text
              x="64"
              y="60"
              fill="#52525B"
              fontFamily={SANS}
              fontSize="7.5"
              fontWeight="600"
              letterSpacing="2.4"
            >
              BOND BUILDING SCIENCE
            </text>
          </svg>
        );

      case 'davidoff':
        return (
          <svg
            viewBox="0 0 260 72"
            className="h-14 w-full max-w-[230px]"
            role="img"
            aria-label={`${brandName} logo`}
          >
            <text
              x="130"
              y="36"
              textAnchor="middle"
              fill="#0C2D48"
              fontFamily={SERIF}
              fontSize="26"
              fontWeight="700"
              letterSpacing="4.5"
            >
              DAVIDOFF
            </text>
            <path
              d="M44 45 Q87 40 130 45 T216 45"
              fill="none"
              stroke="#2E5B88"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            <text
              x="130"
              y="59"
              textAnchor="middle"
              fill="#2E5B88"
              fontFamily={SANS}
              fontSize="8"
              fontWeight="600"
              letterSpacing="3.5"
            >
              PARFUMS · GENÈVE
            </text>
          </svg>
        );

      case 'giorgio-armani':
        return (
          <svg
            viewBox="0 0 260 72"
            className="h-14 w-full max-w-[230px]"
            role="img"
            aria-label={`${brandName} logo`}
          >
            {/* Classic winged oval GA monogram */}
            <ellipse cx="130" cy="21" rx="18" ry="11" fill="#141414" />
            <path d="M107 18 L119 18 M109 22 L117 22 M141 18 L153 18 M143 22 L151 22" stroke="#FAF9F7" strokeWidth="1.4" />
            <text
              x="130"
              y="25"
              textAnchor="middle"
              fill="#FAF9F7"
              fontFamily={SERIF}
              fontSize="12"
              fontWeight="700"
              letterSpacing="1"
            >
              GA
            </text>
            <text
              x="130"
              y="49"
              textAnchor="middle"
              fill="#141414"
              fontFamily={SANS}
              fontSize="14.5"
              fontWeight="700"
              letterSpacing="3.2"
            >
              GIORGIO ARMANI
            </text>
            <text
              x="130"
              y="62"
              textAnchor="middle"
              fill="#6B6560"
              fontFamily={SANS}
              fontSize="7.5"
              fontWeight="600"
              letterSpacing="3"
            >
              MILANO
            </text>
          </svg>
        );

      case 'versace':
        return (
          <svg
            viewBox="0 0 260 72"
            className="h-14 w-full max-w-[230px]"
            role="img"
            aria-label={`${brandName} logo`}
          >
            {/* Geometric Greek-key octagonal crest */}
            <circle cx="130" cy="19" r="13" fill="none" stroke="#B8933A" strokeWidth="1.8" />
            <circle cx="130" cy="19" r="9.2" fill="none" stroke="#B8933A" strokeWidth="1" strokeDasharray="3 2" />
            <text
              x="130"
              y="23"
              textAnchor="middle"
              fill="#B8933A"
              fontFamily={SERIF}
              fontSize="12"
              fontWeight="700"
            >
              V
            </text>
            <text
              x="130"
              y="50"
              textAnchor="middle"
              fill="#141414"
              fontFamily={SERIF}
              fontSize="24"
              fontWeight="700"
              letterSpacing="5.5"
            >
              VERSACE
            </text>
            <line x1="66" y1="57" x2="194" y2="57" stroke="#B8933A" strokeWidth="1.2" />
          </svg>
        );

      case 'creed':
        return (
          <svg
            viewBox="0 0 260 72"
            className="h-14 w-full max-w-[230px]"
            role="img"
            aria-label={`${brandName} logo`}
          >
            {/* Triple-plume royal crest */}
            <path
              d="M130 9 C126 14 126 20 130 23 C134 20 134 14 130 9 Z M121 12 C119 16 121 21 126 23 C126 19 124 15 121 12 Z M139 12 C141 16 139 21 134 23 C134 19 136 15 139 12 Z"
              fill="#A6813B"
            />
            <rect x="120" y="24" width="20" height="2.2" rx="1" fill="#A6813B" />
            <text
              x="92"
              y="22"
              textAnchor="end"
              fill="#A6813B"
              fontFamily={SANS}
              fontSize="7"
              fontWeight="600"
              letterSpacing="1.5"
            >
              EST.
            </text>
            <text
              x="168"
              y="22"
              textAnchor="start"
              fill="#A6813B"
              fontFamily={SANS}
              fontSize="7"
              fontWeight="600"
              letterSpacing="1.5"
            >
              1760
            </text>
            <text
              x="130"
              y="49"
              textAnchor="middle"
              fill="#161B26"
              fontFamily={SERIF}
              fontSize="26"
              fontWeight="700"
              letterSpacing="6"
            >
              CREED
            </text>
            <text
              x="130"
              y="62"
              textAnchor="middle"
              fill="#A6813B"
              fontFamily={SANS}
              fontSize="7.5"
              fontWeight="600"
              letterSpacing="3"
            >
              HOUSE OF CREED · PARIS
            </text>
          </svg>
        );

      case 'cetaphil':
        return (
          <svg
            viewBox="0 0 260 72"
            className="h-14 w-full max-w-[230px]"
            role="img"
            aria-label={`${brandName} logo`}
          >
            {/* Clinical water-drop / derm circle emblem */}
            <circle cx="32" cy="34" r="14" fill="#005DAA" />
            <path d="M32 23.5 C32 23.5 25.5 31 25.5 36.2 A6.5 6.5 0 0 0 38.5 36.2 C38.5 31 32 23.5 32 23.5 Z" fill="#00A39B" />
            <circle cx="30" cy="36.5" r="1.6" fill="#FFFFFF" />
            <text
              x="56"
              y="40"
              fill="#005DAA"
              fontFamily={SANS}
              fontSize="25"
              fontWeight="700"
              letterSpacing="-0.5"
            >
              Cetaphil
            </text>
            <path d="M56 47 Q132 52 208 45" fill="none" stroke="#00A39B" strokeWidth="2.2" strokeLinecap="round" />
            <text
              x="57"
              y="60"
              fill="#4B6B8A"
              fontFamily={SANS}
              fontSize="6.5"
              fontWeight="600"
              letterSpacing="1.1"
            >
              DERMATOLOGIST RECOMMENDED
            </text>
          </svg>
        );

      case 'cerave':
        return (
          <svg
            viewBox="0 0 260 72"
            className="h-14 w-full max-w-[230px]"
            role="img"
            aria-label={`${brandName} logo`}
          >
            <circle cx="44" cy="34" r="15" fill="#0B3B75" />
            <path d="M49 27 A8.5 8.5 0 1 0 49 41" fill="none" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" />
            <circle cx="51" cy="34" r="2.6" fill="#0095DA" />
            <text x="70" y="42" fontFamily={SANS} fontSize="27" fontWeight="800" letterSpacing="-0.6">
              <tspan fill="#0B3B75">Cera</tspan>
              <tspan fill="#0095DA">Ve</tspan>
            </text>
            <text
              x="71"
              y="56"
              fill="#3A5F8C"
              fontFamily={SANS}
              fontSize="7"
              fontWeight="600"
              letterSpacing="1.2"
            >
              DEVELOPED WITH DERMATOLOGISTS
            </text>
          </svg>
        );

      case 'cosrx':
        return (
          <svg
            viewBox="0 0 260 72"
            className="h-14 w-full max-w-[230px]"
            role="img"
            aria-label={`${brandName} logo`}
          >
            <rect x="34" y="18" width="32" height="32" rx="4" fill="#111111" />
            <text
              x="50"
              y="39"
              textAnchor="middle"
              fill="#FFFFFF"
              fontFamily={SANS}
              fontSize="14"
              fontWeight="800"
              letterSpacing="0.5"
            >
              RX
            </text>
            <text
              x="78"
              y="42"
              fill="#111111"
              fontFamily={SANS}
              fontSize="28"
              fontWeight="800"
              letterSpacing="3"
            >
              COSRX
            </text>
            <text
              x="79"
              y="57"
              fill="#52525B"
              fontFamily={SANS}
              fontSize="7.2"
              fontWeight="600"
              letterSpacing="2"
            >
              EXPECTING TOMORROW · SEOUL
            </text>
          </svg>
        );

      case 'bioderma':
        return (
          <svg
            viewBox="0 0 260 72"
            className="h-14 w-full max-w-[230px]"
            role="img"
            aria-label={`${brandName} logo`}
          >
            <ellipse cx="40" cy="33" rx="14" ry="10" fill="none" stroke="#0E2D5C" strokeWidth="2.4" />
            <ellipse cx="44" cy="35" rx="7" ry="5" fill="#D62839" opacity="0.9" />
            <text
              x="64"
              y="38"
              fill="#0E2D5C"
              fontFamily={SANS}
              fontSize="21"
              fontWeight="800"
              letterSpacing="2.2"
            >
              BIODERMA
            </text>
            <line x1="64" y1="45" x2="225" y2="45" stroke="#D62839" strokeWidth="1.5" />
            <text
              x="64"
              y="56"
              fill="#0E2D5C"
              fontFamily={SANS}
              fontSize="7"
              fontWeight="600"
              letterSpacing="1.6"
            >
              LABORATOIRE DERMATOLOGIQUE
            </text>
          </svg>
        );

      case 'loreal-professionnel':
        return (
          <svg
            viewBox="0 0 260 72"
            className="h-14 w-full max-w-[230px]"
            role="img"
            aria-label={`${brandName} logo`}
          >
            <text
              x="130"
              y="28"
              textAnchor="middle"
              fill="#111111"
              fontFamily={SERIF}
              fontSize="24"
              fontWeight="700"
              letterSpacing="4.5"
            >
              L&apos;ORÉAL
            </text>
            <line x1="56" y1="34" x2="204" y2="34" stroke="#111111" strokeWidth="1" />
            <text
              x="130"
              y="47"
              textAnchor="middle"
              fill="#111111"
              fontFamily={SANS}
              fontSize="10.5"
              fontWeight="700"
              letterSpacing="3"
            >
              PROFESSIONNEL
            </text>
            <text
              x="130"
              y="60"
              textAnchor="middle"
              fill="#52525B"
              fontFamily={SANS}
              fontSize="8"
              fontWeight="600"
              letterSpacing="4"
            >
              PARIS
            </text>
          </svg>
        );

      case 'schwarzkopf':
        return (
          <svg
            viewBox="0 0 260 72"
            className="h-14 w-full max-w-[230px]"
            role="img"
            aria-label={`${brandName} logo`}
          >
            {/* Iconic cameo silhouette badge */}
            <rect x="20" y="18" width="32" height="32" rx="4" fill="#111111" />
            <path
              d="M37 24 C32 24 29 27.5 29 32 C29 34.5 30.2 36.2 31 37.5 L30 43 L42 43 L40.5 38.5 C42 37.5 43.5 35.5 43.5 34 L44.8 33.5 L43.5 31.2 C43.2 26.8 40.8 24 37 24 Z"
              fill="#FFFFFF"
            />
            <text
              x="62"
              y="36"
              fill="#111111"
              fontFamily={SERIF}
              fontSize="21.5"
              fontWeight="700"
              letterSpacing="0.4"
            >
              Schwarzkopf
            </text>
            <line x1="62" y1="43" x2="228" y2="43" stroke="#111111" strokeWidth="1.2" />
            <text
              x="63"
              y="55"
              fill="#3F3F46"
              fontFamily={SANS}
              fontSize="8.2"
              fontWeight="700"
              letterSpacing="3.2"
            >
              PROFESSIONAL
            </text>
          </svg>
        );

      case 'alan-truman':
        return (
          <svg
            viewBox="0 0 260 72"
            className="h-14 w-full max-w-[230px]"
            role="img"
            aria-label={`${brandName} logo`}
          >
            <polygon points="24,19 42,19 47,36 33,51 19,36" fill="#18181B" />
            <text
              x="33"
              y="39"
              textAnchor="middle"
              fill="#C97A40"
              fontFamily={SANS}
              fontSize="12.5"
              fontWeight="800"
            >
              AT
            </text>
            <text
              x="57"
              y="39"
              fill="#18181B"
              fontFamily={SANS}
              fontSize="15.5"
              fontWeight="800"
              letterSpacing="1.8"
            >
              ALAN TRUMAN
            </text>
            <line x1="57" y1="46" x2="232" y2="46" stroke="#C97A40" strokeWidth="1.6" />
            <text
              x="57"
              y="58"
              fill="#52525B"
              fontFamily={SANS}
              fontSize="7"
              fontWeight="600"
              letterSpacing="2.1"
            >
              PROFESSIONAL STYLING TOOLS
            </text>
          </svg>
        );

      case 'pac-cosmetics':
        return (
          <svg
            viewBox="0 0 260 72"
            className="h-14 w-full max-w-[230px]"
            role="img"
            aria-label={`${brandName} logo`}
          >
            <rect x="28" y="16" width="60" height="38" rx="4" fill="#111111" />
            <text
              x="58"
              y="42"
              textAnchor="middle"
              fill="#FFFFFF"
              fontFamily={SANS}
              fontSize="22"
              fontWeight="800"
              letterSpacing="2"
            >
              PAC
            </text>
            <rect x="28" y="50" width="60" height="4" fill="#D9381E" />
            <text
              x="100"
              y="34"
              fill="#111111"
              fontFamily={SANS}
              fontSize="14"
              fontWeight="700"
              letterSpacing="2"
            >
              COSMETICS
            </text>
            <text
              x="100"
              y="49"
              fill="#D9381E"
              fontFamily={SANS}
              fontSize="7.2"
              fontWeight="700"
              letterSpacing="1.6"
            >
              PRO ARTIST STUDIO
            </text>
          </svg>
        );

      case 'sugar-cosmetics':
        return (
          <svg
            viewBox="0 0 260 72"
            className="h-14 w-full max-w-[230px]"
            role="img"
            aria-label={`${brandName} logo`}
          >
            {/* Tilted diamond lipstick-crown dot above SUGAR */}
            <polygon points="130,8 139,17 130,26 121,17" fill="#E11D48" />
            <text
              x="130"
              y="50"
              textAnchor="middle"
              fill="#111111"
              fontFamily={SANS}
              fontSize="27"
              fontWeight="800"
              letterSpacing="6"
            >
              SUGAR
            </text>
            <text
              x="130"
              y="62"
              textAnchor="middle"
              fill="#E11D48"
              fontFamily={SANS}
              fontSize="7.5"
              fontWeight="700"
              letterSpacing="3.5"
            >
              COSMETICS
            </text>
          </svg>
        );

      case 'charlotte-tilbury':
        return (
          <svg
            viewBox="0 0 260 72"
            className="h-14 w-full max-w-[230px]"
            role="img"
            aria-label={`${brandName} logo`}
          >
            {/* Rose-gold CT sunburst medallion */}
            <circle cx="130" cy="20" r="13" fill="#4A0D25" stroke="#C89B6E" strokeWidth="1.6" />
            <text
              x="130"
              y="24"
              textAnchor="middle"
              fill="#F5DFC6"
              fontFamily={SERIF}
              fontSize="12"
              fontWeight="700"
              letterSpacing="0.8"
            >
              CT
            </text>
            <text
              x="130"
              y="50"
              textAnchor="middle"
              fill="#4A0D25"
              fontFamily={SERIF}
              fontSize="24"
              fontStyle="italic"
              fontWeight="700"
              letterSpacing="0.8"
            >
              Charlotte Tilbury
            </text>
            <line x1="68" y1="57" x2="192" y2="57" stroke="#C89B6E" strokeWidth="1.1" />
          </svg>
        );

      case 'faces-canada':
        return (
          <svg
            viewBox="0 0 260 72"
            className="h-14 w-full max-w-[230px]"
            role="img"
            aria-label={`${brandName} logo`}
          >
            <rect x="20" y="20" width="28" height="28" rx="4" fill="#C8102E" />
            {/* Crisp minimalist maple crest */}
            <polygon
              points="34,25 36,30 41,29 38,34 40,37 35,36 35,42 33,42 33,36 28,37 30,34 27,29 32,30"
              fill="#FFFFFF"
            />
            <text
              x="56"
              y="38"
              fill="#1C1917"
              fontFamily={SANS}
              fontSize="19.5"
              fontWeight="800"
              letterSpacing="1.8"
            >
              FACES
            </text>
            <text
              x="140"
              y="38"
              fill="#C8102E"
              fontFamily={SANS}
              fontSize="15"
              fontWeight="700"
              letterSpacing="1.5"
            >
              CANADA
            </text>
            <text
              x="57"
              y="52"
              fill="#6E6058"
              fontFamily={SANS}
              fontSize="7"
              fontWeight="600"
              letterSpacing="2"
            >
              MAKEUP · SKINCARE
            </text>
          </svg>
        );

      case 'bath-body-works':
        return (
          <svg
            viewBox="0 0 260 72"
            className="h-14 w-full max-w-[230px]"
            role="img"
            aria-label={`${brandName} logo`}
          >
            {/* Signature blue gingham ribbon header & footer */}
            <g opacity="0.92">
              <rect x="30" y="10" width="200" height="7" fill="#1D4ED8" />
              <rect x="40" y="10" width="12" height="7" fill="#93C5FD" opacity="0.55" />
              <rect x="64" y="10" width="12" height="7" fill="#93C5FD" opacity="0.55" />
              <rect x="88" y="10" width="12" height="7" fill="#93C5FD" opacity="0.55" />
              <rect x="112" y="10" width="12" height="7" fill="#93C5FD" opacity="0.55" />
              <rect x="136" y="10" width="12" height="7" fill="#93C5FD" opacity="0.55" />
              <rect x="160" y="10" width="12" height="7" fill="#93C5FD" opacity="0.55" />
              <rect x="184" y="10" width="12" height="7" fill="#93C5FD" opacity="0.55" />
              <rect x="208" y="10" width="12" height="7" fill="#93C5FD" opacity="0.55" />
            </g>
            <text
              x="130"
              y="42"
              textAnchor="middle"
              fill="#1E3A8A"
              fontFamily={SERIF}
              fontSize="22"
              fontWeight="700"
              letterSpacing="0.5"
            >
              Bath &amp; Body Works
            </text>
            <line x1="30" y1="53" x2="230" y2="53" stroke="#1D4ED8" strokeWidth="1.5" />
            <text
              x="130"
              y="63"
              textAnchor="middle"
              fill="#1D4ED8"
              fontFamily={SANS}
              fontSize="7"
              fontWeight="700"
              letterSpacing="2.8"
            >
              FINE FRAGRANCE &amp; BODY CARE
            </text>
          </svg>
        );

      case 'aveeno':
        return (
          <svg
            viewBox="0 0 260 72"
            className="h-14 w-full max-w-[230px]"
            role="img"
            aria-label={`${brandName} logo`}
          >
            {/* Golden oat stalk botanical crest */}
            <path d="M44 50 C44 34 49 24 54 17" fill="none" stroke="#C29B59" strokeWidth="2" strokeLinecap="round" />
            <ellipse cx="43" cy="30" rx="3.5" ry="6" transform="rotate(-24 43 30)" fill="#C29B59" />
            <ellipse cx="52" cy="28" rx="3.2" ry="5.5" transform="rotate(24 52 28)" fill="#C29B59" />
            <ellipse cx="48" cy="20" rx="3" ry="5" transform="rotate(-12 48 20)" fill="#C29B59" />
            <text
              x="70"
              y="42"
              fill="#2C5E3B"
              fontFamily={SERIF}
              fontSize="30"
              fontWeight="700"
              letterSpacing="1"
            >
              Aveeno
            </text>
            <text
              x="72"
              y="56"
              fill="#8D6E34"
              fontFamily={SANS}
              fontSize="7.5"
              fontWeight="700"
              letterSpacing="2.4"
            >
              ACTIVE NATURALS · OATCARE
            </text>
          </svg>
        );

      default:
        return (
          <svg
            viewBox="0 0 260 72"
            className="h-14 w-full max-w-[230px]"
            role="img"
            aria-label={`${brandName} logo`}
          >
            <rect x="26" y="18" width="36" height="36" rx="8" fill={meta.primaryColor} />
            <text
              x="44"
              y="41"
              textAnchor="middle"
              fill="#FFFFFF"
              fontFamily={SANS}
              fontSize="14"
              fontWeight="700"
            >
              {meta.monogram}
            </text>
            <text
              x="74"
              y="42"
              fill={meta.primaryColor}
              fontFamily={SANS}
              fontSize="20"
              fontWeight="700"
            >
              {brandName}
            </text>
          </svg>
        );
    }
  };

  return (
    <div
      data-testid={`brand-logo-${brandId}`}
      style={{ backgroundColor: meta.surfaceColor }}
      className="flex h-24 w-full items-center justify-center rounded-xl border border-[#EFE6DC] px-4 py-2"
    >
      {renderSvg()}
    </div>
  );
};
