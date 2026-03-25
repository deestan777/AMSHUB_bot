import {
  Injectable,
  UnauthorizedException,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from "@nestjs/common"
import { InjectRepository } from "@nestjs/typeorm"
import { Repository, IsNull, SelectQueryBuilder } from "typeorm"
import { ConfigService } from "@nestjs/config"
import { Lead, LeadStatus } from "./entities/lead.entity"
import { CreateLandingLeadDto } from "./dto/create-landing-lead.dto"
import { assertLandingLeadValid } from "./landing-lead.validation"
import { UsersService } from "../users/users.service"
import { DataScope, scopeSeesAll } from "../common/data-scope"
import { UserRole } from "../users/entities/user.entity"
import {
  buildLeadDisplayInfo,
  type LeadDisplayInfo,
} from "../common/lead-display"
import { UpdateLeadDto } from "./dto/update-lead.dto"

export type LeadListRow = Lead & {
  buyerEmail?: string | null
  display?: LeadDisplayInfo
}

export type PaginatedLeads = {
  items: LeadListRow[]
  total: number
  page: number
  limit: number
}

@Injectable()
export class LeadsService {
  constructor(
    @InjectRepository(Lead)
    private readonly leadsRepository: Repository<Lead>,
    private readonly configService: ConfigService,
    private readonly usersService: UsersService,
  ) {}

  private getGlobalLeadsApiKey(): string {
    return (this.configService.get<string>("LEADS_API_KEY") || "").trim()
  }

  private async resolveOwnerFromApiKey(
    apiKeyHeader: string | undefined,
  ): Promise<{ ownerId: number | null }> {
    const key = (apiKeyHeader || "").trim()
    if (!key) {
      throw new UnauthorizedException("Missing x-api-key header")
    }
    const buyer = await this.usersService.findByLeadsApiKey(key)
    if (buyer) {
      if (buyer.role !== UserRole.BUYER) {
        throw new UnauthorizedException("Invalid leads API key")
      }
      return { ownerId: buyer.id }
    }
    const global = this.getGlobalLeadsApiKey()
    if (!global) {
      throw new UnauthorizedException("Leads API is not configured (LEADS_API_KEY)")
    }
    if (key !== global) {
      throw new UnauthorizedException("Invalid API key")
    }
    return { ownerId: null }
  }

  private normalizeProfile(dto: CreateLandingLeadDto & { fullName?: string; domain?: string }): {
    firstName: string
    lastName: string
    email: string
    phone: string
  } {
    let first =
      dto.profile?.firstName?.trim() || dto.firstName?.trim() || ""
    let last = dto.profile?.lastName?.trim() || dto.lastName?.trim() || ""
    const email =
      dto.profile?.email?.trim() || dto.email?.trim() || ""
    const phone =
      dto.profile?.phone?.trim() || dto.phone?.trim() || ""

    const full = (dto.fullName || "").trim()
    if (full) {
      const parts = full.split(/\s+/).filter(Boolean)
      if (!first && parts[0]) {
        first = parts[0]
      }
      if (!last) {
        if (parts.length > 1) {
          last = parts.slice(1).join(" ")
        } else if (parts.length === 1 && parts[0].length >= 4) {
          const w = parts[0]
          const mid = Math.max(2, Math.floor(w.length / 2))
          first = first || w.slice(0, mid)
          last = w.slice(mid)
        }
      }
    }

    return { firstName: first, lastName: last, email, phone }
  }

  private buildAdditionalData(
    dto: CreateLandingLeadDto & { fullName?: string; domain?: string; additionalData?: Record<string, unknown> },
  ): Record<string, unknown> {
    const base: Record<string, unknown> = {
      affc: dto.affc ?? null,
      vtc: dto.vtc ?? null,
      subId: dto.subId ?? null,
      clickId: dto.clickId ?? null,
      funnel: dto.funnel ?? null,
      lang: dto.lang ?? null,
      landingLang: dto.landingLang ?? null,
      landingURL: dto.landingURL ?? null,
      geo: dto.geo ?? null,
      ipFromBody: dto.ip ?? null,
      subId_a: dto.subId_a ?? null,
      subId_b: dto.subId_b ?? null,
      subId_c: dto.subId_c ?? null,
      subId_d: dto.subId_d ?? null,
      subId_e: dto.subId_e ?? null,
      subId_f: dto.subId_f ?? null,
      utmId: dto.utmId ?? null,
      utmSource: dto.utmSource ?? null,
      utmCampaign: dto.utmCampaign ?? null,
      utmMedium: dto.utmMedium ?? null,
      fbPixelHint: dto.utmId ?? null,
    }
    if (dto.extra && typeof dto.extra === "object") {
      Object.assign(base, dto.extra)
    }
    if (dto.additionalData && typeof dto.additionalData === "object") {
      Object.assign(base, dto.additionalData)
    }
    return base
  }

  private extractDomain(landingURL?: string, fallback?: string): string | null {
    if (landingURL) {
      try {
        return new URL(landingURL).hostname || null
      } catch {
        /* ignore */
      }
    }
    return fallback?.trim() || null
  }

  private assertNotBotTrap(dto: CreateLandingLeadDto & { hp?: string }): void {
    const anyDto = dto as Record<string, unknown>
    if (anyDto.hp != null && String(anyDto.hp).trim() !== "") {
      throw new BadRequestException("Invalid payload")
    }
  }

  private async countMonthlyForOwner(ownerId: number): Promise<number> {
    const start = new Date()
    start.setUTCDate(1)
    start.setUTCHours(0, 0, 0, 0)
    return this.leadsRepository
      .createQueryBuilder("lead")
      .innerJoin("lead.owner", "owner")
      .where("owner.id = :oid", { oid: ownerId })
      .andWhere("lead.createdAt >= :start", { start })
      .getCount()
  }

  private fireLeadWebhook(url: string, payload: Record<string, unknown>): void {
    const ctrl = new AbortController()
    const t = setTimeout(() => ctrl.abort(), 8000)
    void fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: ctrl.signal,
    })
      .catch(() => undefined)
      .finally(() => clearTimeout(t))
  }

  async createFromLanding(
    dto: CreateLandingLeadDto & { fullName?: string; domain?: string; additionalData?: Record<string, unknown>; hp?: string },
    apiKey: string | undefined,
    clientIp: string,
  ): Promise<{ id: number; ok: true }> {
    this.assertNotBotTrap(dto)
    const { ownerId } = await this.resolveOwnerFromApiKey(apiKey)
    const norm = this.normalizeProfile(dto)
    assertLandingLeadValid(norm)

    if (ownerId != null) {
      const buyer = await this.usersService.findById(ownerId)
      if (
        buyer.monthlyLeadQuota != null &&
        buyer.monthlyLeadQuota > 0
      ) {
        const used = await this.countMonthlyForOwner(ownerId)
        if (used >= buyer.monthlyLeadQuota) {
          throw new ForbiddenException("Monthly lead quota exceeded")
        }
      }
    }

    const fullName = `${norm.firstName} ${norm.lastName}`.trim()
    const ip = (dto.ip || "").trim() || clientIp
    const domain = this.extractDomain(dto.landingURL, dto.domain)

    const lead = this.leadsRepository.create({
      owner: ownerId ? { id: ownerId } : null,
      fullName,
      email: norm.email,
      phone: norm.phone,
      ipAddress: ip,
      domain,
      additionalData: this.buildAdditionalData(dto),
      status: LeadStatus.NEW,
      notes: null,
    })
    const saved = await this.leadsRepository.save(lead)

    if (ownerId != null) {
      const u = await this.usersService.findById(ownerId)
      const hook = u.leadWebhookUrl?.trim()
      if (hook) {
        this.fireLeadWebhook(hook, {
          event: "lead.created",
          leadId: saved.id,
          email: saved.email,
          phone: saved.phone,
          fullName: saved.fullName,
          domain: saved.domain,
          status: saved.status,
          createdAt: saved.createdAt,
          additionalData: saved.additionalData,
          buyer: { id: u.id, email: u.email },
        })
      }
    }

    return { id: saved.id, ok: true }
  }

  private applyScopeFilters(
    qb: SelectQueryBuilder<Lead>,
    scope: DataScope,
    filters?: { ownerId?: number; unassigned?: boolean },
    searchQ?: string,
  ): void {
    if (!scopeSeesAll(scope) && scope.kind === "owner") {
      qb.andWhere("owner.id = :uid", { uid: scope.userId })
    } else if (scopeSeesAll(scope) && filters?.unassigned) {
      qb.andWhere("owner.id IS NULL")
    } else if (
      scopeSeesAll(scope) &&
      filters?.ownerId !== undefined &&
      filters.ownerId !== null
    ) {
      qb.andWhere("owner.id = :oid", { oid: filters.ownerId })
    }

    if (scopeSeesAll(scope) && searchQ?.trim()) {
      const q = `%${searchQ.trim()}%`
      qb.andWhere(
        "(lead.email ILIKE :sq OR lead.fullName ILIKE :sq OR lead.phone ILIKE :sq)",
        { sq: q },
      )
    }
  }

  private toRow(l: Lead): LeadListRow {
    return {
      ...l,
      buyerEmail: l.owner?.email ?? null,
      display: buildLeadDisplayInfo(l),
    }
  }

  async findPageForScope(
    scope: DataScope,
    filters: { ownerId?: number; unassigned?: boolean } | undefined,
    page: number,
    limit: number,
    searchQ?: string,
  ): Promise<PaginatedLeads> {
    const qb = this.leadsRepository
      .createQueryBuilder("lead")
      .leftJoinAndSelect("lead.owner", "owner")
    this.applyScopeFilters(qb, scope, filters, searchQ)
    qb.orderBy("lead.createdAt", "DESC")
    const total = await qb.getCount()
    const rows = await qb
      .skip((page - 1) * limit)
      .take(limit)
      .getMany()
    return {
      items: rows.map((l) => this.toRow(l)),
      total,
      page,
      limit,
    }
  }

  /** @deprecated Використовуйте findPageForScope; залишено для сумісності (до 500 записів). */
  async findAllForScope(
    scope: DataScope,
    filters?: { ownerId?: number; unassigned?: boolean },
  ): Promise<LeadListRow[]> {
    const { items } = await this.findPageForScope(
      scope,
      filters,
      1,
      500,
      undefined,
    )
    return items
  }

  async findOneForScope(id: number, scope: DataScope): Promise<LeadListRow> {
    const qb = this.leadsRepository
      .createQueryBuilder("lead")
      .leftJoinAndSelect("lead.owner", "owner")
      .where("lead.id = :id", { id })

    if (!scopeSeesAll(scope) && scope.kind === "owner") {
      qb.andWhere("owner.id = :uid", { uid: scope.userId })
    }

    const lead = await qb.getOne()
    if (!lead) {
      throw new NotFoundException(`Lead ${id} not found`)
    }
    return this.toRow(lead)
  }

  async updateForScope(
    id: number,
    scope: DataScope,
    dto: UpdateLeadDto,
  ): Promise<LeadListRow> {
    const row = await this.findOneForScope(id, scope)
    const patch: Partial<Lead> = {}
    if (dto.status !== undefined) {
      patch.status = dto.status
    }
    if (dto.notes !== undefined) {
      patch.notes = dto.notes
    }
    if (Object.keys(patch).length) {
      await this.leadsRepository.update(id, patch)
    }
    return this.findOneForScope(id, scope)
  }

  async buildCsvForScope(
    scope: DataScope,
    filters?: { ownerId?: number; unassigned?: boolean },
    searchQ?: string,
  ): Promise<string> {
    const qb = this.leadsRepository
      .createQueryBuilder("lead")
      .leftJoinAndSelect("lead.owner", "owner")
    this.applyScopeFilters(qb, scope, filters, searchQ)
    qb.orderBy("lead.createdAt", "DESC").take(10000)
    const rows = await qb.getMany()

    const esc = (v: string | null | undefined) => {
      const s = v == null ? "" : String(v)
      if (/[",\n\r]/.test(s)) {
        return `"${s.replace(/"/g, '""')}"`
      }
      return s
    }

    const header = [
      "id",
      "status",
      "buyer_email",
      "fullName",
      "email",
      "phone",
      "ip",
      "domain",
      "geo",
      "utm_source",
      "utm_medium",
      "createdAt",
    ]
    const lines = [header.join(",")]
    for (const l of rows) {
      const ad = l.additionalData || {}
      lines.push(
        [
          l.id,
          esc(l.status),
          esc(l.owner?.email ?? ""),
          esc(l.fullName),
          esc(l.email),
          esc(l.phone),
          esc(l.ipAddress),
          esc(l.domain),
          esc(String(ad.geo ?? "")),
          esc(String(ad.utmSource ?? "")),
          esc(String(ad.utmMedium ?? "")),
          esc(l.createdAt?.toISOString?.() ?? ""),
        ].join(","),
      )
    }
    return lines.join("\n")
  }

  async count(scope?: DataScope): Promise<number> {
    if (!scope || scopeSeesAll(scope)) {
      return this.leadsRepository.count()
    }
    if (scope.kind === "owner") {
      return this.leadsRepository.count({
        where: { owner: { id: scope.userId } },
      })
    }
    return 0
  }

  async countUnassigned(): Promise<number> {
    return this.leadsRepository.count({ where: { owner: IsNull() } })
  }

  /**
   * Останній лід із таким зовнішнім кліком (трекер / саби з лендингу).
   */
  async findLatestLeadByTrackerClickId(
    externalClickId: string,
  ): Promise<Lead | null> {
    const cid = externalClickId.trim()
    if (!cid) {
      return null
    }
    return this.leadsRepository
      .createQueryBuilder("lead")
      .where(
        "(lead.additionalData->>'clickId' = :cid OR lead.additionalData->>'subId' = :cid OR lead.additionalData->>'subId_a' = :cid)",
        { cid },
      )
      .orderBy("lead.createdAt", "DESC")
      .getOne()
  }

  /**
   * Додає запис постбека в additionalData.trackerPostbacks (ідемпотентно за txnId).
   */
  async recordTrackerPostback(
    leadId: number,
    entry: {
      status: string
      payout?: string
      txnId?: string
      raw: Record<string, string>
    },
  ): Promise<{ duplicate: boolean }> {
    const lead = await this.leadsRepository.findOne({ where: { id: leadId } })
    if (!lead) {
      throw new NotFoundException(`Lead ${leadId} not found`)
    }
    const ad: Record<string, unknown> = {
      ...(lead.additionalData && typeof lead.additionalData === "object"
        ? (lead.additionalData as Record<string, unknown>)
        : {}),
    }
    const list: unknown[] = Array.isArray(ad.trackerPostbacks)
      ? [...(ad.trackerPostbacks as unknown[])]
      : []
    if (
      entry.txnId &&
      list.some(
        (x) =>
          x &&
          typeof x === "object" &&
          (x as { txnId?: string }).txnId === entry.txnId,
      )
    ) {
      return { duplicate: true }
    }
    list.push({
      at: new Date().toISOString(),
      status: entry.status,
      payout: entry.payout ?? null,
      txnId: entry.txnId ?? null,
      raw: entry.raw,
    })
    ad.trackerPostbacks = list
    lead.additionalData = ad as Record<string, unknown>
    await this.leadsRepository.save(lead)
    return { duplicate: false }
  }
}
