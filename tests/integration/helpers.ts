import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Pool } from 'pg';
import fs from 'fs';
import path from 'path';
import { AppModule } from '../../src/app.module';

export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  'postgresql://postgres:postgres@localhost:5433/notification_preferences_test';

// Переопределяем DATABASE_URL до инициализации модуля
process.env.DATABASE_URL = TEST_DATABASE_URL;

let app: INestApplication;
let pool: Pool;

export async function createTestApp(): Promise<INestApplication> {
  const moduleFixture: TestingModule = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();

  app = moduleFixture.createNestApplication();
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );
  app.getHttpAdapter().get('/health', (_req: any, res: any) => res.json({ status: 'ok' }));

  await app.init();
  return app;
}

export function getTestPool(): Pool {
  if (!pool) {
    pool = new Pool({ connectionString: TEST_DATABASE_URL });
  }
  return pool;
}

export async function runMigrations(): Promise<void> {
  const db = getTestPool();
  const migrationsDir = path.resolve(__dirname, '../../db/migrations');
  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  for (const file of files) {
    const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf-8');
    await db.query(sql);
  }
}

export async function clearUserData(): Promise<void> {
  const db = getTestPool();
  await db.query('DELETE FROM user_channel_preferences');
  await db.query('DELETE FROM user_quiet_hours');
  await db.query('DELETE FROM global_policies');
}

export async function closeAll(): Promise<void> {
  if (app) await app.close();
  if (pool) await pool.end();
}
