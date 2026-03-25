import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from "typeorm"
import { User } from "../../users/entities/user.entity"

export enum LeadStatus {
  NEW = "new",
  CONTACTED = "contacted",
  QUALIFIED = "qualified",
  LOST = "lost",
  SPAM = "spam",
}

@Entity("leads")
export class Lead {
  @PrimaryGeneratedColumn()
  id: number

  /** Баєр (users.id), якщо лід з персональним x-api-key */
  @ManyToOne(() => User, { nullable: true, onDelete: "SET NULL" })
  @JoinColumn({ name: "owner_id" })
  owner: User | null

  @Column({ type: "varchar", nullable: true })
  fullName: string

  @Column({ type: "varchar", nullable: true })
  email: string

  @Column({ type: "varchar", nullable: true })
  phone: string

  @Column({ type: "varchar", nullable: true })
  ipAddress: string

  @Column({ type: "varchar", nullable: true })
  domain: string

  @Column({ type: "jsonb", nullable: true })
  additionalData: Record<string, any>

  @Column({
    type: "varchar",
    length: 32,
    default: LeadStatus.NEW,
  })
  status: LeadStatus | string

  @Column({ type: "text", nullable: true })
  notes: string | null

  /** ISO2 країни (для карти / аналітики), з гео або телефону ліда */
  @Column({ name: "country_iso2", type: "varchar", length: 2, nullable: true })
  countryIso2: string | null

  @CreateDateColumn()
  createdAt: Date
}
