import { Body, Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
import { PreferencesService } from './preferences.service';
import { UpdatePreferencesDto } from './dto/update-preferences.dto';
import { UpdatePreferencesCommand } from '../../domain/types';

@Controller('users')
export class PreferencesController {
  constructor(private readonly service: PreferencesService) {}

  /**
   * GET /users/:id/preferences
   * Возвращает полные предпочтения пользователя.
   * Для нового пользователя — дефолтные значения и isNewUser=true.
   */
  @Get(':id/preferences')
  getPreferences(@Param('id') id: string) {
    return this.service.getPreferences(id);
  }

  /**
   * POST /users/:id/preferences
   * Обновляет предпочтения (идемпотентно).
   */
  @Post(':id/preferences')
  @HttpCode(200)
  updatePreferences(
    @Param('id') id: string,
    @Body() dto: UpdatePreferencesDto,
  ) {
    const command: UpdatePreferencesCommand = {
      channelPreferences: dto.channelPreferences?.map((cp) => ({
        notificationType: cp.notificationType as any,
        channel: cp.channel as any,
        enabled: cp.enabled,
      })),
      quietHours:
        dto.quietHours !== undefined
          ? dto.quietHours === null
            ? null
            : {
                startTime: dto.quietHours.startTime,
                endTime: dto.quietHours.endTime,
                timezone: dto.quietHours.timezone,
                affectedTypes: dto.quietHours.affectedTypes as any,
              }
          : undefined,
    };

    return this.service.updatePreferences(id, command);
  }
}
