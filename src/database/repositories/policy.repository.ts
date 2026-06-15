import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Channel, GlobalPolicy, NotificationType, Region } from '../../domain/types';
import { GlobalPolicyEntity } from '../entities/global-policy.entity';

@Injectable()
export class PolicyRepository {
  constructor(
    @InjectRepository(GlobalPolicyEntity)
    private readonly policyRepo: Repository<GlobalPolicyEntity>,
  ) {}

  /**
   * Политики, релевантные для конкретного (тип × канал × регион).
   * Включает политики с region = GLOBAL.
   *
   * Массив в where — это OR: TypeORM генерирует
   * WHERE (... AND region = :region) OR (... AND region = 'GLOBAL')
   */
  async getRelevantPolicies(
    notificationType: NotificationType,
    channel: Channel,
    region: Region,
  ): Promise<GlobalPolicy[]> {
    const rows = await this.policyRepo.find({
      where: [
        { notificationType, channel, region },
        { notificationType, channel, region: 'GLOBAL' as Region },
      ],
    });

    return rows.map(this.toGlobalPolicy);
  }

  async getAllPolicies(): Promise<GlobalPolicy[]> {
    const rows = await this.policyRepo.find({
      order: { notificationType: 'ASC', channel: 'ASC', region: 'ASC' },
    });
    return rows.map(this.toGlobalPolicy);
  }

  /**
   * Upsert политики (идемпотентно).
   * enabled=false → блокировка; enabled=true → разблокировка.
   */
  async upsertPolicy(
    notificationType: NotificationType,
    channel: Channel,
    region: Region,
    enabled: boolean,
    reason: string,
  ): Promise<GlobalPolicy> {
    await this.policyRepo.upsert(
      { notificationType, channel, region, enabled, reason },
      {
        conflictPaths: ['notificationType', 'channel', 'region'],
        skipUpdateIfNoValuesChanged: true,
      },
    );

    const row = await this.policyRepo.findOneOrFail({
      where: { notificationType, channel, region },
    });

    return this.toGlobalPolicy(row);
  }

  private toGlobalPolicy(row: GlobalPolicyEntity): GlobalPolicy {
    return {
      id: row.id,
      notificationType: row.notificationType as NotificationType,
      channel: row.channel as Channel,
      region: row.region as Region,
      enabled: row.enabled,
      reason: row.reason,
      createdAt: row.createdAt,
    };
  }
}
