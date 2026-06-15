import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DefaultChannelPreferenceEntity } from './entities/default-channel-preference.entity';
import { UserChannelPreferenceEntity } from './entities/user-channel-preference.entity';
import { UserQuietHoursEntity } from './entities/user-quiet-hours.entity';
import { GlobalPolicyEntity } from './entities/global-policy.entity';
import { InitialSchema1700000000000 } from './migrations/1700000000000-InitialSchema';

export const ENTITIES = [
  DefaultChannelPreferenceEntity,
  UserChannelPreferenceEntity,
  UserQuietHoursEntity,
  GlobalPolicyEntity,
];

@Global()
@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres' as const,
        url: config.get<string>('DATABASE_URL'),
        entities: ENTITIES,
        migrations: [InitialSchema1700000000000],
        migrationsTableName: 'typeorm_migrations',
        migrationsRun: true,   // автозапуск миграций при старте приложения
        synchronize: false,    // никогда не включать в продакшене
        logging:
          config.get<string>('NODE_ENV') !== 'production'
            ? (['error'] as const)
            : (['error'] as const),
      }),
    }),
  ],
  exports: [TypeOrmModule],
})
export class DatabaseModule {}
