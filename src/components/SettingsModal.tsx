import React, { useState } from 'react';
import { X, Eye, EyeOff, Plus, Trash2 } from 'lucide-react';
import type { AiSettings, FetchWindowDays, SavedApiKeyProfile } from '../types/email';
import { isLikelyEmbeddingModel } from '../lib/openaiClient';
import {
  inferProviderTag,
  loadSavedApiKeyProfiles,
  loadSavedModels,
  maskApiKey,
  mergeSavedModel,
  persistSavedApiKeyProfiles,
  persistSavedModels,
  removeSavedApiKeyProfile,
  removeSavedModel,
  upsertSavedApiKeyProfile,
} from '../lib/savedProfiles';

const OPENROUTER_CHAT_MODELS = [
  'openai/gpt-4o-mini',
  'google/gemini-2.0-flash-001',
  'meta-llama/llama-3.3-70b-instruct:free',
];

const OPENAI_CHAT_MODELS = ['gpt-4o-mini', 'gpt-4.1-mini'];

interface SettingsModalProps {
  isOpen: boolean;
  settings: AiSettings;
  dedupeCount: number;
  onClose: () => void;
  onSave: (next: AiSettings) => void;
  onClearDedupeCache: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  settings,
  dedupeCount,
  onClose,
  onSave,
  onClearDedupeCache,
}) => {
  const [draft, setDraft] = useState<AiSettings>(settings);
  const [showApiKey, setShowApiKey] = useState(false);
  const [showNotionToken, setShowNotionToken] = useState(false);

  const [savedModels, setSavedModels] = useState<string[]>(() => loadSavedModels());
  const [savedKeyProfiles, setSavedKeyProfiles] = useState<SavedApiKeyProfile[]>(() =>
    loadSavedApiKeyProfiles()
  );
  const [keyLabelDraft, setKeyLabelDraft] = useState('');

  React.useEffect(() => {
    if (isOpen) {
      setDraft(settings);
      const currentModels = loadSavedModels();
      setSavedModels(
        settings.model.trim()
          ? mergeSavedModel(currentModels, settings.model)
          : currentModels
      );
      const currentKeys = loadSavedApiKeyProfiles();
      setSavedKeyProfiles(currentKeys);
      const matched = currentKeys.find((k) => k.apiKey === settings.apiKey.trim());
      setKeyLabelDraft(matched?.label ?? '');
    }
  }, [isOpen, settings]);

  if (!isOpen) return null;

  const activeKeyProfile = savedKeyProfiles.find((k) => k.apiKey === draft.apiKey.trim());

  const handleSelectSavedKey = (profileId: string) => {
    if (!profileId) return;
    const found = savedKeyProfiles.find((k) => k.id === profileId);
    if (!found) return;
    setDraft((prev) => ({
      ...prev,
      apiKey: found.apiKey,
      baseUrl: found.baseUrl,
    }));
    setKeyLabelDraft(found.label);
  };

  const handleSaveCurrentKeyProfile = () => {
    const cleanKey = draft.apiKey.trim();
    if (!cleanKey) return;
    const nextProfiles = upsertSavedApiKeyProfile(savedKeyProfiles, {
      label: keyLabelDraft,
      baseUrl: draft.baseUrl,
      apiKey: cleanKey,
    });
    setSavedKeyProfiles(nextProfiles);
    persistSavedApiKeyProfiles(nextProfiles);
    const saved = nextProfiles.find((k) => k.apiKey === cleanKey);
    if (saved) {
      setKeyLabelDraft(saved.label);
    }
  };

  const handleRemoveSelectedKeyProfile = () => {
    if (!activeKeyProfile) return;
    const nextProfiles = removeSavedApiKeyProfile(savedKeyProfiles, activeKeyProfile.id);
    setSavedKeyProfiles(nextProfiles);
    persistSavedApiKeyProfiles(nextProfiles);
    setKeyLabelDraft('');
  };

  const handleSaveCurrentModel = () => {
    const cleanModel = draft.model.trim();
    if (!cleanModel) return;
    const nextModels = mergeSavedModel(savedModels, cleanModel);
    setSavedModels(nextModels);
    persistSavedModels(nextModels);
  };

  const handleRemoveSelectedModel = () => {
    const cleanModel = draft.model.trim();
    if (!cleanModel || savedModels.length <= 1) return;
    const nextModels = removeSavedModel(savedModels, cleanModel);
    setSavedModels(nextModels);
    persistSavedModels(nextModels);
    if (nextModels.length > 0) {
      setDraft((prev) => ({ ...prev, model: nextModels[0] }));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const finalBaseUrl = draft.baseUrl.trim() || 'https://openrouter.ai/api/v1';
    const finalModel = draft.model.trim() || 'openai/gpt-4o-mini';
    const finalKey = draft.apiKey.trim();

    // Automatically remember previously used model names in dropdown
    const nextModels = mergeSavedModel(savedModels, finalModel);
    setSavedModels(nextModels);
    persistSavedModels(nextModels);

    // Automatically remember previously used API keys in session-only dropdown
    if (finalKey) {
      const nextProfiles = upsertSavedApiKeyProfile(savedKeyProfiles, {
        label: keyLabelDraft,
        baseUrl: finalBaseUrl,
        apiKey: finalKey,
      });
      setSavedKeyProfiles(nextProfiles);
      persistSavedApiKeyProfiles(nextProfiles);
    }

    onSave({
      ...draft,
      baseUrl: finalBaseUrl,
      model: finalModel,
      apiKey: finalKey,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/55 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-dialog-title"
    >
      <div className="relative w-full max-w-2xl border border-[var(--eb-hairline-strong)] bg-[var(--eb-bg)] text-[var(--eb-ink)] my-auto">
        <span className="absolute -top-[3px] -left-[3px] w-1.5 h-1.5 bg-[var(--eb-hairline-strong)]" />
        <span className="absolute -bottom-[3px] -right-[3px] w-1.5 h-1.5 bg-[#E8442A]" />

        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--eb-hairline-strong)]">
          <div>
            <div className="mono-micro text-[var(--eb-muted)]">SYSTEM CONFIGURATION</div>
            <h2 id="settings-dialog-title" className="font-display text-xl font-bold tracking-tight">
              AI Provider & Sync Settings
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings dialog"
            className="p-2 border border-[var(--eb-hairline-strong)] hover:bg-[var(--eb-ink)] hover:text-[var(--eb-bg)] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-5">
          {/* Privacy Notice */}
          <div className="p-3 border border-[var(--eb-hairline)] bg-[var(--eb-surface)] text-xs leading-relaxed">
            <span className="mono-micro font-semibold text-[#E8442A]">DATA BOUNDARY: </span>
            <span className="text-[var(--eb-muted)]">
              Cleaned email text (max 3000 chars) is sent directly from your browser to the OpenAI-compatible provider below. Saved API keys stay in session storage only and clear when your browser session ends.
            </span>
          </div>

          {/* OpenAI-Compatible Fields */}
          <div className="space-y-4">
            {/* Base URL */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <label htmlFor="ai-base-url" className="mono-label font-semibold">
                  BASE URL
                </label>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((d) => ({
                        ...d,
                        baseUrl: 'https://openrouter.ai/api/v1',
                        model: d.model === 'gpt-4o-mini' ? 'openai/gpt-4o-mini' : d.model,
                      }))
                    }
                    className="px-2 py-0.5 border border-[var(--eb-hairline)] hover:border-[var(--eb-hairline-strong)] mono-micro cursor-pointer"
                  >
                    OPENROUTER
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((d) => ({
                        ...d,
                        baseUrl: 'https://api.openai.com/v1',
                        model: d.model === 'openai/gpt-4o-mini' ? 'gpt-4o-mini' : d.model,
                      }))
                    }
                    className="px-2 py-0.5 border border-[var(--eb-hairline)] hover:border-[var(--eb-hairline-strong)] mono-micro cursor-pointer"
                  >
                    OPENAI
                  </button>
                </div>
              </div>
              <input
                id="ai-base-url"
                type="url"
                required
                value={draft.baseUrl}
                onChange={(e) => setDraft({ ...draft, baseUrl: e.target.value })}
                placeholder="https://openrouter.ai/api/v1"
                className="w-full px-3 py-2 border border-[var(--eb-hairline-strong)] bg-[var(--eb-bg)] text-[var(--eb-ink)] font-mono-hud text-xs focus:outline-none focus:ring-1 focus:ring-[#E8442A]"
              />
            </div>

            {/* Saved API Keys Switcher + Input */}
            <div className="p-3 border border-[var(--eb-hairline)] bg-[var(--eb-surface)] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="saved-api-key-select" className="mono-label font-semibold">
                  SAVED API KEYS ({savedKeyProfiles.length} IN SESSION)
                </label>
                <span className="mono-micro text-[var(--eb-muted)]">
                  SWITCHES KEY + BASE URL
                </span>
              </div>

              <div className="flex items-center gap-2">
                <select
                  id="saved-api-key-select"
                  value={activeKeyProfile?.id ?? ''}
                  onChange={(e) => handleSelectSavedKey(e.target.value)}
                  className="flex-1 min-w-0 px-2.5 py-2 border border-[var(--eb-hairline-strong)] bg-[var(--eb-bg)] text-[var(--eb-ink)] font-mono-hud text-xs"
                >
                  <option value="">
                    {savedKeyProfiles.length === 0
                      ? 'NO SAVED API KEYS YET'
                      : 'SELECT A SAVED API KEY...'}
                  </option>
                  {savedKeyProfiles.map((profile) => (
                    <option key={profile.id} value={profile.id}>
                      {profile.label} · {maskApiKey(profile.apiKey)} ·{' '}
                      {inferProviderTag(profile.baseUrl)}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleRemoveSelectedKeyProfile}
                  disabled={!activeKeyProfile}
                  aria-label="Remove selected saved API key"
                  className="px-2.5 py-2 border border-[var(--eb-hairline-strong)] bg-[var(--eb-bg)] enabled:hover:bg-[#E8442A] enabled:hover:text-white enabled:hover:border-[#E8442A] disabled:opacity-40 transition-colors mono-micro cursor-pointer disabled:cursor-not-allowed inline-flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">REMOVE</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                <div className="sm:col-span-4">
                  <label htmlFor="ai-key-label" className="block mono-micro text-[var(--eb-muted)] mb-1">
                    KEY LABEL (OPTIONAL)
                  </label>
                  <input
                    id="ai-key-label"
                    type="text"
                    value={keyLabelDraft}
                    onChange={(e) => setKeyLabelDraft(e.target.value)}
                    placeholder="e.g. OpenRouter Main"
                    className="w-full px-2.5 py-2 border border-[var(--eb-hairline-strong)] bg-[var(--eb-bg)] text-[var(--eb-ink)] font-mono-hud text-xs focus:outline-none focus:ring-1 focus:ring-[#E8442A]"
                  />
                </div>

                <div className="sm:col-span-8">
                  <label htmlFor="ai-api-key" className="block mono-micro text-[var(--eb-muted)] mb-1">
                    API KEY (SESSION ONLY)
                  </label>
                  <div className="flex gap-2">
                    <div className="relative flex flex-1 min-w-0">
                      <input
                        id="ai-api-key"
                        type={showApiKey ? 'text' : 'password'}
                        value={draft.apiKey}
                        onChange={(e) => setDraft({ ...draft, apiKey: e.target.value })}
                        placeholder="sk-or-v1-..."
                        autoComplete="off"
                        className="w-full px-3 py-2 pr-10 border border-[var(--eb-hairline-strong)] bg-[var(--eb-bg)] text-[var(--eb-ink)] font-mono-hud text-xs focus:outline-none focus:ring-1 focus:ring-[#E8442A]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowApiKey((s) => !s)}
                        aria-label={showApiKey ? 'Hide API key' : 'Show API key'}
                        className="absolute right-0 top-0 bottom-0 px-2.5 flex items-center text-[var(--eb-muted)] hover:text-[var(--eb-ink)] cursor-pointer"
                      >
                        {showApiKey ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={handleSaveCurrentKeyProfile}
                      disabled={!draft.apiKey.trim()}
                      className="px-2.5 py-2 border border-[var(--eb-hairline-strong)] bg-[var(--eb-bg)] enabled:hover:bg-[var(--eb-ink)] enabled:hover:text-[var(--eb-bg)] disabled:opacity-40 transition-colors mono-micro whitespace-nowrap cursor-pointer disabled:cursor-not-allowed inline-flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>SAVE KEY</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Saved Models Dropdown + Custom Model Input */}
            <div className="p-3 border border-[var(--eb-hairline)] bg-[var(--eb-surface)] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="saved-model-select" className="mono-label font-semibold">
                  SAVED MODELS ({savedModels.length})
                </label>
                <span className="mono-micro text-[var(--eb-muted)]">
                  USED MODELS AUTO-SAVED
                </span>
              </div>

              <div className="flex items-center gap-2">
                <select
                  id="saved-model-select"
                  value={savedModels.includes(draft.model.trim()) ? draft.model.trim() : '__custom__'}
                  onChange={(e) => {
                    if (e.target.value !== '__custom__') {
                      setDraft({ ...draft, model: e.target.value });
                    }
                  }}
                  className="flex-1 min-w-0 px-2.5 py-2 border border-[var(--eb-hairline-strong)] bg-[var(--eb-bg)] text-[var(--eb-ink)] font-mono-hud text-xs"
                >
                  {!savedModels.includes(draft.model.trim()) && (
                    <option value="__custom__">CUSTOM: {draft.model || '(UNSAVED)'}</option>
                  )}
                  {savedModels.map((modelName) => (
                    <option key={modelName} value={modelName}>
                      {modelName}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleRemoveSelectedModel}
                  disabled={!savedModels.includes(draft.model.trim()) || savedModels.length <= 1}
                  aria-label="Remove selected saved model"
                  className="px-2.5 py-2 border border-[var(--eb-hairline-strong)] bg-[var(--eb-bg)] enabled:hover:bg-[#E8442A] enabled:hover:text-white enabled:hover:border-[#E8442A] disabled:opacity-40 transition-colors mono-micro cursor-pointer disabled:cursor-not-allowed inline-flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">REMOVE</span>
                </button>
              </div>

              <div>
                <label htmlFor="ai-model-name" className="block mono-micro text-[var(--eb-muted)] mb-1">
                  MODEL NAME (CHAT / INSTRUCT)
                </label>
                <div className="flex gap-2">
                  <input
                    id="ai-model-name"
                    type="text"
                    required
                    value={draft.model}
                    onChange={(e) => setDraft({ ...draft, model: e.target.value })}
                    placeholder="openai/gpt-4o-mini"
                    className={`flex-1 min-w-0 px-3 py-2 border bg-[var(--eb-bg)] text-[var(--eb-ink)] font-mono-hud text-xs focus:outline-none focus:ring-1 focus:ring-[#E8442A] ${
                      isLikelyEmbeddingModel(draft.model)
                        ? 'border-[#E8442A]'
                        : 'border-[var(--eb-hairline-strong)]'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={handleSaveCurrentModel}
                    disabled={!draft.model.trim() || savedModels.includes(draft.model.trim())}
                    className="px-2.5 py-2 border border-[var(--eb-hairline-strong)] bg-[var(--eb-bg)] enabled:hover:bg-[var(--eb-ink)] enabled:hover:text-[var(--eb-bg)] disabled:opacity-40 transition-colors mono-micro whitespace-nowrap cursor-pointer disabled:cursor-not-allowed inline-flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>SAVE MODEL</span>
                  </button>
                </div>
                {isLikelyEmbeddingModel(draft.model) && (
                  <p className="mt-1 mono-micro text-[#E8442A]">
                    Embedding models cannot run chat completions. Pick a chat model below.
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mono-micro text-[var(--eb-muted)] mr-1">CHAT PRESETS:</span>
                {(draft.baseUrl.includes('api.openai.com')
                  ? OPENAI_CHAT_MODELS
                  : OPENROUTER_CHAT_MODELS
                ).map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setDraft({ ...draft, model: preset })}
                    className={`px-2 py-0.5 border mono-micro cursor-pointer transition-colors ${
                      draft.model === preset
                        ? 'border-[var(--eb-hairline-strong)] bg-[var(--eb-ink)] text-[var(--eb-bg)]'
                        : 'border-[var(--eb-hairline)] bg-[var(--eb-bg)] hover:border-[var(--eb-hairline-strong)]'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            {/* Fetch Window */}
            <div>
              <span className="block mono-label font-semibold mb-1.5">FETCH WINDOW</span>
              <div className="grid grid-cols-3 gap-2">
                {([1, 3, 7] as FetchWindowDays[]).map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => setDraft({ ...draft, fetchDays: days })}
                    className={`py-2 border border-[var(--eb-hairline-strong)] mono-label cursor-pointer transition-colors ${
                      draft.fetchDays === days
                        ? 'bg-[var(--eb-ink)] text-[var(--eb-bg)]'
                        : 'bg-[var(--eb-bg)] text-[var(--eb-ink)] hover:bg-[var(--eb-surface)]'
                    }`}
                  >
                    {days === 1 ? 'LAST 24 HOURS' : `LAST ${days} DAYS`}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-start gap-2.5 p-3 border border-[var(--eb-hairline)] bg-[var(--eb-surface)] cursor-pointer">
              <input
                type="checkbox"
                checked={draft.includePromotionsAndSocial}
                onChange={(e) =>
                  setDraft({ ...draft, includePromotionsAndSocial: e.target.checked })
                }
                className="w-4 h-4 accent-[#E8442A] mt-0.5 shrink-0 cursor-pointer"
              />
              <div>
                <div className="mono-label font-semibold">
                  INCLUDE PROMOTIONS &amp; SOCIAL CATEGORIES
                </div>
                <div className="text-xs text-[var(--eb-muted)] mt-0.5">
                  Off by default (queries <span className="font-mono-hud">in:inbox -category:promotions -category:social</span>) for faster scans and lower token usage.
                </div>
              </div>
            </label>
          </div>

          {/* Notion Integration (Optional Server Proxy) */}
          <div className="pt-3 border-t border-[var(--eb-hairline)] space-y-3">
            <div className="mono-label font-semibold">NOTION EXPORT PROXY (OPTIONAL)</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="notion-token" className="block mono-micro text-[var(--eb-muted)] mb-1">
                  NOTION INTEGRATION TOKEN
                </label>
                <div className="relative flex">
                  <input
                    id="notion-token"
                    type={showNotionToken ? 'text' : 'password'}
                    value={draft.notionToken}
                    onChange={(e) => setDraft({ ...draft, notionToken: e.target.value })}
                    placeholder="secret_... or ntn_..."
                    autoComplete="off"
                    className="w-full px-3 py-2 pr-10 border border-[var(--eb-hairline-strong)] bg-[var(--eb-bg)] text-[var(--eb-ink)] font-mono-hud text-xs focus:outline-none focus:ring-1 focus:ring-[#E8442A]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNotionToken((s) => !s)}
                    aria-label={showNotionToken ? 'Hide Notion token' : 'Show Notion token'}
                    className="absolute right-0 top-0 bottom-0 px-2.5 flex items-center text-[var(--eb-muted)] hover:text-[var(--eb-ink)] cursor-pointer"
                  >
                    {showNotionToken ? (
                      <EyeOff className="w-3.5 h-3.5" />
                    ) : (
                      <Eye className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>
              <div>
                <label htmlFor="notion-db-id" className="block mono-micro text-[var(--eb-muted)] mb-1">
                  NOTION DATABASE ID (32 CHARS)
                </label>
                <input
                  id="notion-db-id"
                  type="text"
                  value={draft.notionDatabaseId}
                  onChange={(e) => setDraft({ ...draft, notionDatabaseId: e.target.value })}
                  placeholder="xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                  className="w-full px-3 py-2 border border-[var(--eb-hairline-strong)] bg-[var(--eb-bg)] text-[var(--eb-ink)] font-mono-hud text-xs focus:outline-none focus:ring-1 focus:ring-[#E8442A]"
                />
              </div>
            </div>
          </div>

          {/* Dedupe Index Info & Footer */}
          <div className="pt-3 border-t border-[var(--eb-hairline)] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="mono-micro text-[var(--eb-muted)]">
                INDEXEDDB DEDUPE KEYS: {dedupeCount}
              </span>
              <button
                type="button"
                onClick={onClearDedupeCache}
                className="px-2.5 py-1 border border-[var(--eb-hairline-strong)] hover:bg-[#E8442A] hover:text-white hover:border-[#E8442A] transition-colors mono-micro cursor-pointer"
              >
                CLEAR CACHE
              </button>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 border border-[var(--eb-hairline-strong)] hover:bg-[var(--eb-surface)] mono-label cursor-pointer"
              >
                CANCEL
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-5 py-2 border border-[var(--eb-hairline-strong)] bg-[var(--eb-ink)] text-[var(--eb-bg)] hover:bg-[var(--eb-bg)] hover:text-[var(--eb-ink)] transition-colors mono-label cursor-pointer"
              >
                <span className="w-1.5 h-1.5 bg-[#E8442A] inline-block" />
                <span>SAVE SETTINGS</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
