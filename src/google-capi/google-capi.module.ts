import { Module } from "@nestjs/common"
import { TypeOrmModule } from "@nestjs/typeorm"
import { GoogleGaStream } from "./entities/google-ga-stream.entity"
import { GoogleMpLog } from "./entities/google-mp-log.entity"
import { GoogleCapiService } from "./google-capi.service"
import { GoogleCapiController } from "./google-capi.controller"
import { AuthModule } from "../auth/auth.module"

@Module({
  imports: [TypeOrmModule.forFeature([GoogleGaStream, GoogleMpLog]), AuthModule],
  controllers: [GoogleCapiController],
  providers: [GoogleCapiService],
  exports: [GoogleCapiService],
})
export class GoogleCapiModule {}
