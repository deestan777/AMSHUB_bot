import { Injectable } from "@nestjs/common"
import { InjectRepository } from "@nestjs/typeorm"
import { Repository } from "typeorm"
import { ChatMessage } from "./entities/chat-message.entity"
import { ChatRoomState } from "./entities/chat-room-state.entity"
import { UserRole } from "../users/entities/user.entity"

export type ChatUserSnapshot = {
  id: number
  email: string
  name: string | null
  role: UserRole
  avatarUrl: string | null
}

export type ChatMessageDto = {
  id: number
  senderId: number | null
  senderName: string | null
  senderRole: string | null
  senderAvatar: string | null
  body: string
  kind: string
  createdAt: string
  deleted: boolean
}

const ROOM = "global"
const HISTORY_LIMIT = 150

@Injectable()
export class ChatService {
  constructor(
    @InjectRepository(ChatMessage)
    private readonly msgRepo: Repository<ChatMessage>,
    @InjectRepository(ChatRoomState)
    private readonly roomRepo: Repository<ChatRoomState>,
  ) {}

  private toDto(m: ChatMessage): ChatMessageDto {
    const deleted = !!m.deletedAt
    return {
      id: m.id,
      senderId: m.senderId,
      senderName: m.senderName,
      senderRole: m.senderRole,
      senderAvatar: m.senderAvatar,
      body: deleted ? "" : m.body,
      kind: m.kind,
      createdAt: m.createdAt.toISOString(),
      deleted,
    }
  }

  async getOrCreateRoomState(): Promise<ChatRoomState> {
    let row = await this.roomRepo.findOne({ where: { roomId: ROOM } })
    if (!row) {
      row = this.roomRepo.create({ roomId: ROOM, readOnlyUntil: null })
      await this.roomRepo.save(row)
    }
    return row
  }

  async getInitialPayload(): Promise<{
    readOnlyUntil: string | null
    messages: ChatMessageDto[]
  }> {
    const state = await this.getOrCreateRoomState()
    const rows = await this.msgRepo.find({
      where: { roomId: ROOM },
      order: { createdAt: "DESC" },
      take: HISTORY_LIMIT,
    })
    rows.reverse()
    return {
      readOnlyUntil: state.readOnlyUntil
        ? state.readOnlyUntil.toISOString()
        : null,
      messages: rows.map((m) => this.toDto(m)),
    }
  }

  isReadOnlyActive(readOnlyUntil: Date | null): boolean {
    if (!readOnlyUntil) return false
    return readOnlyUntil.getTime() > Date.now()
  }

  async assertCanPost(
    user: ChatUserSnapshot,
  ): Promise<{ ok: true } | { ok: false; reason: string }> {
    const state = await this.getOrCreateRoomState()
    if (
      this.isReadOnlyActive(state.readOnlyUntil) &&
      user.role !== UserRole.ADMIN
    ) {
      return { ok: false, reason: "read_only" }
    }
    return { ok: true }
  }

  async saveUserMessage(
    user: ChatUserSnapshot,
    text: string,
  ): Promise<ChatMessageDto> {
    const m = this.msgRepo.create({
      roomId: ROOM,
      senderId: user.id,
      senderName: user.name || user.email,
      senderRole: user.role,
      senderAvatar: user.avatarUrl,
      body: text,
      kind: "user",
      deletedAt: null,
    })
    const saved = await this.msgRepo.save(m)
    return this.toDto(saved)
  }

  async saveSystemMessage(body: string): Promise<ChatMessageDto> {
    const m = this.msgRepo.create({
      roomId: ROOM,
      senderId: null,
      senderName: null,
      senderRole: null,
      senderAvatar: null,
      body,
      kind: "system",
      deletedAt: null,
    })
    const saved = await this.msgRepo.save(m)
    return this.toDto(saved)
  }

  /** Тіло — JSON з ключем i18n для клієнта (`_i18n` + `p`). */
  async saveSystemI18nMessage(
    i18nKey: string,
    params: Record<string, string | number>,
  ): Promise<ChatMessageDto> {
    const body = JSON.stringify({ _i18n: i18nKey, p: params })
    return this.saveSystemMessage(body)
  }

  async softDeleteMessage(id: number): Promise<boolean> {
    const m = await this.msgRepo.findOne({ where: { id, roomId: ROOM } })
    if (!m || m.deletedAt || m.kind !== "user") {
      return false
    }
    m.deletedAt = new Date()
    await this.msgRepo.save(m)
    return true
  }

  async setReadOnlyUntil(until: Date | null): Promise<string | null> {
    const state = await this.getOrCreateRoomState()
    state.readOnlyUntil = until
    await this.roomRepo.save(state)
    return until ? until.toISOString() : null
  }

  async getReadOnlyUntilIso(): Promise<string | null> {
    const state = await this.getOrCreateRoomState()
    return state.readOnlyUntil ? state.readOnlyUntil.toISOString() : null
  }

  /** Публічні повідомлення користувача в глобальному чаті (для картки профілю) */
  async findRecentByUserId(userId: number, take = 20): Promise<ChatMessageDto[]> {
    const rows = await this.msgRepo.find({
      where: { roomId: ROOM, senderId: userId, kind: "user" as const },
      order: { createdAt: "DESC" },
      take,
    })
    rows.reverse()
    return rows.map((m) => this.toDto(m))
  }
}
