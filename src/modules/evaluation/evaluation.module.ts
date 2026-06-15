import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EvaluationController } from './evaluation.controller';
import { EvaluationService } from './evaluation.service';
import { PreferencesRepository } from '../../database/repositories/preferences.repository';
import { PolicyRepository } from '../../database/repositories/policy.repository';
import { DefaultChannelPreferenceEntity } from '../../database/entities/default-channel-preference.entity';
import { UserChannelPreferenceEntity } from '../../database/entities/user-channel-preference.entity';
import { UserQuietHoursEntity } from '../../database/entities/user-quiet-hours.entity';
import { GlobalPolicyEntity } from '../../database/entities/global-policy.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      DefaultChannelPreferenceEntity,
      UserChannelPreferenceEntity,
      UserQuietHoursEntity,
      GlobalPolicyEntity,
    ]),
  ],
  controllers: [EvaluationController],
  providers: [EvaluationService, PreferencesRepository, PolicyRepository],
})
export class EvaluationModule {}
