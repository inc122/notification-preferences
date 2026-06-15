import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import {
  ChannelPreference,
  NotificationType,
  QuietHours,
  UpdateChannelPreferenceCommand,
  UserPreferences,
} from '../../domain/types';
import { DEFAULT_CHANNEL_PREFERENCES } from '../../domain/defaults';
import { DefaultChannelPreferenceEntity } from '../entities/default-channel-preference.entity';
import { UserChannelPreferenceEntity } from '../entities/user-channel-preference.entity';
import { UserQuietHoursEntity } from '../entities/user-quiet-hours.entity';

@Injectable()
export class PreferencesRepository {
  constructor(
    @InjectRepository(DefaultChannelPreferenceEntity)
    private readonly defaultsRepo: Repository<DefaultChannelPreferenceEntity>,

    @InjectRepository(UserChannelPreferenceEntity)
    private readonly userPrefRepo: Repository<UserChannelPreferenceEntity>,

    @InjectRepository(UserQuietHoursEntity)
    private readonly quietHoursRepo: Repository<UserQuietHoursEntity>,

    private readonly dataSource: DataSource,
  ) {}

  // ─── Дефолты ────────────────────────────────────────────────────────────────

  async getDefaults(): Promise<ChannelPreference[]> {
    const rows = await this.defaultsRepo.find({
      order: { notificationType: 'ASC', channel: 'ASC' },
    });

    if (rows.length === 0) return DEFAULT_CHANNEL_PREFERENCES;

    return rows.map((r) => ({
      notificationType: r.notificationType as NotificationType,
      channel: r.channel as ChannelPreference['channel'],
      enabled: r.enabled,
    }));
  }

  // ─── Предпочтения пользователя ───────────────────────────────────────────────

  /**
   * Возвращает полные (resolved) предпочтения пользователя.
   * Пользовательские переопределения накладываются на дефолты.
   */
  async getUserPreferences(userId: string): Promise<UserPreferences> {
    const [defaults, overrides, quietHoursRow] = await Promise.all([
      this.getDefaults(),
      this.userPrefRepo.findBy({ userId }),
      this.quietHoursRepo.findOneBy({ userId }),
    ]);

    const overrideMap = new Map(
      overrides.map((r) => [`${r.notificationType}:${r.channel}`, r]),
    );

    const channels: ChannelPreference[] = defaults.map((def) => {
      const key = `${def.notificationType}:${def.channel}`;
      const override = overrideMap.get(key);
      return override
        ? { notificationType: def.notificationType, channel: def.channel, enabled: override.enabled }
        : def;
    });

    const quietHours: QuietHours | null = quietHoursRow
      ? {
          startTime: quietHoursRow.startTime,
          endTime: quietHoursRow.endTime,
          timezone: quietHoursRow.timezone,
          affectedTypes: quietHoursRow.affectedTypes ?? undefined,
        }
      : null;

    const timestamps = [
      ...overrides.map((r) => r.updatedAt),
      ...(quietHoursRow ? [quietHoursRow.updatedAt] : []),
    ];
    const updatedAt =
      timestamps.length > 0
        ? new Date(Math.max(...timestamps.map((t) => t.getTime())))
        : new Date(0);

    return { userId, channels, quietHours, updatedAt };
  }

  async userHasAnyRecord(userId: string): Promise<boolean> {
    const [prefCount, quietCount] = await Promise.all([
      this.userPrefRepo.countBy({ userId }),
      this.quietHoursRepo.countBy({ userId }),
    ]);
    return prefCount > 0 || quietCount > 0;
  }

  // ─── Обновления (идемпотентные upsert) ────────────────────────────────────

  /**
   * Upsert переопределений каналов для пользователя.
   * Принимает опциональный EntityManager для участия в транзакции.
   */
  async upsertChannelPreferences(
    userId: string,
    commands: UpdateChannelPreferenceCommand[],
    manager?: EntityManager,
  ): Promise<void> {
    if (commands.length === 0) return;

    const repo = manager
      ? manager.getRepository(UserChannelPreferenceEntity)
      : this.userPrefRepo;

    await repo.upsert(
      commands.map((cmd) => ({
        userId,
        notificationType: cmd.notificationType,
        channel: cmd.channel,
        enabled: cmd.enabled,
      })),
      {
        conflictPaths: ['userId', 'notificationType', 'channel'],
        skipUpdateIfNoValuesChanged: true,
      },
    );
  }

  /**
   * Upsert тихих часов.
   * Передайте null чтобы удалить тихие часы пользователя.
   */
  async upsertQuietHours(
    userId: string,
    quietHours: QuietHours | null,
    manager?: EntityManager,
  ): Promise<void> {
    const repo = manager
      ? manager.getRepository(UserQuietHoursEntity)
      : this.quietHoursRepo;

    if (quietHours === null) {
      await repo.delete({ userId });
      return;
    }

    await repo.upsert(
      {
        userId,
        startTime: quietHours.startTime,
        endTime: quietHours.endTime,
        timezone: quietHours.timezone,
        affectedTypes: quietHours.affectedTypes ?? null,
      },
      { conflictPaths: ['userId'], skipUpdateIfNoValuesChanged: true },
    );
  }

  getDataSource(): DataSource {
    return this.dataSource;
  }
}
