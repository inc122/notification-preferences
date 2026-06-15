// ─── Enums ────────────────────────────────────────────────────────────────────

export const NOTIFICATION_TYPES = [
  'transactional_email',
  'marketing_email',
  'transactional_sms',
  'marketing_sms',
  'transactional_push',
  'marketing_push',
] as const;

export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const CHANNELS = ['email', 'sms', 'push'] as const;
export type Channel = (typeof CHANNELS)[number];

export const REGIONS = ['EU', 'US', 'APAC', 'LATAM', 'GLOBAL'] as const;
export type Region = (typeof REGIONS)[number];

// ─── Preference entries ────────────────────────────────────────────────────────

/** A single enabled/disabled toggle for (notificationType × channel) */
export interface ChannelPreference {
  notificationType: NotificationType;
  channel: Channel;
  enabled: boolean;
}

/** Quiet-hours window stored in the user's own timezone */
export interface QuietHours {
  /** HH:mm, 24-hour format, e.g. "22:00" */
  startTime: string;
  /** HH:mm, 24-hour format, e.g. "08:00" */
  endTime: string;
  /** IANA tz, e.g. "Europe/Berlin" */
  timezone: string;
  /**
   * Which notification types are suppressed during quiet hours.
   * If empty / undefined, applies to ALL types by default.
   */
  affectedTypes?: NotificationType[];
}

/** Full preferences record for a user */
export interface UserPreferences {
  userId: string;
  channels: ChannelPreference[];
  quietHours: QuietHours | null;
  updatedAt: Date;
}

// ─── Global policy ─────────────────────────────────────────────────────────────

/**
 * A global admin-controlled policy that can block a (notificationType × channel)
 * combination for a specific region (or GLOBAL to apply everywhere).
 */
export interface GlobalPolicy {
  id: string;
  notificationType: NotificationType;
  channel: Channel;
  region: Region;
  /** false = this combination is blocked in this region */
  enabled: boolean;
  reason: string;
  createdAt: Date;
}

// ─── Evaluation ────────────────────────────────────────────────────────────────

export interface EvaluationRequest {
  userId: string;
  notificationType: NotificationType;
  channel: Channel;
  region: Region;
  /** ISO-8601 datetime, e.g. "2026-05-21T21:30:00Z" */
  datetime: string;
}

export type DecisionReason =
  | 'allowed'
  | 'blocked_by_global_policy'
  | 'blocked_by_user_preference'
  | 'blocked_by_quiet_hours'
  | 'user_not_found';

export interface EvaluationResult {
  decision: 'allow' | 'deny';
  reason: DecisionReason;
}

// ─── Preference update command ─────────────────────────────────────────────────

export interface UpdateChannelPreferenceCommand {
  notificationType: NotificationType;
  channel: Channel;
  enabled: boolean;
}

export interface UpdatePreferencesCommand {
  channelPreferences?: UpdateChannelPreferenceCommand[];
  quietHours?: QuietHours | null;
}
