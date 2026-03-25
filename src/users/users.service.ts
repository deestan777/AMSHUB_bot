import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from "@nestjs/common"
import { ConfigService } from "@nestjs/config"
import { InjectRepository } from "@nestjs/typeorm"
import { Repository } from "typeorm"
import * as bcrypt from "bcrypt"
import * as crypto from "crypto"
import { User, UserRole } from "./entities/user.entity"
import { CreateUserDto } from "./dto/create-user.dto"
import { UpdateUserDto } from "./dto/update-user.dto"
import { UpdateMeDto } from "../profile/dto/update-me.dto"

export type PublicUser = Omit<User, "password" | "refreshToken">

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly configService: ConfigService,
  ) {}

  toPublic(user: User): PublicUser {
    const { password, refreshToken, ...rest } = user
    return rest as PublicUser
  }

  async findByEmail(email: string): Promise<User | undefined> {
    return this.userRepository.findOne({ where: { email } })
  }

  async findByTelegramId(telegramId: string): Promise<User | null> {
    return this.userRepository.findOne({ where: { telegramId } })
  }

  async findByLeadsApiKey(key: string): Promise<User | null> {
    const k = (key || "").trim()
    if (!k) {
      return null
    }
    return this.userRepository.findOne({ where: { leadsApiKey: k } })
  }

  private newLeadsApiKey(): string {
    return `ams_${crypto.randomBytes(24).toString("hex")}`
  }

  private async allocateUniqueLeadsApiKey(): Promise<string> {
    for (let i = 0; i < 8; i++) {
      const k = this.newLeadsApiKey()
      const clash = await this.userRepository.findOne({
        where: { leadsApiKey: k },
      })
      if (!clash) {
        return k
      }
    }
    throw new ConflictException("Could not allocate unique leads API key")
  }

  async regenerateLeadsApiKey(userId: number): Promise<PublicUser> {
    await this.findById(userId)
    const k = await this.allocateUniqueLeadsApiKey()
    await this.userRepository.update(userId, { leadsApiKey: k })
    return this.toPublic(await this.findById(userId))
  }

  async findById(id: number): Promise<User> {
    const user = await this.userRepository.findOne({ where: { id } })
    if (!user) {
      throw new NotFoundException(`User with ID ${id} not found`)
    }
    return user
  }

  async findAll(): Promise<PublicUser[]> {
    const rows = await this.userRepository.find({
      select: [
        "id",
        "username",
        "email",
        "name",
        "role",
        "telegramId",
        "leadsApiKey",
        "leadWebhookUrl",
        "monthlyLeadQuota",
        "buyerFbEnabled",
        "buyerGoogleEnabled",
        "buyerNoSourceEnabled",
        "avatarUrl",
        "profileFirstName",
        "profileLastName",
        "telegramUsername",
        "bio",
        "contactPhone",
        "trafficSources",
        "lastSeenAt",
        "createdAt",
        "updatedAt",
      ],
      order: { id: "ASC" },
    })
    return rows as PublicUser[]
  }

  async create(createUserDto: CreateUserDto): Promise<PublicUser> {
    const email = createUserDto.email.trim().toLowerCase()
    const username = createUserDto.username.trim()
    if (await this.userRepository.findOne({ where: { email } })) {
      throw new ConflictException("User with this email already exists")
    }
    if (await this.userRepository.findOne({ where: { username } })) {
      throw new ConflictException("User with this username already exists")
    }
    if (
      createUserDto.telegramId &&
      (await this.userRepository.findOne({
        where: { telegramId: createUserDto.telegramId },
      }))
    ) {
      throw new ConflictException("This telegramId is already linked")
    }
    const hashedPassword = await bcrypt.hash(createUserDto.password, 10)
    const role = createUserDto.role ?? UserRole.BUYER
    let leadsApiKey: string | null = null
    if (role === UserRole.BUYER) {
      leadsApiKey = await this.allocateUniqueLeadsApiKey()
    }
    const fb =
      role === UserRole.BUYER
        ? createUserDto.buyerFbEnabled === undefined
          ? true
          : !!createUserDto.buyerFbEnabled
        : true
    const goog =
      role === UserRole.BUYER
        ? createUserDto.buyerGoogleEnabled === undefined
          ? true
          : !!createUserDto.buyerGoogleEnabled
        : true
    const noSrc =
      role === UserRole.BUYER
        ? createUserDto.buyerNoSourceEnabled === undefined
          ? true
          : !!createUserDto.buyerNoSourceEnabled
        : true
    if (role === UserRole.BUYER && !fb && !goog && !noSrc) {
      throw new BadRequestException(
        "Задійте хоча б один пункт: Facebook, Google або ліди без джерела",
      )
    }
    const user = this.userRepository.create({
      username,
      email,
      password: hashedPassword,
      name: createUserDto.name?.trim() || undefined,
      role,
      telegramId: createUserDto.telegramId?.trim() || null,
      leadsApiKey,
      leadWebhookUrl:
        role === UserRole.BUYER && createUserDto.leadWebhookUrl?.trim()
          ? createUserDto.leadWebhookUrl.trim()
          : null,
      monthlyLeadQuota:
        role === UserRole.BUYER &&
        createUserDto.monthlyLeadQuota !== undefined &&
        createUserDto.monthlyLeadQuota !== null
          ? createUserDto.monthlyLeadQuota
          : null,
      buyerFbEnabled: fb,
      buyerGoogleEnabled: goog,
      buyerNoSourceEnabled: noSrc,
    })
    const saved = await this.userRepository.save(user)
    return this.toPublic(saved)
  }

  async update(id: number, updateUserDto: UpdateUserDto): Promise<PublicUser> {
    const existing = await this.findById(id)
    if (updateUserDto.email) {
      const email = updateUserDto.email.trim().toLowerCase()
      const other = await this.userRepository.findOne({ where: { email } })
      if (other && other.id !== id) {
        throw new ConflictException("User with this email already exists")
      }
    }
    if (updateUserDto.username) {
      const username = updateUserDto.username.trim()
      const other = await this.userRepository.findOne({ where: { username } })
      if (other && other.id !== id) {
        throw new ConflictException("User with this username already exists")
      }
    }
    if (updateUserDto.telegramId !== undefined) {
      const tid =
        updateUserDto.telegramId === "" || updateUserDto.telegramId == null
          ? null
          : String(updateUserDto.telegramId).trim()
      if (tid) {
        const other = await this.userRepository.findOne({
          where: { telegramId: tid },
        })
        if (other && other.id !== id) {
          throw new ConflictException("This telegramId is already linked")
        }
      }
    }
    const patch: Record<string, unknown> = {}
    if (updateUserDto.username !== undefined) {
      patch.username = updateUserDto.username.trim()
    }
    if (updateUserDto.email !== undefined) {
      patch.email = updateUserDto.email.trim().toLowerCase()
    }
    if (updateUserDto.name !== undefined) {
      patch.name = updateUserDto.name?.trim() || null
    }
    if (updateUserDto.role !== undefined) {
      patch.role = updateUserDto.role
    }
    if (updateUserDto.telegramId !== undefined) {
      const tid = updateUserDto.telegramId
      patch.telegramId =
        tid === "" || tid == null ? null : String(tid).trim()
    }
    if (updateUserDto.password) {
      patch.password = await bcrypt.hash(updateUserDto.password, 10)
    }

    if (updateUserDto.leadsApiKey !== undefined) {
      const cur = await this.findById(id)
      const effectiveRole = updateUserDto.role ?? cur.role
      if (effectiveRole !== UserRole.BUYER) {
        throw new BadRequestException(
          "leadsApiKey можна задавати лише для ролі buyer",
        )
      }
      const raw = updateUserDto.leadsApiKey
      const val =
        raw === null || raw === undefined
          ? null
          : String(raw).trim() === ""
            ? null
            : String(raw).trim()
      if (val) {
        const other = await this.userRepository.findOne({
          where: { leadsApiKey: val },
        })
        if (other && other.id !== id) {
          throw new ConflictException("Такий leads API key вже використовується")
        }
        const glob = (
          this.configService.get<string>("LEADS_API_KEY") || ""
        ).trim()
        if (glob && val === glob) {
          throw new ConflictException(
            "Не можна використати глобальний LEADS_API_KEY як ключ баєра",
          )
        }
      }
      patch.leadsApiKey = val
    }

    if (updateUserDto.role === UserRole.BUYER) {
      const cur = await this.findById(id)
      if (!cur.leadsApiKey && updateUserDto.leadsApiKey === undefined) {
        patch.leadsApiKey = await this.allocateUniqueLeadsApiKey()
      }
    }

    if (updateUserDto.leadWebhookUrl !== undefined) {
      const cur = await this.findById(id)
      const effectiveRole = updateUserDto.role ?? cur.role
      if (effectiveRole !== UserRole.BUYER) {
        throw new BadRequestException(
          "leadWebhookUrl дозволено лише для buyer",
        )
      }
      const w = updateUserDto.leadWebhookUrl
      patch.leadWebhookUrl =
        w === null || w === undefined || String(w).trim() === ""
          ? null
          : String(w).trim()
    }

    if (updateUserDto.monthlyLeadQuota !== undefined) {
      const cur = await this.findById(id)
      const effectiveRole = updateUserDto.role ?? cur.role
      if (effectiveRole !== UserRole.BUYER) {
        throw new BadRequestException(
          "monthlyLeadQuota дозволено лише для buyer",
        )
      }
      patch.monthlyLeadQuota = updateUserDto.monthlyLeadQuota
    }

    if (
      updateUserDto.buyerFbEnabled !== undefined ||
      updateUserDto.buyerGoogleEnabled !== undefined ||
      updateUserDto.buyerNoSourceEnabled !== undefined
    ) {
      const cur = await this.findById(id)
      const effectiveRole = updateUserDto.role ?? cur.role
      if (effectiveRole !== UserRole.BUYER) {
        throw new BadRequestException(
          "Канали (Facebook / Google / без джерела) можна задавати лише для buyer",
        )
      }
      const fb =
        updateUserDto.buyerFbEnabled !== undefined
          ? !!updateUserDto.buyerFbEnabled
          : cur.buyerFbEnabled
      const goog =
        updateUserDto.buyerGoogleEnabled !== undefined
          ? !!updateUserDto.buyerGoogleEnabled
          : cur.buyerGoogleEnabled
      const noSrc =
        updateUserDto.buyerNoSourceEnabled !== undefined
          ? !!updateUserDto.buyerNoSourceEnabled
          : cur.buyerNoSourceEnabled !== false
      if (!fb && !goog && !noSrc) {
        throw new BadRequestException(
          "Задійте хоча б один пункт: Facebook, Google або ліди без джерела",
        )
      }
      patch.buyerFbEnabled = fb
      patch.buyerGoogleEnabled = goog
      patch.buyerNoSourceEnabled = noSrc
    }

    if (Object.keys(patch).length) {
      await this.userRepository.update(id, patch as any)
    }
    const updated = await this.findById(id)
    return this.toPublic(updated)
  }

  async remove(id: number) {
    const user = await this.findById(id)
    await this.userRepository.delete(id)
    return { message: "User deleted successfully", user: this.toPublic(user) }
  }

  async setAvatarUrl(userId: number, url: string | null): Promise<PublicUser> {
    await this.findById(userId)
    await this.userRepository.update(userId, { avatarUrl: url })
    return this.toPublic(await this.findById(userId))
  }

  async touchLastSeen(userId: number): Promise<void> {
    await this.userRepository.update(userId, { lastSeenAt: new Date() })
  }

  /** Публічна картка для інших користувачів (без email, ключів, числового telegram id) */
  async getPublicCard(userId: number): Promise<{
    id: number
    role: UserRole
    avatarUrl: string | null
    name: string | null
    profileFirstName: string | null
    profileLastName: string | null
    telegramUsername: string | null
    bio: string | null
    contactPhone: string | null
    trafficSources: string | null
    lastSeenAt: string | null
  }> {
    const user = await this.findById(userId)
    return {
      id: user.id,
      role: user.role,
      avatarUrl: user.avatarUrl ?? null,
      name: user.name ?? null,
      profileFirstName: user.profileFirstName ?? null,
      profileLastName: user.profileLastName ?? null,
      telegramUsername: user.telegramUsername ?? null,
      bio: user.bio ?? null,
      contactPhone: user.contactPhone ?? null,
      trafficSources: user.trafficSources ?? null,
      lastSeenAt: user.lastSeenAt ? user.lastSeenAt.toISOString() : null,
    }
  }

  private async assertLeadsApiKeyAssignable(
    userId: number,
    role: UserRole,
    raw: string | null,
  ): Promise<string | null> {
    if (role !== UserRole.BUYER) {
      throw new BadRequestException("API-ключ лідів доступний лише для ролі buyer")
    }
    const val =
      raw === null || raw === undefined || String(raw).trim() === ""
        ? null
        : String(raw).trim()
    if (!val) {
      return null
    }
    return this.validateLeadsKeyUniqueness(userId, val)
  }

  private async validateLeadsKeyUniqueness(
    userId: number,
    val: string,
  ): Promise<string> {
    const other = await this.userRepository.findOne({
      where: { leadsApiKey: val },
    })
    if (other && other.id !== userId) {
      throw new ConflictException("Такий leads API key вже використовується")
    }
    const glob = (this.configService.get<string>("LEADS_API_KEY") || "").trim()
    if (glob && val === glob) {
      throw new ConflictException(
        "Не можна використати глобальний LEADS_API_KEY як ключ баєра",
      )
    }
    return val
  }

  async updateSelf(userId: number, dto: UpdateMeDto): Promise<PublicUser> {
    const existing = await this.findById(userId)
    const patch: Record<string, unknown> = {}

    if (dto.name !== undefined) {
      patch.name = dto.name?.trim() || null
    }
    if (dto.email !== undefined) {
      const email = dto.email.trim().toLowerCase()
      const other = await this.userRepository.findOne({ where: { email } })
      if (other && other.id !== userId) {
        throw new ConflictException("User with this email already exists")
      }
      patch.email = email
      patch.username = email
    }
    if (dto.password) {
      patch.password = await bcrypt.hash(dto.password, 10)
    }

    if (dto.telegramId !== undefined) {
      const tid =
        dto.telegramId === "" || dto.telegramId == null
          ? null
          : String(dto.telegramId).trim()
      if (tid) {
        const other = await this.userRepository.findOne({
          where: { telegramId: tid },
        })
        if (other && other.id !== userId) {
          throw new ConflictException("This telegramId is already linked")
        }
      }
      patch.telegramId = tid
    }

    if (dto.telegramUsername !== undefined) {
      const u =
        (dto.telegramUsername || "").trim().replace(/^@+/u, "") || null
      patch.telegramUsername = u
    }
    if (dto.profileFirstName !== undefined) {
      patch.profileFirstName = dto.profileFirstName?.trim() || null
    }
    if (dto.profileLastName !== undefined) {
      patch.profileLastName = dto.profileLastName?.trim() || null
    }
    if (dto.bio !== undefined) {
      patch.bio = dto.bio?.trim() || null
    }
    if (dto.contactPhone !== undefined) {
      patch.contactPhone = dto.contactPhone?.trim() || null
    }
    if (dto.trafficSources !== undefined) {
      patch.trafficSources = dto.trafficSources?.trim() || null
    }

    if (dto.leadsApiKey !== undefined) {
      patch.leadsApiKey = await this.assertLeadsApiKeyAssignable(
        userId,
        existing.role,
        dto.leadsApiKey,
      )
      if (!patch.leadsApiKey && existing.role === UserRole.BUYER) {
        patch.leadsApiKey = await this.allocateUniqueLeadsApiKey()
      }
    }

    if (dto.leadWebhookUrl !== undefined) {
      if (existing.role !== UserRole.BUYER) {
        throw new BadRequestException("leadWebhookUrl дозволено лише для buyer")
      }
      const w = dto.leadWebhookUrl
      patch.leadWebhookUrl =
        w === null || w === undefined || String(w).trim() === ""
          ? null
          : String(w).trim()
    }

    if (Object.keys(patch).length) {
      await this.userRepository.update(userId, patch as any)
    }
    return this.toPublic(await this.findById(userId))
  }
}
