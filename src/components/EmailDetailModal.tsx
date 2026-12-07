import React from 'react';
import { X } from 'lucide-react';
import type { EmailRecord } from '../types/email';
import { getLocalIsoDate, isDueToday } from '../lib/triageSelectors';

interface EmailDetailModalProps {
  record: EmailRecord | null;
  onClose: () => void;
  onToggleDone: (id: string) => void;
}

export const EmailDetailModal: React.FC<EmailDetailModalProps> = ({
  record,
  onClose,
  onToggleDone,
}) => {
  if (!record) return null;

  const today = getLocalIsoDate();
  const dueToday = isDueToday(record.dueDate, today);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="email-detail-title"
    >
      <div className="relative w-full max-w-2xl border border-[var(--eb-hairline-strong)] bg-[var(--eb-bg)] text-[var(--eb-ink)] my-auto">
        <span className="absolute -top-[3px] -left-[3px] w-1.5 h-1.5 bg-[var(--eb-hairline-strong)]" />
        <span className="absolute -bottom-[3px] -right-[3px] w-1.5 h-1.5 bg-[#E8442A]" />

        <div className="flex items-start justify-between gap-4 px-5 py-3.5 border-b border-[var(--eb-hairline-strong)]">
          <div className="min-w-0">
            <div className="mono-micro text-[var(--eb-muted)]">
              {record.accountEmail} · {record.category.toUpperCase()} · {record.status.toUpperCase()}
            </div>
            <h2 id="email-detail-title" className="font-display text-xl font-bold tracking-tight mt-0.5">
              {record.subject}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close email details"
            className="p-2 border border-[var(--eb-hairline-strong)] hover:bg-[var(--eb-ink)] hover:text-[var(--eb-bg)] transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 border border-[var(--eb-hairline)] p-3 bg-[var(--eb-surface)]">
            <div>
              <div className="mono-micro text-[var(--eb-muted)]">FROM</div>
              <div className="text-xs font-medium mt-0.5 break-all">{record.from}</div>
            </div>
            <div>
              <div className="mono-micro text-[var(--eb-muted)]">PRIORITY</div>
              <div className="mono-label font-semibold mt-0.5 flex items-center gap-1.5">
                <span
                  className={`w-2 h-2 inline-block ${
                    record.priority === 'high'
                      ? 'bg-[#E8442A]'
                      : record.priority === 'medium'
                        ? 'bg-[var(--eb-ink)]'
                        : 'border border-[var(--eb-ink)]'
                  }`}
                />
                <span className={record.priority === 'high' ? 'text-[#E8442A]' : ''}>
                  {record.priority.toUpperCase()}
                </span>
              </div>
            </div>
            <div>
              <div className="mono-micro text-[var(--eb-muted)]">DUE DATE</div>
              <div
                className={`mono-label font-semibold mt-0.5 ${
                  dueToday ? 'text-[#E8442A]' : ''
                }`}
              >
                {record.dueDate ? (dueToday ? `${record.dueDate} (TODAY)` : record.dueDate) : 'NONE'}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="mono-micro text-[var(--eb-muted)]">AI TRIAGE SUMMARY</div>
            <p className="text-sm leading-relaxed">{record.summary}</p>
            {record.action && (
              <div className="p-3 border border-[var(--eb-hairline-strong)]">
                <div className="mono-micro text-[var(--eb-muted)] mb-1">REQUIRED ACTION</div>
                <div className="text-sm font-medium">{record.action}</div>
              </div>
            )}
          </div>

          <div>
            <div className="mono-micro text-[var(--eb-muted)] mb-1.5">
              SANITIZED BODY PREVIEW ({record.cleanedBody.length} / 3000 CHARS)
            </div>
            <pre className="p-3 border border-[var(--eb-hairline)] bg-[var(--eb-surface)] text-xs font-mono-hud whitespace-pre-wrap max-h-56 overflow-y-auto leading-relaxed">
              {record.cleanedBody || record.snippet || '(No body text available)'}
            </pre>
          </div>

          <div className="flex items-center justify-between pt-1">
            <label className="inline-flex items-center gap-2 cursor-pointer mono-label">
              <input
                type="checkbox"
                checked={record.done}
                onChange={() => onToggleDone(record.id)}
                className="w-4 h-4 accent-[#E8442A] cursor-pointer"
              />
              <span>{record.done ? 'MARKED DONE' : 'MARK AS DONE'}</span>
            </label>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-[var(--eb-hairline-strong)] bg-[var(--eb-ink)] text-[var(--eb-bg)] mono-label cursor-pointer"
            >
              CLOSE
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
