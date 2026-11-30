import { GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { PRODUCTS } from '../data/catalog';
import { auth, gmailGoogleProvider } from '../firebase';
import { OrderRecord } from '../types/store';
import { buildRawGmailMimeMessage, validateGmailComposeInput } from '../utils/gmailMime';
import { buildOrderPdfBytes, getOrderPdfFilename } from '../utils/orderPdf';
import { mapFirebaseAuthError } from '../utils/storeLogic';

export interface GmailSession {
  accessToken: string;
  email: string;
  displayName: string;
  grantedAt: number;
}

export interface GmailDispatchParams {
  order?: OrderRecord | null;
  fromEmail?: string;
  replyToEmail?: string;
  toEmail: string;
  subject: string;
  bodyText: string;
  attachPdf?: boolean;
}

export interface GmailDispatchResult {
  mode: 'send' | 'draft';
  id: string;
  threadId?: string;
  senderAccountEmail: string;
  fromHeaderEmail: string;
  toEmail: string;
  attachmentFilename?: string;
}

// Access token must live strictly in JS/React memory (never localStorage or sessionStorage).
let cachedGmailSession: GmailSession | null = null;
const sessionListeners = new Set<(session: GmailSession | null) => void>();

function notifyGmailListeners() {
  for (const listener of sessionListeners) {
    listener(cachedGmailSession);
  }
}

export function getGmailSession(): GmailSession | null {
  return cachedGmailSession;
}

export function subscribeGmailSession(
  listener: (session: GmailSession | null) => void
): () => void {
  sessionListeners.add(listener);
  return () => {
    sessionListeners.delete(listener);
  };
}

export function setGmailSession(session: GmailSession | null) {
  cachedGmailSession = session;
  notifyGmailListeners();
}

export function clearGmailSession() {
  if (!cachedGmailSession) return;
  cachedGmailSession = null;
  notifyGmailListeners();
}

export async function connectGmailAccount(): Promise<GmailSession> {
  if (!auth || !gmailGoogleProvider) {
    throw new Error('Google sign-in is not configured in this environment.');
  }
  try {
    const result = await signInWithPopup(auth, gmailGoogleProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    const accessToken = credential?.accessToken;
    if (!accessToken) {
      throw new Error(
        'Google granted sign-in but did not return a Gmail access token. Please allow Gmail permissions and try again.'
      );
    }
    const nextSession: GmailSession = {
      accessToken,
      email: result.user.email || '',
      displayName: result.user.displayName || result.user.email || 'Google Account',
      grantedAt: Date.now(),
    };
    setGmailSession(nextSession);
    return nextSession;
  } catch (error) {
    const code = (error as { code?: string })?.code;
    if (code) {
      throw new Error(mapFirebaseAuthError(code, window.location.hostname));
    }
    throw error instanceof Error ? error : new Error('Unable to connect Gmail right now.');
  }
}

async function executeGmailRequest(
  mode: 'send' | 'draft',
  params: GmailDispatchParams
): Promise<GmailDispatchResult> {
  const session = getGmailSession();
  if (!session?.accessToken) {
    throw new Error('Connect your Gmail account with Google before sending or saving drafts.');
  }

  const validationErrors = validateGmailComposeInput({
    fromEmail: params.fromEmail,
    replyToEmail: params.replyToEmail,
    toEmail: params.toEmail,
    subject: params.subject,
    bodyText: params.bodyText,
  });
  const firstError = Object.values(validationErrors)[0];
  if (firstError) {
    throw new Error(firstError);
  }

  let attachment:
    | {
        filename: string;
        contentType: string;
        bytes: Uint8Array;
      }
    | undefined;

  if (params.attachPdf && params.order) {
    attachment = {
      filename: getOrderPdfFilename(params.order.orderNumber),
      contentType: 'application/pdf',
      bytes: buildOrderPdfBytes(params.order, PRODUCTS),
    };
  }

  const { rawBase64Url } = buildRawGmailMimeMessage({
    fromEmail: params.fromEmail,
    replyToEmail: params.replyToEmail,
    toEmail: params.toEmail,
    subject: params.subject,
    bodyText: params.bodyText,
    attachment,
  });

  const endpoint =
    mode === 'send'
      ? 'https://gmail.googleapis.com/gmail/v1/users/me/messages/send'
      : 'https://gmail.googleapis.com/gmail/v1/users/me/drafts';

  const requestBody =
    mode === 'send' ? { raw: rawBase64Url } : { message: { raw: rawBase64Url } };

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${session.accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(requestBody),
  });

  const json = (await response.json().catch(() => ({}))) as {
    id?: string;
    threadId?: string;
    message?: { id?: string; threadId?: string };
    error?: { code?: number; message?: string; status?: string };
  };

  if (!response.ok) {
    if (response.status === 401) {
      clearGmailSession();
      throw new Error(
        'Your Gmail session expired. Please click "Sign in with Google" to reconnect and try again.'
      );
    }
    if (response.status === 403) {
      const apiMsg = json.error?.message || '';
      if (/delegation|send as|from/i.test(apiMsg)) {
        throw new Error(
          `Gmail declined sending directly from "${params.fromEmail}". Verify that address under Gmail Settings -> Accounts -> Send mail as, or leave "From" set to ${session.email} with Reply-To set to your other email ID.`
        );
      }
      throw new Error(
        apiMsg ||
          'Gmail permissions were not granted. Reconnect with Google and approve compose and send access.'
      );
    }
    throw new Error(
      json.error?.message || `Gmail API request failed (${response.status}). Please try again.`
    );
  }

  const resolvedId = json.id || json.message?.id || `gmail-${Date.now()}`;
  const resolvedThreadId = json.threadId || json.message?.threadId;

  return {
    mode,
    id: resolvedId,
    threadId: resolvedThreadId,
    senderAccountEmail: session.email,
    fromHeaderEmail: params.fromEmail?.trim() || session.email,
    toEmail: params.toEmail.trim(),
    ...(attachment ? { attachmentFilename: attachment.filename } : {}),
  };
}

export async function sendGmailOrderMessage(
  params: GmailDispatchParams
): Promise<GmailDispatchResult> {
  return executeGmailRequest('send', params);
}

export async function createGmailOrderDraft(
  params: GmailDispatchParams
): Promise<GmailDispatchResult> {
  return executeGmailRequest('draft', params);
}
