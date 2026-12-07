import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import type { FetchWindowDays } from '../types/email';
import { runWithConcurrency } from './asyncPool';
import { buildGmailQuery } from './gmailQuery';
import { makeDedupeKey } from './indexedDb';

export { buildGmailQuery };

// Strictly read-only Gmail scope. Never request send, delete, or modify permissions.
export const GMAIL_SCOPES = ['https://www.googleapis.com/auth/gmail.readonly'];

const app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
const auth = getAuth(app);

// In-memory OAuth access token cache keyed by Gmail address.
// Tokens are NEVER persisted to localStorage or sessionStorage.
const accountAccessTokens = new Map<string, string>();
let isSigningIn = false;

export function initGmailAuthListener(
  onAuthCleared?: () => void
): () => void {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (!user && !isSigningIn) {
      accountAccessTokens.clear();
      if (onAuthCleared) onAuthCleared();
    }
  });
}

export function getInMemoryToken(email: string): string | null {
  return accountAccessTokens.get(email.toLowerCase()) ?? null;
}

export function clearInMemoryToken(email: string): void {
  accountAccessTokens.delete(email.toLowerCase());
}

export async function signOutAllGmailAccounts(): Promise<void> {
  accountAccessTokens.clear();
  await signOut(auth);
}

export async function connectGmailAccount(loginHint?: string): Promise<{
  email: string;
  displayName: string;
  accessToken: string;
}> {
  const provider = new GoogleAuthProvider();
  for (const scope of GMAIL_SCOPES) {
    provider.addScope(scope);
  }
  const customParams: Record<string, string> = {
    prompt: 'select_account',
  };
  if (loginHint) {
    customParams.login_hint = loginHint;
  }
  provider.setCustomParameters(customParams);

  isSigningIn = true;
  try {
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Google sign-in did not return an access token.');
    }

    const accessToken = credential.accessToken;
    let email = result.user.email ?? '';

    // Verify exact Gmail address via read-only profile endpoint
    try {
      const profileRes = await fetch(
        'https://gmail.googleapis.com/gmail/v1/users/me/profile',
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        }
      );
      if (profileRes.ok) {
        const profile = (await profileRes.json()) as { emailAddress?: string };
        if (profile.emailAddress) {
          email = profile.emailAddress;
        }
      }
    } catch {
      // Fall back to Firebase user email if profile lookup fails
    }

    if (!email) {
      throw new Error('Could not determine email address for signed-in Google account.');
    }

    const normalizedEmail = email.toLowerCase();
    accountAccessTokens.set(normalizedEmail, accessToken);

    return {
      email: normalizedEmail,
      displayName: result.user.displayName || normalizedEmail.split('@')[0],
      accessToken,
    };
  } finally {
    isSigningIn = false;
  }
}

export interface RawGmailMessage {
  messageId: string;
  threadId: string;
  from: string;
  subject: string;
  receivedAt: string;
  snippet: string;
  textBody: string;
  htmlBody: string;
}

interface GmailMessagePart {
  mimeType?: string;
  body?: { data?: string };
  parts?: GmailMessagePart[];
}

interface GmailMessageResponse {
  id: string;
  threadId: string;
  snippet?: string;
  internalDate?: string;
  payload?: {
    mimeType?: string;
    headers?: Array<{ name: string; value: string }>;
    body?: { data?: string };
    parts?: GmailMessagePart[];
  };
}

function decodeBase64UrlUtf8(data?: string): string {
  if (!data) return '';
  const base64 = data.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
}

function extractParts(
  part: GmailMessagePart | undefined,
  acc: { text: string[]; html: string[] }
): void {
  if (!part) return;
  const mime = (part.mimeType ?? '').toLowerCase();
  if (mime === 'text/plain' && part.body?.data) {
    acc.text.push(decodeBase64UrlUtf8(part.body.data));
  } else if (mime === 'text/html' && part.body?.data) {
    acc.html.push(decodeBase64UrlUtf8(part.body.data));
  }
  if (Array.isArray(part.parts)) {
    for (const child of part.parts) {
      extractParts(child, acc);
    }
  }
}

export interface FetchAccountMessagesResult {
  messages: RawGmailMessage[];
  totalListed: number;
  skippedKnownCount: number;
  listMs: number;
  fetchMs: number;
}

export async function fetchRecentGmailMessages(
  accountEmail: string,
  days: FetchWindowDays,
  options: {
    knownKeys?: Set<string>;
    includePromotionsAndSocial?: boolean;
  } = {}
): Promise<FetchAccountMessagesResult> {
  const accessToken = getInMemoryToken(accountEmail);
  if (!accessToken) {
    throw new Error(`Session token expired for ${accountEmail}. Please reconnect this account.`);
  }

  const listStart = performance.now();
  const afterEpochSeconds = Math.floor((Date.now() - days * 24 * 60 * 60 * 1000) / 1000);
  const query = encodeURIComponent(
    buildGmailQuery(afterEpochSeconds, Boolean(options.includePromotionsAndSocial))
  );
  const listUrl = `https://gmail.googleapis.com/gmail/v1/users/me/messages?q=${query}&maxResults=40`;

  const listRes = await fetch(listUrl, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (listRes.status === 401) {
    clearInMemoryToken(accountEmail);
    throw new Error(`Authorization expired for ${accountEmail}. Please reconnect.`);
  }

  if (!listRes.ok) {
    const errText = await listRes.text();
    throw new Error(`Gmail API error (${listRes.status}): ${errText.slice(0, 140)}`);
  }

  const listData = (await listRes.json()) as {
    messages?: Array<{ id: string; threadId: string }>;
  };
  const listMs = Math.round(performance.now() - listStart);

  const messageRefs = listData.messages ?? [];
  const knownKeys = options.knownKeys;
  const unseenRefs = knownKeys
    ? messageRefs.filter((ref) => !knownKeys.has(makeDedupeKey(accountEmail, ref.id)))
    : messageRefs;
  const skippedKnownCount = messageRefs.length - unseenRefs.length;

  const fetchStart = performance.now();
  const fetched = await runWithConcurrency(unseenRefs, 8, async (ref): Promise<RawGmailMessage | null> => {
    const msgRes = await fetch(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(ref.id)}?format=full`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );

    if (msgRes.status === 401) {
      clearInMemoryToken(accountEmail);
      throw new Error(`Authorization expired for ${accountEmail}. Please reconnect.`);
    }

    if (!msgRes.ok) return null;

    const msg = (await msgRes.json()) as GmailMessageResponse;
    const headers = msg.payload?.headers ?? [];
    const getHeader = (name: string): string =>
      headers.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value ?? '';

    const acc = { text: [] as string[], html: [] as string[] };
    extractParts(msg.payload, acc);

    const internalMs = msg.internalDate ? Number(msg.internalDate) : Date.now();
    return {
      messageId: msg.id,
      threadId: msg.threadId,
      from: getHeader('From') || 'Unknown sender',
      subject: getHeader('Subject') || '(No subject)',
      receivedAt: new Date(internalMs).toISOString(),
      snippet: msg.snippet ?? '',
      textBody: acc.text.join('\n\n'),
      htmlBody: acc.html.join('\n\n'),
    };
  });
  const fetchMs = Math.round(performance.now() - fetchStart);

  return {
    messages: fetched.filter((m): m is RawGmailMessage => m !== null),
    totalListed: messageRefs.length,
    skippedKnownCount,
    listMs,
    fetchMs,
  };
}
