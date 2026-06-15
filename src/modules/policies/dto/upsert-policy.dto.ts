import { IsBoolean, IsEnum, IsString, MinLength } from 'class-validator';
import { CHANNELS, NOTIFICATION_TYPES, REGIONS } from '../../../domain/types';

export class UpsertPolicyDto {
  @IsEnum(NOTIFICATION_TYPES)
  notificationType!: string;

  @IsEnum(CHANNELS)
  channel!: string;

  @IsEnum(REGIONS)
  region!: string;

  @IsBoolean()
  enabled!: boolean;

  @IsString()
  @MinLength(1)
  reason!: string;
}
