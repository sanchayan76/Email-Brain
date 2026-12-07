import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanEmailBody,
  shouldSkipEmail,
  stripHtml,
  stripQuotesAndSignatures,
} from './emailSanitizer';

test('stripHtml removes style/script blocks and preserves line structure', () => {
  const html = `
    <html><head><style>body { color: red; }</style></head>
    <body>
      <p>Hello Team,</p>
      <div>Please review Q4 numbers.<br/>Thanks &amp; regards!</div>
      <script>alert("xss")</script>
    </body></html>
  `;
  const text = stripHtml(html);
  assert.match(text, /Hello Team,/);
  assert.match(text, /Please review Q4 numbers\./);
  assert.match(text, /Thanks & regards!/);
  assert.doesNotMatch(text, /color: red/);
  assert.doesNotMatch(text, /alert\(/);
});

test('stripQuotesAndSignatures removes reply chains and signatures', () => {
  const raw = `Yes, I can submit the revised brief by Friday 4pm.

-- 
Alex Rivera
Senior Architect

On Mon, Dec 7, 2026 at 9:14 AM Jordan Lee <jordan@example.com> wrote:
> Can you send the brief before the board meeting?
> Thanks!`;

  const cleaned = stripQuotesAndSignatures(raw);
  assert.equal(cleaned, 'Yes, I can submit the revised brief by Friday 4pm.');
});

test('cleanEmailBody truncates cleanly to 3000 characters', () => {
  const longText = 'A'.repeat(4500);
  const result = cleanEmailBody(longText, undefined, 3000);
  assert.equal(result.length, 3000);
});

test('shouldSkipEmail flags banks, OTPs, password resets, health, and legal emails', () => {
  assert.equal(
    shouldSkipEmail('alerts@chase.com', 'Your Chase statement is ready').skip,
    true
  );
  assert.equal(
    shouldSkipEmail('no-reply@github.com', 'Your verification code is 492011').skip,
    true
  );
  assert.equal(
    shouldSkipEmail('security@acme.com', 'Reset your password now').skip,
    true
  );
  assert.equal(
    shouldSkipEmail('portal@clinic.org', 'New lab results in MyChart').skip,
    true
  );
  assert.equal(
    shouldSkipEmail('counsel@firm.com', 'Attorney-Client Privileged: NDA draft').skip,
    true
  );
  assert.equal(
    shouldSkipEmail('maya@studio.co', 'Design review moved to 3pm Thursday').skip,
    false
  );
});
