import { PRODUCTS } from '../data/catalog';
import type { CategoryId, Product } from '../types/store';
import {
  recommendSimilarProducts,
  searchCatalogSemanticFallback,
} from '../utils/pineconeSearch';

export interface PineconeSearchHit {
  product: Product;
  score: number;
}

export interface PineconeSearchResponse {
  source: 'pinecone' | 'catalog-semantic';
  hits: PineconeSearchHit[];
}

export interface PineconeRecommendationsResponse {
  source: 'pinecone' | 'catalog-semantic';
  recommendations: Product[];
}

export async function searchCatalogWithPinecone(params: {
  query: string;
  category?: CategoryId;
  brand?: string;
  topK?: number;
}): Promise<PineconeSearchResponse> {
  const cleanQuery = params.query.trim();
  const topK = params.topK ?? 12;
  if (!cleanQuery) {
    return { source: 'catalog-semantic', hits: [] };
  }

  try {
    const resp = await fetch('/api/pinecone/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: cleanQuery,
        category: params.category ?? 'all',
        brand: params.brand ?? 'all',
        topK,
      }),
    });

    if (resp.ok) {
      const data = (await resp.json().catch(() => null)) as {
        ok?: boolean;
        source?: 'pinecone' | 'catalog-semantic';
        hits?: Array<{ productId?: string; score?: number }>;
      } | null;

      if (data?.ok && Array.isArray(data.hits)) {
        const productById = new Map(PRODUCTS.map((p) => [p.id, p]));
        const mapped = data.hits
          .map((hit) => {
            const product = hit.productId ? productById.get(hit.productId) : undefined;
            if (!product) return null;
            return {
              product,
              score: typeof hit.score === 'number' ? hit.score : 0,
            };
          })
          .filter((entry): entry is PineconeSearchHit => entry !== null);

        if (mapped.length > 0) {
          return {
            source: data.source === 'pinecone' ? 'pinecone' : 'catalog-semantic',
            hits: mapped,
          };
        }
      }
    }
  } catch {
    // Fall back cleanly to local semantic catalog matcher
  }

  return {
    source: 'catalog-semantic',
    hits: searchCatalogSemanticFallback(cleanQuery, PRODUCTS, {
      category: params.category,
      brand: params.brand,
      topK,
    }),
  };
}

export async function fetchRecommendedProducts(
  sourceProduct: Product,
  limit = 6
): Promise<PineconeRecommendationsResponse> {
  try {
    const resp = await fetch(
      `/api/pinecone/recommend/${encodeURIComponent(sourceProduct.id)}?topK=${encodeURIComponent(String(limit))}`
    );
    if (resp.ok) {
      const data = (await resp.json().catch(() => null)) as {
        ok?: boolean;
        source?: 'pinecone' | 'catalog-semantic';
        recommendationIds?: string[];
      } | null;

      if (data?.ok && Array.isArray(data.recommendationIds)) {
        const productById = new Map(PRODUCTS.map((p) => [p.id, p]));
        const recs = data.recommendationIds
          .map((id) => productById.get(id))
          .filter((p): p is Product => Boolean(p));
        if (recs.length > 0) {
          return {
            source: data.source === 'pinecone' ? 'pinecone' : 'catalog-semantic',
            recommendations: recs,
          };
        }
      }
    }
  } catch {
    // Fall back cleanly to local similarity recommender
  }

  return {
    source: 'catalog-semantic',
    recommendations: recommendSimilarProducts(sourceProduct, PRODUCTS, limit),
  };
}
