import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from "@nestjs/websockets"
import { JwtService } from "@nestjs/jwt"
import { Server, Socket } from "socket.io"
import { Logger } from "@nestjs/common"
import { ChatService, ChatUserSnapshot } from "./chat.service"
import { UsersService } from "../users/users.service"
import { UserRole } from "../users/entities/user.entity"

const READONLY_MINUTES = new Set([5, 10, 15, 30, 60])

@WebSocketGateway({
  cors: { origin: "*", credentials: true },
  transports: ["websocket", "polling"],
})
export class ChatGateway implements OnGatewayConnection {
  @WebSocketServer()
  server: Server

  private readonly log = new Logger(ChatGateway.name)

  constructor(
    private readonly chatService: ChatService,
    private readonly jwtService: JwtService,
    private readonly usersService: UsersService,
  ) {}

  private extractToken(client: Socket): string | null {
    const a = client.handshake.auth as { token?: string } | undefined
    if (a?.token && typeof a.token === "string") {
      return a.token.replace(/^Bearer\s+/i, "").trim()
    }
    const h = client.handshake.headers.authorization
    if (h && typeof h === "string") {
      return h.replace(/^Bearer\s+/i, "").trim()
    }
    const q = client.handshake.query?.token
    if (typeof q === "string" && q) {
      return q.replace(/^Bearer\s+/i, "").trim()
    }
    return null
  }

  private async authenticate(client: Socket): Promise<ChatUserSnapshot | null> {
    const token = this.extractToken(client)
    if (!token) {
      return null
    }
    try {
      const payload = this.jwtService.verify<{ sub: number }>(token)
      const user = await this.usersService.findById(payload.sub)
      return {
        id: user.id,
        email: user.email,
        name: user.name ?? null,
        role: user.role,
        avatarUrl: user.avatarUrl ?? null,
      }
    } catch {
      return null
    }
  }

  async handleConnection(client: Socket) {
    const u = await this.authenticate(client)
    if (!u) {
      this.log.warn("Chat connection rejected: invalid token")
      client.disconnect(true)
      return
    }
    ;(client.data as { user?: ChatUserSnapshot }).user = u
    void this.usersService.touchLastSeen(u.id)
    try {
      const init = await this.chatService.getInitialPayload()
      client.emit("chat:init", init)
    } catch (e) {
      this.log.error(e)
      client.disconnect(true)
    }
  }

  @SubscribeMessage("chat:send")
  async onSend(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { text?: string },
  ) {
    const u = (client.data as { user?: ChatUserSnapshot }).user
    if (!u) {
      return { error: "unauthorized" }
    }
    const text = String(body?.text ?? "")
      .trim()
      .slice(0, 2000)
    if (!text) {
      return { error: "empty" }
    }
    const gate = await this.chatService.assertCanPost(u)
    if (gate.ok === false) {
      return { error: gate.reason }
    }
    try {
      const msg = await this.chatService.saveUserMessage(u, text)
      this.server.emit("chat:message", msg)
      return { ok: true, id: msg.id }
    } catch (e) {
      this.log.error(e)
      return { error: "server" }
    }
  }

  @SubscribeMessage("chat:admin:delete")
  async onAdminDelete(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { messageId?: number },
  ) {
    const u = (client.data as { user?: ChatUserSnapshot }).user
    if (!u || u.role !== UserRole.ADMIN) {
      return { error: "forbidden" }
    }
    const id = Number(body?.messageId)
    if (!Number.isFinite(id)) {
      return { error: "invalid_id" }
    }
    const ok = await this.chatService.softDeleteMessage(id)
    if (!ok) {
      return { error: "not_found" }
    }
    const label = u.name || u.email
    const logMsg = await this.chatService.saveSystemI18nMessage(
      "chat.log.messageDeleted",
      { admin: label, id },
    )
    this.server.emit("chat:messageDeleted", { id })
    this.server.emit("chat:message", logMsg)
    return { ok: true }
  }

  @SubscribeMessage("chat:admin:readonly")
  async onReadonly(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { minutes?: number },
  ) {
    const u = (client.data as { user?: ChatUserSnapshot }).user
    if (!u || u.role !== UserRole.ADMIN) {
      return { error: "forbidden" }
    }
    const minutes = Number(body?.minutes)
    if (!READONLY_MINUTES.has(minutes)) {
      return { error: "invalid_minutes" }
    }
    const until = new Date(Date.now() + minutes * 60 * 1000)
    const iso = await this.chatService.setReadOnlyUntil(until)
    const label = u.name || u.email
    const logMsg = await this.chatService.saveSystemI18nMessage(
      "chat.log.readonlyOn",
      { admin: label, minutes },
    )
    this.server.emit("chat:state", { readOnlyUntil: iso })
    this.server.emit("chat:message", logMsg)
    return { ok: true, readOnlyUntil: iso }
  }

  @SubscribeMessage("chat:admin:readonly:clear")
  async onReadonlyClear(@ConnectedSocket() client: Socket) {
    const u = (client.data as { user?: ChatUserSnapshot }).user
    if (!u || u.role !== UserRole.ADMIN) {
      return { error: "forbidden" }
    }
    await this.chatService.setReadOnlyUntil(null)
    const label = u.name || u.email
    const logMsg = await this.chatService.saveSystemI18nMessage(
      "chat.log.readonlyOff",
      { admin: label },
    )
    this.server.emit("chat:state", { readOnlyUntil: null })
    this.server.emit("chat:message", logMsg)
    return { ok: true }
  }
}
