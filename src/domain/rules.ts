import { DateTime } from 'luxon';
import {
  ChannelPreference,
  Channel,
  DecisionReason,
  EvaluationResult,
  GlobalPolicy,
  NotificationType,
  QuietHours,
  Region,
} from './types';

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Convert "HH:mm" string to total minutes from midnight.
 */
function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

/**
 * Return true if `checkMinutes` falls within [startMinutes, endMinutes).
 * Handles overnight windows (e.g. 22:00–08:00).
 */
function isInWindow(checkMinutes: number, startMinutes: number, endMinutes: number): boolean {
  if (startMinutes <= endMinutes) {
    // Same-day window: e.g. 09:00–17:00
    return checkMinutes >= startMinutes && checkMinutes < endMinutes;
  } else {
    // Overnight window: e.g. 22:00–08:00
    return checkMinutes >= startMinutes || checkMinutes < endMinutes;
  }
}

// ─── Individual evaluation checks ─────────────────────────────────────────────

/**
 * Check whether a global policy blocks the given combination.
 * Policies apply when their region matches OR when they are GLOBAL.
 */
export function checkGlobalPolicy(
  policies: GlobalPolicy[],
  notificationType: NotificationType,
  channel: Channel,
  region: Region,
): EvaluationResult | null {
  const blocking = policies.find(
    (p) =>
      p.notificationType === notificationType &&
      p.channel === channel &&
      !p.enabled &&
      (p.region === region || p.region === 'GLOBAL'),
  );

  if (blocking) {
    return { decision: 'deny', reason: 'blocked_by_global_policy' };
  }
  return null;
}

/**
 * Check whether the user's own preference for this (type × channel) allows the send.
 */
export function checkUserPreference(
  preferences: ChannelPreference[],
  notificationType: NotificationType,
  channel: Channel,
): EvaluationResult | null {
  const pref = preferences.find(
    (p) => p.notificationType === notificationType && p.channel === channel,
  );

  // If we have an explicit preference and it is disabled, deny.
  if (pref && !pref.enabled) {
    return { decision: 'deny', reason: 'blocked_by_user_preference' };
  }
  return null;
}

/**
 * Check whether the requested send time falls inside the user's quiet hours.
 *
 * During quiet hours, only non-transactional (marketing) types are blocked
 * unless `quietHours.affectedTypes` explicitly lists transactional types.
 */
export function checkQuietHours(
  quietHours: QuietHours | null,
  notificationType: NotificationType,
  isoDatetime: string,
): EvaluationResult | null {
  if (!quietHours) return null;

  // Determine which types are suppressed during quiet hours.
  const affected: NotificationType[] = quietHours.affectedTypes ?? [
    'marketing_email',
    'marketing_sms',
    'marketing_push',
  ];

  if (!affected.includes(notificationType)) return null;

  // Convert the requested datetime to the user's timezone.
  const dt = DateTime.fromISO(isoDatetime, { setZone: true }).setZone(quietHours.timezone);
  if (!dt.isValid) return null;

  const currentMinutes = dt.hour * 60 + dt.minute;
  const startMinutes = timeToMinutes(quietHours.startTime);
  const endMinutes = timeToMinutes(quietHours.endTime);

  if (isInWindow(currentMinutes, startMinutes, endMinutes)) {
    return { decision: 'deny', reason: 'blocked_by_quiet_hours' };
  }
  return null;
}

// ─── Main evaluation engine ───────────────────────────────────────────────────

export interface EvaluationContext {
  userFound: boolean;
  channelPreferences: ChannelPreference[];
  quietHours: QuietHours | null;
  globalPolicies: GlobalPolicy[];
}

/**
 * Evaluate whether a notification can be sent.
 *
 * Priority order (first deny wins):
 *  1. User not found
 *  2. Global policy
 *  3. User preference
 *  4. Quiet hours
 *  5. Allow
 */
export function evaluate(
  ctx: EvaluationContext,
  notificationType: NotificationType,
  channel: Channel,
  region: Region,
  datetime: string,
): EvaluationResult {
  if (!ctx.userFound) {
    return { decision: 'deny', reason: 'user_not_found' };
  }

  const policyBlock = checkGlobalPolicy(ctx.globalPolicies, notificationType, channel, region);
  if (policyBlock) return policyBlock;

  const prefBlock = checkUserPreference(ctx.channelPreferences, notificationType, channel);
  if (prefBlock) return prefBlock;

  const quietBlock = checkQuietHours(ctx.quietHours, notificationType, datetime);
  if (quietBlock) return quietBlock;

  return { decision: 'allow', reason: 'allowed' };
}
