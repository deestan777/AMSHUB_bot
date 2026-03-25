import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm'

@Entity('fb_pixels')
export class FbPixel {
  @PrimaryGeneratedColumn()
  id: number

  @Column({ type: 'varchar', length: 255 })
  pixel_id: string

  @Column({ type: 'varchar', length: 255 })
  access_token: string

  /** Власник у AMS (users.id); null — «спадщина», бачить лише адмін */
  @Column({ name: 'owner_id', type: 'int', nullable: true })
  ownerId: number | null

  @CreateDateColumn()
  created_at: Date

  @UpdateDateColumn()
  updated_at: Date
}
