import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';

@Entity('global_policies')
@Index(['notificationType', 'channel', 'region'], { unique: true })
export class GlobalPolicyEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'notification_type' })
  notificationType!: string;

  @Column()
  channel!: string;

  @Column()
  region!: string;

  /** false = комбинация заблокирована в данном регионе */
  @Column({ default: false })
  enabled!: boolean;

  @Column({ default: '' })
  reason!: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
