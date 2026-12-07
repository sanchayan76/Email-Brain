import type { AiSettings, DailyBriefing, EmailRecord } from '../types/email';
import {
  BRIEFING_SYSTEM_PROMPT,
  parseBatchTriageJson,
  parseBriefingJson,
  TRIAGE_SYSTEM_PROMPT,
  type ParsedTriageResult,
} from './aiParser';

const DEFAULT_DELAY_MS = 450;

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class RateLimitError extends Error {
  retryAfterSeconds: number;
  constructor(message: string, retryAfterSeconds = 10) {
    super(message);
    this.name = 'RateLimitError';
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export class AiConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AiConfigurationError';
  }
}

export function isLikelyEmbeddingModel(model: string): boolean {
  return /(^|[\/:_-])embed(ding|dings)?([\/:_-]|$)/i.test(model.trim());
}

export function formatProviderError(
  status: number,
  rawBody: string,
  fallbackText: string,
  model: string
): { message: string; isConfigError: boolean } {
  let extracted = '';
  try {
    const parsed = JSON.parse(rawBody) as { error?: { message?: string }; message?: string };
    extracted = parsed.error?.message || parsed.message || '';
  } catch {
    extracted = rawBody;
  }

  const detail = (extracted || fallbackText || 'Unknown error').trim();
  const isEmbeddingErr =
    /embedding model/i.test(detail) || /\/embeddings\b/i.test(detail);

  if (isEmbeddingErr) {
    return {
      message: `"${model}" is an embedding model and only works on /embeddings, not chat/completions. Open Settings and choose a chat model such as openai/gpt-4o-mini or google/gemini-2.0-flash-001.`,
      isConfigError: true,
    };
  }

  if (status === 401 || status === 403) {
    return {
      message: `AI provider rejected your API key (HTTP ${status}): ${detail.slice(0, 180)}`,
      isConfigError: true,
    };
  }

  if (status === 400 || status === 404) {
    return {
      message: `AI configuration error (HTTP ${status}): ${detail.slice(0, 200)}`,
      isConfigError: true,
    };
  }

  return {
    message: `AI provider error (HTTP ${status}): ${detail.slice(0, 200)}`,
    isConfigError: false,
  };
}

interface ChatCompletionOptions {
  maxTokens?: number;
  jsonObject?: boolean;
}

function isUnsupportedResponseFormatError(status: number, rawBody: string): boolean {
  if (status !== 400 && status !== 422) return false;
  return /response_format|json_object|structured\s*outputs?/i.test(rawBody);
}

async function sendChatRequest(
  endpoint: string,
  apiKey: string,
  model: string,
  messages: Array<{ role: 'system' | 'user'; content: string }>,
  options: ChatCompletionOptions
): Promise<Response> {
  const payload: Record<string, unknown> = {
    model,
    temperature: 0.1,
    messages,
  };
  if (typeof options.maxTokens === 'number') {
    payload.max_tokens = options.maxTokens;
  }
  if (options.jsonObject) {
    payload.response_format = { type: 'json_object' };
  }

  return fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(payload),
  });
}

async function callChatCompletions(
  settings: Pick<AiSettings, 'baseUrl' | 'apiKey' | 'model'>,
  messages: Array<{ role: 'system' | 'user'; content: string }>,
  options: ChatCompletionOptions = {}
): Promise<string> {
  const baseUrl = settings.baseUrl.trim().replace(/\/+$/, '');
  const model = settings.model.trim();
  if (!baseUrl) {
    throw new AiConfigurationError('AI Base URL is required in Settings.');
  }
  if (!settings.apiKey.trim()) {
    throw new AiConfigurationError('AI API Key is required in Settings.');
  }
  if (!model) {
    throw new AiConfigurationError('AI Model name is required in Settings.');
  }
  if (isLikelyEmbeddingModel(model)) {
    throw new AiConfigurationError(
      `"${model}" is an embedding model and cannot analyze emails. Open Settings and select a chat model (e.g., openai/gpt-4o-mini or google/gemini-2.0-flash-001).`
    );
  }

  const endpoint = `${baseUrl}/chat/completions`;
  const apiKey = settings.apiKey.trim();
  let response = await sendChatRequest(endpoint, apiKey, model, messages, options);

  // If provider/model rejects response_format: json_object, retry immediately without it
  if (!response.ok && options.jsonObject) {
    const probeText = await response.text().catch(() => '');
    if (isUnsupportedResponseFormatError(response.status, probeText)) {
      response = await sendChatRequest(endpoint, apiKey, model, messages, {
        ...options,
        jsonObject: false,
      });
    } else {
      if (response.status === 429) {
        const retryHeader = Number(response.headers.get('retry-after') ?? '8');
        const retrySec = Number.isFinite(retryHeader) && retryHeader > 0 ? retryHeader : 8;
        throw new RateLimitError(
          `Rate limit reached (HTTP 429). Please retry after ${retrySec}s.`,
          retrySec
        );
      }
      const formatted = formatProviderError(
        response.status,
        probeText,
        response.statusText,
        model
      );
      if (formatted.isConfigError) {
        throw new AiConfigurationError(formatted.message);
      }
      throw new Error(formatted.message);
    }
  }

  if (response.status === 429) {
    const retryHeader = Number(response.headers.get('retry-after') ?? '8');
    const retrySec = Number.isFinite(retryHeader) && retryHeader > 0 ? retryHeader : 8;
    throw new RateLimitError(
      `Rate limit reached (HTTP 429). Please retry after ${retrySec}s.`,
      retrySec
    );
  }

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    const formatted = formatProviderError(
      response.status,
      errText,
      response.statusText,
      model
    );
    if (formatted.isConfigError) {
      throw new AiConfigurationError(formatted.message);
    }
    throw new Error(formatted.message);
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };

  const content = data.choices?.[0]?.message?.content;
  if (!content || typeof content !== 'string') {
    throw new Error('AI provider returned an empty completion.');
  }

  return content;
}

export interface BatchEmailInput {
  ref: string;
  accountEmail: string;
  from: string;
  subject: string;
  receivedAt: string;
  cleanedBody: string;
}

export function buildBatchTriagePayload(emails: BatchEmailInput[]): string {
  return JSON.stringify({
    emails: emails.map((e) => ({
      ref: e.ref,
      account: e.accountEmail,
      from: e.from,
      subject: e.subject,
      received_at: e.receivedAt,
      body: e.cleanedBody.slice(0, 1200),
    })),
  });
}

export async function analyzeEmailBatchWithAi(
  emails: BatchEmailInput[],
  settings: AiSettings,
  onStatus?: (msg: string) => void
): Promise<Map<string, ParsedTriageResult>> {
  if (emails.length === 0) {
    return new Map();
  }

  const inputJson = buildBatchTriagePayload(emails);
  const userPrompt = `Triage ALL ${emails.length} emails in the JSON payload below in ONE response.
Return ONLY a single JSON object with a "results" array containing one entry per input email, preserving the exact "ref" value for each email:
{"results":[{"ref":"e1","important":true,"category":"bill|deadline|meeting|work|personal|promo|other","priority":"high|medium|low","summary":"max 25 words","action":"what I must do, or empty string","due_date":"YYYY-MM-DD or null"}]}

EMAILS_JSON_DATA:
${inputJson}`;

  const completionOptions: ChatCompletionOptions = {
    maxTokens: Math.min(2400, Math.max(600, emails.length * 180)),
    jsonObject: true,
  };

  const runOnce = async (): Promise<Map<string, ParsedTriageResult>> => {
    try {
      const content = await callChatCompletions(
        settings,
        [
          { role: 'system', content: TRIAGE_SYSTEM_PROMPT },
          { role: 'user', content: userPrompt },
        ],
        completionOptions
      );
      return parseBatchTriageJson(content);
    } catch (err) {
      if (err instanceof RateLimitError) {
        onStatus?.(`> RATE LIMIT 429 — WAITING ${err.retryAfterSeconds}S TO RETRY...`);
        await sleep(Math.min(err.retryAfterSeconds, 12) * 1000);
        const retryContent = await callChatCompletions(
          settings,
          [
            { role: 'system', content: TRIAGE_SYSTEM_PROMPT },
            { role: 'user', content: userPrompt },
          ],
          completionOptions
        );
        return parseBatchTriageJson(retryContent);
      }
      throw err;
    }
  };

  try {
    return await runOnce();
  } catch (firstErr) {
    if (
      firstErr instanceof RateLimitError ||
      firstErr instanceof AiConfigurationError
    ) {
      throw firstErr;
    }
    onStatus?.('> BATCH PARSE/API RETRY (ATTEMPT 2/2)...');
    await sleep(DEFAULT_DELAY_MS);
    return await runOnce();
  }
}

export async function analyzeEmailWithAi(
  input: {
    accountEmail: string;
    from: string;
    subject: string;
    receivedAt: string;
    cleanedBody: string;
  },
  settings: AiSettings,
  onStatus?: (msg: string) => void
): Promise<ParsedTriageResult> {
  const results = await analyzeEmailBatchWithAi(
    [{ ...input, ref: 'e1' }],
    settings,
    onStatus
  );
  const parsed = results.get('e1');
  if (!parsed) {
    throw new Error('Model response omitted result for email ref e1.');
  }
  return parsed;
}

export async function generateDailyBriefingWithAi(
  records: EmailRecord[],
  settings: AiSettings,
  todayIsoDate: string
): Promise<DailyBriefing> {
  const todaySummaries = records
    .filter((r) => r.status === 'analyzed')
    .filter(
      (r) =>
        r.receivedAt.slice(0, 10) === todayIsoDate ||
        r.analyzedAt.slice(0, 10) === todayIsoDate ||
        r.important
    )
    .slice(0, 35);

  if (todaySummaries.length === 0) {
    throw new Error('No analyzed email summaries available for today\'s briefing.');
  }

  const digest = todaySummaries
    .map(
      (r, idx) =>
        `${idx + 1}. [${r.priority.toUpperCase()} | ${r.category}] Account: ${r.accountEmail} | From: ${r.from} | Subject: ${r.subject} | Summary: ${r.summary} | Action: ${r.action || 'None'} | Due: ${r.dueDate ?? 'null'} | Done: ${r.done}`
    )
    .join('\n');

  const userPrompt = `Today's date is ${todayIsoDate}. Below are triaged email summaries.
Return ONLY JSON in this exact shape highlighting the top 5 things I need to do today:
{
  "headline": "short 5-8 word briefing headline",
  "top_items": [
    {
      "rank": 1,
      "title": "short task title",
      "account": "account email",
      "due_date": "YYYY-MM-DD or null",
      "priority": "high|medium|low",
      "action": "concrete next step"
    }
  ],
  "notes": "1 short sentence summary of inbox load"
}

SUMMARIES:
${digest}`;

  const raw = await callChatCompletions(
    settings,
    [
      { role: 'system', content: BRIEFING_SYSTEM_PROMPT },
      { role: 'user', content: userPrompt },
    ],
    { maxTokens: 900, jsonObject: true }
  );

  return parseBriefingJson(raw);
}
