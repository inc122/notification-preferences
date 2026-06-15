import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });

  // Используем pino-логгер вместо встроенного NestJS
  app.useLogger(app.get(Logger));

  // Глобальный ValidationPipe: автоматически валидирует все DTO
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,          // обрезает лишние поля
      forbidNonWhitelisted: true,
      transform: true,          // автоматически трансформирует типы
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  // Health check
  app.getHttpAdapter().get('/health', (_req: any, res: any) => {
    res.json({ status: 'ok' });
  });

  const port = process.env.PORT ?? 3000;
  await app.listen(port);

  app.get(Logger).log(`Server started on port ${port}`);
}

bootstrap();
