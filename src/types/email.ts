export type EmailCategory =
  | 'bill'
  | 'deadline'
  | 'meeting'
  | 'work'
  | 'personal'
  | 'promo'
  | 'other';

export type EmailPriority = 'high' | 'medium' | 'low';

export type FetchWindowDays = 1 | 3 | 7;

export type TriageItemStatus = 'analyzed' | 'skipped' | 'error';

export type SortMode = 'priority' | 'dueDate' | 'newest';

export interface EmailRecord {
  id: string;
  messageId: string;
  threadId: string;
  accountEmail: string;
  from: string;
  subject: string;
  receivedAt: string;
  snippet: string;
  cleanedBody: string;
  status: TriageItemStatus;
  skipReason?: string;
  errorMessage?: string;
  important: boolean;
  category: EmailCategory;
  priority: EmailPriority;
  summary: string;
  action: string;
  dueDate: string | null;
  done: boolean;
  analyzedAt: string;
}

export interface ConnectedAccount {
  email: string;
  displayName: string;
  connectedAt: string;
  hasActiveToken: boolean;
}

export interface AiSettings {
  baseUrl: string;
  apiKey: string;
  model: string;
  fetchDays: FetchWindowDays;
  includePromotionsAndSocial: boolean;
  notionToken: string;
  notionDatabaseId: string;
}

export interface SavedApiKeyProfile {
  id: string;
  label: string;
  baseUrl: string;
  apiKey: string;
  updatedAt: string;
}

export interface BriefingPriorityItem {
  rank: number;
  title: string;
  account: string;
  dueDate: string | null;
  priority: EmailPriority;
  action: string;
}

export interface DailyBriefing {
  generatedAt: string;
  headline: string;
  topItems: BriefingPriorityItem[];
  notes: string;
}

export interface TerminalLogEntry {
  id: string;
  timestamp: string;
  message: string;
  tone?: 'normal' | 'accent' | 'muted';
}

export interface DashboardFilters {
  account: string;
  priority: 'all' | EmailPriority;
  category: 'all' | EmailCategory;
  search: string;
  showOnlyActionable: boolean;
}
