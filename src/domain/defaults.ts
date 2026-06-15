import { ChannelPreference } from './types';

/**
 * Default channel preferences applied to every new user.
 *
 * Business rules encoded here:
 *  - Transactional notifications are ON by default (users expect them).
 *  - Marketing notifications are OFF by default (opt-in).
 */
export const DEFAULT_CHANNEL_PREFERENCES: ChannelPreference[] = [
  { notificationType: 'transactional_email', channel: 'email', enabled: true },
  { notificationType: 'marketing_email',     channel: 'email', enabled: false },
  { notificationType: 'transactional_sms',   channel: 'sms',   enabled: true },
  { notificationType: 'marketing_sms',       channel: 'sms',   enabled: false },
  { notificationType: 'transactional_push',  channel: 'push',  enabled: true },
  { notificationType: 'marketing_push',      channel: 'push',  enabled: false },
];
