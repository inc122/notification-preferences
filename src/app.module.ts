import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { LoggerModule } from 'nestjs-pino';
import { DatabaseModule } from './database/database.module';
import { PreferencesModule } from './modules/preferences/preferences.module';
import { EvaluationModule } from './modules/evaluation/evaluation.module';
import { PoliciesModule } from './modules/policies/policies.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),

    LoggerModule.forRoot({
      pinoHttp: {
        level: process.env.LOG_LEVEL ?? 'info',
        transport:
          process.env.NODE_ENV !== 'production'
            ? { target: 'pino-pretty', options: { colorize: true, translateTime: 'SYS:standard' } }
            : undefined,
        autoLogging: { ignore: (req) => req.url === '/health' },
        serializers: {
          req: (req) => ({ method: req.method, url: req.url }),
          res: (res) => ({ statusCode: res.statusCode }),
        },
      },
    }),

    DatabaseModule,      // глобальный: регистрирует TypeORM DataSource + авто-миграции
    PreferencesModule,
    EvaluationModule,
    PoliciesModule,
  ],
})
export class AppModule {}
