import {
  Controller,
  Post,
  Get,
  Patch,
  Param,
  Req,
  Res,
  Headers,
  Body,
  Query,
  UseGuards,
} from "@nestjs/common"
import { ApiTags, ApiBearerAuth } from "@nestjs/swagger"
import { Throttle, ThrottlerGuard } from "@nestjs/throttler"
import { LeadsService, parseLeadListAdvancedFilters } from "./leads.service"
import { CreateLandingLeadDto } from "./dto/create-landing-lead.dto"
import { UpdateLeadDto } from "./dto/update-lead.dto"
import { LeadListQueryDto } from "./dto/lead-list-query.dto"
import { Request, Response } from "express"
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard"
import { RolesGuard } from "../auth/guards/roles.guard"
import { Roles } from "../auth/decorators/roles.decorator"
import { UserRole } from "../users/entities/user.entity"
import { JwtRequestUser } from "../auth/jwt-request-user"
import { UnauthorizedException, BadRequestException } from "@nestjs/common"
import { scopeFromJwtUser } from "../common/data-scope"

function jwtActor(req: Request): JwtRequestUser {
  const u = req.user as JwtRequestUser
  if (!u || typeof u.userId !== "number") {
    throw new UnauthorizedException()
  }
  return u
}

@ApiTags("leads")
@Controller("leads")
export class LeadsController {
  constructor(private readonly leadsService: LeadsService) {}

  @Post()
  @UseGuards(ThrottlerGuard)
  @Throttle({ default: { limit: 45, ttl: 60000 } })
  async create(
    @Body() body: CreateLandingLeadDto,
    @Req() request: Request,
    @Headers("x-api-key") apiKey: string,
  ) {
    const clientIp =
      (request.headers["x-forwarded-for"] as string)?.split(",")[0] ||
      (request.headers["x-real-ip"] as string) ||
      request.socket.remoteAddress ||
      ""

    return this.leadsService.createFromLanding(body, apiKey, clientIp)
  }

  @Get("export.csv")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.BUYER)
  @ApiBearerAuth("JWT-auth")
  async exportCsv(
    @Req() req: Request,
    @Res({ passthrough: false }) res: Response,
    @Query() listQuery: LeadListQueryDto,
    @Query("ownerId") ownerId?: string,
    @Query("unassigned") unassigned?: string,
  ) {
    const a = jwtActor(req)
    const scope = scopeFromJwtUser(a)
    let filter: { ownerId?: number; unassigned?: boolean } | undefined
    if (a.role === UserRole.ADMIN && unassigned === "1") {
      filter = { unassigned: true }
    } else if (
      a.role === UserRole.ADMIN &&
      ownerId !== undefined &&
      ownerId !== ""
    ) {
      const n = parseInt(ownerId, 10)
      if (!Number.isNaN(n)) {
        filter = { ownerId: n }
      }
    }
    const searchQ =
      a.role === UserRole.ADMIN ? listQuery.q?.trim() || undefined : undefined
    const advanced = parseLeadListAdvancedFilters(listQuery)
    const csv = await this.leadsService.buildCsvForScope(
      scope,
      filter,
      searchQ,
      listQuery.traffic,
      advanced,
    )
    const bom = "\ufeff"
    res.setHeader("Content-Type", "text/csv; charset=utf-8")
    res.setHeader(
      "Content-Disposition",
      'attachment; filename="leads-export.csv"',
    )
    res.send(bom + csv)
  }

  @Get("geo-stats")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.BUYER)
  @ApiBearerAuth("JWT-auth")
  async geoStats(@Req() req: Request) {
    const a = jwtActor(req)
    return this.leadsService.getGeoStatsForScope(scopeFromJwtUser(a))
  }

  @Get("geo-stats/detail")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.BUYER)
  @ApiBearerAuth("JWT-auth")
  async geoDetail(@Req() req: Request, @Query("country") country: string) {
    const c = (country || "").trim().toUpperCase()
    if (!/^[A-Z]{2}$/.test(c)) {
      throw new BadRequestException("Query ?country= має бути ISO2 (напр. UA)")
    }
    const a = jwtActor(req)
    return this.leadsService.getGeoDetailForScope(scopeFromJwtUser(a), c)
  }

  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.BUYER)
  @ApiBearerAuth("JWT-auth")
  async findPage(
    @Req() req: Request,
    @Query() query: LeadListQueryDto,
    @Query("ownerId") ownerId?: string,
    @Query("unassigned") unassigned?: string,
  ) {
    const a = jwtActor(req)
    const scope = scopeFromJwtUser(a)
    let filter: { ownerId?: number; unassigned?: boolean } | undefined
    if (a.role === UserRole.ADMIN && unassigned === "1") {
      filter = { unassigned: true }
    } else if (
      a.role === UserRole.ADMIN &&
      ownerId !== undefined &&
      ownerId !== ""
    ) {
      const n = parseInt(ownerId, 10)
      if (!Number.isNaN(n)) {
        filter = { ownerId: n }
      }
    }
    const page = query.page ?? 1
    const limit = query.limit ?? 25
    const searchQ =
      a.role === UserRole.ADMIN ? query.q?.trim() || undefined : undefined
    const advanced = parseLeadListAdvancedFilters(query)
    return this.leadsService.findPageForScope(
      scope,
      filter,
      page,
      limit,
      searchQ,
      query.traffic,
      advanced,
    )
  }

  @Patch(":id")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.BUYER)
  @ApiBearerAuth("JWT-auth")
  async update(
    @Param("id") id: string,
    @Body() dto: UpdateLeadDto,
    @Req() req: Request,
  ) {
    const a = jwtActor(req)
    const scope = scopeFromJwtUser(a)
    return this.leadsService.updateForScope(+id, scope, dto)
  }

  @Get(":id")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.BUYER)
  @ApiBearerAuth("JWT-auth")
  async findOne(@Param("id") id: string, @Req() req: Request) {
    const a = jwtActor(req)
    const scope = scopeFromJwtUser(a)
    return this.leadsService.findOneForScope(+id, scope)
  }
}
