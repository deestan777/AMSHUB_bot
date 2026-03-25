import {
  Controller,
  Get,
  Query,
  ForbiddenException,
  NotFoundException,
  UseGuards,
} from "@nestjs/common"
import { ConfigService } from "@nestjs/config"
import { ApiTags, ApiOperation, ApiQuery } from "@nestjs/swagger"
import { Throttle, ThrottlerGuard } from "@nestjs/throttler"
import { LeadsService } from "./leads.service"

/**
 * Опційна інтеграція з трекерами (Keitaro, Binom, …): URL постбека з макросами
 * підставляється в налаштуваннях кампанії. Поки `TRACKER_POSTBACK_SECRET` порожній — ендпоінт недоступний (404).
 */
@ApiTags("tracker-integration")
@Controller("integrations/tracker")
export class TrackerPostbackController {
  constructor(
    private readonly leadsService: LeadsService,
    private readonly config: ConfigService,
  ) {}

  private assertEnabledAndToken(token: string | undefined): void {
    const secret = (this.config.get<string>("TRACKER_POSTBACK_SECRET") || "").trim()
    if (!secret) {
      throw new NotFoundException()
    }
    if (token?.trim() !== secret) {
      throw new ForbiddenException()
    }
  }

  @Get("postback")
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 400, ttl: 60000 } })
  @ApiOperation({
    summary: "Постбек трекера → запис у лід (лог у additionalData.trackerPostbacks)",
    description:
      "Параметр `token` має збігатися з `TRACKER_POSTBACK_SECRET`. " +
      "Один з параметрів ідентифікації кліку обовʼязковий: `cid`, `click_id`, `subid` або `sub1`. " +
      "Лід шукається за `additionalData.clickId`, `subId` або `subId_a` (останній за часом).",
  })
  @ApiQuery({ name: "token", required: true })
  @ApiQuery({ name: "cid", required: false })
  @ApiQuery({ name: "click_id", required: false })
  @ApiQuery({ name: "subid", required: false })
  @ApiQuery({ name: "sub1", required: false })
  @ApiQuery({ name: "status", required: false, description: "lead | reg | dep | sale …" })
  @ApiQuery({ name: "payout", required: false })
  @ApiQuery({ name: "amount", required: false })
  @ApiQuery({ name: "txn_id", required: false, description: "ідемпотентність дублікатів" })
  async postback(
    @Query("token") token: string | undefined,
    @Query("cid") cid?: string,
    @Query("click_id") click_id?: string,
    @Query("subid") subid?: string,
    @Query("sub1") sub1?: string,
    @Query("status") status?: string,
    @Query("payout") payout?: string,
    @Query("amount") amount?: string,
    @Query("txn_id") txn_id?: string,
  ): Promise<{
    ok: boolean
    leadId?: number
    duplicate?: boolean
    error?: string
  }> {
    this.assertEnabledAndToken(token)

    const pick = (...xs: (string | undefined)[]): string | null => {
      for (const x of xs) {
        const s = x?.trim()
        if (s) return s
      }
      return null
    }

    const ext = pick(cid, click_id, subid, sub1)
    if (!ext) {
      return { ok: false, error: "missing_click_id" }
    }

    const lead = await this.leadsService.findLatestLeadByTrackerClickId(ext)
    if (!lead) {
      return { ok: false, error: "lead_not_found" }
    }

    const payoutVal = pick(payout, amount) ?? undefined
    const statusVal = (status?.trim() || "conversion").slice(0, 64)
    const txnId = txn_id?.trim() || undefined

    const raw: Record<string, string> = {
      cid: cid ?? "",
      click_id: click_id ?? "",
      subid: subid ?? "",
      sub1: sub1 ?? "",
      status: statusVal,
      payout: payoutVal ?? "",
      amount: amount ?? "",
      txn_id: txnId ?? "",
    }

    const { duplicate } = await this.leadsService.recordTrackerPostback(lead.id, {
      status: statusVal,
      payout: payoutVal,
      txnId,
      raw,
    })

    return { ok: true, leadId: lead.id, duplicate }
  }
}
