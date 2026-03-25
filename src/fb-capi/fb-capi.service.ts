import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from "@nestjs/common"
import { InjectRepository } from "@nestjs/typeorm"
import { Repository, LessThan } from "typeorm"
import { FbPixel } from "./entities/fb-pixel.entity"
import { FbLog } from "./entities/fb-log.entity"
import { FbLogArchive } from "./entities/fb-log-archive.entity"
import { CreatePixelDto } from "./dto/create-pixel.dto"
import { UpdatePixelDto } from "./dto/update-pixel.dto"
import { CapiEventDto } from "./dto/capi-event.dto"
import { DataScope, scopeSeesAll } from "../common/data-scope"
import * as crypto from "crypto"

@Injectable()
export class FbCapiService {
  private readonly EVENT_MAPPING = {
    InitiateCheckout: ["initiate_checkout", "initiatecheckout"],
    Lead: ["lead"],
    Purchase: ["initial_sale", "upsell", "purchase"],
    PageView: ["page_view", "pageview"],
    AddToCart: ["add_to_cart", "addtocart"],
    ViewContent: ["view_content", "viewcontent"],
  }

  constructor(
    @InjectRepository(FbPixel)
    private readonly pixelRepository: Repository<FbPixel>,
    @InjectRepository(FbLog)
    private readonly logRepository: Repository<FbLog>,
    @InjectRepository(FbLogArchive)
    private readonly logArchiveRepository: Repository<FbLogArchive>,
  ) {}

  private assertPixelAccess(pixel: FbPixel, scope: DataScope): void {
    if (scopeSeesAll(scope)) {
      return
    }
    if (scope.kind !== "owner") {
      return
    }
    if (pixel.ownerId == null) {
      throw new ForbiddenException(
        "Цей піксель без власника в системі — доступ лише у адміністратора",
      )
    }
    if (pixel.ownerId !== scope.userId) {
      throw new ForbiddenException("Немає доступу до цього пікселя")
    }
  }

  private normalizeEventName(eventName: string): string {
    const normalizedName = eventName.toLowerCase()

    for (const [standardName, aliases] of Object.entries(this.EVENT_MAPPING)) {
      if (
        normalizedName === standardName.toLowerCase() ||
        aliases.includes(normalizedName)
      ) {
        return standardName
      }
    }

    return eventName
  }

  private hashUserData(userData: any): any {
    const fieldsToHash = [
      "fn",
      "ln",
      "em",
      "ph",
      "ct",
      "st",
      "zp",
      "country",
      "external_id",
    ]
    const hashedData = { ...userData }

    for (const field of fieldsToHash) {
      if (hashedData[field]) {
        hashedData[field] = crypto
          .createHash("sha256")
          .update(hashedData[field])
          .digest("hex")
      }
    }

    return hashedData
  }

  async createPixel(
    createPixelDto: CreatePixelDto,
    ownerId: number,
  ): Promise<FbPixel> {
    const pixel = this.pixelRepository.create({
      ...createPixelDto,
      ownerId,
    })
    return await this.pixelRepository.save(pixel)
  }

  async findAllPixels(
    scope: DataScope,
    adminFilter?: { ownerId?: number; unassigned?: boolean },
  ): Promise<FbPixel[]> {
    const qb = this.pixelRepository
      .createQueryBuilder("p")
      .orderBy("p.created_at", "DESC")
    if (!scopeSeesAll(scope) && scope.kind === "owner") {
      qb.andWhere("p.owner_id = :uid", { uid: scope.userId })
    } else if (scopeSeesAll(scope) && adminFilter?.unassigned) {
      qb.andWhere("p.owner_id IS NULL")
    } else if (
      scopeSeesAll(scope) &&
      adminFilter?.ownerId !== undefined &&
      adminFilter?.ownerId !== null
    ) {
      qb.andWhere("p.owner_id = :oid", { oid: adminFilter.ownerId })
    }
    return qb.getMany()
  }

  async findOnePixel(id: number, scope: DataScope): Promise<FbPixel> {
    const pixel = await this.pixelRepository.findOne({ where: { id } })
    if (!pixel) {
      throw new NotFoundException(`Pixel with ID ${id} not found`)
    }
    this.assertPixelAccess(pixel, scope)
    return pixel
  }

  async updatePixel(
    id: number,
    updatePixelDto: UpdatePixelDto,
    scope: DataScope,
  ): Promise<FbPixel> {
    const pixel = await this.findOnePixel(id, scope)
    Object.assign(pixel, updatePixelDto)
    return await this.pixelRepository.save(pixel)
  }

  async deletePixel(id: number, scope: DataScope): Promise<void> {
    const pixel = await this.findOnePixel(id, scope)
    await this.pixelRepository.remove(pixel)
  }

  async processCapiEvent(
    eventDto: CapiEventDto,
    clientIp: string,
    userAgent: string,
  ): Promise<FbLog> {
    const {
      pixel_id,
      click_id,
      source_url,
      user_data,
      custom_data,
      event_id,
      event_time,
    } = eventDto

    const event_name = this.normalizeEventName(eventDto.event_name)

    const pixel = await this.pixelRepository.findOne({
      where: { pixel_id },
    })

    if (!pixel) {
      throw new BadRequestException(`Pixel ${pixel_id} not configured`)
    }

    const fbEventTime = event_time || Math.floor(Date.now() / 1000)
    const fbEventId = event_id || `${click_id || "evt"}_${Date.now()}`

    const hashedUserData = user_data ? this.hashUserData(user_data) : {}

    const fbRequestBody = {
      data: [
        {
          event_name,
          event_time: fbEventTime,
          event_id: fbEventId,
          event_source_url: source_url || "",
          action_source: "website",
          user_data: {
            client_ip_address: clientIp,
            client_user_agent: userAgent,
            ...hashedUserData,
          },
          custom_data: custom_data || {},
        },
      ],
      access_token: pixel.access_token,
    }

    let fbResponseBody: any = null
    try {
      const response = await fetch(
        `https://graph.facebook.com/v21.0/${pixel_id}/events`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(fbRequestBody),
        },
      )

      fbResponseBody = await response.json()
    } catch (error: any) {
      fbResponseBody = {
        error: true,
        message: error?.message ?? String(error),
      }
    }

    const log = this.logRepository.create({
      click_id,
      pixel_id,
      event_name,
      source_url,
      request_body: eventDto,
      fb_request_body: fbRequestBody,
      fb_response_body: fbResponseBody,
      ownerId: pixel.ownerId ?? null,
    })

    return await this.logRepository.save(log)
  }

  async reuseCapiEvent(
    click_id: string,
    event_name: string,
    updates?: {
      value?: number
      currency?: string
      event_id?: string
      user_data?: any
      custom_data?: any
    },
  ): Promise<FbLog> {
    const originalLog = await this.logRepository.findOne({
      where: { click_id },
      order: { created_at: "DESC" },
    })

    if (!originalLog) {
      throw new NotFoundException(`No event found for click_id: ${click_id}`)
    }

    const pixel = await this.pixelRepository.findOne({
      where: { pixel_id: originalLog.pixel_id },
    })

    if (!pixel) {
      throw new BadRequestException(
        `Pixel ${originalLog.pixel_id} not configured`,
      )
    }

    const originalUserData = originalLog.request_body?.user_data || {}

    const normalizedEventName = this.normalizeEventName(event_name)

    let userData = { ...originalUserData }
    if (updates?.user_data) {
      userData = { ...userData, ...updates.user_data }
    }

    const hashedUserData = this.hashUserData(userData)

    const fbEventTime = Math.floor(Date.now() / 1000)
    const fbEventId =
      updates?.event_id || `${click_id}_${event_name}_${Date.now()}`

    const customData = {
      ...(updates?.custom_data || {}),
      ...(updates?.value != null ? { value: updates.value } : {}),
      ...(updates?.currency ? { currency: updates.currency } : {}),
    }

    const fbRequestBody = {
      data: [
        {
          event_name: normalizedEventName,
          event_time: fbEventTime,
          event_id: fbEventId,
          event_source_url: originalLog.source_url || "",
          action_source: "website",
          user_data: hashedUserData,
          custom_data: customData,
        },
      ],
      access_token: pixel.access_token,
    }

    let fbResponseBody: any = null
    try {
      const response = await fetch(
        `https://graph.facebook.com/v21.0/${originalLog.pixel_id}/events`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(fbRequestBody),
        },
      )

      fbResponseBody = await response.json()
    } catch (error: any) {
      fbResponseBody = {
        error: true,
        message: error?.message ?? String(error),
      }
    }

    const log = this.logRepository.create({
      click_id,
      pixel_id: originalLog.pixel_id,
      event_name,
      source_url: originalLog.source_url,
      request_body: {
        click_id,
        event_name,
        custom_data: customData,
        reused: true,
      },
      fb_request_body: fbRequestBody,
      fb_response_body: fbResponseBody,
      ownerId: pixel.ownerId ?? null,
    })

    return await this.logRepository.save(log)
  }

  async findAllLogs(
    filters: {
      pixel_id?: string
      event_name?: string
      click_id?: string
      limit?: number
      ownerId?: number
      unassigned?: boolean
    },
    scope: DataScope,
  ): Promise<FbLog[]> {
    if (!scopeSeesAll(scope) && scope.kind === "owner" && filters.pixel_id) {
      const pixel = await this.pixelRepository.findOne({
        where: { pixel_id: filters.pixel_id },
      })
      if (!pixel) {
        return []
      }
      this.assertPixelAccess(pixel, scope)
    }

    const query = this.logRepository.createQueryBuilder("log")

    if (!scopeSeesAll(scope) && scope.kind === "owner") {
      query.andWhere("log.owner_id = :oid", { oid: scope.userId })
    } else if (scopeSeesAll(scope) && filters?.unassigned) {
      query.andWhere("log.owner_id IS NULL")
    } else if (
      scopeSeesAll(scope) &&
      filters?.ownerId !== undefined &&
      filters?.ownerId !== null
    ) {
      query.andWhere("log.owner_id = :filterOwner", {
        filterOwner: filters.ownerId,
      })
    }

    if (filters?.pixel_id) {
      query.andWhere("log.pixel_id = :pixel_id", {
        pixel_id: filters.pixel_id,
      })
    }

    if (filters?.event_name) {
      query.andWhere("log.event_name = :event_name", {
        event_name: filters.event_name,
      })
    }

    if (filters?.click_id) {
      query.andWhere("log.click_id = :click_id", {
        click_id: filters.click_id,
      })
    }

    query.orderBy("log.created_at", "DESC")
    query.take(filters?.limit || 100)

    return await query.getMany()
  }

  /** Один лог за id з перевіркою DataScope (для Telegram / деталей). */
  async findLogByIdForScope(
    id: number,
    scope: DataScope,
  ): Promise<FbLog | null> {
    const log = await this.logRepository.findOne({ where: { id } })
    if (!log) {
      return null
    }
    if (scopeSeesAll(scope)) {
      return log
    }
    if (scope.kind !== "owner") {
      return null
    }
    if (log.ownerId == null || log.ownerId !== scope.userId) {
      return null
    }
    return log
  }

  async archiveOldLogs(
    days: number = 30,
    force: boolean = false,
  ): Promise<{ status: string; message: string; rows: number }> {
    const cutoffDate = new Date()
    cutoffDate.setDate(cutoffDate.getDate() - days)

    const oldLogs = await this.logRepository.find({
      where: {
        created_at: LessThan(cutoffDate),
      },
    })

    const rows = oldLogs.length

    if (rows > 0 && force) {
      for (const log of oldLogs) {
        const archive = this.logArchiveRepository.create({
          click_id: log.click_id,
          pixel_id: log.pixel_id,
          event_name: log.event_name,
          source_url: log.source_url,
          request_body: log.request_body,
          fb_request_body: log.fb_request_body,
          fb_response_body: log.fb_response_body,
          ownerId: log.ownerId ?? null,
          created_at: log.created_at,
        })
        await this.logArchiveRepository.save(archive)
      }

      await this.logRepository.remove(oldLogs)
    }

    const message =
      rows > 0
        ? `Archived ${rows} rows older than ${days} days`
        : `No rows to archive older than ${days} days`

    return {
      status: "success",
      message,
      rows,
    }
  }

  async removeOldLogs(
    days: number = 7,
  ): Promise<{ status: string; message: string; rows: number }> {
    const cutoffDate = new Date()
    cutoffDate.setDate(cutoffDate.getDate() - days)

    const result = await this.logRepository.delete({
      created_at: LessThan(cutoffDate),
    })

    return {
      status: "success",
      message: `Removed ${result.affected || 0} logs older than ${days} days`,
      rows: result.affected || 0,
    }
  }

  async countPixels(scope: DataScope): Promise<number> {
    if (scopeSeesAll(scope)) {
      return this.pixelRepository.count()
    }
    if (scope.kind === "owner") {
      return this.pixelRepository.count({
        where: { ownerId: scope.userId },
      })
    }
    return 0
  }

  async countLogs(scope: DataScope): Promise<number> {
    if (scopeSeesAll(scope)) {
      return this.logRepository.count()
    }
    if (scope.kind === "owner") {
      return this.logRepository.count({
        where: { ownerId: scope.userId },
      })
    }
    return 0
  }
}
