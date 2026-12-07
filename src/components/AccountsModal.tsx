import React from 'react';
import { X, RefreshCw, Trash2, ShieldCheck } from 'lucide-react';
import type { ConnectedAccount } from '../types/email';

interface AccountsModalProps {
  isOpen: boolean;
  accounts: ConnectedAccount[];
  isConnecting: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onConnectNew: (loginHint?: string) => void;
  onRemoveAccount: (email: string) => void;
}

export const AccountsModal: React.FC<AccountsModalProps> = ({
  isOpen,
  accounts,
  isConnecting,
  errorMessage,
  onClose,
  onConnectNew,
  onRemoveAccount,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="accounts-dialog-title"
    >
      <div className="relative w-full max-w-xl border border-[var(--eb-hairline-strong)] bg-[var(--eb-bg)] text-[var(--eb-ink)]">
        <span className="absolute -top-[3px] -left-[3px] w-1.5 h-1.5 bg-[var(--eb-hairline-strong)]" />
        <span className="absolute -bottom-[3px] -right-[3px] w-1.5 h-1.5 bg-[#E8442A]" />

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--eb-hairline-strong)]">
          <div>
            <div className="mono-micro text-[var(--eb-muted)]">MULTI-ACCOUNT GMAIL</div>
            <h2 id="accounts-dialog-title" className="font-display text-xl font-bold tracking-tight">
              Connected Accounts
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close accounts dialog"
            className="p-2 border border-[var(--eb-hairline-strong)] hover:bg-[var(--eb-ink)] hover:text-[var(--eb-bg)] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Read-Only Scope Guarantee */}
          <div className="flex items-start gap-3 p-3.5 border border-[var(--eb-hairline)] bg-[var(--eb-surface)]">
            <ShieldCheck className="w-4 h-4 text-[#E8442A] shrink-0 mt-0.5" />
            <div className="text-xs leading-relaxed">
              <div className="mono-micro font-semibold mb-0.5">
                STRICT READ-ONLY ACCESS (GMAIL.READONLY)
              </div>
              <p className="text-[var(--eb-muted)]">
                Email Brain requests read-only access only. It can never send, delete, archive, or modify your mail. OAuth access tokens stay strictly in memory for this session.
              </p>
            </div>
          </div>

          {errorMessage && (
            <div className="p-3 border border-[#E8442A] text-[#E8442A] mono-micro">
              {errorMessage}
            </div>
          )}

          {/* Account List */}
          <div className="border border-[var(--eb-hairline-strong)]">
            <div className="px-3.5 py-2 border-b border-[var(--eb-hairline-strong)] bg-[var(--eb-surface)] mono-micro flex justify-between">
              <span>LINKED INBOXES ({accounts.length})</span>
              <span>STATUS</span>
            </div>
            {accounts.length === 0 ? (
              <div className="p-6 text-center text-sm text-[var(--eb-muted)]">
                No Gmail accounts connected yet. Add one or more accounts below.
              </div>
            ) : (
              <ul className="divide-y divide-[var(--eb-hairline)]">
                {accounts.map((acc) => (
                  <li
                    key={acc.email}
                    className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">{acc.email}</div>
                      <div className="mono-micro text-[var(--eb-muted)]">{acc.displayName}</div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`mono-micro px-2 py-0.5 border ${
                          acc.hasActiveToken
                            ? 'border-[var(--eb-hairline-strong)]'
                            : 'border-[#E8442A] text-[#E8442A]'
                        }`}
                      >
                        {acc.hasActiveToken ? 'ACTIVE' : 'RE-AUTH NEEDED'}
                      </span>
                      {!acc.hasActiveToken && (
                        <button
                          type="button"
                          onClick={() => onConnectNew(acc.email)}
                          disabled={isConnecting}
                          aria-label={`Reconnect ${acc.email}`}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 border border-[var(--eb-hairline-strong)] hover:bg-[var(--eb-ink)] hover:text-[var(--eb-bg)] mono-micro cursor-pointer"
                        >
                          <RefreshCw className="w-3 h-3" />
                          <span>RECONNECT</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onRemoveAccount(acc.email)}
                        aria-label={`Remove ${acc.email}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 border border-[var(--eb-hairline-strong)] hover:bg-[#E8442A] hover:text-white hover:border-[#E8442A] transition-colors mono-micro cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>REMOVE</span>
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Official Google Sign-In Button */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={() => onConnectNew()}
              disabled={isConnecting}
              className="gsi-material-button inline-flex items-center gap-3 px-4 py-2.5 border border-[#747775] bg-white text-[#1F1F1F] hover:bg-[#F7F8F8] disabled:opacity-60 transition-colors cursor-pointer"
            >
              <svg
                version="1.1"
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 48 48"
                className="w-5 h-5 block shrink-0"
                aria-hidden="true"
              >
                <path
                  fill="#EA4335"
                  d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                />
                <path
                  fill="#4285F4"
                  d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                />
                <path
                  fill="#FBBC05"
                  d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                />
                <path
                  fill="#34A853"
                  d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                />
              </svg>
              <span className="text-sm font-medium whitespace-nowrap">
                {isConnecting ? 'Connecting...' : 'Sign in with Google'}
              </span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 border border-[var(--eb-hairline-strong)] hover:bg-[var(--eb-ink)] hover:text-[var(--eb-bg)] mono-label cursor-pointer"
            >
              DONE
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
