import type { CategoryId, Product } from '../types/store.ts';

export const DEFAULT_PINECONE_INDEX_NAME = 'kcross-products' as const;
export const DEFAULT_PINECONE_NAMESPACE = 'catalog' as const;

const PLACEHOLDER_KEY_RE =
  /^(YOUR_|\[YOUR_|MY_|REPLACE_|changeme|undefined|null|<pinecone|example|test_key)/i;
const PINECONE_INDEX_RE = /^[a-z0-9][a-z0-9-]{0,43}[a-z0-9]$|^[a-z0-9]$/;
const PINECONE_NAMESPACE_RE = /^[A-Za-z0-9_-]{1,64}$/;

export interface PineconeCatalogRecord {
  _id: string;
  chunk_text: string;
  productId: string;
  brand: string;
  category: Exclude<CategoryId, 'all'>;
  subCategory: string;
  name: string;
  price: number;
  rating: number;
  inStock: boolean;
}

export interface PineconeClientConfig {
  apiKey: string;
  indexName: string;
  indexHost: string | null;
  namespace: string;
}

export function sanitizePineconeApiKey(raw?: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length < 16 || trimmed.length > 256) return '';
  if (PLACEHOLDER_KEY_RE.test(trimmed)) return '';
  if (/\s/.test(trimmed)) return '';
  return trimmed;
}

export function sanitizePineconeIndexName(
  raw?: unknown,
  fallback = DEFAULT_PINECONE_INDEX_NAME
): string {
  if (typeof raw !== 'string') return fallback;
  const normalized = raw.trim().toLowerCase();
  return PINECONE_INDEX_RE.test(normalized) ? normalized : fallback;
}

export function sanitizePineconeNamespace(
  raw?: unknown,
  fallback = DEFAULT_PINECONE_NAMESPACE
): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  return PINECONE_NAMESPACE_RE.test(trimmed) ? trimmed : fallback;
}

export function sanitizePineconeIndexHost(raw?: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:') return null;
    const host = parsed.hostname.toLowerCase();
    if (!host.endsWith('.pinecone.io')) return null;
    if (host === 'localhost' || /^(\d+\.){3}\d+$/.test(host)) return null;
    return host;
  } catch {
    return null;
  }
}

export function formatProductToPineconeRecord(product: Product): PineconeCatalogRecord {
  const ingredients = product.keyIngredients.join(', ');
  const chunkParts = [
    `${product.brand} ${product.name}`,
    product.subtitle,
    `${product.category} / ${product.subCategory}`,
    ingredients ? `Key notes and ingredients: ${ingredients}` : '',
    product.description,
  ].filter(Boolean);

  return {
    _id: product.id,
    chunk_text: chunkParts.join(' · ').slice(0, 1200),
    productId: product.id,
    brand: product.brand,
    category: product.category,
    subCategory: product.subCategory,
    name: product.name,
    price: product.price,
    rating: product.rating,
    inStock: product.inStock,
  };
}

const SEMANTIC_SYNONYM_GROUPS: ReadonlyArray<string[]> = [
  ['dry', 'hydrating', 'hydration', 'moisture', 'moisturizer', 'moisturizing', 'ceramide', 'hyaluronic', 'oat'],
  ['acne', 'blemish', 'pimple', 'salicylic', 'niacinamide', 'oil control', 'pore', 'pores'],
  ['brightening', 'glow', 'radiance', 'vitamin c', 'dark spot', 'pigmentation', 'niacinamide'],
  ['sunscreen', 'spf', 'sunblock', 'uv', 'sun', 'pa++++'],
  ['frizzy', 'frizz', 'smooth', 'keratin', 'argan', 'curl', 'curly', 'shea'],
  ['damage', 'repair', 'bond', 'split ends', 'strengthening', 'biotin'],
  ['hairfall', 'hair fall', 'thinning', 'growth', 'rosemary', 'peptide'],
  ['long lasting', 'intense', 'extrait', 'edp', 'eau de parfum', 'parfum'],
  ['woody', 'oud', 'agarwood', 'sandalwood', 'cedar', 'vetiver', 'ambroxan'],
  ['floral', 'rose', 'jasmine', 'neroli', 'iris', 'tuberose', 'peony'],
  ['citrus', 'bergamot', 'lemon', 'mandarin', 'grapefruit', 'neroli'],
  ['vanilla', 'sweet', 'gourmand', 'tonka', 'amber', 'caramel'],
  ['matte', 'longwear', 'velvet', 'stain', 'lipstick'],
  ['baby', 'infant', 'newborn', 'tear free', 'gentle', 'mild', 'chamomile'],
];

function normalizeSemanticText(raw: string): string {
  return (raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s+]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function expandQueryTerms(normalizedQuery: string): string[] {
  const baseTokens = normalizedQuery
    .split(' ')
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);
  const expanded = new Set<string>(baseTokens);

  for (const group of SEMANTIC_SYNONYM_GROUPS) {
    const matchesGroup = group.some(
      (term) => normalizedQuery.includes(term) || baseTokens.includes(term)
    );
    if (matchesGroup) {
      for (const synonym of group) {
        expanded.add(synonym);
      }
    }
  }

  return Array.from(expanded);
}

export function searchCatalogSemanticFallback(
  rawQuery: string,
  catalog: Product[],
  options?: {
    category?: CategoryId;
    brand?: string;
    topK?: number;
  }
): Array<{ product: Product; score: number }> {
  const normalizedQuery = normalizeSemanticText(rawQuery);
  if (!normalizedQuery) return [];

  const category = options?.category ?? 'all';
  const brandFilter = (options?.brand ?? 'all').trim().toLowerCase();
  const topK = Math.max(1, Math.min(24, Math.round(options?.topK ?? 12)));
  const terms = expandQueryTerms(normalizedQuery);
  const rawWords = normalizedQuery.split(' ').filter((w) => w.length >= 2);

  const scored: Array<{ product: Product; score: number }> = [];

  for (const product of catalog) {
    if (!product.inStock) continue;
    if (category !== 'all' && product.category !== category) continue;
    if (brandFilter && brandFilter !== 'all' && product.brand.toLowerCase() !== brandFilter) {
      continue;
    }

    const nameNorm = normalizeSemanticText(product.name);
    const brandNorm = normalizeSemanticText(product.brand);
    const subNorm = normalizeSemanticText(product.subCategory);
    const subtitleNorm = normalizeSemanticText(product.subtitle);
    const descNorm = normalizeSemanticText(product.description);
    const ingNorm = normalizeSemanticText(product.keyIngredients.join(' '));
    const catNorm = normalizeSemanticText(product.category);

    let score = 0;

    if (nameNorm.includes(normalizedQuery)) score += 16;
    if (brandNorm === normalizedQuery) score += 14;
    if (ingNorm.includes(normalizedQuery)) score += 11;
    if (subNorm.includes(normalizedQuery) || catNorm.includes(normalizedQuery)) score += 8;

    for (const term of terms) {
      const isDirectWord = rawWords.includes(term);
      const weightBoost = isDirectWord ? 1 : 0.65;
      if (nameNorm.includes(term)) score += 4.5 * weightBoost;
      if (brandNorm.includes(term)) score += 3.5 * weightBoost;
      if (ingNorm.includes(term)) score += 3.5 * weightBoost;
      if (subtitleNorm.includes(term) || subNorm.includes(term)) score += 2.5 * weightBoost;
      if (descNorm.includes(term)) score += 1.4 * weightBoost;
    }

    if (score > 0) {
      score += product.rating * 0.2;
      scored.push({ product, score });
    }
  }

  return scored
    .sort((a, b) => b.score - a.score || b.product.rating - a.product.rating)
    .slice(0, topK);
}

export function recommendSimilarProducts(
  sourceProduct: Product,
  catalog: Product[],
  limit = 6
): Product[] {
  const maxItems = Math.max(1, Math.min(12, Math.round(limit)));
  const sourceIngredients = new Set(
    sourceProduct.keyIngredients.map((i) => normalizeSemanticText(i)).filter(Boolean)
  );
  const sourceWords = new Set(
    normalizeSemanticText(`${sourceProduct.name} ${sourceProduct.subtitle}`)
      .split(' ')
      .filter((w) => w.length >= 3)
  );

  const ranked: Array<{ product: Product; score: number }> = [];

  for (const candidate of catalog) {
    if (candidate.id === sourceProduct.id || !candidate.inStock) continue;
    let score = 0;

    if (candidate.category === sourceProduct.category) score += 6;
    if (candidate.subCategory === sourceProduct.subCategory) score += 5;
    if (candidate.visualForm === sourceProduct.visualForm) score += 2;
    if (candidate.brand === sourceProduct.brand) score += 1.5;

    for (const ing of candidate.keyIngredients) {
      const normIng = normalizeSemanticText(ing);
      if (normIng && sourceIngredients.has(normIng)) {
        score += 4;
      }
    }

    const candWords = normalizeSemanticText(`${candidate.name} ${candidate.subtitle}`).split(' ');
    for (const w of candWords) {
      if (w.length >= 3 && sourceWords.has(w)) {
        score += 1.25;
      }
    }

    const priceRatio =
      sourceProduct.price > 0
        ? Math.min(candidate.price, sourceProduct.price) /
          Math.max(candidate.price, sourceProduct.price)
        : 0.5;
    score += priceRatio * 2;
    score += candidate.rating * 0.35;

    if (candidate.category === sourceProduct.category || score >= 8) {
      ranked.push({ product: candidate, score });
    }
  }

  return ranked
    .sort((a, b) => b.score - a.score || b.product.rating - a.product.rating)
    .slice(0, maxItems)
    .map((entry) => entry.product);
}
