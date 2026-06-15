import { Column, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';

@Entity('default_channel_preferences')
export class DefaultChannelPreferenceEntity {
  @PrimaryColumn({ name: 'notification_type' })
  notificationType!: string;

  @PrimaryColumn()
  channel!: string;

  @Column()
  enabled!: boolean;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
