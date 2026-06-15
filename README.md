# Notification Preferences Service

Единый источник истины для пользовательских настроек уведомлений. Отвечает на вопрос: *«Можно ли отправить это уведомление пользователю прямо сейчас?»*

**Стек:** NestJS · TypeORM · PostgreSQL · TypeScript

---

## Быстрый старт

### Требования
- Node.js ≥ 20
- Docker + Docker Compose

### 1. Запустить PostgreSQL

```bash
docker-compose up postgres -d
```

Для тестов также запустить тестовую БД:

```bash
docker-compose up postgres_test -d
```

### 2. Установить зависимости

```bash
npm install
```

### 3. Запустить сервер

```bash
npm run start:dev        # разработка (hot-reload)
npm run build && npm start  # продакшн
```

Миграции применяются автоматически при старте (`migrationsRun: true` в DatabaseModule).

Сервер запускается на `http://localhost:3000`.

### 4. Или запустить всё через Docker

```bash
docker-compose up --build
```

### Ручное управление миграциями

```bash
npm run db:migrate          # применить ожидающие миграции
npm run db:migrate:revert   # откатить последнюю миграцию
```

---

## Запуск тестов

### Юнит-тесты (без БД)

```bash
npm run test:unit
```

### Интеграционные тесты (требуется контейнер `postgres_test`)

```bash
docker-compose up postgres_test -d
TEST_DATABASE_URL=postgresql://postgres:postgres@localhost:5433/notification_preferences_test \
  npm run test:integration
```

### Все тесты

```bash
docker-compose up postgres_test -d
TEST_DATABASE_URL=postgresql://postgres:postgres@localhost:5433/notification_preferences_test \
  npm test
```

---

## API

### `GET /users/:id/preferences`

Возвращает итоговые настройки пользователя. Новые пользователи получают дефолтные значения платформы.

```json
{
  "userId": "user-1",
  "isNewUser": true,
  "channels": [
    { "notificationType": "transactional_email", "channel": "email", "enabled": true },
    { "notificationType": "marketing_email",     "channel": "email", "enabled": false }
  ],
  "quietHours": null,
  "updatedAt": "1970-01-01T00:00:00.000Z"
}
```

### `POST /users/:id/preferences`

Обновить настройки (идемпотентно). Все поля опциональны.

```json
{
  "channelPreferences": [
    { "notificationType": "marketing_email", "channel": "email", "enabled": false }
  ],
  "quietHours": {
    "startTime": "22:00",
    "endTime": "08:00",
    "timezone": "Europe/Berlin"
  }
}
```

Передать `"quietHours": null` — удалить тихие часы.

### `POST /evaluate`

Проверить, можно ли отправить уведомление прямо сейчас.

```json
{
  "userId": "user-1",
  "notificationType": "marketing_email",
  "channel": "email",
  "region": "EU",
  "datetime": "2026-05-21T21:30:00Z"
}
```

Ответ:

```json
{
  "decision": "deny",
  "reason": "blocked_by_global_policy"
}
```

Возможные значения `reason`: `allowed`, `blocked_by_global_policy`, `blocked_by_user_preference`, `blocked_by_quiet_hours`, `user_not_found`.

### `POST /admin/policies`

Создать или обновить глобальную политику (upsert, идемпотентно).

```json
{
  "notificationType": "marketing_sms",
  "channel": "sms",
  "region": "EU",
  "enabled": false,
  "reason": "GDPR compliance"
}
```

### `GET /admin/policies`

Получить список всех глобальных политик.

### `GET /health`

Проверка работоспособности. Возвращает `{ "status": "ok" }`.

---

## Архитектура

```
src/
  domain/                     Чистый домен — без зависимостей от фреймворка
    types.ts                  Перечисления и интерфейсы (NotificationType, Channel, Region…)
    defaults.ts               Дефолтные настройки для новых пользователей (in-memory fallback)
    rules.ts                  Чистый движок вычисления решений

  database/                   Слой доступа к данным
    database.module.ts        Глобальный TypeORM-модуль (migrationsRun: true)
    data-source.ts            TypeORM DataSource для CLI
    entities/
      default-channel-preference.entity.ts
      user-channel-preference.entity.ts
      user-quiet-hours.entity.ts
      global-policy.entity.ts
    migrations/
      1700000000000-InitialSchema.ts   Таблицы + начальные данные
    repositories/
      preferences.repository.ts
      policy.repository.ts

  modules/
    preferences/              GET + POST /users/:id/preferences
      dto/update-preferences.dto.ts
      preferences.controller.ts
      preferences.service.ts
      preferences.module.ts
    evaluation/               POST /evaluate
      dto/evaluate-request.dto.ts
      evaluation.controller.ts
      evaluation.service.ts
      evaluation.module.ts
    policies/                 GET + POST /admin/policies
      dto/upsert-policy.dto.ts
      policies.controller.ts
      policies.service.ts
      policies.module.ts

  app.module.ts
  main.ts

tests/
  unit/             Юнит-тесты — без I/O
  integration/      HTTP-тесты против реальной БД
```

### Ключевые архитектурные решения

**Слоистая архитектура.** Доменная логика (`rules.ts`) не зависит от фреймворка и БД — принимает простые значения, возвращает простые объекты.

**Порядок приоритетов при вычислении.** Первый запрет побеждает: `global_policy` → `user_preference` → `quiet_hours` → `allow`. Глобальные политики имеют наивысший приоритет и не могут быть переопределены пользователем.

**Дефолты через мёрж, не копирование.** В БД хранятся только переопределения пользователя. При чтении дефолты из `default_channel_preferences` (заполняется миграцией) накладываются пользовательские строки поверх. Если таблица пуста — fallback на in-memory массив `DEFAULT_CHANNEL_PREFERENCES`.

**Идемпотентность через upsert.** Все записи используют `repo.upsert()` с `conflictPaths`. Повторная отправка одной и той же команды безопасна.

**Тихие часы через полночь.** `rules.ts` корректно обрабатывает ночные окна (например, 22:00–08:00), определяя случай когда `startTime > endTime`.

**Транзакции для составных обновлений.** Если `POST /users/:id/preferences` обновляет и channel prefs, и quiet hours — оба запроса выполняются в одной `DataSource.transaction()`.

**Валидация через class-validator.** Все входящие DTO проверяются глобальным `ValidationPipe` (whitelist + forbidNonWhitelisted + transform).

---

## Что добавить для продакшна

1. **Аутентификация и авторизация.** JWT-гард на `/admin/policies`; проверка, что JWT `sub` совпадает с `:id` на пользовательских маршрутах.
2. **Кеширование.** Redis с коротким TTL на `getPreferences` и `getRelevantPolicies`; инвалидация при записи.
3. **Rate limiting.** На `/evaluate` — вызывается при каждой попытке отправки уведомления.
4. **Пагинация.** На `GET /admin/policies` при большом количестве политик.
5. **OpenAPI-спецификация.** Автогенерация из DTO через `@nestjs/swagger`.
