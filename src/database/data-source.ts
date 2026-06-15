/**
 * DataSource для TypeORM CLI.
 * Используется командами:
 *   npm run db:migrate
 *   npm run db:migrate:revert
 *   npm run db:migrate:generate
 */
import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { DefaultChannelPreferenceEntity } from './entities/default-channel-preference.entity';
import { UserChannelPreferenceEntity } from './entities/user-channel-preference.entity';
import { UserQuietHoursEntity } from './entities/user-quiet-hours.entity';
import { GlobalPolicyEntity } from './entities/global-policy.entity';
import { InitialSchema1700000000000 } from './migrations/1700000000000-InitialSchema';

export default new DataSource({
  type: 'postgres',
  url:
    process.env.DATABASE_URL ??
    'postgresql://postgres:postgres@localhost:5432/notification_preferences',
  entities: [
    DefaultChannelPreferenceEntity,
    UserChannelPreferenceEntity,
    UserQuietHoursEntity,
    GlobalPolicyEntity,
  ],
  migrations: [InitialSchema1700000000000],
  migrationsTableName: 'typeorm_migrations',
  synchronize: false,
  logging: ['error'],
});
