import { Controller, Get, UseGuards } from "@nestjs/common"
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger"
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard"
import { RolesGuard } from "../auth/guards/roles.guard"
import { Roles } from "../auth/decorators/roles.decorator"
import { UserRole } from "../users/entities/user.entity"
import { BuyerStatsService } from "./buyer-stats.service"

@ApiTags("stats")
@Controller("stats")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
@ApiBearerAuth("JWT-auth")
export class BuyerStatsController {
  constructor(private readonly buyerStats: BuyerStatsService) {}

  @Get("buyers")
  async buyers() {
    return this.buyerStats.getBuyerDashboard()
  }
}
