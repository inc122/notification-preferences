import { Column, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';
import { NotificationType } from '../../domain/types';

@Entity('user_quiet_hours')
export class UserQuietHoursEntity {
  @PrimaryColumn({ name: 'user_id' })
  userId!: string;

  /** HH:mm, 24-часовой формат */
  @Column({ name: 'start_time' })
  startTime!: string;

  /** HH:mm, 24-часовой формат */
  @Column({ name: 'end_time' })
  endTime!: string;

  /** IANA timezone, напр. "Europe/Berlin" */
  @Column()
  timezone!: string;

  /**
   * Типы уведомлений, к которым применяются тихие часы.
   * null = применяются ко всем маркетинговым типам (дефолт).
   */
  @Column({ name: 'affected_types', type: 'jsonb', nullable: true })
  affectedTypes!: NotificationType[] | null;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
