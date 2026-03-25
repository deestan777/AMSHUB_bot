import { Entity, PrimaryColumn, Column } from "typeorm"

@Entity("chat_room_state")
export class ChatRoomState {
  @PrimaryColumn({ type: "varchar", length: 64, default: "global" })
  roomId: string

  @Column({ type: "timestamp", nullable: true })
  readOnlyUntil: Date | null
}
