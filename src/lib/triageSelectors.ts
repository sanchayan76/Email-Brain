import type {
  ConnectedAccount,
  DailyBriefing,
  DashboardFilters,
  EmailPriority,
  EmailRecord,
  SortMode,
} from '../types/email';

const PRIORITY_RANK: Record<EmailPriority, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

export function getLocalIsoDate(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isDueToday(dueDate: string | null, todayIsoDate: string): boolean {
  if (!dueDate) return false;
  return dueDate.trim() === todayIsoDate.trim();
}

export function filterAndSortRecords(
  records: EmailRecord[],
  filters: DashboardFilters,
  sortBy: SortMode
): EmailRecord[] {
  const query = filters.search.trim().toLowerCase();

  const filtered = records.filter((rec) => {
    if (filters.account !== 'all' && rec.accountEmail !== filters.account) {
      return false;
    }
    if (filters.priority !== 'all' && rec.priority !== filters.priority) {
      return false;
    }
    if (filters.category !== 'all' && rec.category !== filters.category) {
      return false;
    }
    if (filters.showOnlyActionable && !rec.action && !rec.important) {
      return false;
    }
    if (query) {
      const haystack = `${rec.from} ${rec.subject} ${rec.summary} ${rec.action} ${rec.accountEmail}`.toLowerCase();
      if (!haystack.includes(query)) {
        return false;
      }
    }
    return true;
  });

  return [...filtered].sort((a, b) => {
    // Keep error/skipped rows ordered gracefully when sorting by priority
    if (sortBy === 'priority') {
      const prioDiff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
      if (prioDiff !== 0) return prioDiff;

      if (a.dueDate && b.dueDate) {
        const dueDiff = a.dueDate.localeCompare(b.dueDate);
        if (dueDiff !== 0) return dueDiff;
      } else if (a.dueDate) {
        return -1;
      } else if (b.dueDate) {
        return 1;
      }

      return b.receivedAt.localeCompare(a.receivedAt);
    }

    if (sortBy === 'dueDate') {
      if (a.dueDate && b.dueDate) {
        const dueDiff = a.dueDate.localeCompare(b.dueDate);
        if (dueDiff !== 0) return dueDiff;
      } else if (a.dueDate) {
        return -1;
      } else if (b.dueDate) {
        return 1;
      }

      const prioDiff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
      if (prioDiff !== 0) return prioDiff;
      return b.receivedAt.localeCompare(a.receivedAt);
    }

    return b.receivedAt.localeCompare(a.receivedAt);
  });
}

export function computeHudMetrics(
  accounts: ConnectedAccount[],
  records: EmailRecord[],
  todayIsoDate: string
): {
  accountsConnected: number;
  emailsReadToday: number;
  actionsFound: number;
} {
  const emailsReadToday = records.filter((rec) => {
    const recDate = rec.receivedAt.slice(0, 10);
    const analyzedDate = rec.analyzedAt.slice(0, 10);
    return recDate === todayIsoDate || analyzedDate === todayIsoDate;
  }).length;

  const actionsFound = records.filter(
    (rec) =>
      rec.status === 'analyzed' &&
      !rec.done &&
      (rec.action.trim().length > 0 || rec.important)
  ).length;

  return {
    accountsConnected: accounts.length,
    emailsReadToday: emailsReadToday > 0 ? emailsReadToday : records.length,
    actionsFound,
  };
}

function escapeCsvCell(value: string): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportToCsv(records: EmailRecord[]): string {
  const headers = [
    'Account',
    'From',
    'Subject',
    'Status',
    'Category',
    'Priority',
    'Summary',
    'Action',
    'Due Date',
    'Done',
    'Received At',
  ];

  const rows = records.map((rec) =>
    [
      rec.accountEmail,
      rec.from,
      rec.subject,
      rec.status === 'skipped'
        ? `skipped (${rec.skipReason ?? 'sensitive'})`
        : rec.status,
      rec.category,
      rec.priority,
      rec.summary,
      rec.action,
      rec.dueDate ?? '',
      rec.done ? 'Yes' : 'No',
      rec.receivedAt,
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  return [headers.join(','), ...rows].join('\n');
}

function escapeMarkdownCell(value: string): string {
  return String(value ?? '').replace(/\|/g, '\\|').replace(/\n+/g, ' ');
}

export function exportToMarkdown(
  records: EmailRecord[],
  briefing?: DailyBriefing | null
): string {
  const lines: string[] = [];
  lines.push(`# Email Brain Triage — ${getLocalIsoDate()}`);
  lines.push('');

  if (briefing && briefing.topItems.length > 0) {
    lines.push(`## ${briefing.headline}`);
    lines.push('');
    for (const item of briefing.topItems) {
      const due = item.dueDate ? ` (Due: ${item.dueDate})` : '';
      lines.push(
        `${item.rank}. **[${item.priority.toUpperCase()}]** ${item.title}${due} — ${item.action} _(${item.account})_`
      );
    }
    if (briefing.notes) {
      lines.push('');
      lines.push(`> ${briefing.notes}`);
    }
    lines.push('');
  }

  lines.push('## Action Checklist');
  lines.push('');
  const actionable = records.filter((r) => r.status === 'analyzed' && r.action.trim().length > 0);
  if (actionable.length === 0) {
    lines.push('- No pending actions extracted.');
  } else {
    for (const item of actionable) {
      const box = item.done ? '[x]' : '[ ]';
      const due = item.dueDate ? ` · Due ${item.dueDate}` : '';
      lines.push(
        `- ${box} **[${item.priority.toUpperCase()}]** ${item.action} — _${item.subject}_ (${item.accountEmail}${due})`
      );
    }
  }

  lines.push('');
  lines.push('## Triaged Emails');
  lines.push('');
  lines.push('| Done | Priority | Category | Account | From | Subject | Summary | Action | Due Date |');
  lines.push('| --- | --- | --- | --- | --- | --- | --- | --- | --- |');

  for (const rec of records) {
    lines.push(
      `| ${rec.done ? 'x' : ' '} | ${rec.priority.toUpperCase()} | ${rec.category} | ${escapeMarkdownCell(rec.accountEmail)} | ${escapeMarkdownCell(rec.from)} | ${escapeMarkdownCell(rec.subject)} | ${escapeMarkdownCell(rec.summary)} | ${escapeMarkdownCell(rec.action)} | ${rec.dueDate ?? '—'} |`
    );
  }

  return lines.join('\n');
}
