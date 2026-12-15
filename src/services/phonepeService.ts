import {
  PhonePeCreateOrderResponse,
  PhonePeGatewayConfigResponse,
  PhonePeVerifyResponse,
} from '../types/store';

declare global {
  interface Window {
    PhonePeCheckout?: {
      transact?: (options: {
        tokenUrl: string;
        type?: 'IFRAME' | 'REDIRECT';
        callback?: (response: string) => void;
      }) => void;
      closePage?: () => void;
    };
  }
}

const DEFAULT_PHONEPE_SCRIPT_URL = 'https://mercury.phonepe.com/web/bundle/checkout.js';
const ALLOWED_PHONEPE_SCRIPT_HOSTS = new Set([
  'mercury.phonepe.com',
  'mercury-stg.phonepe.com',
]);

function sanitizeCheckoutScriptUrl(rawUrl?: string): string {
  const candidate = (rawUrl || '').trim();
  if (!candidate) return DEFAULT_PHONEPE_SCRIPT_URL;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'https:' && ALLOWED_PHONEPE_SCRIPT_HOSTS.has(parsed.hostname)) {
      return parsed.toString();
    }
  } catch {
    // Fallback to default production script URL
  }
  return DEFAULT_PHONEPE_SCRIPT_URL;
}

export function loadPhonePeCheckoutScript(scriptUrl?: string): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('PhonePe Checkout requires a browser environment.'));
  }
  if (window.PhonePeCheckout?.transact) {
    return Promise.resolve();
  }
  const safeSrc = sanitizeCheckoutScriptUrl(scriptUrl);
  const existing = document.querySelector<HTMLScriptElement>(`script[src="${safeSrc}"]`);
  if (existing) {
    return new Promise((resolve, reject) => {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener(
        'error',
        () => reject(new Error('Unable to load PhonePe Checkout script.')),
        { once: true }
      );
    });
  }

  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = safeSrc;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Unable to load PhonePe Checkout script.'));
    document.head.appendChild(script);
  });
}

export async function fetchPhonePeGatewayConfig(): Promise<PhonePeGatewayConfigResponse> {
  try {
    const resp = await fetch('/api/payments/phonepe/config');
    if (!resp.ok) {
      return {
        ok: false,
        configured: false,
        mode: 'sandbox',
        env: 'production',
        clientVersion: 1,
        checkoutScriptUrl: DEFAULT_PHONEPE_SCRIPT_URL,
        currency: 'INR',
        merchantVpa: 'kcross.net@axl',
        merchantName: 'kcross india store',
      };
    }
    return (await resp.json()) as PhonePeGatewayConfigResponse;
  } catch {
    return {
      ok: false,
      configured: false,
      mode: 'sandbox',
      env: 'production',
      clientVersion: 1,
      checkoutScriptUrl: DEFAULT_PHONEPE_SCRIPT_URL,
      currency: 'INR',
      merchantVpa: 'kcross.net@axl',
      merchantName: 'kcross india store',
    };
  }
}

export async function createPhonePeServerOrder(params: {
  amountInRupees: number;
  receipt: string;
  customerName: string;
  email: string;
  method: 'UPI' | 'Card';
  channel?: 'standard' | 'upi_qr';
}): Promise<PhonePeCreateOrderResponse> {
  const resp = await fetch('/api/payments/phonepe/order', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = (await resp.json().catch(() => ({}))) as Partial<PhonePeCreateOrderResponse> & {
    error?: string;
  };
  if (!resp.ok || !data.ok || !data.merchantOrderId) {
    throw new Error(data.error || 'Unable to create PhonePe payment order right now.');
  }
  return data as PhonePeCreateOrderResponse;
}

export async function verifyPhonePePaymentOnServer(params: {
  merchantOrderId: string;
  sandboxToken?: string;
  mode: 'live' | 'sandbox';
}): Promise<PhonePeVerifyResponse> {
  const resp = await fetch('/api/payments/phonepe/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = (await resp.json().catch(() => ({}))) as Partial<PhonePeVerifyResponse> & {
    error?: string;
  };
  if (!resp.ok || !data.verified) {
    throw new Error(data.error || 'PhonePe payment verification failed.');
  }
  return data as PhonePeVerifyResponse;
}

export async function openLivePhonePeCheckout(params: {
  redirectUrl: string;
  checkoutScriptUrl?: string;
}): Promise<void> {
  await loadPhonePeCheckoutScript(params.checkoutScriptUrl);
  const transact = window.PhonePeCheckout?.transact;
  if (!transact) {
    throw new Error('PhonePe Standard Checkout failed to initialize.');
  }

  return new Promise((resolve, reject) => {
    let settled = false;
    transact({
      tokenUrl: params.redirectUrl,
      type: 'IFRAME',
      callback: (response: string) => {
        if (settled) return;
        if (response === 'USER_CANCEL') {
          settled = true;
          reject(new Error('PhonePe payment was cancelled before completion.'));
          return;
        }
        if (response === 'CONCLUDED') {
          settled = true;
          resolve();
        }
      },
    });
  });
}
