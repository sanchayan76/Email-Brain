import React from 'react';
import { EnvelopeSpecimen } from './EnvelopeSpecimen';
import type { TerminalLogEntry } from '../types/email';

interface HeroBlueprintHudProps {
  accountsConnected: number;
  emailsReadToday: number;
  actionsFound: number;
  isScanning: boolean;
  theme: 'light' | 'dark';
  terminalLogs: TerminalLogEntry[];
  onToggleTheme: () => void;
  onScanInbox: () => void;
  onConnectAccount: () => void;
  onOpenDashboard: () => void;
  onOpenSettings: () => void;
}

function padCount(value: number): string {
  return String(value).padStart(2, '0');
}

export const HeroBlueprintHud: React.FC<HeroBlueprintHudProps> = ({
  accountsConnected,
  emailsReadToday,
  actionsFound,
  isScanning,
  theme,
  terminalLogs,
  onToggleTheme,
  onScanInbox,
  onConnectAccount,
  onOpenDashboard,
  onOpenSettings,
}) => {
  const todayLabel = new Date().toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  });

  return (
    <section
      className="relative min-h-screen w-full flex flex-col justify-between px-4 sm:px-8 lg:px-12 pt-5 pb-7 border-b border-[var(--eb-hairline-strong)] bg-[var(--eb-bg)] text-[var(--eb-ink)] transition-colors duration-200"
      aria-label="Email Brain Hero HUD"
    >
      {/* Subtle architectural background grid */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.045]"
        style={{
          backgroundImage:
            'linear-gradient(to right, var(--eb-ink) 1px, transparent 1px), linear-gradient(to bottom, var(--eb-ink) 1px, transparent 1px)',
          backgroundSize: '96px 96px',
        }}
        aria-hidden="true"
      />

      {/* TOP BAR */}
      <header className="relative z-10 flex items-center justify-between gap-2 sm:gap-4">
        <a
          href="#top"
          className="mono-micro sm:mono-label font-semibold tracking-[0.1em] sm:tracking-[0.12em] whitespace-nowrap shrink-0 hover:opacity-75 transition-opacity"
        >
          EMAIL BRAIN
        </a>

        <button
          type="button"
          onClick={onScanInbox}
          disabled={isScanning}
          className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-5 py-1.5 sm:py-2 rounded-full border border-[var(--eb-hairline-strong)] bg-[var(--eb-bg)] text-[var(--eb-ink)] hover:bg-[var(--eb-ink)] hover:text-[var(--eb-bg)] disabled:opacity-60 transition-colors duration-150 mono-micro sm:mono-label whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span
            className={`w-1.5 h-1.5 sm:w-2 sm:h-2 bg-[#E8442A] inline-block shrink-0 ${isScanning ? 'animate-ping' : ''}`}
            aria-hidden="true"
          />
          <span>{isScanning ? 'SCANNING...' : 'SCAN INBOX'}</span>
        </button>

        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          <span className="hidden md:inline mono-micro text-[var(--eb-muted)] whitespace-nowrap">
            {todayLabel} · V1.0
          </span>
          <button
            type="button"
            onClick={onOpenSettings}
            className="px-2 sm:px-2.5 py-1.5 border border-[var(--eb-hairline-strong)] hover:bg-[var(--eb-ink)] hover:text-[var(--eb-bg)] transition-colors duration-150 mono-micro whitespace-nowrap cursor-pointer"
          >
            SETTINGS
          </button>
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
            className="px-2 sm:px-2.5 py-1.5 border border-[var(--eb-hairline-strong)] hover:bg-[var(--eb-ink)] hover:text-[var(--eb-bg)] transition-colors duration-150 mono-micro whitespace-nowrap cursor-pointer"
          >
            {theme === 'light' ? 'DARK' : 'LIGHT'}
          </button>
        </div>
      </header>

      {/* HEADLINE + CENTRAL SPECIMEN & 3 CALLOUTS */}
      <div className="relative z-10 flex-1 flex flex-col justify-center py-6 lg:py-4">
        {/* Giant Top-Left Headline */}
        <div className="mb-4 lg:mb-0 lg:max-w-[54%]">
          <div className="flex items-start gap-3">
            <h1 className="headline-hud text-[15vw] sm:text-[10vw] lg:text-[5.5rem] xl:text-[6.4rem] uppercase text-[var(--eb-ink)]">
              INBOX
              <br />
              BY DESIGN.
            </h1>
            <span className="hidden sm:inline-block mt-2 px-2 py-0.5 border border-[var(--eb-hairline-strong)] mono-micro whitespace-nowrap">
              READ-ONLY HUD
            </span>
          </div>
        </div>

        {/* Center 3D Object + Desktop Hairline Callouts */}
        <div className="relative flex flex-col items-center justify-center my-2 lg:my-0 lg:min-h-[370px]">
          <div className="relative flex items-center justify-center w-full max-w-[920px]">
            {/* Desktop Callout 1: Left-Top (Accounts Connected) */}
            <div className="hidden lg:flex items-center absolute left-2 top-10 z-20">
              <div className="relative border border-[var(--eb-hairline-strong)] bg-[var(--eb-bg)] px-3.5 py-2.5 min-w-[218px]">
                <span className="absolute -top-[3px] -left-[3px] w-1.5 h-1.5 bg-[var(--eb-hairline-strong)]" />
                <span className="absolute -bottom-[3px] -right-[3px] w-1.5 h-1.5 bg-[var(--eb-hairline-strong)]" />
                <div className="mono-micro text-[var(--eb-muted)]">01 · GMAIL OAUTH</div>
                <div className="mono-label font-semibold mt-0.5">
                  ACCOUNTS CONNECTED / {padCount(accountsConnected)}
                </div>
              </div>
              <svg
                width="148"
                height="62"
                viewBox="0 0 148 62"
                className="overflow-visible -ml-[1px]"
                aria-hidden="true"
              >
                <polyline
                  points="0,18 96,18 136,56"
                  fill="none"
                  stroke="var(--eb-hairline-strong)"
                  strokeWidth="1"
                />
                <rect x="132" y="52" width="7" height="7" fill="var(--eb-bg)" stroke="var(--eb-hairline-strong)" strokeWidth="1" />
                <circle cx="135.5" cy="55.5" r="2" fill="var(--eb-hairline-strong)" />
              </svg>
            </div>

            {/* Desktop Callout 2: Right-Top (Emails Read Today) */}
            <div className="hidden lg:flex items-center absolute right-2 top-6 z-20">
              <svg
                width="148"
                height="68"
                viewBox="0 0 148 68"
                className="overflow-visible -mr-[1px]"
                aria-hidden="true"
              >
                <polyline
                  points="148,18 52,18 12,58"
                  fill="none"
                  stroke="var(--eb-hairline-strong)"
                  strokeWidth="1"
                />
                <rect x="8" y="54" width="7" height="7" fill="var(--eb-bg)" stroke="var(--eb-hairline-strong)" strokeWidth="1" />
                <circle cx="11.5" cy="57.5" r="2" fill="var(--eb-hairline-strong)" />
              </svg>
              <div className="relative border border-[var(--eb-hairline-strong)] bg-[var(--eb-bg)] px-3.5 py-2.5 min-w-[228px]">
                <span className="absolute -top-[3px] -right-[3px] w-1.5 h-1.5 bg-[var(--eb-hairline-strong)]" />
                <span className="absolute -bottom-[3px] -left-[3px] w-1.5 h-1.5 bg-[var(--eb-hairline-strong)]" />
                <div className="mono-micro text-[var(--eb-muted)]">02 · INDEXED DIGEST</div>
                <div className="mono-label font-semibold mt-0.5">
                  EMAILS READ TODAY / {padCount(emailsReadToday)}
                </div>
              </div>
            </div>

            {/* Centerpiece Specimen */}
            <EnvelopeSpecimen />

            {/* Desktop Callout 3: Right-Bottom (Actions Found) */}
            <div className="hidden lg:flex items-center absolute right-6 bottom-6 z-20">
              <svg
                width="136"
                height="52"
                viewBox="0 0 136 52"
                className="overflow-visible -mr-[1px]"
                aria-hidden="true"
              >
                <polyline
                  points="136,34 44,34 10,8"
                  fill="none"
                  stroke="var(--eb-hairline-strong)"
                  strokeWidth="1"
                />
                <rect x="6" y="4" width="7" height="7" fill="var(--eb-bg)" stroke="var(--eb-hairline-strong)" strokeWidth="1" />
                <circle cx="9.5" cy="7.5" r="2" fill="#E8442A" />
              </svg>
              <div className="relative border border-[var(--eb-hairline-strong)] bg-[var(--eb-bg)] px-3.5 py-2.5 min-w-[218px]">
                <span className="absolute -top-2 -left-2 mono-micro text-[var(--eb-ink)]">+</span>
                <span className="absolute -bottom-[3px] -right-[3px] w-1.5 h-1.5 bg-[#E8442A]" />
                <div className="mono-micro text-[var(--eb-muted)] flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 bg-[#E8442A] inline-block" aria-hidden="true" />
                  <span>03 · TRIAGE OUTPUT</span>
                </div>
                <div className="mono-label font-semibold mt-0.5">
                  ACTIONS FOUND / {padCount(actionsFound)}
                </div>
              </div>
            </div>
          </div>

          {/* Mobile / Tablet Stacked Callouts */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 w-full mt-5 lg:hidden">
            <div className="relative border border-[var(--eb-hairline-strong)] bg-[var(--eb-bg)] px-3 py-2.5">
              <span className="absolute -top-[3px] -left-[3px] w-1.5 h-1.5 bg-[var(--eb-hairline-strong)]" />
              <div className="mono-micro text-[var(--eb-muted)]">01 · GMAIL OAUTH</div>
              <div className="mono-label font-semibold mt-0.5">
                ACCOUNTS CONNECTED / {padCount(accountsConnected)}
              </div>
            </div>
            <div className="relative border border-[var(--eb-hairline-strong)] bg-[var(--eb-bg)] px-3 py-2.5">
              <span className="absolute -top-[3px] -left-[3px] w-1.5 h-1.5 bg-[var(--eb-hairline-strong)]" />
              <div className="mono-micro text-[var(--eb-muted)]">02 · INDEXED DIGEST</div>
              <div className="mono-label font-semibold mt-0.5">
                EMAILS READ TODAY / {padCount(emailsReadToday)}
              </div>
            </div>
            <div className="relative border border-[var(--eb-hairline-strong)] bg-[var(--eb-bg)] px-3 py-2.5">
              <span className="absolute -top-[3px] -left-[3px] w-1.5 h-1.5 bg-[#E8442A]" />
              <div className="mono-micro text-[var(--eb-muted)]">03 · TRIAGE OUTPUT</div>
              <div className="mono-label font-semibold mt-0.5">
                ACTIONS FOUND / {padCount(actionsFound)}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* BOTTOM ROW: Terminal Log (left) + Description & Actions Box (right) */}
      <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
        {/* Bottom-Left: Terminal-style log box */}
        <div className="lg:col-span-5 border border-[var(--eb-hairline-strong)] bg-[var(--eb-bg)]">
          <div className="flex items-center justify-between px-3 py-1.5 bg-[var(--eb-ink)] text-[var(--eb-bg)] mono-micro">
            <span>PIPELINE TERMINAL</span>
            <span>{isScanning ? 'RUNNING' : 'IDLE'}</span>
          </div>
          <div
            className="px-3 py-2.5 space-y-1 max-h-[104px] overflow-y-auto mono-micro"
            data-testid="terminal-log-box"
          >
            {terminalLogs.slice(-4).map((entry) => (
              <div
                key={entry.id}
                className={
                  entry.tone === 'accent'
                    ? 'text-[#E8442A]'
                    : entry.tone === 'muted'
                      ? 'text-[var(--eb-muted)]'
                      : 'text-[var(--eb-ink)]'
                }
              >
                {entry.message}
              </div>
            ))}
          </div>
        </div>

        {/* Bottom-Right: Description + 2 primary/secondary buttons */}
        <div className="lg:col-span-5 lg:col-start-8 relative border border-[var(--eb-hairline-strong)] bg-[var(--eb-bg)] p-4">
          <span
            className="absolute -top-2.5 -left-2 mono-label text-[var(--eb-ink)] select-none"
            aria-hidden="true"
          >
            +
          </span>
          <span
            className="absolute -bottom-[3px] -right-[3px] w-1.5 h-1.5 bg-[var(--eb-hairline-strong)]"
            aria-hidden="true"
          />
          <p className="text-sm leading-snug text-[var(--eb-ink)] mb-3.5">
            Read-only multi-account Gmail triage turning raw threads into crisp JSON summaries and daily action items.
          </p>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onConnectAccount}
              className="px-4 py-2.5 border border-[var(--eb-hairline-strong)] bg-[var(--eb-bg)] text-[var(--eb-ink)] hover:bg-[var(--eb-ink)] hover:text-[var(--eb-bg)] transition-colors duration-150 mono-label whitespace-nowrap cursor-pointer"
            >
              CONNECT ACCOUNT
            </button>
            <button
              type="button"
              onClick={onOpenDashboard}
              className="inline-flex items-center gap-2 px-4 py-2.5 border border-[var(--eb-hairline-strong)] bg-[var(--eb-ink)] text-[var(--eb-bg)] hover:bg-[var(--eb-bg)] hover:text-[var(--eb-ink)] transition-colors duration-150 mono-label whitespace-nowrap cursor-pointer"
            >
              <span className="w-1.5 h-1.5 bg-[#E8442A] inline-block" aria-hidden="true" />
              <span>OPEN DASHBOARD</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
