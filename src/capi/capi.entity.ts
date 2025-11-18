import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm'

@Entity('capi_events')
export class CapiEvent {
  @PrimaryGeneratedColumn()
  id: number

  @Column({ nullable: true })
  pixel_id: string

  @Column({ nullable: true })
  click_id: string

  @Column({ nullable: true })
  event_id: string

  @Column({ nullable: true })
  event_name: string

  @Column({ nullable: true })
  source_url: string

  @Column('jsonb', { nullable: true })
  user: any

  @Column({ nullable: true })
  forward_http_code: number

  @Column('text', { nullable: true })
  forward_response: string

  @Column('text', { nullable: true })
  error: string

  @CreateDateColumn()
  created_at: Date

  @UpdateDateColumn()
  updated_at: Date
}
