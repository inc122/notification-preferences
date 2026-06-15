import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PoliciesController } from './policies.controller';
import { PoliciesService } from './policies.service';
import { PolicyRepository } from '../../database/repositories/policy.repository';
import { GlobalPolicyEntity } from '../../database/entities/global-policy.entity';

@Module({
  imports: [TypeOrmModule.forFeature([GlobalPolicyEntity])],
  controllers: [PoliciesController],
  providers: [PoliciesService, PolicyRepository],
  exports: [PolicyRepository],
})
export class PoliciesModule {}
