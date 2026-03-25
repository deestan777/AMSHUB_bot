import { Injectable } from "@nestjs/common"
import { InjectRepository } from "@nestjs/typeorm"
import { Repository, IsNull } from "typeorm"
import { User, UserRole } from "../users/entities/user.entity"
import { Lead } from "../leads/entities/lead.entity"
import { FbPixel } from "../fb-capi/entities/fb-pixel.entity"
import { FbLog } from "../fb-capi/entities/fb-log.entity"
import { GoogleGaStream } from "../google-capi/entities/google-ga-stream.entity"
import { GoogleMpLog } from "../google-capi/entities/google-mp-log.entity"

export type BuyerStatsRow = {
  userId: number | null
  email: string | null
  name: string | null
  role: string | null
  leadsApiKey: string | null
  leadsCount: number
  /** FB CAPI логи з подіями dep / deposit / redeposit (нижній регістр) */
  depCount: number
  fbPixels: number
  fbLogs: number
  googleStreams: number
  googleMpLogs: number
}

@Injectable()
export class BuyerStatsService {
  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    @InjectRepository(Lead)
    private readonly leadRepo: Repository<Lead>,
    @InjectRepository(FbPixel)
    private readonly fbPixelRepo: Repository<FbPixel>,
    @InjectRepository(FbLog)
    private readonly fbLogRepo: Repository<FbLog>,
    @InjectRepository(GoogleGaStream)
    private readonly streamRepo: Repository<GoogleGaStream>,
    @InjectRepository(GoogleMpLog)
    private readonly mpLogRepo: Repository<GoogleMpLog>,
  ) {}

  private async countDepositFbLogs(ownerId: number | null): Promise<number> {
    const qb = this.fbLogRepo
      .createQueryBuilder("log")
      .where(
        "LOWER(log.event_name) IN (:...depNames) OR LOWER(log.event_name) LIKE :depPrefix",
        {
          depNames: ["dep", "deposit", "redeposit"],
          depPrefix: "dep_%",
        },
      )
    if (ownerId === null) {
      qb.andWhere("log.owner_id IS NULL")
    } else {
      qb.andWhere("log.owner_id = :oid", { oid: ownerId })
    }
    return qb.getCount()
  }

  async getBuyerDashboard(): Promise<BuyerStatsRow[]> {
    const buyers = await this.userRepo.find({
      where: { role: UserRole.BUYER },
      select: ["id", "email", "name", "role", "leadsApiKey"],
      order: { id: "ASC" },
    })

    const rows: BuyerStatsRow[] = []
    for (const u of buyers) {
      const [
        leadsCount,
        depCount,
        fbPixels,
        fbLogs,
        googleStreams,
        googleMpLogs,
      ] = await Promise.all([
        this.leadRepo.count({ where: { owner: { id: u.id } } }),
        this.countDepositFbLogs(u.id),
        this.fbPixelRepo.count({ where: { ownerId: u.id } }),
        this.fbLogRepo.count({ where: { ownerId: u.id } }),
        this.streamRepo.count({ where: { ownerId: u.id } }),
        this.mpLogRepo.count({ where: { ownerId: u.id } }),
      ])
      rows.push({
        userId: u.id,
        email: u.email,
        name: u.name,
        role: u.role,
        leadsApiKey: u.leadsApiKey,
        leadsCount,
        depCount,
        fbPixels,
        fbLogs,
        googleStreams,
        googleMpLogs,
      })
    }

    const orphanLeads = await this.leadRepo.count({
      where: { owner: IsNull() },
    })
    rows.push({
      userId: null,
      email: null,
      name: "Ліди без баєра (глобальний ключ)",
      role: null,
      leadsApiKey: null,
      leadsCount: orphanLeads,
      depCount: await this.countDepositFbLogs(null),
      fbPixels: await this.fbPixelRepo.count({ where: { ownerId: IsNull() } }),
      fbLogs: await this.fbLogRepo.count({ where: { ownerId: IsNull() } }),
      googleStreams: await this.streamRepo.count({
        where: { ownerId: IsNull() },
      }),
      googleMpLogs: await this.mpLogRepo.count({
        where: { ownerId: IsNull() },
      }),
    })

    return rows
  }
}
