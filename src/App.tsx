import { useCallback, useEffect, useMemo, useState } from 'react';
import { HeroBlueprintHud } from './components/HeroBlueprintHud';
import { DashboardSection } from './components/DashboardSection';
import { AccountsModal } from './components/AccountsModal';
import { SettingsModal } from './components/SettingsModal';
import { BriefingModal } from './components/BriefingModal';
import { EmailDetailModal } from './components/EmailDetailModal';
import {
  clearAllTriagedData,
  getAllEmailRecords,
  getAllProcessedKeys,
  getStoredAccounts,
  makeDedupeKey,
  markMessageProcessed,
  removeStoredAccount,
  saveEmailBatch,
  saveEmailRecord,
  saveStoredAccount,
} from './lib/indexedDb';
import {
  clearInMemoryToken,
  connectGmailAccount,
  fetchRecentGmailMessages,
  getInMemoryToken,
  initGmailAuthListener,
  signOutAllGmailAccounts,
  type RawGmailMessage,
} from './lib/gmailClient';
import { chunkArray, runWithConcurrency } from './lib/asyncPool';
import { cleanEmailBody, shouldSkipEmail } from './lib/emailSanitizer';
import {
  AiConfigurationError,
  analyzeEmailBatchWithAi,
  analyzeEmailWithAi,
  generateDailyBriefingWithAi,
  type BatchEmailInput,
} from './lib/openaiClient';
import {
  computeHudMetrics,
  exportToCsv,
  exportToMarkdown,
  filterAndSortRecords,
  getLocalIsoDate,
} from './lib/triageSelectors';
import type {
  AiSettings,
  ConnectedAccount,
  DailyBriefing,
  DashboardFilters,
  EmailRecord,
  FetchWindowDays,
  SortMode,
  TerminalLogEntry,
} from './types/email';

const SESSION_SETTINGS_KEY = 'email_brain_session_settings_v1';

const DEFAULT_SETTINGS: AiSettings = {
  baseUrl: 'https://openrouter.ai/api/v1',
  apiKey: '',
  model: 'openai/gpt-4o-mini',
  fetchDays: 1,
  includePromotionsAndSocial: false,
  notionToken: '',
  notionDatabaseId: '',
};

function loadSessionSettings(): AiSettings {
  try {
    const raw = window.sessionStorage.getItem(SESSION_SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AiSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      fetchDays: parsed.fetchDays === 3 || parsed.fetchDays === 7 ? parsed.fetchDays : 1,
      includePromotionsAndSocial: Boolean(parsed.includePromotionsAndSocial),
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function downloadTextFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [settings, setSettings] = useState<AiSettings>(() => loadSessionSettings());
  const [accounts, setAccounts] = useState<ConnectedAccount[]>([]);
  const [records, setRecords] = useState<EmailRecord[]>([]);
  const [dedupeKeys, setDedupeKeys] = useState<Set<string>>(new Set());

  const [filters, setFilters] = useState<DashboardFilters>({
    account: 'all',
    priority: 'all',
    category: 'all',
    search: '',
    showOnlyActionable: false,
  });
  const [sortBy, setSortBy] = useState<SortMode>('priority');

  const [isScanning, setIsScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState<{
    current: number;
    total: number;
    label: string;
  } | null>(null);
  const [dashboardError, setDashboardError] = useState<string | null>(null);

  const [isAccountsOpen, setIsAccountsOpen] = useState(false);
  const [isConnectingAccount, setIsConnectingAccount] = useState(false);
  const [accountError, setAccountError] = useState<string | null>(null);

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  const [isBriefingOpen, setIsBriefingOpen] = useState(false);
  const [briefing, setBriefing] = useState<DailyBriefing | null>(null);
  const [isGeneratingBriefing, setIsGeneratingBriefing] = useState(false);
  const [briefingError, setBriefingError] = useState<string | null>(null);

  const [selectedRecord, setSelectedRecord] = useState<EmailRecord | null>(null);
  const [isSendingNotion, setIsSendingNotion] = useState(false);
  const [notionStatus, setNotionStatus] = useState<string | null>(null);

  const [terminalLogs, setTerminalLogs] = useState<TerminalLogEntry[]>([
    {
      id: 'init-1',
      timestamp: '00:00',
      message: '> SYSTEM READY. GMAIL.READONLY ENFORCED.',
      tone: 'normal',
    },
    {
      id: 'init-2',
      timestamp: '00:00',
      message: '> PRIVACY FILTER: BANKS / OTP / HEALTH / LEGAL SKIPPED LOCALLY.',
      tone: 'muted',
    },
  ]);

  const appendLog = useCallback(
    (message: string, tone: TerminalLogEntry['tone'] = 'normal') => {
      const now = new Date();
      const ts = `${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes()
      ).padStart(2, '0')}`;
      setTerminalLogs((prev) => [
        ...prev.slice(-14),
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: ts,
          message,
          tone,
        },
      ]);
    },
    []
  );

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  // Persist settings ONLY in sessionStorage (never localStorage)
  const handleSaveSettings = useCallback(
    (next: AiSettings) => {
      setSettings(next);
      try {
        window.sessionStorage.setItem(SESSION_SETTINGS_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota issues
      }
      appendLog(`> SETTINGS UPDATED (${next.model} · ${next.fetchDays}D WINDOW)`);
    },
    [appendLog]
  );

  // Hydrate accounts, records, and dedupe keys from IndexedDB on mount
  useEffect(() => {
    let active = true;

    const hydrate = async () => {
      try {
        const [storedAccounts, storedRecords, storedKeys] = await Promise.all([
          getStoredAccounts(),
          getAllEmailRecords(),
          getAllProcessedKeys(),
        ]);

        if (!active) return;

        setRecords(storedRecords);
        setDedupeKeys(storedKeys);
        setAccounts(
          storedAccounts.map((a) => ({
            ...a,
            hasActiveToken: Boolean(getInMemoryToken(a.email)),
          }))
        );
      } catch (err) {
        if (active) {
          appendLog(
            `> STORAGE INIT WARNING: ${err instanceof Error ? err.message : 'unavailable'}`,
            'muted'
          );
        }
      }
    };

    hydrate();

    const unsubAuth = initGmailAuthListener(() => {
      setAccounts((prev) => prev.map((a) => ({ ...a, hasActiveToken: false })));
    });

    return () => {
      active = false;
      unsubAuth();
    };
  }, [appendLog]);

  const handleConnectAccount = useCallback(
    async (loginHint?: string) => {
      setIsConnectingAccount(true);
      setAccountError(null);
      try {
        const connected = await connectGmailAccount(loginHint);
        const meta = {
          email: connected.email,
          displayName: connected.displayName,
          connectedAt: new Date().toISOString(),
        };
        await saveStoredAccount(meta);

        setAccounts((prev) => {
          const filtered = prev.filter((a) => a.email !== connected.email);
          return [...filtered, { ...meta, hasActiveToken: true }];
        });

        appendLog(`> CONNECTED GMAIL (READ-ONLY): ${connected.email}`, 'accent');
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Google sign-in failed.';
        setAccountError(msg);
        appendLog(`> AUTH ERROR: ${msg}`, 'accent');
      } finally {
        setIsConnectingAccount(false);
      }
    },
    [appendLog]
  );

  const handleRemoveAccount = useCallback(
    async (email: string) => {
      clearInMemoryToken(email);
      await removeStoredAccount(email);
      setAccounts((prev) => {
        const remaining = prev.filter((a) => a.email !== email);
        if (remaining.length === 0) {
          void signOutAllGmailAccounts();
        }
        return remaining;
      });
      appendLog(`> REMOVED ACCOUNT: ${email}`);
    },
    [appendLog]
  );

  const handleScanInbox = useCallback(async () => {
    setDashboardError(null);

    if (accounts.length === 0) {
      setIsAccountsOpen(true);
      appendLog('> NO GMAIL ACCOUNTS CONNECTED. OPENING ACCOUNT MODAL.', 'accent');
      return;
    }

    const activeAccounts = accounts.filter((a) => Boolean(getInMemoryToken(a.email)));
    if (activeAccounts.length === 0) {
      setAccountError(
        'OAuth session tokens live in memory only and expire on reload. Please reconnect your Gmail account(s).'
      );
      setIsAccountsOpen(true);
      appendLog('> RE-AUTH REQUIRED FOR LINKED ACCOUNTS.', 'accent');
      return;
    }

    if (!settings.apiKey.trim()) {
      setDashboardError(
        'OpenAI-compatible API key is required before scanning. Add your session key in Settings.'
      );
      setIsSettingsOpen(true);
      appendLog('> API KEY MISSING. OPENED SETTINGS.', 'accent');
      return;
    }

    setIsScanning(true);
    setScanProgress({
      current: 0,
      total: activeAccounts.length,
      label: `FETCHING ${activeAccounts.length} ACCOUNT${activeAccounts.length === 1 ? '' : 'S'} IN PARALLEL...`,
    });

    try {
      const knownKeys = await getAllProcessedKeys();
      const fetchedQueue: Array<{
        accountEmail: string;
        msg: RawGmailMessage;
      }> = [];

      let gmailListMs = 0;
      let gmailFetchMs = 0;
      let cleaningMs = 0;
      let aiRequestMs = 0;
      let indexedDbSaveMs = 0;

      // 1. Fetch all connected accounts in parallel (deduped before format=full, concurrency 8 per account)
      appendLog(
        `> FETCHING ${activeAccounts.length} ACCOUNT${activeAccounts.length === 1 ? '' : 'S'} IN PARALLEL...`
      );
      console.time('Gmail list');
      console.time('Gmail message fetch');
      const accountFetchWallStart = performance.now();

      try {
        const accountResults = await Promise.all(
          activeAccounts.map(async (acc) => {
            try {
              const res = await fetchRecentGmailMessages(acc.email, settings.fetchDays, {
                knownKeys,
                includePromotionsAndSocial: settings.includePromotionsAndSocial,
              });
              return { acc, res, error: null as string | null };
            } catch (err) {
              const msg = err instanceof Error ? err.message : 'Fetch failed';
              return { acc, res: null, error: msg };
            }
          })
        );

        for (const item of accountResults) {
          if (item.error || !item.res) {
            setDashboardError(item.error ?? 'Fetch failed');
            appendLog(`> FETCH ERROR (${item.acc.email}): ${item.error}`, 'accent');
            setAccounts((prev) =>
              prev.map((a) =>
                a.email === item.acc.email
                  ? { ...a, hasActiveToken: Boolean(getInMemoryToken(a.email)) }
                  : a
              )
            );
            continue;
          }

          gmailListMs = Math.max(gmailListMs, item.res.listMs);
          gmailFetchMs = Math.max(gmailFetchMs, item.res.fetchMs);

          for (const msg of item.res.messages) {
            fetchedQueue.push({ accountEmail: item.acc.email, msg });
          }

          appendLog(
            `> ${item.acc.email}: ${item.res.totalListed} LISTED, ${item.res.skippedKnownCount} CACHED, ${item.res.messages.length} NEW`
          );
        }

        if (gmailListMs === 0 && gmailFetchMs === 0) {
          gmailFetchMs = Math.round(performance.now() - accountFetchWallStart);
        }
      } finally {
        console.timeEnd('Gmail list');
        console.timeEnd('Gmail message fetch');
      }

      if (fetchedQueue.length === 0) {
        appendLog(
          `> TIMINGS — GMAIL LIST: ${gmailListMs}MS | GMAIL FETCH: ${gmailFetchMs}MS | 0 NEW EMAILS`,
          'muted'
        );
        return;
      }

      let analyzedCount = 0;
      let skippedCount = 0;

      interface PendingBatchEntry {
        ref: string;
        recordId: string;
        accountEmail: string;
        msg: RawGmailMessage;
        cleanedBody: string;
      }

      const pendingBatch: PendingBatchEntry[] = [];
      const skippedRecords: EmailRecord[] = [];
      const skippedProcessed: Array<{ accountEmail: string; messageId: string }> = [];

      // 2. Clean HTML/quotes/signatures, cap body at 1200 chars for triage, and skip sensitive mail
      console.time('Cleaning');
      const cleanStart = performance.now();
      try {
        for (const { accountEmail, msg } of fetchedQueue) {
          const cleanedBody = cleanEmailBody(msg.textBody, msg.htmlBody, 1200);
          const safetyCheck = shouldSkipEmail(msg.from, msg.subject, cleanedBody);
          const recordId = makeDedupeKey(accountEmail, msg.messageId);

          if (safetyCheck.skip) {
            const skippedRecord: EmailRecord = {
              id: recordId,
              messageId: msg.messageId,
              threadId: msg.threadId,
              accountEmail,
              from: msg.from,
              subject: msg.subject,
              receivedAt: msg.receivedAt,
              snippet: msg.snippet,
              cleanedBody: '',
              status: 'skipped',
              skipReason: safetyCheck.reason,
              important: false,
              category: 'other',
              priority: 'low',
              summary: `Skipped locally by privacy filter (${safetyCheck.reason}).`,
              action: '',
              dueDate: null,
              done: true,
              analyzedAt: new Date().toISOString(),
            };
            skippedRecords.push(skippedRecord);
            skippedProcessed.push({ accountEmail, messageId: msg.messageId });
            knownKeys.add(recordId);
            skippedCount += 1;
            continue;
          }

          const ref = `e${pendingBatch.length + 1}`;
          pendingBatch.push({
            ref,
            recordId,
            accountEmail,
            msg,
            cleanedBody,
          });
        }
      } finally {
        cleaningMs = Math.round(performance.now() - cleanStart);
        console.timeEnd('Cleaning');
      }

      if (skippedRecords.length > 0) {
        const skippedIdbLabel = 'IndexedDB saving (skipped)';
        console.time(skippedIdbLabel);
        const idbStart = performance.now();
        try {
          await saveEmailBatch(skippedRecords, skippedProcessed);
        } finally {
          indexedDbSaveMs += Math.round(performance.now() - idbStart);
          console.timeEnd(skippedIdbLabel);
        }
        setRecords((prev) => {
          const updatedIds = new Set(skippedRecords.map((r) => r.id));
          return [...skippedRecords, ...prev.filter((r) => !updatedIds.has(r.id))];
        });
      }

      // 3. Split AI work into chunks of 10, run up to 3 chunks in parallel, stream results per chunk
      if (pendingBatch.length > 0) {
        const chunks = chunkArray(pendingBatch, 10);
        const totalToAnalyze = pendingBatch.length;
        let completedCount = 0;

        setScanProgress({
          current: 0,
          total: totalToAnalyze,
          label: `0 / ${totalToAnalyze} ANALYZED (${chunks.length} CHUNK${chunks.length === 1 ? '' : 'S'})`,
        });
        appendLog(
          `> ANALYZING ${totalToAnalyze} EMAIL${totalToAnalyze === 1 ? '' : 'S'} IN ${chunks.length} CHUNK${chunks.length === 1 ? '' : 'S'} (MAX 3 PARALLEL)...`
        );

        console.time('AI request');
        const aiStart = performance.now();

        try {
          await runWithConcurrency(chunks, 3, async (chunk, chunkIdx) => {
            const batchInputs: BatchEmailInput[] = chunk.map((entry) => ({
              ref: entry.ref,
              accountEmail: entry.accountEmail,
              from: entry.msg.from,
              subject: entry.msg.subject,
              receivedAt: entry.msg.receivedAt,
              cleanedBody: entry.cleanedBody || entry.msg.snippet.slice(0, 1200),
            }));

            const chunkRecords: EmailRecord[] = [];
            const chunkProcessed: Array<{ accountEmail: string; messageId: string }> = [];
            const nowIso = new Date().toISOString();

            try {
              const resultsByRef = await analyzeEmailBatchWithAi(
                batchInputs,
                settings,
                (statusMsg) => appendLog(statusMsg, 'muted')
              );

              for (const entry of chunk) {
                const aiResult = resultsByRef.get(entry.ref);
                if (!aiResult) {
                  chunkRecords.push({
                    id: entry.recordId,
                    messageId: entry.msg.messageId,
                    threadId: entry.msg.threadId,
                    accountEmail: entry.accountEmail,
                    from: entry.msg.from,
                    subject: entry.msg.subject,
                    receivedAt: entry.msg.receivedAt,
                    snippet: entry.msg.snippet,
                    cleanedBody: entry.cleanedBody,
                    status: 'error',
                    errorMessage: `Model omitted triage entry for ref ${entry.ref}. Click Retry.`,
                    important: false,
                    category: 'other',
                    priority: 'low',
                    summary: `Model omitted triage entry for ref ${entry.ref}. Click Retry.`,
                    action: '',
                    dueDate: null,
                    done: false,
                    analyzedAt: nowIso,
                  });
                  continue;
                }

                chunkRecords.push({
                  id: entry.recordId,
                  messageId: entry.msg.messageId,
                  threadId: entry.msg.threadId,
                  accountEmail: entry.accountEmail,
                  from: entry.msg.from,
                  subject: entry.msg.subject,
                  receivedAt: entry.msg.receivedAt,
                  snippet: entry.msg.snippet,
                  cleanedBody: entry.cleanedBody,
                  status: 'analyzed',
                  important: aiResult.important,
                  category: aiResult.category,
                  priority: aiResult.priority,
                  summary: aiResult.summary,
                  action: aiResult.action,
                  dueDate: aiResult.dueDate,
                  done: false,
                  analyzedAt: nowIso,
                });
                chunkProcessed.push({
                  accountEmail: entry.accountEmail,
                  messageId: entry.msg.messageId,
                });
                knownKeys.add(entry.recordId);
                analyzedCount += 1;
              }
            } catch (err) {
              const errMsg = err instanceof Error ? err.message : 'Batch AI analysis failed';
              for (const entry of chunk) {
                chunkRecords.push({
                  id: entry.recordId,
                  messageId: entry.msg.messageId,
                  threadId: entry.msg.threadId,
                  accountEmail: entry.accountEmail,
                  from: entry.msg.from,
                  subject: entry.msg.subject,
                  receivedAt: entry.msg.receivedAt,
                  snippet: entry.msg.snippet,
                  cleanedBody: entry.cleanedBody,
                  status: 'error',
                  errorMessage: errMsg,
                  important: false,
                  category: 'other',
                  priority: 'low',
                  summary: errMsg,
                  action: '',
                  dueDate: null,
                  done: false,
                  analyzedAt: nowIso,
                });
              }

              setDashboardError(errMsg);
              appendLog(`> CHUNK AI ERROR: ${errMsg}`, 'accent');

              if (err instanceof AiConfigurationError) {
                appendLog('> FIX MODEL OR API KEY IN SETTINGS.', 'accent');
                setIsSettingsOpen(true);
              }
            }

            // Persist chunk in a single IndexedDB transaction & stream into Dashboard immediately
            const idbLabel = `IndexedDB saving #${chunkIdx + 1}`;
            console.time(idbLabel);
            const idbStart = performance.now();
            try {
              await saveEmailBatch(chunkRecords, chunkProcessed);
            } finally {
              indexedDbSaveMs += Math.round(performance.now() - idbStart);
              console.timeEnd(idbLabel);
            }

            setRecords((prev) => {
              const updatedIds = new Set(chunkRecords.map((r) => r.id));
              return [...chunkRecords, ...prev.filter((r) => !updatedIds.has(r.id))];
            });

            completedCount += chunk.length;
            setScanProgress({
              current: completedCount,
              total: totalToAnalyze,
              label: `${completedCount} / ${totalToAnalyze} ANALYZED`,
            });
          });
        } finally {
          aiRequestMs = Math.round(performance.now() - aiStart);
          console.timeEnd('AI request');
        }
      }

      setDedupeKeys(new Set(knownKeys));
      appendLog(
        `> ${analyzedCount} EMAILS ANALYZED · ${skippedCount} SENSITIVE SKIPPED`,
        'accent'
      );
      appendLog(
        `> TIMINGS — LIST: ${gmailListMs}MS | FETCH: ${gmailFetchMs}MS | CLEAN: ${cleaningMs}MS | AI: ${aiRequestMs}MS | IDB: ${indexedDbSaveMs}MS`,
        'muted'
      );
    } finally {
      setIsScanning(false);
      setScanProgress(null);
    }
  }, [accounts, settings, appendLog]);

  const handleRetryRow = useCallback(
    async (record: EmailRecord) => {
      if (!settings.apiKey.trim()) {
        setDashboardError('Enter your AI API key in Settings before retrying.');
        setIsSettingsOpen(true);
        return;
      }

      appendLog(`> RETRYING: ${record.subject.slice(0, 32)}...`);
      try {
        const aiResult = await analyzeEmailWithAi(
          {
            accountEmail: record.accountEmail,
            from: record.from,
            subject: record.subject,
            receivedAt: record.receivedAt,
            cleanedBody: record.cleanedBody || record.snippet,
          },
          settings
        );

        const updated: EmailRecord = {
          ...record,
          status: 'analyzed',
          errorMessage: undefined,
          important: aiResult.important,
          category: aiResult.category,
          priority: aiResult.priority,
          summary: aiResult.summary,
          action: aiResult.action,
          dueDate: aiResult.dueDate,
          analyzedAt: new Date().toISOString(),
        };

        await saveEmailRecord(updated);
        await markMessageProcessed(record.accountEmail, record.messageId);
        setDedupeKeys((prev) => new Set([...prev, record.id]));
        setRecords((prev) => prev.map((r) => (r.id === record.id ? updated : r)));
        setDashboardError(null);
        appendLog(`> RETRY SUCCEEDED: ${record.subject.slice(0, 30)}`);
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : 'Retry failed';
        setDashboardError(errMsg);
      }
    },
    [settings, appendLog]
  );

  const handleToggleDone = useCallback(async (id: string) => {
    let updatedItem: EmailRecord | null = null;
    setRecords((prev) =>
      prev.map((rec) => {
        if (rec.id === id) {
          updatedItem = { ...rec, done: !rec.done };
          return updatedItem;
        }
        return rec;
      })
    );
    if (updatedItem) {
      await saveEmailRecord(updatedItem);
      setSelectedRecord((curr) => (curr && curr.id === id ? updatedItem : curr));
    }
  }, []);

  const handleGenerateBriefing = useCallback(async () => {
    setIsBriefingOpen(true);
    setBriefingError(null);

    if (!settings.apiKey.trim()) {
      setBriefingError('Add your OpenAI-compatible API key in Settings to generate a live daily briefing.');
      return;
    }

    setIsGeneratingBriefing(true);
    try {
      const result = await generateDailyBriefingWithAi(
        records,
        settings,
        getLocalIsoDate()
      );
      setBriefing(result);
      appendLog('> GENERATED TODAY\'S TOP-5 BRIEFING', 'accent');
    } catch (err) {
      setBriefingError(err instanceof Error ? err.message : 'Failed to generate briefing.');
    } finally {
      setIsGeneratingBriefing(false);
    }
  }, [records, settings, appendLog]);

  const filteredRecords = useMemo(
    () => filterAndSortRecords(records, filters, sortBy),
    [records, filters, sortBy]
  );

  const hudMetrics = useMemo(
    () => computeHudMetrics(accounts, records, getLocalIsoDate()),
    [accounts, records]
  );

  const handleExportCsv = useCallback(() => {
    const csv = exportToCsv(filteredRecords);
    downloadTextFile(`email-brain-${getLocalIsoDate()}.csv`, csv, 'text/csv;charset=utf-8;');
    appendLog(`> EXPORTED ${filteredRecords.length} ROWS TO CSV`);
  }, [filteredRecords, appendLog]);

  const handleExportMarkdown = useCallback(() => {
    const md = exportToMarkdown(filteredRecords, briefing);
    downloadTextFile(
      `email-brain-${getLocalIsoDate()}.md`,
      md,
      'text/markdown;charset=utf-8;'
    );
    appendLog(`> EXPORTED ${filteredRecords.length} ROWS TO MARKDOWN`);
  }, [filteredRecords, briefing, appendLog]);

  const handleSendToNotion = useCallback(async () => {
    setNotionStatus(null);
    if (!settings.notionToken.trim() || !settings.notionDatabaseId.trim()) {
      setNotionStatus('Configure your Notion Integration Token and Database ID in Settings first.');
      setIsSettingsOpen(true);
      return;
    }

    const toSend = filteredRecords.filter((r) => r.status === 'analyzed');
    if (toSend.length === 0) {
      setNotionStatus('No analyzed email items in the current view to send to Notion.');
      return;
    }

    setIsSendingNotion(true);
    try {
      const res = await fetch('/api/notion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          notionToken: settings.notionToken.trim(),
          databaseId: settings.notionDatabaseId.trim(),
          records: toSend.map((r) => ({
            accountEmail: r.accountEmail,
            from: r.from,
            subject: r.subject,
            category: r.category,
            priority: r.priority,
            summary: r.summary,
            action: r.action,
            dueDate: r.dueDate,
            done: r.done,
          })),
        }),
      });

      const payload = (await res.json()) as {
        createdCount?: number;
        totalRequested?: number;
        error?: string;
      };

      if (!res.ok) {
        throw new Error(payload.error || `Notion export failed (HTTP ${res.status})`);
      }

      const msg = `SENT ${payload.createdCount ?? 0} OF ${payload.totalRequested ?? toSend.length} ITEMS TO NOTION.`;
      setNotionStatus(msg);
      appendLog(`> ${msg}`, 'accent');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Notion proxy request failed.';
      setNotionStatus(`NOTION ERROR: ${msg}`);
    } finally {
      setIsSendingNotion(false);
    }
  }, [filteredRecords, settings.notionToken, settings.notionDatabaseId, appendLog]);

  const handleClearDedupeCache = useCallback(async () => {
    await clearAllTriagedData();
    setRecords([]);
    setDedupeKeys(new Set());
    setBriefing(null);
    setSelectedRecord(null);
    setDashboardError(null);
    setNotionStatus(null);
    appendLog('> CLEARED INDEXEDDB CACHE & TRIAGE HISTORY');
  }, [appendLog]);

  const handleClearDashboard = useCallback(async () => {
    await clearAllTriagedData();
    setRecords([]);
    setDedupeKeys(new Set());
    setBriefing(null);
    setSelectedRecord(null);
    setDashboardError(null);
    setNotionStatus(null);
    appendLog('> CLEARED ALL DASHBOARD SUMMARIES & TRIAGE CACHE', 'accent');
  }, [appendLog]);

  const handleChangeFetchDays = useCallback(
    (days: FetchWindowDays) => {
      handleSaveSettings({ ...settings, fetchDays: days });
    },
    [settings, handleSaveSettings]
  );

  const scrollToDashboard = useCallback(() => {
    document.getElementById('dashboard')?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  return (
    <div id="top" className="min-h-screen bg-[var(--eb-bg)] text-[var(--eb-ink)]">
      <main>
        <HeroBlueprintHud
          accountsConnected={hudMetrics.accountsConnected}
          emailsReadToday={hudMetrics.emailsReadToday}
          actionsFound={hudMetrics.actionsFound}
          isScanning={isScanning}
          theme={theme}
          terminalLogs={terminalLogs}
          onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
          onScanInbox={handleScanInbox}
          onConnectAccount={() => setIsAccountsOpen(true)}
          onOpenDashboard={scrollToDashboard}
          onOpenSettings={() => setIsSettingsOpen(true)}
        />

        <DashboardSection
          records={records}
          filteredRecords={filteredRecords}
          accounts={accounts}
          filters={filters}
          sortBy={sortBy}
          fetchDays={settings.fetchDays}
          isScanning={isScanning}
          scanProgress={scanProgress}
          errorMessage={dashboardError}
          notionStatusMessage={notionStatus}
          isSendingNotion={isSendingNotion}
          onChangeFilters={setFilters}
          onChangeSort={setSortBy}
          onChangeFetchDays={handleChangeFetchDays}
          onToggleDone={handleToggleDone}
          onRetryRow={handleRetryRow}
          onSelectRecord={setSelectedRecord}
          onScanInbox={handleScanInbox}
          onGenerateBriefing={handleGenerateBriefing}
          onExportCsv={handleExportCsv}
          onExportMarkdown={handleExportMarkdown}
          onSendToNotion={handleSendToNotion}
          onOpenAccounts={() => setIsAccountsOpen(true)}
          onOpenSettings={() => setIsSettingsOpen(true)}
          onClearDashboard={handleClearDashboard}
        />
      </main>

      <AccountsModal
        isOpen={isAccountsOpen}
        accounts={accounts}
        isConnecting={isConnectingAccount}
        errorMessage={accountError}
        onClose={() => setIsAccountsOpen(false)}
        onConnectNew={handleConnectAccount}
        onRemoveAccount={handleRemoveAccount}
      />

      <SettingsModal
        isOpen={isSettingsOpen}
        settings={settings}
        dedupeCount={dedupeKeys.size}
        onClose={() => setIsSettingsOpen(false)}
        onSave={handleSaveSettings}
        onClearDedupeCache={handleClearDedupeCache}
      />

      <BriefingModal
        isOpen={isBriefingOpen}
        briefing={briefing}
        isLoading={isGeneratingBriefing}
        errorMessage={briefingError}
        onClose={() => setIsBriefingOpen(false)}
        onRegenerate={handleGenerateBriefing}
      />

      <EmailDetailModal
        record={selectedRecord}
        onClose={() => setSelectedRecord(null)}
        onToggleDone={handleToggleDone}
      />
    </div>
  );
}
