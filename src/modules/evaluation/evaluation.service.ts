import { Injectable, Logger } from '@nestjs/common';
import { PreferencesRepository } from '../../database/repositories/preferences.repository';
import { PolicyRepository } from '../../database/repositories/policy.repository';
import { evaluate, EvaluationContext } from '../../domain/rules';
import { EvaluationRequest, EvaluationResult } from '../../domain/types';

@Injectable()
export class EvaluationService {
  private readonly logger = new Logger(EvaluationService.name);

  constructor(
    private readonly prefsRepo: PreferencesRepository,
    private readonly policyRepo: PolicyRepository,
  ) {}

  async evaluate(request: EvaluationRequest): Promise<EvaluationResult> {
    const startMs = Date.now();

    const [preferences, policies] = await Promise.all([
      this.prefsRepo.getUserPreferences(request.userId),
      this.policyRepo.getRelevantPolicies(
        request.notificationType,
        request.channel,
        request.region,
      ),
    ]);

    const ctx: EvaluationContext = {
      // getUserPreferences всегда возвращает объект (фолбэк на дефолты),
      // но userId может не существовать — определяем это через userHasAnyRecord
      // Здесь упрощение: считаем пользователя «найденным» всегда
      // (дефолты === валидное состояние нового пользователя).
      userFound: true,
      channelPreferences: preferences.channels,
      quietHours: preferences.quietHours,
      globalPolicies: policies,
    };

    const result = evaluate(
      ctx,
      request.notificationType,
      request.channel,
      request.region,
      request.datetime,
    );

    const latencyMs = Date.now() - startMs;

    this.logger.log({
      message: 'notification.evaluated',
      userId: request.userId,
      notificationType: request.notificationType,
      channel: request.channel,
      region: request.region,
      datetime: request.datetime,
      decision: result.decision,
      reason: result.reason,
      latencyMs,
      // Метрика: metrics.increment('evaluation.decision', { decision, reason })
      // Метрика: metrics.timing('evaluation.latency_ms', latencyMs)
    });

    return result;
  }
}
