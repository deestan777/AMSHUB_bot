import { Module } from "@nestjs/common"
import { TypeOrmModule } from "@nestjs/typeorm"
import { User } from "../users/entities/user.entity"
import { Lead } from "../leads/entities/lead.entity"
import { FbPixel } from "../fb-capi/entities/fb-pixel.entity"
import { FbLog } from "../fb-capi/entities/fb-log.entity"
import { GoogleGaStream } from "../google-capi/entities/google-ga-stream.entity"
import { GoogleMpLog } from "../google-capi/entities/google-mp-log.entity"
import { BuyerStatsService } from "./buyer-stats.service"
import { BuyerStatsController } from "./buyer-stats.controller"
import { AuthModule } from "../auth/auth.module"

@Module({
  imports: [
    TypeOrmModule.forFeature([
      User,
      Lead,
      FbPixel,
      FbLog,
      GoogleGaStream,
      GoogleMpLog,
    ]),
    AuthModule,
  ],
  controllers: [BuyerStatsController],
  providers: [BuyerStatsService],
})
export class StatsModule {}
