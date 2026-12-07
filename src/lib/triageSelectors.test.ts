import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeHudMetrics,
  exportToCsv,
  exportToMarkdown,
  filterAndSortRecords,
  isDueToday,
} from './triageSelectors';
import type { ConnectedAccount, EmailRecord } from '../types/email';

const SAMPLE_RECORDS: EmailRecord[] = [
  {
    id: 'a@co:1',
    messageId: '1',
    threadId: 't1',
    accountEmail: 'a@co',
    from: 'billing@cloud.io',
    subject: 'Invoice #402 due today',
    receivedAt: '2026-12-07T08:00:00Z',
    snippet: 'Invoice due',
    cleanedBody: 'Please pay invoice #402.',
    status: 'analyzed',
    important: true,
    category: 'bill',
    priority: 'high',
    summary: 'Cloud hosting invoice #402 is due today.',
    action: 'Approve and pay invoice #402',
    dueDate: '2026-12-07',
    done: false,
    analyzedAt: '2026-12-07T08:05:00Z',
  },
  {
    id: 'b@co:2',
    messageId: '2',
    threadId: 't2',
    accountEmail: 'b@co',
    from: 'sam@partner.org',
    subject: 'Meeting, agenda & "notes"',
    receivedAt: '2026-12-07T09:00:00Z',
    snippet: 'Agenda',
    cleanedBody: 'Let us meet Wednesday.',
    status: 'analyzed',
    important: true,
    category: 'meeting',
    priority: 'medium',
    summary: 'Sync meeting agenda for Wednesday review.',
    action: 'Confirm Wednesday 2pm slot',
    dueDate: '2026-12-09',
    done: true,
    analyzedAt: '2026-12-07T09:05:00Z',
  },
];

test('isDueToday matches YYYY-MM-DD accurately', () => {
  assert.equal(isDueToday('2026-12-07', '2026-12-07'), true);
  assert.equal(isDueToday('2026-12-08', '2026-12-07'), false);
  assert.equal(isDueToday(null, '2026-12-07'), false);
});

test('filterAndSortRecords filters by account/priority and sorts by dueDate', () => {
  const sorted = filterAndSortRecords(
    SAMPLE_RECORDS,
    { account: 'all', priority: 'all', category: 'all', search: '', showOnlyActionable: false },
    'dueDate'
  );
  assert.equal(sorted[0].id, 'a@co:1');

  const onlyB = filterAndSortRecords(
    SAMPLE_RECORDS,
    { account: 'b@co', priority: 'all', category: 'all', search: '', showOnlyActionable: false },
    'priority'
  );
  assert.equal(onlyB.length, 1);
  assert.equal(onlyB[0].id, 'b@co:2');
});

test('computeHudMetrics counts active open actions and today emails', () => {
  const accounts: ConnectedAccount[] = [
    { email: 'a@co', displayName: 'A', connectedAt: '2026-12-07T00:00:00Z', hasActiveToken: true },
  ];
  const metrics = computeHudMetrics(accounts, SAMPLE_RECORDS, '2026-12-07');
  assert.equal(metrics.accountsConnected, 1);
  assert.equal(metrics.emailsReadToday, 2);
  assert.equal(metrics.actionsFound, 1); // second record is done=true
});

test('exportToCsv escapes quotes and commas cleanly', () => {
  const csv = exportToCsv(SAMPLE_RECORDS);
  assert.match(csv, /"Meeting, agenda & ""notes"""/);
  assert.match(csv, /^Account,From,Subject,/);
});

test('exportToMarkdown renders Notion-ready checklist and table', () => {
  const md = exportToMarkdown(SAMPLE_RECORDS);
  assert.match(md, /## Action Checklist/);
  assert.match(md, /- \[ \] \*\*\[HIGH\]\*\* Approve and pay invoice #402/);
  assert.match(md, /\| Done \| Priority \| Category \|/);
});
