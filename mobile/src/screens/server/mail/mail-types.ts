// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
// Shapes the Mail screens share, as the panel API returns them.
export type Forward = { destination: string; keepCopy: boolean };
export type MailAccount = {
  id: number; address: string; domain: string; quotaMb?: number; usedMb?: number | null; usedPercent?: number | null; enabled: boolean;
  incomingMode?: string; outgoingMode?: string; loginMode?: string; plusAddressingAutoFolder?: boolean; forwards?: Forward[];
};
export type AccountSummary = { total: number; domains: string[]; usedMb: number; quotaMb: number; hasUnlimited: boolean };

export type FilterRule = { part: string; match: string; value: string; joinWithPrevious?: "and" | "or" };
export type FilterAction = { type: string; value?: string };
export type MailFilter = { id: string | number; name: string; enabled: boolean; rules: FilterRule[]; actions: FilterAction[] };
export type Autoresponder = {
  enabled?: boolean; charset?: string; intervalHours?: number; localPart?: string; domain?: string; fromName?: string | null;
  subject?: string; body?: string; isHtml?: boolean; startAt?: string | null; stopAt?: string | null;
};
export type Signature = { id: string | number; senderName: string; senderEmail?: string; linkToSender: boolean; html: string };
export type Contact = { id: string | number; email: string; displayName: string | null };
export type Calendar = { id: string | number; name: string; color: string; description: string | null; timezone: string; enabled: boolean };

export type TrackItem = { queueId: string; sentTime: string; fromAddress: string; recipient: string; status: string; result: string; spamScore: number | null; raw: string };
export type TrackFilters = { recipient: string; mode: "all" | "blocked_failed"; max: string; success: boolean; deferred: boolean; failure: boolean; inProgress: boolean };

export type SpamScore = { type: string; score: number };
export type SpamSettings = {
  enabled: boolean; spamBoxEnabled: boolean; autoDeleteEnabled: boolean; requiredScoreSelect: string; requiredScore: number; customRequiredScore: number | null;
  autoDeleteThresholdScore: number; whitelistFrom: string[]; blacklistFrom: string[]; calculatedScores: SpamScore[];
  applied?: boolean; legacyConfigured?: boolean; integration?: { available: boolean; reason?: string | null };
};

export type MailFolder = { path: string; name: string; delimiter?: string; specialUse?: string | null; flags?: string[]; unseen?: number; messageCount?: number; protected?: boolean };
export type MailAddress = { name?: string; address: string } | string;
export type MailMessage = { uid: number; seen?: boolean; from?: MailAddress | null; subject?: string | null; date?: string | null; preview?: string; flags?: string[]; hasAttachments?: boolean };
export type MailAttachment = { filename?: string; contentType?: string; size?: number; contentBase64?: string };
export type FullMessage = {
  uid?: number; subject?: string | null; from?: MailAddress | null; to?: MailAddress[] | MailAddress | null; cc?: MailAddress[] | null; bcc?: MailAddress[] | null; date?: string | null;
  html?: string | null; htmlDocument?: string | null; text?: string | null; attachments?: MailAttachment[]; encrypted?: boolean;
};
export type InboxFilters = { search: string; email: string; from: Date | null; to: Date | null; sort: "desc" | "asc" };
export type ComposeSeed = { from: number; mode: "new" | "reply" | "forward" | "draft"; uid?: number; folder?: string };

export type RoutingMode = "auto_remote" | "local" | "backup" | "remote";
export type DefaultRule = { mode: "fail" | "forward"; failureMessage?: string | null; forwardTo?: string | null };
export type DomainForward = { domain: string; destinations: string[] };
export type ArchiveFlags = { incoming: boolean; outgoingMailingList: boolean; outgoing: boolean };
export type ArchiveDomain = ArchiveFlags & { retentionDays: number | "custom"; customRetentionDays: number | null };
export type ArchiveSettings = { defaults: ArchiveFlags; domains: Record<string, ArchiveDomain>; active?: boolean; legacyConfigured?: boolean; integration?: { available: boolean; reason?: string | null } };
export type ArchivedMessage = { name: string; folder: string; size: number; receivedAt: number; subject: string; sender: string; recipient: string };
export type EncryptionKey = { keyId: string; name: string; email: string; comment?: string; keySize?: number; createdAt?: string | null; expiresAt?: string | null; publicKey?: string; privateKeyMasked?: string; status?: string };
