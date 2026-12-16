import { Pinecone } from '@pinecone-database/pinecone';
import type { CategoryId, Product } from '../types/store.ts';
import {
  formatProductToPineconeRecord,
  sanitizePineconeApiKey,
  sanitizePineconeIndexHost,
} from '../utils/pineconeSearch.ts';

export function createPineconeClient(apiKey: string): Pinecone {
  const cleanKey = sanitizePineconeApiKey(apiKey);
  if (!cleanKey) {
    throw new Error('A valid server-side PINECONE_API_KEY is required.');
  }
  return new Pinecone({ apiKey: cleanKey });
}

export async function queryPineconeProductIds(params: {
  client: Pinecone;
  indexName: string;
  indexHost?: string | null;
  namespace: string;
  queryText: string;
  topK: number;
  category?: CategoryId;
  brand?: string;
}): Promise<Array<{ productId: string; score: number }>> {
  const cleanQuery = params.queryText.trim().slice(0, 200);
  if (!cleanQuery) return [];
  const topK = Math.max(1, Math.min(24, Math.round(params.topK || 12)));

  let resolvedHost = sanitizePineconeIndexHost(params.indexHost ?? undefined);
  if (!resolvedHost) {
    const listed = await params.client.listIndexes();
    const matched = listed.indexes?.find((idx) => idx.name === params.indexName);
    if (!matched?.host) {
      return [];
    }
    resolvedHost = sanitizePineconeIndexHost(matched.host);
    if (!resolvedHost) return [];
  }

  const index = params.client.index({
    name: params.indexName,
    host: resolvedHost,
    namespace: params.namespace,
  });

  const filter: Record<string, unknown> = {};
  if (params.category && params.category !== 'all') {
    filter.category = { $eq: params.category };
  }
  if (params.brand && params.brand !== 'all') {
    filter.brand = { $eq: params.brand };
  }

  const response = await index.searchRecords({
    query: {
      topK,
      inputs: { text: cleanQuery },
      ...(Object.keys(filter).length > 0 ? { filter } : {}),
    },
    fields: ['productId', 'name', 'brand', 'category'],
  });

  const hits = response?.result?.hits ?? [];
  return hits
    .map((hit) => {
      const fieldsObj = (hit.fields || {}) as Record<string, unknown>;
      const rawId =
        typeof fieldsObj.productId === 'string' && fieldsObj.productId.trim()
          ? fieldsObj.productId.trim()
          : hit._id;
      return {
        productId: rawId,
        score: typeof hit._score === 'number' ? hit._score : 0,
      };
    })
    .filter((entry) => Boolean(entry.productId));
}

export async function upsertCatalogBatchToPinecone(params: {
  client: Pinecone;
  indexName: string;
  indexHost?: string | null;
  namespace: string;
  products: Product[];
  batchSize?: number;
}): Promise<{ upsertedCount: number }> {
  const host = sanitizePineconeIndexHost(params.indexHost ?? undefined);
  const index = host
    ? params.client.index({ host, namespace: params.namespace })
    : params.client.index({ name: params.indexName, namespace: params.namespace });

  const batchSize = Math.max(1, Math.min(96, params.batchSize ?? 50));
  const records = params.products.map(formatProductToPineconeRecord);
  let upsertedCount = 0;

  for (let i = 0; i < records.length; i += batchSize) {
    const chunk = records.slice(i, i + batchSize);
    await index.upsertRecords({
      records: chunk as unknown as Array<Record<string, string | number | boolean | string[]>>,
    });
    upsertedCount += chunk.length;
  }

  return { upsertedCount };
}
