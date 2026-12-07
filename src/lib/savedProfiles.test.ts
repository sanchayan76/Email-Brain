import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SAVED_MODELS,
  deriveKeyLabel,
  maskApiKey,
  mergeSavedModel,
  removeSavedApiKeyProfile,
  removeSavedModel,
  upsertSavedApiKeyProfile,
} from './savedProfiles';

test('mergeSavedModel adds custom models cleanly without duplicates', () => {
  const initial = [...DEFAULT_SAVED_MODELS];
  const withCustom = mergeSavedModel(initial, '  anthropic/claude-3.5-sonnet  ');
  assert.equal(withCustom[0], 'anthropic/claude-3.5-sonnet');
  assert.equal(withCustom.length, initial.length + 1);

  const duplicate = mergeSavedModel(withCustom, 'anthropic/claude-3.5-sonnet');
  assert.equal(duplicate.length, withCustom.length);

  const emptyIgnored = mergeSavedModel(withCustom, '   ');
  assert.equal(emptyIgnored.length, withCustom.length);
});

test('removeSavedModel deletes target model', () => {
  const next = removeSavedModel(['a/b', 'c/d'], 'a/b');
  assert.deepEqual(next, ['c/d']);
});

test('maskApiKey conceals secret middle characters', () => {
  const masked = maskApiKey('sk-or-v1-1234567890abcdef');
  assert.equal(masked, 'sk-or-••••cdef');
  assert.equal(masked.includes('1234567890'), false);
});

test('deriveKeyLabel builds provider tag when explicit label is omitted', () => {
  const auto = deriveKeyLabel('https://api.openai.com/v1', 'sk-proj-abcdefgh1234');
  assert.match(auto, /^OPENAI \(sk-pro••••1234\)$/);

  const custom = deriveKeyLabel('https://openrouter.ai/api/v1', 'sk-or-12345678', 'Work OpenRouter');
  assert.equal(custom, 'Work OpenRouter');
});

test('upsertSavedApiKeyProfile stores multiple provider keys and updates existing keys cleanly', () => {
  const p1 = upsertSavedApiKeyProfile([], {
    label: 'OpenRouter Key',
    baseUrl: 'https://openrouter.ai/api/v1',
    apiKey: 'sk-or-key-1111',
  });
  assert.equal(p1.length, 1);

  const p2 = upsertSavedApiKeyProfile(p1, {
    label: 'OpenAI Key',
    baseUrl: 'https://api.openai.com/v1',
    apiKey: 'sk-openai-key-2222',
  });
  assert.equal(p2.length, 2);

  // Updating an existing API key updates its label/baseUrl rather than creating duplicates
  const p2Updated = upsertSavedApiKeyProfile(p2, {
    label: 'OpenRouter Updated',
    baseUrl: 'https://openrouter.ai/api/v1',
    apiKey: 'sk-or-key-1111',
  });
  assert.equal(p2Updated.length, 2);
  const found = p2Updated.find((item) => item.apiKey === 'sk-or-key-1111');
  assert.equal(found?.label, 'OpenRouter Updated');

  const removed = removeSavedApiKeyProfile(p2Updated, p2Updated[0].id);
  assert.equal(removed.length, 1);
});
