import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
} from "typeorm"

export type ChatMessageKind = "user" | "system"

@Entity("chat_messages")
@Index(["roomId", "createdAt"])
export class ChatMessage {
  @PrimaryGeneratedColumn()
  id: number

  @Column({ type: "varchar", length: 64, default: "global" })
  roomId: string

  @Column({ type: "int", nullable: true })
  senderId: number | null

  @Column({ type: "varchar", length: 256, nullable: true })
  senderName: string | null

  @Column({ type: "varchar", length: 32, nullable: true })
  senderRole: string | null

  @Column({ type: "varchar", length: 512, nullable: true })
  senderAvatar: string | null

  @Column({ type: "text" })
  body: string

  @Column({ type: "varchar", length: 16, default: "user" })
  kind: ChatMessageKind

  @Column({ type: "timestamp", nullable: true })
  deletedAt: Date | null

  @CreateDateColumn()
  createdAt: Date
}
