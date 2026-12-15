export type PhonePeEnvironment = 'production' | 'sandbox';

export interface PhonePeCredentials {
  clientId: string;
  clientSecret: string;
  clientVersion: number;
  env: PhonePeEnvironment;
}

export interface PhonePeEndpoints {
  oauthUrl: string;
  payUrl: string;
  statusUrlBase: string;
  checkoutScriptUrl: string;
}

const PLACEHOLDER_VALUE_RE =
  /^(<[^>]+>|YOUR_|\[YOUR_|MY_|REPLACE_|changeme|undefined|null|test_client)/i;

export function normalizePhonePeEnv(rawEnv: unknown): PhonePeEnvironment {
  if (typeof rawEnv === 'string') {
    const cleaned = rawEnv.trim().toLowerCase();
    if (cleaned === 'sandbox' || cleaned === 'uat' || cleaned === 'preprod' || cleaned === 'test') {
      return 'sandbox';
    }
  }
  return 'production';
}

export function resolvePhonePeEndpoints(env: PhonePeEnvironment): PhonePeEndpoints {
  if (env === 'sandbox') {
    return {
      oauthUrl: 'https://api-preprod.phonepe.com/apis/pg-sandbox/v1/oauth/token',
      payUrl: 'https://api-preprod.phonepe.com/apis/pg-sandbox/checkout/v2/pay',
      statusUrlBase: 'https://api-preprod.phonepe.com/apis/pg-sandbox/checkout/v2/order',
      checkoutScriptUrl: 'https://mercury-stg.phonepe.com/web/bundle/checkout.js',
    };
  }
  return {
    oauthUrl: 'https://api.phonepe.com/apis/identity-manager/v1/oauth/token',
    payUrl: 'https://api.phonepe.com/apis/pg/checkout/v2/pay',
    statusUrlBase: 'https://api.phonepe.com/apis/pg/checkout/v2/order',
    checkoutScriptUrl: 'https://mercury.phonepe.com/web/bundle/checkout.js',
  };
}

export function parsePhonePeCredentials(input: {
  clientId?: unknown;
  clientSecret?: unknown;
  clientVersion?: unknown;
  env?: unknown;
}): PhonePeCredentials | null {
  const clientId = typeof input.clientId === 'string' ? input.clientId.trim() : '';
  const clientSecret = typeof input.clientSecret === 'string' ? input.clientSecret.trim() : '';
  const rawVersion =
    typeof input.clientVersion === 'number'
      ? String(input.clientVersion)
      : typeof input.clientVersion === 'string'
        ? input.clientVersion.trim()
        : '';

  if (!clientId || !clientSecret || !rawVersion) return null;
  if (
    PLACEHOLDER_VALUE_RE.test(clientId) ||
    PLACEHOLDER_VALUE_RE.test(clientSecret) ||
    PLACEHOLDER_VALUE_RE.test(rawVersion)
  ) {
    return null;
  }
  if (clientId === clientSecret) return null;

  const clientVersion = Number.parseInt(rawVersion, 10);
  if (!Number.isInteger(clientVersion) || clientVersion < 1 || String(clientVersion) !== rawVersion) {
    return null;
  }

  return {
    clientId,
    clientSecret,
    clientVersion,
    env: normalizePhonePeEnv(input.env),
  };
}

export function normalizePhonePeMerchantOrderId(rawReceipt: string, randomHex = ''): string {
  const cleanReceipt = (rawReceipt || '')
    .trim()
    .replace(/[^A-Za-z0-9_-]/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 32);
  const suffix = (randomHex || Date.now().toString(36).toUpperCase())
    .replace(/[^A-Za-z0-9_-]/g, '')
    .slice(0, 16);
  const base = cleanReceipt ? `MO_${cleanReceipt}_${suffix}` : `MO_${suffix}`;
  return base.slice(0, 63);
}

export interface PhonePePayPayload {
  merchantOrderId: string;
  amount: number;
  expireAfter: number;
  metaInfo?: {
    udf1?: string;
    udf2?: string;
    udf3?: string;
  };
  paymentFlow: {
    type: 'PG_CHECKOUT';
    message: string;
    merchantUrls: {
      redirectUrl: string;
    };
  };
}

export function buildPhonePePayPayload(params: {
  merchantOrderId: string;
  amountInRupees: number;
  redirectUrl: string;
  message?: string;
  expireAfterSeconds?: number;
  metaInfo?: {
    udf1?: string;
    udf2?: string;
    udf3?: string;
  };
}): PhonePePayPayload {
  const merchantOrderId = (params.merchantOrderId || '').trim();
  if (!/^[A-Za-z0-9_-]{4,63}$/.test(merchantOrderId)) {
    throw new Error('Valid PhonePe merchantOrderId (4-63 chars) is required.');
  }
  const rupees = Number(params.amountInRupees);
  if (!Number.isFinite(rupees) || rupees < 1 || rupees > 500000) {
    throw new Error('Order amount must be between ₹1 and ₹5,00,000.');
  }
  const amountPaise = Math.round(rupees * 100);
  if (amountPaise < 100) {
    throw new Error('PhonePe minimum payment amount is ₹1 (100 paise).');
  }

  let parsedRedirect: URL;
  try {
    parsedRedirect = new URL(params.redirectUrl);
  } catch {
    throw new Error('Valid PhonePe redirectUrl is required.');
  }
  if (parsedRedirect.protocol !== 'https:' && parsedRedirect.protocol !== 'http:') {
    throw new Error('PhonePe redirectUrl must use http or https.');
  }

  const expireAfter = Math.max(
    300,
    Math.min(3600, Math.round(params.expireAfterSeconds ?? 1200))
  );
  const message = (params.message || 'kcross india store order payment').trim().slice(0, 100);

  return {
    merchantOrderId,
    amount: amountPaise,
    expireAfter,
    ...(params.metaInfo &&
    (params.metaInfo.udf1 || params.metaInfo.udf2 || params.metaInfo.udf3)
      ? {
          metaInfo: {
            ...(params.metaInfo.udf1 ? { udf1: params.metaInfo.udf1.slice(0, 256) } : {}),
            ...(params.metaInfo.udf2 ? { udf2: params.metaInfo.udf2.slice(0, 256) } : {}),
            ...(params.metaInfo.udf3 ? { udf3: params.metaInfo.udf3.slice(0, 256) } : {}),
          },
        }
      : {}),
    paymentFlow: {
      type: 'PG_CHECKOUT',
      message,
      merchantUrls: {
        redirectUrl: parsedRedirect.toString(),
      },
    },
  };
}

export function buildPhonePeOrderStatusUrl(
  env: PhonePeEnvironment,
  merchantOrderId: string,
  includeDetails = true
): string {
  const cleanId = (merchantOrderId || '').trim();
  if (!/^[A-Za-z0-9_-]{4,63}$/.test(cleanId)) {
    throw new Error('Valid PhonePe merchantOrderId is required.');
  }
  const { statusUrlBase } = resolvePhonePeEndpoints(env);
  return `${statusUrlBase}/${encodeURIComponent(cleanId)}/status?details=${
    includeDetails ? 'true' : 'false'
  }`;
}
