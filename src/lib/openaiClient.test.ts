import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBatchTriagePayload,
  formatProviderError,
  isLikelyEmbeddingModel,
} from './openaiClient';

test('isLikelyEmbeddingModel detects OpenRouter and OpenAI embedding model IDs', () => {
  assert.equal(isLikelyEmbeddingModel('nvidia/nemotron-3.5-embed-1b:free'), true);
  assert.equal(isLikelyEmbeddingModel('text-embedding-3-small'), true);
  assert.equal(isLikelyEmbeddingModel('openai/gpt-4o-mini'), false);
  assert.equal(isLikelyEmbeddingModel('google/gemini-2.0-flash-001'), false);
});

test('formatProviderError explains embedding model 400 errors clearly', () => {
  const raw = JSON.stringify({
    error: {
      message:
        'nvidia/nemotron-3.5-embed-1b:free is an embedding model and cannot be used with the chat/completions endpoint. Use the /embeddings endpoint',
    },
  });

  const formatted = formatProviderError(
    400,
    raw,
    'Bad Request',
    'nvidia/nemotron-3.5-embed-1b:free'
  );
  assert.equal(formatted.isConfigError, true);
  assert.match(formatted.message, /embedding model/i);
  assert.match(formatted.message, /openai\/gpt-4o-mini/i);
});

test('buildBatchTriagePayload serializes minified JSON and caps body at 1200 chars', () => {
  const longBody = 'X'.repeat(2000);
  const inputs = Array.from({ length: 11 }, (_, idx) => ({
    ref: `e${idx + 1}`,
    accountEmail: 'user@example.com',
    from: `sender${idx + 1}@example.com`,
    subject: `Subject ${idx + 1}`,
    receivedAt: '2026-12-07T08:00:00Z',
    cleanedBody: idx === 0 ? longBody : `Body ${idx + 1}`,
  }));

  const jsonText = buildBatchTriagePayload(inputs);
  assert.equal(jsonText.includes('\n'), false);
  const parsed = JSON.parse(jsonText) as {
    emails: Array<{ ref: string; subject: string; body: string }>;
  };
  assert.equal(parsed.emails.length, 11);
  assert.equal(parsed.emails[0].ref, 'e1');
  assert.equal(parsed.emails[0].body.length, 1200);
  assert.equal(parsed.emails[10].ref, 'e11');
  assert.equal(parsed.emails[10].subject, 'Subject 11');
});
