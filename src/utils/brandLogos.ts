export interface BrandLogoMeta {
  id: string;
  primaryColor: string;
  accentColor: string;
  surfaceColor: string;
  monogram: string;
}

export const BRAND_LOGO_REGISTRY: Record<string, BrandLogoMeta> = {
  olaplex: {
    id: 'olaplex',
    primaryColor: '#111111',
    accentColor: '#52525B',
    surfaceColor: '#FFFFFF',
    monogram: 'OL',
  },
  davidoff: {
    id: 'davidoff',
    primaryColor: '#0C2D48',
    accentColor: '#2E5B88',
    surfaceColor: '#F8FBFE',
    monogram: 'DA',
  },
  'giorgio-armani': {
    id: 'giorgio-armani',
    primaryColor: '#141414',
    accentColor: '#6B6560',
    surfaceColor: '#FAF9F7',
    monogram: 'GA',
  },
  versace: {
    id: 'versace',
    primaryColor: '#141414',
    accentColor: '#B8933A',
    surfaceColor: '#FCF9F2',
    monogram: 'VE',
  },
  creed: {
    id: 'creed',
    primaryColor: '#161B26',
    accentColor: '#A6813B',
    surfaceColor: '#FBF9F4',
    monogram: 'CR',
  },
  cetaphil: {
    id: 'cetaphil',
    primaryColor: '#005DAA',
    accentColor: '#00A39B',
    surfaceColor: '#F6FAFD',
    monogram: 'Ce',
  },
  cerave: {
    id: 'cerave',
    primaryColor: '#0B3B75',
    accentColor: '#0095DA',
    surfaceColor: '#F5FAFE',
    monogram: 'CV',
  },
  cosrx: {
    id: 'cosrx',
    primaryColor: '#111111',
    accentColor: '#52525B',
    surfaceColor: '#FAFAFA',
    monogram: 'Rx',
  },
  bioderma: {
    id: 'bioderma',
    primaryColor: '#0E2D5C',
    accentColor: '#D62839',
    surfaceColor: '#F8FAFD',
    monogram: 'BI',
  },
  'loreal-professionnel': {
    id: 'loreal-professionnel',
    primaryColor: '#111111',
    accentColor: '#71717A',
    surfaceColor: '#FFFFFF',
    monogram: 'LP',
  },
  schwarzkopf: {
    id: 'schwarzkopf',
    primaryColor: '#111111',
    accentColor: '#3F3F46',
    surfaceColor: '#FAFAFA',
    monogram: 'SK',
  },
  'alan-truman': {
    id: 'alan-truman',
    primaryColor: '#18181B',
    accentColor: '#C97A40',
    surfaceColor: '#FAF8F6',
    monogram: 'AT',
  },
  'pac-cosmetics': {
    id: 'pac-cosmetics',
    primaryColor: '#111111',
    accentColor: '#D9381E',
    surfaceColor: '#FDF9F8',
    monogram: 'PAC',
  },
  'sugar-cosmetics': {
    id: 'sugar-cosmetics',
    primaryColor: '#111111',
    accentColor: '#E11D48',
    surfaceColor: '#FEF8FA',
    monogram: 'SG',
  },
  'charlotte-tilbury': {
    id: 'charlotte-tilbury',
    primaryColor: '#4A0D25',
    accentColor: '#C89B6E',
    surfaceColor: '#FCF7F9',
    monogram: 'CT',
  },
  'faces-canada': {
    id: 'faces-canada',
    primaryColor: '#1C1917',
    accentColor: '#C8102E',
    surfaceColor: '#FDF8F8',
    monogram: 'FC',
  },
  'bath-body-works': {
    id: 'bath-body-works',
    primaryColor: '#1E3A8A',
    accentColor: '#1D4ED8',
    surfaceColor: '#F6F9FE',
    monogram: 'BBW',
  },
  aveeno: {
    id: 'aveeno',
    primaryColor: '#2C5E3B',
    accentColor: '#C29B59',
    surfaceColor: '#F8FBF8',
    monogram: 'Av',
  },
};

export function getBrandLogoMeta(brandId: string): BrandLogoMeta {
  return (
    BRAND_LOGO_REGISTRY[brandId] ?? {
      id: brandId,
      primaryColor: '#1C1613',
      accentColor: '#C2410C',
      surfaceColor: '#FCF9F5',
      monogram: brandId.slice(0, 2).toUpperCase(),
    }
  );
}
