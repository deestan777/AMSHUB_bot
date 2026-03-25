import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  Req,
  UseGuards,
  UnauthorizedException,
} from "@nestjs/common"
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger"
import { FbCapiService } from "./fb-capi.service"
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard"
import { RolesGuard } from "../auth/guards/roles.guard"
import { Roles } from "../auth/decorators/roles.decorator"
import { UserRole } from "../users/entities/user.entity"

function parseAdminOwnerQuery(
  role: UserRole | string,
  ownerId?: string,
  unassigned?: string,
): { ownerId?: number; unassigned?: boolean } | undefined {
  if (role !== UserRole.ADMIN) {
    return undefined
  }
  if (unassigned === "1") {
    return { unassigned: true }
  }
  if (ownerId !== undefined && ownerId !== "") {
    const n = parseInt(ownerId, 10)
    if (!Number.isNaN(n)) {
      return { ownerId: n }
    }
  }
  return undefined
}
import { CreatePixelDto } from "./dto/create-pixel.dto"
import { UpdatePixelDto } from "./dto/update-pixel.dto"
import { CapiEventDto } from "./dto/capi-event.dto"
import { RecapiEventDto } from "./dto/recapi-event.dto"
import { Request } from "express"
import { JwtRequestUser } from "../auth/jwt-request-user"
import { scopeFromJwtUser } from "../common/data-scope"

function jwtActor(req: Request): JwtRequestUser {
  const u = req.user as JwtRequestUser
  if (!u || typeof u.userId !== "number") {
    throw new UnauthorizedException()
  }
  return u
}

@ApiTags("fb-capi")
@Controller("api/fb")
export class FbCapiController {
  constructor(private readonly fbCapiService: FbCapiService) {}

  @Post("pixels")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.BUYER)
  @ApiBearerAuth("JWT-auth")
  async createPixel(@Body() createPixelDto: CreatePixelDto, @Req() req: Request) {
    const a = jwtActor(req)
    return await this.fbCapiService.createPixel(createPixelDto, a.userId)
  }

  @Get("pixels")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.BUYER)
  @ApiBearerAuth("JWT-auth")
  async getAllPixels(
    @Req() req: Request,
    @Query("ownerId") ownerId?: string,
    @Query("unassigned") unassigned?: string,
  ) {
    const a = jwtActor(req)
    const adminFilter = parseAdminOwnerQuery(a.role, ownerId, unassigned)
    return await this.fbCapiService.findAllPixels(
      scopeFromJwtUser(a),
      adminFilter,
    )
  }

  @Get("pixels/:id")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.BUYER)
  @ApiBearerAuth("JWT-auth")
  async getPixel(@Param("id") id: string, @Req() req: Request) {
    const a = jwtActor(req)
    return await this.fbCapiService.findOnePixel(+id, scopeFromJwtUser(a))
  }

  @Put("pixels/:id")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.BUYER)
  @ApiBearerAuth("JWT-auth")
  async updatePixel(
    @Param("id") id: string,
    @Body() updatePixelDto: UpdatePixelDto,
    @Req() req: Request,
  ) {
    const a = jwtActor(req)
    return await this.fbCapiService.updatePixel(
      +id,
      updatePixelDto,
      scopeFromJwtUser(a),
    )
  }

  @Delete("pixels/:id")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.BUYER)
  @ApiBearerAuth("JWT-auth")
  async deletePixel(@Param("id") id: string, @Req() req: Request) {
    const a = jwtActor(req)
    await this.fbCapiService.deletePixel(+id, scopeFromJwtUser(a))
    return { success: true }
  }

  @Post("capi")
  async sendCapiEvent(
    @Body() capiEventDto: CapiEventDto,
    @Req() request: Request,
  ) {
    const clientIp =
      (request.headers["x-forwarded-for"] as string)?.split(",")[0] ||
      request.socket.remoteAddress ||
      ""
    const userAgent = request.headers["user-agent"] || ""

    return await this.fbCapiService.processCapiEvent(
      capiEventDto,
      clientIp,
      userAgent,
    )
  }

  @Post("recapi")
  async reuseCapiEvent(@Body() body: RecapiEventDto) {
    const updates: any = {}

    if (body.val !== undefined && body.cur) {
      updates.value = body.val
      updates.currency = body.cur
    }

    if (body.evid) {
      updates.event_id = body.evid
    }

    const userData: any = {}
    if (body.fn) userData.fn = body.fn
    if (body.ln) userData.ln = body.ln
    if (body.em) userData.em = body.em
    if (body.ph) userData.ph = body.ph

    if (Object.keys(userData).length > 0) {
      updates.user_data = userData
    }

    return await this.fbCapiService.reuseCapiEvent(
      body.clid,
      body.ev,
      updates,
    )
  }

  @Get("logs")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.BUYER)
  @ApiBearerAuth("JWT-auth")
  async getLogs(
    @Req() req: Request,
    @Query("pixel_id") pixel_id?: string,
    @Query("event_name") event_name?: string,
    @Query("click_id") click_id?: string,
    @Query("limit") limit?: string,
    @Query("ownerId") ownerId?: string,
    @Query("unassigned") unassigned?: string,
  ) {
    const a = jwtActor(req)
    const adminFilter = parseAdminOwnerQuery(a.role, ownerId, unassigned)
    return await this.fbCapiService.findAllLogs(
      {
        pixel_id,
        event_name,
        click_id,
        limit: limit ? +limit : 100,
        ...(adminFilter?.unassigned ? { unassigned: true } : {}),
        ...(adminFilter?.ownerId !== undefined
          ? { ownerId: adminFilter.ownerId }
          : {}),
      },
      scopeFromJwtUser(a),
    )
  }

  @Post("logs/archive")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth("JWT-auth")
  async archiveLogs(@Body() body: { days?: number; force?: boolean }) {
    return await this.fbCapiService.archiveOldLogs(
      body.days || 30,
      body.force || false,
    )
  }

  @Delete("logs/old")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiBearerAuth("JWT-auth")
  async removeOldLogs(@Query("days") days?: string) {
    return await this.fbCapiService.removeOldLogs(days ? +days : 7)
  }
}
