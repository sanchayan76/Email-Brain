import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

interface NotionExportRecordInput {
  accountEmail: string;
  from: string;
  subject: string;
  category: string;
  priority: string;
  summary: string;
  action: string;
  dueDate: string | null;
  done: boolean;
}

function sanitizeText(value: unknown, maxLen = 400): string {
  return String(value ?? '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .trim()
    .slice(0, maxLen);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/notion', async (req, res) => {
    try {
      const body = req.body as {
        notionToken?: unknown;
        databaseId?: unknown;
        records?: unknown;
      };

      const notionToken = sanitizeText(body?.notionToken, 200);
      const rawDatabaseId = sanitizeText(body?.databaseId, 100).replace(/-/g, '');
      const records = Array.isArray(body?.records) ? body.records : [];

      if (!notionToken || !/^(secret_|ntn_)[A-Za-z0-9_-]{10,}$/.test(notionToken)) {
        res.status(400).json({
          error: 'Valid Notion integration token is required (starts with secret_ or ntn_).',
        });
        return;
      }

      if (!rawDatabaseId || !/^[0-9a-fA-F]{32}$/.test(rawDatabaseId)) {
        res.status(400).json({
          error: 'Valid 32-character Notion Database ID is required.',
        });
        return;
      }

      if (records.length === 0) {
        res.status(400).json({ error: 'No email records selected to send to Notion.' });
        return;
      }

      const cappedRecords = records.slice(0, 25) as NotionExportRecordInput[];
      let createdCount = 0;
      const errors: string[] = [];

      for (const rec of cappedRecords) {
        const subject = sanitizeText(rec.subject, 200) || '(No subject)';
        const summary = sanitizeText(rec.summary, 400);
        const action = sanitizeText(rec.action, 300);
        const account = sanitizeText(rec.accountEmail, 120);
        const from = sanitizeText(rec.from, 120);
        const priority = sanitizeText(rec.priority, 20).toUpperCase();
        const category = sanitizeText(rec.category, 30);
        const dueDate =
          rec.dueDate && /^\d{4}-\d{2}-\d{2}$/.test(String(rec.dueDate))
            ? String(rec.dueDate)
            : null;

        const properties: Record<string, unknown> = {
          Name: {
            title: [{ text: { content: `[${priority}] ${subject}`.slice(0, 180) } }],
          },
        };

        const children = [
          {
            object: 'block',
            type: 'paragraph',
            paragraph: {
              rich_text: [
                {
                  type: 'text',
                  text: {
                    content: `Account: ${account} | From: ${from} | Category: ${category} | Priority: ${priority}${dueDate ? ` | Due: ${dueDate}` : ''}`,
                  },
                },
              ],
            },
          },
          {
            object: 'block',
            type: 'callout',
            callout: {
              rich_text: [
                {
                  type: 'text',
                  text: {
                    content: action
                      ? `Action: ${action}\nSummary: ${summary}`
                      : `Summary: ${summary}`,
                  },
                },
              ],
            },
          },
        ];

        const notionRes = await fetch('https://api.notion.com/v1/pages', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${notionToken}`,
            'Content-Type': 'application/json',
            'Notion-Version': '2022-06-28',
          },
          body: JSON.stringify({
            parent: { database_id: rawDatabaseId },
            properties,
            children,
          }),
        });

        if (!notionRes.ok) {
          const errPayload = await notionRes.text().catch(() => '');
          errors.push(`"${subject.slice(0, 32)}": HTTP ${notionRes.status} ${errPayload.slice(0, 100)}`);
          // Stop early on auth/schema error
          if (notionRes.status === 401 || notionRes.status === 404) {
            break;
          }
        } else {
          createdCount += 1;
        }
      }

      if (createdCount === 0 && errors.length > 0) {
        res.status(502).json({
          error: `Notion API rejected request: ${errors[0]}`,
        });
        return;
      }

      res.json({
        createdCount,
        totalRequested: cappedRecords.length,
        warnings: errors,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Unexpected server error',
      });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Email Brain server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
