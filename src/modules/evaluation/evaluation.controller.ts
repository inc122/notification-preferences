import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { EvaluationService } from './evaluation.service';
import { EvaluateRequestDto } from './dto/evaluate-request.dto';
import { EvaluationRequest } from '../../domain/types';

@Controller('evaluate')
export class EvaluationController {
  constructor(private readonly service: EvaluationService) {}

  /**
   * POST /evaluate
   * Проверяет, можно ли отправить уведомление.
   */
  @Post()
  @HttpCode(200)
  evaluate(@Body() dto: EvaluateRequestDto) {
    const request: EvaluationRequest = {
      userId: dto.userId,
      notificationType: dto.notificationType as any,
      channel: dto.channel as any,
      region: dto.region as any,
      datetime: dto.datetime,
    };
    return this.service.evaluate(request);
  }
}
