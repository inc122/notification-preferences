import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PreferencesController } from './preferences.controller';
import { PreferencesService } from './preferences.service';
import { PreferencesRepository } from '../../database/repositories/preferences.repository';
import { DefaultChannelPreferenceEntity } from '../../database/entities/default-channel-preference.entity';
import { UserChannelPreferenceEntity } from '../../database/entities/user-channel-preference.entity';
import { UserQuietHoursEntity } from '../../database/entities/user-quiet-hours.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      DefaultChannelPreferenceEntity,
      UserChannelPreferenceEntity,
      UserQuietHoursEntity,
    ]),
  ],
  controllers: [PreferencesController],
  providers: [PreferencesService, PreferencesRepository],
  exports: [PreferencesRepository],
})
export class PreferencesModule {}
