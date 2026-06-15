import { Injectable, Logger } from '@nestjs/common';
import { PreferencesRepository } from '../../database/repositories/preferences.repository';
import { UpdatePreferencesCommand, UserPreferences } from '../../domain/types';
import { EntityManager } from 'typeorm';

@Injectable()
export class PreferencesService {
  private readonly logger = new Logger(PreferencesService.name);

  constructor(private readonly repo: PreferencesRepository) {}

  async getPreferences(userId: string): Promise<UserPreferences & { isNewUser: boolean }> {
    const [preferences, hasRecord] = await Promise.all([
      this.repo.getUserPreferences(userId),
      this.repo.userHasAnyRecord(userId),
    ]);

    return { ...preferences, isNewUser: !hasRecord };
  }

  async updatePreferences(
    userId: string,
    command: UpdatePreferencesCommand,
  ): Promise<UserPreferences> {
    // Транзакция через TypeORM DataSource.transaction()
    await this.repo.getDataSource().transaction(async (manager: EntityManager) => {
      if (command.channelPreferences && command.channelPreferences.length > 0) {
        await this.repo.upsertChannelPreferences(userId, command.channelPreferences, manager);
      }
      if (command.quietHours !== undefined) {
        await this.repo.upsertQuietHours(userId, command.quietHours, manager);
      }
    });

    this.logger.log({
      message: 'preferences.updated',
      userId,
      channelChanges: command.channelPreferences?.length ?? 0,
      quietHoursUpdated: command.quietHours !== undefined,
    });

    return this.repo.getUserPreferences(userId);
  }
}
