import React from 'react';
import {
  Download,
  FileText,
  Sparkles,
  Send,
  RefreshCw,
  SlidersHorizontal,
  Users,
  AlertTriangle,
  Trash2,
} from 'lucide-react';
import type {
  ConnectedAccount,
  DashboardFilters,
  EmailCategory,
  EmailPriority,
  EmailRecord,
  FetchWindowDays,
  SortMode,
} from '../types/email';
import { getLocalIsoDate, isDueToday } from '../lib/triageSelectors';

interface DashboardSectionProps {
  records: EmailRecord[];
  filteredRecords: EmailRecord[];
  accounts: ConnectedAccount[];
  filters: DashboardFilters;
  sortBy: SortMode;
  fetchDays: FetchWindowDays;
  isScanning: boolean;
  scanProgress: { current: number; total: number; label: string } | null;
  errorMessage: string | null;
  notionStatusMessage: string | null;
  isSendingNotion: boolean;
  onChangeFilters: (next: DashboardFilters) => void;
  onChangeSort: (next: SortMode) => void;
  onChangeFetchDays: (days: FetchWindowDays) => void;
  onToggleDone: (id: string) => void;
  onRetryRow: (record: EmailRecord) => void;
  onSelectRecord: (record: EmailRecord) => void;
  onScanInbox: () => void;
  onGenerateBriefing: () => void;
  onExportCsv: () => void;
  onExportMarkdown: () => void;
  onSendToNotion: () => void;
  onOpenAccounts: () => void;
  onOpenSettings: () => void;
  onClearDashboard: () => void;
}

const CATEGORIES: Array<'all' | EmailCategory> = [
  'all',
  'bill',
  'deadline',
  'meeting',
  'work',
  'personal',
  'promo',
  'other',
];

export const DashboardSection: React.FC<DashboardSectionProps> = ({
  records,
  filteredRecords,
  accounts,
  filters,
  sortBy,
  fetchDays,
  isScanning,
  scanProgress,
  errorMessage,
  notionStatusMessage,
  isSendingNotion,
  onChangeFilters,
  onChangeSort,
  onChangeFetchDays,
  onToggleDone,
  onRetryRow,
  onSelectRecord,
  onScanInbox,
  onGenerateBriefing,
  onExportCsv,
  onExportMarkdown,
  onSendToNotion,
  onOpenAccounts,
  onOpenSettings,
  onClearDashboard,
}) => {
  const today = getLocalIsoDate();

  const availableAccountEmails = Array.from(
    new Set([
      ...accounts.map((a) => a.email),
      ...records.map((r) => r.accountEmail),
    ])
  ).sort();

  const renderPriorityCell = (priority: EmailPriority, status: EmailRecord['status']) => {
    if (status === 'skipped') {
      return (
        <span className="inline-flex items-center gap-1.5 mono-micro text-[var(--eb-muted)]">
          <span className="w-2 h-2 border border-[var(--eb-muted)] inline-block" />
          <span>SKIPPED</span>
        </span>
      );
    }
    if (status === 'error') {
      return (
        <span className="inline-flex items-center gap-1.5 mono-micro text-[#E8442A]">
          <span className="w-2 h-2 bg-[#E8442A] inline-block" />
          <span>ERROR</span>
        </span>
      );
    }

    return (
      <span className="inline-flex items-center gap-1.5 mono-micro font-semibold">
        <span
          className={`w-2 h-2 inline-block shrink-0 ${
            priority === 'high'
              ? 'bg-[#E8442A]'
              : priority === 'medium'
                ? 'bg-[var(--eb-ink)]'
                : 'border border-[var(--eb-ink)]'
          }`}
          aria-hidden="true"
        />
        <span className={priority === 'high' ? 'text-[#E8442A]' : ''}>
          {priority.toUpperCase()}
        </span>
      </span>
    );
  };

  return (
    <section
      id="dashboard"
      className="w-full px-4 sm:px-8 lg:px-12 py-10 bg-[var(--eb-bg)] text-[var(--eb-ink)] min-h-screen"
      aria-label="Triage Dashboard"
    >
      {/* Top Toolbar */}
      <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-5 pb-6 border-b border-[var(--eb-hairline-strong)]">
        <div className="shrink-0">
          <div className="mono-micro text-[var(--eb-muted)]">
            TRIAGE LEDGER · {filteredRecords.length} OF {records.length} ITEMS
          </div>
          <h2 className="headline-hud text-3xl sm:text-4xl lg:text-[2.6rem] mt-1 whitespace-nowrap">
            ACTION DASHBOARD
          </h2>
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap xl:justify-end items-start sm:items-center gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {/* Fetch Window Selector */}
            <div
              className="inline-flex border border-[var(--eb-hairline-strong)]"
              role="group"
              aria-label="Fetch time window"
            >
              {([1, 3, 7] as FetchWindowDays[]).map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => onChangeFetchDays(days)}
                  className={`px-2.5 py-2 mono-micro cursor-pointer transition-colors ${
                    fetchDays === days
                      ? 'bg-[var(--eb-ink)] text-[var(--eb-bg)]'
                      : 'bg-[var(--eb-bg)] text-[var(--eb-ink)] hover:bg-[var(--eb-surface)]'
                  }`}
                >
                  {days === 1 ? '24H' : `${days}D`}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onScanInbox}
              disabled={isScanning}
              className="inline-flex items-center gap-2 px-3.5 py-2 border border-[var(--eb-hairline-strong)] bg-[var(--eb-ink)] text-[var(--eb-bg)] hover:bg-[var(--eb-bg)] hover:text-[var(--eb-ink)] disabled:opacity-60 transition-colors mono-label whitespace-nowrap cursor-pointer"
            >
              <span className="w-1.5 h-1.5 bg-[#E8442A] inline-block" aria-hidden="true" />
              <span>{isScanning ? 'SCANNING...' : 'SCAN INBOX'}</span>
            </button>

            <button
              type="button"
              onClick={onGenerateBriefing}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[var(--eb-hairline-strong)] hover:bg-[var(--eb-ink)] hover:text-[var(--eb-bg)] transition-colors mono-label whitespace-nowrap cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>GENERATE TODAY&apos;S BRIEFING</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onExportCsv}
              disabled={filteredRecords.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 border border-[var(--eb-hairline-strong)] hover:bg-[var(--eb-ink)] hover:text-[var(--eb-bg)] disabled:opacity-40 transition-colors mono-label whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV</span>
            </button>

            <button
              type="button"
              onClick={onExportMarkdown}
              disabled={filteredRecords.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 border border-[var(--eb-hairline-strong)] hover:bg-[var(--eb-ink)] hover:text-[var(--eb-bg)] disabled:opacity-40 transition-colors mono-label whitespace-nowrap cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>MARKDOWN</span>
            </button>

            <button
              type="button"
              onClick={onSendToNotion}
              disabled={filteredRecords.length === 0 || isSendingNotion}
              className="inline-flex items-center gap-1.5 px-3 py-2 border border-[var(--eb-hairline-strong)] hover:bg-[var(--eb-ink)] hover:text-[var(--eb-bg)] disabled:opacity-40 transition-colors mono-label whitespace-nowrap cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{isSendingNotion ? 'SENDING...' : 'SEND TO NOTION'}</span>
            </button>

            <button
              type="button"
              onClick={onOpenAccounts}
              className="inline-flex items-center gap-1.5 px-3 py-2 border border-[var(--eb-hairline-strong)] hover:bg-[var(--eb-ink)] hover:text-[var(--eb-bg)] transition-colors mono-label whitespace-nowrap cursor-pointer"
            >
              <Users className="w-3.5 h-3.5" />
              <span>ACCOUNTS ({accounts.length})</span>
            </button>

            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex items-center gap-1.5 px-3 py-2 border border-[var(--eb-hairline-strong)] hover:bg-[var(--eb-ink)] hover:text-[var(--eb-bg)] transition-colors mono-label whitespace-nowrap cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>SETTINGS</span>
            </button>

            <button
              type="button"
              onClick={onClearDashboard}
              disabled={records.length === 0 || isScanning}
              className="inline-flex items-center gap-1.5 px-3 py-2 border border-[var(--eb-hairline-strong)] enabled:hover:bg-[#E8442A] enabled:hover:text-white enabled:hover:border-[#E8442A] disabled:opacity-40 transition-colors mono-label whitespace-nowrap cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>CLEAR DASHBOARD</span>
            </button>
          </div>
        </div>
      </div>

      {/* Privacy & Data Disclosure Strip */}
      <div className="mt-4 px-3.5 py-2.5 border border-[var(--eb-hairline)] bg-[var(--eb-surface)] flex flex-wrap items-center justify-between gap-2 text-xs">
        <p className="text-[var(--eb-muted)]">
          <span className="mono-micro font-semibold text-[var(--eb-ink)] mr-1.5">PRIVACY NOTE:</span>
          Email text (HTML/signatures stripped, max 3000 chars) is sent to your configured OpenAI-compatible provider. Bank, OTP, password reset, health, and legal messages are skipped locally.
        </p>
      </div>

      {/* Progress / Error / Notion Status Banners */}
      {scanProgress && (
        <div
          className="mt-4 p-3.5 border border-[var(--eb-hairline-strong)] bg-[var(--eb-bg)]"
          role="status"
          aria-live="polite"
        >
          <div className="flex items-center justify-between mono-micro mb-2">
            <span>{scanProgress.label}</span>
            <span>
              {scanProgress.current} / {scanProgress.total}
            </span>
          </div>
          <div className="w-full h-1.5 bg-[var(--eb-surface)] border border-[var(--eb-hairline)]">
            <div
              className="h-full bg-[#E8442A] transition-all duration-200"
              style={{
                width:
                  scanProgress.total > 0
                    ? `${Math.min(100, Math.round((scanProgress.current / scanProgress.total) * 100))}%`
                    : '15%',
              }}
            />
          </div>
        </div>
      )}

      {errorMessage && (
        <div
          className="mt-4 p-3.5 border border-[#E8442A] text-[#E8442A] flex items-start gap-2.5 text-xs"
          role="alert"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <div className="mono-micro font-semibold">PIPELINE NOTICE</div>
            <p className="mt-0.5">{errorMessage}</p>
          </div>
        </div>
      )}

      {notionStatusMessage && (
        <div className="mt-4 p-3 border border-[var(--eb-hairline-strong)] bg-[var(--eb-surface)] mono-micro">
          {notionStatusMessage}
        </div>
      )}

      {/* Filter & Sort Controls */}
      <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 pb-5 border-b border-[var(--eb-hairline-strong)]">
        <div>
          <label htmlFor="filter-account" className="block mono-micro text-[var(--eb-muted)] mb-1">
            ACCOUNT
          </label>
          <select
            id="filter-account"
            value={filters.account}
            onChange={(e) => onChangeFilters({ ...filters, account: e.target.value })}
            className="w-full px-2.5 py-2 border border-[var(--eb-hairline-strong)] bg-[var(--eb-bg)] text-[var(--eb-ink)] mono-micro"
          >
            <option value="all">ALL ACCOUNTS</option>
            {availableAccountEmails.map((email) => (
              <option key={email} value={email}>
                {email}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="filter-priority" className="block mono-micro text-[var(--eb-muted)] mb-1">
            PRIORITY
          </label>
          <select
            id="filter-priority"
            value={filters.priority}
            onChange={(e) =>
              onChangeFilters({
                ...filters,
                priority: e.target.value as DashboardFilters['priority'],
              })
            }
            className="w-full px-2.5 py-2 border border-[var(--eb-hairline-strong)] bg-[var(--eb-bg)] text-[var(--eb-ink)] mono-micro"
          >
            <option value="all">ALL PRIORITIES</option>
            <option value="high">HIGH</option>
            <option value="medium">MEDIUM</option>
            <option value="low">LOW</option>
          </select>
        </div>

        <div>
          <label htmlFor="filter-category" className="block mono-micro text-[var(--eb-muted)] mb-1">
            CATEGORY
          </label>
          <select
            id="filter-category"
            value={filters.category}
            onChange={(e) =>
              onChangeFilters({
                ...filters,
                category: e.target.value as DashboardFilters['category'],
              })
            }
            className="w-full px-2.5 py-2 border border-[var(--eb-hairline-strong)] bg-[var(--eb-bg)] text-[var(--eb-ink)] mono-micro"
          >
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat === 'all' ? 'ALL CATEGORIES' : cat.toUpperCase()}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="sort-by" className="block mono-micro text-[var(--eb-muted)] mb-1">
            SORT BY
          </label>
          <select
            id="sort-by"
            value={sortBy}
            onChange={(e) => onChangeSort(e.target.value as SortMode)}
            className="w-full px-2.5 py-2 border border-[var(--eb-hairline-strong)] bg-[var(--eb-bg)] text-[var(--eb-ink)] mono-micro"
          >
            <option value="priority">PRIORITY (HIGH FIRST)</option>
            <option value="dueDate">DUE DATE (SOONEST)</option>
            <option value="newest">NEWEST RECEIVED</option>
          </select>
        </div>

        <div>
          <label htmlFor="search-inbox" className="block mono-micro text-[var(--eb-muted)] mb-1">
            SEARCH
          </label>
          <input
            id="search-inbox"
            type="search"
            value={filters.search}
            onChange={(e) => onChangeFilters({ ...filters, search: e.target.value })}
            placeholder="SENDER, SUBJECT, ACTION..."
            className="w-full px-2.5 py-1.5 border border-[var(--eb-hairline-strong)] bg-[var(--eb-bg)] text-[var(--eb-ink)] mono-micro placeholder:text-[var(--eb-muted)]"
          />
        </div>
      </div>

      {/* Empty State vs Data Table */}
      {records.length === 0 ? (
        <div className="my-10 p-8 sm:p-12 border border-[var(--eb-hairline-strong)] text-center space-y-4">
          <div className="mono-micro text-[var(--eb-muted)]">NO TRIAGED MESSAGES YET</div>
          <h3 className="font-display text-2xl font-bold tracking-tight">
            Connect a Gmail account to begin triage
          </h3>
          <p className="text-sm text-[var(--eb-muted)] max-w-lg mx-auto">
            Connect one or more Gmail accounts with read-only access, configure your OpenAI-compatible API key and model in Settings, and click Scan Inbox.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={onOpenAccounts}
              className="inline-flex items-center gap-2 px-4 py-2.5 border border-[var(--eb-hairline-strong)] bg-[var(--eb-ink)] text-[var(--eb-bg)] hover:bg-[var(--eb-bg)] hover:text-[var(--eb-ink)] mono-label cursor-pointer"
            >
              <span className="w-1.5 h-1.5 bg-[#E8442A] inline-block" />
              <span>CONNECT GMAIL ACCOUNT</span>
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              className="px-4 py-2.5 border border-[var(--eb-hairline-strong)] hover:bg-[var(--eb-ink)] hover:text-[var(--eb-bg)] mono-label cursor-pointer"
            >
              CONFIGURE AI SETTINGS
            </button>
          </div>
        </div>
      ) : filteredRecords.length === 0 ? (
        <div className="my-10 p-10 border border-[var(--eb-hairline-strong)] text-center space-y-3">
          <div className="mono-label">NO ITEMS MATCH CURRENT FILTERS</div>
          <button
            type="button"
            onClick={() =>
              onChangeFilters({
                account: 'all',
                priority: 'all',
                category: 'all',
                search: '',
                showOnlyActionable: false,
              })
            }
            className="px-3.5 py-2 border border-[var(--eb-hairline-strong)] hover:bg-[var(--eb-ink)] hover:text-[var(--eb-bg)] mono-micro cursor-pointer"
          >
            RESET FILTERS
          </button>
        </div>
      ) : (
        <>
          {/* Desktop 1px-Ruled Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-[var(--eb-hairline-strong)] mono-micro text-[var(--eb-muted)]">
                  <th className="py-3 pr-3 font-medium w-10">DONE</th>
                  <th className="py-3 px-3 font-medium">ACCOUNT</th>
                  <th className="py-3 px-3 font-medium">FROM</th>
                  <th className="py-3 px-3 font-medium">SUBJECT</th>
                  <th className="py-3 px-3 font-medium">CATEGORY</th>
                  <th className="py-3 px-3 font-medium">PRIORITY</th>
                  <th className="py-3 px-3 font-medium">SUMMARY</th>
                  <th className="py-3 px-3 font-medium">ACTION</th>
                  <th className="py-3 pl-3 font-medium text-right whitespace-nowrap">DUE DATE</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--eb-hairline)]">
                {filteredRecords.map((rec) => {
                  const dueToday = isDueToday(rec.dueDate, today);
                  return (
                    <tr
                      key={rec.id}
                      className={`transition-colors hover:bg-[var(--eb-surface)] ${
                        rec.done ? 'opacity-55' : ''
                      }`}
                    >
                      <td className="py-3.5 pr-3 align-top">
                        <input
                          type="checkbox"
                          checked={rec.done}
                          onChange={() => onToggleDone(rec.id)}
                          aria-label={`Mark "${rec.subject}" as done`}
                          className="w-4 h-4 accent-[#E8442A] cursor-pointer mt-0.5"
                        />
                      </td>
                      <td className="py-3.5 px-3 align-top mono-micro whitespace-nowrap max-w-[160px] truncate">
                        {rec.accountEmail}
                      </td>
                      <td className="py-3.5 px-3 align-top text-xs max-w-[160px] truncate">
                        {rec.from}
                      </td>
                      <td className="py-3.5 px-3 align-top text-xs font-semibold max-w-[220px]">
                        <button
                          type="button"
                          onClick={() => onSelectRecord(rec)}
                          className="text-left hover:underline cursor-pointer"
                        >
                          {rec.subject}
                        </button>
                      </td>
                      <td className="py-3.5 px-3 align-top mono-micro whitespace-nowrap">
                        {rec.category}
                      </td>
                      <td className="py-3.5 px-3 align-top whitespace-nowrap">
                        {renderPriorityCell(rec.priority, rec.status)}
                      </td>
                      <td className="py-3.5 px-3 align-top text-xs leading-snug max-w-[260px]">
                        {rec.status === 'error' ? (
                          <div className="space-y-1.5">
                            <span className="text-[#E8442A]">{rec.errorMessage || rec.summary}</span>
                            <div>
                              <button
                                type="button"
                                onClick={() => onRetryRow(rec)}
                                className="inline-flex items-center gap-1 px-2 py-0.5 border border-[#E8442A] text-[#E8442A] hover:bg-[#E8442A] hover:text-white mono-micro cursor-pointer"
                              >
                                <RefreshCw className="w-2.5 h-2.5" />
                                <span>RETRY</span>
                              </button>
                            </div>
                          </div>
                        ) : (
                          rec.summary
                        )}
                      </td>
                      <td className="py-3.5 px-3 align-top text-xs font-medium leading-snug max-w-[220px]">
                        {rec.action || '—'}
                      </td>
                      <td
                        className={`py-3.5 pl-3 align-top mono-micro text-right whitespace-nowrap ${
                          dueToday && !rec.done ? 'text-[#E8442A] font-semibold' : ''
                        }`}
                      >
                        {rec.dueDate ? (dueToday ? `${rec.dueDate} · TODAY` : rec.dueDate) : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile 1px-Ruled Stacked Rows */}
          <div className="md:hidden divide-y divide-[var(--eb-hairline-strong)] border-b border-[var(--eb-hairline-strong)]">
            {filteredRecords.map((rec) => {
              const dueToday = isDueToday(rec.dueDate, today);
              return (
                <article
                  key={rec.id}
                  className={`py-4 space-y-2 ${rec.done ? 'opacity-60' : ''}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={rec.done}
                        onChange={() => onToggleDone(rec.id)}
                        aria-label={`Mark "${rec.subject}" as done`}
                        className="w-4 h-4 accent-[#E8442A] cursor-pointer"
                      />
                      {renderPriorityCell(rec.priority, rec.status)}
                      <span className="mono-micro text-[var(--eb-muted)]">· {rec.category}</span>
                    </div>
                    <span
                      className={`mono-micro ${
                        dueToday && !rec.done ? 'text-[#E8442A] font-semibold' : 'text-[var(--eb-muted)]'
                      }`}
                    >
                      {rec.dueDate ? (dueToday ? 'DUE TODAY' : rec.dueDate) : 'NO DUE DATE'}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectRecord(rec)}
                    className="block text-left text-sm font-semibold hover:underline cursor-pointer"
                  >
                    {rec.subject}
                  </button>

                  <div className="mono-micro text-[var(--eb-muted)]">
                    {rec.accountEmail} · {rec.from}
                  </div>

                  <p className="text-xs leading-relaxed">{rec.summary}</p>

                  {rec.action && (
                    <div className="text-xs font-medium border-t border-[var(--eb-hairline)] pt-2">
                      <span className="mono-micro text-[var(--eb-muted)] mr-1.5">ACTION:</span>
                      {rec.action}
                    </div>
                  )}

                  {rec.status === 'error' && (
                    <button
                      type="button"
                      onClick={() => onRetryRow(rec)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 border border-[#E8442A] text-[#E8442A] mono-micro cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>RETRY ANALYSIS</span>
                    </button>
                  )}
                </article>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
};
