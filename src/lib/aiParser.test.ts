import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseBatchTriageJson,
  parseBriefingJson,
  parseTriageJson,
} from './aiParser';

test('parseTriageJson extracts JSON wrapped in prose or markdown fences', () => {
  const raw = `Here is the triage output:
\`\`\`json
{
  "important": true,
  "category": "deadline",
  "priority": "high",
  "summary": "Submit signed vendor agreement before Friday 5 PM cutoff.",
  "action": "Sign and return the vendor PDF",
  "due_date": "2026-12-07"
}
\`\`\`
Done.`;

  const parsed = parseTriageJson(raw);
  assert.equal(parsed.important, true);
  assert.equal(parsed.category, 'deadline');
  assert.equal(parsed.priority, 'high');
  assert.equal(parsed.dueDate, '2026-12-07');
  assert.equal(parsed.action, 'Sign and return the vendor PDF');
});

test('parseTriageJson normalizes invalid categories/dates safely', () => {
  const raw = JSON.stringify({
    important: false,
    category: 'unknown_bucket',
    priority: 'LOW',
    summary: 'Monthly product newsletter with release highlights.',
    action: '',
    due_date: 'not-a-date',
  });

  const parsed = parseTriageJson(raw);
  assert.equal(parsed.category, 'other');
  assert.equal(parsed.priority, 'low');
  assert.equal(parsed.dueDate, null);
});

test('parseTriageJson throws on missing braces or malformed JSON', () => {
  assert.throws(() => parseTriageJson('No JSON here'));
  assert.throws(() => parseTriageJson('{ bad json ]'));
});

test('parseBatchTriageJson maps 11 emails deterministically by ref', () => {
  const rawResults = Array.from({ length: 11 }, (_, idx) => ({
    ref: `e${idx + 1}`,
    important: idx < 3,
    category: idx === 0 ? 'bill' : 'work',
    priority: idx === 0 ? 'high' : 'medium',
    summary: `Summary for email ${idx + 1}`,
    action: idx < 3 ? `Complete task ${idx + 1}` : '',
    due_date: idx === 0 ? '2026-12-07' : null,
  }));

  const raw = `\`\`\`json\n${JSON.stringify({ results: rawResults })}\n\`\`\``;
  const mapped = parseBatchTriageJson(raw);
  assert.equal(mapped.size, 11);
  assert.equal(mapped.get('e1')?.category, 'bill');
  assert.equal(mapped.get('e1')?.priority, 'high');
  assert.equal(mapped.get('e11')?.summary, 'Summary for email 11');
});

test('parseBatchTriageJson accepts bare top-level array responses', () => {
  const raw = JSON.stringify([
    {
      ref: 'E1',
      important: true,
      category: 'meeting',
      priority: 'medium',
      summary: 'Confirm call time.',
      action: 'Reply with availability',
      due_date: null,
    },
  ]);

  const mapped = parseBatchTriageJson(raw);
  assert.equal(mapped.get('e1')?.category, 'meeting');
});

test('parseBriefingJson limits topItems to 5 entries', () => {
  const items = Array.from({ length: 7 }, (_, idx) => ({
    rank: idx + 1,
    title: `Task ${idx + 1}`,
    account: 'a@example.com',
    due_date: '2026-12-07',
    priority: 'high',
    action: `Do task ${idx + 1}`,
  }));

  const briefing = parseBriefingJson(
    JSON.stringify({
      headline: 'Today Focus',
      top_items: items,
      notes: 'Focus on deadlines first.',
    })
  );

  assert.equal(briefing.topItems.length, 5);
  assert.equal(briefing.headline, 'Today Focus');
});
