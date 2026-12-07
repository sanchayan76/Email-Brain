import test from 'node:test';
import assert from 'node:assert/strict';
import { chunkArray, runWithConcurrency } from './asyncPool';

test('chunkArray splits 25 items into chunks of 10, 10, 5', () => {
  const items = Array.from({ length: 25 }, (_, i) => i + 1);
  const chunks = chunkArray(items, 10);
  assert.equal(chunks.length, 3);
  assert.equal(chunks[0].length, 10);
  assert.equal(chunks[1].length, 10);
  assert.equal(chunks[2].length, 5);
});

test('runWithConcurrency preserves order and caps active workers', async () => {
  let active = 0;
  let maxActive = 0;
  const items = Array.from({ length: 20 }, (_, i) => i + 1);

  const output = await runWithConcurrency(items, 8, async (item) => {
    active += 1;
    maxActive = Math.max(maxActive, active);
    await new Promise((r) => setTimeout(r, 5));
    active -= 1;
    return item * 2;
  });

  assert.equal(maxActive <= 8, true);
  assert.equal(output.length, 20);
  assert.equal(output[0], 2);
  assert.equal(output[19], 40);
});
