import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
} from 'typeorm'

@Entity('fb_logs_archive')
export class FbLogArchive {
  @PrimaryGeneratedColumn()
  id: number

  @Column({ type: 'varchar', length: 100, nullable: true })
  click_id: string

  @Column({ type: 'varchar', length: 255 })
  pixel_id: string

  @Column({ type: 'varchar', length: 255 })
  event_name: string

  @Column({ type: 'varchar', length: 255, nullable: true })
  source_url: string

  @Column({ type: 'jsonb', nullable: true })
  request_body: any

  @Column({ type: 'jsonb', nullable: true })
  fb_request_body: any

  @Column({ type: 'jsonb', nullable: true })
  fb_response_body: any

  @Column({ name: 'owner_id', type: 'int', nullable: true })
  ownerId: number | null

  @Column({ type: 'timestamp' })
  created_at: Date

  @CreateDateColumn()
  archived_at: Date
}
