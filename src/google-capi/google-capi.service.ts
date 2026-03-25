import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from "@nestjs/common"
import { InjectRepository } from "@nestjs/typeorm"
import { Repository } from "typeorm"
import { GoogleGaStream } from "./entities/google-ga-stream.entity"
import { GoogleMpLog } from "./entities/google-mp-log.entity"
import { CreateGoogleStreamDto } from "./dto/create-google-stream.dto"
import { UpdateGoogleStreamDto } from "./dto/update-google-stream.dto"
import { SendGoogleMpEventDto } from "./dto/send-google-mp-event.dto"
import { DataScope, scopeSeesAll } from "../common/data-scope"

const GA_MP_COLLECT = "https://www.google-analytics.com/mp/collect"

export type GoogleMpSendResult = {
  ok: boolean
  status: number
  body: string
}

@Injectable()
export class GoogleCapiService {
  constructor(
    @InjectRepository(GoogleGaStream)
    private readonly streamRepository: Repository<GoogleGaStream>,
    @InjectRepository(GoogleMpLog)
    private readonly mpLogRepository: Repository<GoogleMpLog>,
  ) {}

  private assertStreamAccess(stream: GoogleGaStream, scope: DataScope): void {
    if (scopeSeesAll(scope)) {
      return
    }
    if (scope.kind !== "owner") {
      return
    }
    if (stream.ownerId == null) {
      throw new ForbiddenException(
        "Цей стрім без власника в системі — доступ лише у адміністратора",
      )
    }
    if (stream.ownerId !== scope.userId) {
      throw new ForbiddenException("Немає доступу до цього стріму")
    }
  }

  async createStream(
    dto: CreateGoogleStreamDto,
    ownerId: number,
  ): Promise<GoogleGaStream> {
    const row = this.streamRepository.create({
      measurement_id: dto.measurement_id.trim(),
      api_secret: dto.api_secret.trim(),
      label: dto.label?.trim() || null,
      ownerId,
    })
    return this.streamRepository.save(row)
  }

  async findAllStreams(
    scope: DataScope,
    adminFilter?: { ownerId?: number; unassigned?: boolean },
  ): Promise<GoogleGaStream[]> {
    const qb = this.streamRepository
      .createQueryBuilder("s")
      .orderBy("s.created_at", "DESC")
    if (!scopeSeesAll(scope) && scope.kind === "owner") {
      qb.andWhere("s.owner_id = :uid", { uid: scope.userId })
    } else if (scopeSeesAll(scope) && adminFilter?.unassigned) {
      qb.andWhere("s.owner_id IS NULL")
    } else if (
      scopeSeesAll(scope) &&
      adminFilter?.ownerId !== undefined &&
      adminFilter?.ownerId !== null
    ) {
      qb.andWhere("s.owner_id = :oid", { oid: adminFilter.ownerId })
    }
    return qb.getMany()
  }

  async findOneStream(id: number, scope: DataScope): Promise<GoogleGaStream> {
    const row = await this.streamRepository.findOne({ where: { id } })
    if (!row) {
      throw new NotFoundException(`Google stream ${id} not found`)
    }
    this.assertStreamAccess(row, scope)
    return row
  }

  async updateStream(
    id: number,
    dto: UpdateGoogleStreamDto,
    scope: DataScope,
  ): Promise<GoogleGaStream> {
    const row = await this.findOneStream(id, scope)
    if (dto.measurement_id !== undefined) {
      row.measurement_id = dto.measurement_id.trim()
    }
    if (dto.api_secret !== undefined) {
      row.api_secret = dto.api_secret.trim()
    }
    if (dto.label !== undefined) {
      row.label = dto.label?.trim() || null
    }
    return this.streamRepository.save(row)
  }

  async deleteStream(id: number, scope: DataScope): Promise<void> {
    const row = await this.findOneStream(id, scope)
    await this.streamRepository.remove(row)
  }

  async sendMeasurementProtocolEvent(
    dto: SendGoogleMpEventDto,
  ): Promise<GoogleMpSendResult> {
    const mid = dto.measurement_id.trim()
    const stream = await this.streamRepository.findOne({
      where: { measurement_id: mid },
    })
    if (!stream) {
      throw new BadRequestException(`Stream ${mid} is not configured`)
    }

    const url = new URL(GA_MP_COLLECT)
    url.searchParams.set("measurement_id", stream.measurement_id)
    url.searchParams.set("api_secret", stream.api_secret)

    const payload: Record<string, unknown> = {
      client_id: dto.client_id,
      events: [
        {
          name: dto.event_name,
          params: dto.params && typeof dto.params === "object" ? dto.params : {},
        },
      ],
    }
    if (dto.user_id) {
      payload.user_id = dto.user_id
    }

    let status = 0
    let body = ""
    let ok = false
    try {
      const res = await fetch(url.toString(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      status = res.status
      body = (await res.text()) || ""
      ok = res.ok
    } catch (e: any) {
      body = e?.message ?? String(e)
    }

    const logRow = this.mpLogRepository.create({
      measurement_id: mid,
      event_name: dto.event_name,
      client_id: dto.client_id,
      user_id: dto.user_id ?? null,
      request_body: payload as Record<string, unknown>,
      response_status: status,
      response_body: body || null,
      ok,
      ownerId: stream.ownerId ?? null,
    })
    await this.mpLogRepository.save(logRow)

    return { ok, status, body }
  }

  async findAllMpLogs(
    filters: {
      measurement_id?: string
      event_name?: string
      limit?: number
      ownerId?: number
      unassigned?: boolean
    },
    scope: DataScope,
  ): Promise<GoogleMpLog[]> {
    if (!scopeSeesAll(scope) && scope.kind === "owner" && filters.measurement_id) {
      const st = await this.streamRepository.findOne({
        where: { measurement_id: filters.measurement_id.trim() },
      })
      if (!st) {
        return []
      }
      this.assertStreamAccess(st, scope)
    }

    const qb = this.mpLogRepository.createQueryBuilder("l")
    if (!scopeSeesAll(scope) && scope.kind === "owner") {
      qb.andWhere("l.owner_id = :oid", { oid: scope.userId })
    } else if (scopeSeesAll(scope) && filters?.unassigned) {
      qb.andWhere("l.owner_id IS NULL")
    } else if (
      scopeSeesAll(scope) &&
      filters?.ownerId !== undefined &&
      filters?.ownerId !== null
    ) {
      qb.andWhere("l.owner_id = :filterOwner", {
        filterOwner: filters.ownerId,
      })
    }
    if (filters?.measurement_id) {
      qb.andWhere("l.measurement_id = :mid", {
        mid: filters.measurement_id.trim(),
      })
    }
    if (filters?.event_name) {
      qb.andWhere("l.event_name = :ev", { ev: filters.event_name })
    }
    qb.orderBy("l.created_at", "DESC")
    qb.take(filters?.limit ?? 100)
    return qb.getMany()
  }

  async findMpLogByIdForScope(
    id: number,
    scope: DataScope,
  ): Promise<GoogleMpLog | null> {
    const row = await this.mpLogRepository.findOne({ where: { id } })
    if (!row) {
      return null
    }
    if (scopeSeesAll(scope)) {
      return row
    }
    if (scope.kind !== "owner") {
      return null
    }
    if (row.ownerId == null || row.ownerId !== scope.userId) {
      return null
    }
    return row
  }

  async countStreams(scope: DataScope): Promise<number> {
    if (scopeSeesAll(scope)) {
      return this.streamRepository.count()
    }
    if (scope.kind === "owner") {
      return this.streamRepository.count({
        where: { ownerId: scope.userId },
      })
    }
    return 0
  }

  async countMpLogs(scope: DataScope): Promise<number> {
    if (scopeSeesAll(scope)) {
      return this.mpLogRepository.count()
    }
    if (scope.kind === "owner") {
      return this.mpLogRepository.count({
        where: { ownerId: scope.userId },
      })
    }
    return 0
  }
}
