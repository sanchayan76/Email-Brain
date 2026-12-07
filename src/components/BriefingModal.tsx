import React, { useState } from 'react';
import { X, Copy, Check } from 'lucide-react';
import type { DailyBriefing } from '../types/email';
import { getLocalIsoDate, isDueToday } from '../lib/triageSelectors';

interface BriefingModalProps {
  isOpen: boolean;
  briefing: DailyBriefing | null;
  isLoading: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onRegenerate: () => void;
}

export const BriefingModal: React.FC<BriefingModalProps> = ({
  isOpen,
  briefing,
  isLoading,
  errorMessage,
  onClose,
  onRegenerate,
}) => {
  const [copied, setCopied] = useState(false);
  const today = getLocalIsoDate();

  if (!isOpen) return null;

  const handleCopy = async () => {
    if (!briefing) return;
    const text = [
      `# ${briefing.headline}`,
      '',
      ...briefing.topItems.map(
        (item) =>
          `${item.rank}. [${item.priority.toUpperCase()}] ${item.title}${item.dueDate ? ` (Due: ${item.dueDate})` : ''} — ${item.action} (${item.account})`
      ),
      briefing.notes ? `\nNotes: ${briefing.notes}` : '',
    ].join('\n');

    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked in some headless contexts
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="briefing-dialog-title"
    >
      <div className="relative w-full max-w-2xl border border-[var(--eb-hairline-strong)] bg-[var(--eb-bg)] text-[var(--eb-ink)] my-auto">
        <span className="absolute -top-[3px] -left-[3px] w-1.5 h-1.5 bg-[var(--eb-hairline-strong)]" />
        <span className="absolute -bottom-[3px] -right-[3px] w-1.5 h-1.5 bg-[#E8442A]" />

        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--eb-hairline-strong)]">
          <div>
            <div className="mono-micro text-[var(--eb-muted)]">DAILY EXECUTIVE BRIEFING · {today}</div>
            <h2 id="briefing-dialog-title" className="font-display text-xl font-bold tracking-tight">
              {briefing ? briefing.headline : 'Top 5 Priorities Today'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close briefing dialog"
            className="p-2 border border-[var(--eb-hairline-strong)] hover:bg-[var(--eb-ink)] hover:text-[var(--eb-bg)] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {isLoading ? (
            <div className="py-10 text-center space-y-2">
              <div className="mono-label">SYNTHESIZING TODAY&apos;S SUMMARIES...</div>
              <p className="text-xs text-[var(--eb-muted)]">
                Sending today&apos;s triaged summaries to the model once.
              </p>
            </div>
          ) : errorMessage ? (
            <div className="p-4 border border-[#E8442A] text-[#E8442A] space-y-2">
              <div className="mono-label font-semibold">BRIEFING ERROR</div>
              <p className="text-sm">{errorMessage}</p>
            </div>
          ) : briefing ? (
            <>
              <ol className="divide-y divide-[var(--eb-hairline)] border border-[var(--eb-hairline-strong)]">
                {briefing.topItems.map((item) => {
                  const dueToday = isDueToday(item.dueDate, today);
                  return (
                    <li key={item.rank} className="p-3.5 flex items-start gap-3.5">
                      <span className="mono-label font-semibold text-[var(--eb-muted)] w-6 shrink-0 pt-0.5">
                        0{item.rank}
                      </span>
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`w-2 h-2 inline-block shrink-0 ${
                              item.priority === 'high'
                                ? 'bg-[#E8442A]'
                                : item.priority === 'medium'
                                  ? 'bg-[var(--eb-ink)]'
                                  : 'border border-[var(--eb-ink)]'
                            }`}
                            aria-hidden="true"
                          />
                          <span className="mono-micro font-semibold">
                            {item.priority.toUpperCase()}
                          </span>
                          {item.account && (
                            <span className="mono-micro text-[var(--eb-muted)]">
                              · {item.account}
                            </span>
                          )}
                          {item.dueDate && (
                            <span
                              className={`mono-micro ${
                                dueToday ? 'text-[#E8442A] font-semibold' : 'text-[var(--eb-muted)]'
                              }`}
                            >
                              · DUE {dueToday ? 'TODAY' : item.dueDate}
                            </span>
                          )}
                        </div>
                        <div className="text-sm font-semibold">{item.title}</div>
                        <div className="text-xs text-[var(--eb-muted)]">{item.action}</div>
                      </div>
                    </li>
                  );
                })}
              </ol>

              {briefing.notes && (
                <div className="p-3 border border-[var(--eb-hairline)] bg-[var(--eb-surface)] text-xs text-[var(--eb-muted)]">
                  <span className="mono-micro font-semibold text-[var(--eb-ink)]">NOTE: </span>
                  {briefing.notes}
                </div>
              )}
            </>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={onRegenerate}
              disabled={isLoading}
              className="px-3.5 py-2 border border-[var(--eb-hairline-strong)] hover:bg-[var(--eb-ink)] hover:text-[var(--eb-bg)] mono-label disabled:opacity-50 cursor-pointer"
            >
              REGENERATE BRIEFING
            </button>
            <div className="flex items-center gap-2">
              {briefing && (
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[var(--eb-hairline-strong)] hover:bg-[var(--eb-ink)] hover:text-[var(--eb-bg)] mono-label cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'COPIED' : 'COPY MD'}</span>
                </button>
              )}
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
    </div>
  );
};
