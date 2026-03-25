import { Module } from "@nestjs/common"
import { TypeOrmModule } from "@nestjs/typeorm"
import { TelegramBotService } from "./telegram.service"
import { FbCapiModule } from "../fb-capi/fb-capi.module"
import { GoogleCapiModule } from "../google-capi/google-capi.module"
import { LeadsModule } from "../leads/leads.module"
import { UsersModule } from "../users/users.module"

@Module({
  imports: [
    TypeOrmModule,
    FbCapiModule,
    GoogleCapiModule,
    LeadsModule,
    UsersModule,
  ],
  providers: [TelegramBotService],
})
export class TelegramModule {}
