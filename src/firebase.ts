import { FirebaseApp, initializeApp } from 'firebase/app';
import {
  Auth,
  getAuth,
  GoogleAuthProvider,
  OAuthCredential,
  onAuthStateChanged,
  signInWithPopup,
  User,
} from 'firebase/auth';
import { doc, Firestore, getDocFromServer, getFirestore } from 'firebase/firestore';
import { mapEnvToRawFirebaseConfig, resolveFirebaseConfig } from './utils/firebaseConfig';

export const GMAIL_SEND_SCOPE = 'https://www.googleapis.com/auth/gmail.send';
export const SCOPES = [GMAIL_SEND_SCOPE] as const;

const localFallback = __LOCAL_FIREBASE_CONFIG__ || {};

const resolved = resolveFirebaseConfig(
  mapEnvToRawFirebaseConfig(import.meta.env as unknown as Record<string, unknown>),
  localFallback
);

const firebaseConfig = {
  apiKey: resolved.apiKey,
  authDomain: resolved.authDomain,
  projectId: resolved.projectId,
  storageBucket: resolved.storageBucket,
  messagingSenderId: resolved.messagingSenderId,
  appId: resolved.appId,
  ...(resolved.measurementId ? { measurementId: resolved.measurementId } : {}),
};

const firestoreDatabaseId = resolved.firestoreDatabaseId;

export const missingFirebaseEnvVars: string[] = [
  ...(!firebaseConfig.apiKey ? ['VITE_FIREBASE_API_KEY'] : []),
  ...(!firebaseConfig.projectId ? ['VITE_FIREBASE_PROJECT_ID'] : []),
  ...(!firebaseConfig.appId ? ['VITE_FIREBASE_APP_ID'] : []),
];

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId
);

let app: FirebaseApp | null = null;
let dbInstance: Firestore | null = null;
let authInstance: Auth | null = null;
let googleProviderInstance: GoogleAuthProvider | null = null;

if (isFirebaseConfigured) {
  app = initializeApp(firebaseConfig);
  dbInstance = firestoreDatabaseId ? getFirestore(app, firestoreDatabaseId) : getFirestore(app);
  authInstance = getAuth(app);
  googleProviderInstance = new GoogleAuthProvider();
  for (const scope of SCOPES) {
    googleProviderInstance.addScope(scope);
  }
}

export const db = dbInstance;
export const auth = authInstance;
export const googleProvider = googleProviderInstance;

export interface GmailAuthState {
  hasToken: boolean;
  senderEmail: string | null;
}

// Keep OAuth access tokens strictly in memory (never localStorage or sessionStorage).
let isGmailSigningIn = false;
let cachedGmailAccessToken: string | null = null;
let cachedGmailSenderEmail: string | null = null;
const gmailAuthListeners = new Set<(state: GmailAuthState) => void>();

function notifyGmailAuthListeners(): void {
  const snapshot: GmailAuthState = {
    hasToken: Boolean(cachedGmailAccessToken),
    senderEmail: cachedGmailSenderEmail,
  };
  for (const listener of gmailAuthListeners) {
    listener(snapshot);
  }
}

if (authInstance) {
  onAuthStateChanged(authInstance, (user: User | null) => {
    if (!user) {
      cachedGmailAccessToken = null;
      cachedGmailSenderEmail = null;
      notifyGmailAuthListeners();
    } else if (!isGmailSigningIn && !cachedGmailAccessToken) {
      cachedGmailSenderEmail = user.email ?? null;
      notifyGmailAuthListeners();
    }
  });
}

export function getGmailAuthState(): GmailAuthState {
  return {
    hasToken: Boolean(cachedGmailAccessToken),
    senderEmail: cachedGmailSenderEmail ?? authInstance?.currentUser?.email ?? null,
  };
}

export function subscribeGmailAuthState(
  listener: (state: GmailAuthState) => void
): () => void {
  gmailAuthListeners.add(listener);
  listener(getGmailAuthState());
  return () => {
    gmailAuthListeners.delete(listener);
  };
}

export function setGmailAuthInFlight(active: boolean): void {
  isGmailSigningIn = active;
}

export function captureGoogleCredentialToken(
  credential: OAuthCredential | null | undefined,
  senderEmail?: string | null
): string | null {
  const token = credential?.accessToken?.trim() || null;
  if (token) {
    cachedGmailAccessToken = token;
    cachedGmailSenderEmail = senderEmail?.trim() || authInstance?.currentUser?.email || null;
    notifyGmailAuthListeners();
  }
  return token;
}

export function clearGmailAccessToken(): void {
  cachedGmailAccessToken = null;
  cachedGmailSenderEmail = null;
  notifyGmailAuthListeners();
}

export async function getGmailAccessToken(): Promise<string | null> {
  return cachedGmailAccessToken;
}

export async function connectGmailWithGooglePopup(): Promise<{
  user: User;
  accessToken: string;
  senderEmail: string | null;
}> {
  if (!authInstance) {
    throw new Error('Firebase Authentication is not configured in this build.');
  }

  const gmailProvider = new GoogleAuthProvider();
  for (const scope of SCOPES) {
    gmailProvider.addScope(scope);
  }
  gmailProvider.setCustomParameters({
    prompt: 'consent select_account',
  });

  isGmailSigningIn = true;
  try {
    const result = await signInWithPopup(authInstance, gmailProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Google sign-in completed, but no Gmail send access token was returned.');
    }
    cachedGmailAccessToken = credential.accessToken;
    cachedGmailSenderEmail = result.user?.email ?? null;
    notifyGmailAuthListeners();
    return {
      user: result.user,
      accessToken: cachedGmailAccessToken,
      senderEmail: cachedGmailSenderEmail,
    };
  } finally {
    isGmailSigningIn = false;
  }
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function buildFirestoreErrorInfo(
  error: unknown,
  operationType: OperationType,
  path: string | null
): FirestoreErrorInfo {
  return {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth?.currentUser?.uid,
      email: auth?.currentUser?.email,
      emailVerified: auth?.currentUser?.emailVerified,
      isAnonymous: auth?.currentUser?.isAnonymous,
      tenantId: auth?.currentUser?.tenantId,
      providerInfo:
        auth?.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo = buildFirestoreErrorInfo(error, operationType, path);
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  if (!dbInstance) return;
  try {
    await getDocFromServer(doc(dbInstance, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();
