import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1700000000000 implements MigrationInterface {
  name = 'InitialSchema1700000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS default_channel_preferences (
        notification_type  TEXT        NOT NULL,
        channel            TEXT        NOT NULL,
        enabled            BOOLEAN     NOT NULL DEFAULT TRUE,
        updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        PRIMARY KEY (notification_type, channel),
        CHECK (notification_type IN (
          'transactional_email','marketing_email',
          'transactional_sms','marketing_sms',
          'transactional_push','marketing_push'
        )),
        CHECK (channel IN ('email','sms','push'))
      )
    `);

    await queryRunner.query(`
      INSERT INTO default_channel_preferences (notification_type, channel, enabled) VALUES
        ('transactional_email', 'email', TRUE),
        ('marketing_email',     'email', FALSE),
        ('transactional_sms',   'sms',   TRUE),
        ('marketing_sms',       'sms',   FALSE),
        ('transactional_push',  'push',  TRUE),
        ('marketing_push',      'push',  FALSE)
      ON CONFLICT (notification_type, channel) DO UPDATE
        SET enabled    = EXCLUDED.enabled,
            updated_at = NOW()
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS user_channel_preferences (
        user_id            TEXT        NOT NULL,
        notification_type  TEXT        NOT NULL,
        channel            TEXT        NOT NULL,
        enabled            BOOLEAN     NOT NULL,
        updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        PRIMARY KEY (user_id, notification_type, channel),
        CHECK (notification_type IN (
          'transactional_email','marketing_email',
          'transactional_sms','marketing_sms',
          'transactional_push','marketing_push'
        )),
        CHECK (channel IN ('email','sms','push'))
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS user_quiet_hours (
        user_id        TEXT        NOT NULL PRIMARY KEY,
        start_time     TEXT        NOT NULL,
        end_time       TEXT        NOT NULL,
        timezone       TEXT        NOT NULL,
        affected_types JSONB,
        updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS global_policies (
        id                 UUID        NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
        notification_type  TEXT        NOT NULL,
        channel            TEXT        NOT NULL,
        region             TEXT        NOT NULL,
        enabled            BOOLEAN     NOT NULL DEFAULT FALSE,
        reason             TEXT        NOT NULL DEFAULT '',
        created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        CHECK (notification_type IN (
          'transactional_email','marketing_email',
          'transactional_sms','marketing_sms',
          'transactional_push','marketing_push'
        )),
        CHECK (channel IN ('email','sms','push')),
        CHECK (region IN ('EU','US','APAC','LATAM','GLOBAL'))
      )
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS uidx_global_policies_type_channel_region
        ON global_policies (notification_type, channel, region)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS uidx_global_policies_type_channel_region`);
    await queryRunner.query(`DROP TABLE IF EXISTS global_policies`);
    await queryRunner.query(`DROP TABLE IF EXISTS user_quiet_hours`);
    await queryRunner.query(`DROP TABLE IF EXISTS user_channel_preferences`);
    await queryRunner.query(`DROP TABLE IF EXISTS default_channel_preferences`);
  }
}
