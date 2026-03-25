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
import { GoogleCapiService } from "./google-capi.service"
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
import { CreateGoogleStreamDto } from "./dto/create-google-stream.dto"
import { UpdateGoogleStreamDto } from "./dto/update-google-stream.dto"
import { SendGoogleMpEventDto } from "./dto/send-google-mp-event.dto"
import type { Request } from "express"
import { JwtRequestUser } from "../auth/jwt-request-user"
import { scopeFromJwtUser } from "../common/data-scope"

function jwtActor(req: Request): JwtRequestUser {
  const u = req.user as JwtRequestUser
  if (!u || typeof u.userId !== "number") {
    throw new UnauthorizedException()
  }
  return u
}

@ApiTags("google-capi")
@Controller("api/google")
export class GoogleCapiController {
  constructor(private readonly googleCapiService: GoogleCapiService) {}

  @Post("streams")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.BUYER)
  @ApiBearerAuth("JWT-auth")
  async createStream(@Body() dto: CreateGoogleStreamDto, @Req() req: Request) {
    const a = jwtActor(req)
    return this.googleCapiService.createStream(dto, a.userId)
  }

  @Get("streams")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.BUYER)
  @ApiBearerAuth("JWT-auth")
  async listStreams(
    @Req() req: Request,
    @Query("ownerId") ownerId?: string,
    @Query("unassigned") unassigned?: string,
  ) {
    const a = jwtActor(req)
    const adminFilter = parseAdminOwnerQuery(a.role, ownerId, unassigned)
    return this.googleCapiService.findAllStreams(
      scopeFromJwtUser(a),
      adminFilter,
    )
  }

  @Get("streams/:id")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.BUYER)
  @ApiBearerAuth("JWT-auth")
  async getStream(@Param("id") id: string, @Req() req: Request) {
    const a = jwtActor(req)
    return this.googleCapiService.findOneStream(+id, scopeFromJwtUser(a))
  }

  @Put("streams/:id")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.BUYER)
  @ApiBearerAuth("JWT-auth")
  async updateStream(
    @Param("id") id: string,
    @Body() dto: UpdateGoogleStreamDto,
    @Req() req: Request,
  ) {
    const a = jwtActor(req)
    return this.googleCapiService.updateStream(+id, dto, scopeFromJwtUser(a))
  }

  @Delete("streams/:id")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.BUYER)
  @ApiBearerAuth("JWT-auth")
  async deleteStream(@Param("id") id: string, @Req() req: Request) {
    const a = jwtActor(req)
    await this.googleCapiService.deleteStream(+id, scopeFromJwtUser(a))
    return { success: true }
  }

  @Get("logs")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.BUYER)
  @ApiBearerAuth("JWT-auth")
  async listMpLogs(
    @Req() req: Request,
    @Query("measurement_id") measurement_id?: string,
    @Query("event_name") event_name?: string,
    @Query("limit") limit?: string,
    @Query("ownerId") ownerId?: string,
    @Query("unassigned") unassigned?: string,
  ) {
    const a = jwtActor(req)
    const adminFilter = parseAdminOwnerQuery(a.role, ownerId, unassigned)
    return this.googleCapiService.findAllMpLogs(
      {
        measurement_id,
        event_name,
        limit: limit ? +limit : 100,
        ...(adminFilter?.unassigned ? { unassigned: true } : {}),
        ...(adminFilter?.ownerId !== undefined
          ? { ownerId: adminFilter.ownerId }
          : {}),
      },
      scopeFromJwtUser(a),
    )
  }

  @Post("mp/collect")
  async collect(@Body() dto: SendGoogleMpEventDto) {
    return this.googleCapiService.sendMeasurementProtocolEvent(dto)
  }
}
