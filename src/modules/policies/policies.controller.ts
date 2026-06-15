import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { PoliciesService } from './policies.service';
import { UpsertPolicyDto } from './dto/upsert-policy.dto';

@Controller('admin/policies')
export class PoliciesController {
  constructor(private readonly service: PoliciesService) {}

  /** GET /admin/policies */
  @Get()
  getAllPolicies() {
    return this.service.getAllPolicies();
  }

  /** POST /admin/policies — upsert (идемпотентно) */
  @Post()
  @HttpCode(201)
  upsertPolicy(@Body() dto: UpsertPolicyDto) {
    return this.service.upsertPolicy(
      dto.notificationType as any,
      dto.channel as any,
      dto.region as any,
      dto.enabled,
      dto.reason,
    );
  }
}
