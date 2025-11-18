import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn } from "typeorm"

@Entity("leads")
export class Lead {
  @PrimaryGeneratedColumn()
  id: number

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

  @CreateDateColumn()
  createdAt: Date
}
