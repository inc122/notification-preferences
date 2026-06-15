import { Injectable } from '@nestjs/common';
import { PolicyRepository } from '../../database/repositories/policy.repository';
import { Channel, GlobalPolicy, NotificationType, Region } from '../../domain/types';

@Injectable()
export class PoliciesService {
  constructor(private readonly repo: PolicyRepository) {}

  getAllPolicies(): Promise<GlobalPolicy[]> {
    return this.repo.getAllPolicies();
  }

  upsertPolicy(
    notificationType: NotificationType,
    channel: Channel,
    region: Region,
    enabled: boolean,
    reason: string,
  ): Promise<GlobalPolicy> {
    return this.repo.upsertPolicy(notificationType, channel, region, enabled, reason);
  }
}
