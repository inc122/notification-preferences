import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsOptional,
  IsString,
  Matches,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { CHANNELS, NOTIFICATION_TYPES } from '../../../domain/types';

export class ChannelPreferenceDto {
  @IsEnum(NOTIFICATION_TYPES)
  notificationType!: string;

  @IsEnum(CHANNELS)
  channel!: string;

  @IsBoolean()
  enabled!: boolean;
}

export class QuietHoursDto {
  @IsString()
  @Matches(/^\d{2}:\d{2}$/, { message: 'startTime must be HH:mm' })
  startTime!: string;

  @IsString()
  @Matches(/^\d{2}:\d{2}$/, { message: 'endTime must be HH:mm' })
  endTime!: string;

  @IsString()
  timezone!: string;

  @IsOptional()
  @IsArray()
  @IsEnum(NOTIFICATION_TYPES, { each: true })
  affectedTypes?: string[];
}

export class UpdatePreferencesDto {
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ChannelPreferenceDto)
  channelPreferences?: ChannelPreferenceDto[];

  /**
   * Передайте null чтобы удалить тихие часы.
   * Не передавайте поле вообще, чтобы не трогать тихие часы.
   */
  @IsOptional()
  @ValidateNested()
  @Type(() => QuietHoursDto)
  quietHours?: QuietHoursDto | null;
}
