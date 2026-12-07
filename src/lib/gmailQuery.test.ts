import test from 'node:test';
import assert from 'node:assert/strict';
import { buildGmailQuery } from './gmailQuery';

test('buildGmailQuery excludes promotions and social by default', () => {
  assert.equal(
    buildGmailQuery(1700000000, false),
    'in:inbox -category:promotions -category:social after:1700000000'
  );
});

test('buildGmailQuery includes promotions and social when enabled', () => {
  assert.equal(
    buildGmailQuery(1700000000, true),
    'in:inbox after:1700000000'
  );
});
