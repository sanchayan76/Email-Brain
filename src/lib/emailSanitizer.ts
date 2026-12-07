const HTML_ENTITY_MAP: Record<string, string> = {
  '&nbsp;': ' ',
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&apos;': "'",
  '&mdash;': '—',
  '&ndash;': '–',
  '&hellip;': '...',
};

export function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&(nbsp|amp|lt|gt|quot|apos|mdash|ndash|hellip|#39);/gi, (match) => {
      return HTML_ENTITY_MAP[match.toLowerCase()] ?? match;
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = Number(dec);
      return Number.isFinite(code) ? String.fromCharCode(code) : '';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCharCode(code) : '';
    });
}

export function stripHtml(html: string): string {
  if (!html) return '';

  let cleaned = html
    // Remove invisible blocks
    .replace(/<head[\s\S]*?<\/head>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    // Preserve block and line breaks
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|tr|h[1-6]|blockquote|section|article)>/gi, '\n')
    .replace(/<li[^>]*>/gi, '\n- ')
    // Remove remaining tags
    .replace(/<[^>]+>/g, ' ');

  cleaned = decodeHtmlEntities(cleaned);

  return cleaned
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function stripQuotesAndSignatures(text: string): string {
  if (!text) return '';

  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const kept: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    // Standard RFC 3676 signature delimiter "-- " or "--"
    if (line === '-- ' || trimmed === '--') {
      break;
    }

    // Common reply chain delimiters
    if (
      /^On .+wrote:\s*$/i.test(trimmed) ||
      /^On .+(AM|PM|UTC|GMT|[+-]\d{4}).*$/i.test(trimmed) &&
        i + 1 < lines.length &&
        /wrote:\s*$/i.test(lines[i + 1].trim())
    ) {
      break;
    }

    if (
      /^-{3,}\s*Original Message\s*-{3,}$/i.test(trimmed) ||
      /^_{10,}$/.test(trimmed) ||
      /^-{10,}$/.test(trimmed) ||
      /^Begin forwarded message:\s*$/i.test(trimmed)
    ) {
      break;
    }

    // Outlook header block inside thread ("From: ... \n Sent: ... \n To: ...")
    if (
      /^From:\s.+$/i.test(trimmed) &&
      i + 1 < lines.length &&
      /^(Sent|Date|To):\s.+$/i.test(lines[i + 1].trim())
    ) {
      break;
    }

    // Mobile & corporate signature footers
    if (
      /^Sent from my (iPhone|iPad|Android|Pixel|Galaxy|BlackBerry)/i.test(trimmed) ||
      /^Get Outlook for (iOS|Android|Mac|Windows)/i.test(trimmed) ||
      /^CONFIDENTIALITY NOTICE:/i.test(trimmed) ||
      /^This email and any attachments are confidential/i.test(trimmed)
    ) {
      break;
    }

    // Quoted line starting with '>'
    if (/^>+\s?/.test(trimmed)) {
      continue;
    }

    kept.push(line);
  }

  return kept
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function cleanEmailBody(
  rawText: string,
  rawHtml?: string,
  maxLength = 3000
): string {
  const source =
    rawText && rawText.trim().length > 0
      ? rawText
      : rawHtml
        ? stripHtml(rawHtml)
        : '';

  const withoutHtml = /<[a-z][\s\S]*>/i.test(source) ? stripHtml(source) : source;
  const cleaned = stripQuotesAndSignatures(withoutHtml)
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  if (cleaned.length <= maxLength) {
    return cleaned;
  }

  return cleaned.slice(0, maxLength).trimEnd();
}

interface SkipRule {
  reason: string;
  patterns: RegExp[];
}

const SENSITIVE_SKIP_RULES: SkipRule[] = [
  {
    reason: 'one-time-code',
    patterns: [
      /\b(one[- ]time\s*(code|passcode|password|pin)|otp)\b/i,
      /\b(verification|security|login|sign[- ]in|authentication|2fa|mfa)\s+(code|pin|token)\b/i,
      /\byour\s+(code|pin)\s+is\s+\d{4,8}\b/i,
    ],
  },
  {
    reason: 'password-reset',
    patterns: [
      /\b(reset\s+your\s+password|password\s+reset|forgot\s+(your\s+)?password|change\s+your\s+password)\b/i,
      /\brecovery\s+(link|code|email)\b/i,
    ],
  },
  {
    reason: 'banking-financial',
    patterns: [
      /\b(chase|bankofamerica|wellsfargo|citibank|capitalone|amex|americanexpress|schwab|fidelity|vanguard|discover)\b/i,
      /\b(bank\s+statement|wire\s+transfer|routing\s+number|account\s+balance|credit\s+card\s+statement|direct\s+deposit|fraud\s+alert)\b/i,
      /@.*?(bank|banking|creditunion)\./i,
    ],
  },
  {
    reason: 'health-medical',
    patterns: [
      /\b(patient\s+portal|mychart|lab\s+results|test\s+results|prescription|diagnosis|medical\s+record|hipaa|health\s+insurance|eob|explanation\s+of\s+benefits|pharmacy|telehealth)\b/i,
    ],
  },
  {
    reason: 'legal-privileged',
    patterns: [
      /\b(attorney[- ]client|legally\s+privileged|subpoena|court\s+summons|legal\s+notice|law\s+firm|non[- ]disclosure|nda\s+agreement|settlement\s+offer)\b/i,
    ],
  },
];

export function shouldSkipEmail(
  from: string,
  subject: string,
  bodySnippet = ''
): { skip: boolean; reason?: string } {
  const combinedHeader = `${from}\n${subject}`;
  const combinedAll = `${from}\n${subject}\n${bodySnippet.slice(0, 600)}`;

  for (const rule of SENSITIVE_SKIP_RULES) {
    for (const pattern of rule.patterns) {
      if (pattern.test(combinedHeader) || pattern.test(combinedAll)) {
        return { skip: true, reason: rule.reason };
      }
    }
  }

  return { skip: false };
}
