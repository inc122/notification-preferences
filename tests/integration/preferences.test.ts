import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import {
  createTestApp,
  runMigrations,
  clearUserData,
  closeAll,
} from './helpers';

let app: INestApplication;

beforeAll(async () => {
  await runMigrations();
  app = await createTestApp();
});

beforeEach(async () => {
  await clearUserData();
});

afterAll(async () => {
  await closeAll();
});

// ─── Сценарий 1: Новый пользователь и дефолты ────────────────────────────────

describe('Сценарий 1 — Новый пользователь получает дефолтные предпочтения', () => {
  it('возвращает дефолты для неизвестного пользователя', async () => {
    const res = await request(app.getHttpServer())
      .get('/users/new-user-123/preferences');

    expect(res.status).toBe(200);
    expect(res.body.userId).toBe('new-user-123');
    expect(res.body.isNewUser).toBe(true);

    const channels: Array<{ notificationType: string; channel: string; enabled: boolean }> =
      res.body.channels;

    const transactionalEmail = channels.find(
      (c) => c.notificationType === 'transactional_email' && c.channel === 'email',
    );
    const marketingEmail = channels.find(
      (c) => c.notificationType === 'marketing_email' && c.channel === 'email',
    );

    expect(transactionalEmail?.enabled).toBe(true);
    expect(marketingEmail?.enabled).toBe(false);
  });
});

// ─── Сценарий 2: Пользователь меняет настройки ───────────────────────────────

describe('Сценарий 2 — Пользователь изменяет предпочтения', () => {
  const userId = 'user-pref-test';

  it('отключение marketing_email не затрагивает transactional_email', async () => {
    await request(app.getHttpServer())
      .post(`/users/${userId}/preferences`)
      .send({
        channelPreferences: [
          { notificationType: 'marketing_email', channel: 'email', enabled: false },
        ],
      })
      .expect(200);

    const res = await request(app.getHttpServer()).get(`/users/${userId}/preferences`);
    const channels = res.body.channels;

    const marketingEmail = channels.find(
      (c: any) => c.notificationType === 'marketing_email' && c.channel === 'email',
    );
    const transactionalEmail = channels.find(
      (c: any) => c.notificationType === 'transactional_email' && c.channel === 'email',
    );

    expect(marketingEmail?.enabled).toBe(false);
    expect(transactionalEmail?.enabled).toBe(true);
  });

  it('isNewUser становится false после первого обновления', async () => {
    await request(app.getHttpServer())
      .post(`/users/${userId}/preferences`)
      .send({
        channelPreferences: [
          { notificationType: 'marketing_email', channel: 'email', enabled: false },
        ],
      });

    const res = await request(app.getHttpServer()).get(`/users/${userId}/preferences`);
    expect(res.body.isNewUser).toBe(false);
  });
});

// ─── Сценарий 3: Тихие часы ──────────────────────────────────────────────────

describe('Сценарий 3 — Тихие часы', () => {
  const userId = 'user-quiet-hours';

  beforeEach(async () => {
    await request(app.getHttpServer())
      .post(`/users/${userId}/preferences`)
      .send({
        channelPreferences: [
          { notificationType: 'marketing_push', channel: 'push', enabled: true },
        ],
        quietHours: {
          startTime: '22:00',
          endTime: '08:00',
          timezone: 'Europe/Berlin',
        },
      });
  });

  it('блокирует marketing_push в тихие часы', async () => {
    // 21:00 UTC = 23:00 CEST (Berlin UTC+2 летом) → внутри окна 22:00–08:00
    const res = await request(app.getHttpServer())
      .post('/evaluate')
      .send({
        userId,
        notificationType: 'marketing_push',
        channel: 'push',
        region: 'EU',
        datetime: '2026-05-21T21:00:00Z',
      });

    expect(res.status).toBe(200);
    expect(res.body.decision).toBe('deny');
    expect(res.body.reason).toBe('blocked_by_quiet_hours');
  });

  it('пропускает marketing_push вне тихих часов', async () => {
    // 12:00 UTC = 14:00 CEST → вне окна
    const res = await request(app.getHttpServer())
      .post('/evaluate')
      .send({
        userId,
        notificationType: 'marketing_push',
        channel: 'push',
        region: 'EU',
        datetime: '2026-05-21T12:00:00Z',
      });

    expect(res.status).toBe(200);
    expect(res.body.decision).toBe('allow');
  });

  it('transactional_push проходит в тихие часы (не затрагивается)', async () => {
    const res = await request(app.getHttpServer())
      .post('/evaluate')
      .send({
        userId,
        notificationType: 'transactional_push',
        channel: 'push',
        region: 'EU',
        datetime: '2026-05-21T21:00:00Z',
      });

    expect(res.status).toBe(200);
    expect(res.body.decision).toBe('allow');
  });

  it('удаляет тихие часы при передаче null', async () => {
    await request(app.getHttpServer())
      .post(`/users/${userId}/preferences`)
      .send({ quietHours: null });

    const res = await request(app.getHttpServer()).get(`/users/${userId}/preferences`);
    expect(res.body.quietHours).toBeNull();
  });
});

// ─── Сценарий 4: Глобальные политики ─────────────────────────────────────────

describe('Сценарий 4 — Глобальные политики', () => {
  const userId = 'user-global-policy';

  beforeEach(async () => {
    // Пользователь включил marketing_sms
    await request(app.getHttpServer())
      .post(`/users/${userId}/preferences`)
      .send({
        channelPreferences: [
          { notificationType: 'marketing_sms', channel: 'sms', enabled: true },
        ],
      });

    // Глобальная политика блокирует marketing_sms в EU
    await request(app.getHttpServer())
      .post('/admin/policies')
      .send({
        notificationType: 'marketing_sms',
        channel: 'sms',
        region: 'EU',
        enabled: false,
        reason: 'GDPR compliance',
      });
  });

  it('глобальная политика блокирует отправку, даже если пользователь включил канал', async () => {
    const res = await request(app.getHttpServer())
      .post('/evaluate')
      .send({
        userId,
        notificationType: 'marketing_sms',
        channel: 'sms',
        region: 'EU',
        datetime: '2026-05-21T12:00:00Z',
      });

    expect(res.status).toBe(200);
    expect(res.body.decision).toBe('deny');
    expect(res.body.reason).toBe('blocked_by_global_policy');
  });

  it('в регионе US политика EU не действует', async () => {
    const res = await request(app.getHttpServer())
      .post('/evaluate')
      .send({
        userId,
        notificationType: 'marketing_sms',
        channel: 'sms',
        region: 'US',
        datetime: '2026-05-21T12:00:00Z',
      });

    expect(res.status).toBe(200);
    expect(res.body.decision).toBe('allow');
  });
});

// ─── Сценарий 5: Идемпотентность ─────────────────────────────────────────────

describe('Сценарий 5 — Идемпотентность', () => {
  const userId = 'user-idempotency';

  it('двойное применение одной команды даёт тот же результат', async () => {
    const command = {
      channelPreferences: [
        { notificationType: 'marketing_email', channel: 'email', enabled: false },
      ],
    };

    await request(app.getHttpServer()).post(`/users/${userId}/preferences`).send(command);
    await request(app.getHttpServer()).post(`/users/${userId}/preferences`).send(command);

    const res = await request(app.getHttpServer()).get(`/users/${userId}/preferences`);
    const marketingEmail = res.body.channels.find(
      (c: any) => c.notificationType === 'marketing_email' && c.channel === 'email',
    );
    expect(marketingEmail?.enabled).toBe(false);
  });

  it('двойная установка тихих часов даёт тот же результат', async () => {
    const quietHours = { startTime: '22:00', endTime: '08:00', timezone: 'UTC' };
    const command = { quietHours };

    await request(app.getHttpServer()).post(`/users/${userId}/preferences`).send(command);
    await request(app.getHttpServer()).post(`/users/${userId}/preferences`).send(command);

    const res = await request(app.getHttpServer()).get(`/users/${userId}/preferences`);
    expect(res.body.quietHours).toMatchObject(quietHours);
  });
});

// ─── Валидация ────────────────────────────────────────────────────────────────

describe('Валидация входных данных', () => {
  it('отклоняет неизвестный notificationType в /evaluate', async () => {
    const res = await request(app.getHttpServer())
      .post('/evaluate')
      .send({
        userId: 'u1',
        notificationType: 'not_a_real_type',
        channel: 'email',
        region: 'EU',
        datetime: '2026-05-21T12:00:00Z',
      });
    expect(res.status).toBe(400);
  });

  it('отклоняет некорректный datetime в /evaluate', async () => {
    const res = await request(app.getHttpServer())
      .post('/evaluate')
      .send({
        userId: 'u1',
        notificationType: 'marketing_email',
        channel: 'email',
        region: 'EU',
        datetime: 'not-a-date',
      });
    expect(res.status).toBe(400);
  });

  it('отклоняет неполный ChannelPreference в теле обновления', async () => {
    const res = await request(app.getHttpServer())
      .post('/users/u1/preferences')
      .send({ channelPreferences: [{ notificationType: 'marketing_email' }] });
    expect(res.status).toBe(400);
  });
});
