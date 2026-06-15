import {
  checkGlobalPolicy,
  checkQuietHours,
  checkUserPreference,
  evaluate,
  EvaluationContext,
} from '../../src/domain/rules';
import { ChannelPreference, GlobalPolicy, QuietHours } from '../../src/domain/types';
import { DEFAULT_CHANNEL_PREFERENCES } from '../../src/domain/defaults';

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const makePolicy = (overrides: Partial<GlobalPolicy> = {}): GlobalPolicy => ({
  id: 'policy-1',
  notificationType: 'marketing_sms',
  channel: 'sms',
  region: 'EU',
  enabled: false,
  reason: 'GDPR compliance',
  createdAt: new Date(),
  ...overrides,
});

const makeQuietHours = (overrides: Partial<QuietHours> = {}): QuietHours => ({
  startTime: '22:00',
  endTime: '08:00',
  timezone: 'Europe/Berlin',
  ...overrides,
});

// ─── Default preferences ──────────────────────────────────────────────────────

describe('Default preferences', () => {
  it('transactional_email is enabled by default', () => {
    const pref = DEFAULT_CHANNEL_PREFERENCES.find(
      (p) => p.notificationType === 'transactional_email' && p.channel === 'email',
    );
    expect(pref?.enabled).toBe(true);
  });

  it('marketing_email is disabled by default', () => {
    const pref = DEFAULT_CHANNEL_PREFERENCES.find(
      (p) => p.notificationType === 'marketing_email' && p.channel === 'email',
    );
    expect(pref?.enabled).toBe(false);
  });

  it('all transactional types are enabled by default', () => {
    const transactional = DEFAULT_CHANNEL_PREFERENCES.filter((p) =>
      p.notificationType.startsWith('transactional'),
    );
    expect(transactional.every((p) => p.enabled)).toBe(true);
  });

  it('all marketing types are disabled by default', () => {
    const marketing = DEFAULT_CHANNEL_PREFERENCES.filter((p) =>
      p.notificationType.startsWith('marketing'),
    );
    expect(marketing.every((p) => !p.enabled)).toBe(true);
  });
});

// ─── checkGlobalPolicy ────────────────────────────────────────────────────────

describe('checkGlobalPolicy', () => {
  it('returns deny when a matching blocking policy exists', () => {
    const result = checkGlobalPolicy(
      [makePolicy()],
      'marketing_sms',
      'sms',
      'EU',
    );
    expect(result).toEqual({ decision: 'deny', reason: 'blocked_by_global_policy' });
  });

  it('returns deny for GLOBAL region policy regardless of request region', () => {
    const result = checkGlobalPolicy(
      [makePolicy({ region: 'GLOBAL' })],
      'marketing_sms',
      'sms',
      'US',
    );
    expect(result).toEqual({ decision: 'deny', reason: 'blocked_by_global_policy' });
  });

  it('returns null when no blocking policy matches', () => {
    const result = checkGlobalPolicy(
      [makePolicy({ region: 'EU' })],
      'marketing_sms',
      'sms',
      'US',           // Different region
    );
    expect(result).toBeNull();
  });

  it('returns null when policy is enabled (not blocking)', () => {
    const result = checkGlobalPolicy(
      [makePolicy({ enabled: true })],
      'marketing_sms',
      'sms',
      'EU',
    );
    expect(result).toBeNull();
  });

  it('returns null when no policies exist', () => {
    const result = checkGlobalPolicy([], 'marketing_email', 'email', 'EU');
    expect(result).toBeNull();
  });
});

// ─── checkUserPreference ──────────────────────────────────────────────────────

describe('checkUserPreference', () => {
  it('returns deny when user has disabled the channel', () => {
    const prefs: ChannelPreference[] = [
      { notificationType: 'marketing_email', channel: 'email', enabled: false },
    ];
    const result = checkUserPreference(prefs, 'marketing_email', 'email');
    expect(result).toEqual({ decision: 'deny', reason: 'blocked_by_user_preference' });
  });

  it('returns null when user has enabled the channel', () => {
    const prefs: ChannelPreference[] = [
      { notificationType: 'transactional_email', channel: 'email', enabled: true },
    ];
    const result = checkUserPreference(prefs, 'transactional_email', 'email');
    expect(result).toBeNull();
  });

  it('returns null when no preference exists for the type (falls through to default behaviour)', () => {
    const result = checkUserPreference([], 'marketing_email', 'email');
    expect(result).toBeNull();
  });
});

// ─── checkQuietHours ─────────────────────────────────────────────────────────

describe('checkQuietHours', () => {
  it('blocks marketing push during quiet hours', () => {
    // 23:00 Berlin time → inside 22:00–08:00 window
    const result = checkQuietHours(
      makeQuietHours(),
      'marketing_push',
      '2026-05-21T21:00:00Z', // UTC 21:00 = Berlin CEST 23:00 (UTC+2)
    );
    expect(result).toEqual({ decision: 'deny', reason: 'blocked_by_quiet_hours' });
  });

  it('blocks marketing email during quiet hours', () => {
    const result = checkQuietHours(
      makeQuietHours(),
      'marketing_email',
      '2026-05-21T21:00:00Z',
    );
    expect(result).toEqual({ decision: 'deny', reason: 'blocked_by_quiet_hours' });
  });

  it('allows transactional push during quiet hours (not in affected types)', () => {
    const result = checkQuietHours(
      makeQuietHours(),
      'transactional_push',
      '2026-05-21T21:00:00Z',
    );
    expect(result).toBeNull();
  });

  it('allows marketing push outside quiet hours', () => {
    // 14:00 Berlin time → outside 22:00–08:00 window
    const result = checkQuietHours(
      makeQuietHours(),
      'marketing_push',
      '2026-05-21T12:00:00Z', // UTC 12:00 = Berlin CEST 14:00
    );
    expect(result).toBeNull();
  });

  it('handles same-day (non-overnight) quiet hours windows', () => {
    const quietHours = makeQuietHours({ startTime: '09:00', endTime: '17:00', timezone: 'UTC' });

    // Inside window
    expect(checkQuietHours(quietHours, 'marketing_email', '2026-05-21T12:00:00Z')).toEqual({
      decision: 'deny',
      reason: 'blocked_by_quiet_hours',
    });

    // Outside window
    expect(checkQuietHours(quietHours, 'marketing_email', '2026-05-21T08:00:00Z')).toBeNull();
    expect(checkQuietHours(quietHours, 'marketing_email', '2026-05-21T18:00:00Z')).toBeNull();
  });

  it('returns null when quietHours is null', () => {
    const result = checkQuietHours(null, 'marketing_email', '2026-05-21T21:00:00Z');
    expect(result).toBeNull();
  });

  it('respects custom affectedTypes — only blocks listed types', () => {
    const quietHours = makeQuietHours({
      affectedTypes: ['marketing_email'],
    });
    // marketing_email → blocked
    expect(checkQuietHours(quietHours, 'marketing_email', '2026-05-21T21:00:00Z')).toEqual({
      decision: 'deny',
      reason: 'blocked_by_quiet_hours',
    });
    // marketing_sms → not in list → allowed
    expect(checkQuietHours(quietHours, 'marketing_sms', '2026-05-21T21:00:00Z')).toBeNull();
  });
});

// ─── evaluate (full engine) ───────────────────────────────────────────────────

describe('evaluate (full engine)', () => {
  const baseCtx: EvaluationContext = {
    userFound: true,
    channelPreferences: DEFAULT_CHANNEL_PREFERENCES,
    quietHours: null,
    globalPolicies: [],
  };

  it('denies when user is not found', () => {
    const result = evaluate(
      { ...baseCtx, userFound: false },
      'transactional_email',
      'email',
      'EU',
      '2026-05-21T12:00:00Z',
    );
    expect(result).toEqual({ decision: 'deny', reason: 'user_not_found' });
  });

  it('allows transactional_email for a user with default preferences', () => {
    const result = evaluate(baseCtx, 'transactional_email', 'email', 'EU', '2026-05-21T12:00:00Z');
    expect(result).toEqual({ decision: 'allow', reason: 'allowed' });
  });

  it('denies marketing_email for a user with default preferences (disabled by default)', () => {
    const result = evaluate(baseCtx, 'marketing_email', 'email', 'EU', '2026-05-21T12:00:00Z');
    expect(result).toEqual({ decision: 'deny', reason: 'blocked_by_user_preference' });
  });

  it('global policy wins over user preference', () => {
    const ctxWithEnabledMarketing: EvaluationContext = {
      ...baseCtx,
      channelPreferences: DEFAULT_CHANNEL_PREFERENCES.map((p) =>
        p.notificationType === 'marketing_sms' ? { ...p, enabled: true } : p,
      ),
      globalPolicies: [makePolicy()],
    };
    const result = evaluate(
      ctxWithEnabledMarketing,
      'marketing_sms',
      'sms',
      'EU',
      '2026-05-21T12:00:00Z',
    );
    expect(result).toEqual({ decision: 'deny', reason: 'blocked_by_global_policy' });
  });

  it('quiet hours block marketing push even when user has it enabled', () => {
    const ctx: EvaluationContext = {
      ...baseCtx,
      channelPreferences: DEFAULT_CHANNEL_PREFERENCES.map((p) =>
        p.notificationType === 'marketing_push' ? { ...p, enabled: true } : p,
      ),
      quietHours: makeQuietHours(),
    };
    // 23:00 Berlin (UTC+2)
    const result = evaluate(ctx, 'marketing_push', 'push', 'EU', '2026-05-21T21:00:00Z');
    expect(result).toEqual({ decision: 'deny', reason: 'blocked_by_quiet_hours' });
  });

  it('transactional notifications bypass quiet hours', () => {
    const ctx: EvaluationContext = {
      ...baseCtx,
      quietHours: makeQuietHours(),
    };
    const result = evaluate(ctx, 'transactional_email', 'email', 'EU', '2026-05-21T21:00:00Z');
    expect(result).toEqual({ decision: 'allow', reason: 'allowed' });
  });

  describe('Idempotency', () => {
    it('evaluating the same input twice gives the same result', () => {
      const r1 = evaluate(baseCtx, 'transactional_email', 'email', 'EU', '2026-05-21T12:00:00Z');
      const r2 = evaluate(baseCtx, 'transactional_email', 'email', 'EU', '2026-05-21T12:00:00Z');
      expect(r1).toEqual(r2);
    });
  });
});
