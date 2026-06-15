import { IsEnum, IsISO8601, IsString, MinLength } from 'class-validator';
import { CHANNELS, NOTIFICATION_TYPES, REGIONS } from '../../../domain/types';

export class EvaluateRequestDto {
  @IsString()
  @MinLength(1)
  userId!: string;

  @IsEnum(NOTIFICATION_TYPES)
  notificationType!: string;

  @IsEnum(CHANNELS)
  channel!: string;

  @IsEnum(REGIONS)
  region!: string;

  @IsISO8601({ strict: true })
  datetime!: string;
}
