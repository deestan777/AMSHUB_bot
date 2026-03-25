import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
} from "typeorm"

@Entity("google_mp_logs")
export class GoogleMpLog {
  @PrimaryGeneratedColumn()
  id: number

  @Column({ type: "varchar", length: 32 })
  measurement_id: string

  @Column({ type: "varchar", length: 64 })
  event_name: string

  @Column({ type: "varchar", length: 256, nullable: true })
  client_id: string | null

  @Column({ type: "varchar", length: 256, nullable: true })
  user_id: string | null

  @Column({ type: "jsonb", nullable: true })
  request_body: Record<string, unknown> | null

  @Column({ type: "int" })
  response_status: number

  @Column({ type: "text", nullable: true })
  response_body: string | null

  @Column({ type: "boolean", default: false })
  ok: boolean

  /** Власник стріму в AMS (users.id), не плутати з user_id GA4 */
  @Column({ name: "owner_id", type: "int", nullable: true })
  ownerId: number | null

  @CreateDateColumn()
  created_at: Date
}
