import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from "typeorm"

@Entity("google_ga_streams")
export class GoogleGaStream {
  @PrimaryGeneratedColumn()
  id: number

  @Column({ type: "varchar", length: 32, unique: true })
  measurement_id: string

  @Column({ type: "varchar", length: 512 })
  api_secret: string

  @Column({ type: "varchar", length: 255, nullable: true })
  label: string

  /** Власник у AMS (users.id); null — спадщина */
  @Column({ name: "owner_id", type: "int", nullable: true })
  ownerId: number | null

  @CreateDateColumn()
  created_at: Date

  @UpdateDateColumn()
  updated_at: Date
}
