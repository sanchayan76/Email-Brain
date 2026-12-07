import type { SavedApiKeyProfile } from '../types/email';

export const SAVED_MODELS_STORAGE_KEY = 'email_brain_saved_models_v1';
export const SAVED_API_KEYS_SESSION_KEY = 'email_brain_saved_api_keys_v1';

export const DEFAULT_SAVED_MODELS: string[] = [
  'openai/gpt-4o-mini',
  'google/gemini-2.0-flash-001',
  'meta-llama/llama-3.3-70b-instruct:free',
  'gpt-4o-mini',
  'gpt-4.1-mini',
];

export function mergeSavedModel(models: string[], modelName: string): string[] {
  const trimmed = modelName.trim();
  if (!trimmed) return models;
  if (models.includes(trimmed)) {
    return models;
  }
  return [trimmed, ...models];
}

export function removeSavedModel(models: string[], modelName: string): string[] {
  return models.filter((m) => m !== modelName);
}

export function maskApiKey(apiKey: string): string {
  const trimmed = apiKey.trim();
  if (!trimmed) return '••••';
  if (trimmed.length <= 8) {
    return `••••${trimmed.slice(-2)}`;
  }
  if (trimmed.length <= 12) {
    return `${trimmed.slice(0, 3)}••••${trimmed.slice(-3)}`;
  }
  return `${trimmed.slice(0, 6)}••••${trimmed.slice(-4)}`;
}

export function inferProviderTag(baseUrl: string): string {
  const normalized = baseUrl.trim().toLowerCase();
  if (normalized.includes('openrouter.ai')) return 'OPENROUTER';
  if (normalized.includes('api.openai.com')) return 'OPENAI';
  if (normalized.includes('groq.com')) return 'GROQ';
  if (normalized.includes('together.xyz')) return 'TOGETHER';
  if (normalized.includes('anthropic.com')) return 'ANTHROPIC';
  if (normalized.includes('generativelanguage.googleapis.com')) return 'GEMINI';
  try {
    const parsed = new URL(baseUrl.trim());
    return parsed.hostname.replace(/^www\./, '').toUpperCase();
  } catch {
    return 'CUSTOM API';
  }
}

export function deriveKeyLabel(
  baseUrl: string,
  apiKey: string,
  explicitLabel?: string
): string {
  const cleanLabel = explicitLabel?.trim();
  if (cleanLabel) return cleanLabel;
  return `${inferProviderTag(baseUrl)} (${maskApiKey(apiKey)})`;
}

export function upsertSavedApiKeyProfile(
  profiles: SavedApiKeyProfile[],
  input: {
    label?: string;
    baseUrl: string;
    apiKey: string;
    nowIso?: string;
  }
): SavedApiKeyProfile[] {
  const cleanKey = input.apiKey.trim();
  if (!cleanKey) return profiles;

  const cleanUrl = input.baseUrl.trim() || 'https://openrouter.ai/api/v1';
  const nowIso = input.nowIso ?? new Date().toISOString();
  const existingIdx = profiles.findIndex((p) => p.apiKey === cleanKey);

  if (existingIdx >= 0) {
    const existing = profiles[existingIdx];
    const nextLabel = input.label?.trim() || existing.label;
    const updated: SavedApiKeyProfile = {
      ...existing,
      label: nextLabel,
      baseUrl: cleanUrl,
      updatedAt: nowIso,
    };
    const next = [...profiles];
    next[existingIdx] = updated;
    return next;
  }

  const label = deriveKeyLabel(cleanUrl, cleanKey, input.label);
  const newProfile: SavedApiKeyProfile = {
    id: `key-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    label,
    baseUrl: cleanUrl,
    apiKey: cleanKey,
    updatedAt: nowIso,
  };

  return [newProfile, ...profiles];
}

export function removeSavedApiKeyProfile(
  profiles: SavedApiKeyProfile[],
  id: string
): SavedApiKeyProfile[] {
  return profiles.filter((p) => p.id !== id);
}

export function loadSavedModels(): string[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return [...DEFAULT_SAVED_MODELS];
    }
    const raw = window.localStorage.getItem(SAVED_MODELS_STORAGE_KEY);
    if (!raw) return [...DEFAULT_SAVED_MODELS];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [...DEFAULT_SAVED_MODELS];
    const valid = parsed
      .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      .map((item) => item.trim());
    return valid.length > 0 ? Array.from(new Set(valid)) : [...DEFAULT_SAVED_MODELS];
  } catch {
    return [...DEFAULT_SAVED_MODELS];
  }
}

export function persistSavedModels(models: string[]): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(SAVED_MODELS_STORAGE_KEY, JSON.stringify(models));
  } catch {
    // Ignore storage errors
  }
}

export function loadSavedApiKeyProfiles(): SavedApiKeyProfile[] {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) {
      return [];
    }
    const raw = window.sessionStorage.getItem(SAVED_API_KEYS_SESSION_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SavedApiKeyProfile =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof item.id === 'string' &&
        typeof item.label === 'string' &&
        typeof item.baseUrl === 'string' &&
        typeof item.apiKey === 'string' &&
        item.apiKey.trim().length > 0
    );
  } catch {
    return [];
  }
}

export function persistSavedApiKeyProfiles(profiles: SavedApiKeyProfile[]): void {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return;
    window.sessionStorage.setItem(SAVED_API_KEYS_SESSION_KEY, JSON.stringify(profiles));
  } catch {
    // Ignore storage errors
  }
}
